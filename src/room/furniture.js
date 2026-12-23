import * as THREE from 'three';
import { PALETTE } from '../palette.js';
import { bar, box, glowing, group, panel, place, prism, speckle } from '../scene/parts.js';
import { pixelTexture } from '../util/pixelTexture.js';
import { FURNITURE, ROOM } from './plan.js';
import { inWall } from './shell.js';

/** What stands and hangs in the bedroom besides the desk. The places without a scene are simple shapes, made for a far view. */

const { floorY } = ROOM;

/** A bare bulb on a long cord from the ceiling. → { group, shine(on) } */
export function ceilingBulb([x, y, z], ceiling) {
  const glass = glowing('#ffe2b0');
  return {
    group: group(
      'ceiling-bulb',
      prism([3.5, 5, 3], '#2b2530', { at: [x, ceiling - 3, z], sides: 8 }),
      bar([x, y + 4, z], [x, ceiling, z], 0.5, '#2b2530'),
      prism([1.4, 1.4, 3], '#2b2530', { at: [x, y + 2, z], sides: 6 }),
      place(new THREE.Mesh(new THREE.IcosahedronGeometry(2.8, 1), glass), [x, y, z]),
    ),
    shine: (on) => glass.emissive.set(on ? '#ffe2b0' : '#4d4740'),
  };
}

/** On a wall: from x = 20 to 84 on one side of it (`side`), the books at the near end. */
function shelf(side) {
  const at = (u) => side * u;
  const spines = [
    [3, 15, '#8c3f4b'], [2.6, 13, '#c08a3a'], [3.4, 16, '#3f6b8f'], [2.4, 12, '#5d8a58'],
    [3, 15, '#7a5a92'], [2.8, 14, '#b9b2bd'], [3.2, 16, '#a4513a'],
  ];
  const things = [];
  let u = 24;
  for (const [w, h, color] of spines) {
    things.push(box([w, h, 7], color, { at: [at(u + w / 2), 23 + h / 2, 4.2] }));
    u += w + 0.15;
  }
  const label = pixelTexture({
    size: [16, 10],
    draw(put) {
      put(0, 0, '#b08b60', 16, 10);
      put(0, 3, '#8f6e4a', 16, 1);
      put(6, 5, '#e0d6bd', 4, 3);
    },
  });
  return group(
    'shelf',
    box([64, 2, 9], speckle('#8a6040', [[PALETTE.woodDark, 8, 6, 1]], { size: [32, 6], seed: 9 }), { at: [at(52), 22, 4.5] }),
    box([2, 6, 6], PALETTE.woodDark, { at: [at(28), 18, 3] }),
    box([2, 6, 6], PALETTE.woodDark, { at: [at(76), 18, 3] }),
    ...things,
    box([3, 14, 7], '#4f87b8', { at: [at(u + 3.6), 29.6, 4.2], turn: [0, 0, side * 16] }),
    box([16, 10, 8], label, { at: [at(62), 28, 4.6] }),
    box([12, 7, 7], '#6b7a5a', { at: [at(63), 36.5, 4.4], turn: [0, side * 9, 0] }),
    prism([3.4, 2.4, 5], '#cfc6b4', { at: [at(77), 23, 4.4], sides: 7 }),
    prism([0.4, 3.2, 7], '#5d8a58', { at: [at(77), 27, 4.4], sides: 5 }),
  );
}

/** Pinned scraps of coloured paper, nothing written on them: from x = 12 to 52 on a wall. */
function corkboard() {
  const cork = speckle('#a87c50', [['#96693f', 26, 2, 1], ['#bb9164', 14]], { size: [24, 20], seed: 12 });
  const scrap = (u, y, [w, h], color, tilt) => [
    panel([w, h], color, { at: [u, y, 1.4], turn: [0, 0, tilt] }),
    box([1.2, 1.2, 1], '#c9484a', { at: [u, y + h / 2 - 1.2, 1.8] }),
  ];
  const landscape = pixelTexture({
    size: [10, 8],
    draw(put) {
      put(0, 0, '#31406e', 10, 8);
      put(6, 1, '#f0e3b0', 2, 2);
      put(0, 5, '#3f7a5c', 10, 3);
      put(2, 4, '#3f7a5c', 3, 1);
    },
  });
  return group(
    'corkboard',
    box([40, 30, 1], PALETTE.woodDark, { at: [32, 28, 0.5] }),
    panel([37, 27], cork, { at: [32, 28, 1.1], cm: 1.5 }),
    ...scrap(20, 33, [8, 9], '#e8dfc6', 4),
    ...scrap(31, 24, [8, 8], '#e9c95a', -5),
    panel([13, 10.4], landscape, { at: [42, 32, 1.4], turn: [0, 0, 2], cm: 1.3 }),
    ...scrap(20, 21, [7, 6], '#d88a9a', -3),
    ...scrap(43, 21, [9, 7], '#9cc3cf', 5),
  );
}

/** A night sky with a ringed planet, over the desk. */
function poster() {
  const map = pixelTexture({
    size: [20, 28],
    seed: 31,
    draw(put, rng) {
      put(0, 0, '#d9cdb0', 20, 28);
      put(1, 1, '#2c2f5c', 18, 26);
      for (let i = 0; i < 26; i++) put(1 + rng() * 18, 1 + rng() * 26, '#c9cbe6');
      for (const [y, x, w] of [[7, 8, 5], [8, 6, 9], [9, 5, 11], [10, 5, 11], [11, 5, 11], [12, 5, 11], [13, 6, 9], [14, 8, 5]]) put(x, y, y < 10 ? '#d99a5b' : '#b86f4c', w, 1);
      put(2, 12, '#e8d29a', 16, 1);
      put(3, 13, '#a98f6a', 13, 1);
      put(4, 21, '#d88a9a', 12, 2);
      put(6, 24, '#8f8cb0', 8, 1);
    },
  });
  return panel([26, 36.4], map, { at: [24, 46, 0.4], turn: [0, 0, -1.5], cm: 1.3 });
}

/** Two small drawings taped to the wall behind the desk. */
const drawings = () => [
  panel([9, 7], '#d9cfae', { at: [-33, 14, 0.4], turn: [0, 0, 5] }),
  box([3, 3, 0.2], '#7d9c6a', { at: [-34, 13.5, 0.5], turn: [0, 0, 5] }),
  panel([7, 9], '#c3b9d2', { at: [30, 14, 0.4], turn: [0, 0, -4] }),
  box([3, 4, 0.2], '#b7696e', { at: [30, 14, 0.5], turn: [0, 0, 40] }),
];

function bed() {
  const { x: [x0, x1], z: [z0, z1], top } = FURNITURE.bed;
  const [w, long, x] = [x1 - x0, z1 - z0, (x0 + x1) / 2];
  const wood = speckle('#7d5237', [[PALETTE.woodDark, 10, 8, 1]], { size: [32, 8], seed: 9 });
  const duvet = pixelTexture({
    size: [16, 16],
    draw(put) {
      put(0, 0, '#4f6f95', 16, 16);
      put(0, 0, '#5f82a8', 8, 8);
      put(8, 8, '#5f82a8', 8, 8);
      put(3, 3, '#d9c06a', 2, 2);
      put(11, 11, '#d9c06a', 2, 2);
    },
  });
  return group(
    'bed',
    box([w, 22, long], wood, { at: [x, floorY + 19, z0 + long / 2], cm: 2 }),
    box([w, 34, 4], wood, { at: [x, floorY + 25, z0 + 2], cm: 2 }), // its foot
    box([w, 88, 4], wood, { at: [x, floorY + 44, z1 - 2], cm: 2 }), // its head
    box([w - 4, 16, long - 10], '#c9c2cf', { at: [x, top - 9, z0 + long / 2] }),
    box([w + 2, 12, 122], duvet, { at: [x + 1, top - 4, z0 + 68], cm: 2.5 }),
    box([w + 2.4, 6, 16], '#d8d2dc', { at: [x + 1, top + 0.5, z0 + 134], turn: [4, 0, 0] }), // the fold
    box([58, 11, 32], '#e0dae2', { at: [x - 4, top + 5, z1 - 25], turn: [-14, 4, 0] }),
  );
}

function nightstand() {
  const { x: [x0, x1], z: [z0, z1], top } = FURNITURE.nightstand;
  const [w, x, z, h] = [x1 - x0, (x0 + x1) / 2, (z0 + z1) / 2, top - floorY];
  return group(
    'nightstand',
    box([w, h, z1 - z0], '#cfd3d4', { at: [x, floorY + h / 2, z] }),
    box([w - 5, 14, 1], '#b3babd', { at: [x, top - 11, z0 - 0.4] }),
    box([w - 5, 24, 1], '#b3babd', { at: [x, top - 33, z0 - 0.4] }),
    box([8, 1.4, 1.4], PALETTE.metal, { at: [x, top - 8, z0 - 1.4] }),
    prism([2.6, 5.5, 8], '#8c3f4b', { at: [x - 10, top + 12, z + 6], sides: 7 }),
    prism([1, 4, 12], PALETTE.woodDark, { at: [x - 10, top, z + 6], sides: 6 }),
    box([13, 6, 10], '#7fa9b5', { at: [x + 9, top + 3, z + 4], turn: [0, 14, 0] }),
    box([4, 5, 1], '#eceaf0', { at: [x + 9, top + 7.5, z + 4], turn: [0, 14, 12] }),
  );
}

/** Its left door carries the mirror: only a dull glass until that place has its scene. */
function wardrobe() {
  const { x: [x0, x1], z: [z0, z1], top } = FURNITURE.wardrobe;
  const [w, h, x] = [x1 - x0, top - floorY, (x0 + x1) / 2];
  const wood = speckle('#6f5a48', [['#5d4a3b', 18, 1, 8], ['#7f6954', 10, 1, 5]], { size: [16, 32], seed: 14 });
  const leaf = (at) => box([w / 2 - 2, h - 14, 1.6], wood, { at: [at, floorY + h / 2 + 3, z0 - 0.6], cm: 2 });
  const [near, far] = [x + w / 4, x - w / 4];
  const glass = panel([w / 2 - 10, h - 40], speckle('#56657a', [['#66768b', 9, 2, 6], ['#4b596d', 9, 3, 3]], { size: [16, 40], seed: 2 }), { at: [near, floorY + h / 2 + 6, z0 - 1.6], turn: [0, 180, 0], cm: 4 });
  const sticker = (dx, y, color) => box([5, 5, 0.3], color, { at: [near + dx, y, z0 - 1.8], turn: [0, 0, dx * 2] });
  return group(
    'wardrobe',
    box([w, h, z1 - z0], wood, { at: [x, floorY + h / 2, (z0 + z1) / 2], cm: 2 }),
    leaf(near),
    leaf(far),
    glass,
    sticker(11, 34, '#e9c95a'),
    sticker(10, 27, '#d88a9a'),
    sticker(-11, -30, '#5d8a58'),
    box([1.6, 12, 2], PALETTE.metal, { at: [x + 3, 10, z0 - 2.2] }),
    box([1.6, 12, 2], PALETTE.metal, { at: [x - 3, 10, z0 - 2.2] }),
    box([44, 20, 34], '#a78358', { at: [x - 8, top + 10, z0 + 26], turn: [0, 6, 0] }),
  );
}

function rug() {
  const { x: [x0, x1], z: [z0, z1], top } = FURNITURE.rug;
  const map = pixelTexture({
    size: [31, 43],
    draw(put) {
      put(0, 0, '#c9b98f', 31, 43);
      put(0, 1, '#8c4650', 31, 41);
      put(2, 4, '#c08a3a', 27, 35);
      put(4, 6, '#7a3d4a', 23, 31);
      for (let y = 9; y < 34; y += 6) put(8, y, '#c08a3a', 15, 2);
    },
  });
  return panel([x1 - x0, z1 - z0], map, { at: [(x0 + x1) / 2, top, (z0 + z1) / 2], turn: [-90, 0, 0], cm: 2 });
}

/** Under the window. */
function radiator() {
  const { x: [x0, x1], z: [z0, z1], top } = FURNITURE.radiator;
  const ribs = [];
  for (let z = z0 + 4; z < z1; z += 8) ribs.push(box([x1 - x0 - 2, top - floorY - 12, 5.6], '#d2ccd4', { at: [(x0 + x1) / 2, (top + floorY) / 2 + 3, z] }));
  return group('radiator', ...ribs, box([4, 4, z1 - z0], '#b5afb9', { at: [(x0 + x1) / 2, floorY + 14, (z0 + z1) / 2] }), prism([2.2, 2.2, 5], '#5a5560', { at: [x1 - 4, floorY + 14, z0 - 3], sides: 7 }));
}

export function buildFurniture() {
  return group(
    'furniture',
    inWall('desk', group('desk-wall', place(shelf(-1), [-33, 0, 0]), place(corkboard(), [34, 0, 0]), poster(), ...drawings())),
    bed(),
    nightstand(),
    wardrobe(),
    rug(),
    radiator(),
  );
}
