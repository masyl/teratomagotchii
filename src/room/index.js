import * as THREE from 'three';
import { WORLD_LAYER } from '../render/layers.js';
import { group } from '../scene/parts.js';
import { buildDesk } from './desk.js';
import { buildFurniture, ceilingBulb } from './furniture.js';
import { BULB, FURNITURE, LAMP, ROOM, SPOTS, WALLS } from './plan.js';
import { buildShell, inWall } from './shell.js';

/**
 * The one bedroom (ARCHITECTURE §10.1): its model, its wall spots and its lights. Every scene is a place in it. The state
 * of the lights and the spots are there from the start; the model is built when the scene package asks for it, once.
 */

/** The faint light from everywhere: a cool sky over a dim floor. */
const AMBIENT_LIGHT = 0.4;
/** The bulb: 3000 K, 30 W, about 350 lumens. In three's units at 1 cm; it falls with the square of the distance. */
const BULB_COLOR = '#ffb16e';
const BULB_LIGHT = 13000;
/** The lamp's light, in three's units at 1 cm. */
const LAMP_LIGHT = 20;
/** Gone this far from the lamp, cm: nothing casts shadows, so its light would reach the floor through the table. */
const LAMP_REACH = 62;

/** The switchable lights. The state of each is the setting of the same name. */
const LIGHTS = ['bulb', 'lamp'];

export function createRoom(game) {
  const { settings, events, world } = game;
  const root = group('room');
  const spots = Object.fromEntries(
    Object.entries(SPOTS).map(([name, { wall, at, size }]) => {
      const mount = inWall(wall, group(`spot-${name}`), at);
      root.add(mount);
      return [name, { name, wall, size, group: mount }];
    }),
  );
  let parts = null; // name → what the model gives a scene
  let shine = null; // name → (on) => shows it

  function build() {
    const desk = buildDesk();
    const bulb = ceilingBulb(BULB, ROOM.topY);
    root.add(buildShell(), buildFurniture(), desk.group, bulb.group);

    const ambient = new THREE.HemisphereLight('#aeb8ee', '#7d5c4c', AMBIENT_LIGHT);
    const over = new THREE.PointLight(BULB_COLOR, 0, 0, 2);
    over.position.fromArray(BULB);
    const pool = new THREE.SpotLight(LAMP.tint, 0, LAMP_REACH, THREE.MathUtils.degToRad(LAMP.angle), LAMP.penumbra, 0.5);
    pool.position.fromArray(LAMP.position);
    pool.target.position.fromArray(LAMP.target);
    root.add(ambient, over, pool, pool.target);

    parts = { desk };
    shine = {
      bulb(on) {
        bulb.shine(on);
        over.intensity = on ? BULB_LIGHT : 0;
      },
      lamp(on) {
        desk.lamp.shine(on);
        pool.intensity = on ? LAMP_LIGHT : 0;
      },
    };
    for (const name of LIGHTS) shine[name](lights.get(name));
    root.traverse((node) => node.layers.set(WORLD_LAYER));
    world.add(root);
  }

  const known = (name, of) => {
    if (!Object.hasOwn(of, name)) throw new Error(`room: no "${name}"`);
    return of[name];
  };

  const lights = {
    names: LIGHTS,
    get(name) {
      if (!LIGHTS.includes(name)) throw new Error(`room: no light "${name}"`);
      return settings.get(name) !== false;
    },
    /** Persists; emits 'light', and 'lamp' too for the desk lamp. */
    set(name, on) {
      if (lights.get(name) === !!on) return;
      settings.set(name, !!on);
      shine?.[name](!!on);
      events.emit('light', { name, on: !!on });
      if (name === 'lamp') events.emit('lamp', { on: !!on });
    },
    state: () => Object.fromEntries(LIGHTS.map((name) => [name, lights.get(name)])),
  };

  return {
    plan: { ...ROOM, furniture: FURNITURE, walls: WALLS },
    group: root,
    lights,
    /** → { name, wall, size: [w, h], group }: whatever is added to `group` hangs there. */
    spot: (name) => known(name, spots),
    /** What the model gives the scene at a place: { group, … }. Builds the room the first time. */
    part(name) {
      if (!parts) build();
      return known(name, parts);
    },
    /** Moves the room so that this place of it (in the plan's frame) is the world's origin: a scene's surface is y = 0 there. */
    seat({ position = [0, 0, 0], yaw = 0 } = {}) {
      const place = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(yaw)).setPosition(...position);
      place.invert().decompose(root.position, root.quaternion, root.scale);
      root.updateMatrixWorld(true);
    },
    /** The lights as at the start. */
    reset() {
      for (const name of LIGHTS) lights.set(name, settings.defaultOf(name));
    },
  };
}
