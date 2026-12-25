import { RADIUS, ball, dot } from './globe.js';

/**
 * His triangles (docs/BODY.md part 3.3), the same ones for every recipe: a ball of even triangles, and round each hole, lid and collar a patch of its own, rings in the patch's own terms, close
 * together at its edge. Where a part goes its patch goes along: only the few triangles between the patch and the ball are laid anew, and no spot of his skin is asked for that.
 *
 * createWeb({ rows, fine, caps }) → { globe, index, count, drawn, … }
 *   rows: an edge of the twenty sides of the ball has so many triangles; fine: 1, 2, 3: each ring and each step of a patch in so many.
 *   inPatches: where in the index the patches begin, and after them the seams.
 *   globe: three numbers to a spot; index: three spots to a triangle, `drawn` numbers of it, the rest is room; a triangle that a patch covers has the same spot three times.
 * layWeb(web, caps): the same kinds of caps in the same order (fitsWeb), somewhere else or of another size.
 */

/** The rings of a patch, 0 in its middle … 1 at its edge: 0.55 is the edge of the hole; the lip rolls over right outside it. Of a collar: where it stands up. */
const RINGS = { hole: [0.11, 0.22, 0.33, 0.44, 0.52, 0.55, 0.58, 0.62, 0.68, 0.76, 0.87, 1], lids: [0.11, 0.22, 0.33, 0.44, 0.52, 0.55, 0.58, 0.62, 0.66, 0.72, 0.8, 0.89, 1], collar: [0.12, 0.22, 0.3, 0.38, 0.47, 0.58, 0.75, 1] };
const ROUND = { hole: 40, lids: 40, collar: 24 };

const balls = new Map();
function ballOf(rows) {
  if (!balls.has(rows)) {
    const { dirs, index } = ball(rows);
    const globe = new Float32Array(dirs.length * 3);
    dirs.forEach((d, i) => globe.set(d, i * 3));
    /** Which triangles are round a spot: at most six. */
    const round = new Int32Array(dirs.length * 6).fill(-1);
    for (let i = 0; i < index.length; i++) {
      let o = index[i] * 6;
      while (round[o] >= 0) o++;
      round[o] = Math.floor(i / 3);
    }
    balls.set(rows, { globe, index: Uint32Array.from(index), round });
  }
  return balls.get(rows);
}

/** A patch: its spots as [across, up] in shares of its reach, from its middle out, and its triangles; the last `around` spots are its edge, against the clock. */
function patchOf(type, fine) {
  const around = ROUND[type] * fine;
  const rings = RINGS[type].flatMap((to, i, all) => Array.from({ length: fine }, (_, k) => (i ? all[i - 1] : 0) + ((to - (i ? all[i - 1] : 0)) * (k + 1)) / fine));
  const flat = [0, 0];
  const index = [];
  rings.forEach((t, r) => {
    for (let i = 0; i < around; i++) {
      // Each ring stands half a step on: triangles, not squares cut in two.
      const a = ((i + (r % 2) / 2) / around) * 2 * Math.PI;
      flat.push(t * Math.cos(a), t * Math.sin(a));
      const next = (i + 1) % around;
      const [out, before] = [1 + r * around, 1 + (r - 1) * around];
      if (!r) index.push(0, out + i, out + next);
      else if (r % 2) index.push(before + i, out + i, before + next, before + next, out + i, out + next);
      else index.push(before + i, out + i, out + next, before + i, out + next, before + next);
    }
  });
  return { flat: Float64Array.from(flat), index, around, count: flat.length / 2 };
}
const patches = new Map();
const patchFor = (type, fine) => patches.get(`${type}${fine}`) ?? patches.set(`${type}${fine}`, patchOf(type, fine)).get(`${type}${fine}`);

/** So many triangles there is room for between a patch and the ball. */
const seamOf = (patch, rows) => patch.around + 40 + 14 * rows;

/** The web of about so many triangles for a body with these caps: { rows, fine }. */
export function websOf(triangles, caps) {
  const fine = triangles < 24000 ? 1 : triangles < 60000 ? 2 : 3;
  const its = caps.map(({ type }) => patchFor(type, fine));
  // Beside those of the ball that no patch covers: each patch, and the seam round it.
  const own = its.reduce((sum, { index, around }) => sum + index.length / 3 + around * 1.5, 0);
  const free = 1 - caps.reduce((sum, { cos }) => sum + (1 - cos) / 2, 0);
  return { fine, rows: Math.max(12, Math.round(Math.sqrt(Math.max(0, triangles - own) / (20 * free)))) };
}

/** A copy can be handed to another thread, or come from there: it is only lists and numbers. */
export function createWeb({ rows, fine, caps }) {
  const base = ballOf(rows);
  const kinds = caps.map(({ type }) => type);
  const its = kinds.map((type) => patchFor(type, fine));
  const spots = base.globe.length / 3;
  const count = its.reduce((sum, patch) => sum + patch.count, spots);
  const faces = base.index.length + its.reduce((sum, patch) => sum + patch.index.length, 0);
  const globe = new Float32Array(count * 3);
  const index = new Uint32Array(faces + its.reduce((sum, patch) => sum + seamOf(patch, rows) * 3, 0));
  globe.set(base.globe);
  index.set(base.index);
  let from = spots;
  let at = base.index.length;
  const first = its.map((patch) => {
    index.set(patch.index.map((i) => i + from), at);
    at += patch.index.length;
    from += patch.count;
    return from - patch.count;
  });
  const web = { rows, fine, kinds, spots, inPatches: base.index.length, faces, first, globe, index, count, covered: [], placed: [], drawn: faces };
  return layWeb(web, caps);
}

/** Whether these caps can take the place of those that it has. */
export const fitsWeb = ({ kinds }, caps) => caps.length === kinds.length && caps.every(({ type }, i) => type === kinds[i]);

const placeOf = ({ dir, east, reach }) => [...dir, ...east, reach].join();
/** Its patches to where these caps are, in place → web, whose `drawn` numbers of `index` are triangles. */
export function layWeb(web, caps) {
  const { rows, fine, spots, faces, globe, index, first } = web;
  const placed = caps.map(placeOf);
  if (placed.length === web.placed.length && placed.every((one, i) => one === web.placed[i])) return web;
  const base = ballOf(rows);
  for (const f of web.covered) index.set(base.index.subarray(f * 3, f * 3 + 3), f * 3);
  web.covered = [];
  const seams = [];
  caps.forEach((cap, c) => {
    const patch = patchFor(cap.type, fine);
    if (placed[c] !== web.placed[c]) lay(globe, cap, patch, first[c]);
    seams.push(...sew(web, base, cap, patch, first[c], seams));
  });
  if (faces + seams.length > index.length) throw new Error('web: no room for the seams');
  index.set(seams, faces);
  index.fill(0, faces + seams.length);
  return Object.assign(web, { placed, drawn: faces + seams.length });
}

/** The same without touching it: → { globe, placed }, where on the globe its spots will be. */
export function webAhead(web, caps) {
  const placed = caps.map(placeOf);
  const globe = web.globe.slice();
  caps.forEach((cap, c) => placed[c] !== web.placed[c] && lay(globe, cap, patchFor(cap.type, web.fine), web.first[c]));
  return { globe, placed };
}

function lay(globe, { reach, east, north, dir }, { flat, count }, start) {
  for (let i = 0; i < count; i++) {
    const [x, y] = [flat[i * 2] * reach, flat[i * 2 + 1] * reach];
    const z = Math.sqrt(Math.max(1e-6, RADIUS * RADIUS - x * x - y * y));
    for (let a = 0; a < 3; a++) globe[(start + i) * 3 + a] = (east[a] * x + north[a] * y + dir[a] * z) / RADIUS;
  }
}

/** Takes out what the patch covers, of the ball and of the seams so far (`seams`, in place) → the triangles that close the gap. */
function sew({ rows, spots, globe, index, covered }, base, { reach, east, north, dir }, patch, start, seams) {
  // A side of a triangle that has both its ends out of it does not come into it either.
  const side = (1.26 * RADIUS) / rows;
  const wide = Math.min(0.98, (reach * (1 + (side * side) / (8 * reach * reach))) / RADIUS);
  const cos = Math.sqrt(1 - wide * wide);
  const isIn = (i) => globe[i * 3] * dir[0] + globe[i * 3 + 1] * dir[1] + globe[i * 3 + 2] * dir[2] > cos;
  /** The sides of what is taken out that only one of the taken has: from → to. */
  const edges = new Map();
  const take = (a, b, c) => {
    for (const [p, q] of [[a, b], [b, c], [c, a]]) {
      // Whatever is on the other side of a side that comes in is taken as well, if it is not another patch.
      if ((p < spots || q < spots) && (isIn(p) || isIn(q))) continue;
      const back = edges.get(q);
      if (back?.includes(p)) back.splice(back.indexOf(p), 1);
      else edges.set(p, [...(edges.get(p) ?? []), q]);
    }
  };
  for (let i = 0; i < spots; i++) if (isIn(i)) for (let k = i * 6; k < i * 6 + 6 && base.round[k] >= 0; k++) {
    const o = base.round[k] * 3;
    if (index[o] === index[o + 1]) continue;
    take(index[o], index[o + 1], index[o + 2]);
    index[o + 1] = index[o + 2] = index[o];
    covered.push(o / 3);
  }
  const kept = [];
  for (let i = 0; i < seams.length; i += 3) {
    const [a, b, c] = [seams[i], seams[i + 1], seams[i + 2]];
    if (isIn(a) || isIn(b) || isIn(c)) take(a, b, c);
    else kept.push(a, b, c);
  }
  seams.splice(0, seams.length, ...kept);
  // Round the gap once; where it touches itself, round the rest of it from there.
  const round = (begin) => {
    const line = [begin];
    for (let here = edges.get(begin).pop(); here !== begin; here = edges.get(here).pop()) line.push(here);
    for (let i = 0; i < line.length; i++) if (edges.get(line[i]).length) line.splice(i, 0, ...round(line[i]));
    return line;
  };
  const loops = [];
  for (const [begin, to] of edges) if (to.length) loops.push(round(begin));
  // A crumb of the ball that is left among patches is closed by itself.
  const [loop, ...crumbs] = loops.sort((a, b) => b.length - a.length);
  const ring = Array.from({ length: patch.around }, (_, i) => start + patch.count - patch.around + i);
  // Seen from over the middle of the patch, angles as they are on the ball.
  const at = (i) => {
    const d = [globe[i * 3], globe[i * 3 + 1], globe[i * 3 + 2]];
    const k = 1 / (1 + dot(d, dir));
    return [dot(d, east) * k, dot(d, north) * k];
  };
  return [...close(loop, ring, at), ...crumbs.flatMap((line) => ears(line, at))];
}

const area = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

/**
 * The triangles between a closed line and another one in it, both against the clock; at: a spot → [x, y] seen from the middle of the inner one. Of all ways to go round both together the
 * one with the roundest triangles; none when each of them has a triangle that lies the wrong way round.
 */
function close(outer, inner, at) {
  const p = new Map([...outer, ...inner].map((i) => [i, at(i)]));
  const [n, m] = [outer.length, inner.length];
  let start = 0;
  const far = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
  for (let i = 1; i < n; i++) if (far(p.get(outer[i]), p.get(inner[0])) < far(p.get(outer[start]), p.get(inner[0]))) start = i;
  const [a, b] = [Array.from({ length: n + 1 }, (_, i) => outer[(start + i) % n]), Array.from({ length: m + 1 }, (_, k) => inner[k % m])];
  const [pa, pb] = [a.map((i) => p.get(i)), b.map((i) => p.get(i))];
  /** What the best way costs to where i of the outer and k of the inner line are done, and which of the two it came by. Only where they are about as far round. */
  const wide = Math.ceil(m * 0.12) + 4;
  const cost = new Float64Array((n + 1) * (m + 1)).fill(Infinity);
  const by = new Uint8Array(cost.length);
  cost[0] = 0;
  const price = (u, v, w) => {
    const size = area(u, v, w);
    return size <= 0 ? Infinity : (far(u, v) + far(v, w) + far(w, u)) / size;
  };
  for (let i = 0; i <= n; i++) {
    const middle = (i * m) / n;
    for (let k = Math.max(0, Math.floor(middle - wide)); k <= Math.min(m, Math.ceil(middle + wide)); k++) {
      const o = i * (m + 1) + k;
      if (i && cost[o - m - 1] < Infinity) {
        const c = cost[o - m - 1] + price(pa[i - 1], pa[i], pb[k]);
        if (c < cost[o]) [cost[o], by[o]] = [c, 1];
      }
      if (k && cost[o - 1] < Infinity) {
        const c = cost[o - 1] + price(pa[i], pb[k], pb[k - 1]);
        if (c < cost[o]) [cost[o], by[o]] = [c, 2];
      }
    }
  }
  if (cost[cost.length - 1] === Infinity) return ears([...a, ...b.reverse()], (i) => p.get(i));
  const list = [];
  for (let i = n, k = m; i || k;) {
    if (by[i * (m + 1) + k] === 1) list.push(a[i - 1], a[i], b[k]), i--;
    else list.push(a[i], b[k], b[k - 1]), k--;
  }
  return list;
}

/** Any closed line, ear after ear, the roundest first; where it comes too near to itself for one that nothing is in, the best that there is: it is closed, whatever it is like. */
function ears(line, p) {
  const list = [];
  const rest = [...line];
  while (rest.length > 3) {
    let best = null;
    let any = null;
    for (let i = 0; i < rest.length; i++) {
      const [a, b, c] = [rest[(i + rest.length - 1) % rest.length], rest[i], rest[(i + 1) % rest.length]];
      const size = area(p(a), p(b), p(c));
      if (a === c) continue;
      const long = Math.max(...[[a, b], [b, c], [c, a]].map(([u, v]) => (p(u)[0] - p(v)[0]) ** 2 + (p(u)[1] - p(v)[1]) ** 2));
      const round = size / long;
      if (!any || round > any.round) any = { i, round, three: [a, b, c] };
      if (size <= 0 || (best && round <= best.round)) continue;
      if (rest.some((q) => q !== a && q !== b && q !== c && area(p(a), p(b), p(q)) >= 0 && area(p(b), p(c), p(q)) >= 0 && area(p(c), p(a), p(q)) >= 0)) continue;
      best = { i, round, three: [a, b, c] };
    }
    best ??= any;
    list.push(...best.three);
    rest.splice(best.i, 1);
  }
  return [...list, ...rest];
}
