import * as THREE from 'three';
import { PALETTE } from '../palette.js';
import { bar, box, folds, group, panel, place, prism, speckle } from '../scene/parts.js';
import { pixelTexture, worldMaterial } from '../util/pixelTexture.js';
import { DOOR, FURNITURE, ROOM, WALLS, WINDOW } from './plan.js';

/** Four walls, a floor and a ceiling; the window with what is behind it, and the door (ARCHITECTURE §10.1). */

const { minX, maxX, minZ, maxZ, floorY, topY } = ROOM;
const TRIM = '#4a3f58';
/** cm per texel of the wallpaper. */
const PAPER = 1.5;

/** Puts an object in the frame of a wall, its middle at [x, y] there. */
export function inWall(name, object, [x, y] = [0, 0]) {
  const { at, turn } = WALLS[name];
  place(object, [x, y, 0]);
  const frame = place(new THREE.Object3D(), at, [0, turn, 0]);
  frame.updateMatrix();
  object.applyMatrix4(frame.matrix);
  return object;
}

/** Faded stripes with a small lozenge. */
const wallpaper = (base, stripe, mark, seed) =>
  pixelTexture({
    size: [12, 12],
    seed,
    draw(put) {
      put(0, 0, base, 12, 12);
      put(0, 0, stripe, 5, 12);
      put(8, 5, mark, 1, 3);
      put(7, 6, mark, 3, 1);
    },
  });

/** A piece of a wall: the paper goes on from one piece to the next. */
function piece(x0, x1, y0, y1, material) {
  const geometry = new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
  const { position, uv } = geometry.attributes;
  const { width, height } = material.map.image;
  for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / (width * PAPER), (position.getY(i) - floorY) / (height * PAPER));
  return new THREE.Mesh(geometry, material);
}

/** `hole`: { x, y } not papered; `gap`: [x0, x1] without a skirting board. */
function wall(name, paper, skirting, { hole, gap } = {}, ...on) {
  const { from, to } = WALLS[name];
  const material = worldMaterial({ map: paper });
  const pieces = hole
    ? [[from, hole.x[0], floorY, topY], [hole.x[1], to, floorY, topY], [...hole.x, floorY, hole.y[0]], [...hole.x, hole.y[1], topY]]
    : [[from, to, floorY, topY]];
  const boards = gap ? [[from, gap[0]], [gap[1], to]] : [[from, to]];
  return inWall(name, group(
    `wall-${name}`,
    ...pieces.map((p) => piece(...p, material)),
    ...boards.map(([a, b]) => box([b - a, 9, 1.5], skirting, { at: [(a + b) / 2, floorY + 4.5, 0.75] })),
    ...on,
  ));
}

/** Boards from the wall of the desk to the one of the bed, with the shade under what stands on them. */
function floor() {
  const cm = 2.5;
  const size = [Math.round((maxX - minX) / cm), Math.round((maxZ - minZ) / cm)];
  const map = pixelTexture({
    size,
    seed: 8,
    draw(put, rng) {
      const board = 6;
      const lay = (tones, x0, x1, y0, y1) => {
        for (let i = Math.floor(x0 / board); i * board < x1; i++) {
          const [from, to] = [Math.max(x0, i * board), Math.min(x1, (i + 1) * board)];
          put(from, y0, tones[i % 4], to - from, y1 - y0);
          if (i * board >= x0) put(i * board, y0, tones[4], 1, y1 - y0);
        }
      };
      lay(['#5e4d49', '#554541', '#65544e', '#50413e', '#3d3132'], 0, size[0], 0, size[1]);
      for (let x = 0; x < size[0]; x += board) {
        for (let k = 0; k < 14; k++) put(x + 1 + rng() * 4, rng() * size[1], rng() < 0.5 ? '#4a3b39' : '#6d5b54', 1, 3 + Math.floor(rng() * 9));
        put(x, Math.floor(rng() * size[1]), '#3d3132', board, 1);
      }
      for (const [name, { x, z }] of Object.entries(FURNITURE)) {
        const [x0, x1, y0, y1] = [x[0] - 5 - minX, x[1] + 5 - minX, z[0] - 5 - minZ, z[1] + 5 - minZ].map((v) => Math.max(0, Math.round(v / cm)));
        if (name !== 'rug') lay(['#463937', '#3f3331', '#4b3e3a', '#3c302f', '#302628'], x0, x1, y0, y1);
      }
    },
  });
  const mesh = panel([maxX - minX, maxZ - minZ], worldMaterial({ map }), { at: [(minX + maxX) / 2, floorY, (minZ + maxZ) / 2], turn: [-90, 0, 0] });
  mesh.name = 'floor';
  return mesh;
}

/** What is seen through the panes: roofs under a dusk sky. It has its own light and gives none. */
function outside() {
  const map = pixelTexture({
    size: [110, 84],
    seed: 15,
    draw(put, rng) {
      ['#39456c', '#455279', '#566187', '#6d7094', '#8a7f9b', '#a98f9a', '#bf9c94'].forEach((tone, i) => put(0, i * 8, tone, 110, 84 - i * 8));
      for (const [x, y, w] of [[12, 15, 20], [20, 17, 22], [64, 26, 26], [58, 28, 18]]) put(x, y, '#7f86a8', w, 1);
      // Two rows of houses: a gable each, and a few windows with somebody behind them.
      for (const [color, base, step] of [['#4a4966', 61, 19], ['#2c2b42', 70, 25]]) {
        for (let x = -6; x < 110; x += step) {
          const top = base - Math.floor(rng() * 7);
          const half = Math.floor(step / 2);
          for (let k = 0; k < half; k++) put(x + half - k, top - 6 + Math.floor(k / 1.6), color, 2 * k + 1, 1);
          put(x, top, color, step, 84 - top);
          put(x + 4, top - 7, color, 2, 6);
          for (const at of [4, 11]) put(x + at, top + 5, rng() < 0.4 ? '#e2b266' : '#1f2035', 3, 4);
        }
      }
      put(0, 80, '#1f2035', 110, 4);
    },
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(220, 168), new THREE.MeshBasicMaterial({ map }));
  mesh.name = 'outside';
  return mesh;
}

/** The window: a deep sill, two sashes, the curtains drawn aside. In the frame of its wall. */
function windowPlace() {
  const { x: [x0, x1], y: [y0, y1], deep } = WINDOW;
  const [w, h, x, y] = [x1 - x0, y1 - y0, (x0 + x1) / 2, (y0 + y1) / 2];
  const white = '#e2dbe2';
  const reveal = '#a8a0b4';
  const cloth = (height) => folds({ width: 24, height, count: 5, depth: 3, flare: 1.05 }, speckle('#4d7f83', [['#437277', 14, 1, 6], ['#5a8f91', 6, 1, 3]], { seed: 6 }));
  const at = -deep + 3;
  return group(
    'window',
    place(outside(), [x, y - 6, -deep - 16]),
    // The sides of the opening.
    box([2, h, deep], reveal, { at: [x0 - 1, y, -deep / 2] }),
    box([2, h, deep], reveal, { at: [x1 + 1, y, -deep / 2] }),
    box([w, 2, deep], reveal, { at: [x, y1 + 1, -deep / 2] }),
    box([w + 10, 3, deep + 7], white, { at: [x, y0 - 1.5, 3.5 - deep / 2] }),
    // The sashes.
    ...[x0 + 2, x - 2.2, x + 2.2, x1 - 2].map((at0) => box([4, h, 3], white, { at: [at0, y, at] })),
    ...[y0 + 2, y1 - 2].map((level) => box([w, 4, 3], white, { at: [x, level, at] })),
    box([w, 2, 2], white, { at: [x, y0 + h * 0.68, at] }),
    box([1.6, 9, 2.4], '#a98a45', { at: [x, y0 + 42, at + 2.4] }),
    // The curtains.
    place(cloth(127), [x0 - 4, y1 + 8, 8]),
    place(cloth(127), [x1 + 5, y1 + 8, 8]),
    bar([x0 - 18, y1 + 9, 9.5], [x1 + 18, y1 + 9, 9.5], 1.6, PALETTE.woodDark),
  );
}

/** The bedroom door, shut, with the light of the hallway in the gap under it. In the frame of its wall. */
function door() {
  const paint = '#adc0c4';
  const inset = '#8aa1a8';
  const { x, width: w, height: h } = DOOR;
  return place(
    group(
      'door',
      box([w + 10, h + 5, 1.4], TRIM, { at: [0, h / 2 + 2.5, 0.7] }),
      box([w, h - 1.5, 1.6], paint, { at: [0, h / 2 + 0.75, 1.4] }),
      box([w, 1.5, 0.4], worldMaterial({ color: '#000000', emissive: '#c98a4a' }), { at: [0, 0.75, 1.5] }),
      ...[-16.5, 16.5].flatMap((at) => [box([23, 66, 0.6], inset, { at: [at, 48, 2.3] }), box([23, 72, 0.6], inset, { at: [at, 154, 2.3] })]),
      box([5, 13, 0.8], '#a98a45', { at: [-31.5, 99, 2.6] }),
      prism([2.2, 2.6, 5], '#e0bd62', { at: [-31.5, 101, 2.8], turn: [90, 0, 0], sides: 7 }),
    ),
    [x, floorY, 0],
  );
}

export function buildShell() {
  const height = topY - floorY;
  const ceiling = panel([maxX - minX, maxZ - minZ], speckle('#6a6379', [['#5f586e', 30, 4, 2]], { size: [32, 32], seed: 3 }), {
    at: [(minX + maxX) / 2, topY, (minZ + maxZ) / 2],
    turn: [90, 0, 0],
    cm: 3,
  });
  const half = DOOR.width / 2 + 5;
  return group(
    'shell',
    floor(),
    ceiling,
    wall('desk', wallpaper('#8f8cb0', '#7b779d', '#b3abc9', 1), '#3f3a55'),
    wall('window', wallpaper('#7f7ab0', '#6d689b', '#9f99c6', 2), '#3f3a55', { hole: WINDOW }, windowPlace()),
    wall('door', wallpaper('#a08bab', '#8c7898', '#bda9c4', 3), '#443c57', { gap: [DOOR.x - half, DOOR.x + half] }, door()),
    wall('bed', wallpaper('#8a83ae', '#77709b', '#aba3c6', 4), '#3f3a55'),
    // Dark trim where the walls meet: they read apart.
    ...[[minX, minZ], [maxX, minZ], [minX, maxZ], [maxX, maxZ]].map(([x, z]) => box([2.6, height, 2.6], TRIM, { at: [x - Math.sign(x) * 0.4, floorY + height / 2, z + (z < 0 ? 0.4 : -0.4)] })),
  );
}
