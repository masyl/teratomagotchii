import * as THREE from 'three';
import { createLedger } from '../gotchii/ledger.js';
import { PALETTE } from '../palette.js';
import { worldMaterial } from '../util/pixelTexture.js';

/**
 * Stub Gotchii: a sphere in the player's skin colour with the full API of ARCHITECTURE §9.1. The top of the sphere is
 * 'hair', a spot low on its front is the 'mouth', the rest is 'skin'. `calls` counts each callback.
 */

const RADIUS = 7;
const GRAVITY = 400;
const HAIR_FROM = 0.6; // normal.y
const MOUTH = new THREE.Vector3(0, -0.2, 1).normalize();
const MOUTH_SIZE = 2.2;
/** Rise per second while he is right side out. */
const RATES = { hunger: 1 / 300, dirt: 1 / 360, tangle: 1 / 420, fatigue: 1 / 480 };
const RECOVERY = 1 / 60;
const FLIPPED_RATE = 0.25;
const DRYING = 1 / 60;
const SLEEP_AFTER = 1;

export function createGotchii(game) {
  const { scenes, interactables, events, world, skin } = game;
  const object = new THREE.Mesh(new THREE.IcosahedronGeometry(RADIUS, 2), worldMaterial({ color: skin.hex }));
  object.name = 'stub-gotchii';
  const [x, y, z] = scenes.current.spawns.gotchii;
  object.position.set(x, y + RADIUS, z);
  world.add(object);

  const calls = { onHover: 0, onGrab: 0, onRelease: 0, onHeld: 0, onAction: 0, onPoke: 0, onStroke: 0, onPress: 0 };
  const count = (name, then) => (...args) => {
    calls[name]++;
    then?.(...args);
  };
  let speed = 0;
  let flippedFor = 0;
  const ledger = createLedger({ isFast: () => game.page?.fast });
  const { now } = ledger;

  const it = interactables.add({
    id: 'gotchii',
    footprint: { half: [7.6, 7.6], round: true },
    kind: 'gotchii',
    nameKey: 'object.gotchii',
    object3D: object,
    pickRadius: RADIUS,
    grab: { hands: 'two', pose: { two: 'cup' }, width: 13, forceMode: 'both' },
    touch: { poke: true, stroke: true, press: true },
    onHover: count('onHover'),
    onGrab: count('onGrab'),
    onRelease: count('onRelease'),
    onHeld: count('onHeld'),
    onAction: count('onAction', (name) => name === 'primary' && events.emit('flip:ask', {})),
    onPoke: count('onPoke'),
    onStroke: count('onStroke'),
    onPress: count('onPress'),
  });

  /** The states' rise over `dt` seconds. */
  function age(dt) {
    for (const [name, rate] of Object.entries(RATES)) ledger.owe(name, (gotchii.flipped ? (name === 'fatigue' ? -RECOVERY : rate * FLIPPED_RATE) : rate) * dt);
    ledger.owe('wet', -DRYING * dt);
  }

  const dress = () => object.material.color.set(gotchii.flipped ? PALETTE.lining : skin.hex);
  events.on('skin', dress);

  const gotchii = {
    calls,
    radius: RADIUS,
    get care() {
      const { wet, ...states } = now;
      return states;
    },
    get wet() {
      return now.wet;
    },
    show: ledger.show,
    tattoo() {},
    ahead: ledger.ahead,
    live: ledger.live,
    owes: ledger.owes,
    owe(changes) {
      for (const [name, by] of Object.entries(changes)) ledger.owe(name, by);
    },
    flipped: false,
    get asleep() {
      return gotchii.flipped && flippedFor >= SLEEP_AFTER;
    },
    get grossness() {
      const { hunger, dirt, tangle, fatigue } = gotchii.care;
      return (hunger + dirt + tangle + fatigue) / 4;
    },
    center: (target = new THREE.Vector3()) => target.copy(object.position),
    mouthWorld: (target = new THREE.Vector3()) => target.copy(MOUTH).multiplyScalar(RADIUS).applyQuaternion(object.quaternion).add(object.position),
    contact(point, radius = 0) {
      const normal = new THREE.Vector3().subVectors(point, object.position);
      const distance = normal.length();
      const depth = RADIUS + radius - distance;
      if (depth < 0) return null;
      if (distance > 0) normal.divideScalar(distance);
      else normal.set(0, 1, 0);
      const surface = normal.clone().multiplyScalar(RADIUS).add(object.position);
      const zone = surface.distanceTo(gotchii.mouthWorld()) < MOUTH_SIZE ? 'mouth' : normal.y > HAIR_FROM ? 'hair' : 'skin';
      return { point: surface, normal, zone, depth };
    },
    applyCare({ kind, amount, tool, speed }) {
      if (!['wash', 'dry', 'brush', 'feed', 'treat'].includes(kind)) throw new Error(`applyCare: unknown kind "${kind}"`);
      if (gotchii.flipped && ['feed', 'treat', 'brush'].includes(kind)) {
        events.emit('vain', { kind, tool });
        return 0;
      }
      if (kind === 'feed' || kind === 'treat') {
        events.emit('offer', { kind, tool });
        return kind === 'feed' ? 0 : amount;
      }
      events.emit('care', { kind, amount, tool, speed });
      return amount;
    },
    eat: ({ tool, amount = 0 } = {}) => events.emit('care', { kind: 'feed', amount, tool }),
    flip(to = !gotchii.flipped) {
      if (to === gotchii.flipped) return false;
      gotchii.flipped = to;
      flippedFor = 0;
      dress();
      events.emit('flip', { flipped: to });
      return true;
    },
    setCare: (numbers) => events.emit('care:set', ledger.set(numbers)),
    lie(to) {
      gotchii.flipped = to;
      flippedFor = to ? SLEEP_AFTER : 0;
      dress();
    },
    reset() {
      if (it.heldBy.length) game.controls?.drop('all');
      gotchii.setCare({ hunger: 0, dirt: 0, tangle: 0, fatigue: 0, wet: 0 });
      gotchii.flip(false);
      object.position.set(x, y + RADIUS, z);
    },
    neglect: (seconds) => age(seconds),
    /** The menu "Hair" (ARCHITECTURE §9.12): his hair is a zone of the ball, so all of it is only counted. */
    groom: {
      why: null,
      isLongest: false,
      isOwn: true,
      dabs: 0,
      still: 0,
      longest: 1,
      grow: () => (events.emit('act', { id: 'gotchii', what: 'grow' }), true),
      shave: () => ({ cut: 0, tuft: 0 }),
      plan: () => ({ how: 'new' }),
      dab: () => ({ how: 'new' }),
      isBald: false,
      bald: [],
      planBare: () => ({ how: 'bare' }),
      dabBare: () => ({ how: 'bare' }),
      rub: () => false,
      coat: (point) => gotchii.contact(point)?.zone === 'hair' ? 'hair' : 'skin',
      own() {},
      told: () => [],
      locks: () => [],
    },
    state: () => ({
      care: gotchii.care,
      wet: gotchii.wet,
      grossness: gotchii.grossness,
      flipped: gotchii.flipped,
      asleep: gotchii.asleep,
      heldBy: [...it.heldBy],
      position: object.position.toArray(),
    }),
    update(dt) {
      ledger.update(dt);
      if (gotchii.flipped) flippedFor += dt;
      const floor = (scenes.current.supportAt(object.position.x, object.position.z) ?? 0) + RADIUS;
      if (it.heldBy.length || object.position.y <= floor) speed = 0;
      else {
        speed += GRAVITY * dt;
        object.position.y = Math.max(floor, object.position.y - speed * dt);
      }
    },
  };
  return gotchii;
}
