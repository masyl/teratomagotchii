import { DEG, RADIUS, along, clamp, dirOf, dot, times, unit } from './globe.js';

/**
 * How the flesh is shaped (docs/BODY.md part 2.1): strokes, one after the other, each a smooth flow of the whole ball that keeps its volume and
 * never lets it go through itself. What was done long ago is set in a cast: the same map, read from a lattice.
 *
 *   { do: 'pull',  at: [az, el], depth, reach, core, by: [x, y, z] }      takes hold of the flesh there and moves it by so many cm
 *   { do: 'press', at, depth, reach, core, along: [x, y, z], amount }     flattens it along a line by e^-amount; under 0 it draws it out, and thin
 *   { do: 'turn',  at, depth, reach, core, about: [x, y, z], angle }      turns it, degrees
 *
 * at, depth (%): the middle of the hold, in the globe's own terms, wherever the strokes before have taken it. reach: how far it is felt, cm;
 * core: 0..0.9 of that moves as one piece. broad: [x, y, z], for all three: the hold is a long one, along that line, so many times as long as the vector is
 * (1 to 5): the edge of a hand, that leaves a crease, or a roll between two of them. The vectors are in the body's frame (+Y up, +Z to the player).
 */

export const CAST = { nodes: 25, half: 1.16 * RADIUS };
/** Whole numbers of the cast in one cm. */
const CAST_STEP = 1500;

const KIND = { pull: 0, press: 1, turn: 2 };
const SIZE = 16; // numbers of a compiled stroke

/** `gain`: how much of each stroke is done, 1: all (0.55 inside out). */
export function createFlesh({ strokes = [], cast = null } = {}, gain = 1) {
  const n = strokes.length;
  const d = new Float64Array(n * SIZE);
  const kind = new Uint8Array(n);
  const steps = new Uint8Array(n);
  const p = new Float64Array(3);
  const lattice = cast && readCast(cast);

  /** Stroke `i` on `p`, from 0 to 1, or back. A long hold is a round one in a space that is as much shorter along its line. */
  function stroke(i, back) {
    const o = i * SIZE;
    const b = d[o + 13];
    if (b) squeeze(o, 1 / b - 1);
    flow(i, o, back);
    if (b) squeeze(o, b - 1);
  }
  function squeeze(o, k) {
    const f = k * ((p[0] - d[o]) * d[o + 10] + (p[1] - d[o + 1]) * d[o + 11] + (p[2] - d[o + 2]) * d[o + 12]);
    p[0] += d[o + 10] * f;
    p[1] += d[o + 11] * f;
    p[2] += d[o + 12] * f;
  }
  function flow(i, o, back) {
    const reach = d[o + 3];
    const [vx, vy, vz] = [d[o + 6], d[o + 7], d[o + 8]];
    const cx = d[o];
    const cy = d[o + 1];
    const cz = d[o + 2];
    const inv = d[o + 5];
    const core = d[o + 4];
    if (kind[i] === 0) {
      // The hold moves with what it holds. Out of its reach all along the way: nothing.
      const mx = p[0] - cx - vx / 2;
      const my = p[1] - cy - vy / 2;
      const mz = p[2] - cz - vz / 2;
      if (mx * mx + my * my + mz * mz > d[o + 9]) return;
    } else {
      const mx = p[0] - cx;
      const my = p[1] - cy;
      const mz = p[2] - cz;
      const r2 = mx * mx + my * my + mz * mz;
      if (r2 >= reach * reach) return;
      if (kind[i] === 2) {
        const rho = Math.max(0, (Math.sqrt(r2) / reach - core) * inv);
        const f = (1 - rho * rho) ** 3;
        const a = d[o + 9] * f * (back ? -1 : 1);
        const c = Math.cos(a);
        const s = Math.sin(a);
        const k = (mx * vx + my * vy + mz * vz) * (1 - c);
        p[0] = cx + mx * c + (vy * mz - vz * my) * s + vx * k;
        p[1] = cy + my * c + (vz * mx - vx * mz) * s + vy * k;
        p[2] = cz + mz * c + (vx * my - vy * mx) * s + vz * k;
        return;
      }
    }
    const count = steps[i];
    const h = (back ? -1 : 1) / count;
    let t = back ? 1 : 0;
    for (let k = 0; k < count; k++) {
      // Runge–Kutta of the fourth order: the volume is kept to a few millionths.
      velocity(o, kind[i], p[0], p[1], p[2], t, V1);
      velocity(o, kind[i], p[0] + (h / 2) * V1[0], p[1] + (h / 2) * V1[1], p[2] + (h / 2) * V1[2], t + h / 2, V2);
      velocity(o, kind[i], p[0] + (h / 2) * V2[0], p[1] + (h / 2) * V2[1], p[2] + (h / 2) * V2[2], t + h / 2, V3);
      velocity(o, kind[i], p[0] + h * V3[0], p[1] + h * V3[1], p[2] + h * V3[2], t + h, V4);
      for (let j = 0; j < 3; j++) p[j] += (h / 6) * (V1[j] + 2 * V2[j] + 2 * V3[j] + V4[j]);
      t += h;
    }
  }
  const [V1, V2, V3, V4] = [0, 0, 0, 0].map(() => new Float64Array(3));

  /** The flow: the curl of (falloff × a potential), so that nothing is made or lost. */
  function velocity(o, k, px, py, pz, t, out) {
    const vx = d[o + 6];
    const vy = d[o + 7];
    const vz = d[o + 8];
    const reach = d[o + 3];
    const x = px - d[o] - (k === 0 ? vx * t : 0);
    const y = py - d[o + 1] - (k === 0 ? vy * t : 0);
    const z = pz - d[o + 2] - (k === 0 ? vz * t : 0);
    const r2 = x * x + y * y + z * z;
    if (r2 >= reach * reach) {
      out[0] = out[1] = out[2] = 0;
      return;
    }
    const r = Math.sqrt(r2);
    const rho = Math.max(0, (r / reach - d[o + 4]) * d[o + 5]);
    const q = 1 - rho * rho;
    const f = q * q * q;
    // f' / r
    const g = r > 1e-9 ? ((-6 * rho * q * q * d[o + 5]) / reach) / r : 0;
    if (k === 0) {
      const xv = x * vx + y * vy + z * vz;
      const a = f + (g / 2) * r2;
      const b = (-g / 2) * xv;
      out[0] = a * vx + b * x;
      out[1] = a * vy + b * y;
      out[2] = a * vz + b * z;
      return;
    }
    // A x, A = amount (½ − 3⁄2 n nᵀ): shorter along n, wider across.
    const s = d[o + 9];
    const xn = 1.5 * (x * vx + y * vy + z * vz);
    const ax = s * (0.5 * x - xn * vx);
    const ay = s * (0.5 * y - xn * vy);
    const az = s * (0.5 * z - xn * vz);
    const a = f + (g / 3) * r2;
    const b = (-g / 3) * (x * ax + y * ay + z * az);
    out[0] = a * ax + b * x;
    out[1] = a * ay + b * y;
    out[2] = a * az + b * z;
  }

  const flesh = {
    /** All of it as numbers, for the graphics card (card.js): of each stroke its middle and reach; its way and how much; `broad`, 0 for a round one; core, 1 / (1 − core), which kind, steps. */
    get numbers() {
      const rows = new Float32Array(n * SIZE);
      for (let i = 0, o = 0; i < n; i++, o += SIZE) {
        for (let k = 0; k < 4; k++) rows[o + k] = d[o + k];
        for (let k = 4; k < 8; k++) rows[o + k] = d[o + k + 2];
        for (let k = 8; k < 12; k++) rows[o + k] = d[o + k + 2];
        rows.set([d[o + 4], d[o + 5], kind[i], steps[i] || 1], o + 12);
      }
      return { rows, count: n, lattice: lattice && { ...lattice.numbers, gain: gain / CAST_STEP } };
    },
    /** How many strokes a point goes through at most. */
    count: n,
    /** Of each stroke a word: the same first words, the same way so far. */
    get words() { return [JSON.stringify([gain, cast?.data]), ...strokes.map((one) => JSON.stringify(one))]; },
    /** Where a point of the resting ball (cm, its middle at 0) is now. Changes `out` in place, and returns it. from, to: only that part of the way, in strokes. */
    move(out, from = 0, to = n) {
      p[0] = out[0];
      p[1] = out[1];
      p[2] = out[2];
      if (lattice && !from) lattice.move(p, gain);
      for (let i = from; i < to; i++) stroke(i, false);
      out[0] = p[0];
      out[1] = p[1];
      out[2] = p[2];
      return out;
    },
    /** The reverse of `move`. */
    back(out) {
      p[0] = out[0];
      p[1] = out[1];
      p[2] = out[2];
      for (let i = n - 1; i >= 0; i--) stroke(i, true);
      if (lattice) lattice.back(p, gain);
      out[0] = p[0];
      out[1] = p[1];
      out[2] = p[2];
      return out;
    },
  };

  // Each hold is found where the strokes before it have taken its place.
  strokes.forEach((s, i) => {
    const o = i * SIZE;
    const start = times(dirOf(s.at), RADIUS * (1 - (s.depth ?? 0) / 100));
    p.set(start);
    if (lattice) lattice.move(p, gain);
    for (let k = 0; k < i; k++) stroke(k, false);
    const core = s.core ?? 0;
    d.set([p[0], p[1], p[2], s.reach, core, 1 / (1 - core)], o);
    kind[i] = KIND[s.do];
    const long = s.broad ? Math.hypot(...s.broad) : 1;
    if (long > 1) d.set([...unit(s.broad), long], o + 10);
    if (s.do === 'pull') {
      let by = times(s.by, gain);
      if (long > 1) by = along(by, unit(s.broad), dot(by, unit(s.broad)) * (1 / long - 1));
      const far = Math.hypot(...by);
      d.set(by, o + 6);
      d[o + 9] = (s.reach + far / 2) ** 2;
      steps[i] = clamp(Math.ceil((5 * far) / (s.reach * (1 - core))), 2, 40);
    } else if (s.do === 'press') {
      d.set(unit(s.along), o + 6);
      d[o + 9] = s.amount * gain;
      steps[i] = clamp(Math.ceil((5 * Math.abs(s.amount * gain)) / (1 - core)), 2, 40);
    } else {
      d.set(unit(s.about), o + 6);
      d[o + 9] = s.angle * DEG * gain;
    }
  });
  return flesh;
}

/** What a cubic B-spline has to be made of to go through the values at the nodes: one pass forth and one back along each axis. */
function through(values, nodes) {
  const c = Float32Array.from(values);
  const z = Math.sqrt(3) - 2;
  const line = new Float64Array(nodes);
  for (let axis = 0; axis < 3; axis++) {
    const step = 3 * nodes ** axis;
    for (let start = 0; start < c.length; start++) {
      if (Math.floor(start / step) % nodes) continue;
      for (let i = 0; i < nodes; i++) line[i] = c[start + i * step] * 6;
      let first = line[0];
      for (let i = 1, k = z; i < nodes; i++, k *= z) first += k * line[i];
      line[0] = first;
      for (let i = 1; i < nodes; i++) line[i] += z * line[i - 1];
      line[nodes - 1] = (z / (z * z - 1)) * (line[nodes - 1] + z * line[nodes - 2]);
      for (let i = nodes - 2; i >= 0; i--) line[i] = z * (line[i + 1] - line[i]);
      for (let i = 0; i < nodes; i++) c[start + i * step] = line[i];
    }
  }
  return c;
}

/** The lattice of a cast: how far each node of a cube round the ball was moved, read between them by the cubic spline through all of them. */
const read = new Map();
function readCast({ nodes, half, data }) {
  const m = read.get(data) ?? through(decode(data), nodes);
  // While he is shaped it is the same one again and again.
  read.clear();
  read.set(data, m);
  const cell = (2 * half) / (nodes - 1);
  const w = new Float64Array(12);
  const out = new Float64Array(3);
  // Mirrored at the border, as the spline is.
  const at = (i) => (i < 0 ? -i : i >= nodes ? 2 * nodes - 2 - i : i);
  function shift(q) {
    const base = [0, 0, 0];
    for (let a = 0; a < 3; a++) {
      const g = clamp((q[a] + half) / cell, 0, nodes - 1.000001);
      const i = Math.floor(g);
      const t = g - i;
      base[a] = i;
      const s = 1 - t;
      w[a * 4] = (s * s * s) / 6;
      w[a * 4 + 1] = (t * t * (3 * t - 6) + 4) / 6;
      w[a * 4 + 2] = (s * s * (3 * s - 6) + 4) / 6;
      w[a * 4 + 3] = (t * t * t) / 6;
    }
    out.fill(0);
    for (let k = 0; k < 4; k++) {
      for (let j = 0; j < 4; j++) {
        const kj = w[8 + k] * w[4 + j];
        const row = (at(base[2] + k - 1) * nodes + at(base[1] + j - 1)) * nodes;
        for (let i = 0; i < 4; i++) {
          const o = (row + at(base[0] + i - 1)) * 3;
          const f = kj * w[i];
          out[0] += f * m[o];
          out[1] += f * m[o + 1];
          out[2] += f * m[o + 2];
        }
      }
    }
    return out;
  }
  const scale = 1 / CAST_STEP;
  return {
    numbers: { nodes, half, cell, values: m, data },
    move(q, gain) {
      const s = shift(q);
      for (let a = 0; a < 3; a++) q[a] += s[a] * scale * gain;
    },
    back(q, gain) {
      // Newton, with the slope measured.
      const want = [q[0], q[1], q[2]];
      const x = [...want];
      const f = (v) => {
        const s = shift(v);
        return [0, 1, 2].map((a) => v[a] + s[a] * scale * gain - want[a]);
      };
      for (let step = 0; step < 24; step++) {
        const e = f(x);
        if (Math.hypot(...e) < 1e-7) break;
        const h = 1e-4;
        const c = [0, 1, 2].map((a) => f(x.map((v, b) => (b === a ? v + h : v))).map((v, b) => (v - e[b]) / h));
        const move = solve(c, e);
        const far = Math.hypot(...move);
        const k = Math.min(1, 1.5 / far);
        for (let a = 0; a < 3; a++) x[a] -= move[a] * k;
      }
      for (let a = 0; a < 3; a++) q[a] = x[a];
    },
  };
}

/** x with c[0] x0 + c[1] x1 + c[2] x2 = e. */
export function solve([a, b, c], e) {
  const det = (u, v, w) => u[0] * (v[1] * w[2] - v[2] * w[1]) - u[1] * (v[0] * w[2] - v[2] * w[0]) + u[2] * (v[0] * w[1] - v[1] * w[0]);
  const all = det(a, b, c) || 1e-12;
  return [det(e, b, c) / all, det(a, e, c) / all, det(a, b, e) / all];
}

/** Sets strokes (and the cast before them) in a new cast. The body stays as it is, to a fraction of a millimetre. */
export function setCast(flesh) {
  const { nodes, half } = CAST;
  const m = new Int16Array(nodes ** 3 * 3);
  const cell = (2 * half) / (nodes - 1);
  const shape = createFlesh(flesh);
  let o = 0;
  for (let k = 0; k < nodes; k++) {
    for (let j = 0; j < nodes; j++) {
      for (let i = 0; i < nodes; i++) {
        const from = [i * cell - half, j * cell - half, k * cell - half];
        const to = shape.move([...from]);
        for (let a = 0; a < 3; a++) m[o++] = clamp(Math.round((to[a] - from[a]) * CAST_STEP), -32767, 32767);
      }
    }
  }
  return { nodes, half, data: encode(m) };
}

const encode = (whole) => {
  const bytes = new Uint8Array(whole.buffer);
  let text = '';
  for (let i = 0; i < bytes.length; i += 4096) text += String.fromCharCode(...bytes.subarray(i, i + 4096));
  return btoa(text);
};
const decode = (text) => new Int16Array(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer);
