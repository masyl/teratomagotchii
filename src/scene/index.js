import * as THREE from 'three';
import { easing } from '../util/easing.js';
import { clamp, lerp } from '../util/math.js';
import { desk } from './defs/desk.js';
import { createSceneLook, SCENE_LOOK } from './sceneLook.glsl.js';

/**
 * The places of the one bedroom (`game.room`): takes the view and the things to touch from one definition to another,
 * with a fade, and turns the camera for scripted looks (ARCHITECTURE §10). Fades and looks run on game time, in update(dt).
 */

const DEFS = [desk];
const UP = new THREE.Vector3(0, 1, 0);
const RIGHT = new THREE.Vector3(1, 0, 0);
/** Pick spheres, cm. Around the lamp's head: its middle is up the shade from the opening. */
const LAMP_HEAD = { middle: [0, 2.5, 0], radius: 6 };
/** Around the radio's case, but for the dial, whose own sphere stands before it. */
const RADIO_BODY = { middle: [-3, 5.5, 0], radius: 7.5 };
const RADIO_DIAL = { middle: [0.6, 0, 2.5], radius: 4.4 };
const ease = easing('cubicInOut');
/** Brightness of the hands at full day. */
const HAND_BY_DAY = 0.95;
const _tint = new THREE.Color();
const _other = new THREE.Color();

function definition(id) {
  const def = DEFS.find((d) => d.id === id);
  if (!def) throw new Error(`scenes: no scene "${id}"`);
  return def;
}

/**
 * Where hands and things can be over the table: supportAt and raycastSupport.
 * The hand's "walls" are the upright sides of `bounds`, a little in front of the painted ones: the
 * aim climbs without a jump at the edge of the table and no hand goes into the scenery.
 */
function createSupport(bounds) {
  const { minX, maxX, minZ, maxZ } = bounds;
  const hit = new THREE.Vector3();
  const table = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const back = new THREE.Plane(new THREE.Vector3(0, 0, 1), -minZ);
  const sides = [new THREE.Plane(new THREE.Vector3(1, 0, 0), -minX), new THREE.Plane(new THREE.Vector3(-1, 0, 0), maxX)];
  const inside = (x, z) => x >= minX && x <= maxX && z >= minZ && z <= maxZ;
  // From inside, a side is hit only by a ray that goes toward it.
  const reaches = (ray, plane) => ray.direction.dot(plane.normal) < 0 && ray.intersectPlane(plane, hit);

  return {
    supportAt: (x, z) => (inside(x, z) ? 0 : null),
    raycastSupport(ray, target = new THREE.Vector3()) {
      if (reaches(ray, table)) {
        if (inside(hit.x, hit.z)) return target.copy(hit);
        // Pointing below the front edge: the hand slides along that edge.
        if (hit.z > maxZ) return target.set(clamp(hit.x, minX, maxX), 0, maxZ);
      }
      if (reaches(ray, back) && hit.y >= 0 && hit.x >= minX && hit.x <= maxX) return target.copy(hit);
      for (const side of sides) if (reaches(ray, side) && hit.y >= 0 && hit.z >= minZ) return target.copy(hit);
      return null;
    },
  };
}

export function createScenes(game) {
  const { camera, world, pipeline, events, interactables, store, room } = game;
  const params = { ...SCENE_LOOK };
  const look = createSceneLook(params);

  const facing = new THREE.Quaternion(); // the definition's own camera direction
  const turn = new THREE.Quaternion();
  const angles = { yaw: 0, pitch: 0 }; // degrees away from it; + is left and up
  let turning = null; // { from, to, time, duration, resolve }
  let cut = null; // { id, fade, time, swapped, resolve }

  function applyAngles() {
    camera.quaternion.setFromAxisAngle(UP, THREE.MathUtils.degToRad(angles.yaw)).multiply(facing);
    camera.quaternion.multiply(turn.setFromAxisAngle(RIGHT, THREE.MathUtils.degToRad(angles.pitch)));
    camera.updateMatrixWorld();
  }

  function endTurn() {
    turning?.resolve();
    turning = null;
  }

  /** Which layout the window asks for, and a view wide enough for it. */
  const isNarrow = (def) => !!def.narrow && camera.aspect < def.narrow.aspect;
  function fit(def) {
    const { fov, minHalfWidth = 0 } = def.camera;
    const wanted = Math.max(fov, 2 * THREE.MathUtils.radToDeg(Math.atan(minHalfWidth / camera.aspect)));
    if (Math.abs(camera.fov - wanted) < 1e-3) return;
    camera.fov = wanted;
    camera.updateProjectionMatrix();
  }

  /**
   * A part of the scene as a thing to touch, on a pick sphere: `middle` in the frame of `part`. A finger lands on what
   * it sees of `part`. `outlined` is what gets the outline;
   * `ownGrid` gives it pixels of its own in the stable renderer (ARCHITECTURE §15).
   */
  function fixture({ id, nameKey, part, middle, radius, outlined = part, ownGrid, onPoke }) {
    const caster = new THREE.Raycaster();
    return {
      id,
      kind: 'fixture',
      nameKey,
      ownGrid,
      object3D: outlined,
      pickRadius: radius,
      pickCenter: (target) => part.localToWorld(target.fromArray(middle)),
      surfacePoint(ray, target) {
        caster.ray.copy(ray);
        const hit = caster.intersectObject(part, true)[0];
        return hit ? target.copy(hit.point) : null;
      },
      grab: null,
      touch: { poke: true, stroke: false, press: false },
      onPoke,
    };
  }

  /** What can be touched there. The radio's state is the sound's, which is made later (ARCHITECTURE §11). */
  const fixturesOf = ({ lamp, radio }) => [
    fixture({ id: 'lamp', nameKey: 'object.lamp', part: lamp.head, ...LAMP_HEAD, outlined: lamp.group, onPoke: () => scenes.setLamp(!scenes.lampOn) }),
    fixture({ id: 'radio', nameKey: 'object.radio', part: radio.group, ...RADIO_BODY, ownGrid: true, onPoke: () => game.sound.radio.toggle() }),
    fixture({ id: 'radio-dial', nameKey: 'object.radio-dial', part: radio.dial, ...RADIO_DIAL, onPoke: () => game.sound.radio.next() }),
  ];

  /** The hands take the light of the room, which the three lights of the world do not give them. */
  function lightHands() {
    const { dark, ...lit } = scenes.current.def.handLight;
    const light = { ...lit, ...(!room.lights.get('bulb') && dark) };
    // The daylight takes over by its strength, less so beside the bulb.
    const { color, strength, from } = room.daylight;
    const share = strength * (room.lights.get('bulb') ? 0.6 : 0.9);
    light.room = lerp(light.room, HAND_BY_DAY, strength);
    light.tint = `#${_tint.set(light.tint).lerp(_other.set(color), share).getHexString()}`;
    light.direction = light.direction.map((v, i) => lerp(v, from[i], share));
    game.handLook.setLight({ ...light, lamp: { ...light.lamp, strength: room.lights.get('lamp') ? 1 : 0 } });
  }

  /** Go there now. */
  function enter(id) {
    const def = definition(id);
    for (const { id } of scenes.current?.fixtures ?? []) interactables.remove(id);
    const { group, lamp, radio } = room.part(def.part);
    room.seat(def.at);
    world.background = new THREE.Color(def.background ?? '#000000');

    fit(def);
    camera.position.fromArray(def.camera.position);
    camera.lookAt(...def.camera.target);
    facing.copy(camera.quaternion);
    endTurn();
    Object.assign(angles, { yaw: 0, pitch: 0 });
    applyAngles();

    scenes.current = { id, def, group, lamp, radio, fixtures: fixturesOf({ lamp, radio }), bounds: def.bounds, ...createSupport(def.bounds),
      // Read when used: the window can change.
      get spawns() {
        return isNarrow(def) ? def.narrow.spawns : def.spawns;
      },
      get rest() {
        return (isNarrow(def) && def.narrow.rest) || def.rest;
      },
    };
    lightHands();
    for (const it of scenes.current.fixtures) interactables.add(it);
    events.emit('scene', { id });
  }

  function updateTurn(dt) {
    turning.time += dt;
    const u = clamp(turning.time / turning.duration);
    for (const axis of ['yaw', 'pitch']) angles[axis] = lerp(turning.from[axis], turning.to[axis], ease(u));
    applyAngles();
    if (u === 1) endTurn();
  }

  function updateCut(dt) {
    cut.time += dt;
    if (!cut.swapped) {
      const u = clamp(cut.from + cut.time / cut.fade);
      pipeline.setFade(u);
      cut.level = u;
      if (u < 1) return;
      cut.swapped = true;
      cut.time = 0;
      enter(cut.id);
      return; // one step fully dark: a long build never shows
    }
    cut.level = 1 - clamp(cut.time / cut.fade);
    pipeline.setFade(cut.level);
    if (cut.level > 0) return;
    const { resolve } = cut;
    cut = null;
    resolve();
  }

  const scenes = {
    current: null,
    params,
    chunk: look.chunk,
    /** The desk lamp, which is a light of the room (ARCHITECTURE §10.1). */
    get lampOn() {
      return room.lights.get('lamp');
    },
    setLamp: (on) => room.lights.set('lamp', on),
    /** The room's lights and the view as at the start. */
    reset() {
      room.reset();
      endTurn();
      Object.assign(angles, { yaw: 0, pitch: 0 });
      applyAngles();
    },
    list: () => DEFS.map((def) => def.id),

    /** Fade out, swap, fade in (each `fade` seconds). A newer cut replaces an unfinished one, whose promise resolves. */
    async goTo(id, { fade = 0.4 } = {}) {
      definition(id); // an unknown id rejects before anything moves
      const from = cut?.level ?? 0;
      cut?.resolve();
      cut = null;
      if (!(fade > 0)) {
        enter(id);
        pipeline.setFade(0);
        return;
      }
      await new Promise((resolve) => {
        cut = { id, fade, time: 0, from, level: from, swapped: false, resolve };
      });
    },

    /** A name of the scene's `looks`, or { yaw, pitch } in degrees (+ left, + up; 0 = the front). */
    async look(nameOrAngles, { duration = 0.6 } = {}) {
      const { looks } = scenes.current.def;
      const to = typeof nameOrAngles === 'string' ? looks[nameOrAngles] : nameOrAngles;
      if (!to) throw new Error(`scenes: no look "${nameOrAngles}" in "${scenes.current.id}"`);
      endTurn();
      await new Promise((resolve) => {
        turning = { from: { ...angles }, to: { yaw: 0, pitch: 0, ...to }, time: 0, duration: Math.max(duration, 1e-6), resolve };
        if (!(duration > 0)) updateTurn(1);
      });
    },

    update(dt) {
      look.sync();
      const { stations, station, on } = game.sound.radio;
      scenes.current.radio.show({ on, at: (stations.indexOf(station) + 0.5) / stations.length });
      fit(scenes.current.def);
      if (turning) updateTurn(dt);
      if (cut) updateCut(dt);
    },
  };

  enter(DEFS[0].id);
  events.on('light', lightHands);
  events.on('daylight', lightHands);
  // The lights are settings: they are stored there.
  store.register('scene', {
    version: 1,
    save: () => ({ id: scenes.current.id }),
    load({ id }) {
      if (id !== scenes.current.id) enter(definition(id).id);
    },
  });
  return scenes;
}
