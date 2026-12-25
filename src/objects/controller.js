import * as THREE from 'three';
import { lerp } from '../util/math.js';
import { pixelTexture, worldMaterial } from '../util/pixelTexture.js';
import { mulberry32 } from '../util/rng.js';

/**
 * The game controllers (docs/SCENES.md, no. 24; ARCHITECTURE §9.6): one for the player, in both hands, and one that is his, which
 * Gotchii mashes when it lies in front of him. What the buttons do is up to the console (room/telly.js), which hears of each press.
 */

/** Half its size, cm. */
const HALF = [5.6, 3.5];
const THICK = 1.8;
const TOP = THICK / 2;
/** The buttons: where, how large, what colour (null: the cross). The first is under his left, the last under his right. */
const BUTTONS = [
  { at: [-3.1, -0.4], cross: true },
  { at: [-0.6, 0.9], size: [0.9, 0.5] },
  { at: [0.7, 0.9], size: [0.9, 0.5] },
  { at: [2.4, 0.3], round: 0.72 },
  { at: [3.9, -0.7], round: 0.72 },
];
/** The colours of the player's and of his, for the 3D and for the realistic place (views/real/places/floor/toys.js): our own, like those of no console that was ever sold. */
export const COLOURS = {
  controller: { shell: '#b8805a', dark: '#5d3a3c', buttons: ['#f0e2bd', '#5d3a3c', '#5d3a3c', '#3f7f88', '#f0e2bd'] },
  'controller-2': { shell: '#7e8a4e', dark: '#4a4f38', buttons: ['#e7dcc0', '#4a4f38', '#4a4f38', '#d0798c', '#8fb4c6'] },
};
const LEFT = [0, 0, 1];
const RIGHT = [3, 4, 2];
/** A pressed button stays down this long, s. */
const DOWN = 0.09;

/** Every number of how he plays; s. */
const PLAY = {
  /** How far off his front it may lie: aside, and from the edge of the one to the edge of the other, cm. */
  aside: 5,
  gap: 3,
  /** He goes at it for so long, then lets go for so long; less when the player plays too. */
  bout: [1.2, 3.2],
  pause: [1.6, 4.5],
  eager: [0.25, 0.9],
  /** The player played so short a time ago. */
  together: 3,
  /** Between two of his hits. */
  every: [0.1, 0.27],
  /** What each costs him, and from what fatigue on he leaves it. */
  tires: 0.0015,
  tired: 0.85,
};

function buildController({ shell, dark, buttons, bitten }) {
  const map = pixelTexture({
    size: [12, 8],
    seed: bitten ? 72 : 71,
    draw(put, rng) {
      put(0, 0, shell, 12, 8);
      for (let i = 0; i < 9; i++) put(rng() * 12, rng() * 8, dark, 1 + rng() * 2, 1);
    },
  });
  const plastic = worldMaterial({ map });
  const body = new THREE.Group();
  const add = (geometry, material, [x, y, z]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    body.add(mesh);
    return mesh;
  };
  add(new THREE.BoxGeometry(9.4, THICK, 4.6), plastic, [0, 0, -0.7]);
  // The two grips, toward the player.
  for (const side of [-1, 1]) {
    const grip = add(new THREE.CylinderGeometry(1.75, 1.45, THICK, 7), plastic, [side * 3.75, 0, 1.5]);
    grip.rotation.y = side * 0.3;
  }
  add(new THREE.BoxGeometry(4.6, 0.1, 1), worldMaterial({ color: dark }), [0, TOP + 0.02, -1.6]);
  // What is left of its cable: it was cut, or bitten through.
  const plug = add(new THREE.CylinderGeometry(0.3, 0.3, 0.8, 5), worldMaterial({ color: '#2e2b33' }), [bitten ? 1.6 : 0, 0.1, -3.1]);
  plug.rotation.x = Math.PI / 2;
  if (bitten) for (const x of [-4.2, -3.5, -2.8]) add(new THREE.BoxGeometry(0.4, 0.5, 0.5), worldMaterial({ color: dark }), [x, TOP - 0.1, -2.85]);

  const caps = BUTTONS.map(({ at: [x, z], cross, size, round }, i) => {
    const cap = new THREE.Group();
    const material = worldMaterial({ color: buttons[i] });
    const pieces = cross ? [new THREE.BoxGeometry(2.3, 0.5, 0.75), new THREE.BoxGeometry(0.75, 0.5, 2.3)] : [round ? new THREE.CylinderGeometry(round, round, 0.6, 7) : new THREE.BoxGeometry(size[0], 0.4, size[1])];
    for (const geometry of pieces) cap.add(new THREE.Mesh(geometry, material));
    cap.position.set(x, TOP + 0.2, z);
    body.add(cap);
    return cap;
  });
  body.userData.show = ({ down = [] }) => caps.forEach((cap, i) => (cap.position.y = TOP + (down[i] > 0 ? -0.08 : 0.2)));
  return body;
}

/** `his`: Gotchii plays with this one. */
const behaveAs = (his) => (game, it) => {
  const rng = mulberry32(his ? 242 : 241);
  const between = ([lo, hi]) => lerp(lo, hi, rng());
  /** How long each button is still down. */
  const down = BUTTONS.map(() => 0);
  let time = 0;
  let playedAt = -Infinity;
  let bout = 0;
  let pause = 0.8;
  let next = 0;
  let side = 1;

  function press(among, by) {
    const i = among[Math.floor(rng() * among.length)];
    down[i] = DOWN;
    game.events.emit('act', { id: it.id, what: 'press', by });
  }

  /** It lies in front of him, near enough. */
  function before(him) {
    if (!it.lying || !it.spot || !him?.spot || him.heldBy.length) return false;
    const gap = it.spot.z - him.spot.z - him.footprint.half[1] - HALF[1];
    return Math.abs(it.spot.x - him.spot.x) < PLAY.aside && gap > -1 && gap < PLAY.gap;
  }

  function play(dt) {
    const { gotchii } = game;
    if (gotchii.care.fatigue >= PLAY.tired || !before(game.interactables.get('gotchii'))) {
      [bout, pause] = [0, 0.8];
      return;
    }
    if (bout <= 0) {
      const other = game.objects.get('controller')?.own;
      pause -= dt;
      if (other?.together?.()) pause = Math.min(pause, PLAY.eager[1]);
      if (pause > 0) return;
      bout = between(PLAY.bout);
      pause = between(other?.together?.() ? PLAY.eager : PLAY.pause);
      next = 0;
    }
    bout -= dt;
    next -= dt;
    if (next > 0) return;
    next = between(PLAY.every);
    // Mostly one after the other; now and then twice with the same.
    if (rng() < 0.8) side = -side;
    if (!gotchii.mash?.(side)) return;
    press(side < 0 ? LEFT : RIGHT, 'gotchii');
    gotchii.applyCare({ kind: 'play', amount: PLAY.tires, tool: it.id, speed: 0 });
  }

  const cool = (dt) => {
    time += dt;
    for (let i = 0; i < down.length; i++) down[i] = Math.max(0, down[i] - dt);
  };
  return {
    actionKey: 'action.press',
    action() {
      playedAt = time;
      press(rng() < 0.4 ? LEFT : RIGHT, 'player');
    },
    /** Whether the player has just played with it. */
    together: () => it.heldBy.length > 0 && time - playedAt < PLAY.together,
    /** Whether it lies in front of him. */
    inFront: () => before(game.interactables.get('gotchii')),
    held: cool,
    idle(dt) {
      cool(dt);
      if (his) play(dt);
    },
    lay() {
      down.fill(0);
      [bout, pause] = [0, 0.8];
      playedAt = -Infinity;
    },
    view: () => ({ down }),
  };
};

const controller = (his, more) => ({
  category: 'play',
  home: 'floor',
  grab: { hands: 'two', pose: { two: 'cup' }, width: 15, forceMode: 'both', depthBias: 0.6 },
  pickRadius: 5,
  rest: TOP,
  footprint: { half: HALF },
  tip: null,
  tipRadius: 0,
  needs: null,
  takes: null,
  gives: null,
  use: null,
  behave: behaveAs(his),
  ...more,
});

export const CONTROLLERS = [
  controller(false, {
    id: 'controller',
    nameKey: 'object.controller',
    desk: { x: 28, z: 14 },
    build: () => buildController(COLOURS.controller),
  }),
  controller(true, {
    id: 'controller-2',
    nameKey: 'object.controller-2',
    desk: { x: 14, z: 3 },
    build: () => buildController({ ...COLOURS['controller-2'], bitten: true }),
    /** On him, or on the table before him: it goes right in front of him. */
    fits: [{ slot: 'gotchii.side', beside: true, front: true, where: ['side', 'near'], reach: 6, yaw: 0 }],
  }),
];
