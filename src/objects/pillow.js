import * as THREE from 'three';
import { byCm, group, mesh, shape } from './builders.js';
import { damp } from '../util/math.js';
import { pixelTexture, worldMaterial } from '../util/pixelTexture.js';

/**
 * The pillow (docs/SCENES.md part 4; ARCHITECTURE §9.7): always in both hands. Gotchii sits on it, higher and calmer, and goes
 * along with it; pressed on him from above it flattens him, and he springs back. Stood up on its edge it is a wall beside him.
 */

const HALF = [7.4, 6.5];
const REST = 2.5;
/** What it covers, lying and standing on its long edge, as in ARCHITECTURE §8.1. */
const LIES = { half: [7.55, 6.7], middle: REST };
const STANDS = { half: [7.55, 2.9], middle: HALF[1] };
/** Standing, its middle is this much higher than lying, cm. */
const TALLER = HALF[1] - REST;
const ONTO = [
  // Lying it has no place at him: he goes on it. Standing it goes beside or behind him, whichever way he is pointed at.
  { slot: 'gotchii.side', beside: true, around: true, where: ['side', 'near'], reach: 9, first: true },
];
/** Pressed on him: this long until he is as flat as it gets gently, and from when on it is too hard, s. */
const PRESS = { gentle: 0.7, hard: 2.4 };
/** It is on him when its underside is this near to the top of him, cm. */
const NEAR = 1.2;

function buildPillow() {
  const cotton = worldMaterial({
    map: pixelTexture({
      size: [16, 16],
      seed: 91,
      draw(put, rng) {
        put(0, 0, '#d9cdb4', 16, 16);
        for (let x = 1; x < 16; x += 5) put(x, 0, '#7f8fa6', 1, 16);
        for (let i = 0; i < 12; i++) put(rng() * 16, rng() * 16, i % 3 ? '#cbbd9f' : '#e6dcc6', 2, 1);
        put(9, 10, '#bfa778', 3, 2);
      },
    }),
  });
  /** `dip`: how far its middle is sat down; what goes out there swells the rim. */
  const cushion = (dip) =>
    mesh(shape(byCm(new THREE.BoxGeometry(2 * HALF[0], 2, 2 * HALF[1], 10, 2, 9)), (v, rng) => {
      const [u, w] = [v.x / HALF[0], v.z / HALF[1]];
      const full = Math.sqrt(Math.max(0, (1 - u ** 4) * (1 - w ** 4)));
      // The sides are drawn in between the corners.
      v.x = u * HALF[0] * (1 - 0.07 * (1 - w * w));
      v.z = w * HALF[1] * (1 - 0.07 * (1 - u * u));
      const r = Math.hypot(v.x, v.z);
      if (v.y > 0) v.y = -0.5 + 3 * full + dip * (0.9 * full * Math.exp(-(((r - 6.2) / 1.7) ** 2)) - 2.2 * Math.exp(-((r / 4.4) ** 4)));
      else if (v.y < 0) v.y = -0.9 - 1.6 * full;
      else v.y = -0.7;
      if (full > 0.2) v.y += (rng() - 0.5) * 0.25;
    }, 12), cotton);
  const plump = cushion(0);
  const sat = cushion(1);
  // Something under its front corner, to the player's left.
  const lump = mesh(shape(byCm(new THREE.IcosahedronGeometry(1, 2).scale(5, 3.6, 4.2)), (v, rng) => v.multiplyScalar(0.95 + rng() * 0.08), 15), cotton, [-2.2, 1, 2]);
  const all = group(plump, sat, lump);
  const body = group(all);
  body.userData.show = ({ weight = 0, pressed = 0, bulge = false, up = 0, raised = up }) => {
    // Up on its edge, the side he sits on forward.
    all.rotation.x = (Math.PI / 2) * up;
    all.position.y = TALLER * raised;
    lump.visible = bulge;
    sat.visible = weight > 0.5;
    plump.visible = !sat.visible;
    // It gives a little before it changes, and swells as it is pressed.
    const low = 1 - 0.12 * (sat.visible ? 1 - weight : weight) - 0.22 * pressed;
    for (const part of [plump, sat]) {
      part.scale.set(1 + 0.05 * pressed, low, 1 + 0.05 * pressed);
      part.position.y = pressed ? 0 : -REST * (1 - low);
    }
  };
  return body;
}

function behave(game, it) {
  let time = 0;
  let pressed = 0;
  let weight = 0;
  let last = 0;
  /** It stands on its edge; and how far it is on the way there, and up over where it would lie, 0..1. */
  let up = false;
  let turn = 0;
  let raised = 0;
  // For the checks and to show someone: ?pillow=up, until the player chooses, or a reset.
  let asked = new URLSearchParams(location.search).get('pillow') === 'up';
  let started = false;
  function stand(on) {
    up = on;
    it.footprint = on ? STANDS : LIES;
    it.fits = on ? ONTO : null;
    it.actionKey = on ? 'action.lay' : 'action.stand';
  }
  return {
    actionKey: 'action.stand',
    /** From lying to standing and back, in the hands. What sits on it or under it is in the way. */
    action({ sides }) {
      if (game.slots.guests(it).length) {
        game.controls.refuse(it, sides, 'busy');
        return;
      }
      asked = false;
      stand(!up);
      game.events.emit('act', { id: it.id, what: up ? 'stand' : 'lay' });
    },
    thing: {
      footprint: LIES,
      slots: { seat: { open: () => !up }, under: { open: () => !up } },
      pickCenter: (target) => it.object3D.getWorldPosition(target).setY(it.object3D.position.y + TALLER * raised),
      /** Under the blanket of a fort nobody finds it. */
      meets: () => !game.gotchii?.fort,
      /** It stands somewhere, or is about to: { x, z, yaw }, or null (src/gotchii/comfort.js). */
      wall: () => (up && !it.heldBy.length && !it.falling ? it.spot : null),
    },
    ghost: () => ({ up: up ? 1 : 0 }),
    idle: () => void (started = true),
    held(dt) {
      started = true;
      const him = game.interactables.get('gotchii');
      const { position } = it.object3D;
      const on = !up && game.controls.working?.(it.heldBy[0]) === him && position.y - REST < him.crown() + NEAR && Math.hypot(position.x - him.object3D.position.x, position.z - him.object3D.position.z) < 4;
      time = on ? time + dt : 0;
      if (on) game.gotchii.squash({ strength: Math.min(1, time / PRESS.gentle), hard: time > PRESS.hard, by: it.id, dt });
      pressed = damp(pressed, on ? 1 : 0, 12, dt);
    },
    release: () => void (time = 0),
    /** Before its place is looked for: how much it covers. */
    prepare(own) {
      if (started && !own) asked = false;
      stand(asked || !!own?.up);
    },
    save: () => ({ ...(up && { up }) }),
    lay(own) {
      stand(asked || !!own?.up);
      turn = raised = up ? 1 : 0;
      weight = game.slots.guest('pillow.seat') ? 1 : 0;
      pressed = time = 0;
    },
    view() {
      const guest = game.slots.guest('pillow.seat');
      const { now } = game.time;
      const dt = Math.min(0.1, Math.max(0, now - last));
      last = now;
      turn = damp(turn, up ? 1 : 0, 14, dt);
      raised = damp(raised, up && !it.heldBy.length ? 1 : 0, 14, dt);
      weight = damp(weight, guest && !guest.falling ? 1 : 0, 14, dt);
      if (!it.heldBy.length) pressed = damp(pressed, 0, 12, dt);
      return { weight, pressed, bulge: !!game.slots.guest('pillow.under'), up: turn, raised };
    },
  };
}

export const PILLOW = {
  id: 'pillow',
  nameKey: 'object.pillow',
  category: 'comfort',
  home: 'bed',
  desk: { x: 3, z: 12 },
  grab: { hands: 'two', forceMode: 'both', pose: { two: 'cup' }, width: 16.5, depthBias: 0.6 },
  pickRadius: 7.4,
  rest: REST,
  footprint: LIES,
  slots: { seat: {}, under: {} },
  build: buildPillow,
  behave,
  tip: null,
  tipRadius: 0,
  needs: null,
  takes: null,
  gives: null,
  use: { kind: 'squash', own: true, above: true },
};
