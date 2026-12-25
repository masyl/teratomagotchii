import * as THREE from 'three';
import { clamp, lerp } from '../util/math.js';
import { mulberry32 } from '../util/rng.js';
import { worldMaterial } from '../util/pixelTexture.js';
import { createHairdo } from './hairdo.js';
import { CARE } from './careConfig.js';
import { direction, makeAnchor, updateAnchor } from './shape.js';

/** Three blotches of hair: fat bent locks that stand up when brushed and hang in clumps when tangled. */

const DEG = Math.PI / 180;
export const BLOTCHES = [
  { dir: direction(-50, 67), angle: 23 * DEG, locks: 15, length: 2.6 },
  { dir: direction(84, 32), angle: 18 * DEG, locks: 9, length: 2.1 },
  { dir: direction(-54, -4), angle: 14 * DEG, locks: 6, length: 1.5 },
];
const CLUMP = 4; // locks that stick together when matted
const CALM = new THREE.Vector3();
const DOWN = new THREE.Vector3(0, -1, 0);

/** `tones`: skinTones(), live. */
export function createHair(shape, tones) {
  const rng = mulberry32(23);
  const locks = [];
  for (const blotch of BLOTCHES) {
    const a = new THREE.Vector3().crossVectors(blotch.dir, DOWN).normalize();
    const b = new THREE.Vector3().crossVectors(blotch.dir, a);
    for (let i = 0; i < blotch.locks; i++) {
      // A sunflower spread: even, never in rows.
      const out = Math.sqrt((i + 0.5) / blotch.locks) * blotch.angle * 0.92;
      const turn = i * 2.4;
      const spread = new THREE.Vector3().addScaledVector(a, Math.cos(turn)).addScaledVector(b, Math.sin(turn));
      const dir = blotch.dir.clone().multiplyScalar(Math.cos(out)).addScaledVector(spread, Math.sin(out)).normalize();
      locks.push({
        dir,
        /** Where it was at the start; how long it is, 0..1 of that; it has come up in another place since it was cut. */
        first: dir.clone(),
        long: 1,
        strayed: false,
        anchor: makeAnchor(dir),
        spread: spread.multiplyScalar(0.25 + 0.5 * (out / blotch.angle)),
        jitter: new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5),
        length: blotch.length * (0.8 + rng() * 0.45),
        /** On top of his head: what lies over him presses it flat. */
        top: blotch.dir.y > 0.8,
        blotch: BLOTCHES.indexOf(blotch),
        clump: `${BLOTCHES.indexOf(blotch)}:${Math.floor(i / CLUMP)}`,
        mid: new THREE.Vector3(),
        tip: new THREE.Vector3(),
      });
    }
  }
  const clumps = new Map();
  for (const lock of locks) clumps.set(lock.clump, [...(clumps.get(lock.clump) ?? []), lock]);

  // Each lock: a triangle at the root, a fatter triangle in the middle, a tip.
  const VERTS = 7;
  const position = new THREE.BufferAttribute(new Float32Array(locks.length * VERTS * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const index = [];
  for (let l = 0; l < locks.length; l++) {
    const o = l * VERTS;
    for (let k = 0; k < 3; k++) {
      const n = (k + 1) % 3;
      index.push(o + k, o + n, o + 3 + k, o + n, o + 3 + n, o + 3 + k, o + 3 + k, o + 3 + n, o + 6);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', position);
  geometry.setIndex(index);
  const material = worldMaterial();
  material.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;

  const hairdo = createHairdo(BLOTCHES);
  /** The middle of each blotch, as he is squashed now. */
  const middles = BLOTCHES.map(({ dir }) => makeAnchor(dir));

  const fall = new THREE.Vector3();
  const v = new THREE.Vector3();
  const along = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const middle = new THREE.Vector3();

  const ring = (offset, centre, radius) => {
    for (let k = 0; k < 3; k++) {
      const angle = (k / 3) * Math.PI * 2;
      v.copy(centre).addScaledVector(e1, Math.cos(angle) * radius).addScaledVector(e2, Math.sin(angle) * radius);
      position.setXYZ(offset + k, v.x, v.y, v.z);
    }
  };

  /** Puts a lock on another spot of his skin. */
  function plant(lock, dir) {
    lock.dir.copy(dir);
    lock.anchor.dir.copy(dir);
    updateAnchor(lock.anchor);
  }
  /** One that was cut to the skin may come up a little outside its patch. */
  function stray(lock) {
    const { from, to } = CARE.scissors.strays;
    const { dir: centre, angle } = BLOTCHES[lock.blotch];
    v.copy(lock.first).addScaledVector(centre, -lock.first.dot(centre)).normalize();
    // Up and back: never into his face.
    if (v.z > 0) v.z *= -1;
    v.addScaledVector(centre, -v.dot(centre)).normalize();
    const out = angle + lerp(from, to, rng()) * DEG;
    plant(lock, e1.copy(centre).multiplyScalar(Math.cos(out)).addScaledVector(v, Math.sin(out)).normalize());
    lock.strayed = true;
  }

  return {
    mesh,
    /** The scissors close at `dir`: the locks there are shorter. → how much hair came off, 1: a whole patch of it */
    trim(dir, reach = CARE.scissors.reach) {
      const { leaves, least, strays } = CARE.scissors;
      let cut = 0;
      for (const lock of locks) {
        if (lock.dir.angleTo(dir) > reach * DEG) continue;
        const was = lock.long;
        lock.long = Math.max(least, was * leaves);
        cut += (was - lock.long) / 6;
        if (lock.long === least && was > least && !lock.strayed && rng() < strays.share) stray(lock);
      }
      return cut;
    },
    /** How long all of it is, 0..1. */
    get long() {
      return locks.reduce((sum, { long }) => sum + long, 0) / locks.length;
    },
    /** How many locks are not where they were at the start. */
    get strays() {
      return locks.filter(({ strayed }) => strayed).length;
    },
    grow(dt) {
      for (const lock of locks) lock.long = Math.min(1, lock.long + dt / CARE.scissors.grows);
    },
    /** All of it again, where it was. */
    whole() {
      for (const lock of locks) {
        Object.assign(lock, { long: 1, strayed: false });
        plant(lock, lock.first);
      }
    },
    /** What is not as at the start: [which, long, x, y, z of where it is now]. */
    save: () => locks.flatMap(({ long, strayed, dir }, i) => (long < 1 || strayed ? [[i, +long.toFixed(3), ...(strayed ? dir.toArray().map((n) => +n.toFixed(3)) : [])]] : [])),
    load(data) {
      this.whole();
      if (!Array.isArray(data)) return;
      for (const [i, long, ...at] of data) {
        if (!locks[i] || !Number.isFinite(long)) continue;
        locks[i].long = clamp(long, CARE.scissors.least, 1);
        if (at.length === 3 && at.every(Number.isFinite)) {
          plant(locks[i], v.fromArray(at).normalize());
          locks[i].strayed = true;
        }
      }
    },
    /** What the comb made of it (hairdo.js). */
    hairdo,
    /** `sway`: how far the tips trail, cm (object frame); `wind` (0..1 long, object frame): they stream with it, and flutter; `covered` 0..1: something lies over his head; `veil`: over all of him. */
    update({ tangle, wet, sway, wind = CALM, time = 0, covered, veil = 0, visible }) {
      mesh.visible = visible;
      if (!visible) return;
      const blows = clamp(wind.length());
      const droop = clamp(tangle + wet * 0.35);
      material.color.copy(tones.hair).lerp(tones.matted, clamp(tangle * 0.85 + wet * 0.3));
      for (const anchor of middles) shape.surface(anchor);
      for (const lock of locks) {
        const { anchor, spread, jitter, length, top, blotch, mid, tip, long } = lock;
        const { position: root, normal } = shape.surface(anchor);
        const reach = length * long * anchor.size * (top ? 1 - 0.8 * covered : 1) * (1 - 0.95 * veil);
        fall.copy(DOWN).addScaledVector(normal, -DOWN.dot(normal));
        if (fall.lengthSq() < 0.04) fall.copy(spread);
        fall.normalize();
        mid.copy(root)
          .addScaledVector(normal, reach * lerp(0.52, 0.26, droop))
          .addScaledVector(spread, reach * 0.3 * (1 - droop))
          .addScaledVector(fall, reach * 0.42 * droop)
          .addScaledVector(jitter, reach * lerp(0.12, 0.65, tangle))
          .addScaledVector(sway, 0.35 * anchor.size);
        tip.copy(root)
          .addScaledVector(normal, reach * lerp(0.95, 0.16, droop))
          .addScaledVector(spread, reach * 0.85 * (1 - droop))
          .addScaledVector(fall, reach * 1.45 * droop)
          .addScaledVector(jitter, reach * lerp(0.2, 0.5, tangle))
          .addScaledVector(sway, anchor.size);
        hairdo.arrange(lock, reach, middles[blotch].position, mid, tip);
        if (blows < 0.02) continue;
        // Bent over and away with the wind, the tips farther; each flutters at its own time.
        const flutter = 1 + 0.22 * Math.sin(time * 21 + jitter.x * 40) + 0.12 * Math.sin(time * 34 + jitter.z * 40);
        v.copy(wind).divideScalar(blows).addScaledVector(jitter, 0.35);
        const lies = Math.max(0, -v.dot(normal));
        v.addScaledVector(normal, lies + 0.25).normalize();
        const pull = 0.85 * blows * (1 - 0.35 * wet);
        mid.lerp(along.copy(root).addScaledVector(v, reach * 0.62), pull * 0.6);
        tip.lerp(along.copy(root).addScaledVector(v, reach * 1.45 * flutter), pull);
      }
      for (const members of clumps.values()) {
        middle.set(0, 0, 0);
        for (const { tip } of members) middle.addScaledVector(tip, 1 / members.length);
        for (const { tip } of members) tip.lerp(middle, 0.75 * tangle);
      }
      locks.forEach(({ anchor, mid, tip, long }, l) => {
        const o = l * VERTS;
        along.subVectors(tip, anchor.position).normalize();
        e1.crossVectors(along, anchor.normal);
        if (e1.lengthSq() < 1e-3) e1.set(1, 0, 0);
        e1.normalize();
        e2.crossVectors(along, e1);
        const width = lerp(0.6, 0.66, tangle) * anchor.size * (0.55 + 0.45 * long);
        v.copy(anchor.position).addScaledVector(anchor.normal, -0.3 * anchor.size);
        ring(o, middle.copy(v), width);
        ring(o + 3, mid, width * lerp(1.05, 0.85, tangle));
        position.setXYZ(o + 6, tip.x, tip.y, tip.z);
      });
      position.needsUpdate = true;
    },
  };
}
