/**
 * The 1€ filter (Casiez, Roussel, Vogel, CHI 2012, https://gery.casiez.net/1euro/): a low-pass
 * whose cutoff rises with speed, so a still hand stops jittering and a fast one does not lag.
 * Tuning: beta 0, lower minCutoff until a still hand is quiet, then raise beta until fast moves
 * stop lagging.
 */

const alpha = (cutoff, dt) => 1 / (1 + 1 / (2 * Math.PI * cutoff * dt));

export class OneEuroFilter {
  /** minCutoff and dCutoff in Hz; beta per unit of speed (units of x per second). */
  constructor({ minCutoff = 1, beta = 0, dCutoff = 1 } = {}) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.reset();
  }

  reset() {
    this.x = null;
    this.dx = 0;
    this.t = null;
  }

  /** The filtered value of sample `x` taken at `t` seconds (t must increase; a repeat is ignored). */
  filter(x, t) {
    if (this.x === null) {
      this.x = x;
      this.t = t;
      return x;
    }
    const dt = t - this.t;
    if (!(dt > 0)) return this.x;
    this.t = t;
    this.dx += alpha(this.dCutoff, dt) * ((x - this.x) / dt - this.dx);
    this.x += alpha(this.minCutoff + this.beta * Math.abs(this.dx), dt) * (x - this.x);
    return this.x;
  }
}

/**
 * One 1€ filter per coordinate of a list of points ({ x, y, z }), e.g. the 21 hand landmarks.
 * Defaults are for MediaPipe world landmarks in metres (a hand is ~0.09 m from wrist to knuckles).
 */
export class PointSmoother {
  constructor(count, options = { minCutoff: 0.7, beta: 12, dCutoff: 1 }) {
    this.filters = Array.from({ length: count * 3 }, () => new OneEuroFilter(options));
  }

  reset() {
    for (const f of this.filters) f.reset();
  }

  /** Filtered copies of `points` at `t` seconds, written into `out` (plain { x, y, z } objects). */
  smooth(points, t, out = []) {
    const f = this.filters;
    points.forEach((p, i) => {
      const o = (out[i] ??= { x: 0, y: 0, z: 0 });
      o.x = f[i * 3].filter(p.x, t);
      o.y = f[i * 3 + 1].filter(p.y, t);
      o.z = f[i * 3 + 2].filter(p.z, t);
    });
    out.length = points.length;
    return out;
  }
}
