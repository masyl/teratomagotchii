import * as THREE from 'three';
import { group, mesh, speckled } from './builders.js';
import { holdBy } from './defs.js';
import { createBeads, createSpecks } from './specks.js';
import { damp } from '../util/math.js';
import { worldMaterial } from '../util/pixelTexture.js';
import { mulberry32 } from '../util/rng.js';

/**
 * The plant mister (docs/SCENES.md part 4; ARCHITECTURE §9.9): each pull of the trigger is one puff of fine spray, the way its nozzle
 * points. On Gotchii it is `gotchii.mist`, on the geranium `plant.mist`; on the table and on things it leaves drops that dry.
 */

const REST = 4.4;
/** Where the spray comes out, in the body's frame, and how far before it the hand brings what the player points at, cm. */
const NOZZLE = [-3.3, 3.5, 0];
const AHEAD = 9;
/** The way it points in the right hand: across, away from the player and a little down. */
const YAW = -0.62;
const DOWN = 0.12;
/** The puff: how wide, rad, how far it gets, cm, and how fast it leaves, cm/s; how steeply some of its drops come down. */
const PUFF = { wide: 0.36, reach: 24, speed: 150, specks: 15, drops: 9, sinks: 0.75 };
/** Between two pulls, s: with the button, and by itself while it is pressed on him. */
const PULL = { again: 0.22, keep: 0.5, time: 0.2 };
/** Of a full sponge, for each puff that hits one. */
const SOAKS = 0.12;

const WATER = { color: '#c4ebf2', emissive: '#4d8b98' };

function buildMister() {
  const plastic = worldMaterial({ map: speckled([12, 10], 141, '#7fae86', [['#669470', 14, 2], ['#a3c9a2', 8]]) });
  const water = worldMaterial({ map: speckled([12, 6], 142, '#5b9aa6', [['#7ab9c0', 8, 2], ['#487f8c', 8]]) });
  const white = worldMaterial({ color: '#e6e0cf' });
  const red = worldMaterial({ color: '#c05a45' });
  const dark = worldMaterial({ color: '#40555a' });
  const label = worldMaterial({ color: '#efe5c3' });
  const leaf = worldMaterial({ color: '#4c7a4a' });
  const round = (top, low, height, material, y) => mesh(new THREE.CylinderGeometry(top, low, height, 9), material, [0, y, 0]);

  // The water shows through the plastic up to where it stands.
  const bottle = group(round(2.65, 2.45, 2.6, water, -REST + 1.3), round(2.6, 2.65, 2.2, plastic, -REST + 3.7), round(1.15, 2.6, 1.7, plastic, 1.25));
  // A strip of tape with a leaf drawn on it, on both sides.
  for (const side of [-1, 1]) bottle.add(mesh(new THREE.BoxGeometry(2, 1.9, 0.5), label, [0.1, -1.5, side * 2.42]), mesh(new THREE.BoxGeometry(0.8, 1.1, 0.5), leaf, [0.1, -1.5, side * 2.56]));

  const head = group(
    round(1.15, 1.25, 1, white, 2.4),
    mesh(new THREE.BoxGeometry(4.4, 1.5, 1.7), white, [-0.4, 3.5, 0]),
    mesh(new THREE.BoxGeometry(0.9, 1.1, 1.3), red, [NOZZLE[0] + 0.45, NOZZLE[1], 0]),
    mesh(new THREE.BoxGeometry(0.5, 0.5, 0.6), dark, [NOZZLE[0], NOZZLE[1], 0]),
  );
  // It turns about its upper end.
  const trigger = group(mesh(new THREE.BoxGeometry(0.75, 2.3, 1.1), red, [-0.2, -1.1, 0]));
  trigger.position.set(-1.5, 2.9, 0);

  const body = group(bottle, head, trigger);
  body.userData.show = ({ pull = 0 }) => trigger.rotation.set(0, 0, -0.35 + 0.6 * pull);
  return body;
}

function behave(game, it) {
  const rng = mulberry32(97);
  const spray = createSpecks(game, { name: 'spray', count: 34, size: 0.5, ...WATER });
  const beads = createBeads(game, { name: 'bead', count: 26, size: 0.62, lasts: 9, ...WATER });
  const nozzle = new THREE.Vector3();
  const way = new THREE.Vector3();
  const v = new THREE.Vector3();
  const middle = new THREE.Vector3();
  const back = new THREE.Quaternion();
  const turn = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const caster = new THREE.Raycaster();
  /** Seconds since the last pull; how far the trigger is in, 0..1. */
  let since = 1;
  let pull = 0;
  /** It was pressed on him a moment ago and has not come near him yet, s. */
  let due = 0;
  let pressed = false;

  const wind = () => game.interactables.get('handfan')?.windAt ?? null;

  /** A way out of the nozzle, somewhere in the puff. */
  function scatter(target, wide = PUFF.wide) {
    return target.copy(way).add(v.set(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(2 * wide)).normalize();
  }

  /** The first thing on a ray from the nozzle, or the table: { point, on } or null. */
  function meet(direction) {
    caster.set(nozzle, direction);
    caster.far = PUFF.reach;
    const plant = game.interactables.get('plant');
    const things = [...game.objects.list.filter((other) => other !== it), ...(plant ? [plant] : [])];
    const [hit] = caster.intersectObjects(things.map((other) => other.object3D), true).filter(({ object }) => {
      for (let node = object; node; node = node.parent) if (!node.visible) return false;
      return true;
    });
    const down = direction.y < -0.02 ? -nozzle.y / direction.y : Infinity;
    if (hit && hit.distance < down) {
      const on = things.find((other) => {
        let node = hit.object;
        while (node && node !== other.object3D) node = node.parent;
        return !!node;
      });
      return { point: hit.point, on };
    }
    if (down > PUFF.reach) return null;
    const point = nozzle.clone().addScaledVector(direction, down);
    return game.scenes.current.supportAt(point.x, point.z) === null ? null : { point: point.setY(0.15), on: null };
  }

  /** How much of the puff something round takes, 0..1, by the angle and the way to it: { straight, covers (how large it is from here, rad), to }. */
  function reaches(center, radius) {
    const to = center.sub(nozzle);
    const far = to.length();
    const covers = Math.asin(Math.min(1, radius / Math.max(far, 0.1)));
    const off = way.angleTo(to);
    const straight = Math.max(0, Math.min(1, (covers + PUFF.wide - off) / (1.2 * PUFF.wide))) * Math.max(0, Math.min(1, (PUFF.reach + radius - far) / 8));
    return { straight, covers, to };
  }

  function squeeze() {
    since = 0;
    due = 0;
    it.object3D.updateMatrixWorld(true);
    it.body.localToWorld(nozzle.fromArray(NOZZLE));
    way.set(-1, 0, 0).transformDirection(it.body.matrixWorld);
    game.events.emit('act', { id: it.id, what: 'spray', by: 'player' });
    game.interactables.get('pane')?.spray(nozzle, way);
    const plant = game.interactables.get('plant');
    if (plant) {
      const { center, radius } = plant.leaves(middle);
      plant.mist(reaches(center, radius).straight);
    }
    const { gotchii } = game;
    // How much of the puff he takes, and none of it goes on behind him.
    const { straight, covers, to } = reaches(gotchii.center(middle), gotchii.radius);
    // In the wind of the fan it is carried to him.
    const fan = game.interactables.get('handfan');
    const share = Math.max(straight, fan?.carries(v.copy(nozzle).addScaledVector(way, 7)) ?? 0);
    if (share > 0) gotchii.mist({ from: nozzle, amount: share, by: it.id });
    const wet = new Set();
    for (let i = 0; i < PUFF.drops; i++) {
      const direction = scatter(new THREE.Vector3(), PUFF.wide * 0.9);
      if (direction.angleTo(to) < covers) continue;
      direction.y -= PUFF.sinks * rng();
      direction.normalize();
      const hit = meet(direction);
      if (!hit) continue;
      beads.put(hit.point, hit.on);
      if (hit.on) wet.add(hit.on);
    }
    // A sponge drinks it.
    for (const thing of wet) if (thing.def?.takes?.flag === 'wet') {
      thing.flags.wet = true;
      thing.charge = Math.min(1, thing.charge + SOAKS);
    }
    for (let i = 0; i < PUFF.specks; i++) {
      const direction = scatter(middle);
      spray.emit(nozzle, direction.multiplyScalar(PUFF.speed * (0.45 + 0.55 * rng())), { life: 0.32 + 0.38 * rng(), drag: 5, falls: 0.09 });
    }
  }

  const air = (dt) => {
    since += dt;
    pull = damp(pull, since < PULL.time ? 1 : 0, 26, dt);
    spray.update(dt, wind());
    beads.update(dt, wind());
  };

  return {
    held(dt) {
      // Upright, its nozzle to the middle of the picture.
      const left = it.heldBy[0] === 'left';
      turn.setFromEuler(euler.set(0, left ? Math.PI - YAW : YAW, DOWN, 'YXZ'));
      it.body.quaternion.copy(back.copy(it.object3D.quaternion).invert()).multiply(turn);
      const him = game.interactables.get('gotchii');
      const works = game.controls.working?.(it.heldBy[0]) ?? null;
      // On the glass and on the geranium it goes on by itself too, once it is there.
      if (['pane', 'plant'].includes(works?.id) && since > PULL.keep && it.heldFor > PULL.keep) squeeze();
      const on = !!him && works === him;
      if (on && !pressed) due = 0.5;
      pressed = on;
      due = Math.max(0, due - dt);
      if (on || due) {
        const near = it.tipWorld(middle).distanceTo(him.pickCenter(v)) < him.pickRadius + 4;
        if (near && since > (due ? PULL.again : PULL.keep)) squeeze();
      }
      air(dt);
    },
    idle: air,
    actionKey: 'action.spray',
    action() {
      if (since > PULL.again) squeeze();
    },
    lay() {
      since = 1;
      pull = due = 0;
      spray.clear();
      beads.clear();
    },
    /** The drops stay behind, and are dry when it is back. */
    cut() {
      spray.clear();
      beads.clear();
    },
    gone() {
      spray.clear();
      beads.clear();
    },
    view: () => ({ pull }),
    thing: {
      /** For the checks: what is in the air, and on things. */
      drops: () => ({ air: spray.count, left: beads.count }),
    },
  };
}

export const MISTER = {
  id: 'mister',
  nameKey: 'object.mister',
  category: 'care',
  home: 'window',
  desk: { x: 12, z: 6 },
  grab: {
    hands: 'one',
    pose: { one: 'grip' },
    hold: { one: holdBy({ at: [-4.4, 4, -3.4], x: [1, 0, 0], up: [0, 0, 1] }) },
    depthBias: 0.6,
  },
  pickRadius: 4.4,
  rest: REST,
  footprint: { half: [3.7, 3.7], round: true },
  level: true,
  build: buildMister,
  behave,
  // Where the puff is at its best: what the player points at is there, and the bottle stays off him.
  tip: [NOZZLE[0] - AHEAD, NOZZLE[1] - AHEAD * DOWN, 0],
  tipRadius: 2,
  needs: null,
  takes: null,
  gives: null,
  use: { kind: 'mist', own: true },
};
