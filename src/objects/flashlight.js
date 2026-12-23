import * as THREE from 'three';
import { group, mesh } from './builders.js';
import { holdBy } from './defs.js';
import { WORLD_LAYER } from '../render/layers.js';
import { clamp, damp } from '../util/math.js';
import { pixelTexture, worldMaterial } from '../util/pixelTexture.js';

/**
 * The flashlight (docs/SCENES.md part 4; ARCHITECTURE §9.7): a beam that stops at Gotchii. In his face he squints and looks at it;
 * from behind it goes through him (src/gotchii/glow.js); under his blanket it makes a tent of it (tent.js). It counts for most
 * when the room is dark.
 */

const TINT = '#ffe0a8';
/** Half the angle of the beam, rad; how far it reaches, cm; its light, in three's units at 1 cm. */
const BEAM = { angle: 0.46, reach: 70, light: 24 };
/** From its middle to its glass, cm. */
const LENS = 3.7;
/** In a hand it is pointed at him from this near, cm, turned this far in the hand at most, rad; else ahead and down. */
const AIM = { near: 44, turn: 1.25, ahead: new THREE.Vector3(0, -0.62, -1).normalize() };
/** Past him it still reaches this far, cm: nothing casts shadows, so the light ends there instead. */
const PAST = 3;
/** From this near his middle, cm, it goes into him from any side. */
const CLOSE = 15;
/** In the tent some of it gets out, over the table before him. */
const SPILL = { light: 7, angle: 1.05, reach: 26, way: new THREE.Vector3(-0.1, -0.45, 1).normalize() };
const X = new THREE.Vector3(1, 0, 0);

/** How dark it is where we are, 0 (the bulb is lit with the lamp of the place, or it is day) to 1. */
export function darkness({ room, scenes }) {
  if (!room) return 0;
  const { bulb } = room.lights.state();
  const lamp = room.lights.get(scenes?.current?.handLamp?.name ?? 'lamp');
  return 1 - clamp((bulb ? 0.8 : 0) + (lamp ? 0.4 : 0) + 1.2 * room.daylight.strength);
}

function buildFlashlight() {
  const tin = worldMaterial({
    map: pixelTexture({
      size: [16, 8],
      seed: 131,
      draw(put, rng) {
        put(0, 0, '#c8573e', 16, 8);
        for (let x = 0; x < 16; x += 2) put(x, 0, '#a8412f', 1, 8); // grooves for the fingers
        for (let i = 0; i < 5; i++) put(rng() * 16, rng() * 8, '#dd7a5c', 1, 2);
      },
    }),
  });
  const cream = worldMaterial({ color: '#e6d6ad' });
  const dark = worldMaterial({ color: '#3a2f38' });
  const glass = worldMaterial({ color: '#b9c4c2' });
  const along = (r0, r1, length, material, x) => mesh(new THREE.CylinderGeometry(r1, r0, length, 9).rotateZ(-Math.PI / 2), material, [x, 0, 0]);
  const body = group(
    along(1.7, 1.75, 0.8, dark, -3.3),
    along(1.45, 1.45, 3.8, tin, -1.2),
    along(1.45, 2.05, 1.4, cream, 1.4),
    along(2.05, 2.05, 1.2, cream, 2.7),
    along(1.7, 1.7, 0.4, glass, 3.45),
    mesh(new THREE.BoxGeometry(1.3, 0.5, 0.7), dark, [-0.6, 1.55, 0]),
  );
  body.userData.show = ({ on }) => glass.emissive.set(on ? '#ffe9b8' : '#000000');
  return body;
}

function behave(game, it) {
  const { world } = game;
  // Always there, dark when it is off: a light that comes and goes would have every material compiled again.
  const light = new THREE.SpotLight(TINT, 0, BEAM.reach, BEAM.angle, 0.55, 0.5);
  light.name = 'flashlight-beam';
  for (const node of [light, light.target]) node.layers.set(WORLD_LAYER);
  world.add(light, light.target);

  let on = false;
  // For the checks and to show someone: ?flashlight=1, until the player switches it, or a reset.
  let started = false;
  let asked = new URLSearchParams(location.search).get('flashlight');
  let reach = BEAM.reach;
  const lens = new THREE.Vector3();
  const axis = new THREE.Vector3();
  const middle = new THREE.Vector3();
  const way = new THREE.Vector3();
  const back = new THREE.Quaternion();
  const turn = new THREE.Quaternion();
  const aim = new THREE.Quaternion();

  const him = () => game.interactables.get('gotchii');
  const lit = () => (asked !== null ? asked === '1' : on);
  const inTent = () => it.slot === 'gotchii.tent';

  /** In the hand it turns to him when he is near, else ahead. */
  function point(dt) {
    way.copy(AIM.ahead);
    if (him()) {
      game.gotchii.center(middle).sub(it.object3D.position);
      if (middle.length() < AIM.near && middle.z < 6) way.copy(middle).normalize();
    }
    turn.setFromUnitVectors(X, way.applyQuaternion(back.copy(it.object3D.quaternion).invert()));
    const angle = 2 * Math.acos(clamp(Math.abs(turn.w)));
    if (angle > AIM.turn) turn.slerp(back.identity(), 1 - AIM.turn / angle);
    it.body.quaternion.copy(aim.slerp(turn, 1 - Math.exp(-9 * dt)));
  }

  /** Where it shines now, and what that does to him. */
  function shine(dt) {
    started = true;
    it.object3D.updateMatrixWorld(true);
    it.body.localToWorld(lens.set(LENS, 0, 0));
    axis.copy(X).transformDirection(it.body.matrixWorld);
    const { gotchii } = game;
    let far = BEAM.reach;
    let near = 1;
    if (lit() && him() && gotchii && !inTent()) {
      gotchii.center(middle).sub(lens);
      const distance = middle.length();
      const covers = Math.asin(Math.min(1, gotchii.radius / Math.max(distance, 0.1)));
      const hit = clamp((covers + BEAM.angle - axis.angleTo(middle)) / 0.3) * clamp(1.7 - distance / 42);
      if (hit > 0) {
        gotchii.shine({ from: lens, amount: hit, dark: darkness(game), close: clamp((CLOSE - distance) / 5), dt, by: it.id });
        // As much of the beam as he takes ends at him.
        if (axis.angleTo(middle) < covers) far = distance + PAST;
        near = clamp(distance / 18, 0.35, 1);
      }
    }
    reach = far < reach ? far : damp(reach, far, 10, dt);
    light.position.copy(lens);
    light.target.position.copy(lens).add(axis);
    light.distance = reach;
    light.angle = BEAM.angle;
    light.intensity = lit() ? BEAM.light * near : 0;
    if (!lit() || !inTent()) return;
    gotchii.center(lens);
    light.position.copy(lens);
    light.target.position.copy(lens).add(SPILL.way);
    light.distance = SPILL.reach;
    light.angle = SPILL.angle;
    light.intensity = SPILL.light;
  }

  return {
    held(dt) {
      point(dt);
      shine(dt);
    },
    idle: shine,
    actionKey: 'action.light',
    action() {
      on = !lit();
      asked = null;
      game.events.emit('act', { id: it.id, what: on ? 'on' : 'off' });
    },
    /** Put away, or left at another place: its light goes with it. */
    gone: () => void (light.intensity = 0),
    lay(own) {
      if (started && !own) asked = null;
      on = !!own?.on;
      aim.identity();
      light.intensity = 0;
    },
    save: () => ({ on: lit() }),
    view: () => ({ on: lit() }),
    thing: {
      /** It is lit, under his blanket. */
      tents: () => lit() && inTent(),
      /** Its beam from outside, for the shadow of a hand: { from, axis } (world), or null. */
      beam: () => (lit() && !inTent() && !it.falling ? { from: lens, axis, angle: BEAM.angle } : null),
    },
  };
}

export const FLASHLIGHT = {
  id: 'flashlight',
  nameKey: 'object.flashlight',
  category: 'comfort',
  home: 'bed',
  desk: { x: -11, z: 10 },
  grab: {
    hands: 'one',
    pose: { one: 'grip' },
    hold: { one: holdBy({ point: [-1.2, 0, 0], at: [-1.6, 3.4, -3], x: [-0.25, 0.8, -0.55], up: [0, 0.5, 0.8] }) },
    depthBias: 0.6,
  },
  pickRadius: 3.8,
  rest: 2.05,
  // Two squares by two whichever way it points, so it can point anywhere.
  footprint: { half: [3.7, 3.7], round: true, bulk: 2.6 },
  build: buildFlashlight,
  behave,
  tip: [LENS, 0, 0],
  tipRadius: 1.2,
  needs: null,
  takes: null,
  gives: null,
  use: { kind: 'light', own: true },
  fits: [
    // Under the blanket's edge, on the side the bottle does not take; its tail out.
    { slot: 'gotchii.tent', where: ['side'], through: true, at: [-4.95, 2.05, 5.05], turn: [0, 45, 0], pick: { at: [-2.6, 0, 0], radius: 2.4 } },
    // On the table near him it is laid down pointing at him: from behind too.
    { slot: 'gotchii.side', beside: true, aims: true, where: ['near'], reach: 11 },
  ],
};
