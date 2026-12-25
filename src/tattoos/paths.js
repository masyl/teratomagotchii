/** The lines that the tattoos are drawn from (docs/TATTOOS.md part 5): Path2D from a few points on a sheet of 1000 × 1000. */

const mix = (a, b, t) => a + (b - a) * t;

/** One smooth line through points. A point is [x, y], or [x, y, 1] where the line has a corner. */
export function smooth(points, isClosed = true) {
  const path = new Path2D();
  const n = points.length;
  const at = (i) => (isClosed ? points[(i + n) % n] : points[Math.min(n - 1, Math.max(0, i))]);
  path.moveTo(points[0][0], points[0][1]);
  for (let i = 0; i < (isClosed ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = p1[2] ? [mix(p1[0], p2[0], 1 / 3), mix(p1[1], p2[1], 1 / 3)] : [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = p2[2] ? [mix(p2[0], p1[0], 1 / 3), mix(p2[1], p1[1], 1 / 3)] : [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    path.bezierCurveTo(...c1, ...c2, p2[0], p2[1]);
  }
  if (isClosed) path.closePath();
  return path;
}
/** The right half of something with two equal sides, from the top down → the whole of it. */
export const both = (half, x = 500) => smooth([...half, ...half.filter(([at]) => at !== x).reverse().map(([a, b, corner]) => [2 * x - a, b, corner])]);

export function oval(x, y, rx, ry = rx, turn = 0) {
  const path = new Path2D();
  path.ellipse(x, y, rx, ry, (turn * Math.PI) / 180, 0, 7);
  return path;
}
/** Straight sides, corners rounded by r. */
export function poly(points, r = 0) {
  const path = new Path2D();
  const [first, last] = [points[0], points.at(-1)];
  path.moveTo(mix(last[0], first[0], 0.5), mix(last[1], first[1], 0.5));
  points.forEach(([x, y], i) => path.arcTo(x, y, ...points[(i + 1) % points.length].slice(0, 2), r));
  path.closePath();
  return path;
}
export const box = (x, y, w, h, r = 0) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], r);
export function star(x, y, out, into, points = 5, turn = -90, r = 0) {
  return poly(Array.from({ length: points * 2 }, (_, i) => {
    const [way, far] = [((turn + (i * 180) / points) * Math.PI) / 180, i % 2 ? into : out];
    return [x + Math.cos(way) * far, y + Math.sin(way) * far];
  }), r);
}

/** Points on the smooth line through some points, close together. */
function along(points, isClosed, step = 12) {
  const n = points.length;
  const at = (i) => (isClosed ? points[(i + n) % n] : points[Math.min(n - 1, Math.max(0, i))]);
  const out = [];
  for (let i = 0; i < (isClosed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const parts = Math.max(3, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let k = 0; k < parts; k++) {
      const t = k / parts;
      const on = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
      out.push([on(0), on(1)]);
    }
  }
  if (!isClosed) out.push(points.at(-1).slice(0, 2));
  return out;
}
/** A band along points: an arm, a tail, a stroke of the brush. wide: its width at equal steps from its beginning to its end. */
export function band(points, wide) {
  const line = along(points, false);
  const all = Array.isArray(wide) ? wide : [wide, wide];
  const sides = [[], []];
  line.forEach(([x, y], i) => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const t = (i / (line.length - 1)) * (all.length - 1);
    const k = Math.min(all.length - 2, Math.floor(t));
    const half = mix(all[k], all[k + 1], t - k) / 2;
    const [nx, ny] = [(-(b[1] - a[1]) / long) * half, ((b[0] - a[0]) / long) * half];
    sides[0].push([x + nx, y + ny]);
    sides[1].push([x - nx, y - ny]);
  });
  const path = new Path2D();
  [...sides[0], ...sides[1].reverse()].forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
  path.closePath();
  return path;
}
export function join(...paths) {
  const path = new Path2D();
  paths.forEach((each) => path.addPath(each));
  return path;
}
export const free = (text) => new Path2D(text);
