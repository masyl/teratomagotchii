import { clamp, unit } from './globe.js';
import { DENTS } from './pose.js';

/**
 * What he is made of, as motion (docs/BODY.md part 3.6): between a toy filled with gel and one filled with starch. Squeezed here, he swells there, at once; let go,
 * most of it comes back soon, the rest stays as a dent and fills slowly; and at the end he wobbles a little, once or twice, later than one expects.
 * Pure: no clock, `step(seconds)` says how much time went by. The same numbers at every frame rate.
 */
export const MATERIAL = {
  /** He gives way under a finger: he follows it, a little late. Hz and damping (1: no overshoot). */
  give: { hz: 5, damping: 1 },
  /** Let go: back to where the filling holds him. */
  back: { hz: 2.1, damping: 0.55 },
  /** The filling. most: the share of a dent that a long press leaves; into: s until it has given in (to 63 %); out: s in which what is left shrinks to 37 %. */
  hold: { most: 0.55, into: 0.8, out: 4.5 },
  /** All of him: up and down, side to side. */
  tall: { hz: 1.9, damping: 0.24 },
  wide: { hz: 2.3, damping: 0.3 },
  lean: { hz: 1.5, damping: 0.22 },
  /** What a cm of dent that springs back gives to all of him, and when after it was let go, s: the late wobble. */
  late: { tall: 0.16, lean: 0.1, after: 0.22 },
  /** A finger's dent, cm: as wide as this, and never deeper; a palm's. */
  finger: { wide: 2.6, deep: 1.4 },
  palm: { wide: 4.6, deep: 2.2 },
  /** The farthest that he shoots a stub of himself out, cm: a dent under 0. */
  stub: 3,
  /** One breath, s: awake, asleep; and how much of a full one he takes. */
  breath: { awake: 4.2, asleep: 6.5, depth: { awake: 0.6, asleep: 1 } },
};
const STEP = 1 / 240;

/** That material as one Gotchii has it. feel: `feel` of his recipe: { soft, slow, wobble }, each 1 as it is above, more of it or less; what is not there is 1. */
export function materialOf({ soft = 1, slow = 1, wobble = 1 } = {}) {
  if (soft === 1 && slow === 1 && wobble === 1) return MATERIAL;
  const { give, back, hold, tall, wide, lean, late } = MATERIAL;
  const slower = ({ hz, damping }, k = 1) => ({ hz: hz / slow, damping: Math.max(0.04, damping / k) });
  return {
    ...MATERIAL, soft,
    give: slower(give), back: slower(back, Math.sqrt(wobble)), tall: slower(tall, wobble), wide: slower(wide, wobble), lean: slower(lean, wobble),
    hold: { most: Math.min(0.85, hold.most * Math.sqrt(soft)), into: hold.into * slow, out: hold.out * slow },
    late: { tall: late.tall * wobble, lean: late.lean * wobble, after: late.after * slow },
  };
}

/** A spring, one step: { x, v } to `goal`. */
function spring(s, goal, { hz, damping }) {
  const w = 2 * Math.PI * hz;
  s.v += (w * w * (goal - s.x) - 2 * damping * w * s.v) * STEP;
  s.x += s.v * STEP;
}

/**
 * → { pose, press({ at, normal, deep, wide }) → id | null, move(id, { … }), release(id), shove([x, z]), squeeze({ tall, wide }), asleep, step(seconds), settled }
 * pose: for poseNumbers(), the same object all the time. press: `at` and `normal` on the shape at rest, straight from `hit()` or `at()`;
 * null when four are held already; `deep` under 0: a stub of him comes out there. springs: { tall, wide, leanX, leanZ }, each { x, v }, for who gives him a jerk; leans: where he
 * leans to by himself, of his height. feel: as in materialOf(); it can be set to another at any time. shove: a push to his side, of his height per second. squeeze: what two hands hold him to; without an argument: let go.
 */
export function createMotion(feel) {
  let material = materialOf(feel);
  const [tall, wide, leanX, leanZ] = [1, 1, 0, 0].map((x) => ({ x, v: 0 }));
  const goal = { tall: 1, wide: 1 };
  const leans = { x: 0, z: 0 };
  const slots = Array.from({ length: DENTS }, () => ({ at: [0, 0, 0], normal: [0, 1, 0], wide: 1, x: 0, v: 0, goal: 0, kept: 0, held: false, since: Infinity, kick: 0 }));
  let breath = 0;
  let rest = 0;
  const motion = {
    pose: { breath: 0, tall: 1, wide: 1, leanX: 0, leanZ: 0, table: true, dents: [] },
    asleep: false,
    springs: { tall, wide, leanX, leanZ },
    leans,
    set feel(to) {
      material = materialOf(to);
    },
    press({ at, normal, deep = MATERIAL.finger.deep, wide: w = MATERIAL.finger.wide }) {
      const id = slots.map((s, i) => [s.held ? Infinity : Math.abs(s.x) + s.kept, i]).sort((a, b) => a[0] - b[0])[0];
      if (id[0] === Infinity) return null;
      Object.assign(slots[id[1]], { x: 0, v: 0, kept: 0, held: true, since: Infinity, kick: 0 });
      motion.move(id[1], { at, normal, deep, wide: w });
      return id[1];
    },
    move(id, { at, normal, deep, wide: w }) {
      const s = slots[id];
      if (at) s.at = [...at];
      if (normal) s.normal = unit(normal);
      if (w !== undefined) s.wide = w;
      if (deep !== undefined) s.goal = clamp(deep * (material.soft ?? 1), -MATERIAL.stub, MATERIAL.palm.deep);
    },
    release(id) {
      const s = slots[id];
      if (!s?.held) return;
      s.held = false;
      s.since = 0;
      s.kick = s.x - s.kept;
    },
    shove([x, z]) {
      leanX.v += x;
      leanZ.v += z;
    },
    squeeze({ tall: t = 1, wide: w = 1 } = {}) {
      goal.tall = t;
      goal.wide = w;
    },
    /** Nothing moves any more but his breath. */
    get settled() {
      return slots.every((s) => !s.held && Math.abs(s.x) < 0.005) && [tall, wide, leanX, leanZ].every((s, i) => Math.abs(s.x - [goal.tall, goal.wide, leans.x, leans.z][i]) < 5e-4 && Math.abs(s.v) < 5e-3);
    },
    step(seconds) {
      const { give, back, hold, late } = material;
      rest += Math.min(seconds, 0.25);
      while (rest >= STEP) {
        rest -= STEP;
        for (const s of slots) {
          if (s.held) {
            spring(s, s.goal, give);
            s.kept += Math.max(0, hold.most * s.x - s.kept) * (STEP / hold.into);
            continue;
          }
          spring(s, s.kept, back);
          s.kept *= 1 - STEP / hold.out;
          const before = s.since;
          s.since += STEP;
          if (before < late.after && s.since >= late.after) {
            // What came back goes on through him, and shows a moment later as a wobble of the whole.
            tall.v += s.kick * late.tall * s.normal[1] * 2 * Math.PI * material.tall.hz * 0.5;
            leanX.v += s.kick * late.lean * s.normal[0];
            leanZ.v += s.kick * late.lean * s.normal[2];
          }
        }
        spring(tall, goal.tall, material.tall);
        spring(wide, goal.wide, material.wide);
        spring(leanX, leans.x, material.lean);
        spring(leanZ, leans.z, material.lean);
        const { awake, asleep, depth } = MATERIAL.breath;
        breath = (breath + STEP / (motion.asleep ? asleep : awake)) % 1;
        motion.pose.breath = (motion.asleep ? depth.asleep : depth.awake) * (0.5 - 0.5 * Math.cos(2 * Math.PI * breath));
      }
      Object.assign(motion.pose, { tall: tall.x, wide: wide.x, leanX: leanX.x, leanZ: leanZ.x });
      motion.pose.dents = slots.filter((s) => Math.abs(s.x) > 1e-4).map(({ at, normal, x, wide: w }) => ({ at, normal, deep: x, wide: w }));
      return motion.pose;
    },
  };
  return motion;
}
