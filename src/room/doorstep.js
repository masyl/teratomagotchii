import * as THREE from 'three';
import { drawWalk } from '../sound/footsteps.js';
import { clamp, lerp } from '../util/math.js';
import { mulberry32 } from '../util/rng.js';
import { TEXTS } from '../objects/note.js';
import { DOOR } from './plan.js';

/**
 * What goes on under the bedroom door (ARCHITECTURE §10.5): whoever walks around the house stops behind it, two feet darken the gap, a ball
 * that rolled out rolls back in, a note comes through. In game time; the sound of the steps, if there is any, runs beside it.
 */

/** Every number of it; s, cm. */
const HOUSE = {
  /** The ball is gone: somebody comes after so long, sooner when the player was away meanwhile. */
  comes: [20, 45],
  soon: [4, 12],
  /** Standing at the door for so long before anything happens. */
  bends: 1.3,
  /** Part of the times that there is a note, when there is no ball to give back. */
  note: 0.6,
  /** Where they stand, from the middle of the door; how far apart their feet are. */
  stands: 13,
  apart: 13,
  /** The ball is let go so far before the door to roll under it, comes back from so far behind, and is so far away while it is gone. */
  before: 20,
  behind: 31,
  gone: 70,
  /** A note comes in so far. */
  note_in: 27,
};
const R = 3; // of the ball

export function createDoorstep(game) {
  const { events, interactables } = game;
  const rng = mulberry32(912);
  const between = ([lo, hi]) => lerp(lo, hi, rng());
  let parts = null; // of the model (door.js): { group, leaf, feet }
  let visit = null; // { walk, time, done }
  /** Until somebody comes about the ball; null: not decided yet. */
  let owed = null;
  let entered = true;

  const at = new THREE.Vector3();
  const local = new THREE.Matrix4();
  const plane = new THREE.Plane();
  const ball = () => game.objects?.get('ball');
  const isOut = () => ball()?.slot === 'gap.ball';
  const isHere = () => game.scenes.current?.def.doorstep === true;
  const world = (x, y, z, target = new THREE.Vector3()) => parts.group.localToWorld(target.set(x, y, z));

  /** The place of the gap in the world of a scene that faces the door: from where to where a ball gets through, and how far away it is. */
  function way() {
    const left = world(-DOOR.width / 2 + R + 0.5, 0, 0);
    const { x: from, z } = left;
    return { from, to: world(DOOR.width / 2 - R - 0.5, 0, 0).x, z };
  }

  /** An x of the gap from which nothing stands in the way to `to` (or straight in, to its z), the nearest to `near`; null: there is none. */
  function lane(near, to) {
    const { from, to: end, z } = way();
    const { bounds } = game.scenes.current;
    const others = interactables.list().filter((it) => it.spot && it.footprint && it.id !== 'ball' && !it.heldBy?.length);
    const free = (x) => {
      const [dx, dz] = [(to.x ?? x) - x, to.z - z];
      return others.every(({ spot, footprint: { half }, pickRadius, kind }) => {
        const t = clamp(((spot.x - x) * dx + (spot.z - z) * dz) / (dx * dx + dz * dz));
        return Math.hypot(x + dx * t - spot.x, z + dz * t - spot.z) > (kind === 'gotchii' ? pickRadius : Math.hypot(...half)) + R + 0.5;
      });
    };
    const middle = clamp(near, Math.max(from, bounds.minX + R), end);
    let best = middle;
    let least = Infinity;
    for (let x = Math.max(from, bounds.minX + R); x <= end; x += 1.5) {
      const far = Math.abs(x - middle) + (free(x) ? 0 : 1000);
      if (far < least) [best, least] = [x, far];
    }
    return least < 1000 ? best : null;
  }

  /** Where the ray meets the door, in its frame, or null. */
  function meet(ray) {
    plane.setFromNormalAndCoplanarPoint(at.set(0, 0, 1).transformDirection(parts.group.matrixWorld).clone(), world(0, 0, 2));
    if (!ray.intersectPlane(plane, at)) return null;
    parts.group.worldToLocal(at);
    return Math.abs(at.x) < DOOR.width / 2 && at.y > -1 && at.y < DOOR.height ? at : null;
  }
  const held = () => ['left', 'right'].map((side) => game.controls?.holding(side)).filter(Boolean);

  /** Both are found on the plane of the door only: their pick spheres are so large that they are flat there. */
  const flat = { pickRadius: 402, pickCenter: (target) => world(0, 20, -398, target) };
  function surfacePoint(ray, target) {
    const p = meet(ray);
    return p ? parts.group.localToWorld(target.copy(p)) : null;
  }

  function fixtures() {
    return [
      {
        ...flat,
        id: 'door',
        kind: 'fixture',
        nameKey: 'object.door',
        object3D: parts.leaf,
        /** Only for an empty hand. */
        meets: (ray) => !held().length && !!meet(ray),
        surfacePoint,
        grab: null,
        touch: { poke: true, stroke: false, press: false },
        onPoke: () => events.emit('act', { id: 'door', what: 'knock' }),
      },
      {
        ...flat,
        id: 'gap',
        kind: 'fixture',
        nameKey: 'object.door',
        object3D: parts.leaf,
        /** Only with the ball in a hand, and only down there. */
        meets(ray) {
          const p = held().some((it) => it.id === 'ball') && !isOut() && meet(ray);
          return !!p && p.y < 2 * DOOR.gap;
        },
        surfacePoint,
        grab: null,
        touch: null,
        slots: { ball: {}, note: {} },
        way,
        lane,
        /** Before the gap, from where it rolls; once it is out there, far down the hallway, where nobody sees it. */
        seat(name, target) {
          const out = name === 'ball' && isOut();
          const position = ball()?.object3D.position;
          const x = name === 'ball' && !out && position ? parts.group.worldToLocal(at.set(lane(position.x, position) ?? clamp(position.x, way().from, way().to), 0, way().z)).x : HOUSE.stands;
          return target.copy(parts.group.matrixWorld).multiply(local.makeTranslation(x, 0.6, out ? -HOUSE.gone : name === 'ball' ? HOUSE.before : -8));
        },
      },
    ];
  }

  // --- Whoever walks by ---

  function begin(walk) {
    visit = { walk, time: 0, done: false };
  }
  events.on('footsteps', ({ walk }) => begin(walk));
  events.on('scene', () => (entered = true));

  /** Somebody comes to the door now, heard if the footsteps are on. */
  function call() {
    if (!game.sound.footsteps.walk?.({ door: true })) begin(drawWalk(rng, { door: true }));
  }

  /** What they bend down for. */
  function give() {
    const { bounds } = game.scenes.current;
    if (isOut()) {
      const { z } = way();
      const near = world(HOUSE.stands, 0, 0).x;
      // As far in as there is a free way.
      let x = null;
      for (let to = bounds.maxZ - 6; x === null && to > bounds.minZ; to -= 6) x = lane(near, { z: to });
      ball().own.comeBack({ x: x ?? clamp(near, bounds.minX + R, way().to), z: z - HOUSE.behind });
      return;
    }
    if (rng() >= HOUSE.note || !game.objects.stock('note').length) return;
    // Not one that is here already.
    const here = game.objects.list.filter(({ def }) => def.made === 'note').map(({ own }) => own.says);
    const texts = Array.from({ length: TEXTS }, (_, i) => i + 1).filter((n) => !here.includes(n));
    const it = game.objects.produce('note', { slot: 'gap.note', own: { says: texts[Math.floor(rng() * texts.length)] } });
    const { x, z } = world(HOUSE.stands + between([-8, 8]), 0, HOUSE.note_in);
    const spot = game.placement.find(it, { x, z, yaw: 0 });
    if (spot) it.own.slide(spot);
    else game.objects.discard(it.id);
  }

  /** Both feet where the steps of the walk put them; the one in the air is on its way to its next place. */
  function showFeet() {
    const { feet } = parts;
    const { steps } = visit?.walk ?? { steps: [] };
    const now = visit?.time ?? 0;
    const [from, until] = visit?.walk.stands ?? [Infinity, Infinity];
    // Side by side while they stand there.
    const away = 1 - clamp((now - from + 0.5) / 0.7) + clamp((now - until) / 0.5);
    const last = steps.findLastIndex(({ t }) => t <= now);
    feet.forEach((foot, side) => {
      foot.visible = false;
      if (last < 1 || last >= steps.length - 1) return;
      const mine = last % 2 === side ? last : last - 1; // where it stands
      let along = steps[mine].aside;
      if (mine !== last && steps[mine + 2]) along = lerp(along, steps[mine + 2].aside, clamp((now - steps[last].t) / (steps[last + 1].t - steps[last].t)));
      const x = HOUSE.stands + along * away * 100 + (side ? 1 : -1) * HOUSE.apart * 0.5;
      foot.position.x = x;
      foot.visible = Math.abs(x) < DOOR.width / 2 + 5;
    });
  }

  return {
    fixtures,
    /** Somebody is on the way, or there: { time, stands: [from, until] }; else null. */
    get visit() {
      return visit && { time: visit.time, stands: visit.walk.stands, seconds: visit.walk.seconds };
    },
    /** For the checks: seconds until somebody comes about the ball; null while nobody has a reason. */
    get owed() {
      return owed;
    },
    call,
    attach(model) {
      parts = model;
    },
    update(dt) {
      if (!parts || dt <= 0) return;
      if (visit) {
        visit.time += dt;
        const { stands, seconds } = visit.walk;
        if (!visit.done && stands && visit.time > stands[0] + HOUSE.bends) {
          visit.done = true;
          if (isHere()) give();
        }
        if (visit.time > seconds) visit = null;
        showFeet();
      }
      if (!isHere() || !isOut()) owed = null;
      else if (!visit) {
        owed ??= between(entered ? HOUSE.soon : HOUSE.comes);
        owed -= dt;
        if (owed <= 0) {
          owed = null;
          call();
        }
      }
      entered = false;
    },
    /** Nobody is there. */
    reset() {
      visit = null;
      owed = null;
      if (parts) showFeet();
    },
  };
}
