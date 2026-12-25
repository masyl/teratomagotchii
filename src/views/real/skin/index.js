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

/** What of him is known only a moment after his flesh became another one goes over in so long, s; so many pieces of his maps are made with one picture. */
const [SOFTLY, PIECES] = [0.35, 3];
/** How long a pressed spot stays flushed, s. */
const FLUSHED = 5;
/** Half the size along across, up and out, of its size; and how much of the light it takes. */
const SHAPES = {
  eye: [1, 1, 1, 0.75], tooth: [0.62, 0.62, 1, 0.92], bone: [1, 0.42, 0.42, 0.9], nail: [0.8, 1, 0.16, 0.5], thing: [0.9, 0.9, 0.6, 1],
};

export function createSkin(at) {
  let { body, mesh } = at;
  const { shared, level } = at;
  const geometry = new THREE.BufferGeometry();
  for (const [key, size] of [['position', 3], ['normal', 3], ['globe', 3], ['stretch', 2], ['thickness', 1], ['wall', 1], ['rim', 1]]) geometry.setAttribute(key, new THREE.BufferAttribute(mesh[key], size));
  geometry.setIndex(new THREE.BufferAttribute(mesh.index, 1));
  /** After those there is only room, for when he has them otherwise. */
  const lay = () => geometry.setDrawRange(0, mesh.web?.drawn ?? mesh.index.length);
  lay();
  const { thickness } = mesh;
  const size = level.bake ?? (level.edge <= 0.12 ? 2048 : level.edge <= 0.5 ? 1024 : 512);
  const bake = createBake({ geometry, body, size });
  /** Then one side of a cube takes the card as long as a picture. */
  const isLarge = size > 1024;

  const calmOf = () => (body.inside ? 0 : body.recipe.surface?.calm ?? 0);
  const calm = calmOf();
  const ink = createInk({ body, level });
  const own = {
    ...ink.uniforms,
    uCalm: { value: calm },
    uSeed: { value: body.recipe.seed % 50000 },
    uSky: { value: bake.sky }, uSkyNext: { value: bake.sky }, uSkyMix: { value: 0 }, uRelief: { value: bake.relief }, uFlesh: { value: bake.flesh }, uMarks: { value: bake.marks },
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
  skin.onBeforeRender = (renderer) => {
    if (isOther && bake.isDone) {
      bake.again(body, isOther, isOther === 'maps' ? moved() : null);
      isOther = null;
    }
    if (bake.isDone) return;
    bake.run(renderer, isHurried ? Infinity : isLarge && bake.isMaps ? 1 : PIECES);
    if (!bake.isDone || own.uSky.value === bake.sky) return;
    own.uSkyNext.value = bake.sky;
    if (isHurried) own.uSkyMix.value = 1;
    material.uniformsNeedUpdate = true;
  };
  let isHurried = false;
  /** What is on his skin is not what is drawn of it any more: 'flesh', only what colours it, or 'maps', all of it. */
  let isOther = null;
  /** Spots of his that were joined when it was looked what each of them sees. */
  let seen = null;
  const joined = () => {
    const all = new Uint8Array(mesh.count);
    for (let i = 0; i < mesh.index.length; i += 3) if (mesh.index[i] !== mesh.index[i + 1]) all[mesh.index[i]] = all[mesh.index[i + 1]] = all[mesh.index[i + 2]] = 1;
    return all;
  };
  const placesOf = ({ caps }) => caps.map(({ dir, east }) => [...dir, ...east]).join();
  let places = placesOf(body);
  /** Where his maps have them, and where they were moved from and to since then. */
  let mapped = body.caps;
  const moved = () => {
    const spots = [mapped, body.caps].flatMap((caps, k, all) => caps.filter((cap, i) => cap.dir.some((v, a) => v !== all[1 - k][i].dir[a]) || cap.east.some((v, a) => v !== all[1 - k][i].east[a])));
    mapped = body.caps;
    return spots.map(({ dir, reach }) => ({ dir, angle: 1.1 * Math.asin(Math.min(0.99, reach / 7)) }));
  };
  /** Its thickness goes from the one to the other. */
  let thick = null;
  seen = joined();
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
  const hide = () => inner.set(body.parts.filter(({ kind, seen }) => SHAPES[kind] && ['half', 'under', 'deep'].includes(seen)).map((part) => {
    const [x, y, z, dark] = SHAPES[part.kind];
    return { ...part, half: [x, y, z].map((v) => v * part.size), dark };
  }));
  hide();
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

  /** What was not known at once comes in softly. */
  function soften(seconds) {
    const step = isHurried ? 1 : seconds / SOFTLY;
    if (own.uSkyNext.value !== own.uSky.value) {
      own.uSkyMix.value = Math.min(1, own.uSkyMix.value + step);
      if (own.uSkyMix.value === 1) {
        [own.uSky.value, own.uSkyMix.value] = [own.uSkyNext.value, 0];
        thickness.forEach((v, i) => { if (v < 0) thickness[i] = -v; });
        geometry.attributes.thickness.needsUpdate = true;
      }
    }
    if (!thick) return;
    const k = Math.min(1, step / (1 - thick.done));
    thick.done = Math.min(1, thick.done + step);
    for (let i = 0; i < thickness.length; i++) {
      const v = Math.abs(thickness[i]);
      thickness[i] = Math.sign(thickness[i] || 1) * (v + (thick.to[i] - v) * k);
    }
    geometry.attributes.thickness.needsUpdate = true;
    if (thick.done === 1) thick = null;
  }

  let tone = null;
  function update(seconds, look) {
    if (seconds > 0 || isHurried) soften(seconds);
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
    /** The same triangles on another shape of him: `mesh` as body.fit() left it. */
    follow({ body: next }, isStill) {
      if (JSON.stringify(body.recipe.surface) !== JSON.stringify(next.recipe.surface)) isOther ??= 'flesh';
      body = next;
      ink.follow(next);
      hide();
      if (isStill) return;
      for (const key of ['position', 'normal', 'stretch', 'wall', 'rim']) geometry.attributes[key].needsUpdate = true;
      if (mesh.isRelaid) {
        geometry.attributes.globe.needsUpdate = geometry.index.needsUpdate = true;
        lay();
        // Only where they are is on the maps in a way that one sees; how far their patch goes can wait until he is let go.
        if (placesOf(next) !== places) isOther = 'maps';
        places = placesOf(next);
        const now = joined();
        for (let i = 0; i < now.length; i++) if (now[i] && !seen[i]) thickness[i] = -(Math.abs(thickness[i]) || 3);
        geometry.attributes.thickness.needsUpdate = true;
      }
      // What it began to look at is not so any more; its maps go on.
      if (!bake.isMaps) bake.again(null);
      own.uCalm.value = calmOf();
      down?.follow();
      thick = null;
      isHurried = false;
    },
    /** He stays like that: what is worked out from all of him, a little at a time; at once where nothing moves by itself. thickness: of each spot, made elsewhere. */
    rest({ thickness: found, isHurried: now = false }) {
      isHurried = now;
      thick = { to: found, done: 0 };
      seen = joined();
      isOther = null;
      mapped = body.caps;
      bake.again(body);
    },
    /** How far light goes under the skin before it comes out, cm. */
    // What is healthy has no red edge where the light ends on it.
    spread: calm > 0.5 ? [0.20, 0.13, 0.09] : [0.30, 0.12, 0.06],
    dispose: () => [geometry, material, skin.userData.shade, bake, down, ink].forEach((one) => one?.dispose()),
  };
}
