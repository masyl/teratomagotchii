import * as THREE from 'three';
import { group, mesh } from './builders.js';
import { holdBy } from './defs.js';
import { GRID } from '../tattoos/pixels.js';
import { hexOf, sheetAt } from '../tattoos/sheet.js';
import { SIZE } from '../game/tattoos.js';
import { pixelTexture, repaint, worldMaterial } from '../util/pixelTexture.js';

/**
 * What puts a water tattoo on Gotchii in the pixel 3D (docs/TATTOOS.md part 8): things of a hand, by the rules of hairTools.js. They only look and lie in the hand;
 * what they do is in src/views/three/tattoos/.
 */

/** The paper, by its right edge between thumb and finger. It is seen while it is not on him: there it is part of his skin (src/gotchii/tattoos.js). */
function buildPaper() {
  const map = pixelTexture({ size: [GRID, GRID], draw() {} });
  const sheet = mesh(new THREE.BoxGeometry(SIZE * 2.25, SIZE * 2.25, 0.12), worldMaterial({ map }), [0, 0, 0]);
  const model = group(sheet);
  model.userData.show = ({ design, turn, isOnHim }) => {
    sheet.visible = !isOnHim;
    sheet.rotation.z = (turn * Math.PI) / 180;
    if (model.userData.design === design) return;
    model.userData.design = design;
    repaint(map, {
      draw(put) {
        for (const layer of ['sheet', 'print']) {
          for (let n = 0; n < GRID * GRID; n++) {
            const colour = sheetAt({ design, layer }, n);
            if (colour) put(n % GRID, Math.floor(n / GRID), hexOf(colour));
          }
        }
      },
    });
  };
  return model;
}

/** How it looks is said from outside: `own.show`. */
const behave = (game, it) => ({
  held() {},
  show: (how) => it.body.userData.show(how),
});

const PAPER = {
  id: 'tattoopaper',
  nameKey: 'object.tattoopaper',
  grab: {
    hands: 'one',
    pose: { one: 'pinch' },
    hold: { one: holdBy({ point: [2, 0, 0], at: [-2.9, -0.6, -4.8], x: [0.8, -0.35, 0.3], up: [0.2, -0.1, 1] }) },
    depthBias: 0.6,
  },
  pickRadius: 3,
  build: buildPaper,
  behave,
  // Beyond its far edge: the hand stays off what lies on him.
  tip: [-2.3, 0, 0],
  tipRadius: 1,
  quiet: true,
  /** As a small piece of paper sounds (src/sound/foley.js). */
  sounds: 'note',
  /** The camera comes near with it (§10.7). */
  closeWork: { lift: 0.3 },
  use: { kind: 'tattoo', own: true },
};

export const TATTOO_TOOLS = [PAPER];
