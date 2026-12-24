/**
 * Gotchii's globe (docs/BODY.md part 2): places on it, and small vector maths. Pure: no three.js, no DOM.
 * A place is `[azimuth, elevation]` in degrees, as `direction()` of src/gotchii/shape.js has it: azimuth 0 is the player's side,
 * + to the player's right; elevation + is up. A `dir` is the same as a unit vector `[x, y, z]`: +X right, +Y up, +Z to the player.
 */

/** Radius of the ball he is made of, cm: his volume is that of this ball, whatever his shape. */
export const RADIUS = 7;
export const VOLUME = (4 / 3) * Math.PI * RADIUS ** 3;
export const DEG = Math.PI / 180;

export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);
/** 0 at `from`, 1 at `to`, flat at both. */
export const ramp = (from, to, v) => smooth(clamp((v - from) / (to - from)));

export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** a + b·k */
export const along = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const times = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const length = (a) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a) => {
  const l = length(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
/** The angle between two unit vectors, rad. */
export const angle = (a, b) => Math.atan2(length(cross(a, b)), dot(a, b));

/** A place → its unit vector. */
export function dirOf([azimuth, elevation]) {
  const [a, e] = [azimuth * DEG, elevation * DEG];
  return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
}
/** A direction → its place. */
export function placeOf(dir) {
  const [x, y, z] = unit(dir);
  return [Math.atan2(x, z) / DEG, Math.asin(clamp(y, -1, 1)) / DEG];
}

/**
 * The two directions along the globe at `dir`: `east` (to where the azimuth grows) and `north` (up), turned by `turn` degrees,
 * against the clock as seen from outside. At the two poles east is +X.
 */
export function frameAt(dir, turn = 0) {
  let east = [dir[2], 0, -dir[0]];
  east = length(east) < 1e-6 ? [1, 0, 0] : unit(east);
  const north = cross(dir, east);
  const [c, s] = [Math.cos(turn * DEG), Math.sin(turn * DEG)];
  return { east: along(times(east, c), north, s), north: along(times(north, c), east, -s) };
}

/** The place `cm` away on the resting ball from `dir`, toward `heading` degrees (0 east, 90 north). */
export function walk(dir, heading, cm) {
  const { east } = frameAt(dir, heading);
  return along(times(dir, Math.cos(cm / RADIUS)), east, Math.sin(cm / RADIUS));
}

/** A ball of `20 × n²` triangles, all about the same size → { dirs: [[x, y, z], …], index: [a, b, c, …] } */
export function ball(n) {
  const g = (1 + Math.sqrt(5)) / 2;
  const corners = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]].map(unit);
  const faces = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
  const dirs = [];
  const index = [];
  const known = new Map();
  const at = (v) => {
    const key = v.map((x) => Math.round(x * 1e6) + 0).join();
    if (!known.has(key)) known.set(key, dirs.push(v) - 1);
    return known.get(key);
  };
  for (let f = 0; f < faces.length; f += 3) {
    const [a, b, c] = [corners[faces[f]], corners[faces[f + 1]], corners[faces[f + 2]]];
    const row = [];
    for (let i = 0; i <= n; i++) {
      row.push([]);
      for (let j = 0; j <= n - i; j++) row[i].push(at(unit(along(along(times(a, (n - i - j) / n), b, i / n), c, j / n))));
    }
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n - i; j++) {
        index.push(row[i][j], row[i + 1][j], row[i][j + 1]);
        if (j < n - i - 1) index.push(row[i + 1][j], row[i + 1][j + 1], row[i][j + 1]);
      }
    }
  }
  return { dirs, index };
}
