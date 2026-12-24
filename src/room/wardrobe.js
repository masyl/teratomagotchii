import * as THREE from 'three';
import { PALETTE } from '../palette.js';
import { bar, box, group, panel, place, prism, speckle } from '../scene/parts.js';
import { pixelTexture } from '../util/pixelTexture.js';
import { FURNITURE, MIRROR, ROOM } from './plan.js';

/**
 * The wardrobe, the leaf of it that is folded back and carries the mirror, and the trunk before that: what the place `mirror`
 * plays on (ARCHITECTURE §10.4). The glass itself is glass.js.
 */

const { floorY } = ROOM;
const wood = () => speckle('#6f5a48', [['#5d4a3b', 18, 1, 8], ['#7f6954', 10, 1, 5]], { size: [16, 32], seed: 14 });

/**
 * What Toma wears is not for us to see: his clothes hang in covers of one size, whatever is in them. One cover on the rail, seen from
 * its edge: `x` its middle, `tilt` how it hangs, `color` and `shade` of its cloth.
 */
function cover([x, tilt, color, shade], rail, z) {
  const cloth = speckle(color, [[shade, 9, 1, 14], [shade, 4, 1, 22]], { size: [10, 40], seed: Math.round(x * 7) });
  const [w, low] = [5.6, -24];
  const h = rail - 5 - low;
  return [
    box([w, h, 38], cloth, { at: [x, low + h / 2, z], turn: [0, 0, tilt], cm: 1.4 }),
    box([w * 0.6, 5, 26], shade, { at: [x, rail - 4, z] }),
    bar([x, rail - 2, z], [x, rail + 1.5, z], 0.6, PALETTE.metal),
  ];
}

export function buildWardrobe() {
  const { x: [x0, x1], z: [z0, z1], top } = FURNITURE.wardrobe;
  const [w, h, depth] = [x1 - x0, top - floorY, z1 - z0];
  const [x, z, y] = [(x0 + x1) / 2, (z0 + z1) / 2, floorY + h / 2];
  const look = wood();
  const inside = '#4a3a30';
  const at = (piece, size, where) => box(size, piece, { at: where, cm: 2 });
  const rail = 62;
  const shelfY = -46;
  return group(
    'wardrobe',
    at(look, [2, h, depth], [x0 + 1, y, z]),
    at(look, [2, h, depth], [x1 - 1, y, z]),
    at(look, [2, h, depth - 2], [x, y, z + 1]),
    at(look, [w, 2, depth], [x, top - 1, z]),
    at(look, [w, 5, depth], [x, floorY + 2.5, z]),
    box([w - 4, h - 7, 1], inside, { at: [x, y + 1, z1 - 0.8] }),
    // The leaf that is shut, toward the door of the room.
    at(look, [w / 2 - 1, h - 9, 1.6], [x + w / 4, floorY + h / 2 + 1.5, z0 - 0.8]),
    box([w / 2 - 12, h - 34, 0.6], '#5d4a3b', { at: [x + w / 4, floorY + h / 2 + 2, z0 - 1.8] }),
    box([1.6, 12, 2], PALETTE.metal, { at: [x + 3.4, -14, z0 - 2.4] }),
    // In the open half: covers on a rail, and shut boxes under and on a board.
    bar([x0 + 2, rail, z], [x, rail, z], 1.6, PALETTE.metal),
    ...[[6.4, 1, '#8f8a78', '#78735f'], [14, -1, '#6f7f8c', '#5a6874'], [20.8, 0, '#8f8a78', '#78735f'], [28.6, 1, '#8f8a78', '#78735f'], [35, -1, '#6f7f8c', '#5a6874']]
      .flatMap(([at, ...rest]) => cover([x0 + at, ...rest], rail, z - 3)),
    box([w / 2 - 3, 1.6, depth - 6], '#7f6954', { at: [x0 + w / 4 + 0.5, shelfY, z + 1] }),
    box([15, 9, 24], '#8f4c3f', { at: [x0 + 11, shelfY + 5.3, z - 6], turn: [0, 7, 0] }),
    box([15.6, 2.4, 24.6], '#b98a5a', { at: [x0 + 11, shelfY + 10.8, z - 6], turn: [0, 7, 0] }),
    prism([5, 6, 7], '#5f82a8', { at: [x0 + 27, shelfY + 0.8, z - 12], sides: 8 }),
    box([15, 9, 22], '#a78358', { at: [x0 + 11.5, floorY + 9.8, z - 11], turn: [0, 4, 0] }),
    box([15.6, 2, 22.6], '#8c6a44', { at: [x0 + 11.5, floorY + 14.6, z - 11], turn: [0, 4, 0] }),
    box([13, 11, 20], '#6b5f78', { at: [x0 + 28.5, floorY + 10.8, z - 10], turn: [0, -3, 0] }),
    // On top.
    box([44, 20, 34], '#a78358', { at: [x - 8, top + 10, z0 + 26], turn: [0, 6, 0] }),
  );
}

/** What is stuck on the glass: [x, y, w, h, tilt, colour rows | draw]. x, y from the middle of the glass at the height of the trunk's top. */
const FRAME = '#e6dfd2';
const photo = (draw) =>
  pixelTexture({
    size: [12, 14],
    seed: 5,
    draw(put, rng) {
      put(0, 0, FRAME, 12, 14);
      put(1, 1, '#2c3148', 10, 9);
      draw(put, rng);
    },
  });
const sticker = (rows, colors) =>
  pixelTexture({
    size: [rows[0].length, rows.length],
    draw(put) {
      rows.forEach((row, y) => [...row].forEach((c, x) => put(x, y, colors[c] ?? FRAME)));
    },
  });

const PHOTOS = {
  /** The house, with one window lit. */
  house: (put) => {
    put(1, 1, '#6f8fc0', 10, 6);
    put(1, 7, '#5d8a58', 10, 3);
    put(3, 4, '#c9b79a', 6, 4);
    put(2, 3, '#8c3f4b', 8, 1);
    put(3, 2, '#8c3f4b', 6, 1);
    put(4, 5, '#e9c95a', 1, 1);
    put(7, 5, '#3b3442', 1, 3);
  },
  /** One that is turned round, its picture to the glass: a pencil line, two bits of tape, and a star over it. Who is on it is not for us to see. */
  turned: (put) => {
    put(1, 1, '#d3cab8', 10, 12);
    put(2, 10, '#a39a8a', 6, 1);
    for (const x of [0, 10]) put(x, 0, '#c9b98a', 2, 2);
    put(5, 2, '#e9b93a', 2, 1);
    put(2, 3, '#e9b93a', 8, 2);
    put(3, 5, '#e9b93a', 6, 1);
    put(3, 6, '#e9b93a', 2, 2);
    put(7, 6, '#e9b93a', 2, 2);
  },
  /** The sea, once. */
  sea: (put) => {
    put(1, 1, '#e0a878', 10, 4);
    put(5, 3, '#f6ecc4', 2, 2);
    put(1, 5, '#3f7f9a', 10, 3);
    put(4, 6, '#9cc3cf', 4, 1);
    put(1, 8, '#d9c79a', 10, 2);
  },
  /** An X-ray of Gotchii: a round lump, a tooth in it, and a second one curled up beside it. */
  xray: (put) => {
    put(1, 1, '#1d2430', 10, 9);
    for (const [y, x, w] of [[2, 4, 4], [3, 3, 6], [4, 2, 8], [5, 2, 8], [6, 2, 8], [7, 3, 6], [8, 4, 4]]) put(x, y, '#4b6076', w, 1);
    put(3, 3, '#e6eef3', 3, 2);
    put(3, 5, '#c3d0da', 1, 2);
    put(5, 5, '#c3d0da', 1, 2);
    put(7, 5, '#a9bac8', 2, 1);
    put(7, 6, '#a9bac8');
  },
};
const STICKERS = {
  star: sticker(['...y...', '...y...', 'yyyyyyy', '.yyyyy.', '..yyy..', '.yy.yy.', '.y...y.'], { y: '#f0c94a', '.': '#7a3d4a' }),
  heart: sticker(['.rr.rr.', 'rwrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'], { r: '#d8566a', w: '#f6c6cc', '.': '#f1e6da' }),
  eye: sticker(['..ggggg..', '.gwwwwwg.', 'gwwbbbwwg', 'gwwbkbwwg', '.gwwbwwg.', '..ggggg..'], { g: '#5d8a58', w: '#f4f0e6', b: '#4f87b8', k: '#1d1a26', '.': '#cfe0b8' }),
  tooth: sticker(['.wwwww.', 'wwwwwww', 'wkwwwkw', 'wwwwwww', 'wwpppww', '.ww.ww.', '.w...w.'], { w: '#f4f0e6', k: '#2b2831', p: '#d88a9a', '.': '#4f87b8' }),
  mushroom: sticker(['..rrr..', '.rwrrr.', 'rrrrwrr', 'rwrrrrr', '..cic..', '..ccc..'], { r: '#c2503f', w: '#f4f0e6', c: '#e8dcc0', i: '#b9a888', '.': '#e9c95a' }),
  stripe: sticker(['aabbccdd', 'aabbccdd', 'aabbccdd', 'kkkkkkkk'], { a: '#d8566a', b: '#e9c95a', c: '#5d8a58', d: '#4f87b8', k: '#2b2831' }),
};
/** [what, x, y, cm per texel, tilt] */
const STUCK = [
  ['house', -11.9, 33, 0.62, 5], ['xray', -12.5, 22.5, 0.56, -7], ['sea', 12.1, 38.5, 0.62, -5], ['turned', 12.5, 26.5, 0.6, 4],
  ['star', -13.3, 13.8, 0.72, 12], ['heart', -9.4, 43.4, 0.8, -10], ['eye', 12.6, 15.6, 0.72, 8], ['tooth', 8.4, 47, 0.8, 9],
  ['mushroom', -12.6, 5.4, 0.7, -8], ['stripe', 12.5, 7.2, 0.76, -6], ['turned', -7.7, 56, 0.62, 6], ['star', 1.8, 57, 0.9, -14],
  ['house', 10.3, 61, 0.62, -4], ['eye', -12.5, 68, 0.9, 6], ['heart', 5.3, 72, 0.9, 11], ['xray', -4.5, 74, 0.62, -3], ['tooth', 12.5, 80, 0.9, -8],
  ['mushroom', -9.8, 86, 0.9, 10], ['sea', 2.7, 90, 0.7, 4], ['stripe', -11.6, -8, 0.8, 9],
];

/**
 * The leaf, folded back until it lies in line with the front of the wardrobe, and what is stuck on its glass. `glass` is the
 * mesh of the mirror. In a frame of its own: x and y from the middle of the glass at the height of the trunk's top, +Z to who looks into it.
 */
export function buildMirrorDoor(glass) {
  const { width, y: [low, high], leaf, at } = MIRROR;
  const look = wood();
  const maps = Object.fromEntries(Object.entries(PHOTOS).map(([name, draw]) => [name, photo(draw)]));
  const h = high - low;
  const bottom = floorY + 6 - at[1];
  const top = FURNITURE.wardrobe.top - 3 - at[1];
  const brass = '#a98a45';
  const back = -1.7;
  const door = group(
    'mirror',
    box([leaf, top - bottom, 1.6], look, { at: [0, (top + bottom) / 2, back - 0.8], cm: 2 }),
    // A thin brass frame around the glass.
    ...[-1, 1].map((side) => box([1.2, h + 2.4, 1.6], brass, { at: [side * (width / 2 + 0.6), (low + high) / 2, back + 0.8] })),
    ...[low - 0.6, high + 0.6].map((y) => box([width, 1.2, 1.6], brass, { at: [0, y, back + 0.8] })),
    place(glass, [0, (low + high) / 2, 0]),
    ...STUCK.map(([what, x, y, cm, tilt], i) => {
      const map = maps[what] ?? STICKERS[what];
      const { width: w, height: t } = map.image;
      return panel([w * cm, t * cm], map, { at: [x, y, 0.12 + (i % 3) * 0.05], turn: [0, 0, tilt], cm });
    }),
    // The hinges, on the side of the wardrobe.
    ...[bottom + 14, 40, top - 14].map((y) => box([1.4, 6, 2.4], PALETTE.metal, { at: [-leaf / 2 - 0.2, y, back - 0.8] })),
  );
  return place(door, at, [0, 180, 0]);
}

/** An old travelling trunk, its flat lid the table of the place. */
export function buildTrunk() {
  const { x: [x0, x1], z: [z0, z1], top } = FURNITURE.trunk;
  const [w, d, h] = [x1 - x0, z1 - z0, top - floorY];
  const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const lid = pixelTexture({
    size: [w, d],
    seed: 17,
    draw(put, rng) {
      put(0, 0, '#6d7f78', w, d);
      for (let i = 0; i < 110; i++) put(rng() * w, rng() * d, rng() < 0.6 ? '#64756f' : '#788a82', 2 + Math.floor(rng() * 7), 1);
      for (let i = 0; i < 9; i++) put(4 + rng() * (w - 12), 3 + rng() * (d - 6), '#8b9c92', 1 + Math.floor(rng() * 3), 1); // worn through
      // Two slats across, and the edge.
      for (const at of [9, w - 14]) {
        put(at, 0, '#8d6743', 5, d);
        put(at, 0, '#a27c53', 1, d);
        put(at + 4, 0, '#6b4a30', 1, d);
        for (let y = 3; y < d; y += 9) put(at + 2, y, '#d2b25e');
      }
      put(0, 0, '#7d5237', w, 2);
      put(0, d - 2, '#7d5237', w, 2);
      put(0, 0, '#7d5237', 2, d);
      put(w - 2, 0, '#7d5237', 2, d);
      for (const [cx, cy] of [[0, 0], [w - 5, 0], [0, d - 5], [w - 5, d - 5]]) {
        put(cx, cy, '#b08d45', 5, 5);
        put(cx + 1, cy + 1, '#d2b25e', 2, 2);
      }
    },
  });
  const side = speckle('#5d6f68', [['#53645e', 20, 5, 1], ['#6d7f78', 8, 3, 1]], { size: [32, 16], seed: 18 });
  const body = box([w - 1.4, h - 6, d - 1.4], side, { at: [x, floorY + (h - 6) / 2, z] });
  return group(
    'trunk',
    body,
    box([w, 6, d], '#7d5237', { at: [x, top - 3.03, z] }),
    panel([w, d], lid, { at: [x, top, z], turn: [-90, 0, 0] }),
    box([w + 0.2, 1, d + 0.2], '#4b3223', { at: [x, top - 6.4, z] }),
    ...[-22, 22].map((dx) => box([5, h - 1, 1], '#8d6743', { at: [x + dx, floorY + h / 2 - 0.5, z0 - 0.4] })),
    box([7, 6, 1.4], '#b08d45', { at: [x, top - 7, z0 - 0.6] }),
    box([1.6, 2.4, 0.6], '#2b2831', { at: [x, top - 7.6, z0 - 1.4] }),
  );
}
