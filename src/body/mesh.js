import { ball, cross, dot, length, minus, unit } from './globe.js';
import { RIM } from './holes.js';

/** The one skin as triangles, as fine as asked, and what is measured on them (docs/BODY.md part 3). */

const LEAST = 6;
const ROUNDS = 14;

/**
 * skin(dir, out): the skin of the body; caps: its caps. edge: the longest side of a triangle, cm; most: no more spots than that (the sides grow).
 * Finer where a lip or a lid turns; lips: so many times coarser there. bend: cm: then a side is as long as `edge` where he is flat, and cut only while the skin leaves it by
 * more than that: his outline stays smooth with few triangles. → { dirs, points, index, longest }
 */
export function weave({ skin, caps, edge, most = 400000, lips = 1, bend = 0 }) {
  const start = ball(LEAST);
  const dirs = start.dirs;
  let index = start.index;
  const points = dirs.map((d) => skin(d, [0, 0, 0]));
  /** The longest side wanted at a spot. */
  const wantOf = (d) => {
    let want = edge;
    for (const cap of caps) {
      const cos = dot(d, cap.dir);
      if (cos < cap.cos) continue;
      const t = Math.sqrt(Math.max(0, 1 - cos * cos)) * (7 / cap.reach);
      const lip = Math.max(0.018, (cap.type === 'collar' ? cap.wide * 0.35 : Math.max(cap.lip, 0.06) * 0.45) * lips);
      const near = cap.type === 'collar' ? 1 : Math.min(1, Math.max(0, 1.2 - Math.abs(t - RIM) / 0.3));
      want = Math.min(want, near > 0 ? edge + (Math.min(lip, edge) - edge) * near : edge);
    }
    return want;
  };
  const wants = dirs.map(wantOf);
  /** How far the skin is from the middle of a side at the most, for a mesh that goes by `bend`: asked once for a side. */
  const bows = new Map();
  const leaves = (k, a, b) => {
    if (!bows.has(k)) {
      const d = unit([dirs[a][0] + dirs[b][0], dirs[a][1] + dirs[b][1], dirs[a][2] + dirs[b][2]]);
      const [side, way] = [minus(points[b], points[a]), minus(skin(d, [0, 0, 0]), points[a])];
      bows.set(k, length(cross(side, way)) / Math.max(1e-6, length(side)));
    }
    return bows.get(k) > bend;
  };
  for (let round = 0; round < ROUNDS; round++) {
    const middles = new Map();
    const key = (a, b) => (a < b ? a * 4194304 + b : b * 4194304 + a);
    const split = (a, b) => {
      const k = key(a, b);
      if (!middles.has(k)) middles.set(k, -1);
    };
    for (let f = 0; f < index.length; f += 3) {
      const tri = [index[f], index[f + 1], index[f + 2]];
      let small = false;
      if (round < 7) {
        // A cap that is smaller than the triangle would be stepped over.
        const mid = unit([0, 1, 2].map((a) => dirs[tri[0]][a] + dirs[tri[1]][a] + dirs[tri[2]][a]));
        const wide = Math.acos(Math.min(1, dot(mid, dirs[tri[0]])));
        small = caps.some((cap) => wide > cap.angle * 0.16 && Math.acos(Math.min(1, dot(mid, cap.dir))) < cap.angle + wide);
      }
      for (let k = 0; k < 3; k++) {
        const [a, b] = [tri[k], tri[(k + 1) % 3]];
        const long = length(minus(points[a], points[b])), want = Math.min(wants[a], wants[b]);
        if (small || long > (bend ? Math.max(edge, 3 * want) : want) || (bend && long > Math.min(want, 8 * bend) && leaves(key(a, b), a, b))) split(a, b);
      }
    }
    if (!middles.size) break;
    if (dirs.length + middles.size > most) {
      // Only as many as there is room for, the longest first.
      const room = most - dirs.length;
      if (room < 50) break;
      const long = [...middles.keys()].map((k) => [k, length(minus(points[Math.floor(k / 4194304)], points[k % 4194304]))]).sort((a, b) => b[1] - a[1]);
      for (const [k] of long.slice(room)) middles.delete(k);
    }
    for (const k of middles.keys()) {
      const [a, b] = [Math.floor(k / 4194304), k % 4194304];
      const d = unit([dirs[a][0] + dirs[b][0], dirs[a][1] + dirs[b][1], dirs[a][2] + dirs[b][2]]);
      middles.set(k, dirs.push(d) - 1);
      points.push(skin(d, [0, 0, 0]));
      wants.push(wantOf(d));
    }
    index = divide(index, middles, points, key);
  }
  return { dirs, points, index };
}

/** Every triangle whose sides have a middle (`middles`: key → spot) in two, three or four. */
function divide(index, middles, points, key) {
  const next = [];
  for (let f = 0; f < index.length; f += 3) {
    const [a, b, c] = [index[f], index[f + 1], index[f + 2]];
    const [ab, bc, ca] = [middles.get(key(a, b)) ?? -1, middles.get(key(b, c)) ?? -1, middles.get(key(c, a)) ?? -1];
    const cut = (ab >= 0) + (bc >= 0) + (ca >= 0);
    if (cut === 0) next.push(a, b, c);
    else if (cut === 3) next.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
    else {
      // Turned so that the first side is cut, and with two, the last one is whole.
      let [p, q, r, m, n] = [a, b, c, ab, bc];
      if (cut === 1) {
        if (bc >= 0) [p, q, r, m] = [b, c, a, bc];
        else if (ca >= 0) [p, q, r, m] = [c, a, b, ca];
        next.push(p, m, r, m, q, r);
      } else {
        if (ab < 0) [p, q, r, m, n] = [b, c, a, bc, ca];
        else if (bc < 0) [p, q, r, m, n] = [c, a, b, ca, ab];
        // p–q cut at m, q–r at n: the shorter of the two diagonals.
        next.push(m, q, n);
        if (length(minus(points[m], points[r])) < length(minus(points[p], points[n]))) next.push(p, m, r, m, n, r);
        else next.push(p, m, n, p, n, r);
      }
    }
  }
  return next;
}

/** Of the plain sides, how long one is at a rim, a lid or a lip (never under LEAST_SIDE, cm), and where nobody looks: behind an eye. */
const FAIR = { rim: 0.27, hidden: 2.5 };
const LEAST_SIDE = 0.06;
/** On the ball no side is halved under this, radians: where the skin jumps, as in a closed lid, no cut makes one shorter. */
const LEAST_ANGLE = 0.008;
/** A round takes the sides that are longer than this share of the longest. */
const TAKES = 0.62;
/** So many times longer on the ball than another of its sides may one side of a triangle be when that other one is cut. */
const DRAWN = 2.2;

/**
 * The same skin with so many triangles and no more, for a picture that cannot have them all: even over all of him, finer by a fixed share where a lip or a lid turns, so
 * that no recipe spends it all in one place. Always the longest sides first, each measured by what is wanted there. From about 2 000 on. → { dirs, points, index }
 */
export function weaveFor({ skin, caps, triangles }) {
  const { dirs, index: start } = ball(LEAST);
  let index = start;
  const points = dirs.map((d) => skin(d, [0, 0, 0]));
  const shareOf = (d) => {
    let share = 1;
    for (const cap of caps) {
      const cos = dot(d, cap.dir);
      if (cos < cap.cos) continue;
      const t = Math.sqrt(Math.max(0, 1 - cos * cos)) * (7 / cap.reach);
      if (cap.type === 'collar') return FAIR.rim * 1.6;
      if (cap.type === 'lids' && t < RIM - 0.2 && cap.open > 0.12) return FAIR.hidden;
      share = 1 + (FAIR.rim - 1) * Math.min(1, Math.max(0, 1.25 - Math.abs(t - RIM) / 0.24));
    }
    return share;
  };
  const shares = dirs.map(shareOf);
  /** How much longer than wanted a side is. Beside a cap that is smaller than it: as if it were in it. */
  const missing = (a, b) => {
    const long = length(minus(points[a], points[b]));
    const share = Math.min(shares[a], shares[b]);
    if (long < LEAST_SIDE || length(minus(dirs[a], dirs[b])) < LEAST_ANGLE) return 0;
    if (share < 1) return long / share;
    for (const cap of caps) {
      const wide = Math.acos(Math.min(1, dot(dirs[a], dirs[b])));
      if (wide < cap.angle * 0.5) continue;
      const mid = unit([dirs[a][0] + dirs[b][0], dirs[a][1] + dirs[b][1], dirs[a][2] + dirs[b][2]]);
      if (dot(mid, cap.dir) > Math.cos(Math.min(3, cap.angle + wide * 0.5))) return long / FAIR.rim;
    }
    return long / share;
  };
  const key = (a, b) => (a < b ? a * 4194304 + b : b * 4194304 + a);
  const known = new Map();
  const wide = new Map();
  let level = Infinity;
  while (index.length / 3 < triangles - 1) {
    let longest = 0;
    for (let f = 0; f < index.length; f++) {
      const [a, b] = [index[f], index[f - (f % 3) + ((f + 1) % 3)]];
      const id = key(a, b);
      if (!known.has(id)) {
        known.set(id, missing(a, b));
        wide.set(id, length(minus(dirs[a], dirs[b])));
      }
      longest = Math.max(longest, known.get(id));
    }
    if (!longest) break;
    level = Math.min(level * 0.9, longest * TAKES);
    // A triangle that is drawn out on the ball is cut across first: else they become splinters where the skin is folded.
    const cuts = new Map();
    for (let f = 0; f < index.length; f += 3) {
      const three = [0, 1, 2].map((k) => key(index[f + k], index[f + ((k + 1) % 3)]));
      const widest = three.reduce((a, b) => (wide.get(b) > wide.get(a) ? b : a));
      for (const id of three) {
        const far = known.get(id);
        if (far <= level) continue;
        const cut = wide.get(widest) > wide.get(id) * DRAWN ? widest : id;
        cuts.set(cut, Math.max(cuts.get(cut) ?? 0, far));
      }
    }
    // A cut makes two triangles more.
    const room = Math.floor((triangles - index.length / 3) / 2);
    let cut = [...cuts];
    if (cut.length > room) cut = cut.sort((a, b) => b[1] - a[1]).slice(0, room);
    const middles = new Map();
    for (const [id] of cut) {
      const [a, b] = [Math.floor(id / 4194304), id % 4194304];
      const d = unit([dirs[a][0] + dirs[b][0], dirs[a][1] + dirs[b][1], dirs[a][2] + dirs[b][2]]);
      middles.set(id, dirs.push(d) - 1);
      points.push(skin(d, [0, 0, 0]));
      shares.push(shareOf(d));
      known.delete(id);
    }
    index = divide(index, middles, points, key);
  }
  return { dirs, points, index: turned(index, points, dirs) };
}

/** Two triangles over a common side, cut the other way where that makes rounder ones: the faces stay turned out, and no spot moves. */
function turned(index, points, dirs) {
  const list = Uint32Array.from(index);
  const normalOf = (a, b, c, at) => cross(minus(at[b], at[a]), minus(at[c], at[a]));
  /** The narrowest corner of a triangle, as the cosine of it: less is better. */
  const narrow = (a, b, c) => {
    const [x, y, z] = [unit(minus(points[b], points[a])), unit(minus(points[c], points[b])), unit(minus(points[a], points[c]))];
    return Math.max(-dot(x, z), -dot(x, y), -dot(y, z));
  };
  for (let round = 0; round < 3; round++) {
    const sides = new Map();
    let any = 0;
    for (let f = 0; f < list.length; f += 3) for (let k = 0; k < 3; k++) sides.set(list[f + k] * 4194304 + list[f + ((k + 1) % 3)], f + k);
    const done = new Set();
    for (const [id, at] of sides) {
      const [a, b] = [Math.floor(id / 4194304), id % 4194304];
      if (a > b) continue;
      const other = sides.get(b * 4194304 + a);
      const [f, g] = [at - (at % 3), other - (other % 3)];
      if (done.has(f) || done.has(g)) continue;
      const c = list[f + ((at + 2) % 3)];
      const d = list[g + ((other + 2) % 3)];
      if (sides.has(c * 4194304 + d) || sides.has(d * 4194304 + c)) continue;
      if (Math.max(narrow(a, d, c), narrow(d, b, c)) > Math.max(narrow(a, b, c), narrow(b, a, d)) - 0.02) continue;
      // Only where the skin is nearly flat, and on the ball too neither of them turns over.
      const [n1, n2] = [unit(normalOf(a, b, c, points)), unit(normalOf(b, a, d, points))];
      const [m1, m2] = [unit(normalOf(a, d, c, points)), unit(normalOf(d, b, c, points))];
      if (dot(n1, n2) < 0.9 || dot(m1, n1) < 0.8 || dot(m2, n1) < 0.8) continue;
      if (dot(normalOf(a, d, c, dirs), dirs[a]) <= 1e-9 || dot(normalOf(d, b, c, dirs), dirs[b]) <= 1e-9) continue;
      list.set([a, d, c], f);
      list.set([d, b, c], g);
      done.add(f).add(g);
      any++;
    }
    if (!any) break;
  }
  return Array.from(list);
}

/** What the triangles hold, cm³. */
export function volumeOf(points, index) {
  let sum = 0;
  for (let f = 0; f < index.length; f += 3) sum += dot(points[index[f]], cross(points[index[f + 1]], points[index[f + 2]]));
  return sum / 6;
}

/** Finds which triangles a ray goes through: boxes in boxes. */
export function createTree(points, index) {
  const count = index.length / 3;
  const order = Uint32Array.from({ length: count }, (_, i) => i);
  const middle = new Float64Array(count * 3);
  for (let f = 0; f < count; f++) for (let a = 0; a < 3; a++) middle[f * 3 + a] = (points[index[f * 3]][a] + points[index[f * 3 + 1]][a] + points[index[f * 3 + 2]][a]) / 3;
  const nodes = [];
  function build(from, to) {
    const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = from; i < to; i++) {
      for (let k = 0; k < 3; k++) {
        const p = points[index[order[i] * 3 + k]];
        for (let a = 0; a < 3; a++) {
          if (p[a] < box[a]) box[a] = p[a];
          if (p[a] > box[a + 3]) box[a + 3] = p[a];
        }
      }
    }
    const node = { box, from, to, left: null, right: null };
    nodes.push(node);
    if (to - from > 6) {
      const wide = [0, 1, 2].map((a) => box[a + 3] - box[a]);
      const a = wide.indexOf(Math.max(...wide));
      // Who is on this side of the middle of the box goes before the others; where all are on one side, half of them.
      const cut = (box[a] + box[a + 3]) / 2;
      let half = from;
      for (let i = from; i < to; i++) {
        const f = order[i];
        if (middle[f * 3 + a] >= cut) continue;
        order[i] = order[half];
        order[half++] = f;
      }
      if (half === from || half === to) half = (from + to) >> 1;
      node.left = build(from, half);
      node.right = build(half, to);
    }
    return node;
  }
  const root = build(0, count);

  /** Calls found(triangle, box index order) for every triangle whose box meets `box` (6 numbers). */
  function near(box, found, node = root) {
    for (let a = 0; a < 3; a++) if (node.box[a] > box[a + 3] || node.box[a + 3] < box[a]) return;
    if (!node.left) for (let i = node.from; i < node.to; i++) found(order[i]);
    else {
      near(box, found, node.left);
      near(box, found, node.right);
    }
  }
  /** The same triangles, somewhere else: the boxes go with them, the tree stays. */
  function move(to) {
    points = to;
    // Who is in a box was put behind it.
    for (let n = nodes.length; n--;) {
      const { box, from, to: end, left, right } = nodes[n];
      if (left) {
        for (let a = 0; a < 3; a++) {
          box[a] = Math.min(left.box[a], right.box[a]);
          box[a + 3] = Math.max(left.box[a + 3], right.box[a + 3]);
        }
        continue;
      }
      box.fill(Infinity, 0, 3).fill(-Infinity, 3);
      for (let i = from; i < end; i++) for (let k = 0; k < 3; k++) {
        const p = points[index[order[i] * 3 + k]];
        for (let a = 0; a < 3; a++) {
          if (p[a] < box[a]) box[a] = p[a];
          if (p[a] > box[a + 3]) box[a + 3] = p[a];
        }
      }
    }
  }
  const stack = [];
  /** Every triangle the ray meets → [{ face, away, u, v, into }], the nearest first. into: it goes into the body there. */
  function ray(from, dir, least = 1e-6) {
    const hits = [];
    const inv = dir.map((v) => 1 / (v || 1e-30));
    stack.length = 0;
    stack.push(root);
    while (stack.length) {
      const node = stack.pop();
      let lo = least;
      let hi = Infinity;
      for (let a = 0; a < 3; a++) {
        const t1 = (node.box[a] - from[a]) * inv[a];
        const t2 = (node.box[a + 3] - from[a]) * inv[a];
        lo = Math.max(lo, Math.min(t1, t2) - 1e-9);
        hi = Math.min(hi, Math.max(t1, t2) + 1e-9);
      }
      if (lo > hi) continue;
      if (node.left) {
        stack.push(node.left, node.right);
        continue;
      }
      for (let i = node.from; i < node.to; i++) {
        const f = order[i];
        const a = points[index[f * 3]];
        const e1 = minus(points[index[f * 3 + 1]], a);
        const e2 = minus(points[index[f * 3 + 2]], a);
        const p = cross(dir, e2);
        const det = dot(e1, p);
        if (Math.abs(det) < 1e-14) continue;
        const s = minus(from, a);
        const u = dot(s, p) / det;
        if (u < 0 || u > 1) continue;
        const q = cross(s, e1);
        const v = dot(dir, q) / det;
        if (v < 0 || u + v > 1) continue;
        const away = dot(e2, q) / det;
        if (away > least) hits.push({ face: f, away, u, v, into: det > 0 });
      }
    }
    return hits.sort((a, b) => a.away - b.away);
  }
  return { move, ray, near };
}

/** The pairs of triangles that go through each other, up to `most` of them: none in a body that holds. */
export function crossings(points, index, most = 20) {
  const tree = createTree(points, index);
  const found = [];
  const count = index.length / 3;
  /** Whether the side p–q goes through the triangle a, b, c. */
  const through = (p, q, a, b, c) => {
    const e1 = minus(b, a);
    const e2 = minus(c, a);
    const n = cross(e1, e2);
    const dp = dot(n, minus(p, a));
    const dq = dot(n, minus(q, a));
    if (dp * dq >= 0) return false;
    const t = dp / (dp - dq);
    const x = [0, 1, 2].map((k) => p[k] + (q[k] - p[k]) * t);
    const inside = (u, v) => dot(cross(minus(v, u), minus(x, u)), n) > 1e-12;
    return inside(a, b) && inside(b, c) && inside(c, a);
  };
  for (let f = 0; f < count && found.length < most; f++) {
    const one = [0, 1, 2].map((k) => index[f * 3 + k]);
    const [a, b, c] = one.map((i) => points[i]);
    const box = [0, 1, 2].map((k) => Math.min(a[k], b[k], c[k])).concat([0, 1, 2].map((k) => Math.max(a[k], b[k], c[k])));
    tree.near(box, (g) => {
      if (g <= f) return;
      const other = [0, 1, 2].map((k) => index[g * 3 + k]);
      if (other.some((i) => one.includes(i))) return;
      const [d, e, h] = other.map((i) => points[i]);
      if (through(a, b, d, e, h) || through(b, c, d, e, h) || through(c, a, d, e, h) || through(d, e, a, b, c) || through(e, h, a, b, c) || through(h, d, a, b, c)) found.push([f, g]);
    });
  }
  return found;
}

/**
 * The numbers of each spot of a weave, for a picture: Float32Arrays, three to a spot for position, normal and globe, two for stretch, one for the others.
 * stretch: the most and the least that the skin is drawn out there, 1: as on the ball.
 */
export function measure({ dirs, points, index }) {
  const n = dirs.length;
  const normal = new Float32Array(n * 3);
  const most = new Float64Array(n);
  const least = new Float64Array(n);
  const weight = new Float64Array(n);
  for (let f = 0; f < index.length; f += 3) {
    const [i, j, k] = [index[f], index[f + 1], index[f + 2]];
    const e1 = minus(points[j], points[i]);
    const e2 = minus(points[k], points[i]);
    const nn = cross(e1, e2);
    const size = length(nn);
    // On the ball: the same two sides, 7 cm from the middle.
    const g1 = minus(dirs[j], dirs[i]).map((v) => v * 7);
    const g2 = minus(dirs[k], dirs[i]).map((v) => v * 7);
    const x = unit(g1);
    const z = unit(cross(g1, g2));
    const y = cross(z, x);
    const [a, b, d] = [dot(g1, x), dot(g2, x), dot(g2, y)];
    let [hi, lo] = [1, 1];
    if (Math.abs(a * d) > 1e-14) {
      const fx = e1.map((v) => v / a);
      const fy = e2.map((v, q) => (v - fx[q] * b) / d);
      const [E, F, G] = [dot(fx, fx), dot(fx, fy), dot(fy, fy)];
      const root = Math.sqrt(Math.max(0, ((E - G) / 2) ** 2 + F * F));
      hi = Math.sqrt((E + G) / 2 + root);
      lo = Math.sqrt(Math.max(0, (E + G) / 2 - root));
    }
    for (const v of [i, j, k]) {
      // By the angle at the corner, so that how it is cut does not show.
      const [p, q, r] = v === i ? [i, j, k] : v === j ? [j, k, i] : [k, i, j];
      const s1 = unit(minus(points[q], points[p]));
      const s2 = unit(minus(points[r], points[p]));
      const w = Math.acos(Math.max(-1, Math.min(1, dot(s1, s2))));
      for (let c = 0; c < 3; c++) normal[v * 3 + c] += (nn[c] / (size || 1)) * w;
      most[v] += hi * w;
      least[v] += lo * w;
      weight[v] += w;
    }
  }
  const stretch = new Float32Array(n * 2);
  for (let v = 0; v < n; v++) {
    const l = Math.hypot(normal[v * 3], normal[v * 3 + 1], normal[v * 3 + 2]) || 1;
    for (let c = 0; c < 3; c++) normal[v * 3 + c] /= l;
    stretch[v * 2] = most[v] / (weight[v] || 1);
    stretch[v * 2 + 1] = least[v] / (weight[v] || 1);
  }
  return { position: Float32Array.from(points.flat()), globe: Float32Array.from(dirs.flat()), normal, stretch, index: Uint32Array.from(index) };
}

/** What the triangles of a mesh hold, cm³: three numbers to a spot. */
export function volumeIn(p, index) {
  let sum = 0;
  for (let f = 0; f < index.length; f += 3) {
    const [a, b, c] = [index[f] * 3, index[f + 1] * 3, index[f + 2] * 3];
    sum += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) + p[a + 1] * (p[b + 2] * p[c] - p[b] * p[c + 2]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  return sum / 6;
}

let sums = new Float64Array(0);
/** `measure` again for a mesh whose spots have moved: its `normal` and `stretch`, in place. The same numbers, with nothing made anew. */
export function remeasure({ position: p, globe: g, index, normal, stretch }) {
  const n = p.length / 3;
  if (sums.length < n * 3) sums = new Float64Array(n * 3);
  sums.fill(0, 0, n * 3);
  normal.fill(0);
  const corner = (ux, uy, uz, vx, vy, vz) => Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy + uz * vz) / (Math.sqrt((ux * ux + uy * uy + uz * uz) * (vx * vx + vy * vy + vz * vz)) || 1))));
  for (let f = 0; f < index.length; f += 3) {
    const [i, j, k] = [index[f] * 3, index[f + 1] * 3, index[f + 2] * 3];
    const [ux, uy, uz] = [p[j] - p[i], p[j + 1] - p[i + 1], p[j + 2] - p[i + 2]];
    const [vx, vy, vz] = [p[k] - p[i], p[k + 1] - p[i + 1], p[k + 2] - p[i + 2]];
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const size = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    // The same two sides on the ball: g1 along x, g2 in the plane of x and y.
    const [ax, ay, az] = [7 * (g[j] - g[i]), 7 * (g[j + 1] - g[i + 1]), 7 * (g[j + 2] - g[i + 2])];
    const [bx, by, bz] = [7 * (g[k] - g[i]), 7 * (g[k + 1] - g[i + 1]), 7 * (g[k + 2] - g[i + 2])];
    const a = Math.sqrt(ax * ax + ay * ay + az * az);
    const b = (ax * bx + ay * by + az * bz) / (a || 1);
    const d = Math.sqrt(Math.max(0, bx * bx + by * by + bz * bz - b * b));
    let [hi, lo] = [1, 1];
    if (a * d > 1e-14) {
      const [sx, sy, sz] = [ux / a, uy / a, uz / a];
      const [tx, ty, tz] = [(vx - sx * b) / d, (vy - sy * b) / d, (vz - sz * b) / d];
      const [E, F, G] = [sx * sx + sy * sy + sz * sz, sx * tx + sy * ty + sz * tz, tx * tx + ty * ty + tz * tz];
      const root = Math.sqrt(((E - G) / 2) ** 2 + F * F);
      hi = Math.sqrt((E + G) / 2 + root);
      lo = Math.sqrt(Math.max(0, (E + G) / 2 - root));
    }
    const wi = corner(ux, uy, uz, vx, vy, vz);
    const wj = corner(vx - ux, vy - uy, vz - uz, -ux, -uy, -uz);
    const wk = Math.PI - wi - wj;
    for (let c = 0; c < 3; c++) {
      const at = c === 0 ? i : c === 1 ? j : k;
      const w = c === 0 ? wi : c === 1 ? wj : wk;
      normal[at] += (nx / size) * w;
      normal[at + 1] += (ny / size) * w;
      normal[at + 2] += (nz / size) * w;
      sums[at] += hi * w;
      sums[at + 1] += lo * w;
      sums[at + 2] += w;
    }
  }
  for (let v = 0; v < n; v++) {
    const o = v * 3;
    const l = Math.sqrt(normal[o] ** 2 + normal[o + 1] ** 2 + normal[o + 2] ** 2) || 1;
    normal[o] /= l;
    normal[o + 1] /= l;
    normal[o + 2] /= l;
    stretch[v * 2] = sums[o] / (sums[o + 2] || 1);
    stretch[v * 2 + 1] = sums[o + 1] / (sums[o + 2] || 1);
  }
}
