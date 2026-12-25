import * as THREE from 'three';
import { poseAll } from '../../body/index.js';
import { clamp } from '../../util/math.js';
import { mulberry32 } from '../../util/rng.js';
import { worldMaterial } from '../../util/pixelTexture.js';
import { CELLS, CELL_CORNERS } from '../ink.js';
import { BUMPS, PUCKER, REST_HEIGHT, bell } from '../shape.js';
import { STEPS, holdSkin, mouthsOf, normalsOf } from './make.js';
import { shadeOf } from './shape.js';

/**
 * The skin of the shared body, drawn as the pixel game draws (docs/BODY.md part 7.7): one smooth mesh under the world's own Lambert light, and its colours in two small
 * pictures laid round the globe, so that a stain has the same crisp pixels whatever the number of triangles. The same interface as the bag of body.js.
 */

/** The pictures are the six sides of a die round the globe, so many pixels along a side: about 3.5 mm each on him, as the pixels of his skin were; and 1.2 mm for the ink. */
const PAINT = 32;
const INK = 96;
/** The inside of a mouth; the eyes lie in the same. */
const HOLE = '#3a1220';
/** How deep the dots on his skin are: of the plain colour. */
const DOTS = [[0.05, 0.94], [0.12, 1.05]];

const MAPS = /* glsl */ `
/** The pixel of a picture round the globe, \`n\` along each side of its die. */
ivec2 onDie(vec3 d, int n) {
  vec3 a = abs(d);
  int side; vec2 at; float most;
  if (a.z >= a.x && a.z >= a.y) { most = a.z; side = d.z > 0.0 ? 0 : 1; at = vec2(d.z > 0.0 ? d.x : -d.x, d.y); }
  else if (a.x >= a.y) { most = a.x; side = d.x > 0.0 ? 2 : 3; at = vec2(d.x > 0.0 ? -d.z : d.z, d.y); }
  else { most = a.y; side = d.y > 0.0 ? 4 : 5; at = vec2(d.x, d.y > 0.0 ? -d.z : d.z); }
  ivec2 cell = clamp(ivec2((atan(at / most) * 1.2732395 * 0.5 + 0.5) * float(n)), ivec2(0), ivec2(n - 1));
  return cell + ivec2(side % 3, side / 3) * n;
}`;
/** The same as directions: the middle of each pixel. */
function directionsOf(n) {
  const out = new Array(n * n * 6);
  for (let side = 0; side < 6; side++) for (let t = 0; t < n; t++) for (let s = 0; s < n; s++) {
    const [x, y] = [s, t].map((k) => Math.tan((((k + 0.5) / n) * 2 - 1) * (Math.PI / 4)));
    const d = [[x, y, 1], [-x, y, -1], [1, y, -x], [-1, y, x], [x, 1, -y], [x, -1, y]][side];
    out[(Math.floor(side / 3) * n + t) * n * 3 + (side % 3) * n + s] = new THREE.Vector3(...d).normalize();
  }
  return out;
}
function picture(n) {
  const data = new Uint8Array(n * n * 6 * 4);
  return Object.assign(new THREE.DataTexture(data, n * 3, n * 2), { colorSpace: THREE.SRGBColorSpace, needsUpdate: true });
}

/** `made`: makeSkin(), of `body`. `lining`: its colour, for the inside of him, which has the knot that his skin went in through and nothing else on it. `plain`: how light the game's skin texture is, which the colours that come from `paint` are divided by. → { mesh, dirs, corners, light, dress, paint, mark, wear, update } */
export function createSharedSkin(shape, body, made, { plain, lining = null }) {
  const geometry = new THREE.BufferGeometry();
  /** What is made anew when he has another number of spots. */
  let [count, dirs, bumps, rest] = [0, [], null, null];
  let wasRest = '';
  /** → whether its lists are others than before. */
  function wear(next, of) {
    [made, body] = [next, of];
    const isOther = count !== made.mesh.count || geometry.index?.array !== made.mesh.index;
    const { globe, wall, rim, index } = made.mesh;
    if (count !== made.mesh.count) {
      count = made.mesh.count;
      const list = (size) => new Float32Array(count * size);
      geometry.dispose();
      for (const name of ['position', 'normal', 'color']) geometry.setAttribute(name, new THREE.BufferAttribute(list(3), 3).setUsage(THREE.DynamicDrawUsage));
      geometry.setAttribute('flesh', new THREE.BufferAttribute(list(2), 2));
      geometry.setAttribute('tatAt', new THREE.BufferAttribute(list(3), 3));
      dirs = Array.from({ length: count }, () => new THREE.Vector3());
      bumps = { by: list(3), turn: list(3) };
      const { position, normal } = geometry.attributes;
      rest = { from: list(3), normals: list(3), to: position.array, toNormals: normal.array, into: list(1), count };
    }
    if (geometry.index?.array !== index) geometry.setIndex(new THREE.BufferAttribute(index, 1));
    geometry.index.needsUpdate = true;
    geometry.setDrawRange(0, made.mesh.web.drawn);
    const { flesh, tatAt } = geometry.attributes;
    if (!lining) for (let i = 0; i < count; i++) flesh.array.set([wall[i], rim[i]], i * 2);
    tatAt.array.set(globe);
    flesh.needsUpdate = tatAt.needsUpdate = true;
    dirs.forEach((dir, i) => dir.fromArray(globe, i * 3));
    swell();
    wasRest = '';
    return isOther;
  }
  /** The bumps of a neglected one, all of them out, or the knot of the lining: how far each spot goes, and how its normal turns. */
  function swell() {
    const { position, wall, rim, index } = made.mesh;
    const whole = Float32Array.from(position);
    bumps.by.fill(0);
    for (let i = 0; i < count; i++) {
      if (!lining && (wall[i] > 0.02 || Math.abs(rim[i]) > 0.02)) continue;
      let high = lining ? -1.1 * bell(dirs[i], PUCKER, 0.02) : 0;
      if (!lining) for (const [centre, height, width] of BUMPS) high = Math.max(high, height * bell(dirs[i], centre, width));
      for (let k = 0; k < 3; k++) whole[i * 3 + k] += bumps.by[i * 3 + k] = made.normal[i * 3 + k] * high;
    }
    normalsOf(whole, index, bumps.turn);
    for (let i = 0; i < count * 3; i++) bumps.turn[i] -= made.normal[i];
  }
  wear(made, body);
  const material = worldMaterial();
  Object.assign(material, { vertexColors: true, flatShading: false });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = lining ? 'lining' : 'skin';
  mesh.frustumCulled = false;

  // ─── Where its spots are, before the pose ───
  function settle() {
    const [g, gross, open] = [shape.ground, lining ? 1 : Math.round(shape.grossness * 60) / 60, Math.round(clamp(shape.mouth) * 40) / 40];
    const key = `${g} ${gross} ${open}`;
    if (key === wasRest) return;
    wasRest = key;
    const { from, normals } = rest;
    if (g < 1 && !made.isHeld) holdSkin(made, body);
    const { held, heldNormal, normal, mesh: { position } } = made;
    for (let i = 0; i < count * 3; i++) {
      from[i] = held[i] + (position[i] - held[i]) * g + bumps.by[i] * gross;
      normals[i] = heldNormal[i] + (normal[i] - heldNormal[i]) * g + bumps.turn[i] * gross;
    }
    if (open > 0) made.mouths ??= mouthsOf(made, body);
    if (open > 0) for (const mouth of made.mouths) {
      const step = Math.min(STEPS - 2, Math.floor(open * (STEPS - 1)));
      const t = open * (STEPS - 1) - step;
      const all = mouth.spots.length * 3;
      mouth.spots.forEach((i, n) => {
        for (let k = 0; k < 3; k++) {
          const o = step * all + n * 3 + k;
          from[i * 3 + k] += mouth.position[o] * (1 - t) + mouth.position[o + all] * t;
          normals[i * 3 + k] += mouth.normal[o] * (1 - t) + mouth.normal[o + all] * t;
        }
      });
    }
  }

  // ─── What it looks like ───
  const places = directionsOf(PAINT);
  const [painted, inked] = [picture(PAINT), picture(INK)];
  const uniforms = { uPainted: { value: painted }, uInked: { value: inked }, uIsInked: { value: 0 }, uLip: { value: new THREE.Color() }, uHole: { value: new THREE.Color(HOLE) } };
  const random = mulberry32(11);
  const dots = places.map(() => {
    const r = random();
    return r < DOTS[0][0] ? DOTS[0][1] : r < DOTS[1][0] ? DOTS[1][1] : 1;
  });
  /** For every material that draws it, after tattoos.js has added its own part (`tatAt`: the spot's place on the globe). */
  function dress(shader) {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'attribute vec2 flesh;\nvarying vec2 vFlesh;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlesh = flesh;');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `uniform sampler2D uPainted;\nuniform sampler2D uInked;\nuniform float uIsInked;\nuniform vec3 uLip;\nuniform vec3 uHole;\nvarying vec2 vFlesh;\n${MAPS}\nvoid main() {`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
vec3 fleshShade = diffuseColor.rgb;
diffuseColor.rgb *= texelFetch(uPainted, onDie(vTatAt, ${PAINT}), 0).rgb;
skinLight = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)) / ${plain.toFixed(3)};
if (vFlesh.y < -0.4) diffuseColor.rgb *= vec3(0.74, 0.62, 0.62);`)
      .replace('totalEmissiveRadiance);', `totalEmissiveRadiance);
if (uIsInked > 0.5) {
  vec4 ink = texelFetch(uInked, onDie(vTatAt, ${INK}), 0);
  diffuseColor.rgb = mix(diffuseColor.rgb, ink.rgb * fleshShade, ink.a);
}
if (vFlesh.x > 0.62) diffuseColor.rgb = uHole * fleshShade;
else if (vFlesh.y > 0.32) diffuseColor.rgb = uLip * fleshShade;`);
  }

  if (lining) {
    const before = material.onBeforeCompile;
    const inside = (shader) => {
      shader.vertexShader = shader.vertexShader.replace('void main() {', 'attribute vec3 tatAt;\nvarying vec3 vTatAt;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTatAt = tatAt;');
      shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'varying vec3 vTatAt;\nfloat skinLight;\nvoid main() {');
      dress(shader);
    };
    material.onBeforeCompile = (shader, renderer) => {
      before(shader, renderer);
      inside(shader);
    };
    material.dress = inside;
    material.customProgramCacheKey = () => 'gotchii-shared-lining';
  }

  // Which cell of the ink (ink.js) each pixel shows: found out once somebody draws on him.
  let cells = null;
  let wasInk = 0;
  const c = new THREE.Color();
  const middle = new THREE.Vector3();
  function cellsOf(corners) {
    const middles = corners.map(([a, b, e]) => new THREE.Vector3().add(a).add(b).add(e).normalize());
    return Int32Array.from(directionsOf(INK), (dir) => {
      let face = 0;
      let best = -1;
      middles.forEach((m, f) => {
        const near = m.x * dir.x + m.y * dir.y + m.z * dir.z;
        if (near > best) [best, face] = [near, f];
      });
      let own = 0;
      best = -1;
      CELL_CORNERS.forEach((shares, cell) => {
        middle.set(0, 0, 0);
        for (const share of shares) share.forEach((k, i) => middle.addScaledVector(corners[face][i], k));
        const near = middle.normalize().dot(dir);
        if (near > best) [best, own] = [near, cell];
      });
      return face * CELLS + own;
    });
  }

  return {
    mesh,
    /** The place of each corner on the globe. */
    get dirs() { return dirs; },
    /** Another skin, or the same one that was moved: makeSkin() or fitSkin(), and whose it is. */
    wear,
    /** How light the skin is painted at a pixel, for the tattoos: a variable of the shader, and where it is said. */
    light: { name: 'skinLight', head: 'float skinLight;' },
    dress,
    paint(colour) {
      const { data } = painted.image;
      places.forEach((dir, n) => {
        colour(dir, c.setRGB(1, 1, 1), n);
        if (lining) c.multiply(lining);
        c.multiplyScalar(plain * dots[n]).convertLinearToSRGB();
        data[n * 4] = clamp(c.r) * 255;
        data[n * 4 + 1] = clamp(c.g) * 255;
        data[n * 4 + 2] = clamp(c.b) * 255;
        data[n * 4 + 3] = 255;
      });
      painted.needsUpdate = true;
    },
    /** What the markers left: `ink` of ink.js, `corners` of its triangles. */
    mark(ink, corners) {
      if (ink.version === wasInk) return;
      wasInk = ink.version;
      uniforms.uIsInked.value = ink.total ? 1 : 0;
      if (!ink.total) return;
      cells ??= cellsOf(corners);
      const { data } = inked.image;
      cells.forEach((cell, n) => {
        data[n * 4 + 3] = 255 * ink.left(cell);
        if (data[n * 4 + 3]) ink.colour(cell, c).convertLinearToSRGB().toArray(data, n * 4);
        for (let k = 0; k < 3 && data[n * 4 + 3]; k++) data[n * 4 + k] = [c.r, c.g, c.b][k] * 255;
      });
      inked.needsUpdate = true;
    },
    update(tones) {
      if (!lining) uniforms.uLip.value.copy(tones.lip);
      settle();
      const { position, normal, color } = geometry.attributes;
      const [p, n, shade] = [position.array, normal.array, color.array];
      if (shape.turning) {
        for (let i = 0; i < count; i++) {
          shape.turned([rest.from[i * 3], rest.from[i * 3 + 1], rest.from[i * 3 + 2]], spot, !!lining);
          spot.position.toArray(p, i * 3);
          spot.normal.toArray(n, i * 3);
          shade.fill(spot.shade, i * 3, i * 3 + 3);
        }
      } else {
        poseAll(rest, shape.numbers);
        const [down, floor] = [shape.raise - REST_HEIGHT, shape.floor];
        for (let i = 0; i < count; i++) {
          const y = p[i * 3 + 1] + down;
          p[i * 3 + 1] = y < floor ? floor + 0.02 : y;
          shade.fill(shadeOf(rest.into[i]), i * 3, i * 3 + 3);
        }
      }
      for (const attribute of [position, normal, color]) attribute.needsUpdate = true;
    },
  };
}
const spot = { position: new THREE.Vector3(), normal: new THREE.Vector3(), size: 1, shade: 1 };
