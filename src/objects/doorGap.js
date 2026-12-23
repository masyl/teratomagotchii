import * as THREE from 'three';
import { DOOR, ROOM } from '../room/plan.js';
import { clamp, lerp } from '../util/math.js';
import { mulberry32 } from '../util/rng.js';

/**
 * The ball and the gap under the bedroom door (docs/SCENES.md 5.2; ARCHITECTURE §9.6): rolled at it hard enough, the ball leaves the rug,
 * goes under the door and is gone. Some time later somebody comes to the door, and it rolls back in. How it moves is up to ball.js.
 */

/** Out of sight behind the wall of the hallway, cm from the door; and where it is gone, and comes from. */
const FAR = 46;
const PAST = 9;
/** It comes back after so long, s; when one is back at this place, sooner; when nobody can be heard walking, after `quiet`. */
const LATER = [40, 75];
const SOON = [6, 12];
const QUIET = 1.5;
/** How fast it is sent back, cm/s. */
const SENT = [66, 80];
/** He looks at the gap for so long after it is gone, s. */
const STARES = 2.6;

export const HALL_SLOT = 'hall.ball';
/** For the ball's `fits`. No hand puts it there: only its own way leads there. */
export const IN_HALL = { slot: HALL_SLOT, where: [], at: [0, 0, 0], pick: { at: [0, 0, 0], radius: 0 } };

/** For the `fixtures` of the scene: where the ball is while it is out there. Nothing points at it. `gap`: the door in the frame of the place, cm. */
export function doorGap({ room }) {
  const middle = room.group.localToWorld(new THREE.Vector3(ROOM.maxX, ROOM.floorY, DOOR.x));
  return [{
    id: 'hall',
    kind: 'fixture',
    nameKey: 'object.ball',
    object3D: new THREE.Object3D(),
    pickRadius: 0,
    pickCenter: (target) => target.copy(middle),
    meets: () => false,
    grab: null,
    touch: { poke: false, stroke: false, press: false },
    slots: { ball: {} },
    seat: (_, target) => target.makeTranslation(middle.x, middle.y + 3, middle.z - FAR),
    gap: { z: middle.z, floor: middle.y, top: middle.y + DOOR.gap, x: [middle.x - DOOR.width / 2, middle.x + DOOR.width / 2] },
  }];
}

/** The way out and back, for ball.js. `radius` and `roll` (how fast it loses speed, cm/s²) are the ball's; `back(from, velocity)` starts it. */
export function createWayOut(game, it, { radius, roll, back }) {
  const rng = mulberry32(24);
  const from = new THREE.Vector3();
  const velocity = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const between = ([a, b]) => lerp(a, b, rng());
  const gap = () => game.interactables.get('hall')?.gap ?? null;
  /** It is between the rug and the door, or under it. */
  let out = false;
  let wait = 0;
  /** Somebody is on the way to the door. */
  let called = false;
  let stares = 0;
  let under = false;
  /** It has just come back: Gotchii does not knock it out again before a hand has had it. */
  let returned = false;

  const way = {
    get out() {
      return out;
    },
    /** The boards out there are a little lower than the rug. */
    floor: () => gap()?.floor ?? 0,
    stop() {
      out = called = under = returned = false;
      stares = 0;
    },
    /** At the edge of the rug: does it go on, fast and straight enough to get under the door? */
    leaves(position, speed) {
      const g = gap();
      if (!g || returned || speed.z >= 0) return false;
      const flat = Math.hypot(speed.x, speed.z);
      const far = (position.z - g.z + PAST) * (flat / -speed.z);
      const x = position.x + (speed.x / -speed.z) * (position.z - g.z);
      out = flat ** 2 > 2 * roll * far * 1.15 && x > g.x[0] + radius + 1 && x < g.x[1] - radius - 1;
      if (out) under = false;
      return out;
    },
    /** One step of its way: → 'gone' under the door, or 'knock' when it was too high and comes back from the leaf. */
    step(position, speed, edge) {
      const g = gap();
      if (!g) return null;
      if (speed.z > 0) {
        speed.z = Math.max(speed.z, 24); // it always gets back to the rug
        if (position.z > edge) out = false;
        return null;
      }
      if (!under && position.z - radius < g.z + 2.2) {
        if (position.y + radius > g.top) {
          position.z = g.z + 2.2 + radius;
          speed.z = Math.max(58, -speed.z * 0.5);
          return 'knock';
        }
        under = true;
        game.events.emit('act', { id: it.id, what: 'under' });
      }
      if (position.z > g.z - PAST) return null;
      out = false;
      Object.assign(it, { slot: HALL_SLOT, spot: null, lying: true, falling: false, moved: true });
      wait = between(LATER);
      stares = STARES;
      called = false;
      return 'gone';
    },
    /** Laid down there: `left`, what was still to wait. */
    lay(left) {
      way.stop();
      wait = Math.min(Number.isFinite(left) ? left : Infinity, between(SOON));
    },
    /** While it is out there, each frame. */
    idle(dt) {
      if (it.slot !== HALL_SLOT) return;
      const g = gap();
      if (!g) return;
      if ((stares -= dt) > 0) way.glance(from);
      wait -= dt;
      if (wait > 0) return;
      if (!called) {
        called = true;
        // Up to the door, where somebody stands for a moment.
        const walk = game.sound.footsteps.walk?.({ stops: true });
        const near = walk && Math.max(...walk.steps.map(({ gain }) => gain));
        wait = walk ? walk.steps.findLast(({ gain }) => gain === near).t + 0.5 : QUIET;
        return;
      }
      called = false;
      const him = game.interactables.get('gotchii')?.pickCenter(velocity);
      const x = clamp((him?.x ?? 0) + between([-9, 3]), g.x[0] + 24, g.x[1] - radius - 3);
      from.set(x, g.floor + radius, g.z - PAST + 1);
      const spot = game.placement.find(it, { x, z: 0 });
      if (!spot) {
        wait = 10; // no room for it: whoever it is waits
        return;
      }
      // At him, or nearly.
      velocity.set((him?.x ?? 0) + between([-7, 7]) - x, 0, (him?.z ?? 0) - from.z).setLength(between(SENT));
      Object.assign(it, { slot: null, spot, lying: false, falling: false });
      out = returned = true;
      game.events.emit('act', { id: it.id, what: 'back' });
      back(from, velocity);
    },
    /** The door is behind him: he looks as far to that side as he can, up over his shoulder. */
    glance(point) {
      const him = game.interactables.get('gotchii')?.pickCenter(velocity);
      if (!him) return;
      from.copy(point);
      game.gotchii.watch(aim.set(him.x + (point.x - him.x) * 1.4, him.y + 7, Math.max(point.z, him.z + 9)));
    },
    save: () => (it.slot === HALL_SLOT ? { away: +Math.max(0, wait).toFixed(1) } : {}),
  };
  return way;
}
