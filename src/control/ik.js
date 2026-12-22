/**
 * Tips: fingertip inverse kinematics for one digit at a time
 * (docs/research/improvements/08-control-methods.md §3.2). Runs in node (three's math only).
 *
 *   const chain = digitChain('index', skeleton.markers);   // or digitChain('thumb')
 *   const tip = chainTip(chain, joints);                    // hand-frame tip of a pose's joints
 *   const r = solveTip(chain, startJoints, target, { view, warm });
 *   r.joints  // { index_mcp: [f, s, t], index_pip, index_dip } — the chain's changed joints
 *   r.error   // distance left to the target (u), in the view plane when `view` is given
 *   r.x       // the solution's variables: pass as `warm` next time (a drag stays continuous)
 *
 * Solver: damped least squares (Δx = Jᵀ(JJᵀ + λ²I)⁻¹e, λ easing down as the tip closes in, a
 * step that would leave the tip farther halved) over a few joint angles per digit, with a
 * forward-difference Jacobian through the rig's own conventions (anglesToQuaternion, the bind
 * frames of HandSkeleton), box limits from JOINT_LIMITS (a clamping loop: a variable at its limit
 * that the step pushes further out is frozen for that step) and soft priors resolved in the null
 * space of the task (the natural couplings, the least change from the grab). Not CCD or FABRIK,
 * as the research doc recommends: CCD moves the distal joints first (hooks), FABRIK has no
 * coupling and needs 3D targets, while a drag in an orthographic view gives a target in the view
 * plane only (`view`: the residual drops its component along the view direction).
 *
 * Variables. A finger: MCP flex and spread, PIP flex; the DIP follows the PIP through the ratio
 * it had at the grab (DIP − DIP₀ = ρ (PIP − PIP₀), ρ = DIP₀ / PIP₀ for a bent finger, ½ for a
 * straight one: the rolled curl), so a tucked fist stays tucked and a pointer's curl stays rolled.
 * The thumb: CMC flex, spread and twist, MCP flex, IP flex. Twists, the metacarpal (cmc) of a
 * finger, the minor axes of the other joints are kept as they were.
 *
 * Priors (null space only: they never pull the tip off the target): a finger's MCP and PIP move
 * together (PIP ≈ MCP across the library, r = 0.89) and do not hyperextend past where they were;
 * the thumb's IP follows its MCP (×1.33) and its CMC twist follows its flex (×−1.5: opposition);
 * every variable stays near the grab. A front view of a straight finger is singular (curling moves
 * the tip along the view axis): when the first descent misses, a start curled a little is tried
 * (which also prefers curling over hyperextending), then a few canonical shapes (SEEDS) against
 * local minima; another start wins only when it ends clearly closer, so a drag keeps its branch.
 */
import * as THREE from 'three';
import { anglesToQuaternion, HandSkeleton } from '../rig/skeleton.js';
import { BONE_MAP, FINGERS } from '../rig/spec.js';

/**
 * Damping (u): steps shrink near singular directions instead of flying off. It eases from LAMBDA
 * far from the target to LAMBDA_MIN close to it; the priors' null-space projector uses NULL_DAMPING.
 */
const LAMBDA = 0.5;
const LAMBDA_MIN = 0.005;
const LAMBDA_PER_U = 0.04;
const NULL_DAMPING = 0.01;
const MAX_ITERATIONS = 40;
/** Stop when the tip is this close (u) or a step moves less than STEP_TOL degrees. */
const TOLERANCE = 1e-3;
const STEP_TOL = 1e-4;
/** Largest change of one variable in one iteration (degrees). */
const MAX_STEP = 20;
/** Forward-difference step (degrees). */
const H = 1e-3;
/** Gain of the null-space step toward the priors. */
const PRIOR_GAIN = 0.35;
/**
 * Other starts: the curled one (degrees added to the flexes), how much closer another start must
 * end to replace the first (u), the priors' weight when starts that reach alike are ranked.
 */
const CURL_SEED = 14;
const SEED_BAND = 0.05;
const RANK_PRIORS = 1e-3;
/**
 * Canonical starts tried when the pose at the grab does not lead to the target (null: the grab's
 * value). A finger: [MCP flex, MCP spread, PIP flex]: straight, half, full curl, a hooked tip.
 * The thumb: [CMC flex, spread, twist, MCP, IP]: bind, out, across (the fist's), the horns'.
 */
const SEEDS = {
  finger: [
    [0, null, 0],
    [45, null, 45],
    [85, null, 100],
    [-15, null, 60],
  ],
  thumb: [
    [0, 0, 0, 0, 0],
    [20, 40, -30, 0, 0],
    [45, -30, -70, 30, 40],
    [40, -56, -65, 20, 50],
  ],
};
/** A fresh solve (no warm start) also tries the finger seeds swung to each side (MCP spread). */
const SEED_SPREADS = [-22, 22];
/** A DIP with less PIP than this (degrees) at the grab follows it at ½ (the rolled curl). */
const RATIO_MIN_PIP = 12;

/** The tip marker of each digit and its joints, root first. */
const DIGIT_JOINTS = {
  thumb: ['thumb_cmc', 'thumb_mcp', 'thumb_ip'],
  ...Object.fromEntries(FINGERS.map((f) => [f, [`${f}_cmc`, `${f}_mcp`, `${f}_pip`, `${f}_dip`]])),
};

let _rest = null;
/** Bone local positions and bind rotations (relative to the parent), from one HandSkeleton. */
function rest() {
  if (_rest) return _rest;
  const skeleton = new HandSkeleton();
  _rest = { skeleton, bones: new Map() };
  for (const def of skeleton.defs) {
    const bone = skeleton.bones.get(def.name);
    _rest.bones.set(def.name, { position: bone.position.clone(), bind: skeleton.bindLocal.get(def.name).clone() });
  }
  return _rest;
}

/**
 * The kinematic chain of `digit` ('thumb', 'index' … 'pinky'): its links from the hand down, its
 * tip offset (from `markers`, a skeleton's markers: HandRig moves them onto its glove), and the
 * variables the solver moves ([joint, axis] pairs with their limits).
 */
export function digitChain(digit, markers = rest().skeleton.markers) {
  const joints = DIGIT_JOINTS[digit];
  if (!joints) throw new Error(`Unknown digit "${digit}"`);
  const { bones } = rest();
  const tip = markers[`${digit}_tip`];
  const vars =
    digit === 'thumb'
      ? [['thumb_cmc', 0], ['thumb_cmc', 1], ['thumb_cmc', 2], ['thumb_mcp', 0], ['thumb_ip', 0]]
      : [[`${digit}_mcp`, 0], [`${digit}_mcp`, 1], [`${digit}_pip`, 0]];
  return {
    digit,
    joints,
    links: ['hand', ...joints].map((name) => ({ name, ...bones.get(name) })),
    tipOffset: new THREE.Vector3(...tip.offset),
    vars: vars.map(([joint, axis]) => ({ joint, axis, limits: BONE_MAP.get(joint).limits[axis] })),
    /** The joints a solve writes (the finger's metacarpal is never moved). */
    writes: digit === 'thumb' ? joints : joints.slice(1),
  };
}

const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _qa = new THREE.Quaternion();
const _v = new THREE.Vector3();

/** Hand-frame position of the chain's tip with `joints` ({ name: [f, s, t] }, missing at bind). */
export function chainTip(chain, joints, target = new THREE.Vector3()) {
  _p.set(0, 0, 0);
  _q.identity();
  for (const link of chain.links) {
    _p.add(_v.copy(link.position).applyQuaternion(_q));
    _q.multiply(link.bind);
    const a = joints[link.name];
    if (a) _q.multiply(anglesToQuaternion(a, _qa));
  }
  return target.copy(chain.tipOffset).applyQuaternion(_q).add(_p);
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const copyJoints = (chain, joints) => Object.fromEntries(chain.joints.map((n) => [n, [...(joints[n] ?? [0, 0, 0])]]));

/**
 * The solve's setup at a grab: variables x₀, the DIP coupling, the prior rows. `start` is the
 * pose's joints at the grab.
 */
function setup(chain, start) {
  const base = copyJoints(chain, start);
  const x0 = chain.vars.map(({ joint, axis }) => base[joint][axis]);
  const n = x0.length;
  const row = (entries, weight) => {
    const coeffs = new Array(n).fill(0);
    for (const [i, c] of entries) coeffs[i] = c;
    return { coeffs, weight };
  };
  let couple = null;
  const priors = [];
  if (chain.digit === 'thumb') {
    // [cmc flex, cmc spread, cmc twist, mcp flex, ip flex]
    priors.push(row([[4, 1], [3, -1.33]], 1), row([[2, 1], [0, 1.5]], 0.6));
    for (let i = 0; i < n; i++) priors.push(row([[i, 1]], 0.15));
  } else {
    // [mcp flex, mcp spread, pip flex]; the DIP follows the PIP.
    const dip = `${chain.digit}_dip`;
    const pip0 = base[`${chain.digit}_pip`][0];
    const dip0 = base[dip][0];
    const ratio = Math.abs(pip0) >= RATIO_MIN_PIP ? clamp(dip0 / pip0, 0.1, 0.9) : 0.5;
    couple = { dip, pip0, dip0, ratio, limits: BONE_MAP.get(dip).limits[0] };
    priors.push(row([[0, 1], [2, -1]], 1), row([[1, 1]], 0.4));
    for (let i = 0; i < n; i++) priors.push(row([[i, 1]], 0.15));
  }
  // Flexes that may not hyperextend past where they were (fingers: MCP, PIP; thumb: MCP, IP).
  const flexes = chain.digit === 'thumb' ? [3, 4] : [0, 2];
  const floors = flexes.map((i) => ({ i, floor: Math.min(x0[i], 0) }));
  return { base, x0, couple, priors, floors };
}

/** The chain's joints for variables x (the coupled DIP included), into s.work. */
function jointsOf(chain, s, x) {
  const work = (s.work ??= copyJoints(chain, s.base));
  for (const name of chain.joints) {
    const from = s.base[name];
    const to = work[name];
    to[0] = from[0];
    to[1] = from[1];
    to[2] = from[2];
  }
  chain.vars.forEach(({ joint, axis }, i) => {
    work[joint][axis] = x[i];
  });
  const c = s.couple;
  if (c) {
    const pip = x[2];
    work[c.dip][0] = pip === c.pip0 ? c.dip0 : clamp(c.dip0 + c.ratio * (pip - c.pip0), c.limits[0], c.limits[1]);
  }
  return work;
}

/**
 * The chain's joints a solve from `start` would write for variables `x` (the coupled DIP
 * included): what a target generated from x looks like (the self-test's reachable targets).
 */
export function chainJoints(chain, start, x) {
  return copyJoints(chain, jointsOf(chain, setup(chain, start), x));
}

/** Prior cost ½ Σ w r² at x (deltas from x₀), plus the hyperextension floors; into grad if given. */
function priorCost(s, x, grad = null) {
  const n = x.length;
  if (grad) grad.fill(0);
  let cost = 0;
  for (const { coeffs, weight } of s.priors) {
    let r = 0;
    for (let i = 0; i < n; i++) r += coeffs[i] * (x[i] - s.x0[i]);
    cost += 0.5 * weight * r * r;
    if (grad) for (let i = 0; i < n; i++) grad[i] += weight * r * coeffs[i];
  }
  for (const { i, floor } of s.floors) {
    const under = floor - x[i];
    if (under <= 0) continue;
    cost += 2 * under * under;
    if (grad) grad[i] -= 4 * under;
  }
  return cost;
}

const _tip = new THREE.Vector3();

/** Residual target − tip at x, with its component along `view` removed (when given). */
function residual(chain, s, x, target, view, out) {
  chainTip(chain, jointsOf(chain, s, x), _tip);
  out.subVectors(target, _tip);
  if (view) out.addScaledVector(view, -out.dot(view));
  return out;
}

/** Solve A y = b for a symmetric 3×3 A (row-major array of 9). */
function solve3(A, b, y) {
  const [a, b1, c, d, e, f, g, h, i] = A;
  const co0 = e * i - f * h;
  const co1 = f * g - d * i;
  const co2 = d * h - e * g;
  const det = a * co0 + b1 * co1 + c * co2;
  const inv = 1 / det;
  const m = [
    co0, c * h - b1 * i, b1 * f - c * e,
    co1, a * i - c * g, c * d - a * f,
    co2, b1 * g - a * h, a * e - b1 * d,
  ];
  for (let r = 0; r < 3; r++) y[r] = (m[r * 3] * b[0] + m[r * 3 + 1] * b[1] + m[r * 3 + 2] * b[2]) * inv;
  return y;
}

/** J Jᵀ + λ² I over the free variables (row-major 3×3, into A). */
function gram(J, free, lambda, A) {
  A.fill(0);
  for (let i = 0; i < J.length; i++) {
    if (!free[i]) continue;
    const j = J[i];
    A[0] += j.x * j.x;
    A[1] += j.x * j.y;
    A[2] += j.x * j.z;
    A[4] += j.y * j.y;
    A[5] += j.y * j.z;
    A[8] += j.z * j.z;
  }
  A[3] = A[1];
  A[6] = A[2];
  A[7] = A[5];
  const l2 = lambda * lambda;
  A[0] += l2;
  A[4] += l2;
  A[8] += l2;
  return A;
}

/**
 * Damped least squares from x (modified in place) toward `target`. The task step is damped by λ,
 * which shrinks with the error (Levenberg–Marquardt-like: careful far away and near singular
 * directions, fast at the end); the priors' step is projected into the task's null space with an
 * almost undamped projector, so it never pulls the tip off the target; a step that would leave the
 * tip farther is halved. Returns the final error.
 */
function descend(chain, s, x, target, view) {
  const n = x.length;
  const J = Array.from({ length: n }, () => new THREE.Vector3());
  const e = new THREE.Vector3();
  const grad = new Array(n).fill(0);
  const dx = new Array(n).fill(0);
  const free = new Array(n).fill(true);
  const y = [0, 0, 0];
  const yz = [0, 0, 0];
  const A = new Array(9);
  const N = new Array(9);
  const probe = x.slice();
  const trial = x.slice();
  const eTrial = new THREE.Vector3();
  let error = residual(chain, s, x, target, view, e).length();
  for (let iteration = 0; iteration < MAX_ITERATIONS; iteration++) {
    // Jacobian of the (projected) tip, forward differences: J_i = ∂tip/∂x_i (u per degree).
    for (let i = 0; i < n; i++) probe[i] = x[i];
    for (let i = 0; i < n; i++) {
      probe[i] = x[i] + H;
      residual(chain, s, probe, target, view, J[i]).sub(e).multiplyScalar(-1 / H);
      probe[i] = x[i];
    }
    priorCost(s, x, grad);
    const lambda = clamp(LAMBDA_PER_U * error, LAMBDA_MIN, LAMBDA);
    free.fill(true);
    // Clamping loop: a variable at a limit that the step pushes further out sits this step out.
    for (let pass = 0; pass <= n; pass++) {
      // Task: Jᵀ (J Jᵀ + λ²)⁻¹ e. Priors: z − Jᵀ (J Jᵀ + ε²)⁻¹ J z, z = −gain · ∇prior.
      solve3(gram(J, free, lambda, A), [e.x, e.y, e.z], y);
      let zx = 0;
      let zy = 0;
      let zz = 0;
      for (let i = 0; i < n; i++) {
        if (!free[i]) continue;
        const z = -PRIOR_GAIN * grad[i];
        zx += J[i].x * z;
        zy += J[i].y * z;
        zz += J[i].z * z;
      }
      solve3(gram(J, free, NULL_DAMPING, N), [zx, zy, zz], yz);
      for (let i = 0; i < n; i++) {
        if (!free[i]) {
          dx[i] = 0;
          continue;
        }
        const j = J[i];
        const task = j.x * y[0] + j.y * y[1] + j.z * y[2];
        const back = j.x * yz[0] + j.y * yz[1] + j.z * yz[2];
        dx[i] = task - PRIOR_GAIN * grad[i] - back;
      }
      // Cap the step, then freeze any variable it would push past a limit it is already at.
      let largest = 0;
      for (let i = 0; i < n; i++) largest = Math.max(largest, Math.abs(dx[i]));
      if (largest > MAX_STEP) for (let i = 0; i < n; i++) dx[i] *= MAX_STEP / largest;
      let frozen = false;
      chain.vars.forEach(({ limits: [lo, hi] }, i) => {
        if (!free[i]) return;
        if ((x[i] <= lo + 1e-9 && dx[i] < 0) || (x[i] >= hi - 1e-9 && dx[i] > 0)) {
          free[i] = false;
          frozen = true;
        }
      });
      if (!frozen) break;
    }
    // Backtrack: halve a step that leaves the tip farther (a curved chain, a limit hit midway);
    // if none helps, try the task's step alone (without the priors) before giving up.
    let trialError = Infinity;
    for (const withPriors of [true, false]) {
      if (!withPriors) {
        for (let i = 0; i < n; i++) {
          if (!free[i]) continue;
          const j = J[i];
          dx[i] = j.x * y[0] + j.y * y[1] + j.z * y[2];
        }
      }
      let scale = 1;
      for (let tries = 0; tries < 6; tries++, scale *= 0.5) {
        chain.vars.forEach(({ limits: [lo, hi] }, i) => {
          trial[i] = clamp(x[i] + dx[i] * scale, lo, hi);
        });
        trialError = residual(chain, s, trial, target, view, eTrial).length();
        if (trialError <= error + 1e-7) break;
      }
      if (trialError <= error + 1e-7) break;
    }
    if (trialError > error + 1e-7) break; // no step helps: a local minimum (or out of reach)
    let moved = 0;
    for (let i = 0; i < n; i++) {
      moved = Math.max(moved, Math.abs(trial[i] - x[i]));
      x[i] = trial[i];
    }
    e.copy(eTrial);
    error = trialError;
    if (error < TOLERANCE && moved < STEP_TOL * 100) break;
    if (moved < STEP_TOL) break;
  }
  return error;
}

/**
 * Move `chain`'s tip to `target` (hand frame) from the pose `start` (its joints at the grab).
 * `view` (unit, hand frame): the camera's direction; the tip then only has to be under the target
 * as seen along it. `warm`: the variables of the previous solve of this grab (continuity during a
 * drag). Returns { joints (the chain's written joints, as full triples), x, error }.
 * Deterministic; every variable stays inside JOINT_LIMITS.
 */
export function solveTip(chain, start, target, { view = null, warm = null } = {}) {
  const s = setup(chain, start);
  const thumb = chain.digit === 'thumb';
  const flexes = thumb ? [0, 3, 4] : [0, 2];
  const fresh = !warm;
  const limited = (x) => x.map((v, i) => clamp(v, ...chain.vars[i].limits));
  const run = (x) => {
    const error = descend(chain, s, x, target, view);
    // Among starts that reach the target alike: the least un-flexing from the grab (curling
    // toward the palm reads as a hand; straightening back past where it was does not), then the
    // priors.
    let unflex = 0;
    for (const i of flexes) unflex += Math.max(0, s.x0[i] - x[i]) ** 2;
    return { x, error, rank: unflex + RANK_PRIORS * priorCost(s, x) };
  };
  /** Kept when it ends clearly closer; a fresh solve (no branch yet) also takes an equal, better-ranked one. */
  const better = (r, best) => r.error < best.error - SEED_BAND || (fresh && r.error <= best.error + SEED_BAND && r.rank < best.rank - 1e-6);
  const from = limited(warm ?? s.x0);
  let best = run(from.slice());
  // Other starts. The pose curled a little — out of the straight finger's singular front view,
  // and the curl's branch rather than a hyperextension's — on a fresh solve (the first of a drag:
  // it picks the branch the drag then keeps) or while the target is missed. Then, while still
  // missed, a few canonical shapes of the digit, out of the local minima of a chain folded the
  // other way.
  const curled = from.slice();
  for (const i of flexes) curled[i] += CURL_SEED;
  const seeds = [curled, ...SEEDS[thumb ? 'thumb' : 'finger'].map((seed) => seed.map((v, i) => v ?? from[i]))];
  if (fresh && !thumb) for (const spread of SEED_SPREADS) seeds.push(...SEEDS.finger.map(([mcp, , pip]) => [mcp, spread, pip]));
  for (const [k, seed] of seeds.entries()) {
    if (best.error <= TOLERANCE && (k > 0 || !fresh)) break;
    const r = run(limited(seed));
    if (better(r, best)) best = r;
  }
  const joints = jointsOf(chain, s, best.x);
  return {
    joints: Object.fromEntries(chain.writes.map((name) => [name, [...joints[name]]])),
    x: best.x,
    error: best.error,
  };
}
