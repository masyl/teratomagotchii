export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

export const lerp = (a, b, t) => a + (b - a) * t;

/** Exponential approach of `current` to `target` at `lambda` 1/s; the same at any frame rate. */
export const damp = (current, target, lambda, dt) => target + (current - target) * Math.exp(-lambda * dt);

/** Longest integration step of springStep, s. */
const MAX_STEP = 1 / 120;

/**
 * One frame of a damped spring on `s = { x, v }` (changed in place, returned).
 * `frequency` in Hz; `damping` 1 = critical, below 1 it overshoots.
 */
export function springStep(s, target, { frequency = 3, damping = 0.5 } = {}, dt) {
  const n = Math.ceil(dt / MAX_STEP);
  const h = n ? dt / n : 0;
  const w = 2 * Math.PI * frequency;
  for (let i = 0; i < n; i++) {
    s.v += (w * w * (target - s.x) - 2 * damping * w * s.v) * h;
    s.x += s.v * h;
  }
  return s;
}
