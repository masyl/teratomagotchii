import * as THREE from 'three';
import { clamp, lerp } from '../util/math.js';
import { worldMaterial } from '../util/pixelTexture.js';
import { createHairdo } from './hairdo.js';
import { HAIR } from './hairConfig.js';
import { BENDS, createFall } from './hairFall.js';
import { createPatches } from './patches.js';

/**
 * Gotchii's hair as it is drawn: fat bent locks that stand up when brushed and hang in clumps when tangled; long ones fall (hairFall.js), shorn ones are stubs
 * on a dotted skin. Where they stand and how long they are is in patches.js.
 */

export { BLOTCHES } from './patches.js';

const CALM = new THREE.Vector3();
const DOWN = new THREE.Vector3(0, -1, 0);
/** Between these lengths a lock goes from the one that stands to the one that falls. */
const FALLS = [1, 1.5];
/** How much of the hair's colour the skin under it takes, by how much of it is hair (patches.js, `level`): between the stubs, and at them. */
const SHADE = [[0, 0], [0.1, 0.55], [0.24, 0.6], [0.45, 0.66], [0.72, 0.72]];
/** A stub still shows, cm. */
const STUB = 0.3;

/** `tones`: skinTones(), live. `draw`: how the locks are drawn, if not as here: { patches, hairdo, tones } → { mesh, update } (shared/hair.js). */
export function createHair(shape, tones, draw = (what) => drawLocks(shape, what)) {
  const patches = createPatches();
  const hairdo = createHairdo(patches.patches);
  patches.dropped = hairdo.drop;
  const { mesh, update } = draw({ patches, hairdo, tones });

  return {
    mesh,
    /** Where it stands, how long it is: everything that is done to it (patches.js). */
    patches,
    trim: patches.trim,
    grow: patches.grow,
    whole: patches.whole,
    get long() {
      return patches.long;
    },
    get strays() {
      return patches.strays;
    },
    /** Changes with the colour of the skin under it. */
    get version() {
      return patches.version;
    },
    /** The skin under it: `c` is the colour of the skin's triangle `face`, whose middle is at `dir`. */
    over(dir, face, c) {
      const level = patches.levelAt(dir);
      if (level > 0) c.lerp(tones.hair, SHADE[level][(face * 7919) % 5 < 2 ? 1 : 0]);
    },
    /** What the comb made of it (hairdo.js). */
    hairdo,
    update,
  };
}

function drawLocks(shape, { patches, hairdo, tones }) {
  const { locks } = patches;

  // Each lock: a triangle at the root, a fatter one in the middle, a tip. A long one has more rings between the middle and the tip, which are
  // otherwise in the same place as the middle. There is room for the most locks from the start; those that are not there are all in one point.
  const VERTS = 7;
  const MORE = 9;
  const MOST = HAIR.locks;
  const position = new THREE.BufferAttribute(new Float32Array(MOST * (VERTS + MORE) * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const index = [];
  for (let l = 0; l < MOST; l++) {
    const o = l * VERTS;
    const x = MOST * VERTS + l * MORE;
    const between = (a, b) => {
      for (let k = 0; k < 3; k++) {
        const n = (k + 1) % 3;
        index.push(a + k, a + n, b + k, a + n, b + n, b + k);
      }
    };
    between(o, o + 3);
    between(o + 3, x);
    between(x, x + 3);
    between(x + 3, x + 6);
    for (let k = 0; k < 3; k++) index.push(x + 6 + k, x + 6 + ((k + 1) % 3), o + 6);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', position);
  geometry.setIndex(index);
  const material = worldMaterial();
  material.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;

  const falls = createFall(shape, { styleOf: ({ blotch }) => hairdo.of(blotch), sideOf: hairdo.wayOf });

  const fall = new THREE.Vector3();
  const v = new THREE.Vector3();
  const along = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const middle = new THREE.Vector3();
  const clumps = new Map();
  /** How many locks were drawn last. */
  let drawn = 0;

  const ring = (offset, centre, radius) => {
    for (let k = 0; k < 3; k++) {
      const angle = (k / 3) * Math.PI * 2;
      v.copy(centre).addScaledVector(e1, Math.cos(angle) * radius).addScaledVector(e2, Math.sin(angle) * radius);
      position.setXYZ(offset + k, v.x, v.y, v.z);
    }
  };
  /** e1, e2 across `along`. */
  const across = (normal) => {
    e1.crossVectors(along, normal);
    if (e1.lengthSq() < 1e-3) e1.set(1, 0, 0);
    e1.normalize();
    e2.crossVectors(along, e1);
  };

  return {
    mesh,
    /** `sway`: how far the tips trail, cm (object frame); `wind` (0..1 long, object frame): they stream with it, and flutter; `covered` 0..1: something lies over his head; `veil`: over all of him. */
    update({ tangle, wet, sway, wind = CALM, time = 0, covered, veil = 0, visible }) {
      mesh.visible = visible;
      if (!visible) return;
      const blows = clamp(wind.length());
      const droop = clamp(tangle + wet * 0.35);
      material.color.copy(tones.hair).lerp(tones.matted, clamp(tangle * 0.85 + wet * 0.3));
      for (const patch of patches.patches) shape.surface(patch.middle);
      for (const lock of locks) {
        const { anchor, spread, jitter, length, top, blotch, mid, tip, long } = lock;
        const { position: root, normal } = shape.surface(anchor);
        const stands = Math.min(long, FALLS[1]);
        // (The same as it always was, up to the length he is born with.)
        const lies = (top ? 1 - 0.8 * covered : 1) * (1 - 0.95 * veil);
        const reach = (long < HAIR.short ? Math.max(length * long, STUB * clamp(long / HAIR.stubble)) : length * stands) * anchor.size * lies;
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
        if (long < HAIR.short) {
          // A stub does not swing.
          mid.addScaledVector(sway, -0.35 * anchor.size);
          tip.addScaledVector(sway, -anchor.size);
        }
        hairdo.arrange(lock, reach, patches.patches[blotch].middle.position, mid, tip);
        if (blows < 0.02) continue;
        // Bent over and away with the wind, the tips farther; each flutters at its own time.
        const flutter = 1 + 0.22 * Math.sin(time * 21 + jitter.x * 40) + 0.12 * Math.sin(time * 34 + jitter.z * 40);
        v.copy(wind).divideScalar(blows).addScaledVector(jitter, 0.35);
        const flat = Math.max(0, -v.dot(normal));
        v.addScaledVector(normal, flat + 0.25).normalize();
        const pull = 0.85 * blows * (1 - 0.35 * wet);
        mid.lerp(along.copy(root).addScaledVector(v, reach * 0.62), pull * 0.6);
        tip.lerp(along.copy(root).addScaledVector(v, reach * 1.45 * flutter), pull);
      }
      for (const members of clumps.values()) members.length = 0;
      for (const lock of locks) {
        lock.falls = 0;
        if (lock.gone) continue;
        if (!clumps.has(lock.clump)) clumps.set(lock.clump, []);
        clumps.get(lock.clump).push(lock);
      }
      const how = { droop, tangle, wind, blows, wet, sway, time };
      for (const members of clumps.values()) {
        if (!members.length) continue;
        middle.set(0, 0, 0);
        for (const { tip } of members) middle.addScaledVector(tip, 1 / members.length);
        for (const { tip } of members) tip.lerp(middle, 0.75 * tangle);
        // The long ones of it, and where they come together.
        let count = 0;
        for (const lock of members) {
          const { long, length, anchor, top } = lock;
          // What lies over his head has it tucked under.
          lock.falls = clamp((long - FALLS[0]) / (FALLS[1] - FALLS[0])) * (top ? 1 - clamp(covered * 2) : 1) * (1 - clamp(veil * 2));
          if (lock.falls <= 0) continue;
          lock.bends ??= Array.from({ length: BENDS }, () => new THREE.Vector3());
          falls(lock, length * long * 1.05 * anchor.size, how, lock.bends);
          count++;
        }
        if (count < 2 || tangle < 0.02) continue;
        for (let i = 1; i < BENDS; i++) {
          middle.set(0, 0, 0);
          for (const lock of members) if (lock.falls > 0) middle.addScaledVector(lock.bends[i], 1 / count);
          for (const lock of members) if (lock.falls > 0) lock.bends[i].lerp(middle, 0.6 * tangle * (i / (BENDS - 1)));
        }
      }
      locks.forEach(({ anchor, mid, tip, long, falls: b, bends }, l) => {
        const o = l * VERTS;
        const x = MOST * VERTS + l * MORE;
        if (b > 0) {
          mid.lerp(bends[0], b);
          tip.lerp(bends[4], b);
        }
        along.subVectors(b > 0 ? mid : tip, anchor.position).normalize();
        across(anchor.normal);
        const width = lerp(0.6, 0.66, tangle) * anchor.size * (0.55 + 0.45 * Math.min(long, 1.35)) * Math.min(1, long / HAIR.stubble);
        v.copy(anchor.position).addScaledVector(anchor.normal, -0.3 * anchor.size);
        ring(o, middle.copy(v), width);
        ring(o + 3, mid, width * lerp(1.05, 0.85, tangle));
        for (let i = 0; i < 3; i++) {
          if (!(b > 0)) {
            // In the same place as the middle: nothing to see.
            for (let k = 0; k < 3; k++) position.setXYZ(x + i * 3 + k, position.getX(o + 3 + k), position.getY(o + 3 + k), position.getZ(o + 3 + k));
            continue;
          }
          along.subVectors(bends[i + 2], bends[i]).normalize();
          across(anchor.normal);
          ring(x + i * 3, middle.copy(mid).lerp(bends[i + 1], b), width * lerp(1.05, [1, 0.85, 0.6][i], b));
        }
        position.setXYZ(o + 6, tip.x, tip.y, tip.z);
      });
      // Those that are gone.
      for (let l = locks.length; l < drawn; l++) {
        position.array.fill(0, l * VERTS * 3, (l + 1) * VERTS * 3);
        position.array.fill(0, (MOST * VERTS + l * MORE) * 3, (MOST * VERTS + (l + 1) * MORE) * 3);
      }
      drawn = locks.length;
      position.needsUpdate = true;
    },
  };
}
