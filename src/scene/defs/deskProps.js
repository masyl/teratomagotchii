import * as THREE from 'three';
import { PALETTE } from '../../palette.js';
import { pixelTexture, worldMaterial } from '../../util/pixelTexture.js';
import { bar, box, glowing, group, place, prism, speckle } from '../parts.js';

/** The quiet things around Toma's desk: scenery only, all of it outside the play area. */

/**
 * The desk lamp: a foot in the back left corner and a long arm that carries the head over the table.
 * `position`: the middle of the shade's opening; `target`: where it points (both in the set's frame, cm).
 * → { group, head, shine(on) }: the whole lamp, its shade, and its bulb lit or dark.
 */
export function desklamp(backZ, { position: head, target }) {
  const teal = '#3f8f86';
  const dark = '#2f6d68';
  const arm = '#d3dbe2'; // light, to stand out from the wallpaper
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
      bar([foot[0], 1.5, foot[2]], elbow, 1.3, arm),
      bar(elbow, neck, 1.3, arm),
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
