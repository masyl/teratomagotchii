import * as THREE from 'three';
import { drawWalk } from '../sound/footsteps.js';
import { clamp, lerp } from '../util/math.js';
import { mulberry32 } from '../util/rng.js';
import { TEXTS } from '../objects/note.js';
import { DOOR } from './plan.js';

/**
 * What goes on under the bedroom door (ARCHITECTURE §10.5): whoever walks around the house stops behind it, two feet darken the gap, a note
 * comes through, and the ball that went out (objects/doorGap.js) is sent back in. In game time; the sound of the steps, if there is any, runs beside it.
 */

/** Every number of it; s, cm. */
const HOUSE = {
  /** Standing at the door for so long before anything happens. */
  bends: 1.3,
  /** Part of the times that there is a note. */
  note: 0.6,
  /** Where they stand, from the middle of the door; how far apart their feet are. */
  stands: 13,
  apart: 13,
  /** The ball is let go so far before the door to roll under it. */
  before: 20,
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
  /** Whoever comes next has a reason of their own, and no note. */
  let errand = false;

  const at = new THREE.Vector3();
  const local = new THREE.Matrix4();
  const plane = new THREE.Plane();
  const ball = () => game.objects?.get('ball');
  const isHere = () => game.scenes.current?.def.doorstep === true;
  const world = (x, y, z, target = new THREE.Vector3()) => parts.group.localToWorld(target.set(x, y, z));

  /** The place of the gap in the world of a scene that faces the door: from where to where a ball gets through, and how far away it is. */
  function way() {
    const left = world(-DOOR.width / 2 + R + 0.5, 0, 0);
    const { x: from, z } = left;
    return { from, to: world(DOOR.width / 2 - R - 0.5, 0, 0).x, z };
  }

  /** An x of the gap to which nothing stands in the way from `to`, the nearest to `near`; null: there is none. */
  function lane(near, to) {
    const { from, to: end, z } = way();
    const { bounds } = game.scenes.current;
    const others = interactables.list().filter((it) => it.spot && it.footprint && it.id !== 'ball' && !it.heldBy?.length);
    const free = (x) => {
      const [dx, dz] = [0, to.z - z];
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
          const p = held().some((it) => it.id === 'ball') && meet(ray);
          return !!p && p.y < 2 * DOOR.gap;
        },
        surfacePoint,
        grab: null,
        /** Nothing is done to it: with the ball it is only a place. */
        touch: null,
        slots: { ball: {}, note: {} },
        /** Before the gap, where the way under it is free: from there the ball rolls. And where a note comes from. */
        seat(name, target) {
          const position = ball()?.object3D.position;
          const { from, to } = way();
          const x = name === 'note' || !position ? HOUSE.stands : parts.group.worldToLocal(at.set(lane(position.x, position) ?? clamp(position.x, from, to), 0, 0)).x;
          return target.copy(parts.group.matrixWorld).multiply(local.makeTranslation(x, name === 'note' ? 0.6 : R + 0.6, name === 'note' ? -8 : HOUSE.before));
        },
      },
    ];
  }

  // --- Whoever walks by ---

  function begin(walk) {
    visit = { walk, time: 0, done: errand };
  }
  events.on('footsteps', ({ walk }) => begin(walk));

  /**
   * Somebody comes to the door now, heard if the footsteps are on, unless somebody is on the way already; `note`: whether they may leave one.
   * → so many seconds until they bend down there, or null: whoever was here is only just leaving
   */
  function call({ note = true } = {}) {
    if (visit && !(visit.time < visit.walk.stands?.[0])) return null;
    if (!visit) {
      errand = !note;
      const walk = game.sound.footsteps.walk?.({ stops: true }) ?? drawWalk(rng, { door: true });
      if (visit?.walk !== walk) begin(walk);
      errand = false;
    }
    if (!note) visit.done = true;
    return visit.walk.stands[0] + HOUSE.bends - visit.time;
  }

  /** A note, now and then. */
  function give() {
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
    },
    /** Nobody is there. */
    reset() {
      visit = null;
      if (parts) showFeet();
    },
  };
}
