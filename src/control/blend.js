/**
 * Blend: four poses on the corners of a square pad, mixed bilinearly in angle space
 * (docs/research/improvements/08-control-methods.md §3.5). JOINT_LIMITS are boxes, so any convex
 * mix of in-limit poses stays in limits, and no quaternion is decoded (no fold past 90° of flex).
 * The facing, when blended, is a weighted quaternion mix decoded near the draft's own root.
 *
 * Like every control method, a move is a delta from the grab, p₀ being where the puck was
 * (fitBlend: the mix nearest the draft): D = B(p) + k(p)·(D₀ − B(p₀)). What the corners do not
 * describe (D₀'s own detail) is kept in full at p₀ (k = 1, D₀ itself) and let go of as the puck
 * goes toward a corner (k = 0 on every corner but p₀'s own, and p₀ fits on a corner only when the
 * draft is that corner's pose), so a corner at 100 % is exactly that corner's pose, whatever the
 * draft was. Pure math: runs in node.
 */
import * as THREE from 'three';
import { facingToQuaternion, quaternionToFacing } from '../rig/skeleton.js';
import { BONE_MAP, JOINTS } from '../rig/spec.js';

/** Corner order everywhere: top-left, top-right, bottom-left, bottom-right. */
export const CORNERS = ['tl', 'tr', 'bl', 'br'];

/** Bilinear weights of the four corners at pad point (u, v) ∈ [0, 1]² (u right, v down). */
export function blendWeights(u, v, out = [0, 0, 0, 0]) {
  out[0] = (1 - u) * (1 - v);
  out[1] = u * (1 - v);
  out[2] = (1 - u) * v;
  out[3] = u * v;
  return out;
}

/** The joints of the given digits ('thumb', 'index', …): every joint whose name starts with one. */
export function digitJoints(digits) {
  return JOINTS.filter((name) => digits.includes(name.split('_')[0]));
}

const angles = (joints, name) => joints?.[name] ?? [0, 0, 0];
const _w = [0, 0, 0, 0];

/** B(u, v): the mix of the corners' `names` joints ({ name: [f, s, t] }), into out. */
export function blendJoints(corners, u, v, names = JOINTS, out = {}) {
  const w = blendWeights(u, v, _w);
  for (const name of names) {
    const to = (out[name] ??= [0, 0, 0]);
    for (let i = 0; i < 3; i++) {
      let sum = 0;
      for (let c = 0; c < 4; c++) sum += w[c] * angles(corners[c], name)[i];
      to[i] = sum;
    }
  }
  return out;
}

/**
 * A draft nearest a corner whose pose it is not (Finger gun by Pointer) starts this far inside it
 * (a fraction of the pad): the puck on a corner means that corner's pose ("Pointer 100 %").
 */
const CORNER_INSET = 0.01;
/** Below this cost (sum of squared degrees) the draft is the corner's pose. */
const EXACT_COST = 1e-6;

/**
 * The pad point whose mix is nearest the draft's `joints` (least squares over the `names`
 * joints): a 21 × 21 grid, then two finer grids around the best. Corners and the grid's points
 * are exact. A fit on a corner is that corner's pose; a draft that is not starts CORNER_INSET
 * inside instead (going onto the corner then gives the corner's pose: applyBlend). Returns
 * { u, v, error } (error: RMS degrees per channel).
 */
export function fitBlend(joints, corners, names = JOINTS) {
  const cost = (u, v) => {
    const b = blendJoints(corners, u, v, names, _fit);
    let sum = 0;
    for (const name of names) {
      const a = angles(joints, name);
      for (let i = 0; i < 3; i++) sum += (a[i] - b[name][i]) ** 2;
    }
    return sum;
  };
  let best = { u: 0, v: 0, cost: Infinity };
  const scan = (u0, v0, span, steps) => {
    for (let i = 0; i <= steps; i++) {
      for (let j = 0; j <= steps; j++) {
        const u = Math.min(1, Math.max(0, u0 - span + (2 * span * i) / steps));
        const v = Math.min(1, Math.max(0, v0 - span + (2 * span * j) / steps));
        const c = cost(u, v);
        if (c < best.cost - 1e-12) best = { u, v, cost: c };
      }
    }
  };
  scan(0.5, 0.5, 0.5, 20);
  scan(best.u, best.v, 0.05, 10);
  scan(best.u, best.v, 0.01, 10);
  const edge = (t) => t === 0 || t === 1;
  if (edge(best.u) && edge(best.v) && best.cost > EXACT_COST) {
    const inset = (t) => Math.min(1 - CORNER_INSET, Math.max(CORNER_INSET, t));
    best = { u: inset(best.u), v: inset(best.v), cost: cost(inset(best.u), inset(best.v)) };
  }
  return { u: best.u, v: best.v, error: Math.sqrt(best.cost / Math.max(1, names.length * 3)) };
}
const _fit = {};

const _b0 = {};
const _b1 = {};
const _w0 = [0, 0, 0, 0];
const _w1 = [0, 0, 0, 0];

/**
 * k(p): how much of the draft's own detail the puck keeps at p after starting at p₀ — 1 at p₀,
 * 0 on each corner (but p₀'s own, when p₀ is one), continuous over the pad. Per corner, the way
 * gone toward it is (w_c(p) − w_c(p₀)) / (1 − w_c(p₀)); k is 1 minus the farthest of them.
 */
export function blendKeep(p0, p) {
  const w0 = blendWeights(p0.u, p0.v, _w0);
  const w = blendWeights(p.u, p.v, _w1);
  let gone = 0;
  for (let c = 0; c < 4; c++) {
    const room = 1 - w0[c];
    if (room > 1e-9) gone = Math.max(gone, (w[c] - w0[c]) / room);
  }
  return 1 - Math.min(1, gone);
}

/**
 * B(p) + k(p)·(D₀ − B(p₀)) for the `names` joints, into out (computed as D₀ plus its change): a
 * channel the move changed is clamped to its JOINT_LIMITS, an unchanged one is D₀'s bit for bit
 * (all of them at p₀). p₀ and p are { u, v }.
 */
export function applyBlend(base, corners, p0, p, names = JOINTS, out = {}) {
  blendJoints(corners, p0.u, p0.v, names, _b0);
  blendJoints(corners, p.u, p.v, names, _b1);
  const drop = 1 - blendKeep(p0, p);
  for (const name of names) {
    const from = angles(base, name);
    const limits = BONE_MAP.get(name).limits;
    const to = (out[name] ??= [0, 0, 0]);
    for (let i = 0; i < 3; i++) {
      let d = _b1[name][i] - _b0[name][i];
      if (drop) d -= drop * (from[i] - _b0[name][i]);
      to[i] = d === 0 ? from[i] : Math.min(limits[i][1], Math.max(limits[i][0], from[i] + d));
    }
  }
  return out;
}

const _qs = [0, 1, 2, 3].map(() => new THREE.Quaternion());
const _qa = new THREE.Quaternion();
const _qb = new THREE.Quaternion();
const _q0 = new THREE.Quaternion();
const _qk = new THREE.Quaternion();

/** The corners' facings mixed at (u, v): a weighted, sign-aligned quaternion sum, normalised. */
export function blendFacing(roots, u, v, target = new THREE.Quaternion()) {
  const w = blendWeights(u, v, _w);
  target.set(0, 0, 0, 0);
  for (let c = 0; c < 4; c++) {
    const q = facingToQuaternion(roots[c] ?? [0, 0, 0], _qs[c]);
    const s = c && q.dot(_qs[0]) < 0 ? -w[c] : w[c];
    target.x += s * q.x;
    target.y += s * q.y;
    target.z += s * q.z;
    target.w += s * q.w;
  }
  return target.normalize();
}

/** An angle in degrees brought into [−180, 180] (the facing sliders' range), the same rotation. */
const wrap180 = (a) => (a > 180 || a < -180 ? a - 360 * Math.round(a / 360) : a);

/**
 * The facing at p: the corners' facing mix B(p) times the draft's own turn from the mix at p₀
 * (E = B(p₀)⁻¹·q₀), kept by blendKeep — B(p)·slerp(1, E, k) — decoded nearest the draft's root,
 * each angle wrapped into [−180, 180] (decoded near the hint it can leave that range, and the
 * editor clamps there: a wrong facing). p = p₀ gives root₀ itself, a corner its own facing.
 */
export function applyBlendFacing(root0, roots, p0, p) {
  if (p.u === p0.u && p.v === p0.v) return [...root0];
  return quaternionToFacing(blendFacingAt(root0, roots, p0, p), [0, 0, 0], root0).map(wrap180);
}

/** applyBlendFacing's rotation, not decoded (into target). */
export function blendFacingAt(root0, roots, p0, p, target = new THREE.Quaternion()) {
  blendFacing(roots, p0.u, p0.v, _qa);
  blendFacing(roots, p.u, p.v, _qb);
  facingToQuaternion(root0, _q0);
  const own = _qa.invert().multiply(_q0);
  _qk.identity().slerp(own, blendKeep(p0, p));
  return target.copy(_qb).multiply(_qk);
}
