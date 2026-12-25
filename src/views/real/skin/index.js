import * as THREE from 'three';
import { applyPose } from '../../../body/index.js';
import { ORDER, definesFor } from '../common.js';
import { shadeOf } from '../stage.js';
import { createInk } from '../tattoos/ink.js';
import { FEW } from '../hair/most.js';
import { createBake } from './bake.js';
import { createDown } from './down.js';
import { FRAGMENT, INNER, VERTEX } from './shader.js';

/** The one skin of the view `real` (docs/BODY.md parts 7.4 and 8; as built: part 10, body-skin). */

/** How long a pressed spot stays flushed, s. */
const FLUSHED = 5;
/** Half the size along across, up and out, of its size; and how much of the light it takes. */
const SHAPES = {
  eye: [1, 1, 1, 0.75], tooth: [0.62, 0.62, 1, 0.92], bone: [1, 0.42, 0.42, 0.9], nail: [0.8, 1, 0.16, 0.5], thing: [0.9, 0.9, 0.6, 1],
};

export function createSkin(at) {
  const { body, mesh, shared, level } = at;
  const geometry = new THREE.BufferGeometry();
  for (const [key, size] of [['position', 3], ['normal', 3], ['globe', 3], ['stretch', 2], ['thickness', 1], ['wall', 1], ['rim', 1]]) geometry.setAttribute(key, new THREE.BufferAttribute(mesh[key], size));
  geometry.setIndex(new THREE.BufferAttribute(mesh.index, 1));
  const wanted = { geometry, body, size: level.bake ?? (level.edge <= 0.12 ? 2048 : level.edge <= 0.5 ? 1024 : 512) };
  const bake = at.seeds?.bake?.(wanted) ?? createBake(wanted);

  const calm = body.inside ? 0 : body.recipe.surface?.calm ?? 0;
  const ink = createInk({ body, level });
  const own = {
    ...ink.uniforms,
    uCalm: { value: calm },
    uSeed: { value: body.recipe.seed % 50000 },
    uSky: { value: bake.sky }, uRelief: { value: bake.relief }, uFlesh: { value: bake.flesh }, uMarks: { value: bake.marks },
    uTone: { value: new THREE.Color() },
    uDirt: { value: 0 }, uWet: { value: 0 }, uDry: { value: 0 }, uFlush: { value: 0 },
    uFlushed: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, uFlushedWide: { value: new THREE.Vector4(1, 1, 1, 1) },
    uInner: { value: 0 }, uInnerAt: { value: Array.from({ length: INNER }, () => new THREE.Vector3()) }, uInnerTo: { value: Array.from({ length: INNER }, () => new THREE.Matrix3()) }, uInnerDark: { value: new Float32Array(INNER) },
    uTorchAt: { value: new THREE.Vector3() }, uTorchColour: { value: new THREE.Vector3() },
  };
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: { ...shared, ...own }, vertexShader: VERTEX, fragmentShader: FRAGMENT,
    defines: { ...definesFor(level), ...(level.spread && { SPREADS: 1 }), ...(bake.marks && { MARKED: 1 }) },
  });
  const skin = new THREE.Mesh(geometry, material);
  skin.frustumCulled = false;
  skin.renderOrder = ORDER.skin;
  skin.userData.shade = shadeOf(shared);
  // The first time that it is drawn there is a card to make the rest of it on.
  skin.onBeforeRender = (renderer) => bake.run(renderer);
  const object = new THREE.Group().add(skin);
  // With few hairs the hair's own down is all there is.
  const down = body.inside || level.hairs < FEW ? null : createDown({ body, mesh, shared, level, count: Math.round(level.hairs * 0.75), own });
  if (down) object.add(down.object);

  // ─── What is hidden in him, for a light that goes through ───
  let hidden = [];
  const spot = [0, 0, 0];
  const inner = {
    /** list: [{ position, across, up, out, half: [x, y, z] cm, dark: 0 … 1 }], at rest, in the body's frame. */
    set(list) {
      hidden = list.slice(0, INNER);
      own.uInner.value = hidden.length;
      hidden.forEach(({ across, up, out, half, dark = 0.9 }, i) => {
        own.uInnerTo.value[i].set(...across.map((v) => v / half[0]), ...up.map((v) => v / half[1]), ...out.map((v) => v / half[2]));
        own.uInnerDark.value[i] = dark;
      });
    },
  };
  inner.set(body.parts.filter(({ kind, seen }) => SHAPES[kind] && ['half', 'under', 'deep'].includes(seen)).map((part) => {
    const [x, y, z, dark] = SHAPES[part.kind];
    return { ...part, half: [x, y, z].map((v) => v * part.size), dark };
  }));
  const pose = { scale: null, lean: null, dents: null };

  // ─── Where he was pressed ───
  const most = [0, 0, 0, 0];
  function flush(seconds) {
    const dents = shared.uPoseDents.value;
    for (let i = 0; i < 4; i++) {
      const spot = own.uFlushed.value[i];
      const deep = Math.max(0, dents[i * 8 + 3]);
      if (deep > 0.02) {
        if ((spot.x - dents[i * 8]) ** 2 + (spot.y - dents[i * 8 + 1]) ** 2 + (spot.z - dents[i * 8 + 2]) ** 2 > 0.04) {
          most[i] = 0;
          spot.set(dents[i * 8], dents[i * 8 + 1], dents[i * 8 + 2], 0);
        }
        own.uFlushedWide.value.setComponent(i, dents[i * 8 + 7]);
      }
      most[i] = Math.max(deep, most[i] * Math.exp(-seconds / FLUSHED));
      spot.w = Math.min(1, (most[i] - deep) * 0.8);
    }
  }

  let tone = null;
  function update(seconds, look) {
    ink.set(look.tattoos);
    if (look.tone !== tone) own.uTone.value.set(tone = look.tone);
    own.uDirt.value = look.dirt ?? 0;
    own.uWet.value = look.wet ?? 0;
    own.uFlush.value = look.flush ?? 0;
    own.uDry.value = look.dry ?? Math.max(0, (look.dirt ?? 0) - 0.5) * (1 - (look.wet ?? 0));
    if (look.torch) {
      own.uTorchAt.value.fromArray(look.torch.at);
      own.uTorchColour.value.fromArray(look.torch.colour);
    } else own.uTorchColour.value.set(0, 0, 0);
    flush(seconds);
    pose.scale = shared.uPoseScale.value;
    pose.lean = shared.uPoseLean.value;
    pose.dents = shared.uPoseDents.value;
    for (let i = 0; i < hidden.length; i++) {
      for (let a = 0; a < 3; a++) spot[a] = hidden[i].position[a];
      own.uInnerAt.value[i].fromArray(applyPose(spot, pose));
    }
  }
  update(0, at.look);
  return {
    object, update, inner,
    /** How far light goes under the skin before it comes out, cm. */
    // What is healthy has no red edge where the light ends on it.
    spread: calm > 0.5 ? [0.20, 0.13, 0.09] : [0.30, 0.12, 0.06],
    dispose: () => [geometry, material, skin.userData.shade, bake, down, ink].forEach((one) => one?.dispose()),
  };
}
