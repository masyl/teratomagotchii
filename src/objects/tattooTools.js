import * as THREE from 'three';
import { buildSponge, group, mesh } from './builders.js';
import { OBJECT_DEFS, holdBy } from './defs.js';
import { GRID } from '../tattoos/pixels.js';
import { hexOf, keptAt, sheetAt } from '../tattoos/sheet.js';
import { ACROSS, PAPER as HALF } from '../tattoos/water.js';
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

/** The game's own sponge, wet as it is needed: the one of the desk is away meanwhile. It wets with its end, so that the hand is off the paper. */
const sponge = OBJECT_DEFS.find(({ id }) => id === 'sponge');
const SPONGE = {
  id: 'tattoosponge',
  nameKey: sponge.nameKey,
  grab: sponge.grab,
  pickRadius: sponge.pickRadius,
  build: buildSponge,
  behave: (game, it) => ({ held: () => it.body.userData.show({ flags: { wet: true }, charge: 1 }) }),
  tip: [-3.6, -1.6, 0],
  tipRadius: 1.4,
  quiet: true,
  sounds: 'sponge',
  closeWork: { lift: 0.2 },
  use: { kind: 'tattoo', own: true },
};

/** Thumb and finger that pull the paper off: nothing but the place between them. What hangs from it is `createFlap`. */
const PINCH = [1.6, 0, 0];
const PULL = {
  ...PAPER,
  id: 'tattoopull',
  build: () => new THREE.Group(),
  behave: (game, it) => ({ held() {}, pinch: (target) => it.body.localToWorld(target.fromArray(PINCH)) }),
  grab: { ...PAPER.grab, hold: { one: holdBy({ point: PINCH, at: [-2.9, -0.6, -4.8], x: [0.8, -0.35, 0.3], up: [0.2, -0.1, 1] }) } },
  tip: [0, 0, 0],
  closeWork: { lift: 0.8 },
};

/** The part of the paper that is off him, from the line where it still holds to the corner that is pulled: a grid of it, each point on the straight way between the two. */
const CELLS = 8;
export function createFlap(world) {
  const map = pixelTexture({ size: [GRID, GRID], draw() {} });
  const material = worldMaterial({ map, emissive: '#3a362e' });
  material.side = THREE.DoubleSide;
  const geometry = new THREE.PlaneGeometry(2, 2, CELLS, CELLS);
  const flap = mesh(geometry, material);
  flap.name = 'tattooflap';
  flap.frustumCulled = false;
  const [fold, along, bend, point] = Array.from({ length: 4 }, () => new THREE.Vector3());
  return {
    /** paper: { design, corner, kept, front }; foldAt(u, target): where in the room the line is, u cm beside its middle; held: the corner; out: where it bulges to. */
    show(paper, foldAt, held, out) {
      if (!flap.parent) world.add(flap);
      const { corner, front } = paper;
      const at = geometry.attributes.position;
      foldAt(0, fold);
      const long = Math.max(0.01, front);
      // Slack: what is longer than the way bulges; and paper never lies flat on what it leaves.
      bend.copy(out).multiplyScalar(Math.max(0.3 * long, Math.sqrt(Math.max(0, long ** 2 - fold.distanceToSquared(held))) * 0.5));
      for (let i = 0; i < at.count; i++) {
        // On the paper, cm to the right and up; then along the way across from the corner, and beside it.
        const [x, y] = [(i % (CELLS + 1)) / CELLS, 1 - Math.floor(i / (CELLS + 1)) / CELLS].map((v, k) => Math.abs((v * 2 - 1) - corner[k]) * HALF);
        const [d, u] = [Math.min(front, (x + y) * Math.SQRT1_2), (x - y) * Math.SQRT1_2];
        const t = d / long;
        const side = Math.max(-front, Math.min(front, u));
        foldAt(side, along).sub(fold);
        point.lerpVectors(held, fold, t).add(along).addScaledVector(bend, Math.sin(Math.PI * t));
        at.setXYZ(i, point.x, point.y, point.z);
      }
      at.needsUpdate = true;
      const key = `${paper.design} ${paper.lost}`;
      if (key === flap.userData.key) return;
      flap.userData.key = key;
      repaint(map, { draw: (put) => { for (let n = 0; n < GRID * GRID; n++) put(n % GRID, Math.floor(n / GRID), hexOf(keptAt(paper, n))); } });
    },
    hide: () => flap.removeFromParent(),
    /** All of it, as long as it is across. */
    whole: ACROSS * HALF,
  };
}

export const TATTOO_TOOLS = [PAPER, SPONGE, PULL];
