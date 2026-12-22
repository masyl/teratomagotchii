/**
 * Retargeting: MediaPipe's 21 hand landmarks → a pose of our rig ({ root, joints }), by directions
 * only (docs/research/improvements/07-hand-tracking.md §4). Pure (three + the skeleton), so
 * scripts/capture-selftest.mjs runs it in node.
 *
 * 1. Palm: a weighted similarity fit (Horn 1987) of the rig's wrist and four knuckles onto the
 *    measured ones gives the facing (hand frame → camera frame) and the scale; the ring and pinky
 *    metacarpals' cupping is read from their knuckles' height off the palm, and the fit repeated.
 * 2. Each bone, parents first: flex and spread point it along its measured segment (the Euler
 *    swing of anglesToQuaternion); a finger's MCP and the thumb's CMC also twist so the bend of the
 *    chain beyond lies in their flex plane (weighted by how much it bends: a straight chain shows no
 *    plane and keeps a prior). Near flex 90 spread and twist turn about one axis: only spread − twist
 *    is seen, and it goes to spread first. PIP, DIP and the thumb's IP are hinges (flex only), as in
 *    a real hand. Each joint is clamped to JOINT_LIMITS before its children are solved.
 * Lengths never reach the joints, so the user's hand size and distance drop out. A left hand is a
 * right hand mirrored in X.
 */
import * as THREE from 'three';
import { HandSkeleton, anglesToQuaternion, quaternionToFacing } from '../rig/skeleton.js';
import { BONE_MAP, FINGERS, JOINTS } from '../rig/spec.js';

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

/** MediaPipe's landmarks: 0 wrist, 1–4 thumb (CMC, MCP, IP, tip), then 4 per finger (MCP, PIP, DIP, tip). */
export const LANDMARK_COUNT = 21;
export const MCP_INDEX = { index: 5, middle: 9, ring: 13, pinky: 17 };
/** Landmark pairs drawn as the hand's bones (the palm closed by 5–9–13–17 and 0–17). */
export const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];

/** The palm points of the fit (wrist and knuckles) and their weights: index and middle are rigid, ring and pinky cup. */
const PALM = [0, 5, 9, 13, 17];
const PALM_WEIGHTS = [1, 1, 1, 0.5, 0.25];
/** Twist from the bend plane fades in between these bends of the chain beyond (degrees). */
const BEND_SEEN = [13, 30];
/**
 * A bend-plane twist beyond the joint's limits is mostly noise (a sideways curl of a nearly straight
 * finger): it fades out over this many degrees past them, back to the prior.
 */
const TWIST_FADE = 25;
/** A bend-plane twist this far (°) past the thumb CMC's twist limits still counts as palmar. */
const TWIST_SLACK = 20;
/** Finger knuckles barely rotate: a captured MCP twist stays within ±this (the rig allows ±20). */
const MCP_TWIST = 10;
/** Spread − twist is split toward spread below these |cos flex| (fully under 0.15, i.e. flex > 81°). */
const LOCK = [0.15, 0.45];
/** A straight finger's spread eases to 0 below these |cos flex| (flex > 78°): it cannot be seen there. */
const LOCK_STRAIGHT = [0.05, 0.2];
/** Hotspot candidates (the farthest from the wrist wins) and the margin (u) another must beat it by. */
const HOTSPOTS = ['thumb_tip', 'index_tip', 'middle_tip', 'ring_tip', 'pinky_tip', 'index_knuckle', 'middle_knuckle', 'ring_knuckle', 'pinky_knuckle'];
const HOTSPOT_MARGIN = 6;
/** The palm fit ⇄ cupping loop stops when the cupping moves less than this (°), or after this many rounds. */
const CUP_TOLERANCE = 1e-4;
const CUP_ITERATIONS = 120;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** Degrees into (−180, 180]. */
const wrap180 = (a) => a - 360 * Math.ceil((a - 180) / 360);

/**
 * The thumb's opposition (CMC twist) when it is too straight to show it: authored thumbs turn their
 * pad toward the fingers more as they flex (−1.3° per degree of flex, down to −70).
 */
export const thumbTwistPrior = (flex) => clamp(-1.3 * flex, -70, 0);

/** MediaPipe world landmarks (m; x right, y down, z away from the camera) → camera frame (x right, y up, z toward the camera). */
export function fromMediaPipe(landmarks, out = []) {
  landmarks.forEach((p, i) => {
    const o = (out[i] ??= { x: 0, y: 0, z: 0 });
    o.x = p.x;
    o.y = -p.y;
    o.z = -p.z;
  });
  out.length = landmarks.length;
  return out;
}

/** Camera frame → MediaPipe world axes (the inverse of fromMediaPipe; a test helper). */
export function toMediaPipe(points) {
  return points.map((p) => ({ x: p.x, y: -p.y, z: -p.z }));
}

/** Mean of several frames of points (each a list of { x, y, z }). */
export function averagePoints(frames) {
  const n = frames.length;
  return frames[0].map((_, i) => {
    let x = 0;
    let y = 0;
    let z = 0;
    for (const f of frames) {
      x += f[i].x;
      y += f[i].y;
      z += f[i].z;
    }
    return { x: x / n, y: y / n, z: z / n };
  });
}

/**
 * The 21 landmarks of `skeleton` as it is posed (update() done), in the hand frame (u): the wrist
 * at the origin, bone heads for the joints, the tip markers for the tips.
 */
export function rigLandmarks(skeleton, out = []) {
  for (let i = 0; i < LANDMARK_COUNT; i++) out[i] ??= new THREE.Vector3();
  const head = (name, i) => out[i].setFromMatrixPosition(skeleton.matrices.get(name));
  out[0].set(0, 0, 0);
  head('thumb_cmc', 1);
  head('thumb_mcp', 2);
  head('thumb_ip', 3);
  skeleton.getMarker('thumb_tip', out[4]);
  for (const f of FINGERS) {
    const i = MCP_INDEX[f];
    head(`${f}_mcp`, i);
    head(`${f}_pip`, i + 1);
    head(`${f}_dip`, i + 2);
    skeleton.getMarker(`${f}_tip`, out[i + 3]);
  }
  return out;
}

/** [flex, spread, twist] of joint `name` clamped to its JOINT_LIMITS (a new array). */
export function clampJoint(name, angles) {
  const limits = BONE_MAP.get(name).limits;
  return angles.map((v, k) => clamp(v, limits[k][0], limits[k][1]) + 0);
}

// ── Horn's absolute orientation ─────────────────────────────────────────────────────────────────

/** Eigenvector of the largest eigenvalue of a symmetric 4×4 matrix (cyclic Jacobi). */
function largestEigenvector(n) {
  const a = n.map((row) => [...row]);
  const v = [
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 1, 0],
    [0, 0, 0, 1],
  ];
  for (let sweep = 0; sweep < 50; sweep++) {
    let off = 0;
    for (let p = 0; p < 3; p++) for (let q = p + 1; q < 4; q++) off += a[p][q] * a[p][q];
    if (off < 1e-24) break;
    for (let p = 0; p < 3; p++) {
      for (let q = p + 1; q < 4; q++) {
        if (Math.abs(a[p][q]) < 1e-300) continue;
        const theta = (a[q][q] - a[p][p]) / (2 * a[p][q]);
        const t = (theta >= 0 ? 1 : -1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1);
        const s = t * c;
        for (let k = 0; k < 4; k++) {
          const kp = a[k][p];
          const kq = a[k][q];
          a[k][p] = c * kp - s * kq;
          a[k][q] = s * kp + c * kq;
        }
        for (let k = 0; k < 4; k++) {
          const pk = a[p][k];
          const qk = a[q][k];
          a[p][k] = c * pk - s * qk;
          a[q][k] = s * pk + c * qk;
        }
        for (let k = 0; k < 4; k++) {
          const kp = v[k][p];
          const kq = v[k][q];
          v[k][p] = c * kp - s * kq;
          v[k][q] = s * kp + c * kq;
        }
      }
    }
  }
  let best = 0;
  for (let i = 1; i < 4; i++) if (a[i][i] > a[best][best]) best = i;
  return [v[0][best], v[1][best], v[2][best], v[3][best]];
}

/**
 * Weighted similarity fit (Horn 1987, unit quaternions): the rotation q and scale s that best map
 * the `model` points onto the `data` points, data ≈ s · q · (model − mc) + dc.
 */
export function horn(model, data, weights, out = { q: new THREE.Quaternion(), scale: 1, mc: new THREE.Vector3(), dc: new THREE.Vector3() }) {
  let total = 0;
  out.mc.set(0, 0, 0);
  out.dc.set(0, 0, 0);
  model.forEach((m, i) => {
    const w = weights[i];
    total += w;
    out.mc.addScaledVector(m, w);
    out.dc.x += data[i].x * w;
    out.dc.y += data[i].y * w;
    out.dc.z += data[i].z * w;
  });
  out.mc.divideScalar(total);
  out.dc.divideScalar(total);
  // Weighted cross-covariance s[a][b] = Σ w (m − mc)_a (d − dc)_b, and both spreads (for the scale).
  const s = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  let mm = 0;
  let dd = 0;
  model.forEach((m, i) => {
    const w = weights[i];
    const a = [m.x - out.mc.x, m.y - out.mc.y, m.z - out.mc.z];
    const b = [data[i].x - out.dc.x, data[i].y - out.dc.y, data[i].z - out.dc.z];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) s[r][c] += w * a[r] * b[c];
    mm += w * (a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
    dd += w * (b[0] * b[0] + b[1] * b[1] + b[2] * b[2]);
  });
  const [[xx, xy, xz], [yx, yy, yz], [zx, zy, zz]] = s;
  const [w, x, y, z] = largestEigenvector([
    [xx + yy + zz, yz - zy, zx - xz, xy - yx],
    [yz - zy, xx - yy - zz, xy + yx, zx + xz],
    [zx - xz, xy + yx, -xx + yy - zz, yz + zy],
    [xy - yx, zx + xz, yz + zy, -xx - yy + zz],
  ]);
  out.q.set(x, y, z, w).normalize();
  out.scale = mm > 0 ? Math.sqrt(dd / mm) : 1;
  return out;
}

// ── The solver ──────────────────────────────────────────────────────────────────────────────────

const _pq = new THREE.Quaternion();
const _bind = new THREE.Quaternion();
const _inv = new THREE.Quaternion();
const _q0 = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _u = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _qInv = new THREE.Quaternion();

/**
 * Landmarks → pose, on a scratch skeleton of its own. Keep one per stream: `solve()` reuses its
 * buffers (the result is a fresh object). `iterations`: rounds the last palm fit took.
 */
export class Retargeter {
  constructor() {
    this.skeleton = new HandSkeleton();
    this._points = [];
    this._hand = [];
    this._model = [];
    this._fit = undefined;
  }

  /**
   * `points`: the 21 landmarks { x, y, z } in the camera frame (x right, y up, z toward the camera;
   * any unit: fromMediaPipe() turns world landmarks into this). `handedness` 'right' or 'left' (a
   * left hand is mirrored in X first). `hint`: the previous result, for continuity (the facing's
   * representation, the cupping's start). `hotspot`: the current one, kept unless another candidate
   * is clearly farther out.
   * Returns { root, joints, confidence, hotspot, scale }: `joints` holds every joint (clamped),
   * `confidence` the 0–1 visibility of the twist of each MCP and of the thumb's CMC, `scale` the
   * input units per u.
   */
  solve(points, { handedness = 'right', hint = null, hotspot = null } = {}) {
    const S = this.skeleton;
    const P = this._points;
    const H = this._hand;
    const mirror = handedness === 'left' ? -1 : 1;
    for (let i = 0; i < LANDMARK_COUNT; i++) (P[i] ??= new THREE.Vector3()).set(points[i].x * mirror, points[i].y, points[i].z);

    S.reset();
    const joints = {};
    const confidence = {};
    const set = (name, angles) => {
      joints[name] = clampJoint(name, angles);
      S.setJointAngles(name, joints[name]);
    };

    // Palm fit ⇄ ring/pinky cupping.
    const cup = { ring: hint?.joints?.ring_cmc?.[0] ?? 0, pinky: hint?.joints?.pinky_cmc?.[0] ?? 0 };
    let it = 0;
    for (; it < CUP_ITERATIONS; it++) {
      set('ring_cmc', [cup.ring, 0, 0]);
      set('pinky_cmc', [cup.pinky, 0, 0]);
      S.update();
      const M = rigLandmarks(S, this._model);
      this._fit = horn(
        PALM.map((i) => M[i]),
        PALM.map((i) => P[i]),
        PALM_WEIGHTS,
        this._fit,
      );
      const { q, scale, mc, dc } = this._fit;
      _qInv.copy(q).invert();
      for (let i = 0; i < LANDMARK_COUNT; i++) {
        (H[i] ??= new THREE.Vector3()).copy(P[i]).sub(dc).applyQuaternion(_qInv).divideScalar(scale).add(mc);
      }
      let change = 0;
      for (const f of ['ring', 'pinky']) {
        _a.copy(H[MCP_INDEX[f]]).sub(_b.setFromMatrixPosition(S.matrices.get(`${f}_cmc`)));
        const flex = clampJoint(`${f}_cmc`, this._swing(`${f}_cmc`, _a))[0];
        change = Math.max(change, Math.abs(flex - cup[f]));
        cup[f] = flex;
      }
      if (change < CUP_TOLERANCE) break;
    }
    this.iterations = it;
    set('ring_cmc', [cup.ring, 0, 0]);
    set('pinky_cmc', [cup.pinky, 0, 0]);
    set('index_cmc', [0, 0, 0]);
    set('middle_cmc', [0, 0, 0]);

    // Fingers: the MCP's twist from the bend of PIP → tip; PIP and DIP are hinges.
    for (const f of FINGERS) {
      const i = MCP_INDEX[f];
      S.update();
      const mcp = this._bone(`${f}_mcp`, _a.subVectors(H[i + 1], H[i]), { bend: _b.subVectors(H[i + 3], H[i + 1]), lock: true, twist: MCP_TWIST });
      set(`${f}_mcp`, mcp.angles);
      confidence[`${f}_mcp`] = mcp.confidence;
      S.update();
      set(`${f}_pip`, this._bone(`${f}_pip`, _a.subVectors(H[i + 2], H[i + 1]), { hinge: true }).angles);
      S.update();
      set(`${f}_dip`, this._bone(`${f}_dip`, _a.subVectors(H[i + 3], H[i + 2]), { hinge: true }).angles);
    }

    // Thumb: the CMC's twist (opposition) from the bend of MCP → tip, else the prior.
    S.update();
    const cmc = this._bone('thumb_cmc', _a.subVectors(H[2], H[1]), { bend: _b.subVectors(H[4], H[2]), prior: thumbTwistPrior });
    set('thumb_cmc', cmc.angles);
    confidence.thumb_cmc = cmc.confidence;
    S.update();
    set('thumb_mcp', this._bone('thumb_mcp', _a.subVectors(H[3], H[2])).angles);
    S.update();
    set('thumb_ip', this._bone('thumb_ip', _a.subVectors(H[4], H[3]), { hinge: true }).angles);
    S.update();

    const root = quaternionToFacing(this._fit.q, [0, 0, 0], hint?.root ?? null).map((v) => v + 0);
    return {
      root,
      joints: Object.fromEntries(JOINTS.map((name) => [name, joints[name] ?? [0, 0, 0]])),
      confidence,
      hotspot: this._hotspot(hotspot),
      scale: this._fit.scale,
    };
  }

  /**
   * Flex and spread that point bone `name` (its parent posed) along `dir` (hand frame): the Euler
   * swing of anglesToQuaternion, which sends +Y to (−cos f sin s, cos f cos s, −sin f). A bone
   * turned past flex 90 takes the twin (180 − f, s + 180), so spread stays small.
   */
  _swing(name, dir) {
    const def = BONE_MAP.get(name);
    _pq.setFromRotationMatrix(this.skeleton.matrices.get(def.parent));
    _bind.multiplyQuaternions(_pq, this.skeleton.bindLocal.get(name));
    _inv.copy(_bind).invert();
    _v.copy(dir).normalize().applyQuaternion(_inv);
    let flex = Math.asin(clamp(-_v.z, -1, 1)) * R2D;
    let spread = Math.atan2(-_v.x, _v.y) * R2D;
    if (Math.abs(spread) > 90) {
      flex = 180 - flex;
      spread = wrap180(spread + 180);
    }
    return [flex, spread, 0];
  }

  /**
   * [flex, spread, twist] of bone `name` along `dir`. A `hinge` only flexes (the segment's angle in
   * its flex plane). With `bend` (the chain beyond, hand frame) the twist turns that bend into the
   * bone's flex plane, weighted by how much it bends and faded out where it would leave the joint's
   * limits, or ±`twist` (noise); `prior(flex)` is the twist of a straight chain (0 by default). With `lock` (a
   * finger's MCP), near flex 90 the visible spread − twist goes to spread first, and a straight
   * finger's spread, unseen there, eases to 0. Without it (the thumb's CMC) a twist far outside the
   * limits takes the dorsal plane instead (a hyperextended thumb). Returns { angles, confidence }.
   */
  _bone(name, dir, { bend = null, prior = null, lock = false, hinge = false, twist = null } = {}) {
    if (hinge) {
      this._swing(name, dir);
      return { angles: [Math.atan2(-_v.z, _v.y) * R2D, 0, 0], confidence: 1 };
    }
    const angles = this._swing(name, dir);
    if (!bend) return { angles, confidence: 1 };
    const [flex] = angles;
    let s = angles[1];
    const limits = BONE_MAP.get(name).limits;
    const [lo, hi] = twist ? [-twist, twist] : limits[2];
    const reach = (t) => Math.max(lo - t, t - hi, 0); // degrees outside the twist limits
    const base = prior ? prior(flex) : 0;
    const cos = Math.abs(Math.cos(flex * D2R));
    const locked = lock ? 1 - smoothstep(LOCK[0], LOCK[1], cos) : 0;
    // The bend seen from the swung frame (_bind is the bone's bind frame under its parent).
    anglesToQuaternion(angles, _q0);
    _inv.multiplyQuaternions(_bind, _q0).invert();
    _u.copy(bend).normalize().applyQuaternion(_inv);
    const r = Math.hypot(_u.x, _u.z);
    let confidence = smoothstep(BEND_SEEN[0], BEND_SEEN[1], Math.atan2(r, _u.y) * R2D);
    let seen = base;
    if (r > 1e-9) {
      seen = Math.atan2(-_u.x, -_u.z) * R2D; // the palmar plane
      if (locked > 0) {
        const sum = s - seen; // all that is visible at flex 90
        const sTarget = clamp(sum, limits[1][0], limits[1][1]);
        s += locked * (sTarget - s);
        seen += locked * (clamp(sTarget - sum, lo, hi) - seen);
      } else if (!lock && reach(seen) > TWIST_SLACK && reach(wrap180(seen + 180)) < reach(seen)) {
        seen = wrap180(seen + 180);
      }
      confidence *= 1 - smoothstep(0, TWIST_FADE, reach(seen));
      seen = base + wrap180(seen - base);
    }
    if (lock) s *= 1 - (1 - confidence) * (1 - smoothstep(LOCK_STRAIGHT[0], LOCK_STRAIGHT[1], cos));
    return { angles: [flex, s, clamp(base + confidence * (seen - base), lo, hi)], confidence };
  }

  /** The candidate marker farthest from the wrist, `current` kept unless beaten by HOTSPOT_MARGIN. */
  _hotspot(current) {
    const S = this.skeleton;
    let best = null;
    let far = -Infinity;
    for (const name of HOTSPOTS) {
      const d = S.getMarker(name, _v).length();
      if (d > far) {
        far = d;
        best = name;
      }
    }
    if (current && HOTSPOTS.includes(current) && S.getMarker(current, _v).length() > far - HOTSPOT_MARGIN) return current;
    return best;
  }
}
