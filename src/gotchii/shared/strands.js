import { RADIUS, clamp, dot, frameAt, lerp, ramp, unit } from '../../body/globe.js';
import { bareOf } from '../../views/real/hair/grow.js';
import { randomOf } from '../../views/real/hair/ground.js';

/**
 * How each strand of the pixel 3D's hair lies on the shared body (docs/BODY.md part 7.7): that of 3D realism (views/real/hair/grow.js), far fewer and far thicker. A patch is
 * locks (those of patches.js, which the tools work on), a lock is a few strands, and each strand has its line in three states, combed, tangled and wet, and a fourth, styled.
 * The same strand is always the same one, whatever is done to the others: so nothing jumps when he is cut. Pure: no three.js.
 */

/** He at rest as a table over the globe, so many squares along each side of a die. */
const GRID = 44;
/** The same while he is being shaped: his hair goes along on that until it is laid anew. */
const ROUGH = 18;
/** Steps between two nodes of a line. */
const STEPS = 2;
/** The nearest hair comes to the middle of an eye, as a share of its radius plus cm: the larger one may be half covered. */
const KEEPS = [[0.62, 0.1], [1, 0.75]];
/** How high over the skin hair lies when it lies, cm. */
const LAYER = 0.16;
/** From so low on him it goes away from him, over the table, cm. */
const TABLE = 0.7;
export const STATES = ['dry', 'mad', 'wet', 'styled'];

const SIDES = [(x, y) => [x, y, 1], (x, y) => [-x, y, -1], (x, y) => [1, y, -x], (x, y) => [-1, y, x], (x, y) => [x, 1, -y], (x, y) => [x, -1, y]];

const dice = new Map();
/** Where the spots of the table are on the globe. */
function dirsOf(squares) {
  if (dice.has(squares)) return dice.get(squares);
  const n = squares + 1;
  const dirs = new Float32Array(6 * n * n * 3);
  const spread = Array.from({ length: n }, (_, i) => Math.tan(((i / squares) * 2 - 1) * (Math.PI / 4)));
  SIDES.forEach((side, f) => {
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) dirs.set(unit(side(spread[i], spread[j])), ((f * n + j) * n + i) * 3);
  });
  dice.set(squares, dirs);
  return dirs;
}
/** The same for body.told(): under his skin by a hair, or it would be the holes themselves. */
const spotsOf = (squares, depth) => () => dirsOf(squares).map((v) => v * (1 - Math.max(depth, 2e-3) / 100));

/** His skin with its holes sealed: → at(x, y, z, out): out has the position there and the normal, six numbers. */
export function createGlobe(body, squares = GRID, depth = 1e-6) {
  const n = squares + 1;
  const dirs = dirsOf(squares);
  const at = body.told(`globe ${squares} ${depth}`, spotsOf(squares, depth)) ?? body.many(dirs, depth);
  const sheet = new Float32Array(6 * n * n * 6);
  for (let f = 0; f < 6; f++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const own = (f * n + j) * n + i;
    const [l, r] = [(i ? own - 1 : own) * 3, (i < squares ? own + 1 : own) * 3];
    const [b, t] = [(j ? own - n : own) * 3, (j < squares ? own + n : own) * 3];
    const o = own * 3;
    const [ux, uy, uz] = [at[r] - at[l], at[r + 1] - at[l + 1], at[r + 2] - at[l + 2]];
    const [vx, vy, vz] = [at[t] - at[b], at[t + 1] - at[b + 1], at[t + 2] - at[b + 2]];
    const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const long = (Math.sqrt(x * x + y * y + z * z) || 1) * (x * dirs[o] + y * dirs[o + 1] + z * dirs[o + 2] < 0 ? -1 : 1);
    for (let k = 0; k < 3; k++) sheet[own * 6 + k] = at[o + k];
    sheet[own * 6 + 3] = x / long;
    sheet[own * 6 + 4] = y / long;
    sheet[own * 6 + 5] = z / long;
  }
  const flat = (v) => clamp((Math.atan(v) / (Math.PI / 4)) * 0.5 + 0.5) * squares;
  return (x, y, z, out) => {
    const [ax, ay, az] = [Math.abs(x), Math.abs(y), Math.abs(z)];
    let f;
    let s;
    let t;
    if (az >= ax && az >= ay) [f, s, t] = z > 0 ? [0, x / az, y / az] : [1, -x / az, y / az];
    else if (ax >= ay) [f, s, t] = x > 0 ? [2, -z / ax, y / ax] : [3, z / ax, y / ax];
    else [f, s, t] = y > 0 ? [4, x / ay, -z / ay] : [5, x / ay, z / ay];
    const [u, v] = [flat(s), flat(t)];
    const [i, j] = [Math.min(squares - 1, u | 0), Math.min(squares - 1, v | 0)];
    const [fx, fy] = [u - i, v - j];
    const o = ((f * n + j) * n + i) * 6;
    const [a, b, c, d] = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy];
    for (let k = 0; k < 6; k++) out[k] = sheet[o + k] * a + sheet[o + 6 + k] * b + sheet[o + n * 6 + k] * c + sheet[o + n * 6 + 6 + k] * d;
    const long = Math.hypot(out[3], out[4], out[5]) || 1;
    for (let k = 3; k < 6; k++) out[k] /= long;
    return out;
  };
}

/** How far each spot of a line goes when nothing is under him. One that was carried (`carriedTo`: that body) is asked for that only when he is picked up. */
export function hold(line, body = line.carriedTo) {
  const { on, off, held } = line;
  line.carriedTo = null;
  for (let n = 0; n < held.length; n += 3) {
    const at = [0, 1, 2].map((k) => on[n + k] + off[n + k]);
    at[1] = Math.max(at[1], 0.05);
    const to = body.lifted(at);
    for (let k = 0; k < 3; k++) held[n + k] = to[k] - at[k];
  }
}

/** For strands that were laid on another shape: → carry(strand), which goes to this one, each spot of it over the same place of the globe, as far off the skin and that way from it. */
export function createCarrier(body) {
  const globe = createGlobe(body, ROUGH);
  const spot = new Float32Array(6);
  return (one) => {
    globe(...one.root, spot);
    const now = spot.subarray(3, 6);
    const was = one.normal;
    // The shortest turn from the one normal to the other.
    const [x, y, z] = [was[1] * now[2] - was[2] * now[1], was[2] * now[0] - was[0] * now[2], was[0] * now[1] - was[1] * now[0]];
    const c = dot(was, now);
    const k = 1 / Math.max(1 + c, 0.1);
    one.normal = Array.from(now);
    for (const line of Object.values(one.lines)) {
      const { on, off, at } = line;
      for (let n = 0; n < on.length; n += 3) {
        globe(at[n], at[n + 1], at[n + 2], spot);
        const [a, b, e] = [off[n], off[n + 1], off[n + 2]];
        const along = (x * a + y * b + z * e) * k;
        off[n] = a * c + (y * e - z * b) + x * along;
        off[n + 1] = b * c + (z * a - x * e) + y * along;
        off[n + 2] = e * c + (x * b - y * a) + z * along;
        for (let i = 0; i < 3; i++) on[n + i] = spot[i];
      }
      line.carriedTo = body;
    }
  };
}

/** `eyes`: the open ones, [{ dir, radius }], the largest first. nodes: to a line. */
export function createStrands(body, { eyes, nodes }) {
  const globe = createGlobe(body);
  const holed = bareOf(body);
  const keeps = eyes.map(({ dir, radius }, i) => {
    const [share, more] = KEEPS[Math.min(i, 1)];
    return { dir: dir.toArray(), angle: (radius * share + more) / RADIUS };
  });
  const spot = new Float32Array(6);
  const next = new Float32Array(6);

  /** Off an eye, along the skin, in place. */
  function clear(d) {
    for (const { dir, angle } of keeps) {
      const cos = dot(d, dir);
      if (cos <= Math.cos(angle)) continue;
      let aside = d.map((v, k) => v - dir[k] * cos);
      if (dot(aside, aside) < 1e-6) aside = [Math.sign(dir[0]) || 1, 0, 0];
      aside = unit(aside);
      for (let k = 0; k < 3; k++) d[k] = dir[k] * Math.cos(angle) + aside[k] * Math.sin(angle);
    }
  }

  /**
   * One line: from the place `root` for `length` cm. way: where it is combed to, a vector; rise: how steep it leaves the skin, rad; bow: by how much it bends down to it on
   * each cm; weight: how much it follows its own weight; curl: how much it turns aside on each cm. → where it is over the skin (nodes × 3), how far off it (nodes × 3)
   */
  function march(root, length, { way, rise, bow, weight, curl, wave = 0, phase = 0 }) {
    const [on, off, at] = [new Float32Array(nodes * 3), new Float32Array(nodes * 3), new Float32Array(nodes * 3)];
    const d = [...root];
    let go = [...way];
    const high = [0, 0, 0];
    const step = length / ((nodes - 1) * STEPS);
    let up = 0;
    globe(...d, spot);
    for (let i = 0; i <= (nodes - 1) * STEPS; i++) {
      if (i % STEPS === 0) for (let k = 0; k < 3; k++) {
        on[(i / STEPS) * 3 + k] = spot[k];
        off[(i / STEPS) * 3 + k] = high[k];
        at[(i / STEPS) * 3 + k] = d[k];
      }
      const s = i * step;
      const [nx, ny, nz] = [spot[3], spot[4], spot[5]];
      let steep = clamp(rise - bow * s, -1.35, 1.5);
      if (up <= LAYER && steep < 0.05) steep = 0.05;
      // Along the skin: its own way, and more and more down.
      const w = weight * ramp(0, 2.4, s);
      const out = go[0] * nx + go[1] * ny + go[2] * nz;
      let v = unit([go[0] - nx * out + nx * ny * w, go[1] - ny * out + (ny * ny - 1) * w, go[2] - nz * out + nz * ny * w]);
      const turn = (curl + wave * Math.cos(s * 3.1 + phase)) * step;
      const [c, z] = [Math.cos(turn), Math.sin(turn)];
      v = [v[0] * c + (ny * v[2] - nz * v[1]) * z, v[1] * c + (nz * v[0] - nx * v[2]) * z, v[2] * c + (nx * v[1] - ny * v[0]) * z];
      go = v;
      const [far, rises] = [Math.cos(steep) * step, Math.sin(steep) * step];
      if (spot[1] < TABLE && v[1] < 0) {
        // On the table: away from him.
        const flat = Math.hypot(nx, nz) || 1;
        high[0] += (nx / flat) * step;
        high[2] += (nz / flat) * step;
        continue;
      }
      // What hangs under the widest of him hangs free.
      const hang = Math.max(0, -ny - 0.1) * step * 0.7;
      const was = up;
      up = Math.max(Math.min(up + step, LAYER), up + rises + hang);
      for (let k = 0; k < 3; k++) high[k] = high[k] * (was > 1e-6 ? 1 : 0) + spot[3 + k] * (up - was);
      const [px, py, pz] = [spot[0], spot[1], spot[2]];
      let by = far / RADIUS;
      for (let again = 0; again < 2; again++) {
        const to = unit([d[0] + v[0] * by, d[1] + v[1] * by, d[2] + v[2] * by]);
        globe(...to, next);
        const real = Math.hypot(next[0] - px, next[1] - py, next[2] - pz);
        if (!again) by *= clamp(far / (real || 1e-6), 0.3, 2);
        else for (let k = 0; k < 3; k++) d[k] = to[k];
      }
      if (up < 1.6) clear(d);
      globe(...d, spot);
    }
    return { on, off, at };
  }

  /** Two lines as one, the second more and more toward the tip. */
  const gather = (line, lead, much, knot = 0) => {
    for (let i = 1; i < nodes; i++) {
      const t = i / (nodes - 1);
      const hold = much * (knot ? ramp(0, knot, t) * (1 - 0.6 * ramp(knot, 1, t)) : ramp(-0.1, 0.9, t));
      for (const part of ['on', 'off', 'at']) for (let k = 0; k < 3; k++) line[part][i * 3 + k] = lerp(line[part][i * 3 + k], lead[part][i * 3 + k], hold);
    }
    return line;
  };

  return {
    /**
     * The strands of a lock. lock: { root: [x, y, z] of the globe, name, wide: cm round it, length: cm, long: 1 as he was born with it }; comb: the way of its patch and `from`: its middle, vectors;
     * style: { way, name } or null; count: so many; isBare(dir): nothing grows there.
     * → [{ lines: { dry, mad, wet, styled }, each { on, off, held }, side: vector across it, luck: 0 … 1, length }]
     */
    lay({ root, name, wide, length, long }, { comb, from, style, count, isBare }) {
      const random = randomOf(4127, String(name));
      const { east, north } = frameAt(root);
      const wild = random() * 2 - 1;
      const heading = random() * 6.283;
      const stub = long < 0.1;
      // Out of the middle of the patch and the way it is combed: a full tuft goes both ways.
      const outward = root.map((v, k) => v - from[k]);
      const far = Math.hypot(...outward) || 1;
      const any = [0, 1, 2].map((k) => east[k] * Math.cos(heading) + north[k] * Math.sin(heading));
      const own = [0, 1, 2].map((k) => comb[k] * 0.75 + (outward[k] / far) * Math.min(1, far * 4) * 0.9 + any[k] * 0.45);
      const fall = clamp((long - 1) / 0.7);
      const luck = [random(), random(), random(), random(), random()];
      const leads = {
        dry: { way: own, rise: lerp(1.3, 0.9, luck[0]) - 0.2 * fall, bow: lerp(0.2, 0.34, luck[1]) + 0.12 * fall, weight: 0.12 + 2 * fall, curl: 0.25 * wild },
        mad: { way: any, rise: lerp(0.35, 1.05, luck[2]), bow: lerp(0.35, 0.75, luck[3]), weight: 0.55, curl: 1.1 * wild, wave: 0.8, phase: heading },
        wet: { way: own, rise: 0.12, bow: 0.4, weight: 1.15, curl: 0.2 * wild },
      };
      if (style?.name === 'spike') leads.styled = { way: from.map((v, k) => v - root[k]), rise: 1.5, bow: -0.02, weight: 0, curl: 0 };
      else if (style) leads.styled = { way: style.way.map((v, k) => v + any[k] * 0.08), rise: style.name === 'part' ? 0.62 : 0.16, bow: style.name === 'part' ? 0.42 : 0.3, weight: 0.25 + 0.5 * fall, curl: 0 };
      const states = Object.keys(leads);
      const middle = {};
      const strands = [];
      for (let i = 0; i < count; i++) {
        const [r, a] = [wide * Math.sqrt((i + 0.35) / count) * 0.95, i * 2.4 + heading];
        const share = 0.6 + 0.5 * random();
        const [fan, lift, tone, side] = [random() * 2 - 1, random() * 2 - 1, random(), random()];
        let dir = unit(root.map((v, k) => v + ((east[k] * Math.cos(a) + north[k] * Math.sin(a)) * r) / RADIUS));
        if (isBare(dir) || holed(dir)) dir = root;
        const size = stub ? 0.14 + 0.12 * share : length * long * (i ? share : 1.15);
        const lines = {};
        for (const state of states) {
          const lead = leads[state];
          const across = [0, 1, 2].map((k) => east[k] * Math.cos(a) + north[k] * Math.sin(a));
          const much = { dry: 0.26, mad: 0.7, wet: 0.1, styled: 0.12 }[state];
          const line = march(dir, size, stub ? { way: own, rise: 1.2, bow: 0, weight: 0, curl: 0 } : {
            ...lead, way: lead.way.map((v, k) => v + across[k] * much), rise: lead.rise + 0.22 * lift * (state === 'wet' ? 0.2 : 1), curl: lead.curl + fan * (state === 'mad' ? 0.9 : state === 'dry' ? 0.22 : 0.05),
          });
          middle[state] ??= line;
          if (i && !stub) gather(line, middle[state], { dry: 0.6 + 0.25 * luck[4], mad: 0.55 + 0.3 * luck[4], wet: 0.88, styled: style?.name === 'spike' ? 0.75 : 0.25 }[state], state === 'mad' ? 0.55 : 0);
          line.held = new Float32Array(nodes * 3);
          hold(line, body);
          lines[state] = line;
        }
        globe(...dir, spot);
        strands.push({ lines, root: Array.from(dir), normal: Array.from(spot.subarray(3, 6)), side, luck: tone, length: size, isFirst: !i });
      }
      return strands;
    },
    globe,
  };
}
