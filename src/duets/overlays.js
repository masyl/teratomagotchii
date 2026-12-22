import * as THREE from 'three';
import { easing } from '../anim/easing.js';
import { OVERLAYS } from '../anim/emoteOverlays.js';

/*
 * Ink overlays of two-hand emotes (src/anim/DuetPlayer.js). Same contract as the emote overlays
 * (src/anim/emoteOverlays.js: prepare, draw, extent), which duets reuse (`ticks`, `ring`, `cross`),
 * plus two of their own. Every anchor is `at: [x, y]` in u around the meeting point (x right, y up),
 * the duet's world: marks scale with the hands and follow the meeting point.
 *
 *   burst   rays shooting out of a point, long and short in turn, each running out to its tip and
 *           gone: an explosion (the exploding fist bump)
 *   lines   short parallel motion lines along a direction, drawn on and erased behind a moving hand
 */

const cubicOut = easing('cubicOut');
const quadIn = easing('quadIn');
const D2R = Math.PI / 180;

/** A repeatable 0–1 jitter per ray (no Math.random: strips and posters must not change). */
const jitter = (i, seed = 0) => {
  const x = Math.sin((i + 1) * 12.9898 + seed * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

const burst = {
  prepare(spec, { anchorAt }) {
    const count = spec.count ?? 10;
    const [a0, a1] = spec.fan ?? [0, 360];
    const full = Math.abs(a1 - a0) >= 360;
    const rays = [];
    for (let i = 0; i < count; i++) {
      const k = full ? i / count : count === 1 ? 0.5 : i / (count - 1);
      const a = (a0 + (a1 - a0) * k + (jitter(i, spec.seed) - 0.5) * (spec.spread ?? 10)) * D2R;
      // Long and short rays in turn, a little uneven.
      const long = i % 2 === 0 ? 1 : (spec.short ?? 0.62);
      rays.push({ dir: new THREE.Vector3(Math.cos(a), Math.sin(a), 0), reach: long * (0.88 + 0.24 * jitter(i, (spec.seed ?? 0) + 7)) });
    }
    return { anchor: anchorAt(spec), rays, a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3() };
  },
  draw(spec, prep, t, ink, ctx) {
    if (ctx.still && spec.still === false) return;
    const life = spec.life ?? 0.4;
    const tau = ctx.still ? life * (spec.stillAt ?? 0.35) : t - spec.t;
    if (tau < 0 || tau > life) return;
    const u = tau / life;
    const r0 = spec.r0 ?? 14;
    const reach = spec.reach ?? 30;
    const len = spec.len ?? 16;
    // The tip shoots out fast; the tail follows and catches it, so the ray runs out to its end.
    const head = cubicOut(Math.min(1, u * 1.35));
    const tail = Math.max(ctx.exit, quadIn(u));
    if (tail >= head) return;
    const centre = prep.c.copy(prep.anchor).add(ctx.origin);
    for (const ray of prep.rays) {
      const span = (reach + len) * ray.reach;
      const outer = r0 + span * head;
      const inner = Math.max(r0, r0 + span * tail, outer - len * ray.reach);
      if (outer - inner < 0.5) continue;
      ink.capsule(prep.a.copy(centre).addScaledVector(ray.dir, inner), prep.b.copy(centre).addScaledVector(ray.dir, outer), ctx.r);
    }
  },
  extent(spec) {
    const r = (spec.r0 ?? 14) + ((spec.reach ?? 30) + (spec.len ?? 16)) * 1.12 + 4;
    return new THREE.Box3(new THREE.Vector3(-r, -r, -1), new THREE.Vector3(r, r, 1));
  },
};

const lines = {
  prepare(spec, { anchorAt }) {
    const a = (spec.dir ?? 0) * D2R;
    const dir = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
    const side = new THREE.Vector3(-dir.y, dir.x, 0);
    const count = spec.count ?? 2;
    const gap = spec.gap ?? 9;
    const offsets = [];
    for (let i = 0; i < count; i++) {
      // Fanned across the motion, the middle line a little ahead.
      const across = (i - (count - 1) / 2) * gap;
      offsets.push({ across, ahead: (count > 2 && i === (count - 1) / 2 ? 4 : 0) - Math.abs(across) * 0.25 });
    }
    return { anchor: anchorAt(spec), dir, side, offsets, a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3() };
  },
  draw(spec, prep, t, ink, ctx) {
    if (ctx.still && spec.still === false) return;
    const life = spec.life ?? 0.22;
    const tau = ctx.still ? life * 0.4 : t - spec.t;
    if (tau < 0 || tau > life) return;
    const u = tau / life;
    const len = spec.len ?? 18;
    const to = cubicOut(Math.min(1, u * 2));
    const from = Math.max(ctx.exit, quadIn(u));
    if (from >= to) return;
    const centre = prep.c.copy(prep.anchor).add(ctx.origin);
    // Drawn from the back end toward the front (the way the hand went), erased the same way.
    for (const o of prep.offsets) {
      const base = prep.a.copy(centre).addScaledVector(prep.side, o.across).addScaledVector(prep.dir, o.ahead - len);
      ink.capsule(prep.b.copy(base).addScaledVector(prep.dir, len * from), base.addScaledVector(prep.dir, len * to), ctx.r);
    }
  },
  extent(spec) {
    const r = (spec.len ?? 18) + (spec.count ?? 2) * (spec.gap ?? 9) + 4;
    return new THREE.Box3(new THREE.Vector3(-r, -r, -1), new THREE.Vector3(r, r, 1));
  },
};

/** Overlay types a duet may use: the emotes' anchor-only ones, and the duets' own. */
export const DUET_OVERLAYS = { ticks: OVERLAYS.ticks, ring: OVERLAYS.ring, cross: OVERLAYS.cross, burst, lines };
