import * as THREE from 'three';
import { PALETTE } from '../palette.js';
import { box, group, place, prism, speckle } from '../scene/parts.js';
import { clamp } from '../util/math.js';
import { pixelTexture, worldMaterial } from '../util/pixelTexture.js';
import { mulberry32 } from '../util/rng.js';
import { FURNITURE, ROOM } from './plan.js';

/**
 * Toma's bed: the part of the room that the scene of the bed plays on. The duvet is its floor: flat where things are put, rumpled
 * around it, and over the edges. The bed goes from the wall `bed` (its head) toward the desk (its foot).
 */

const { x: [X0, X1], z: [Z0, Z1], top: TOP } = FURNITURE.bed;
const MIDDLE = (X0 + X1) / 2;
/** Where the duvet lies flat, in the room's plan: the bounds of the scene, with a margin. */
const CALM = { half: 36, from: 139 };
/** The duvet goes from the foot board to where its upper end is folded back. */
const DUVET = { from: Z0 + 4, to: 189 };
/** Where the fold ends, and the sheet begins. */
const FOLD_END = 207;

/** Patches sewn together, two of them with a star, and a seam around each. 2 cm per texel. */
const quilt = () =>
  pixelTexture({
    size: [36, 36],
    seed: 41,
    draw(put, rng) {
      const tones = ['#7288ad', '#8d9dbd', '#7f8fb8', '#94a5b9'];
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        const [x, y] = [i * 9, j * 9];
        put(x, y, tones[(i + 2 * j) % 4], 9, 9);
        for (let k = 0; k < 4; k++) put(x + 1 + rng() * 7, y + 1 + rng() * 7, tones[(i + 2 * j + 1) % 4]);
        put(x, y, '#5f7299', 9, 1);
        put(x, y, '#5f7299', 1, 9);
      }
      for (const [x, y, color] of [[9, 9, '#d3be7c'], [27, 0, '#c9a3ad'], [0, 27, '#c9a3ad'], [18, 18, '#d3be7c']]) {
        put(x + 5, y + 3, color, 1, 5);
        put(x + 3, y + 5, color, 5, 1);
        put(x + 4, y + 4, color, 3, 3);
      }
    },
  });

/** Height of the duvet over the surface of the scene; 0 where things are put. */
function heightOf(x, z, rumple) {
  const out = Math.hypot(Math.max(0, Math.abs(x) - CALM.half), Math.max(0, CALM.from - z));
  const over = clamp((Math.abs(x) - 40) / 5); // over the side of the mattress
  const foot = clamp((DUVET.from + 5 - z) / 5);
  return THREE.MathUtils.smoothstep(out, 0, 16) * rumple * (1 - over) * (1 - foot) - 13 * over * over - 5 * foot;
}

function duvet() {
  const xs = [-45, -44, -42.5, -40, -36, -30, -24, -18, -12, -6, 0, 6, 12, 18, 24, 30, 36, 40, 42.5, 44, 45];
  const zs = [DUVET.from];
  while (zs.at(-1) < DUVET.to) zs.push(Math.min(DUVET.to, zs.at(-1) + (zs.at(-1) < CALM.from ? 5.5 : 12)));
  const geometry = new THREE.PlaneGeometry(1, 1, xs.length - 1, zs.length - 1);
  const { position, uv } = geometry.attributes;
  const rng = mulberry32(7);
  for (let i = 0; i < position.count; i++) {
    const [x, z] = [xs[i % xs.length], zs[Math.floor(i / xs.length)]];
    // Long soft folds across the bed, and no two alike.
    const rumple = 2.6 + 2.2 * Math.sin(z * 0.21 + x * 0.06) + 1.4 * Math.sin(x * 0.17 - z * 0.05) + rng() * 1.4;
    position.setXYZ(i, x, heightOf(x, z, rumple), z);
    uv.setXY(i, x / 72, -z / 72);
  }
  return new THREE.Mesh(geometry, worldMaterial({ map: quilt() }));
}

/** Its upper end turned back: the plain side shows. Rounded toward the pillow. */
function fold() {
  const cloth = pixelTexture({
    size: [12, 12],
    seed: 5,
    draw(put, rng) {
      put(0, 0, '#c6bdc8', 12, 12);
      put(2, 0, '#a9a3bb', 3, 12);
      put(7, 0, '#b68f9b', 1, 12);
      for (let i = 0; i < 7; i++) put(rng() * 12, rng() * 12, '#d5cdd4', 1, 2);
    },
  });
  const long = FOLD_END - DUVET.to;
  return [
    box([88, 3, long], cloth, { at: [0, -0.7, DUVET.to + long / 2], cm: 2 }),
    box([88, 2, 1.2], '#8d9dbd', { at: [0, 0, DUVET.to - 0.1] }), // the hem
  ];
}

/** What a boy leaves on his bed, at its foot: a comic, face down, and one sock. */
function litter() {
  const cover = pixelTexture({
    size: [10, 14],
    draw(put) {
      put(0, 0, '#c9584a', 10, 14);
      put(1, 1, '#e9d08a', 8, 3);
      put(2, 6, '#3d3a5c', 6, 6);
      put(4, 7, '#a8c9a0', 3, 3);
    },
  });
  const page = (side) => box([11, 0.5, 16], side < 0 ? cover : '#c9584a', { at: [side * 5.2, 1.1, 0], turn: [0, 0, side * -14], cm: 1.2 });
  const wool = speckle('#b9b2bd', [['#8c3f4b', 5, 8, 1]], { size: [8, 8], seed: 3 });
  return [
    place(group('comic', page(-1), page(1)), [-21, 5.4, 118], [4, 24, 0]),
    place(group('sock', box([4.6, 2, 13], wool, { cm: 1.2 }), box([4.4, 1.9, 7], wool, { at: [2.4, 0, 7], turn: [0, 58, 0], cm: 1.2 })), [25, 5.6, 112], [6, -38, 4]),
  ];
}

/** → { group } in the frame of the room's plan. */
export function buildBed() {
  const { floorY } = ROOM;
  const [w, long] = [X1 - X0, Z1 - Z0];
  const wood = speckle('#7d5237', [[PALETTE.woodDark, 10, 8, 1]], { size: [32, 8], seed: 9 });
  const board = (z, top) => [
    box([w, top - floorY - 6, 3], wood, { at: [MIDDLE, (top + floorY + 6) / 2, z], cm: 2 }),
    box([w, 3, 4], '#94674a', { at: [MIDDLE, top + 1, z], cm: 2 }),
    ...[X0 + 2.5, X1 - 2.5].flatMap((x) => [box([5, top - floorY + 4, 5], wood, { at: [x, (top + 4 + floorY) / 2, z], cm: 2 }), prism([1.2, 2.4, 3], '#94674a', { at: [x, top + 4, z], sides: 6 })]),
  ];
  return {
    group: group(
      'bed',
      box([w, 20, long - 4], wood, { at: [MIDDLE, floorY + 20, Z0 + long / 2], cm: 2 }),
      ...board(Z0 + 2.5, TOP + 9),
      ...board(Z1 - 2.5, TOP + 42),
      box([w - 4, 20, long - 10], '#bdb5c4', { at: [MIDDLE, TOP - 13, Z0 + long / 2] }), // the mattress with its sheet
      place(group('duvet', duvet(), ...fold(), ...litter()), [MIDDLE, TOP, 0]),
      box([58, 11, 30], '#cdc6d2', { at: [MIDDLE - 4, TOP + 3.5, Z1 - 25], turn: [-14, 4, 0] }),
    ),
  };
}
