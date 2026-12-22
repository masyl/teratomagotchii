/**
 * Named easings for emote keys and ink overlays: f(u) on u ∈ [0, 1], f(0) = 0, f(1) = 1.
 * Back/overshoot curves pass 1 and come back; 'hold' is a step (the value jumps at the key).
 */

const clamp01 = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u);

/** CSS cubic-bezier(x1, y1, x2, y2) as a function of u (solved for x by Newton, then bisection). */
export function cubicBezier(x1, y1, x2, y2) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const x = (s) => ((ax * s + bx) * s + cx) * s;
  const dx = (s) => (3 * ax * s + 2 * bx) * s + cx;
  const y = (s) => ((ay * s + by) * s + cy) * s;
  return (u) => {
    if (u <= 0) return 0;
    if (u >= 1) return 1;
    let s = u;
    for (let i = 0; i < 6; i++) {
      const err = x(s) - u;
      if (Math.abs(err) < 1e-6) return y(s);
      const d = dx(s);
      if (Math.abs(d) < 1e-6) break;
      s -= err / d;
    }
    let lo = 0;
    let hi = 1;
    s = u;
    for (let i = 0; i < 30; i++) {
      if (x(s) < u) lo = s;
      else hi = s;
      s = (lo + hi) / 2;
    }
    return y(s);
  };
}

const backOut = (s) => (u) => {
  const v = clamp01(u) - 1;
  return 1 + (s + 1) * v * v * v + s * v * v;
};

export const EASINGS = {
  linear: (u) => clamp01(u),
  hold: (u) => (u >= 1 ? 1 : 0),
  sine: (u) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(u)),
  sineIn: (u) => 1 - Math.cos((Math.PI / 2) * clamp01(u)),
  sineOut: (u) => Math.sin((Math.PI / 2) * clamp01(u)),
  quadIn: (u) => clamp01(u) ** 2,
  quadOut: (u) => 1 - (1 - clamp01(u)) ** 2,
  cubicIn: (u) => clamp01(u) ** 3,
  cubicOut: (u) => 1 - (1 - clamp01(u)) ** 3,
  cubicInOut: (u) => {
    const v = clamp01(u);
    return v < 0.5 ? 4 * v * v * v : 1 - (-2 * v + 2) ** 3 / 2;
  },
  expoIn: (u) => (u <= 0 ? 0 : u >= 1 ? 1 : 2 ** (10 * u - 10)),
  expoOut: (u) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 - 2 ** (-10 * u)),
  /** Releases: snap, flick, a jab leaving the hand. */
  snap: cubicBezier(0.2, 0, 0, 1),
  /** Passes the key by about 10 % and settles (easeOutBack). */
  overshoot: backOut(1.70158),
  backOut: backOut(1.70158),
  /** A small dip backward built into one segment (easeInBack). */
  anticipate: cubicBezier(0.36, 0, 0.66, -0.56),
};

/** Easing by name, cubic-bezier array, or function; unknown names fall back to sine. */
export function easing(ease) {
  if (typeof ease === 'function') return ease;
  if (Array.isArray(ease)) return cubicBezier(...ease);
  const m = typeof ease === 'string' && /^back\(([\d.]+)\)$/.exec(ease);
  if (m) return backOut(Number(m[1]));
  return EASINGS[ease] ?? EASINGS.sine;
}
