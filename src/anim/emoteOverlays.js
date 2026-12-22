import * as THREE from 'three';
import { easing } from './easing.js';
import { arcPoints } from './ink.js';

/*
 * Ink overlay types for emotes. Each type has
 *   prepare(spec, { inst, anchorAt, probeAt, base }) → prep   at play: anchors, geometry
 *   draw(spec, prep, t, ink, { r, exit, still, origin })      every frame, on the clip clock
 *   extent(spec, inst) → { min, max }                         optional: room it needs (framing)
 * Anchors are kept relative to the base wrist (`origin`), so marks ride the base layout. Geometry
 * lies in the stage plane (world XY, what the front camera sees), optionally tilted back. `exit`
 * (0 → 1) erases everything when the clip is interrupted; `still` draws the mark complete
 * (reduced motion). Strokes keep the brand width (radius r); only droplets shrink.
 */

const cubicOut = easing('cubicOut');
const quadIn = easing('quadIn');
const quadOut = easing('quadOut');
const clamp01 = (u) => Math.min(1, Math.max(0, u));
const D2R = Math.PI / 180;

/** Draw-on (to) and erase (from) fractions for an `in: [t0, dur]`, `out: [t1, dur]` window. */
function trimWindow(spec, t, { exit = 0, still = false, delay = 0 } = {}) {
  if (still) return spec.still === false ? null : [0, 1];
  const [t0, d0] = spec.in ?? [0, 0];
  const [t1, d1] = spec.out ?? [Infinity, 0];
  const to = d0 > 0 ? cubicOut((t - t0 - delay) / d0) : t >= t0 + delay ? 1 : 0;
  let from = d1 > 0 ? quadIn((t - t1 - delay * 0.5) / d1) : t >= t1 ? 1 : 0;
  from = Math.max(from, exit);
  if (to <= 0 || from >= 1 || from >= to) return null;
  return [from, to];
}

/** Tilted stage plane: x right, y up and leaning back by `tilt` degrees (top away from the camera). */
function planeAxes(tilt = 0) {
  const a = tilt * D2R;
  return { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, Math.cos(a), -Math.sin(a)) };
}

/**
 * Normal of the plane an overlay lies in (world), added into `target`: every type draws in the
 * stage plane tilted back by `spec.tilt` (arcs and droplets: untilted).
 */
export function addOverlayNormal(spec, target) {
  const a = (spec.tilt ?? 0) * D2R;
  return target.set(target.x, target.y + Math.sin(a), target.z + Math.cos(a));
}

/** Box around a fan of the tilted plane: radii [r0, r1], angles [a0, a1] in degrees (0 = right). */
function fanExtent(r0, r1, [a0, a1], tilt = 0) {
  const { x, y } = planeAxes(tilt);
  const box = new THREE.Box3();
  const steps = Math.max(1, Math.ceil(Math.abs(a1 - a0) / 15));
  for (let i = 0; i <= steps; i++) {
    const a = (a0 + ((a1 - a0) * i) / steps) * D2R;
    for (const r of [r0, r1]) box.expandByPoint(new THREE.Vector3().addScaledVector(x, r * Math.cos(a)).addScaledVector(y, r * Math.sin(a)));
  }
  return box;
}

/** World points (reused array) = origin + anchor + each relative point. */
function toWorld(prepPoints, origin, anchor, out) {
  for (let i = 0; i < prepPoints.length; i++) {
    out[i] ??= new THREE.Vector3();
    out[i].copy(prepPoints[i]).add(anchor).add(origin);
  }
  out.length = prepPoints.length;
  return out;
}

function quadratic(p0, c, p1, n = 28) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push(new THREE.Vector3(u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1], 0));
  }
  return out;
}

/**
 * The brand mark's motion arcs (Main canvas), relative to the wrist with x right and y up, for the
 * hand at the mark frame (open, roll +14°). Each side is [inner, outer]; mirrored when the palm
 * faces the camera (thumb on screen-right). See docs/research/improvements/04-emote-bye-bye.md §5.
 */
const MARK_ARCS = {
  thumb: [
    [[-72.5, 57.5], [-86.5, 79.5], [-74.5, 103.5]],
    [[-88.5, 47.5], [-106.5, 79.5], [-90.5, 113.5]],
  ],
  pinky: [
    [[35.5, 93.5], [47.5, 107.5], [43.5, 125.5]],
    [[51.5, 81.5], [69.5, 101.5], [61.5, 127.5]],
  ],
};

function markArcs(spec, inst) {
  const scale = spec.scale ?? 1;
  const mirror = inst.side < 0 ? -1 : 1;
  const [dx, dy] = spec.shift ?? [0, 0];
  return MARK_ARCS[spec.side ?? 'thumb'].map((curve) =>
    quadratic(...curve.map(([x, y]) => [(x * scale + dx) * mirror, y * scale + dy])),
  );
}

const arcs = {
  prepare(spec, { inst, anchorAt }) {
    return { anchor: anchorAt(spec.anchor ?? {}), curves: markArcs(spec, inst), world: [[], []] };
  },
  draw(spec, prep, t, ink, ctx) {
    prep.curves.forEach((curve, i) => {
      const w = trimWindow(spec, t, { ...ctx, delay: i * (spec.stagger ?? 0.04) });
      if (w) ink.stroke(toWorld(curve, ctx.origin, prep.anchor, prep.world[i]), ctx.r, w[0], w[1]);
    });
  },
  extent(spec, inst) {
    const box = new THREE.Box3();
    for (const curve of markArcs(spec, inst)) box.expandByPoint(curve[0]).expandByPoint(curve[curve.length - 1]).expandByPoint(curve[curve.length >> 1]);
    return box.expandByScalar(4);
  },
};

/** ✕ target mark: two strokes, drawn one after the other like a hand-made cross. */
const cross = {
  prepare(spec, { anchorAt }) {
    const s = spec.size ?? 10;
    const { x, y } = planeAxes(spec.tilt ?? 0);
    const p = (a, b) => new THREE.Vector3().addScaledVector(x, a * s).addScaledVector(y, b * s);
    return {
      anchor: anchorAt(spec.anchor ?? {}),
      strokes: [
        [p(-1, 1), p(1, -1)],
        [p(1, 1), p(-1, -1)],
      ],
      world: [[], []],
    };
  },
  draw(spec, prep, t, ink, ctx) {
    const [t0, d0] = spec.in ?? [0, 0.16];
    const [t1, d1] = spec.out ?? [Infinity, 0.12];
    // Erased by pulling both strokes into the crossing, so it never reads as half a mark.
    const gone = ctx.still ? 0 : Math.max(ctx.exit, d1 > 0 ? quadIn((t - t1) / d1) : t >= t1 ? 1 : 0);
    if (gone >= 1) return;
    prep.strokes.forEach((stroke, i) => {
      // First stroke over the first half of the draw-on, the second over the second half.
      const drawn = ctx.still ? 1 : cubicOut((t - t0 - (i * d0) / 2) / (d0 / 2));
      const from = gone / 2;
      const to = Math.min(drawn, 1 - gone / 2);
      if (to > from) ink.stroke(toWorld(stroke, ctx.origin, prep.anchor, prep.world[i]), ctx.r, from, to);
    });
  },
  extent(spec) {
    const s = (spec.size ?? 10) + 4;
    return new THREE.Box3(new THREE.Vector3(-s, -s, -s), new THREE.Vector3(s, s, s));
  },
};

/**
 * Burst ticks at an impact: `count` radial strokes in a `fan` [from, to] (degrees, 0 = screen
 * right, 90 = up) between r0 and r0 + len. Full length on the hit frame, a short hold, then the
 * inner end runs out and the tick shrinks away (05-emote-snap.md §7).
 */
const ticks = {
  prepare(spec, { anchorAt }) {
    const { x, y } = planeAxes(spec.tilt ?? 0);
    const [a0, a1] = spec.fan ?? [0, 360];
    const count = spec.count ?? 5;
    const dirs = [];
    for (let i = 0; i < count; i++) {
      const a = (count === 1 ? (a0 + a1) / 2 : a0 + ((a1 - a0) * i) / (count - 1 + (Math.abs(a1 - a0) >= 360 ? 1 : 0))) * D2R;
      dirs.push(new THREE.Vector3().addScaledVector(x, Math.cos(a)).addScaledVector(y, Math.sin(a)));
    }
    return { anchor: anchorAt(spec.anchor ?? {}), dirs, a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3() };
  },
  draw(spec, prep, t, ink, ctx) {
    const tau = ctx.still ? 0 : t - spec.t;
    const life = spec.life ?? 0.2;
    const hold = spec.hold ?? 0.05;
    if (ctx.still && spec.still === false) return;
    if (tau < 0 || tau > life) return;
    let e = tau < hold ? 0 : quadOut((tau - hold) / Math.max(1e-3, life - hold));
    e = Math.max(e, ctx.exit);
    if (e >= 1) return;
    const r0 = spec.r0 ?? 16;
    const len = spec.len ?? 9;
    const grow = spec.grow ?? 6;
    const inner = r0 + (len + grow) * e;
    const outer = r0 + len + grow * e;
    const centre = prep.c.copy(prep.anchor).add(ctx.origin);
    for (const dir of prep.dirs) {
      ink.capsule(prep.a.copy(centre).addScaledVector(dir, inner), prep.b.copy(centre).addScaledVector(dir, outer), ctx.r);
    }
  },
  extent(spec) {
    const r0 = spec.r0 ?? 16;
    return fanExtent(r0, r0 + (spec.len ?? 9) + (spec.grow ?? 6), spec.fan ?? [0, 360], spec.tilt).expandByScalar(4);
  },
};

/** A ring that grows from r[0] to r[1] while it erases around (an impact). */
const ring = {
  prepare(spec, { anchorAt }) {
    const { x, y } = planeAxes(spec.tilt ?? 0);
    return { anchor: anchorAt(spec.anchor ?? {}), x, y, points: [], centre: new THREE.Vector3() };
  },
  draw(spec, prep, t, ink, ctx) {
    if (ctx.still && spec.still === false) return;
    const life = spec.life ?? 0.3;
    const tau = ctx.still ? life * 0.45 : t - spec.t;
    if (tau < 0 || tau > life) return;
    const u = tau / life;
    const [r0, r1] = spec.r ?? [8, 22];
    const radius = r0 + (r1 - r0) * cubicOut(u);
    const from = Math.max(ctx.exit, clamp01((u - 0.35) / 0.65) ** 1.5);
    if (from >= 1) return;
    const start = (spec.start ?? 90) * D2R;
    const centre = prep.centre.copy(prep.anchor).add(ctx.origin);
    arcPoints(centre, prep.x, prep.y, radius, start, start + Math.PI * 2, 40, prep.points);
    ink.stroke(prep.points, ctx.r * (spec.width ?? 1), from, 1);
  },
  extent(spec) {
    const r = (spec.r ?? [8, 22])[1];
    return fanExtent(r, r, [0, 360], spec.tilt).expandByScalar(4);
  },
};

/**
 * Droplets flung off markers (fingertips) at spawn times: each leaves along the marker's velocity
 * at that instant (sampled at play), slows, falls, and shrinks away, with a short motion streak.
 */
const drops = {
  prepare(spec, { probeAt, base }) {
    const times = Array.isArray(spec.t) ? spec.t : [spec.t];
    const markers = spec.from ?? ['index_tip', 'middle_tip', 'ring_tip', 'pinky_tip'];
    const h = 0.02;
    const items = [];
    times.forEach((ts, k) => {
      // A different pair of fingertips each time, so the spray looks random but is repeatable.
      const pick = spec.each ?? 2;
      for (let j = 0; j < pick; j++) {
        const name = markers[(k * 3 + j * 2) % markers.length];
        const p0 = probeAt(ts, (probe) => probe.marker(name));
        const p1 = probeAt(ts - h, (probe) => probe.marker(name));
        const v = p0.clone().sub(p1).divideScalar(h);
        v.z = 0;
        items.push({ t: ts, p: p0.sub(base.position), v });
      }
    });
    return { items, a: new THREE.Vector3(), b: new THREE.Vector3(), vel: new THREE.Vector3() };
  },
  draw(spec, prep, t, ink, ctx) {
    const life = spec.life ?? 0.38;
    const k = spec.speed ?? 0.14;
    const drag = spec.drag ?? 0.16;
    const gravity = spec.gravity ?? 420;
    for (const item of prep.items) {
      const tau = ctx.still ? (spec.stillAt ?? 0.1) : t - item.t;
      if (tau < 0 || tau > life) continue;
      const u = tau / life;
      if (ctx.exit >= 1 - u) continue;
      const fly = drag * (1 - Math.exp(-tau / drag));
      const pos = prep.a.copy(ctx.origin).add(item.p).addScaledVector(item.v, k * fly);
      pos.y -= 0.5 * gravity * tau * tau;
      const vel = prep.vel.copy(item.v).multiplyScalar(k * Math.exp(-tau / drag));
      vel.y -= gravity * tau;
      const radius = ctx.r * (1 - 0.75 * u * u);
      const streak = Math.min(spec.streak ?? 9, vel.length() * 0.03);
      const tail = prep.b.copy(pos).addScaledVector(vel.normalize(), -streak);
      ink.capsule(tail, pos, radius);
    }
  },
};

export const OVERLAYS = { arcs, cross, ticks, ring, drops };
