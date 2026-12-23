import * as THREE from 'three';
import { group, mesh, speckled } from './builders.js';
import { holdBy } from './defs.js';
import { createSpecks } from './specks.js';
import { clamp, damp } from '../util/math.js';
import { worldMaterial } from '../util/pixelTexture.js';
import { mulberry32 } from '../util/rng.js';

/**
 * The hand fan (docs/SCENES.md part 4; ARCHITECTURE §9.9): a small battery fan that blows wherever it is, in the hand or on its foot.
 * What the air does is asked of `windAt`: the spray of the mister, his hair, the paper.
 */

const REST = 5.9;
/** The middle of the head, in the body's frame; its wind goes along +X. */
const HEAD = [0.4, 3.5, 0];
/** The way it points in the right hand: away from the player, across and down, for what lies on the table. */
const YAW = Math.PI - 0.42;
const DOWN = 0.46;
/** What the player points at is this far before it, cm. */
const AHEAD = 14;
/** What is this near to that place, cm, and can feel it, it turns to, at most this far, rad. */
const FINDS = { near: 10, turn: 0.6 };
/** The wind: its width at the blades, and how much wider for each cm, cm; how far it gets, cm; its speed at the blades, cm/s. */
const WIND = { width: 3.6, widens: 0.26, reach: 40, speed: 150 };
/** Turns of the blades a second, and how fast they get there and stop, 1/s. */
const BLADES = { turns: 5.3, starts: 2.4, stops: 1.1 };
/** What is light: this much wind (0..1) for this long, s, and it goes about this far, cm. The ball goes with this speed, cm/s. */
const BLOWS = { from: 0.28, after: 0.45, far: [15, 11, 7.5], ball: 62, aside: [0, 0.7, -0.7], lifts: 2.2 };
/** Streaks in the air, a second. */
const GUSTS = 16;
const UP = new THREE.Vector3(0, 1, 0);
const X = new THREE.Vector3(1, 0, 0);

function buildFan() {
  const mint = worldMaterial({ map: speckled([10, 10], 151, '#d98c78', [['#c2745f', 10, 2], ['#eaa992', 6]]) });
  const cream = worldMaterial({ color: '#e9dfc4' });
  const dark = worldMaterial({ color: '#46424e' });
  const blade = worldMaterial({ color: '#8fc0c4' });
  const red = worldMaterial({ color: '#b8483f' });
  const green = worldMaterial({ color: '#4a4640' });
  const along = (r0, r1, length, material, x) => mesh(new THREE.CylinderGeometry(r1, r0, length, 9).rotateZ(-Math.PI / 2), material, [x, HEAD[1], 0]);

  const foot = mesh(new THREE.CylinderGeometry(2.3, 2.7, 0.9, 9), cream, [0, -REST + 0.45, 0]);
  const handle = mesh(new THREE.CylinderGeometry(1.15, 1.35, 5.4, 8), mint, [0, -2.4, 0]);
  const button = mesh(new THREE.BoxGeometry(0.6, 1, 1), red, [-1.15, -1, 0]);
  const lamp = mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), green, [-1.05, -2.2, 0]);
  // The motor behind, the blades, and a ring with a cross before them.
  const motor = along(0.9, 1.4, 1.5, mint, -0.9);
  const blades = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const one = group(mesh(new THREE.BoxGeometry(0.4, 2.5, 1.7), blade, [0, 1.6, 0]));
    one.children[0].rotation.y = 0.5;
    one.rotation.x = (i * Math.PI * 2) / 3;
    blades.add(one);
  }
  blades.position.set(HEAD[0], HEAD[1], 0);
  const ring = mesh(new THREE.TorusGeometry(3.25, 0.42, 5, 14).rotateY(Math.PI / 2), cream, HEAD);
  const cage = group(ring, along(0.75, 0.75, 0.6, dark, HEAD[0] + 0.75));
  for (const turn of [0.785, -0.785]) {
    const bar = mesh(new THREE.BoxGeometry(0.35, 6.4, 0.4), cream, [HEAD[0] + 0.65, HEAD[1], 0]);
    bar.rotation.x = turn;
    cage.add(bar);
  }
  const body = group(foot, handle, button, lamp, motor, blades, cage);
  body.userData.show = ({ turn = 0, on = false }) => {
    blades.rotation.x = turn;
    green.color.set(on ? '#b9f08a' : '#4a4640');
    green.emissive.set(on ? '#5f9a3c' : '#000000');
    button.position.x = on ? -1 : -1.15;
  };
  return body;
}

function behave(game, it) {
  const rng = mulberry32(53);
  const gusts = createSpecks(game, { name: 'gust', count: 16, size: 0.32, color: '#e9e2d2', emissive: '#5a5448' });
  let on = false;
  // For the checks and to show someone: ?handfan=1, until the player switches it, or a reset.
  let started = false;
  let asked = new URLSearchParams(location.search).get('handfan');
  /** How fast it goes, 0..1; where its blades are; how much of the next streak is due. */
  let pace = 0;
  let turnOf = 0;
  let due = 0;
  /** Where the wind comes from, and its way. */
  const from = new THREE.Vector3();
  const axis = new THREE.Vector3(1, 0, 0);
  const to = new THREE.Vector3();
  const v = new THREE.Vector3();
  const back = new THREE.Quaternion();
  const turn = new THREE.Quaternion();
  const aside = new THREE.Quaternion();
  const aim = new THREE.Quaternion();
  const euler = new THREE.Euler();
  /** thing → how long the wind has had it. */
  const pushed = new Map();

  const runs = () => (asked !== null ? asked === '1' : on);

  /** The wind around `point`, 0..1, for something of that `radius`. */
  function strengthAt(point, radius = 0) {
    if (pace < 0.05) return 0;
    to.copy(point).sub(from);
    const along = to.dot(axis);
    if (along < -radius || along > WIND.reach) return 0;
    const off = Math.sqrt(Math.max(0, to.lengthSq() - along * along));
    const wide = WIND.width + WIND.widens * Math.max(0, along);
    return pace * clamp((wide + radius - off) / wide) * clamp(1.25 * (1 - along / WIND.reach));
  }

  /** Him, or something light, where the player points → its middle, or null. */
  function found() {
    it.tipWorld(to);
    let best = FINDS.near;
    let found = null;
    for (const other of [game.interactables.get('gotchii'), ...game.objects.list.filter(({ def }) => def.light)]) {
      if (!other || other.heldBy.length) continue;
      const { x, z } = other.object3D.position;
      const far = Math.hypot(x - to.x, z - to.z);
      if (far < best) [best, found] = [far, other];
    }
    // Cut hair on the table, where that is nearer.
    const tuft = game.objects.tufts?.near(to, best);
    if (tuft) return v.copy(tuft);
    return found && (found.id === 'gotchii' ? game.gotchii.center(v) : v.copy(found.object3D.position));
  }

  /** A free place for it, about the way of the wind `v`, or null. */
  function downwind(other, { x, z, yaw }) {
    for (const turned of BLOWS.aside) {
      to.copy(v).applyAxisAngle(UP, turned);
      for (const far of BLOWS.far) {
        const place = game.placement.find(other, { x: x + to.x * far, z: z + to.z * far, yaw });
        if (place && (place.x - x) * v.x + (place.z - z) * v.z > 3) return place;
      }
    }
    return null;
  }

  /** What is light and in the wind goes along with it, to a free place farther on. */
  function carryOff(dt) {
    for (const other of game.objects.list) {
      if (!other.def.light || other === it) continue;
      const strength = other.spot && !other.heldBy.length && !other.falling && other.lying ? strengthAt(other.object3D.position, other.pickRadius / 2) : 0;
      const since = strength > BLOWS.from ? (pushed.get(other) ?? 0) + dt * strength * 2 : 0;
      pushed.set(other, since);
      if (since < BLOWS.after) continue;
      pushed.set(other, 0);
      const { x, z, yaw } = other.spot;
      // Away from the fan, more or less.
      v.copy(axis).setY(0);
      if (v.lengthSq() < 0.01) v.set(x - from.x, 0, z - from.z);
      v.normalize().applyAxisAngle(UP, (rng() - 0.5) * 0.7);
      if (other.def.light === 'rolls') {
        other.spot = null;
        other.onRelease({ thrown: true, velocity: v.multiplyScalar(BLOWS.ball * (0.6 + 0.6 * strength)).setY(25) });
        continue;
      }
      // With no room downwind it only lifts, and comes down where it was.
      const place = downwind(other, { x, z, yaw }) ?? { x, z, yaw };
      other.spot = null;
      other.onRelease({ spot: place });
      other.hops = true;
      if (place.x === x && place.z === z) other.object3D.position.y += BLOWS.lifts;
      game.events.emit('act', { id: other.id, what: 'flutter' });
    }
  }

  function run(dt) {
    started = true;
    pace = damp(pace, runs() ? 1 : 0, runs() ? BLADES.starts : BLADES.stops, dt);
    if (!runs() && pace < 0.02) pace = 0;
    turnOf = (turnOf + pace * BLADES.turns * Math.PI * 2 * dt) % (Math.PI * 2);
    it.object3D.updateMatrixWorld(true);
    it.body.localToWorld(from.fromArray(HEAD));
    axis.copy(X).transformDirection(it.body.matrixWorld);
    gusts.update(dt);
    if (!pace) return;
    if (dt > 0) game.events.emit('blow', { id: it.id, strength: pace });
    due += GUSTS * pace * dt;
    for (; due > 1; due--) {
      to.set(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(5.5);
      to.addScaledVector(axis, -to.dot(axis)).add(from).addScaledVector(axis, 2);
      v.copy(to).sub(from).multiplyScalar(2.2).addScaledVector(axis, WIND.speed * 0.6);
      gusts.emit(to, v, { life: 0.35 + 0.15 * rng(), drag: 0.8, falls: 0 });
    }
    const { gotchii } = game;
    if (game.interactables.get('gotchii') && gotchii) {
      gotchii.center(v);
      const amount = strengthAt(v, gotchii.radius);
      if (amount > 0.05) gotchii.blow({ way: axis, amount, dt, by: it.id });
    }
    carryOff(dt);
  }

  return {
    held(dt) {
      // Upright, blowing to the middle of the picture.
      const left = it.heldBy[0] === 'left';
      turn.setFromEuler(euler.set(0, left ? Math.PI - YAW : YAW, -DOWN, 'YXZ'));
      const target = found();
      if (target) {
        to.copy(X).applyQuaternion(turn);
        back.setFromUnitVectors(to, target.sub(from).normalize());
        const angle = 2 * Math.acos(clamp(Math.abs(back.w)));
        turn.premultiply(angle > FINDS.turn ? aside.identity().slerp(back, FINDS.turn / angle) : back);
      }
      aim.slerp(turn, it.heldFor < 0.1 ? 1 : 1 - Math.exp(-8 * dt));
      it.body.quaternion.copy(back.copy(it.object3D.quaternion).invert()).multiply(aim);
      run(dt);
    },
    idle: run,
    actionKey: 'action.light',
    action() {
      on = !runs();
      asked = null;
      game.events.emit('act', { id: it.id, what: on ? 'on' : 'off' });
    },
    cut() {
      gusts.clear();
      pushed.clear();
    },
    gone() {
      pace = 0;
      gusts.clear();
      pushed.clear();
    },
    lay(own) {
      if (started && !own) asked = null;
      on = !!own?.on;
      pace = runs() ? 1 : 0;
      gusts.clear();
      pushed.clear();
    },
    save: () => ({ on: runs() }),
    view: () => ({ turn: turnOf, on: runs() }),
    thing: {
      /** The speed of its air at `point`, cm/s. */
      windAt: (point, target) => target.copy(axis).multiplyScalar(WIND.speed * strengthAt(point)),
      /** Its wind there, 0..1, and how much of it gets to Gotchii: what is sprayed into it is carried to him. */
      carries: (point) => (game.interactables.get('gotchii') ? strengthAt(point, 1) * strengthAt(game.gotchii.center(v), game.gotchii.radius) : 0),
    },
  };
}

export const HANDFAN = {
  id: 'handfan',
  nameKey: 'object.handfan',
  category: 'care',
  home: 'window',
  desk: { x: 13, z: 11 },
  grab: {
    hands: 'one',
    pose: { one: 'grip' },
    hold: { one: holdBy({ point: [0, -2.6, 0], at: [-1.2, 4, -3.2], x: [1, 0, 0], up: [0, 0, 1] }) },
    depthBias: 0.6,
  },
  pickRadius: 4.6,
  rest: REST,
  // Round, so it can stand pointing anywhere.
  footprint: { half: [3.7, 3.7], round: true },
  level: true,
  build: buildFan,
  behave,
  tip: [HEAD[0] + AHEAD, HEAD[1], 0],
  tipRadius: 2,
  needs: null,
  takes: null,
  gives: null,
  use: { kind: 'blow', own: true },
  /** On the table near him it stands blowing at him. */
  fits: [{ slot: 'gotchii.side', beside: true, aims: true, where: ['near'], reach: 11 }],
};
