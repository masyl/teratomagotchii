import * as THREE from 'three';
import round from '../../body/first/round.js';
import { RADIUS, dirOf, frameAt } from '../../body/globe.js';
import { poseAll } from '../../body/index.js';
import { clamp, lerp } from '../../util/math.js';
import { worldMaterial } from '../../util/pixelTexture.js';
import { createSway } from '../../views/real/hair/sway.js';
import { HAIR } from '../hairConfig.js';
import { REST_HEIGHT } from '../shape.js';
import { createCarrier, createStrands, hold } from './strands.js';

/**
 * Gotchii's hair in the pixel 3D from the shared body (docs/BODY.md part 7.7): the hair of 3D realism as few and thick strands, in the world's own light. Which locks there
 * are, how long and how combed is in patches.js and hairdo.js, as with the other model, so the tools do not know which it is; this only draws them.
 */

/** Degrees that his first patches are combed by, as he is born; and those that the cream made. */
const COMBS = round.parts.filter(({ kind }) => kind === 'hair').map(({ comb }) => comb);
const COMB = 150;
/** A strand goes from how it was to how it is now in so many seconds; and so many locks are laid anew in one frame, unless all are. */
const SECONDS = 0.28;
const AT_ONCE = 14;
/** Half as wide as a strand is, cm, when a lock has eight. */
const WIDE = 0.25;
/** Under so much of its length it is a stub. */
const STUB = HAIR.short;
/** Darker at the root, and the band of light round a tuft, over the length of a strand; how much lighter or darker one is than another. */
const SHADE = [[0, 0.35], [0.3, 0.6], [0.55, 1.05], [0.75, 0.85], [1, 0.65]];
const TONES = [0.55, 1.4];
const shadeAt = (t) => {
  const i = Math.max(1, SHADE.findIndex(([at]) => at >= t));
  const [[a, x], [b, y]] = [SHADE[i - 1], SHADE[i]];
  return lerp(x, y, (t - a) / (b - a));
};
const smooth = (t) => t * t * (3 - 2 * t);

/** how: { most: strands in all, each: to a lock at most, nodes: to a strand }; the rest from createHair() of ../hair.js. → { mesh, update, told } */
export function createSharedHair(shape, body, { most, each, nodes }, { patches, hairdo, tones }) {
  let strands = createStrands(body, { eyes: shape.eyes, nodes });
  /** How often he has become another; and that one, as long as his hair was only carried to it. */
  let [turns, carried] = [0, null];
  const ring = nodes - 1;
  const corners = ring * 3 + 1;
  const room = Math.max(most, HAIR.locks);
  const live = (size) => new THREE.BufferAttribute(new Float32Array(room * corners * size), size).setUsage(THREE.DynamicDrawUsage);
  const [position, normal, color] = [live(3), live(3), live(3)];
  const index = [];
  for (let s = 0; s < room; s++) {
    const o = s * corners;
    for (let n = 0; n < ring - 1; n++) for (let k = 0; k < 3; k++) {
      const [a, b] = [o + n * 3 + k, o + n * 3 + ((k + 1) % 3)];
      index.push(a, a + 3, b, b, a + 3, b + 3);
    }
    for (let k = 0; k < 3; k++) index.push(o + (ring - 1) * 3 + k, o + ring * 3, o + (ring - 1) * 3 + ((k + 1) % 3));
  }
  const perStrand = (ring - 1) * 18 + 9;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', position);
  geometry.setAttribute('normal', normal);
  geometry.setAttribute('color', color);
  geometry.setIndex(index);
  geometry.setDrawRange(0, 0);
  const material = worldMaterial();
  Object.assign(material, { flatShading: false, vertexColors: true });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;

  /** lock → { key: what it was laid for, laid: how long it was then, strands: [{ …, was: its nodes before that, or null }], t: 0 … 1 on its way from those, own: its number for the sway } */
  const known = new Map();
  let sway = null;
  let swayFor = '';
  let last = null;
  let isFirst = true;
  const count = room * nodes;
  const pose = { from: new Float32Array(count * 3), normals: new Float32Array(count * 3), to: new Float32Array(count * 3), toNormals: new Float32Array(count * 3), into: new Float32Array(count), count };
  const [side, way, out, e1, e2, v] = Array.from({ length: 6 }, () => new THREE.Vector3());
  const turned = { position: new THREE.Vector3(), normal: new THREE.Vector3(), size: 1, shade: 1 };

  const goalOf = ({ grows, long }) => grows?.to ?? long;
  const seen = ({ long, grows }) => (Math.max(long, grows?.to ?? 0) < STUB ? 0 : 1);
  /** What a lock lies like: laid anew when this is another one. */
  function keyOf(lock, each) {
    const { style } = hairdo.of(lock.blotch);
    const { x, y, z } = lock.dir;
    const patch = patches.patches[lock.blotch];
    return [each, seen(lock), Math.round(x * 500), Math.round(y * 500), Math.round(z * 500), patch.serial, Math.round(patch.angle * 100), style ?? '', patches.bald.length, turns].join();
  }
  /** The bent lines of `one` as they are mixed now, up to `cut` of it, as nodes at rest. */
  function mixed(one, weights, cut, flat, target, o) {
    const { lines, was, t } = one;
    if (shape.ground < 1) for (const line of Object.values(lines)) if (line.carriedTo) hold(line);
    for (let n = 0; n < nodes; n++) {
      const at = (n / (nodes - 1)) * (nodes - 1) * cut;
      const i = Math.min(nodes - 2, at | 0);
      const f = at - i;
      for (let k = 0; k < 3; k++) {
        let sum = 0;
        for (const [state, weight] of weights) {
          const { on, off, held } = lines[state] ?? lines.dry;
          const [a, b] = [i * 3 + k, i * 3 + 3 + k];
          sum += weight * (lerp(on[a], on[b], f) + flat * lerp(off[a], off[b], f) + (1 - shape.ground) * lerp(held[a], held[b], f));
        }
        target[o + n * 3 + k] = was && t < 1 ? lerp(was[n * 3 + k], sum, smooth(t)) : sum;
      }
    }
  }
  /** How much of each of its lines a lock has now. */
  function weightsOf(lock, { tangle, wet }) {
    const { style, set } = hairdo.of(lock.blotch);
    const knots = smooth(clamp(tangle * 1.15));
    const damp = clamp(wet * 1.2) * (1 - 0.35 * knots);
    const styled = (style ? clamp(set) ** 0.7 : 0) * (1 - knots) * (1 - 0.6 * damp);
    const all = [['wet', damp], ['mad', knots * (1 - damp)], ['styled', styled * (1 - damp)]];
    all.push(['dry', 1 - all.reduce((sum, [, much]) => sum + much, 0)]);
    return all.filter(([, much]) => much > 0.003);
  }
  const cutOf = (lock, { laid }) => clamp(lock.long / laid, 0, 1);

  /** Every lock as it is to lie, a few in one frame. */
  function lay(each, state, dt) {
    if (carried?.isNew) carried.isNew = false;
    else if (carried) {
      // Nobody has shaped him since the last picture: his hair is laid on him as he is now.
      strands = createStrands(carried.body, { eyes: shape.eyes, nodes });
      carried = null;
      turns++;
    }
    let left = isFirst ? Infinity : AT_ONCE;
    for (const lock of patches.locks) {
      let it = known.get(lock);
      if (it) for (const one of it.strands) one.t = Math.min(1, one.t + dt / SECONDS);
      if (lock.gone) {
        known.delete(lock);
        continue;
      }
      const goal = Math.max(goalOf(lock), lock.long);
      const key = keyOf(lock, each);
      const isSame = it && it.key === key;
      if (isSame && Math.abs(goal / it.laid - 1) < 0.04) continue;
      if (left <= 0) continue;
      left--;
      const patch = patches.patches[lock.blotch];
      const from = patch.dir.toArray();
      const { style } = hairdo.of(lock.blotch);
      const { east, north } = frameAt(from);
      const angle = Math.PI / 2 + ((patch.born ? COMBS[patch.serial] : COMB) * Math.PI) / 180;
      const made = strands.lay({
        root: lock.dir.toArray(), name: lock.seed ?? `b${patches.locks.indexOf(lock)}`, long: goal,
        wide: clamp((patch.angle * RADIUS) / Math.sqrt(Math.max(1, (patch.angle * 57.3) ** 2 * HAIR.density * patch.thick)), 0.35, 0.85), length: lock.length,
      }, {
        from, comb: east.map((e, k) => e * Math.cos(angle) + north[k] * Math.sin(angle)), count: each, isBare: (dir) => patches.isBald(v.set(...dir), 0),
        style: style ? { name: style, way: style === 'spike' ? null : hairdo.wayOf(lock, way).toArray() } : null,
      });
      // From how it lay: shorter at once, everything else in a moment.
      const before = it && it.strands.length === made.length ? it.strands : null;
      const cut = it ? clamp(lock.long / it.laid, 0, 1) : 0;
      made.forEach((one, i) => {
        one.was = null;
        one.t = 1;
        if (!before || isFirst) return;
        one.was = new Float32Array(nodes * 3);
        mixed(before[i], state.weights.get(lock.blotch) ?? [['dry', 1]], cut, 1, one.was, 0);
        one.t = 0;
      });
      it = { key, laid: Math.max(goal, 1e-3), strands: made, lock };
      known.set(lock, it);
    }
    if (known.size > patches.locks.length) {
      const now = new Set(patches.locks);
      for (const lock of known.keys()) if (!now.has(lock)) known.delete(lock);
    }
    isFirst = false;
  }

  /** The springs of 3D realism, one for each lock: how far its tip is behind the flesh, cm. */
  function trail(dt, wet) {
    const all = [...known.values()];
    const key = all.map(({ key: own, laid }) => `${own}:${Math.round(laid * 4)}`).join(';');
    if (key !== swayFor) {
      swayFor = key;
      const before = sway && all.map(({ own }) => (own === undefined ? [0, 0, 0, 0] : [...sway.offset.subarray(own * 4, own * 4 + 4)]));
      sway = createSway(all.map(({ strands: [one], lock }) => {
        const { on, off } = one.lines.dry;
        return { tip: [0, 1, 2].map((k) => on[(nodes - 1) * 3 + k] + off[(nodes - 1) * 3 + k]), normal: one.normal, length: lock.length * lock.long };
      }));
      before?.forEach((offset, i) => sway.offset.set(offset, i * 4));
      all.forEach((it, i) => (it.own = i));
    }
    sway.step(dt, shape.numbers, wet);
  }

  const told = { strands: 0 };
  return {
    mesh,
    told,
    /** He is that one from now on: his hair goes along at once, and is laid anew in the pictures after that. */
    become(next) {
      const carry = createCarrier(next);
      for (const { strands: its } of known.values()) for (const one of its) {
        carry(one);
        one.was = null;
        one.t = 1;
      }
      carried = { body: next, isNew: true };
    },
    update({ tangle, wet, sway: jerk, wind, time = 0, covered, draped = 0, veil = 0, visible }) {
      mesh.visible = visible;
      const dt = last === null ? 0 : clamp(time - last, 0, 0.1);
      last = time;
      if (!visible) return;
      const standing = patches.locks.reduce((sum, { gone }) => sum + !gone, 0);
      const own = Math.max(1, Math.min(each, Math.floor(most / Math.max(1, standing))));
      const state = { tangle, wet, weights: new Map() };
      patches.patches.forEach((_, blotch) => state.weights.set(blotch, weightsOf({ blotch }, state)));
      lay(own, state, dt);
      trail(dt, wet);
      const blows = clamp(wind.length());
      const thick = WIDE * Math.sqrt(8 / own) ** 0.8;
      // ─── Where each is, before the pose ───
      let s = 0;
      for (const [lock, it] of known) {
        const cut = cutOf(lock, it);
        if (!(cut > 0.01)) continue;
        const flat = (lock.top ? 1 - 0.85 * covered : 1 - Math.max(0.3 * covered, lock.dir.y > 0.1 ? 0.8 * draped : 0)) * (1 - 0.95 * veil);
        const weights = state.weights.get(lock.blotch) ?? [['dry', 1]];
        const long = lock.length * lock.long;
        const loose = lock.long < STUB ? 0 : Math.min(1.25, long / 2.4) * flat;
        const lag = sway.offset.subarray(it.own * 4, it.own * 4 + 3);
        for (const one of it.strands) {
          if (s >= room) break;
          const o = s * nodes * 3;
          const { from, normals } = pose;
          mixed(one, weights, cut, flat, from, o);
          one.at = s++;
          one.wide = thick * lerp(0.85, 1.15, one.side) * (lock.long < STUB ? 0.6 : 0.6 + 0.4 * Math.min(1, lock.long)) * (1 + 0.15 * tangle) * (it.laid && lock.grows ? clamp(lock.long * 4) : 1);
          for (let n = 0; n < nodes; n++) {
            const t = n / (nodes - 1);
            const give = loose * t * t * (0.75 + 0.5 * one.luck);
            for (let k = 0; k < 3; k++) {
              normals[o + n * 3 + k] = one.normal[k];
              from[o + n * 3 + k] += lag[k] * give;
            }
          }
        }
      }
      told.strands = s;
      // ─── The pose, then what moves only its tips ───
      const isTurning = shape.turning;
      if (!isTurning) {
        pose.count = s * nodes;
        poseAll(pose, shape.numbers);
      }
      const [down, floor] = [shape.raise - REST_HEIGHT, shape.floor];
      const { to, toNormals, from } = pose;
      const [p, m, c] = [position.array, normal.array, color.array];
      const tone = v.set(tones.hair.r, tones.hair.g, tones.hair.b).lerp(way.set(tones.matted.r, tones.matted.g, tones.matted.b), clamp(tangle * 0.85 + wet * 0.3)).toArray();
      for (const [lock, it] of known) for (const one of it.strands) {
        if (one.at === undefined || one.at >= s) continue;
        const a = one.at * nodes * 3;
        let size = 1;
        if (isTurning) for (let n = 0; n < nodes; n++) {
          shape.turned(from.subarray(a + n * 3, a + n * 3 + 3), turned);
          turned.position.toArray(to, a + n * 3);
          turned.normal.toArray(toNormals, a + n * 3);
          if (!n) size = turned.size;
        } else for (let n = 0; n < nodes; n++) to[a + n * 3 + 1] += down;
        const reach = Math.hypot(to[a + ring * 3] - to[a], to[a + ring * 3 + 1] - to[a + 1], to[a + ring * 3 + 2] - to[a + 2]);
        const long = lock.length * lock.long;
        const give = lock.long < STUB ? 0 : Math.min(1.3, long / 2.2) * (1 - 0.9 * veil) * (lock.top ? 1 - 0.9 * covered : 1);
        out.fromArray(toNormals, a);
        if (blows > 0.02) {
          way.copy(wind).divideScalar(blows);
          way.x += (one.luck - 0.5) * 0.4;
          way.z += (one.side - 0.5) * 0.4;
          way.addScaledVector(out, Math.max(0, -way.dot(out)) + 0.22).normalize();
        }
        const pull = blows * (1 - 0.35 * wet) * 0.85 * (give ? 1 : 0);
        for (let n = 1; n < nodes; n++) {
          const t = n / (nodes - 1);
          const i = a + n * 3;
          to[i] += jerk.x * give * t * t * 0.8;
          to[i + 1] += jerk.y * give * t * t * 0.8;
          to[i + 2] += jerk.z * give * t * t * 0.8;
          if (pull > 0.01) {
            const flutter = 1 + 0.18 * Math.sin(time * 21 + one.luck * 40 - t * 2) + 0.1 * Math.sin(time * 34 + one.side * 40);
            const far = Math.max(reach, long * 0.8) * t * flutter;
            const by = pull * Math.min(1, t * 1.6);
            for (let k = 0; k < 3; k++) to[i + k] = lerp(to[i + k], to[a + k] + way.getComponent(k) * far, by);
          }
          if (to[i + 1] < floor + 0.12) to[i + 1] = floor + 0.12;
        }
        // ─── Round it: three corners at each node, a tip ───
        const wide = one.wide * size;
        side.set(to[a + ring * 3] - to[a], to[a + ring * 3 + 1] - to[a + 1], to[a + ring * 3 + 2] - to[a + 2]).cross(out);
        if (side.lengthSq() < 1e-4) side.set(out.z, 0.1, -out.x);
        side.normalize();
        const b = one.at * corners * 3;
        const light = lerp(...TONES, one.luck);
        for (let n = 0; n < nodes; n++) {
          const i = a + n * 3;
          const [h, l] = [a + Math.min(ring, n + 1) * 3, a + Math.max(0, n - 1) * 3];
          way.set(to[h] - to[l], to[h + 1] - to[l + 1], to[h + 2] - to[l + 2]);
          if (way.lengthSq() < 1e-8) way.copy(out);
          way.normalize();
          e1.copy(side).addScaledVector(way, -side.dot(way)).normalize();
          e2.crossVectors(e1, way);
          if (e2.dot(out) < 0) (e1.negate(), e2.negate());
          const t = n / ring;
          const shade = shadeAt(t) * light;
          const r = wide * (n === 0 ? 0.9 : t < 0.4 ? 1.05 : lerp(1.05, 0.5, (t - 0.4) / 0.6));
          for (let k = 0; k < (n === ring ? 1 : 3); k++) {
            const angle = (k / 3) * Math.PI * 2 + Math.PI / 2;
            const [x, y] = n === ring ? [0, 0] : [Math.cos(angle), Math.sin(angle)];
            const q = b + (n * 3 + k) * 3;
            const sunk = n ? 0 : 0.3 * size;
            p[q] = to[i] + (e1.x * x + e2.x * y * 0.7) * r - out.x * sunk;
            p[q + 1] = to[i + 1] + (e1.y * x + e2.y * y * 0.7) * r - out.y * sunk;
            p[q + 2] = to[i + 2] + (e1.z * x + e2.z * y * 0.7) * r - out.z * sunk;
            // Half as round as it is: a tuft has one light side, not a light side for each strand.
            const nx = e1.x * x * 0.55 + e2.x * (y * 0.4 + 0.35) + out.x * 0.55;
            const ny = e1.y * x * 0.55 + e2.y * (y * 0.4 + 0.35) + out.y * 0.55;
            const nz = e1.z * x * 0.55 + e2.z * (y * 0.4 + 0.35) + out.z * 0.55;
            const by = 1 / (Math.hypot(nx, ny, nz) || 1);
            m[q] = nx * by;
            m[q + 1] = ny * by;
            m[q + 2] = nz * by;
            for (let j = 0; j < 3; j++) c[q + j] = tone[j] * shade;
          }
        }
      }
      geometry.setDrawRange(0, s * perStrand);
      for (const attribute of [position, normal, color]) attribute.needsUpdate = true;
    },
  };
}
