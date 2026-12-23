import * as THREE from 'three';
import { PALETTE } from '../palette.js';
import { box, glowing, group, place, prism, speckle } from '../scene/parts.js';
import { worldMaterial } from '../util/pixelTexture.js';
import { FURNITURE, NIGHT_LAMP, ROOM } from './plan.js';

/** The nightstand beside the pillow, and the lamp on it: a light of the room (ARCHITECTURE §10.1). */

const { x: [X0, X1], z: [Z0, Z1], top: TOP } = FURNITURE.nightstand;

/** A turned foot under a cloth shade that lets some of the light through. → { group, head, shine(on) }, as the desk lamp */
function nightlamp() {
  const [x, y, z] = NIGHT_LAMP.position;
  const cloth = worldMaterial({ map: speckle('#b8604c', [['#a4513f', 16, 1, 5], ['#c97560', 10, 1, 3]], { size: [24, 12], seed: 23 }) });
  const bulb = glowing('#fff3d0');
  const inside = glowing('#ffd487');
  const rim = worldMaterial({ color: '#8c3f35' });
  const disc = (r, h, up) => place(new THREE.Mesh(new THREE.CircleGeometry(r, 9), inside), [0, h, 0], [up ? -90 : 90, 0, 0]);
  // Its origin is the bulb.
  const shade = place(
    group(
      'nightlamp-shade',
      prism([4.6, 8.4, 11], cloth, { at: [0, -4.6, 0], sides: 9, open: true }),
      prism([8.4, 8.5, 0.8], rim, { at: [0, -5, 0], sides: 9, open: true }),
      prism([4.6, 4.6, 0.7], rim, { at: [0, 6.2, 0], sides: 9, open: true }),
      disc(7.9, -3.8, false),
      disc(4.3, 5.9, true),
      place(new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 1), bulb), [0, 5.6, 0]),
    ),
    [x, y, z],
  );
  const foot = y - TOP;
  return {
    group: group(
      'nightlamp',
      prism([4.4, 5, 1.6], PALETTE.woodDark, { at: [x, TOP, z], sides: 9 }),
      prism([1.7, 3.2, 4], '#94674a', { at: [x, TOP + 1.6, z], sides: 8 }),
      prism([2.6, 1.7, 3], '#94674a', { at: [x, TOP + 5.6, z], sides: 8 }),
      prism([0.9, 2.2, foot - 8.6], '#7d5237', { at: [x, TOP + 8.6, z], sides: 7 }),
      shade,
    ),
    head: shade,
    shine(on) {
      bulb.emissive.set(on ? '#fff3d0' : '#6f675c');
      inside.emissive.set(on ? '#ffd487' : '#4c463e');
      cloth.emissive.set(on ? '#c4552c' : '#000000');
      rim.emissive.set(on ? '#7a3018' : '#000000');
    },
  };
}

/** → { group, lamp } in the frame of the room's plan. */
export function buildNightstand() {
  const [w, x, z, h] = [X1 - X0, (X0 + X1) / 2, (Z0 + Z1) / 2, TOP - ROOM.floorY];
  const lamp = nightlamp();
  return {
    group: group(
      'nightstand',
      box([w, h, Z1 - Z0], '#cfd3d4', { at: [x, ROOM.floorY + h / 2, z] }),
      box([w - 5, 14, 1], '#b3babd', { at: [x, TOP - 11, Z0 - 0.4] }),
      box([w - 5, 24, 1], '#b3babd', { at: [x, TOP - 33, Z0 - 0.4] }),
      box([8, 1.4, 1.4], PALETTE.metal, { at: [x, TOP - 8, Z0 - 1.4] }),
      box([13, 6, 10], '#7fa9b5', { at: [x + 9, TOP + 3, z + 4], turn: [0, 14, 0] }),
      box([4, 5, 1], '#eceaf0', { at: [x + 9, TOP + 7.5, z + 4], turn: [0, 14, 12] }),
      lamp.group,
    ),
    lamp,
  };
}
