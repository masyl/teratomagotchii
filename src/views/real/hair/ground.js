import { RADIUS, along, unit } from '../../../body/globe.js';

/**
 * The skin round a place as a sheet that a hair can be laid on: `x` cm across and `y` cm up on the resting ball → where that is on him, and which way is out.
 * Holes are covered (a hair goes over a mouth, not into it), lids and gums stand up. Pure: no three.js.
 */

/** A spot of the sheet: position, normal, and how the position moves with x and with y. */
export const spotOf = () => new Float32Array(12);

/** The unit random numbers of a word and a seed: the same on every machine. */
export function randomOf(seed, word = '') {
  let a = seed >>> 0;
  for (const c of word) a = Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** So deep every hole is covered, %. */
const SEALED = 0.002;
function gridOf({ dir, across, up }, reach, step, least) {
  const n = Math.min(140, Math.max(least, Math.ceil((2 * reach) / step))) + 1;
  const d = (2 * reach) / (n - 1);
  const dirs = new Float32Array(n * n * 3);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) dirs.set(unit(along(along(dir, across, (i * d - reach) / RADIUS), up, (j * d - reach) / RADIUS)), (j * n + i) * 3);
  return { n, d, dirs };
}
/** What a ground asks of the body, for body.told(): every spot with the holes covered, and then as the skin is. */
export function spotsOf(frame, reach, step, least) {
  const { dirs } = gridOf(frame, reach, step, least);
  const both = new Float32Array(dirs.length * 2);
  both.set(dirs.map((v) => v * (1 - SEALED / 100)));
  both.set(dirs, dirs.length);
  return both;
}

/** `frame`: { dir, across, up } on the globe. reach: cm to each side. step: between two spots of the sheet, cm; least: so many of them at least; told: as spotsOf() has them, what body.told() knows of them. */
export function createGround(body, { dir, across, up }, reach, step = 0.09, least = 12, told = null) {
  const { n, d, dirs } = gridOf({ dir, across, up }, reach, step, least);
  const sealed = told?.slice(0, dirs.length) ?? body.many(dirs, SEALED);
  // Only where a hole or a lid is, the skin is another one than that.
  const near = [];
  for (let i = 0; i < dirs.length; i += 3) if (body.caps.some(({ dir: d, cos }) => dirs[i] * d[0] + dirs[i + 1] * d[1] + dirs[i + 2] * d[2] > cos)) near.push(i / 3);
  const skin = told ? Float32Array.from(near.flatMap((i) => [0, 1, 2].map((a) => told[dirs.length + i * 3 + a]))) : body.many(Float32Array.from(near.flatMap((i) => [dirs[i * 3], dirs[i * 3 + 1], dirs[i * 3 + 2]])), 0);
  const sheet = new Float32Array(n * n * 12);
  /** Differences of `points` along the sheet and the normal from them, into the sheet. */
  const measure = (points) => {
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const [l, r, b, t] = [Math.max(0, i - 1), Math.min(n - 1, i + 1), Math.max(0, j - 1), Math.min(n - 1, j + 1)];
      const o = (j * n + i) * 12;
      for (let a = 0; a < 3; a++) {
        sheet[o + a] = points[(j * n + i) * 3 + a];
        sheet[o + 6 + a] = (points[(j * n + r) * 3 + a] - points[(j * n + l) * 3 + a]) / ((r - l) * d);
        sheet[o + 9 + a] = (points[(t * n + i) * 3 + a] - points[(b * n + i) * 3 + a]) / ((t - b) * d);
      }
      const [ax, ay, az, bx, by, bz] = [sheet[o + 6], sheet[o + 7], sheet[o + 8], sheet[o + 9], sheet[o + 10], sheet[o + 11]];
      const [x, y, z] = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
      const l1 = Math.sqrt(x * x + y * y + z * z) || 1;
      sheet[o + 3] = x / l1;
      sheet[o + 4] = y / l1;
      sheet[o + 5] = z / l1;
    }
  };
  measure(sealed);
  // How far lids and gums stand up over that, a little wider than they are and without an edge: a hair goes over them in one curve.
  let high = new Float32Array(n * n);
  near.forEach((i, k) => { for (let a = 0; a < 3; a++) high[i] += (skin[k * 3 + a] - sealed[i * 3 + a]) * sheet[i * 12 + 3 + a]; });
  /** How far the sheet is over the skin itself, in that wider rise. */
  const over = new Float32Array(n * n);
  if (high.some((v) => v > 0.01)) {
    const own = high;
    const round = (from, mix) => {
      const to = new Float32Array(n * n);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const near = [];
        for (let y = Math.max(0, j - 1); y <= Math.min(n - 1, j + 1); y++) for (let x = Math.max(0, i - 1); x <= Math.min(n - 1, i + 1); x++) near.push(from[y * n + x]);
        to[j * n + i] = mix(near);
      }
      return to;
    };
    for (let i = 0; i < 3; i++) high = round(high, (near) => Math.max(0, ...near));
    for (let i = 0; i < 4; i++) high = round(high, (near) => near.reduce((sum, v) => sum + v, 0) / near.length);
    for (let i = 0; i < n * n; i++) over[i] = high[i] - own[i];
    for (let i = 0; i < n * n; i++) for (let a = 0; a < 3; a++) sealed[i * 3 + a] += sheet[i * 12 + 3 + a] * high[i];
    measure(sealed);
  }
  return {
    reach, sheet, n,
    dirAt: (x, y) => unit(along(along(dir, across, x / RADIUS), up, y / RADIUS)),
    /** How far the sheet is over the skin there, cm: a root has to come down by that. */
    over(x, y) {
      const u = Math.min(n - 1.001, Math.max(0, (x + reach) / d));
      const v = Math.min(n - 1.001, Math.max(0, (y + reach) / d));
      const o = (v | 0) * n + (u | 0);
      const [fx, fy] = [u % 1, v % 1];
      return (over[o] * (1 - fx) + over[o + 1] * fx) * (1 - fy) + (over[o + n] * (1 - fx) + over[o + n + 1] * fx) * fy;
    },
    /** Into `out`, a spotOf(). */
    at(x, y, out) {
      const u = Math.min(n - 1.001, Math.max(0, (x + reach) / d));
      const v = Math.min(n - 1.001, Math.max(0, (y + reach) / d));
      const [i, j] = [u | 0, v | 0];
      const [fx, fy] = [u - i, v - j];
      const o = (j * n + i) * 12;
      const [w0, w1, w2, w3] = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy];
      for (let a = 0; a < 12; a++) out[a] = sheet[o + a] * w0 + sheet[o + 12 + a] * w1 + sheet[o + n * 12 + a] * w2 + sheet[o + n * 12 + 12 + a] * w3;
      const l = Math.hypot(out[3], out[4], out[5]) || 1;
      out[3] /= l;
      out[4] /= l;
      out[5] /= l;
      return out;
    },
  };
}
