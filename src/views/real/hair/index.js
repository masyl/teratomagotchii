import * as THREE from 'three';
import { ORDER, SHADE_FRAGMENT, blendsInto, blendsOver, definesFor } from '../common.js';
import { growDown } from './down.js';
import { STATES, growHair } from './grow.js';
import { FEW, downOf, mostOf } from './most.js';
import { CAST_FRAGMENT, CAST_VERTEX, DOWN_VERTEX, HAIR_FRAGMENT, HAIR_VERTEX, ROOT_FRAGMENT, ROOT_VERTEX, SHADE_VERTEX, WIDE } from './shaders.js';
import { createSeats } from './seat.js';
import { createSway } from './sway.js';
import { tellHairs } from '../tattoos/ink.js';

/**
 * Gotchii's hair (docs/BODY.md parts 8 and 10, body-hair): patches, single coarse ones, lashes that are only begun, and the down over all of him.
 * Which hairs there are: grow.js and down.js, once. What changes (pose, light, wet, tangle, dirt, sway): uniforms, so nothing is grown anew.
 */

/** One hair in so many throws its fine shadow on the skin, and that one for all of them. */
const CAST_EVERY = 4;
/** Under so many cm to a pixel he is near. */
const NEAR = 0.0065;

/** A ribbon: x is its side, −1 or 1, y goes from 0 at the root to 1. */
function ribbon(segments) {
  const points = [];
  const index = [];
  for (let k = 0; k <= segments; k++) {
    points.push(-1, k / segments, 0, 1, k / segments, 0);
    if (k) index.push(k * 2 - 2, k * 2 - 1, k * 2, k * 2, k * 2 - 1, k * 2 + 1);
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setIndex(index);
  return geometry;
}
/** Numbers as a picture, `size` of them to a spot. */
function pictureOf(data, size = 4) {
  const high = Math.max(1, Math.ceil(data.length / size / WIDE));
  const whole = new Float32Array(WIDE * high * size);
  whole.set(data);
  const picture = new THREE.DataTexture(whole, WIDE, high, size === 4 ? THREE.RGBAFormat : THREE.RedFormat, THREE.FloatType);
  picture.needsUpdate = true;
  return picture;
}

export function createHair(at) {
  let { body } = at;
  const { mesh, shared, level } = at;
  const isCalm = (body.recipe.surface?.calm ?? 0) > 0.5;
  const nodes = level.segments + 1;
  const grown = at.seeds?.hair ?? growHair({ body, nodes, most: mostOf(level.hairs) });
  const down = body.inside || at.down === false ? { count: 0 } : growDown({ body, mesh, count: downOf(level.hairs) });
  tellHairs(body, grown);
  const { count, single } = grown;
  const locks = grown.locks.map(({ root, tip, normal, ...lock }) => ({ ...lock, root: [...root], tip: [...tip], normal: [...normal] }));
  /** As they lie on another shape of him than the one they grew on: lists of his own (seat.js). */
  let [mine, seats] = [grown, null];
  const sway = createSway(locks);

  const [lines, about, swaying, order] = [pictureOf(grown.lines), pictureOf(grown.about), pictureOf(sway.offset), pictureOf(Float32Array.from({ length: Math.max(1, count) }, (_, i) => i), 1)];
  const over = blendsOver(THREE);
  /** A shadow takes light away before it goes into the flesh. */
  const dims = { ...blendsInto(THREE), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 };

  const own = {
    uLines: { value: lines }, uAbout: { value: about }, uSway: { value: swaying }, uOrder: { value: order }, uCount: { value: count },
    uTangle: { value: 0 }, uWet: { value: 0 }, uGrease: { value: 0 }, uTone: { value: new THREE.Color() }, uPigment: { value: new THREE.Vector2() },
    uPixel: { value: 0.0003 }, uTexel: { value: 0.0003 }, uSoft: { value: level.samples ? 1 : 1.15 }, uDented: { value: false }, uSingle: { value: single }, uEveryShade: { value: 3 }, uEveryCast: { value: CAST_EVERY },
  };
  const uniforms = { ...shared, ...own };
  const material = (vertexShader, fragmentShader, more) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, defines: { ...definesFor(level), NODES: nodes }, vertexShader, fragmentShader, side: THREE.DoubleSide, ...more });

  /** How many are drawn when it is one in `every`. */
  const some = (every) => single + Math.floor((count - single) / every);
  const object = new THREE.Group();
  const made = [lines, about, swaying, order];
  const put = (geometry, instances, look, renderOrder) => {
    geometry.instanceCount = instances;
    made.push(geometry, look);
    const one = new THREE.Mesh(geometry, look);
    one.frustumCulled = false;
    one.renderOrder = renderOrder;
    one.visible = instances > 0;
    object.add(one);
    return one;
  };
  const few = level.hairs < FEW;
  const cast = put(ribbon(few ? 2 : 6), some(CAST_EVERY), material(CAST_VERTEX, CAST_FRAGMENT, dims), ORDER.parts + 0.2);
  // Only for the map of the shadows: in the picture there are none of it.
  const caster = put(ribbon(few ? 3 : Math.min(level.segments, 8)), count, material(SHADE_VERTEX, SHADE_FRAGMENT), 0);
  caster.userData.shade = caster.material;
  const roots = put(ribbon(1), count, material(ROOT_VERTEX, ROOT_FRAGMENT, dims), ORDER.parts + 0.1);
  // From afar a line needs fewer points; at `full`, one that is near lies on a curve between its points.
  const [far, near] = few ? [ribbon(3), ribbon(4)] : [ribbon(Math.max(6, level.segments - 4)), ribbon(level.segments * (level.edge < 0.15 ? 2 : 1))];
  const strands = put(far, count, material(HAIR_VERTEX, HAIR_FRAGMENT, over), ORDER.hair);
  near.instanceCount = count;
  const [downFar, downNear] = [ribbon(2), ribbon(few ? 2 : 4)];
  const fuzz = put(downFar, down.count, material(DOWN_VERTEX, HAIR_FRAGMENT, over), ORDER.hair - 0.1);
  downNear.instanceCount = down.count;
  if (down.count) for (const [key, list, size] of [['aRoot', down.root, 4], ['aOut', down.out, 4], ['aWay', down.way, 4], ['aDark', down.dark, 1]]) {
    const attribute = new THREE.InstancedBufferAttribute(list, size);
    for (const geometry of [downFar, downNear]) geometry.setAttribute(key, attribute);
  }
  made.push(near, downNear);

  // ─── From the back to the front ───
  const middles = new Float32Array(count * 3);
  function halve() {
    for (let i = 0; i < count; i++) for (let a = 0; a < 3; a++) middles[i * 3 + a] = mine.lines[(i * nodes + (nodes >> 1)) * 4 + a];
  }
  halve();
  const last = new THREE.Vector3(999, 0, 0);
  const away = new Float32Array(count);
  const keys = new Uint16Array(count);
  const bins = new Uint32Array(513);
  function sort(eye) {
    let [least, most] = [Infinity, -Infinity];
    for (let i = 0; i < count; i++) {
      const d = Math.hypot(middles[i * 3] - eye.x, middles[i * 3 + 1] - eye.y, middles[i * 3 + 2] - eye.z);
      away[i] = d;
      if (d < least) least = d;
      if (d > most) most = d;
    }
    bins.fill(0);
    const k = 511 / (most - least || 1);
    for (let i = 0; i < count; i++) {
      keys[i] = (most - away[i]) * k;
      bins[keys[i] + 1]++;
    }
    for (let b = 1; b < 513; b++) bins[b] += bins[b - 1];
    for (let i = 0; i < count; i++) order.image.data[bins[keys[i]]++] = i;
    order.needsUpdate = true;
  }
  let azimuth = null;
  let close = false;
  const before = (renderer, scene, camera, geometry, used) => {
    const high = renderer.getRenderTarget()?.height ?? renderer.domElement.height;
    const pixel = 2 / (camera.projectionMatrix.elements[5] * high);
    if (geometry === caster.geometry) {
      const shade = shared.uShade.value === null;
      // As many of them as make up for being drawn wider than they are.
      const every = Math.max(1, (0.75 * pixel * camera.position.length()) / 0.0028);
      geometry.instanceCount = shade ? some(every) : 0;
      own.uEveryShade.value = every;
      own.uTexel.value = pixel;
    } else own.uPixel.value = pixel;
    if (used === strands.material && !camera.userData.aside) {
      close = pixel * Math.max(1, camera.position.length() - 7) < NEAR;
      if (last.distanceTo(camera.position) > 0.8) sort(last.copy(camera.position));
      const now = Math.atan2(camera.position.x, camera.position.z);
      if (azimuth !== null) sway.turn(Math.atan2(Math.sin(now - azimuth), Math.cos(now - azimuth)));
      azimuth = now;
    }
    used.uniformsNeedUpdate = true;
  };
  for (const one of [cast, caster, roots, fuzz, strands]) one.onBeforeRender = before;

  const hair = {
    object,
    /** What there is, for the checks. */
    told: { hairs: count, down: down.count, locks: locks.length, states: STATES },
    layers: { cast, caster, roots, down: fuzz, strands },
    update(seconds, look) {
      const tone = own.uTone.value.set(look.tone);
      // Fair skin: a dull light brown; the darker the skin the darker the hair, as in newborns.
      const light = 0.2126 * tone.r + 0.7152 * tone.g + 0.0722 * tone.b;
      // A newborn's is fair; the healthy one has the dark tufts of the pixel 3D.
      const dark = Math.max(0, 1 - light / 0.5) ** 1.3;
      if (isCalm) own.uPigment.value.set(1.75 + 3.4 * dark, 0.35);
      else own.uPigment.value.set(0.95 + 6 * dark, 0.85);
      strands.geometry = close ? near : far;
      fuzz.geometry = close ? downNear : downFar;
      own.uDented.value = [3, 11, 19, 27].some((i) => shared.uPoseDents.value[i] !== 0);
      own.uTangle.value = look.tangle ?? 0;
      own.uGrease.value = Math.max(look.dirt ?? 0, 0.85 * (look.tangle ?? 0));
      own.uWet.value = Math.max(look.wet ?? 0, body.inside ? 0.9 : 0);
      if (seconds > 0) {
        hair.swayed = sway.step(seconds, { scale: shared.uPoseScale.value, lean: shared.uPoseLean.value, dents: shared.uPoseDents.value }, own.uWet.value);
        swaying.image.data.set(sway.offset);
        swaying.needsUpdate = true;
      }
    },
    /** The same hairs on another shape of his flesh; `hair`: what grew there. false: it is another head of hair, that has to be made. */
    follow({ body: next, seeds: { hair: its } }, isStill) {
      if (its !== at.seeds?.hair || down.count || (next.recipe.surface?.calm ?? 0) > 0.5 !== isCalm) return false;
      if (!seats) {
        mine = { ...grown, lines: grown.lines.slice(), about: grown.about.slice(), locks };
        seats = createSeats(mine, body);
      }
      if (isStill && seats.isAt(next)) {
        tellHairs(next, mine);
        body = next;
        return true;
      }
      body = next;
      seats.move(next);
      tellHairs(next, mine);
      halve();
      last.set(999, 0, 0);
      for (const [picture, data] of [[lines, mine.lines], [about, mine.about]]) {
        picture.image.data.set(data);
        picture.needsUpdate = true;
      }
      return true;
    },
    /** How far the farthest tip is from its place, cm. */
    swayed: 0,
    dispose: () => made.forEach((one) => one.dispose()),
  };
  hair.update(0, at.look);
  // Grown for parts that were somewhere else a moment ago.
  if (at.was) hair.follow(at, true);
  return hair;
}
