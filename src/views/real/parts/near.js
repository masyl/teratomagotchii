import { RADIUS } from '../../../body/globe.js';

/**
 * The skin round a part, for all that is laid on it there (docs/BODY.md part 10, body-parts): thousands of spots are asked of a small sheet, whose knots are asked of the body once, when they
 * are needed, with a cubic between them: 0.01 mm beside body.at(), in a tenth of the time. x, y: cm on the resting ball, as body.beside() has them. Pure: no three.js.
 */

/** Between two knots, cm: on plain skin, and where a lip, a lid or a gum is about. */
const [PLAIN, FINE] = [0.12, 0.035];
/** Farther out than this, for a part of that size, the body itself is asked. */
const reachOf = (size) => 1.25 * size + 0.4;

const sheets = new WeakMap();
/** → (x, y) → { position, normal } */
export function nearOf(body, part) {
  if (!sheets.has(body)) sheets.set(body, new Map());
  const its = sheets.get(body);
  if (!its.has(part.id)) its.set(part.id, createNear(body, part));
  return its.get(part.id);
}

/** The sheet of a part as this body has it: how far it is between two knots, how many there are to a side, and how far the outermost ones are. */
function sheetOf(body, id) {
  const { size } = body.part(id);
  const middle = body.beside(id, 0, 0);
  const isPlain = !body.caps.some(({ dir, angle }) => Math.acos(Math.min(1, dir.reduce((sum, v, a) => sum + v * middle[a], 0))) < angle + (1.2 * size + 0.6) / RADIUS);
  const step = isPlain ? PLAIN : FINE;
  const n = 2 * Math.ceil(reachOf(size) / step) + 4;
  return { step, n, far: ((n - 1) / 2) * step };
}

/** All of them as directions, of any body that has the part. */
const knotsOf = (id) => (on) => {
  if (!on.part(id)) return null;
  const { step, n, far } = sheetOf(on, id);
  const dirs = new Float32Array(n * n * 3);
  for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o += 3) dirs.set(on.beside(id, i * step - far, j * step - far), o);
  return dirs;
};

function createNear(body, part) {
  const { step, n, far } = sheetOf(body, part.id);
  const all = body.told(`near ${part.id}`, knotsOf(part.id));
  const knots = all ?? new Float64Array(n * n * 3).fill(NaN);
  const one = [0, 0, 0];
  function knot(i, j) {
    const o = (j * n + i) * 3;
    if (Number.isNaN(knots[o])) knots.set(body.many(body.beside(part.id, i * step - far, j * step - far), 0, one), o);
    return o;
  }
  const [wx, wy, sx, sy] = [0, 0, 0, 0].map(() => new Float64Array(4));
  /** Catmull and Rom's curve through four knots, and its slope. */
  const weigh = (t, w, s) => {
    const [t2, t3] = [t * t, t * t * t];
    w[0] = 0.5 * (-t3 + 2 * t2 - t);
    w[1] = 0.5 * (3 * t3 - 5 * t2 + 2);
    w[2] = 0.5 * (-3 * t3 + 4 * t2 + t);
    w[3] = 0.5 * (t3 - t2);
    s[0] = 0.5 * (-3 * t2 + 4 * t - 1);
    s[1] = 0.5 * (9 * t2 - 10 * t);
    s[2] = 0.5 * (-9 * t2 + 8 * t + 1);
    s[3] = 0.5 * (3 * t2 - 2 * t);
  };
  return (x, y) => {
    const [u, v] = [(x + far) / step, (y + far) / step];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    if (!(i >= 1 && j >= 1 && i < n - 2 && j < n - 2)) return body.at(body.beside(part.id, x, y));
    weigh(u - i, wx, sx);
    weigh(v - j, wy, sy);
    const position = [0, 0, 0];
    let [ax, ay, az, bx, by, bz] = [0, 0, 0, 0, 0, 0];
    for (let q = 0; q < 4; q++) for (let p = 0; p < 4; p++) {
      const o = knot(i + p - 1, j + q - 1);
      const [w, a, b] = [wx[p] * wy[q], sx[p] * wy[q], wx[p] * sy[q]];
      const [kx, ky, kz] = [knots[o], knots[o + 1], knots[o + 2]];
      position[0] += kx * w;
      position[1] += ky * w;
      position[2] += kz * w;
      ax += kx * a;
      ay += ky * a;
      az += kz * a;
      bx += kx * b;
      by += ky * b;
      bz += kz * b;
    }
    const normal = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
    const long = Math.sqrt(normal[0] ** 2 + normal[1] ** 2 + normal[2] ** 2) || 1;
    for (let a = 0; a < 3; a++) normal[a] /= long;
    return { position, normal };
  };
}
