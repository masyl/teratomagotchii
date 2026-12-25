import { RADIUS, along, clamp, cross, dirOf, dot, frameAt, lerp, ramp, times, unit } from '../../../body/globe.js';

/** What runs along the skin as lines on the globe: veins, small broken vessels, what a pen drew. Pure: no three.js. */

/** The same numbers for the same seed. `at()`: how far it is; `at(there)`: it goes on from there. */
export function dice(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  const roll = () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
  roll.at = (there = s) => (s = there);
  return roll;
}


/**
 * One vessel, wandering over the globe from `dir`: → its branches with it, each { points: [{ dir, wide, deep, much }], red }. wide: half its width, cm.
 * deep: 0 right under the skin … 1 as deep as one still sees it, and it goes deeper to its ends; much: how much of it comes through. thinner: how wide its end is.
 * met(dir, own): another vessel is there already: then it goes under it, and is not seen further.
 */
function grow(random, { dir, heading, long, wide, deep, red, wander, forks, thinner = 0.35, step = 0.1, met = null }) {
  const all = [];
  const go = (dir, ahead, long, wide, deep, left) => {
    const points = [];
    const count = Math.max(3, Math.round(long / step));
    let [bend, d, a] = [0, dir, ahead];
    let since = 0;
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      if (met && i > 4 && met(d, all)) break;
      const down = red ? deep : Math.min(1, deep + 0.75 * t * t);
      points.push({ dir: d, wide: wide * lerp(1, thinner, t) * (0.85 + 0.3 * random()), deep: down, much: red ? 1 : (1 - 0.62 * down) * (1 - ramp(0.5, 1, t)) * ramp(-0.02, 0.12, t) * Math.min(1, wide / 0.06) ** 0.55 });
      bend = bend * 0.72 + (random() - 0.5) * wander;
      a = unit(along(along(a, cross(d, a), bend), d, 0));
      const next = unit(along(d, a, step / RADIUS));
      a = unit(along(a, next, -dot(a, next)));
      d = next;
      since += step;
      if (left > 0 && since > 9 * step && t < 0.8 && random() < 0.16) {
        since = 0;
        const side = random() < 0.5 ? 1 : -1;
        const turn = side * (0.4 + 0.45 * random());
        // As a tree: two go on, together about as much as the one was.
        go(d, unit(along(times(a, Math.cos(turn)), cross(d, a), Math.sin(turn))), long * (1 - t) * (0.55 + 0.45 * random()), wide * lerp(1, thinner, t) * lerp(0.6, 0.9, random()), Math.min(1, down + 0.05), left - 1);
        bend -= side * 0.1;
        wide *= 0.86;
      }
    }
    if (points.length < 4) return;
    // It ends in nothing wherever it ends.
    points.forEach((p, i) => { if (!red) p.much *= Math.min(1, (points.length - 1 - i) / 5); });
    all.push({ points, red, least: red ? 0 : 0.03 });
  };
  const { east, north } = frameAt(dir);
  go(dir, along(times(east, Math.cos(heading)), north, Math.sin(heading)), long, wide, deep, forks);
  return all;
}

const anywhere = (random) => {
  const y = random() * 2 - 1;
  const a = random() * Math.PI * 2;
  const r = Math.sqrt(1 - y * y);
  return [r * Math.sin(a), y, r * Math.cos(a)];
};

/** Two trees come no nearer than this, the cosine of the way between them. */
const APART = Math.cos(0.32 / RADIUS);

/** What was made last, by what it was made of: while he is shaped his vessels are asked for again and again, and only few changes are about them. */
const last = {};
function kept(name, of, make) {
  const key = JSON.stringify(of);
  if (last[name]?.key !== key) last[name] = { key, made: make() };
  return last[name].made;
}

/** The large ones, that go by nothing but his seed and how much of them he has: → { trees, there: how far the dice are after them }. */
function treesOf(seed, amount, share) {
  const random = dice(seed + 77);
  const all = [];
  const trunks = Math.round((3 + amount * 11) * share);
  const from = [];
  /** Where the trees are that are there already. */
  const taken = [];
  const met = (d) => taken.some((e) => dot(d, e) > APART);
  for (let i = 0; i < trunks; i++) {
    const deep = 0.55 * random();
    // Apart from each other: of some places the one that is farthest from those before.
    const dir = Array.from({ length: 6 }, () => anywhere(random)).map((d) => [d, Math.max(-1, ...from.map((e) => dot(d, e)))]).sort((a, b) => a[1] - b[1])[0][0];
    from.push(dir);
    const tree = grow(random, { dir, heading: random() * 6.3, long: 6 + 7 * random(), wide: lerp(0.05, 0.13, random() ** 1.5), deep, red: 0, wander: 0.15, forks: 3, thinner: 0.28, met });
    for (const { points } of tree) for (const { dir: d } of points) taken.push(d);
    all.push(...tree);
  }
  return { trees: all, there: random.at() };
}

/** All vessels of a body, as strips (below). `inside`: of his lining too, that shows many more of them. */
export function vessels(body) {
  const { surface = {}, seed } = body.recipe;
  /** Of a healthy skin there is none to be seen. */
  const share = 1 - (body.inside ? 0 : surface.calm ?? 0);
  const near = body.parts.filter(({ kind }) => ['eye', 'mouth', 'tooth', 'scar'].includes(kind));
  const { trees, there } = kept('trees', [seed, surface.veins, share], () => treesOf(seed, surface.veins ?? 0, share));
  return kept('all', [seed, surface.veins, share, surface.mottle, body.inside, near.map(({ id, kind, at, turn, size }) => [id, kind, at, turn, size])],
    () => strips([...trees, ...smallOnes(body, near, share, there)], ({ red }, wide, { deep, much }) => [deep, red, much, 0]));
}
function smallOnes(body, near, share, there) {
  const { surface = {} } = body.recipe;
  const random = dice(0);
  random.at(there);
  const all = [];
  // Small red ones, close to the skin, where it is thin: round what opens or lifts it, and here and there.
  const spots = [
    ...near.flatMap((part) => Array.from({ length: Math.round((part.kind === 'eye' ? 16 : 8) * share) }, () => {
      const [a, r] = [random() * Math.PI * 2, part.size * (0.9 + 1.3 * random())];
      return body.beside(part.id, r * Math.cos(a), r * Math.sin(a));
    })),
    ...Array.from({ length: Math.round((24 + 60 * (surface.mottle ?? 0)) * share) }, () => anywhere(random)),
  ];
  for (const dir of spots) for (let k = 2 + Math.floor(random() * 4); k > 0; k--) all.push(...grow(random, { dir, heading: random() * 6.3, long: 0.12 + 0.35 * random() ** 2, wide: 0.004 + 0.004 * random(), deep: 0, red: 0.2 + 0.45 * random(), wander: 0.22, forks: 2, step: 0.022, thinner: 0.5 }));
  if (body.inside) {
    for (let i = 0; i < 46; i++) {
      const deep = 0.7 * random();
      all.push(...grow(random, { dir: anywhere(random), heading: random() * 6.3, long: 3 + 5 * random(), wide: 0.05 + 0.09 * random(), deep, red: 0, wander: 0.13, forks: 4, thinner: 0.25 }));
    }
    for (let i = 0; i < 170; i++) all.push(...grow(random, { dir: anywhere(random), heading: random() * 6.3, long: 0.6 + 2 * random(), wide: 0.006 + 0.022 * random() ** 2, deep: 0, red: 0.3 + 0.6 * random(), wander: 0.13, forks: 4, thinner: 0.25, step: 0.035 }));
  }
  return all;
}

/** A line of a pen, as the recipe has it (`marks`), in short steps along the globe. */
export function penned({ line, wide }) {
  const dirs = line.map(dirOf);
  const points = [];
  dirs.forEach((d, i) => {
    if (!i) return void points.push({ dir: d, wide: wide / 2 });
    const before = dirs[i - 1];
    const steps = Math.max(1, Math.ceil((Math.acos(clamp(dot(before, d), -1, 1)) * RADIUS) / 0.2));
    for (let k = 1; k <= steps; k++) points.push({ dir: unit(along(times(before, 1 - k / steps), d, k / steps)), wide: wide / 2 });
  });
  // A dot is a line, too.
  if (points.length === 1) points.push({ dir: unit(along(points[0].dir, frameAt(points[0].dir).east, wide / 4 / RADIUS)), wide: wide / 2 });
  return points;
}

/** Lines → strips on the globe: { dir (3), side (−1 … 1), own (four numbers of the line), index }. `own(line, wide, point)` gives the four of a spot. */
export function strips(lines, own) {
  const [dir, side, of, index] = [[], [], [], []];
  for (const line of lines) {
    const { points } = line;
    points.forEach((point, i) => {
      const { dir: d, wide } = point;
      const [a, b] = [points[Math.max(0, i - 1)].dir, points[Math.min(points.length - 1, i + 1)].dir];
      const mine = own(line, wide, point);
      const across = unit(cross(d, along(b, a, -1)));
      for (const s of [-1, 1]) {
        dir.push(...unit(along(d, across, (s * Math.max(wide, line.least ?? 0)) / RADIUS)));
        side.push(s);
        of.push(...mine);
      }
      if (i) {
        const n = side.length;
        index.push(n - 4, n - 3, n - 2, n - 3, n - 1, n - 2);
      }
    });
  }
  return { dir: Float32Array.from(dir), side: Float32Array.from(side), own: Float32Array.from(of), index: Uint32Array.from(index) };
}
