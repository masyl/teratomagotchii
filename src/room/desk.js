import { PALETTE } from '../palette.js';
import { books, cactus, desklamp, pencilMug, radio as deskRadio } from '../scene/defs/deskProps.js';
import { box, group, panel, place, prism, speckle } from '../scene/parts.js';
import { pixelTexture } from '../util/pixelTexture.js';
import { FURNITURE, LAMP, ROOM } from './plan.js';

/** Toma's desk with what stands on it for good: the part of the room that the desk scene plays on. */

/** The whole table top as one picture, 1 texel = 1 cm: planks, wear, and shade where the set stands on it. */
function tableTexture(width, depth) {
  const x0 = width / 2;
  return pixelTexture({
    size: [width, depth],
    seed: 21,
    draw(put, rng) {
      const tones = ['#96704a', '#9d774f', '#8d6743', '#a27c53', '#936c46'];
      const plank = 13;
      for (let y = 0, i = 0; y < depth; y += plank, i++) {
        put(0, y, tones[i % tones.length], width, plank);
        for (let k = 0; k < 13; k++) put(rng() * width, y + 2 + rng() * (plank - 3), rng() < 0.6 ? '#80603f' : '#ab875c', 6 + Math.floor(rng() * 16), 1);
        put(0, y, PALETTE.woodDark, width, 1);
        const joint = Math.floor(rng() * width);
        put(joint, y, PALETTE.woodDark, 1, plank);
      }
      // A ring left by a mug, and a worn lighter patch where the arms lie.
      const ring = [x0 + 17, 25];
      for (let a = 0; a < 40; a++) {
        const t = (a / 40) * Math.PI * 2;
        if (a < 31) put(ring[0] + Math.cos(t) * 4, ring[1] + Math.sin(t) * 4, '#744a31');
      }
      // Shade along the back wall and under what stands on the strip.
      put(0, 0, '#3d2723', width, 2);
      put(0, 2, '#5a3b2c', width, 2);
      for (const [x, y, w, h] of [[-42, 5, 13, 8], [-26, 4, 17, 9], [11, 5, 19, 7], [30, 5, 10, 8]]) put(x0 + x, y, '#5a3b2c', w, h);
    },
  });
}

/** → { group, lamp: { group, head, shine(on) }, radio } (scene/defs/deskProps.js). */
export function buildDesk() {
  const { x: [left, right], z: [backZ, front] } = FURNITURE.desk;
  const { floorY } = ROOM;
  const [width, depth] = [right - left, front - backZ];
  const top = tableTexture(width, depth);
  const edge = speckle('#7d5237', [[PALETTE.woodDark, 10, 8, 1]], { size: [32, 4], seed: 4 });
  const table = box([width, 4, depth], '#ffffff', { at: [0, -2, backZ + depth / 2] });
  table.material.dispose();
  const [topMaterial, edgeMaterial] = [panel([1, 1], top), panel([1, 1], edge)].map((p) => (p.geometry.dispose(), p.material));
  table.material = [edgeMaterial, edgeMaterial, topMaterial, edgeMaterial, edgeMaterial, edgeMaterial];

  // Under it: two side boards, a back board, and drawers on the right.
  const side = '#6b452f';
  const legs = -4 - floorY;
  const [middleY, middleZ] = [floorY + legs / 2, backZ + depth / 2 - 2];
  const drawer = (y, h) => [
    box([33, h, 1.4], '#865b3d', { at: [right - 21, y, front - 6.6] }),
    place(prism([1, 1.3, 2], PALETTE.metal, { sides: 6 }), [right - 21, y, front - 6], [90, 0, 0]),
  ];
  const lamp = desklamp(backZ, LAMP);
  const radio = deskRadio(backZ);
  return {
    group: group(
      'desk',
      table,
      ...[left + 2, right - 2].map((x) => box([3, legs, depth - 6], side, { at: [x, middleY, middleZ] })),
      box([width - 6, 34, 2], '#583726', { at: [0, -21, backZ + 5] }),
      box([35, 52, depth - 14], '#583726', { at: [right - 21, -30, backZ + depth / 2 - 1] }),
      ...drawer(-13, 14),
      ...drawer(-29, 14),
      ...drawer(-46, 17),
      lamp.group,
      radio.group,
      books(backZ),
      pencilMug(backZ),
      cactus(backZ),
    ),
    lamp,
    radio,
  };
}
