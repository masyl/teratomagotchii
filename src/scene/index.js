import * as THREE from 'three';
import { easing } from '../util/easing.js';
import { clamp, lerp } from '../util/math.js';
import { LAMP, NIGHT_LAMP } from '../room/plan.js';
import { nameOf } from '../views/three/names.js';
import { DEFS as PLACES } from './defs/index.js';
import { createSceneLook, SCENE_LOOK } from './sceneLook.glsl.js';

/**
 * The places of the one bedroom (`game.room`): takes the view and the things to touch from one definition to another,
 * with a fade, and turns the camera for scripted looks (ARCHITECTURE §10). Fades and looks run on game time, in update(dt).
 */

const UP = new THREE.Vector3(0, 1, 0);
const RIGHT = new THREE.Vector3(1, 0, 0);
const ease = easing('cubicInOut');
/**
 * The light of the room on the hands: they are as bright as a white thing at `at` (in the place, cm) is drawn there, within `least`
 * (or the fingers run together) and `most`.
 */
const HAND_LIGHT = { ambient: 0.45, at: [8, 9, 6], least: 0.3, most: 0.95 };
/** The lamps that shine on the hands from near by, by the name of the room's light each one is. */
const HAND_LAMPS = { lamp: LAMP, nightstand: NIGHT_LAMP };
const _tint = new THREE.Color();
const _other = new THREE.Color();
const _at = new THREE.Vector3();
const _eye = new THREE.Vector3();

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
  const { camera, world, pipeline, events, interactables, room } = game;
  const params = { ...SCENE_LOOK };
  /** The places of the bedroom, or the one bare stage that a view brought along (`game.stage`, ARCHITECTURE §10.8). */
  const DEFS = game.stage ? [game.stage.def] : PLACES;
  function definition(id) {
    const def = DEFS.find((d) => d.id === id);
    if (!def) throw new Error(`scenes: no scene "${id}"`);
    return def;
  }
  const look = createSceneLook(params);

  const facing = new THREE.Quaternion(); // the definition's own camera direction
  const turn = new THREE.Quaternion();
  const angles = { yaw: 0, pitch: 0 }; // degrees away from it; + is left and up
  let looking = 'front'; // the look it is turned to, by name; null for angles
  let turning = null; // { from, to, time, duration, resolve }
  let cut = null; // { id, fade, time, swapped, resolve }

  const aimed = (target) => target.setFromAxisAngle(UP, THREE.MathUtils.degToRad(angles.yaw)).multiply(facing).multiply(turn.setFromAxisAngle(RIGHT, THREE.MathUtils.degToRad(angles.pitch)));
  function applyAngles() {
    aimed(camera.quaternion);
    camera.updateMatrixWorld();
  }

  function endTurn() {
    turning?.resolve();
    turning = null;
  }

  /** Which layout the window asks for, and a view wide enough for it. */
  const isNarrow = (def) => !!def.narrow && camera.aspect < def.narrow.aspect;
  const lensOf = ({ camera: { fov, minHalfWidth = 0 } }) => Math.max(fov, 2 * THREE.MathUtils.radToDeg(Math.atan(minHalfWidth / camera.aspect)));
  function fit(def) {
    const wanted = lensOf(def);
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

  /** A point of the room's plan, from the place we are at. */
  const inWorld = (point) => room.group.localToWorld(new THREE.Vector3(...point)).toArray();

  /** The lamp that the hands come near to at a place, where it is. */
  const handLampOf = ({ handLamp = 'lamp' }) => ({ ...HAND_LAMPS[handLamp], name: handLamp, position: inWorld(HAND_LAMPS[handLamp].position), target: inWorld(HAND_LAMPS[handLamp].target) });

  /** How far the eye has got used to the light of the place (`eyes`): the world's brightness follows the hour, the hands do not, and clouds stay dark. */
  function adapt() {
    const { night = 1, day = 1 } = scenes.current.def.eyes ?? {};
    const used = lerp(night, day, room.daylight.clear);
    params.gain = SCENE_LOOK.gain * used;
    room.telly.see(1 / used);
  }

  /** The hands take the light of the room, which the three lights of the world do not give them. */
  function lightHands() {
    adapt();
    const { ambient, at, least, most } = HAND_LIGHT;
    _at.fromArray(at);
    const { strength, color, from } = (scenes.current.def.lightAt ?? room.lightAt)(_at, _eye.copy(camera.position).sub(_at).normalize());
    const shown = strength ** (1 / 2.2) * params.gain;
    _tint.copy(color).multiplyScalar(1 / Math.max(color.r, color.g, color.b, 1e-6));
    const light = { ambient, room: clamp(shown, least, most), tint: `#${_tint.getHexString()}`, direction: from.toArray() };
    // The small TV beside the rug.
    const glow = (scenes.current.def.telly ?? 0) * room.telly.level;
    if (glow) {
      light.room = lerp(light.room, 1, glow * 0.4);
      light.tint = `#${_tint.set(light.tint).lerp(_other.copy(room.telly.light.color), glow).getHexString()}`;
    }
    game.handLook.setLight({ ...light, lamp: { ...scenes.current.handLamp, strength: room.lights.get(scenes.current.handLamp.name) ? 1 : 0 } });
  }

  /** What does not go along in a hand (`travels`, ARCHITECTURE §8) is put down: Gotchii, who comes by himself. */
  function empty(options) {
    for (const side of ['left', 'right']) {
      const it = game.controls?.holding(side);
      if (it && !it.travels) game.controls.drop(side, options);
    }
  }

  /** The hands keep what goes along, and are off what they were about to do; whoever has things there puts the others away. */
  function leave(to) {
    empty({ force: true });
    game.controls?.forget?.();
    events.emit('scene:leave', { id: scenes.current.id, to });
    for (const side of ['left', 'right']) game.hands[side].cut?.(); // no flight from where they were
  }

  /** Go there now. */
  function enter(id) {
    const def = definition(id);
    if (scenes.current && scenes.current.id !== id) leave(id);
    for (const { id } of scenes.current?.fixtures ?? []) interactables.remove(id);
    const part = room.part(def.part);
    room.seat(def.at);
    world.background = new THREE.Color(def.background ?? '#000000');

    fit(def);
    camera.position.fromArray(def.camera.position);
    camera.lookAt(...def.camera.target);
    facing.copy(camera.quaternion);
    endTurn();
    looking = 'front';
    Object.assign(angles, { yaw: 0, pitch: 0 });
    applyAngles();

    scenes.current = { id, def, ...part, handLamp: handLampOf(def), fixtures: def.fixtures?.({ game, room, part, fixture }) ?? [], bounds: def.bounds, ...createSupport(def.bounds),
      // Read when used: the window can change.
      get spawns() {
        return isNarrow(def) ? def.narrow.spawns : def.spawns;
      },
      /** What sits in a slot of another thing at the start (thing → slot), while that is there. */
      get seats() {
        return (isNarrow(def) ? def.narrow.seats : def.seats) ?? {};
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
      for (const it of scenes.current.fixtures) it.reset?.();
      endTurn();
      looking = 'front';
      Object.assign(angles, { yaw: 0, pitch: 0 });
      applyAngles();
    },
    list: () => DEFS.map((def) => def.id),
    /** Where we are, or are on the way to. */
    get heading() {
      return cut && !cut.swapped ? cut.id : scenes.current.id;
    },
    /** To the next place of the list, or the one `step` further; it goes around. */
    next(step = 1, options) {
      const at = DEFS.findIndex((def) => def.id === scenes.heading) + step;
      return scenes.goTo(DEFS[((at % DEFS.length) + DEFS.length) % DEFS.length].id, options);
    },

    /** Go there: the game is asked, and the cut comes of its answer (src/views/three/places.js), with these options. Resolves when it is over, or when he may not go. */
    async goTo(id, options) {
      definition(id); // an unknown id rejects before anything moves
      return game.places ? game.places.go(id, options) : scenes.cutTo(id, options);
    },
    /**
     * The picture goes there: fade out, swap, fade in (each `fade` seconds). A newer cut replaces an unfinished one, whose promise resolves. What the
     * hands hold goes along; Gotchii is put down first, unless the cut stays at the same place.
     */
    async cutTo(id, { fade = game.page.fast ? 0 : 0.4 } = {}) {
      if (id !== scenes.current.id) empty(); // (without room he is let go in the dark)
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

    /** Fills { position, quaternion, fov } with the place's own view, looks included, wherever the camera is now (src/near). */
    view(target) {
      const { def } = scenes.current;
      target.position.fromArray(def.camera.position);
      aimed(target.quaternion);
      target.fov = lensOf(def);
      return target;
    },
    /** The name of the look we have, or are turning to; null for one that has no name. */
    get looking() {
      return looking;
    },
    /** A name of the scene's `looks`, or { yaw, pitch } in degrees (+ left, + up; 0 = the front). */
    async look(nameOrAngles, { duration = 0.6 } = {}) {
      const { looks } = scenes.current.def;
      const to = typeof nameOrAngles === 'string' ? looks[nameOrAngles] : nameOrAngles;
      if (!to) throw new Error(`scenes: no look "${nameOrAngles}" in "${scenes.current.id}"`);
      endTurn();
      looking = typeof nameOrAngles === 'string' ? nameOrAngles : null;
      await new Promise((resolve) => {
        turning = { from: { ...angles }, to: { yaw: 0, pitch: 0, ...to }, time: 0, duration: Math.max(duration, 1e-6), resolve };
        if (!(duration > 0)) updateTurn(1);
      });
    },

    update(dt) {
      look.sync();
      const { on, dial } = game.sound.radio;
      room.part('desk').radio.show({ on, at: dial }); // it can be seen from elsewhere
      fit(scenes.current.def);
      if (room.update(dt) && scenes.current.def.telly) lightHands();
      if (turning) updateTurn(dt);
      if (cut) updateCut(dt);
      for (const it of scenes.current.fixtures) it.update?.(dt);
    },
  };

  // Where the game has him (docs/VIEWS.md part 6.1): it is kept there.
  enter((DEFS.find(({ id }) => nameOf(id) === game.link.state.here) ?? DEFS[0]).id);
  events.on('light', lightHands);
  events.on('daylight', lightHands);
  return scenes;
}
