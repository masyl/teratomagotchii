import * as THREE from 'three';
import { box, glowing, group, place, prism } from '../scene/parts.js';
import { pixelTexture } from '../util/pixelTexture.js';
import { DOOR, ROOM } from './plan.js';

/**
 * The bedroom door, shut, in the frame of its wall. Its leaf ends well over the floor: behind the gap lies the hallway, where the light
 * is always on (ARCHITECTURE §10.5). Only the first bit of the hallway's floor is there: from no place of the room can more be seen.
 */

const { width: W, height: H, gap: GAP, x: X } = DOOR;
const { floorY } = ROOM;
/** How much of the hallway there is, cm. */
export const HALL = 34;
const FRAME = '#4a3f58';

/** The light that comes in over the boards: brightest at the gap. It only adds to what lies there. */
function spill() {
  const map = pixelTexture({
    size: [44, 14],
    draw(put) {
      put(0, 0, '#000000', 44, 14);
      for (let y = 0; y < 14; y++) {
        const near = (1 - y / 14) ** 1.7;
        const tone = [0.5, 0.29, 0.12].map((v) => Math.round(255 * v * near));
        const aside = Math.round(3 - y * 0.2);
        put(aside, y, `rgb(${tone.join()})`, 44 - 2 * aside, 1);
      }
    },
  });
  const material = new THREE.MeshBasicMaterial({ map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W + 12, 27), material);
  mesh.name = 'door-light';
  return place(mesh, [0, 0.12, 13.6], [-90, 0, 0]);
}

/** The boards out there, across the way of ours, in the light of a lamp that nobody sees. */
function hallway() {
  const boards = [];
  for (let i = 0; i < 4; i++) boards.push(box([W + 30, 1, HALL / 4 - 0.5], glowing(['#b8803e', '#a87236', '#b27a3a', '#9c6830'][i]), { at: [0, -0.5, -(i + 0.5) * (HALL / 4)] }));
  return group('hallway', ...boards, box([W + 30, 0.6, HALL], glowing('#6a4220'), { at: [0, -1, -HALL / 2] }), box([W + 30, 12, 1], glowing('#8a5a2c'), { at: [0, 5, -HALL - 0.5] }));
}

/** A foot of whoever stands out there, and what it keeps from the boards in here (doorstep.js moves them). */
function foot(side) {
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(9, 25), new THREE.MeshBasicMaterial({ color: '#0d0810', transparent: true, opacity: 0.5, depthWrite: false }));
  shade.renderOrder = 1;
  const one = group(`door-foot-${side}`, box([7.5, 4.2, 20], glowing('#21121b'), { at: [0, 2.1, -15] }), box([6, 9, 7], glowing('#170c13'), { at: [0, 6, -21] }), place(shade, [0, 0.2, 13.5], [-90, 0, 0]));
  one.visible = false;
  return one;
}

export function buildDoor() {
  const paint = '#adc0c4';
  const inset = '#8aa1a8';
  const leaf = H - 1.5 - GAP;
  return place(
    group(
      'door',
      ...[-1, 1].map((side) => box([5, H + 5, 1.4], FRAME, { at: [side * (W / 2 + 2.5), H / 2 + 2.5, 0.7] })),
      box([W, 6.5, 1.4], FRAME, { at: [0, H + 1.75, 0.7] }),
      group('door-leaf', box([W, leaf, 1.6], paint, { at: [0, GAP + leaf / 2, 1.4] })),
      // Its lower edge: the saw went a little askew, and the light catches the bare wood.
      box([W, 0.9, 1.7], '#7d5a3c', { at: [0, GAP + 0.3, 1.45], turn: [0, 0, 0.35] }),
      ...[-16.5, 16.5].flatMap((at) => [box([23, 62, 0.6], inset, { at: [at, 50, 2.3] }), box([23, 72, 0.6], inset, { at: [at, 154, 2.3] })]),
      box([5, 13, 0.8], '#a98a45', { at: [-31.5, 99, 2.6] }),
      prism([2.2, 2.6, 5], '#e0bd62', { at: [-31.5, 101, 2.8], turn: [90, 0, 0], sides: 7 }),
      hallway(),
      spill(),
      foot(0),
      foot(1),
    ),
    [X, floorY, 0],
  );
}
