import { Vector3 } from 'three-core';
import { listed } from './textures.js';

/** The lights of a scene for three's own materials (lit.js): how many of each kind, for their programs, and what each of them is, as the camera has it. */

const KINDS = {
  hemi: ['hemisphereLights', 'direction', 'skyColor', 'groundColor'],
  point: ['pointLights', 'position', 'color', 'distance', 'decay'],
  spot: ['spotLights', 'position', 'direction', 'color', 'distance', 'decay', 'coneCos', 'penumbraCos'],
  dir: ['directionalLights', 'direction', 'color'],
};
const NUMBERS = new Set(['distance', 'decay', 'coneCos', 'penumbraCos']);
const kindOf = (light) => (light.isHemisphereLight ? 'hemi' : light.isPointLight ? 'point' : light.isSpotLight ? 'spot' : light.isDirectionalLight ? 'dir' : light.isAmbientLight ? 'ambient' : null);
const withPictureFirst = (a, b) => (b.map ? 1 : 0) - (a.map ? 1 : 0);

/** The names of what they are given by: nothing of a material's own. */
export const isOfLights = (name) => /^(ambientLightColor|spotLightMap|spotLightMatrix)$|Lights\[\d+\]\./.test(name);

export function createLights(device, textures, say) {
  const at = new Vector3();
  const to = new Vector3();
  const scopeOf = (name) => device.scope.resolve(name);
  /** kind → for each of them: field → { scope, data } */
  const slots = Object.fromEntries(Object.keys(KINDS).map((kind) => [kind, []]));
  function slotOf(kind, i) {
    const [name, ...fields] = KINDS[kind];
    return (slots[kind][i] ??= Object.fromEntries(fields.map((field) => [field, { scope: scopeOf(`${name}[${i}].${field}`), data: NUMBERS.has(field) ? 0 : new Float32Array(3) }])));
  }
  const number = (slot, field, value) => slot[field].scope.value !== value && slot[field].scope.setValue(value);
  function three(slot, field, x, y, z) {
    const { scope, data } = slot[field];
    // Said once: every program would ask for it again.
    if (scope.value === data && data[0] === Math.fround(x) && data[1] === Math.fround(y) && data[2] === Math.fround(z)) return;
    [data[0], data[1], data[2]] = [x, y, z];
    scope.setValue(data);
  }
  const vector = (slot, field, v) => three(slot, field, v.x, v.y, v.z);
  const colour = (slot, field, { r, g, b }, k) => three(slot, field, r * k, g * k, b * k);
  const ambient = { all: { scope: scopeOf('ambientLightColor'), data: new Float32Array(3) } };
  let [matrices, wereAt] = [new Float32Array(0), ''];

  return {
    /** lights: those that the camera sees; put in the order of their numbers. → { point, spot, dir, hemi, map, key } */
    count(lights) {
      const count = { point: 0, spot: 0, dir: 0, hemi: 0, map: 0 };
      // The sun has a picture: the shader finds it by the number of the light.
      lights.sort(withPictureFirst);
      for (const light of lights) {
        const kind = kindOf(light);
        if (!kind) say(`${light.type} is not known (src/pc/lights.js)`);
        else if (kind !== 'ambient') count[kind]++;
        if (kind === 'spot' && light.map) count.map++;
        if (light.castShadow) say('shadow maps are not known (src/pc/lights.js)');
      }
      count.key = `${count.point},${count.spot},${count.dir},${count.hemi},${count.map}`;
      return count;
    },
    /** Tells the card of them. */
    give(lights, camera) {
      const view = camera.matrixWorldInverse;
      const next = { point: 0, spot: 0, dir: 0, hemi: 0 };
      const maps = [];
      const all = [0, 0, 0];
      for (const light of lights) {
        const kind = kindOf(light);
        const { color, intensity } = light;
        if (kind === 'ambient') {
          for (const [i, v] of [color.r, color.g, color.b].entries()) all[i] += v * intensity;
          continue;
        }
        if (!kind) continue;
        const slot = slotOf(kind, next[kind]++);
        at.setFromMatrixPosition(light.matrixWorld);
        if (kind === 'hemi') {
          vector(slot, 'direction', at.transformDirection(view));
          colour(slot, 'skyColor', color, intensity);
          colour(slot, 'groundColor', light.groundColor, intensity);
          continue;
        }
        colour(slot, 'color', color, intensity);
        if (kind !== 'point') vector(slot, 'direction', to.copy(at).sub(new Vector3().setFromMatrixPosition(light.target.matrixWorld)).transformDirection(view));
        if (kind === 'dir') continue;
        vector(slot, 'position', at.applyMatrix4(view));
        number(slot, 'distance', light.distance);
        number(slot, 'decay', light.decay);
        if (kind === 'point') continue;
        number(slot, 'coneCos', Math.cos(light.angle));
        number(slot, 'penumbraCos', Math.cos(light.angle * (1 - light.penumbra)));
        if (!light.map) continue;
        light.shadow.updateMatrices(light);
        maps.push(light);
      }
      three(ambient, 'all', ...all);
      if (!maps.length) return;
      scopeOf('spotLightMap[0]').setValue(listed(maps.map(({ map }) => textures.of(map) ?? textures.nothing('flat'))));
      const are = maps.flatMap(({ shadow }) => shadow.matrix.elements).join();
      if (are === wereAt && scopeOf('spotLightMatrix[0]').value === matrices) return;
      wereAt = are;
      if (matrices.length !== maps.length * 16) matrices = new Float32Array(maps.length * 16);
      maps.forEach(({ shadow }, i) => matrices.set(shadow.matrix.elements, i * 16));
      scopeOf('spotLightMatrix[0]').setValue(matrices);
    },
  };
}
