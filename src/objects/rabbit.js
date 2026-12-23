import * as THREE from 'three';
import { byCm, group, mesh, shape, speckled } from './builders.js';
import { holdBy } from './defs.js';
import { clamp, damp } from '../util/math.js';
import { worldMaterial } from '../util/pixelTexture.js';

/**
 * The plush rabbit (docs/SCENES.md part 4; ARCHITECTURE §9.7): old, one ear left, a worn squeaker in its belly. Company beside
 * Gotchii, a puppet in the hand, a rival on top of him. What he makes of it is in src/gotchii/ (comfort.js, `play`, `watch`).
 */

const PLUSH = '#a98f95';
const PLUSH_DARK = '#80686f';
const PLUSH_LIGHT = '#c9b2b0';
const BELLY = '#d8c6ae';
const PATCH = '#5f7f86';
const THREAD = '#3a2a30';

/** Height of its middle over what it sits on, cm. */
const REST = 4.6;
/** He sees it from this far, middle to middle, cm; wiggled inside this it is play. */
const SEES = 28;
const PLAYS = 23;
/** Moved to and fro: the way it goes less the way it gets, cm/s, from … to a wild wiggle. */
const WIGGLE = [9, 40];
/** Fatigue that a second of the wildest wiggle costs him. */
const TIRES = 1 / 50;
/** How long it speaks, s. */
const TALK = 0.55;

function buildRabbit() {
  const plush = worldMaterial({ map: speckled([12, 12], 111, PLUSH, [[PLUSH_DARK, 20], [PLUSH_LIGHT, 14]]) });
  const pale = worldMaterial({ map: speckled([8, 8], 112, BELLY, [['#bda88f', 12], ['#e9dcc4', 6]]) });
  const patch = worldMaterial({ map: speckled([6, 6], 113, PATCH, [['#7fa0a3', 7], [THREAD, 4]]) });
  const thread = worldMaterial({ color: THREAD });
  const button = worldMaterial({ color: '#1d1519' });
  const other = worldMaterial({ color: '#b8863f' });

  const lumpy = (geometry, amount, seed) => shape(byCm(geometry), (v, rng) => v.multiplyScalar(1 - amount / 2 + rng() * amount), seed);
  const blob = (size, seed, detail = 2) => lumpy(new THREE.IcosahedronGeometry(1, detail).scale(...size), 0.1, seed);

  const torso = mesh(blob([3.1, 3.4, 2.7], 21), plush, [0, -1.4, -0.2]);
  const belly = mesh(blob([2.1, 2.4, 1.4], 22, 1), pale, [0, -1.5, 1.4]);
  const mend = mesh(new THREE.BoxGeometry(1.7, 1.7, 0.6), patch, [1.9, -0.5, 1.8]);
  mend.rotation.set(-0.1, 0.7, 0.2);
  const foot = (side) => {
    const m = mesh(blob([1.35, 1.25, 1.9], 23 + side, 1), plush, [side * 1.95, -3.4, 2]);
    m.rotation.y = side * 0.35;
    return m;
  };

  const arm = (side) => {
    const limb = group(mesh(blob([1, 2, 1.05], 26 + side, 1), plush, [0, -1.5, 0]));
    limb.position.set(side * 2.4, 0.6, 0.6);
    return limb;
  };
  const arms = [arm(-1), arm(1)];

  // The ear that is left has bent; of the other one there is a stub with its stitches.
  const ear = mesh(shape(byCm(new THREE.BoxGeometry(1.9, 5.2, 1.1, 2, 5, 1)), (v, rng) => {
    const t = v.y / 5.2 + 0.5;
    v.x *= 0.72 + 0.6 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1));
    v.x += -1.3 * t * t + (rng() - 0.5) * 0.15;
    v.z -= 0.9 * t * t;
  }, 28), plush, [-0.9, 4.6, 0]);
  const stub = mesh(blob([1, 0.8, 0.8], 29, 1), pale, [1.4, 2.4, 0]);
  const stitch = mesh(new THREE.BoxGeometry(1.7, 0.6, 0.6), thread, [1.4, 3, 0.3]);
  const eye = (side, material, size) => {
    const m = mesh(new THREE.CylinderGeometry(size, size, 0.6, 8).rotateX(Math.PI / 2), material, [side * 1.2, 0.55, 2.15]);
    m.rotation.y = side * 0.4;
    return m;
  };
  const muzzle = mesh(blob([1.35, 1, 0.95], 30, 1), pale, [0, -0.65, 2]);
  const nose = mesh(new THREE.BoxGeometry(0.9, 0.7, 0.6), thread, [0, -0.2, 2.8]);
  const head = group(mesh(blob([2.5, 2.35, 2.3], 25), plush), muzzle, nose, eye(-1, button, 0.75), eye(1, other, 0.85), ear, stub, stitch);
  head.position.set(0, 2.9, 0.2);

  const doll = group(torso, belly, mend, foot(-1), foot(1), ...arms, head);
  const body = group(doll);
  body.userData.show = ({ hold, turn = 0, talk = 0, swing = 0, slump = 0 }) => {
    doll.rotation.set(0, turn, hold ? swing * 0.35 : slump * 0.05);
    // An old neck: the head lags and lolls; as a puppet it nods with what it says.
    head.rotation.set(0.1 + 0.45 * talk, 0, (hold ? -swing * 0.8 : -0.05) - slump * 0.06);
    arms.forEach((limb, i) => {
      const side = i ? 1 : -1;
      limb.rotation.set(hold ? -0.5 - 1.3 * talk : -0.35, 0, side * (hold ? 0.55 + 0.5 * Math.abs(swing) + 0.5 * talk : 0.1));
    });
  };
  return body;
}

function behave(game, it) {
  const { position } = it.object3D;
  const last = new THREE.Vector3();
  const goes = new THREE.Vector3(); // smoothed velocity
  const step = new THREE.Vector3();
  const him = new THREE.Vector3();
  const face = new THREE.Vector3();
  let pace = 0; // smoothed speed
  let fresh = true;
  let turn = 0;
  let swing = 0;
  let talks = 0; // seconds left

  /** Where it is seen from him, and how far that is. */
  function away() {
    game.gotchii.center(him);
    return him.distanceTo(position);
  }

  return {
    held(dt) {
      if (fresh) last.copy(position);
      fresh = false;
      step.subVectors(position, last).divideScalar(dt);
      last.copy(position);
      goes.lerp(step, 1 - Math.exp(-5 * dt));
      pace = damp(pace, step.length(), 5, dt);
      swing = damp(swing, clamp(-step.x / 60, -1, 1), 14, dt);
      talks = Math.max(0, talks - dt);

      const far = away();
      // A puppet turns to who it speaks to, but never its back to who plays it.
      turn = damp(turn, far < SEES ? clamp(Math.atan2(him.x - position.x, Math.max(0, him.z - position.z) + 2), -1.1, 1.1) : 0, 7, dt);
      if (far > SEES || game.gotchii.hidden) return;
      const wiggle = clamp((pace - goes.length() - WIGGLE[0]) / (WIGGLE[1] - WIGGLE[0]));
      game.gotchii.watch(face.copy(position).setY(position.y + 2.5));
      if (far < PLAYS && wiggle > 0) game.gotchii.play({ point: position, strength: wiggle, tires: TIRES, dt, by: it.id });
    },
    actionKey: 'action.talk',
    /** The puppet speaks: a squeeze of its squeaker, a nod; near him he answers. */
    action() {
      if (talks > 0) return;
      talks = TALK;
      game.events.emit('act', { id: it.id, what: 'talk', by: 'player' });
      if (away() < SEES) game.gotchii.answer();
    },
    idle: () => void (talks = 0),
    /** At another place at once is no wiggle. */
    cut() {
      fresh = true;
      goes.set(0, 0, 0);
      pace = 0;
    },
    release() {
      fresh = true;
      goes.set(0, 0, 0);
      pace = 0;
    },
    lay() {
      fresh = true;
      goes.set(0, 0, 0);
      pace = turn = swing = talks = 0;
    },
    view() {
      const held = it.heldBy.length > 0;
      if (!held) turn = swing = 0;
      const t = talks > 0 ? 1 - talks / TALK : 0;
      return { turn, swing, talk: Math.sin(Math.PI * t) * (0.75 + 0.25 * Math.cos(t * 19)), slump: game.gotchii?.company ? Math.sign(game.gotchii.center(him).x - position.x) * -1 : 0 };
    },
  };
}

export const RABBIT = {
  id: 'rabbit',
  nameKey: 'object.rabbit',
  category: 'comfort',
  home: 'bed',
  desk: { x: -12, z: 6 },
  grab: {
    hands: 'one',
    pose: { one: 'grip' },
    // By its seat, so that the rest of it stands over the fingers.
    hold: { one: holdBy({ at: [-5.2, 6.2, -2.6], x: [1, 0, 0], up: [0, 0, 1] }) },
    depthBias: 0.6,
  },
  pickRadius: 4.6,
  rest: REST,
  footprint: { half: [3.8, 3.8], middle: REST },
  level: true,
  build: buildRabbit,
  behave,
  tip: null,
  tipRadius: 0,
  needs: null,
  takes: null,
  gives: null,
  use: null,
  fits: [
    // Sat on his head.
    { slot: 'gotchii.top', where: ['side'], at: [0, REST - 0.7, 0.4], pick: { at: [0, 1.6, 0], radius: 4 } },
    { slot: 'gotchii.side', beside: true, where: ['near'], reach: 5, yaw: 0 },
  ],
};
