/**
 * Shape: the hand's postural synergies as a few named parameters ↔ joint angles
 * (docs/research/improvements/08-control-methods.md §3.3). Pure math over a pose's joints
 * ({ name: [flex, spread, twist] } in degrees); no THREE, no DOM, runs in node.
 *
 * Parameters (`ShapeParams`):
 *   fingers.<index|middle|ring|pinky>:
 *     curl     0 … 1.18   MCP 90c (+ knuckle), PIP 98c, DIP from tuck; ring/pinky metacarpals cup 10c², 12c²;
 *                         past half a curl the spread is drawn toward the fist's fan (−1.5 × bind splay)
 *     tuck     −1 … 1     DIP / PIP: 0.5 (rolled) … 0.14 (tucked, the fist family) as the curl closes;
 *                         below 0 rolls deeper (0.5 + 0.4 |t|: −0.4 is the anatomical ⅔)
 *     knuckle  degrees    added to the MCP flex only: bent at the knuckle, straight beyond (or a hook)
 *     spread   degrees    added to the MCP spread, over the fan
 *   fan      −1.5 … 2     MCP spreads = fan × bind splay (8, 2, −5, −12): −1 closes the fingers, 1.5 splays
 *   cup      0 … 1        ring and pinky metacarpals flexed beyond what the curls give
 *   thumb.oppose −1 … 1   −1 across the palm (CMC spread −60, flexed in) … 0 bind … 1 out (spread +55)
 *   thumb.bend   …        CMC flex 45b, MCP 40b, IP 53b (IP ≈ 1.33 × MCP); the CMC twist follows its
 *                         flex (−1.5 × flex, to −70: opposition is one motion)
 *
 * Writes are deltas from the grab: applyShape(D₀, P₀, P) = D₀ + f(P) − f(P₀), clamped where it
 * changed, so detail the model cannot describe (twists, odd spreads) is kept and a gesture moved
 * back to its start gives D₀ exactly. fitShape(D) reads parameters back from any pose.
 *
 * Opening a finger (its curl below P₀'s: withCurl, Grasp opening) lets go of what the curl
 * explained, so Curl 0 straightens it into the hand's fan, never bent back or splayed: the
 * knuckle fades with the curl (a negative one, a hook or a hyperextension, all the way; a bend
 * as far as the curl explained the MCP flex, so a finger bent only at the knuckle stays so), the
 * spread offset as far as the fist's pull goes, and applyShape fades the finger's own residual
 * (D₀ − f(P₀)) the same way: its flexes with the curl, its MCP spread with the pull.
 */
import { BONE_MAP, FINGERS, FINGER_SPECS } from '../rig/spec.js';

/** Slider ranges ([min, max]) and steps of every parameter. */
export const SHAPE_RANGES = {
  curl: [0, 1.18],
  tuck: [-1, 1],
  knuckle: [-110, 100],
  spread: [-25, 25],
  fan: [-1.5, 2],
  cup: [0, 1],
  grasp: [0, 1],
  oppose: [-1, 1],
  bend: [-0.25, 1.5],
};

/** Joints Shape drives (every joint): ring/pinky metacarpals, the finger chains and the thumb. */
export const SHAPE_JOINTS = [
  'thumb_cmc', 'thumb_mcp', 'thumb_ip',
  ...FINGERS.flatMap((f) => [`${f}_cmc`, `${f}_mcp`, `${f}_pip`, `${f}_dip`]),
];

const MCP_PER_CURL = 90;
const PIP_PER_CURL = 98;
/** Metacarpal cupping from the curl (× c²) and from Cup (× cup), degrees of CMC flex. */
const CUP_CURL = { index: 0, middle: 0, ring: 10, pinky: 12 };
const CUP_MAX = { index: 0, middle: 0, ring: 14, pinky: 18 };
/** The fist's fan: a fully curled finger's spread is drawn to this × its bind splay. */
const FIST_FAN = -1.5;
/** Thumb: CMC spread per unit of oppose (out, across), CMC flex added by opposing, per unit of bend. */
const THUMB_OUT = 55;
const THUMB_ACROSS = 60;
const THUMB_OPPOSE_FLEX = 20;
const THUMB_BEND = { cmc: 45, mcp: 40, ip: 53 };
const THUMB_TWIST_PER_FLEX = -1.5;
const THUMB_TWIST_MIN = -70;
/** Below this |PIP| (degrees) the tuck is not read from a pose (DIP / PIP means nothing). */
const TUCK_MIN_PIP = 8;

/**
 * The fist as Shape parameters: Grasp closes toward it. Curls average exactly 1 with the pinky
 * leading and the index lagging, tucked; the thumb across the curled fingers (the Fist pose's).
 */
export const GRASP_CLOSED = {
  curl: { index: 0.95, middle: 0.98, ring: 1.02, pinky: 1.05 },
  tuck: 0.95,
  oppose: -0.5,
  bend: 0.78,
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const clampTo = (v, [lo, hi]) => clamp(v, lo, hi);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** DIP / PIP for a tuck at a curl. */
export function dipRatio(tuck, curl) {
  return tuck >= 0 ? 0.5 - 0.36 * tuck * smoothstep(0.55, 1, curl) : 0.5 + 0.4 * -tuck;
}

/** How far a curl draws its finger's spread toward the fist's fan (0 … 1). */
const fistPull = (curl) => smoothstep(0.5, 1, curl);

/**
 * A finger opened from curl `from` to `c` < from: the fractions of its flex detail and of its
 * spread detail it keeps — flex with the curl, spread as far as the fist's pull still holds
 * (the part of the spread the pull explained goes with it, so Curl 0 never splays a finger).
 */
function opened(from, c) {
  return { flex: c / from, spread: 1 - fistPull(from) + fistPull(c) };
}

/** Finger `f` of `p` set to curl `c` from `from` (its curl before): opening fades its detail. */
function setCurl(p, f, c, from) {
  const finger = p.fingers[f];
  finger.curl = c;
  if (!(c < from)) return;
  const o = opened(from, c);
  // The knuckle's share of the MCP flex the curl explained goes with the curl: all of a negative
  // one (a hook, a hyperextension: Curl 0 never bends the finger back), little of a bend at the
  // knuckle with hardly any curl (that finger stays bent there, straight beyond).
  const k = finger.knuckle;
  const share = k <= 0 ? 1 : (MCP_PER_CURL * from) / (MCP_PER_CURL * from + k);
  finger.knuckle = k * (1 - share * (1 - o.flex));
  finger.spread *= o.spread;
}

/**
 * A copy of `p0` with finger `f`'s curl at `c` (the Curl slider): closing keeps the rest of the
 * finger; opening fades its knuckle and its fist-pull spread with the curl (see the top).
 */
export function withCurl(p0, f, c) {
  const p = cloneShape(p0);
  setCurl(p, f, c, p0.fingers[f].curl);
  return p;
}

/** The neutral parameters: the bind pose. */
export function neutralShape() {
  return {
    fingers: Object.fromEntries(FINGERS.map((f) => [f, { curl: 0, tuck: 0, knuckle: 0, spread: 0 }])),
    fan: 0,
    cup: 0,
    thumb: { oppose: 0, bend: 0 },
  };
}

export function cloneShape(p) {
  return {
    fingers: Object.fromEntries(FINGERS.map((f) => [f, { ...p.fingers[f] }])),
    fan: p.fan,
    cup: p.cup,
    thumb: { ...p.thumb },
  };
}

/**
 * f(P): the joint angles of parameters `p` for every SHAPE_JOINTS joint (channels the model does
 * not drive are 0). Into `out` ({ name: [flex, spread, twist] }).
 */
export function shapeToAngles(p, out = {}) {
  for (const f of FINGERS) {
    const { curl: c, tuck, knuckle, spread } = p.fingers[f];
    const pip = PIP_PER_CURL * c;
    const pull = fistPull(c);
    const splay = FINGER_SPECS[f].splay;
    set(out, `${f}_cmc`, CUP_CURL[f] * c * c + CUP_MAX[f] * p.cup, 0, 0);
    set(out, `${f}_mcp`, MCP_PER_CURL * c + knuckle, splay * lerp(p.fan, FIST_FAN, pull) + spread, 0);
    set(out, `${f}_pip`, pip, 0, 0);
    set(out, `${f}_dip`, pip * dipRatio(tuck, c), 0, 0);
  }
  const { oppose: o, bend: b } = p.thumb;
  const flex = THUMB_BEND.cmc * b + THUMB_OPPOSE_FLEX * Math.max(0, -o);
  const twist = Math.max(THUMB_TWIST_MIN, THUMB_TWIST_PER_FLEX * Math.max(0, flex));
  set(out, 'thumb_cmc', flex, o >= 0 ? THUMB_OUT * o : THUMB_ACROSS * o, twist);
  set(out, 'thumb_mcp', THUMB_BEND.mcp * b, 0, 0);
  set(out, 'thumb_ip', THUMB_BEND.ip * b, 0, 0);
  return out;
}

function set(out, name, flex, spread, twist) {
  const a = (out[name] ??= [0, 0, 0]);
  a[0] = flex;
  a[1] = spread;
  a[2] = twist;
}

/** The angles of `joints` (missing joints at bind). */
const angles = (joints, name) => joints[name] ?? [0, 0, 0];

/**
 * Read Shape parameters back from a pose's joints (the inverse of shapeToAngles where it is
 * defined; every value inside SHAPE_RANGES). Curl comes from the PIP, Knuckle from what is left of
 * the MCP, Tuck from DIP / PIP, Fan by least squares over the four spreads (the rest per finger),
 * Cup from the ring and pinky metacarpals, Oppose from the thumb's CMC spread and Bend by least
 * squares over its three flexes. `hint` (parameters) keeps a tuck that a straight finger cannot show.
 */
export function fitShape(joints, hint = null) {
  const p = neutralShape();
  const R = SHAPE_RANGES;
  for (const f of FINGERS) {
    const mcp = angles(joints, `${f}_mcp`)[0];
    const pip = angles(joints, `${f}_pip`)[0];
    const dip = angles(joints, `${f}_dip`)[0];
    const c = clampTo(pip / PIP_PER_CURL, R.curl);
    const finger = p.fingers[f];
    finger.curl = c;
    finger.knuckle = clampTo(mcp - MCP_PER_CURL * c, R.knuckle);
    finger.tuck = fitTuck(dip, pip, c, hint?.fingers[f].tuck ?? 0);
  }
  // Fan: spread_f − FIST_FAN·splay·pull = fan·splay·(1 − pull) + offset_f; least squares for fan
  // (a little pulled to 0, so a fist, whose fan shows nowhere, reads 0), offsets take the rest.
  let ab = 0;
  let aa = 1;
  const rows = FINGERS.map((f) => {
    const splay = FINGER_SPECS[f].splay;
    const pull = fistPull(p.fingers[f].curl);
    const a = splay * (1 - pull);
    const b = angles(joints, `${f}_mcp`)[1] - FIST_FAN * splay * pull;
    ab += a * b;
    aa += a * a;
    return { f, a, b };
  });
  p.fan = clampTo(ab / aa, R.fan);
  for (const { f, a, b } of rows) p.fingers[f].spread = clampTo(b - p.fan * a, R.spread);
  // Cup: what the ring and pinky metacarpals flex beyond their curls' cupping.
  const left = (f) => angles(joints, `${f}_cmc`)[0] - CUP_CURL[f] * p.fingers[f].curl ** 2;
  p.cup = clampTo((CUP_MAX.ring * left('ring') + CUP_MAX.pinky * left('pinky')) / (CUP_MAX.ring ** 2 + CUP_MAX.pinky ** 2), R.cup);
  // Thumb.
  const [cmcFlex, cmcSpread] = angles(joints, 'thumb_cmc');
  const o = clampTo(cmcSpread >= 0 ? cmcSpread / THUMB_OUT : cmcSpread / THUMB_ACROSS, R.oppose);
  const k = THUMB_BEND;
  const flexLeft = cmcFlex - THUMB_OPPOSE_FLEX * Math.max(0, -o);
  const bend = (k.cmc * flexLeft + k.mcp * angles(joints, 'thumb_mcp')[0] + k.ip * angles(joints, 'thumb_ip')[0]) / (k.cmc ** 2 + k.mcp ** 2 + k.ip ** 2);
  p.thumb.oppose = o;
  p.thumb.bend = clampTo(bend, R.bend);
  return p;
}

/** Tuck from DIP / PIP at curl c; `keep` when the pose cannot show one (a straight finger, a mid curl). */
function fitTuck(dip, pip, c, keep) {
  if (Math.abs(pip) < TUCK_MIN_PIP) return keep;
  const ratio = dip / pip;
  if (ratio >= 0.5) return clamp(-(ratio - 0.5) / 0.4, -1, 0);
  const reach = 0.36 * smoothstep(0.55, 1, c);
  return reach > 1e-3 ? clamp((0.5 - ratio) / reach, 0, 1) : clamp(keep, 0, 1);
}

const _a0 = {};
const _a1 = {};

/** Per joint of an opened finger, the fraction of D₀'s residual kept on [flex, spread]. */
const _keep = {};

/**
 * D₀ + f(P) − f(P₀) for every SHAPE_JOINTS joint, into `out`: a channel the move changed is clamped
 * to its JOINT_LIMITS, an unchanged one is D₀'s exactly (bit for bit, even outside the limits).
 * A finger P opens (curl below P₀'s) also lets go of D₀'s residual (D₀ − f(P₀)): its MCP, PIP and
 * DIP flex with the curl, its MCP spread with the fist's pull, so at curl 0 it is f(P)'s straight
 * finger. `base` is D₀'s joints ({ name: [f, s, t] }, missing at bind). Returns out.
 */
export function applyShape(base, p0, p, out = {}) {
  shapeToAngles(p0, _a0);
  shapeToAngles(p, _a1);
  for (const f of FINGERS) {
    const from = p0.fingers[f].curl;
    const c = p.fingers[f].curl;
    const o = c < from ? opened(from, c) : null;
    _keep[`${f}_mcp`] = o && [o.flex, o.spread];
    _keep[`${f}_pip`] = _keep[`${f}_dip`] = o && [o.flex, 1];
  }
  for (const name of SHAPE_JOINTS) {
    const from = angles(base, name);
    const limits = BONE_MAP.get(name).limits;
    const to = (out[name] ??= [0, 0, 0]);
    const keep = _keep[name];
    for (let i = 0; i < 3; i++) {
      let d = _a1[name][i] - _a0[name][i];
      if (keep && i < 2 && keep[i] !== 1) d -= (1 - keep[i]) * (from[i] - _a0[name][i]);
      to[i] = d === 0 ? from[i] : clampTo(from[i] + d, limits[i]);
    }
  }
  return out;
}

/** Grasp shown for parameters: the mean curl of the four fingers, 0 … 1. */
export function graspOf(p) {
  return clampTo(FINGERS.reduce((sum, f) => sum + p.fingers[f].curl, 0) / FINGERS.length, SHAPE_RANGES.grasp);
}

/**
 * Parameters with the whole hand closed to grasp `g` from `p0`, whose grasp is `g0` (graspOf(p0)
 * by default; a slider passes the value it shows, snapped to its step). Closing moves every curl,
 * tuck and knuckle toward the fist (GRASP_CLOSED) and the thumb across it, all by the same
 * fraction of the way left; opening scales the curls and the thumb's bend down toward 0 (each
 * finger opened as withCurl opens it: Grasp 0 straightens them). At g = g0 it is p0 exactly.
 * Since GRASP_CLOSED's curls average 1, graspOf of the result is g (for g0 = graspOf(p0)).
 */
export function graspShape(p0, g, g0 = graspOf(p0)) {
  const p = cloneShape(p0);
  const C = GRASP_CLOSED;
  if (g > g0 && g0 < 1) {
    const u = clamp((g - g0) / (1 - g0), 0, 1);
    for (const f of FINGERS) {
      const finger = p.fingers[f];
      finger.curl = lerp(finger.curl, C.curl[f], u);
      finger.tuck = lerp(finger.tuck, C.tuck, u);
      finger.knuckle = lerp(finger.knuckle, 0, u);
    }
    p.thumb.oppose = lerp(p.thumb.oppose, C.oppose, u);
    p.thumb.bend = lerp(p.thumb.bend, C.bend, u);
  } else if (g < g0 && g0 > 0) {
    const v = clamp(g / g0, 0, 1);
    for (const f of FINGERS) setCurl(p, f, p.fingers[f].curl * v, p.fingers[f].curl);
    p.thumb.bend *= v;
  }
  return p;
}

/**
 * Largest flex error (degrees) of the model on one finger of `joints`: f(fit(D)) against D for the
 * MCP, PIP and DIP flexes. The library check of the research doc (§1.2).
 */
export function fingerFitError(joints, finger) {
  const p = fitShape(joints);
  const a = shapeToAngles(p);
  return Math.max(...['mcp', 'pip', 'dip'].map((j) => Math.abs(a[`${finger}_${j}`][0] - angles(joints, `${finger}_${j}`)[0])));
}
