import { RADIUS, VOLUME, along, angle, ball, clamp, cross, dirOf, dot, frameAt, length, minus, times, unit } from './globe.js';
import { createFlesh, solve } from './flesh.js';
import { createCaps, look, seat, throughCap } from './holes.js';
import { createWeb, fitsWeb, layWeb, webAhead } from './web.js';
import { createTree, crossings, measure, remeasure, volumeIn, volumeOf, weave } from './mesh.js';
import { KINDS, seenOf, sunkOf } from './parts.js';
import { applyPose, poseFrame, unpose } from './pose.js';
import { overlapping, validate } from './recipe.js';

/**
 * Gotchii's body (docs/BODY.md): a recipe → where every spot of him is. Every view draws him from this and from nothing else. Pure: no three.js, no DOM.
 * Points are in the body's frame, cm: +X right, +Y up, +Z to the player, the surface he lies on is y = 0, his middle over the origin.
 */

export { AT_REST, DENTS, POSE_GLSL, REST, applyPose, poseAll, poseFrame, poseNumbers, pressedAt, unpose } from './pose.js';
export { MATERIAL, createMotion, materialOf } from './material.js';
export { DEG, RADIUS, VOLUME, angle, ball, dirOf, frameAt, placeOf, walk } from './globe.js';
export { KINDS, SHOWS, seenOf, sunkOf } from './parts.js';
export { FORMAT, LIMITS, settle, tidy, validate } from './recipe.js';
export { volumeOf } from './mesh.js';

/** How much of his shape is left inside out: the lining is drawn tight. */
const INSIDE = 0.55;
/**
 * How he lies on a table. soft: how round the edge of his flat underside is, cm; slope: what is under it goes on down by so little; roll: his weight pushes him
 * out by so much of his width, most at the height `at`, over `over` cm up and down: the soft roll that he sits on.
 * sinks: a filling runs down to where he undercuts, till he stands there as wide as he is over it (`share` of that way, up to the height `high`); where he is hollow
 * over the table already it finds no room, so that no foot grows out under him. `up`: how far over the table it is felt, cm.
 */
const LIE = { soft: 0.42, slope: 0.012, roll: 0.05, at: 3, over: 2.6, sinks: { share: 0.9, high: 6.5, up: 1.8, most: 0.16 } };
/** The healthy one (`calm`) stands rounder: his outline is that of the pixel 3D (docs/BODY.md part 2.6). */
const ROUNDER = { soft: 0.75, slope: 0.05, roll: 0.05, at: 3, over: 2.6 };
/** The triangles that a ray is looked for on. */
const PROBE = { rows: 26, fine: 1 };
/** What he weighs himself on: a ball, and then the triangles of web.js, which hold so much of what he does: as much as those that the first shapes were weighed on. */
let BALL = null;
const SCALES = { rows: 16, fine: 1, holds: 1.00045 };
/** From the lowest to the highest of these spots, three numbers each. */
function boxIn(position) {
  const [least, most] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  for (let i = 0; i < position.length; i += 3) for (let a = 0; a < 3; a++) {
    const v = position[i + a];
    if (v < least[a]) least[a] = v;
    if (v > most[a]) most[a] = v;
  }
  return { least, most };
}
/** In so many pieces a ray is bent. */
const BENDS = 48;

/** The spots that he is weighed by, of the one before: { words, before, points }; before: as they were before the last stroke. While he is shaped by one stroke only that one is worked out. */
let weights = null;
function weighed(flesh, dirs) {
  const { words, count } = flesh;
  const isSame = (n) => weights?.words.length === words.length && words.slice(0, n).every((word, i) => word === weights.words[i]);
  if (!isSame(words.length)) {
    const upTo = Math.max(0, count - 1);
    // (Before the first stroke there is only the cast: that goes along with it.)
    const before = isSame(words.length - 1) ? weights.before : dirs.map((d) => (upTo ? flesh.move(times(d, RADIUS), 0, upTo) : times(d, RADIUS)));
    weights = { words, before, points: before.map((p) => flesh.move([...p], upTo)) };
  }
  // A copy: they are laid down next.
  return weights.points.map((p) => [...p]);
}

/** The square of how long a direction is, from which on it is one of his skin: what is under it by less than a ten thousandth of a cm is on it. */
const ON_SKIN = (1 - 1e-5) ** 2;

/**
 * recipe: validated. inside: he is inside out, his lining on the outside, and a part is as deep as it was far from his middle.
 * lying: his underside is flat on y = 0; false: he is held.
 * measured: what `body.measured` of one just like him was, made elsewhere (the slow part of this). like: the body before this one, of a recipe that is being changed: its size is
 * taken, near enough, until `fit()` finds his own, and so are the triangles that rays are looked for on; it is not asked any more.
 */
export function createBody(recipe, { inside = false, lying = true, measured = null, like = null } = {}) {
  const wrong = validate(recipe);
  if (wrong.length) throw new Error(`Not a body: ${wrong.join('; ')}`);
  const flesh = createFlesh(recipe.flesh, inside ? INSIDE : 1);
  const caps = createCaps(recipe.parts ?? [], flesh, inside, recipe.surface?.calm ?? 0);

  // ─── From the shape to where it lies ───
  const lie = (recipe.surface?.calm ?? 0) > 0.5 ? ROUNDER : LIE;
  let [cx, cz, floor, size, drop] = [0, 0, 0, like?.measured.numbers[3] ?? 1, 0];
  /** The height over the floor after he lay down on it, from the one before: always growing, so nothing goes through anything. */
  const down = (h) => lie.slope * h + (1 - lie.slope) * lie.soft * (h > 30 * lie.soft ? h / lie.soft : Math.log1p(Math.exp(h / lie.soft)));
  /** How much there is to fill at his foot, all round him: as a sum of five waves over the way round. */
  const fills = [0, 0, 0, 0, 0];
  const spread = (h, x, z) => {
    const k = 1 + lie.roll * Math.exp(-(((h - lie.at) / lie.over) ** 2));
    if (!lie.sinks) return k;
    const r = Math.hypot(x, z);
    const [c, s] = r > 1e-9 ? [x / r, z / r] : [1, 0];
    const room = fills[0] + fills[1] * c + fills[2] * s + fills[3] * (c * c - s * s) + fills[4] * 2 * c * s;
    return k + room * Math.exp(-((Math.max(0, h - 0.3) / lie.sinks.up) ** 2));
  };
  function settleDown(p) {
    const h = p[1] - floor;
    const k = lying ? spread(h, p[0] - cx, p[2] - cz) * size : size;
    p[0] = (p[0] - cx) * k;
    p[2] = (p[2] - cz) * k;
    p[1] = ((lying ? down(h) : h) - drop) * size;
    return p;
  }
  function getUp(p) {
    const want = p[1] / size + drop;
    let h = want;
    if (lying) for (let i = 0; i < 60; i++) {
      const slope = lie.slope + (1 - lie.slope) / (1 + Math.exp(-h / lie.soft));
      const step = (down(h) - want) / slope;
      h -= clamp(step, -2, 2);
      if (Math.abs(step) < 1e-10) break;
    }
    const k = lying ? spread(h, p[0], p[2]) * size : size;
    p[0] = p[0] / k + cx;
    p[2] = p[2] / k + cz;
    p[1] = h + floor;
    return p;
  }

  /** Inside out, what a hole leads to is his outer skin. */
  const lined = (wall) => (inside ? 1 - wall : wall);
  let hole = null;
  /** The skin at a direction, into `out`. */
  function skin(d, out) {
    hole = null;
    look.wall = 0;
    look.rim = 0;
    for (const cap of caps) {
      if (d[0] * cap.dir[0] + d[1] * cap.dir[1] + d[2] * cap.dir[2] <= cap.cos) continue;
      hole = cap;
      return settleDown(throughCap(cap, d[0], d[1], d[2], flesh, out));
    }
    out[0] = d[0] * RADIUS;
    out[1] = d[1] * RADIUS;
    out[2] = d[2] * RADIUS;
    return settleDown(flesh.move(out));
  }
  /** The flesh `cm` under the skin, as if every hole were sealed: opening one never moves a part. */
  function under(d, cm, out) {
    const r = RADIUS - cm;
    out[0] = d[0] * r;
    out[1] = d[1] * r;
    out[2] = d[2] * r;
    return settleDown(flesh.move(out));
  }

  /** From the lowest to the highest of these points → { least, most } */
  const boxOf = (points) => ({ least: [0, 1, 2].map((a) => points.reduce((v, p) => Math.min(v, p[a]), Infinity)), most: [0, 1, 2].map((a) => points.reduce((v, p) => Math.max(v, p[a]), -Infinity)) });
  let box = null;
  if (measured) {
    [cx, cz, floor, size, drop] = measured.numbers;
    fills.splice(0, fills.length, ...measured.fills);
    box = measured.box;
  } else {
    const { dirs, index } = (BALL ??= ball(14));
    const points = weighed(flesh, dirs);
    const all = volumeOf(points, index);
    for (let f = 0; f < index.length; f += 3) {
      const [a, b, c] = [points[index[f]], points[index[f + 1]], points[index[f + 2]]];
      const v = dot(a, cross(b, c)) / 6 / all / 4;
      cx += v * (a[0] + b[0] + c[0]);
      cz += v * (a[2] + b[2] + c[2]);
    }
    const low = Math.min(...points.map((p) => p[1]));
    floor = lying ? low + (recipe.flesh?.sag ?? 0) : low;
    drop = lying ? down(low - floor) : 0;
    if (lying && lie.sinks) {
      const { share, high, most } = lie.sinks;
      const AROUND = 32;
      const some = points.filter((p) => p[1] >= floor && p[1] - floor <= high);
      for (let i = 0; i < AROUND; i++) {
        const [c, s] = [Math.cos((i / AROUND) * 2 * Math.PI), Math.sin((i / AROUND) * 2 * Math.PI)];
        // As wide as he stands that way up to there, and at his foot.
        let [wide, foot] = [0, 0];
        for (const [x, y, z] of some) {
          const far = (x - cx) * c + (z - cz) * s;
          wide = Math.max(wide, far);
          foot = Math.max(foot, far - 4 * Math.max(0, y - floor - 1));
        }
        const room = clamp((share * wide) / Math.max(foot, 1) - 1, 0, most);
        [1, 2 * c, 2 * s, 2 * (c * c - s * s), 4 * c * s].forEach((wave, k) => { fills[k] += (room * wave) / AROUND; });
      }
    }
    if (like) box = boxOf(points.map(settleDown));
    else {
      // What the holes and the lying down took or gave goes back into his size.
      const { globe, index: of } = createWeb({ ...SCALES, caps });
      const own = new Float32Array(globe.length);
      const spot = [0, 0, 0];
      for (let i = 0; i < own.length; i += 3) own.set(skin([globe[i], globe[i + 1], globe[i + 2]], spot), i);
      size = Math.cbrt((SCALES.holds * VOLUME) / volumeIn(own, of));
      box = boxIn(own.map((v) => v * size));
    }
  }

  // ─── Rays ───
  let probe = null;
  let before = like?.probe ?? null;
  const probed = () => {
    if (before) {
      const points = before.dirs.map((d) => skin(d, [0, 0, 0]));
      before.tree.move(points);
      probe = { ...before, points };
      before = null;
    }
    if (!probe) {
      const threes = (list) => Array.from({ length: list.length / 3 }, (_, i) => [list[i * 3], list[i * 3 + 1], list[i * 3 + 2]]);
      const { globe, index } = createWeb({ ...PROBE, caps });
      const points = threes(body.many(globe));
      probe = { dirs: threes(globe), points, index, tree: createTree(points, index) };
    }
    return probe;
  };
  const EPS = 2e-4;
  /** On one side only: nearer, for the edge of a lid is sharp. */
  const BESIDE = 5e-5;
  const posed = (p, numbers) => (numbers ? applyPose(p, numbers) : p);
  /** Two sides of the skin at `d`, along `frame`, per rad; here: where that spot is, when it is known: then it is asked only on one side of it. */
  function slopes(d, { east, north }, numbers, here = null) {
    const step = (side, k) => posed(skin(unit(along(d, side, k)), [0, 0, 0]), numbers);
    if (here) return [east, north].map((side) => times(minus(step(side, BESIDE), here), 1 / BESIDE));
    return [east, north].map((side) => times(minus(step(side, EPS), step(side, -EPS)), 1 / (2 * EPS)));
  }

  /** What a ray meets when he is posed: the ray is bent instead, into the shape at rest, in short pieces. */
  function bent(tree, from, line, numbers) {
    const middle = applyPose([0, body.box.most[1] / 2, 0], numbers);
    const near = dot(minus(middle, from), line);
    const far = Math.max(...body.box.most.map((v, a) => v - body.box.least[a])) * 1.1;
    const start = Math.max(0, near - far);
    const piece = (near + far - start) / BENDS;
    const found = [];
    let a = unpose(along(from, line, start), numbers);
    for (let i = 1; i <= BENDS && piece > 0; i++) {
      const b = unpose(along(from, line, start + i * piece), numbers);
      const way = minus(b, a);
      for (const hit of tree.ray(a, way, 0)) if (hit.away < 1) found.push({ ...hit, away: start + (i - 1 + hit.away) * piece });
      a = b;
    }
    return found;
  }

  /** How far it is through him from a spot of the skin, straight in, cm; to the wall of a hole, when that is nearer. */
  function thicknessAt(position, normal) {
    const { tree } = probed();
    const start = along(position, normal, -0.06);
    for (const { away, into } of tree.ray(start, times(normal, -1))) if (!into) return away + 0.06;
    return 0.06;
  }

  function fill(dir, depth, spot) {
    const frame = frameAt(dir);
    const cm = (depth / 100) * RADIUS;
    if (depth === 0) {
      skin(dir, spot.position);
      spot.hole = hole?.id ?? null;
      spot.wall = lined(look.wall);
      spot.rim = look.rim;
    } else {
      under(dir, cm, spot.position);
      spot.hole = null;
      spot.wall = lined(0);
      spot.rim = 0;
    }
    const [e, n] = depth === 0 ? slopes(dir, frame, null, spot.position) : [frame.east, frame.north].map((side) => times(minus(under(unit(along(dir, side, EPS)), cm, [0, 0, 0]), under(unit(along(dir, side, -EPS)), cm, [0, 0, 0])), 1 / (2 * EPS)));
    const out = cross(e, n);
    const big = length(out);
    const outward = big > 1e-9 ? times(out, 1 / big) : unit(minus(under(dir, cm - 0.01, [0, 0, 0]), spot.position));
    const r = Math.max(RADIUS - cm, 1e-6);
    const [le, ln] = [length(e), length(n)];
    spot.dir = dir;
    spot.depth = depth;
    spot.normal = outward;
    spot.east = le > 1e-9 ? times(e, 1 / le) : frame.east;
    spot.north = cross(outward, spot.east);
    spot.stretch = [le / r, ln / r, big / (r * r)];
    return spot;
  }

  /** Triangles with what a picture needs to know of each of their spots. */
  function numbered(woven, thickness) {
    const count = woven.dirs.length;
    const numbers = measure(woven);
    const [wall, rim, thick] = [new Float32Array(count).fill(lined(0)), new Float32Array(count), new Float32Array(thickness ? count : 0)];
    const p = [0, 0, 0];
    for (let i = 0; i < count; i++) {
      const d = woven.dirs[i];
      const near = caps.some((cap) => dot(d, cap.dir) > cap.cos);
      if (near) {
        skin(d, p);
        wall[i] = lined(look.wall);
        rim[i] = look.rim;
      }
      if (thickness) thick[i] = thicknessAt(woven.points[i], Array.from(numbers.normal.subarray(i * 3, i * 3 + 3)));
    }
    return { ...numbers, thickness: thick, wall, rim, count, full: volumeIn(numbers.position, numbers.index) / VOLUME };
  }

  /** The mesh of triangles that go along with him (web.js): `web` is what layWeb() needs of it. */
  function webbed({ rows, fine, thickness }) {
    const web = createWeb({ rows, fine, caps });
    const { count, globe, index } = web;
    const [three, two, one] = [3, 2, 1].map((n) => () => new Float32Array(count * n));
    const mesh = { position: three(), normal: three(), globe, stretch: two(), thickness: one(), wall: one(), rim: one(), index, count, web, full: 1 };
    const p = [0, 0, 0];
    for (let i = 0; i < count; i++) {
      skin([globe[i * 3], globe[i * 3 + 1], globe[i * 3 + 2]], p);
      mesh.position.set(p, i * 3);
      mesh.wall[i] = lined(look.wall);
      mesh.rim[i] = look.rim;
    }
    remeasure(mesh);
    mesh.full = volumeIn(mesh.position, index) / VOLUME;
    if (thickness) mesh.thickness.set(body.thicken(mesh));
    return mesh;
  }

  /** Every spot of the mesh to where it is: in JS. */
  function layHere(mesh) {
    const { globe, position, wall, rim } = mesh;
    /** The spots of the ball itself: they are always the same ones. */
    const plain = (mesh.web?.spots ?? 0) * 3;
    const [d, p] = [[0, 0, 0], [0, 0, 0]];
    // While one stroke is changed again and again, what those before it do to the ball is the same: it is kept, where that many of them brought each spot that no hole touches.
    const words = flesh.words;
    const was = mesh.way;
    let same = 0;
    while (was && same < words.length && words[same] === was.words[same]) same++;
    const isKept = same > 0 && was.upTo === same - 1;
    const upTo = Math.max(0, same - 1);
    const at = was?.at ?? new Float32Array(position.length);
    mesh.way = { words, upTo, at };
    if (!isKept) at.fill(0);
    for (let i = 0; i < position.length; i += 3) {
      d[0] = globe[i];
      d[1] = globe[i + 1];
      d[2] = globe[i + 2];
      if (i < plain && !caps.some(({ dir, cos }) => d[0] * dir[0] + d[1] * dir[1] + d[2] * dir[2] > cos)) {
        if (!at[i] && !at[i + 1] && !at[i + 2]) {
          for (let a = 0; a < 3; a++) p[a] = d[a] * RADIUS;
          // (Nothing before the first stroke but the cast: that goes along with it.)
          if (upTo) at.set(flesh.move(p, 0, upTo), i);
        } else for (let a = 0; a < 3; a++) p[a] = at[i + a];
        settleDown(flesh.move(p, upTo));
        for (let a = 0; a < 3; a++) position[i + a] = p[a];
        wall[i / 3] = lined(0);
        rim[i / 3] = 0;
        continue;
      }
      skin(d, p);
      position[i] = p[0];
      position[i + 1] = p[1];
      position[i + 2] = p[2];
      wall[i / 3] = lined(look.wall);
      rim[i / 3] = look.rim;
    }
  }
  /** What was asked of him by `told()`, by its name; and what is known of that, since the card told it with his mesh. */
  const asked = new Map();
  /** What the one before was asked. (Not the one before itself: each would keep all those before it.) */
  const askedBefore = like?.asked ?? null;
  /** With `measured` too he has the same skin as that one. */
  const toldBefore = like && measured ? like.answers : null;
  const known = new Map();
  /** All that was asked of the one before, of this one, in the order in which the card takes it: first what is in the flesh, then what is in each cap. → { points, starts, order, names: [[key, from, count]] } */
  function questions() {
    const names = [];
    const lists = [];
    let count = 0;
    for (const [key, make] of askedBefore ?? []) {
      const list = make(body);
      if (!list) continue;
      names.push([key, make, count, list.length / 3]);
      lists.push(list);
      count += list.length / 3;
    }
    const [own, group] = [new Float32Array(count * 3), new Uint8Array(count)];
    const starts = new Uint32Array(caps.length + 2);
    let n = 0;
    for (const list of lists) for (let i = 0; i < list.length; i += 3, n++) {
      const [x, y, z] = [list[i], list[i + 1], list[i + 2]];
      const isSkin = x * x + y * y + z * z > ON_SKIN;
      if (isSkin) for (let c = 0; c < caps.length; c++) if (x * caps[c].dir[0] + y * caps[c].dir[1] + z * caps[c].dir[2] > caps[c].cos) {
        group[n] = c + 1;
        break;
      }
      own[n * 3] = x;
      own[n * 3 + 1] = y;
      own[n * 3 + 2] = z;
      starts[group[n] + 1]++;
    }
    for (let g = 1; g < starts.length; g++) starts[g] += starts[g - 1];
    const next = starts.slice();
    const [points, order] = [new Float32Array(count * 3), new Uint32Array(count)];
    for (let i = 0; i < count; i++) {
      const to = (order[i] = next[group[i]]++);
      for (let a = 0; a < 3; a++) points[to * 3 + a] = own[i * 3 + a];
    }
    return { points, starts, order, names, dirs: own };
  }
  /** What the card is asked for (card.js). at: webAhead(), when his mesh is still that of the one before. */
  function askOf(card, mesh, at) {
    // The pocket behind a lid has a way of its own, found with the first spot of it.
    for (const cap of caps) if (cap.type === 'lids') skin(cap.dir, [0, 0, 0]);
    const asks = questions();
    return { card, mesh, asks, ask: card.ask(mesh, { numbers: flesh.numbers, caps, lie, now: { cx, cz, floor, drop, size, lying }, fills, lined, asks }, at) };
  }
  let ahead = null;
  /** The same by the graphics card → whether it did. */
  function layOn(card, mesh) {
    // Where two of them share skin, the first has it: that is found out here.
    const shared = caps.flatMap((a, i) => caps.slice(i + 1).filter((b) => angle(a.dir, b.dir) < a.angle + b.angle).flatMap((b) => [[a, b], [b, a]]));
    mesh.way = null;
    let it = ahead?.card === card && ahead.mesh === mesh ? ahead : null;
    ahead = null;
    let told = it && card.take(mesh, it.ask);
    if (!told) {
      it = askOf(card, mesh);
      told = card.take(mesh, it.ask);
    }
    if (!told) return false;
    const { asks } = it;
    for (const [key, make, from, count] of asks.names) {
      const list = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) for (let a = 0; a < 3; a++) list[i * 3 + a] = told[asks.order[from + i] * 3 + a];
      known.set(key, { make, list, dirs: asks.dirs.subarray(from * 3, (from + count) * 3) });
    }
    const { first } = mesh.web;
    const p = [0, 0, 0];
    for (const [cap, other] of shared) {
      const i = caps.indexOf(cap);
      for (let n = first[i]; n < (first[i + 1] ?? mesh.count); n++) {
        const d = [0, 1, 2].map((a) => mesh.globe[n * 3 + a]);
        if (dot(d, other.dir) <= other.cos) continue;
        mesh.position.set(skin(d, p), n * 3);
        mesh.wall[n] = lined(look.wall);
        mesh.rim[n] = look.rim;
      }
    }
    return true;
  }

  const body = {
    recipe, inside, lying,
    /** cm³ of flesh, for every shape. */
    volume: VOLUME,
    /**
     * The one question: the spot at a place ([az, el]) or a unit vector, `depth` % of the way to his middle.
     * → { dir, depth, position, normal, east, north, stretch: [along east, along north, of its area], hole, wall, rim }
     * numbers: poseNumbers() of the pose he is in; without it: at rest. The stretch is that of the rest.
     * Depth 0 is the skin itself, down into its holes: `hole` names the part whose cap it is in, wall: 0 outer skin … 1 lining, rim: 1 on an edge.
     */
    at(where, depth = 0, numbers = null) {
      const spot = fill(where.length === 2 ? dirOf(where) : unit(where), depth, { position: [0, 0, 0] });
      if (!numbers) return spot;
      const { position, out, across } = poseFrame({ position: spot.position, out: spot.normal, up: spot.north }, numbers);
      return { ...spot, position, normal: out, east: across, north: cross(out, across) };
    },
    /** Only the positions, of many at once: `dirs` three numbers each, `depth` one number or one each; into `out` (a Float32Array). */
    many(dirs, depth = 0, out = new Float32Array(dirs.length)) {
      const d = [0, 0, 0];
      const p = [0, 0, 0];
      const each = typeof depth === 'number' ? null : depth;
      for (let i = 0; i < dirs.length; i += 3) {
        d[0] = dirs[i];
        d[1] = dirs[i + 1];
        d[2] = dirs[i + 2];
        const deep = each ? each[i / 3] : depth;
        if (deep === 0) skin(d, p);
        else under(d, (deep / 100) * RADIUS, p);
        out[i] = p[0];
        out[i + 1] = p[1];
        out[i + 2] = p[2];
      }
      return out;
    },
    /**
     * Many spots that whoever draws him wants of each of his shapes: where they are, or null when that is not known yet: then they are asked one by one, or by many(). make(body) → three numbers to a
     * spot: a unit vector on the globe is on his skin, a shorter one in his flesh, 1 − its depth. What was asked of the one before under a name is asked of the next one (`like` it) by itself,
     * together with his mesh, where the graphics card does that (`fit`). So make() knows only the body that it is given, and the same name is the same question.
     */
    told(key, make) {
      asked.set(key, make);
      if (!known.has(key) && toldBefore?.has(key)) {
        // Only how something on him looks is another: what is where it was needs no new answer.
        const [was, dirs] = [toldBefore.get(key), make(body)];
        if (dirs && dirs.length === was.dirs.length && dirs.every((v, i) => v === was.dirs[i])) known.set(key, { ...was, make });
      }
      return known.get(key)?.list ?? null;
    },
    get asked() { return asked.size ? asked : askedBefore; },
    get answers() { return known; },
    /** The `thickness` of a mesh, for one that was made without it or has moved. */
    thicken({ position, normal }) {
      return Float32Array.from({ length: position.length / 3 }, (_, i) => thicknessAt([position[i * 3], position[i * 3 + 1], position[i * 3 + 2]], [normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2]]));
    },
    /** How much flesh is behind a spot, straight in, cm. */
    thickness: (spot) => thicknessAt(spot.position, spot.normal),
    /** The reverse: where in the flesh a point is → { dir, depth }; under 0 it is out of him. Holes count as flesh. isLifted: the point is of him as `lifted` has him. */
    where(point, numbers = null, isLifted = false) {
      const at = numbers ? unpose([...point], numbers) : [...point];
      const p = flesh.back(isLifted ? [at[0] / size + cx, at[1] / size + floor + drop, at[2] / size + cz] : getUp(at));
      const r = length(p);
      return { dir: unit(p), depth: (1 - r / RADIUS) * 100 };
    },
    /** A spot of him as he lies → where the same flesh is when he is held, with nothing flat under him; his middle and his top stay where they are. */
    lifted(point) {
      const p = getUp([...point]);
      return [(p[0] - cx) * size, (p[1] - floor - drop) * size, (p[2] - cz) * size];
    },
    /** Every spot of the skin that a ray meets, the nearest first → [{ …at(dir), away, into }]; into: it goes into him there. */
    rays(from, direction, numbers = null) {
      const line = unit(direction);
      const { tree, dirs, index } = probed();
      const met = numbers ? bent(tree, from, line, numbers) : tree.ray(from, line);
      return met.map(({ face, away, u, v, into }) => {
        const [a, b, c] = [0, 1, 2].map((k) => dirs[index[face * 3 + k]]);
        const first = unit([0, 1, 2].map((k) => a[k] * (1 - u - v) + b[k] * u + c[k] * v));
        // Newton, from the triangle onto the skin itself.
        let d = first;
        let far = away;
        let best = { d, far, miss: Infinity };
        for (let step = 0; step < 10; step++) {
          const miss = minus(posed(skin(d, [0, 0, 0]), numbers), along(from, line, far));
          const size = length(miss);
          if (size < best.miss) best = { d, far, miss: size };
          if (size < 1e-6) break;
          const frame = frameAt(d);
          const [e, n] = slopes(d, frame, numbers);
          const [x, y, z] = solve([e, n, times(line, -1)], miss);
          const k = Math.min(1, 0.05 / Math.hypot(x, y));
          d = unit(along(along(d, frame.east, -x * k), frame.north, -y * k));
          far -= z * k;
        }
        return { ...body.at(best.d, 0, numbers), away: best.far, into };
      }).sort((p, q) => p.away - q.away);
    },
    /** The triangles that rays are looked for on, when there are any yet: for the next one that is `like` him. */
    get probe() { return probe ?? before; },
    /** The first of them, or null. */
    hit: (from, direction, numbers = null) => body.rays(from, direction, numbers)[0] ?? null,
    /**
     * The skin as triangles for a picture. edge: the longest side, cm; most: how many spots at most; thickness: false leaves that out (it is the slow part); lips: as in mesh.js.
     * rows, fine: in the place of all of these, the triangles that go along with him, whatever is changed (web.js; websOf(): for about so many).
     * → { position, normal, globe (three to a spot), stretch (two: the most, the least), thickness, wall, rim (one), index, count }
     * globe: the spot's place on the ball: what sticks to the skin is found by it.
     */
    mesh({ rows = 0, fine = 1, edge = 0.3, most = 200000, thickness = true, lips = 1 } = {}) {
      if (rows) return webbed({ rows, fine, thickness });
      return numbered(weave({ skin, caps, edge, most, lips }), thickness);
    },
    /** For fit() a picture later, with the same mesh and card, which does not wait then: the card begins now. The mesh stays that of the one before until then. */
    ask(mesh, card) {
      if (card && mesh.web && fitsWeb(mesh.web, caps)) ahead = askOf(card, mesh, webAhead(mesh.web, caps));
    },
    /**
     * The triangles of another of him, moved to where this one is: what `mesh()` gave, changed in place (docs/BODY.md part 3.7). Its thickness stays as it was.
     * card: cardOf() of card.js, for the graphics card to do it; null: it is done here.
     */
    fit(mesh, card = null) {
      const { placed } = mesh.web ?? {};
      if (mesh.web) layWeb(mesh.web, caps);
      // Whether other spots are joined now.
      mesh.isRelaid = placed !== mesh.web?.placed;
      const { position, index } = mesh;
      const isOnCard = Boolean(card && mesh.web && layOn(card, mesh));
      if (!isOnCard) layHere(mesh);
      // These triangles hold always the same share of what he holds: `full`.
      const k = Math.cbrt((mesh.full * VOLUME) / volumeIn(position, index));
      size *= k;
      for (let i = 0; i < position.length; i++) position[i] *= k;
      for (const { list } of known.values()) for (let i = 0; i < list.length; i++) list[i] *= k;
      body.box = boxIn(position);
      if (isOnCard) {
        // Of the ball itself it said that as well, where it lies there; round the parts it is measured, as always.
        const { spots } = mesh.web;
        for (let i = 0; i < spots * 2; i++) mesh.stretch[i] *= k;
        remeasure(mesh, spots, mesh.web.inPatches);
      } else remeasure(mesh);
      place();
      return mesh;
    },
    /** What took long to find out about him: for `createBody` of the same recipe on another thread. */
    get measured() { return { numbers: [cx, cz, floor, size, drop], fills: [...fills], box: body.box }; },
    /**
     * Where each part is: its middle `position`, `out` (away from him), `up` (its own north, after its turn), `across`; `surface`: the spot of the skin over it;
     * `sunk` cm under the skin; `seen`: 'outside' | 'on' | 'half' | 'under' | 'deep'. Everything else as in the recipe.
     */
    parts: [],
    part: (id) => body.parts.find((part) => part.id === id) ?? null,
    /** Along the part's own place: the skin `x` cm across and `y` cm up from it, on the resting ball. */
    beside(id, x, y) {
      const { dir, across, up } = holds.get(id);
      return unit(along(along(dir, across, x / RADIUS), up, y / RADIUS));
    },
    /** { least: [x, y, z], most: [x, y, z] }, cm */
    box,
    /** Which caps the skin has: for a mesh of one's own, and for the checks. */
    caps,
  };

  const holds = new Map();
  function place() {
    body.parts = [];
    for (const part of recipe.parts ?? []) {
      const dir = dirOf(part.at);
      const { east, north } = frameAt(dir, part.turn ?? 0);
      holds.set(part.id, { dir, across: east, up: north });
      const sunk = sunkOf(part, inside);
      const at = seat({ dir, east, north, sunk, size: part.size }, flesh);
      const position = settleDown([...at.middle]);
      const [x, y] = [at.across, at.up].map((side) => minus(settleDown(along(at.middle, side, 0.01)), settleDown(along(at.middle, side, -0.01))));
      const out = unit(cross(x, y));
      const up = unit(along(y, out, -dot(y, out)));
      body.parts.push({ depth: 0, turn: 0, grown: 1, ...part, dir, sunk, seen: seenOf(part, inside), position, out, up, across: cross(up, out), surface: under(dir, 0, [0, 0, 0]) });
    }
  }
  place();
  return body;
}

/**
 * What only the shape can tell: its volume, whether the skin goes through itself, whether two holes share skin, whether a hard part comes out where it
 * should not → { volume, crossings, wrong: [words] }. For the checks, and for a shape that a player made before it is saved.
 */
export function prove(recipe, { edge = 0.35, ...how } = {}) {
  const wrong = validate(recipe);
  if (wrong.length) return { volume: 0, crossings: 0, wrong };
  const body = createBody(recipe, how);
  wrong.push(...overlapping(body.caps));
  const mesh = body.mesh({ edge, thickness: false });
  const points = Array.from({ length: mesh.count }, (_, i) => Array.from(mesh.position.subarray(i * 3, i * 3 + 3)));
  const volume = volumeOf(points, mesh.index);
  if (Math.abs(volume / VOLUME - 1) > 0.01) wrong.push(`volume ${(volume / VOLUME).toFixed(3)} of what it is`);
  const pairs = crossings(points, mesh.index);
  if (pairs.length) wrong.push(`the skin goes through itself, ${pairs.length} times at least, first at ${points[mesh.index[pairs[0][0] * 3]].map((v) => v.toFixed(1))}`);
  const tree = createTree(points, mesh.index);
  for (const part of body.parts) {
    if (!['under', 'deep'].includes(part.seen) || !KINDS[part.kind].most || part.kind === 'hair') continue;
    // Straight up from its middle, the skin is left as often as it is entered, and once more: it lies in him.
    const ways = tree.ray(part.position, [0.0123, 1, 0.0077]).reduce((sum, { into }) => sum + (into ? -1 : 1), 0);
    if (ways !== 1) wrong.push(`${part.id} is ${part.seen}, and not in him`);
  }
  return { volume, crossings: pairs.length, wrong };
}
