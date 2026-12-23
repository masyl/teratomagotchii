import * as THREE from 'three';
import { PALETTE } from '../../palette.js';
import { pixelTexture, worldMaterial } from '../../util/pixelTexture.js';
import { bar, box, folds, group, panel, place, prism, speckle } from '../parts.js';

/** The quiet things around Toma's desk: scenery only, all of it outside the play area. */

/** Its own light only: a bulb, a window. */
const glowing = (emissive) => worldMaterial({ color: '#000000', emissive });

/**
 * The desk lamp: a foot in the back left corner and a long arm that carries the head over the table.
 * `position`: the middle of the shade's opening; `target`: where it points (both in the set's frame, cm).
 * → { group, head, shine(on) }: the whole lamp, its shade, and its bulb lit or dark.
 */
export function desklamp(backZ, { position: head, target }) {
  const teal = '#3f8f86';
  const dark = '#2f6d68';
  // The shade's own frame: its opening at y = 0, +Y up its axis.
  const lit = [
    [glowing('#fff3d0'), '#fff3d0', '#6f675c'], // the bulb
    [glowing('#ffd487'), '#ffd487', '#4c463e'], // the white inside of the shade
    [glowing('#ffc56e'), '#ffc56e', '#28514e'], // its lip
  ];
  const [bulb, inside, lip] = lit.map(([material]) => material);
  const shade = group(
    'shade',
    prism([2.1, 5.6, 6.5], teal, { at: [0, 0.6, 0], open: true }),
    prism([1.5, 2.1, 2.2], dark, { at: [0, 7.1, 0] }),
    prism([5.6, 5.8, 0.7], lip, { open: true }),
    place(new THREE.Mesh(new THREE.CircleGeometry(5.4, 8), inside), [0, 0.9, 0], [90, 0, 0]),
    place(new THREE.Mesh(new THREE.IcosahedronGeometry(2.1, 1), bulb), [0, 0.2, 0]),
  );
  for (const wall of [shade.children[0], shade.children[2]]) wall.material.side = THREE.DoubleSide;
  const axis = new THREE.Vector3(...head).sub(new THREE.Vector3(...target)).normalize();
  shade.position.fromArray(head);
  shade.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);

  const foot = [-36, 0, backZ + 7];
  const elbow = [-38, 30, backZ + 10];
  const neck = new THREE.Vector3(...head).addScaledVector(axis, 9).toArray();
  const joint = (at) => place(new THREE.Mesh(new THREE.IcosahedronGeometry(1.3, 0), worldMaterial({ color: dark })), at);
  return {
    group: group(
      'lamp',
      prism([4, 4.8, 1.8], dark, { at: foot }),
      bar([foot[0], 1.5, foot[2]], elbow, 1.3, PALETTE.metal),
      bar(elbow, neck, 1.3, PALETTE.metal),
      joint(elbow),
      joint(neck),
      shade,
    ),
    head: shade,
    shine(on) {
      for (const [material, bright, unlit] of lit) material.emissive.set(on ? bright : unlit);
    },
  };
}

/** A bare bulb on a cord from the ceiling, over the player's head: seldom in view, but it lights the room. */
export function ceilingBulb([x, y, z], ceiling) {
  return group(
    'ceiling-bulb',
    bar([x, y + 4, z], [x, ceiling, z], 0.5, '#2b2530'),
    prism([1.4, 1.4, 3], '#2b2530', { at: [x, y + 2, z], sides: 6 }),
    place(new THREE.Mesh(new THREE.IcosahedronGeometry(2.8, 1), glowing('#ffe2b0')), [x, y, z]),
  );
}

/** A lying stack of books, turned a little. */
export function books(backZ) {
  const pages = '#d9cdb0';
  const lying = (y, [w, h, d], cover, turn, x = 0) =>
    place(group('book', box([w, h, d], cover), box([w - 1, h - 1, 0.6], pages, { at: [0, 0, d / 2] })), [x, y + h / 2, 0], [0, turn, 0]);
  return place(
    group('books', lying(0, [15, 3, 8], '#8c3f4b', 3), lying(3, [13, 2.6, 8], '#3f6b8f', -6, 0.5), lying(5.6, [11, 3, 7.5], '#c08a3a', 5, -1)),
    [-17.5, 0, backZ + 7.5],
  );
}

export function pencilMug(backZ) {
  return place(
    group(
      'pencils',
      prism([2.8, 2.5, 6.5], '#c4c9cf', { sides: 7 }),
      bar([-0.8, 5, 0], [-2.8, 13, 0], 1, '#d8b13c'),
      bar([0.6, 5, 0.5], [1.2, 14.5, 0], 1, '#b7484f'),
      bar([1.2, 5, 0], [4, 12, 0.5], 1, '#4f87b8'),
    ),
    [-4.5, 0, backZ + 5],
  );
}

/**
 * The radio: small, cheap and rickety. It leans on a missing foot, its antenna is bent and tape holds a corner.
 * → { group, body, dial, show({ on, at }) }: the whole of it, its case, the plate with the dial and the tuning knob, and
 * what they show: lit or dark, and the needle at a place along the scale, 0..1.
 */
export function radio(backZ) {
  const cream = '#f0daa6';
  const dark = '#3a2b2a';
  const front = pixelTexture({
    size: [17, 10],
    draw(put) {
      put(0, 0, cream, 17, 10);
      put(0, 9, '#a08a5e', 17, 1);
      put(1, 1, '#5b4238', 8, 7);
      for (let y = 2; y < 8; y += 2) put(1, y, '#2c2022', 8, 1);
      put(3, 5, '#8b6a50', 2, 1); // a slat that came loose
      put(1, 8, '#a5483c', 3, 1);
    },
  });
  const scale = glowing('#000000');
  const lamp = glowing('#000000');
  const needle = box([0.7, 2.6, 0.4], '#c9302c', { at: [0, 2.2, 0.8] });
  const knob = place(
    group('knob', prism([1.9, 2.1, 1.5], '#e0d3b4', { sides: 7 }), box([0.7, 0.5, 1.7], '#7a3a30', { at: [0, 1.5, -0.9] })),
    [0.9, -1.9, 0.3],
    [90, 0, 0],
  );
  const dial = place(
    group('radio-dial', box([6.8, 8.2, 0.6], dark), box([5.8, 2.6, 0.5], scale, { at: [0, 2.2, 0.3] }), needle, knob, box([1, 1, 0.6], lamp, { at: [-2.3, -2.9, 0.3] })),
    [4.6, 5.2, 2.8],
  );
  const body = group(
    'radio-body',
    box([17, 10, 5.4], front, { at: [0, 5.2, 0] }),
    box([15, 0.8, 4], '#a08a5e', { at: [0, 10.5, 0] }),
    box([1.6, 0.6, 3], dark, { at: [-6.5, 0, 0] }),
    box([4.4, 2, 0.4], '#e3dcc4', { at: [-7, 9.6, 2.8], turn: [0, 0, 38] }),
    bar([7, 10, -1.6], [10.4, 14.8, -2.4], 0.6, PALETTE.metal),
    bar([10.4, 14.8, -2.4], [9.6, 17.6, -3], 0.5, PALETTE.metal),
  );
  return {
    group: place(group('radio', body, dial), [20.5, 0, backZ + 7], [0, -8, -2]),
    body,
    dial,
    show({ on, at }) {
      scale.emissive.set(on ? '#ffbf5c' : '#40352c');
      lamp.emissive.set(on ? '#ff6a3c' : '#3f1d1a');
      needle.position.x = -2.2 + 4.4 * at;
      knob.rotation.y = 2.2 - 4.4 * at;
    },
  };
}

export function cactus(backZ) {
  const green = speckle('#4f8f56', [['#3b7247', 18, 1, 3], ['#8fbf7a', 8]], { size: [12, 12], seed: 5 });
  return place(
    group(
      'cactus',
      prism([4, 3, 6], '#b5613f', { sides: 7 }),
      prism([4.4, 4.4, 1.4], '#c47550', { at: [0, 5, 0], sides: 7 }),
      prism([2.2, 2.8, 9], green, { at: [0, 6, 0], sides: 6 }),
      prism([0.6, 2.2, 1.4], green, { at: [0, 15, 0], sides: 6 }),
      prism([1, 1.2, 4], green, { at: [2.4, 9, 0], turn: [0, 0, -50], sides: 5 }),
      box([1.6, 1.4, 1.6], '#e68aa0', { at: [0.4, 16.8, 0.4] }),
    ),
    [36, 0, backZ + 7],
  );
}

/** Drawn curtains over the window: a thin gap of cold light is all that comes in. */
export function curtains(backZ) {
  const cloth = () => folds({ width: 23, height: 62, count: 5, depth: 2.4, flare: 1.04 }, speckle('#4d7f83', [['#437277', 14, 1, 6], ['#5a8f91', 6, 1, 3]], { seed: 6 }));
  const glass = glowing('#a9d2ee');
  return place(
    group(
      'window',
      panel([44, 56], glass, { at: [0, 44, 0.4] }),
      box([50, 2.6, 3.4], '#b9b2bd', { at: [0, 15, 1.6] }),
      place(cloth(), [-13, 74, 4]),
      place(cloth(), [13, 74, 4], [0, 0, -0.8]),
      bar([-29, 75, 5.2], [29, 75, 5.2], 1.4, PALETTE.woodDark),
    ),
    [3, 0, backZ],
  );
}

/** On the left wall (its frame: x = side × distance from the back corner, z into the room). */
export function shelf(side) {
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

/** On the right wall: pinned scraps of coloured paper, nothing written on them. */
export function corkboard() {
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

/** On the right wall, past the end of the desk: the bedroom door, shut. Its foot is on the floor. */
export function door(floorY) {
  const paint = '#8fa3a8';
  const inset = '#6f858c';
  const [u, w, h] = [109, 74, 200];
  return place(
    group(
      'door',
      box([w + 10, h + 5, 1.4], '#4a3f58', { at: [0, h / 2 + 2.5, 0.7] }),
      box([w, h, 1.6], paint, { at: [0, h / 2, 1.4] }),
      ...[-16.5, 16.5].flatMap((x) => [box([23, 66, 0.6], inset, { at: [x, 48, 2.3] }), box([23, 72, 0.6], inset, { at: [x, 154, 2.3] })]),
      box([5, 13, 0.8], '#a98a45', { at: [-31.5, 99, 2.6] }),
      prism([2.2, 2.6, 5], '#e0bd62', { at: [-31.5, 101, 2.8], turn: [90, 0, 0], sides: 7 }),
    ),
    [u, floorY, 0],
  );
}
