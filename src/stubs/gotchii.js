import * as THREE from 'three';
import { PALETTE } from '../palette.js';
import { clamp } from '../util/math.js';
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
    onAction: count('onAction', (name) => name === 'primary' && gotchii.flip()),
    onPoke: count('onPoke'),
    onStroke: count('onStroke'),
    onPress: count('onPress'),
  });

  /** The states' rise over `dt` seconds. */
  function age(dt) {
    const { care } = gotchii;
    for (const [name, rate] of Object.entries(RATES)) {
      const change = gotchii.flipped ? (name === 'fatigue' ? -RECOVERY : rate * FLIPPED_RATE) : rate;
      care[name] = clamp(care[name] + change * dt);
    }
    gotchii.wet = clamp(gotchii.wet - DRYING * dt);
  }

  const dress = () => object.material.color.set(gotchii.flipped ? PALETTE.lining : skin.hex);
  events.on('skin', dress);

  const gotchii = {
    calls,
    radius: RADIUS,
    care: { hunger: 0, dirt: 0, tangle: 0, fatigue: 0 },
    wet: 0,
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
      const { care } = gotchii;
      const name = { wash: 'dirt', feed: 'hunger', brush: 'tangle' }[kind];
      if (!name && kind !== 'dry') throw new Error(`applyCare: unknown kind "${kind}"`);
      if (gotchii.flipped && (kind === 'feed' || kind === 'brush')) return 0;
      const applied = Math.min(amount, name ? care[name] : gotchii.wet);
      if (name) care[name] -= applied;
      else gotchii.wet -= applied;
      if (kind === 'wash') gotchii.wet = clamp(gotchii.wet + amount);
      events.emit('care', { kind, amount: applied, tool, speed });
      return applied;
    },
    flip(to = !gotchii.flipped) {
      if (to === gotchii.flipped) return false;
      gotchii.flipped = to;
      flippedFor = 0;
      dress();
      events.emit('flip', { flipped: to });
      return true;
    },
    setCare({ wet, ...states }) {
      for (const [name, value] of Object.entries(states)) if (name in gotchii.care) gotchii.care[name] = clamp(value);
      if (wet !== undefined) gotchii.wet = clamp(wet);
    },
    reset() {
      if (it.heldBy.length) game.controls?.drop('all');
      gotchii.setCare({ hunger: 0, dirt: 0, tangle: 0, fatigue: 0, wet: 0 });
      gotchii.flip(false);
      object.position.set(x, y + RADIUS, z);
    },
    neglect: (seconds) => age(seconds),
    live(seconds, changes) {
      for (const [name, much] of Object.entries(changes)) gotchii.setCare({ [name]: (name === 'wet' ? gotchii.wet : gotchii.care[name]) + much });
    },
    soon: () => ({ ...gotchii.care, wet: gotchii.wet }),
    state: () => ({
      care: { ...gotchii.care },
      wet: gotchii.wet,
      grossness: gotchii.grossness,
      flipped: gotchii.flipped,
      asleep: gotchii.asleep,
      heldBy: [...it.heldBy],
      position: object.position.toArray(),
    }),
    update(dt) {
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
