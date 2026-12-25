import { ORDER } from '../common.js';
import { fleshMaterial, sheet, trickle, waterMaterial } from './flesh.js';
import { colour } from './glsl.js';
import { crownIn } from './hard.js';
import { createSlitLife, dice } from './life.js';
import { ringOf } from './living.js';

const inside = (deep) => Math.max(0.01, (deep / 7) * 100);
/** Half as wide, half as high as it stands open, and how it is bent. */
const slitOf = (part) => {
  const half = part.size;
  return { half, high: (part.gape / 2) * part.open, bow: (x) => (part.curve ?? 0) * half * ((x / half) ** 2 - 0.5) };
};
/** Where the spots of the tongue are, (i, j) → [x, y, how deep in], cm, of 20 × 48; and those of the gum, of 14 × 64. */
function tongueOf(part, t1, t2) {
  const { half, high, bow } = slitOf(part);
  const [wide, tall] = [half * (0.98 + 0.08 * (part.grown ?? 1)), Math.min(half * 0.6, 0.42 + high * 0.35)];
  const floor = 0.12 + high * 0.55;
  return (i, j) => {
    const r = i / 19;
    const a = (j / 48) * Math.PI * 2;
    const x = wide * r * Math.cos(a) + t1 * half;
    const y = tall * r * Math.sin(a) * (1 + 0.12 * Math.sin(a * 2 + t2)) - floor;
    const front = Math.sqrt(1 - r * r);
    const groove = 0.07 * Math.exp(-(((x - t1 * half) / 0.09) ** 2)) * front;
    return [x, y + bow(x), 0.3 + Math.max(0.4, (part.deep ?? 2) * 0.32) * (1 - front) + groove];
  };
}
function gumOf(part, g1, g2) {
  const { half, high, bow } = slitOf(part);
  return (i, j) => {
    const u = (j / 63) * 2 - 1;
    const a = (i / 13) * Math.PI * 1.15 - 0.25;
    const x = u * half * 0.86;
    const thick = (0.1 + 0.13 * high) * (1 - u ** 4) * (1 + 0.16 * Math.sin(u * 7 + g1) + 0.1 * Math.sin(u * 15 + g2));
    const y = high * Math.sqrt(Math.max(0, 1 - u * u)) + 0.09 - thick * Math.cos(a - 0.35) * 1.05;
    return [x, y + bow(x), 0.34 - thick * Math.sin(a)];
  };
}
/** All of them of any body, for body.told(). */
const spotsOf = (id, rows, columns, placeOf, numbers) => (on) => {
  const part = on.part(id);
  if (!part) return null;
  const place = placeOf(part, ...numbers);
  const list = new Float32Array(rows * columns * 3);
  for (let i = 0, o = 0; i < rows; i++) for (let j = 0; j < columns; j++, o += 3) {
    const [x, y, deep] = place(i, j);
    list.set(on.beside(id, x, y).map((v) => v * (1 - inside(deep) / 100)), o);
  }
  return list;
};

/**
 * What lies in a slit (docs/BODY.md part 10, body-parts): the ridge of a gum and the tip of a tongue behind it, wet all over, and spit: a line of it on the lower
 * edge, a thread or two across, and what has run out at the lower corner. The slit itself, its lips and its lining are the skin's.
 */
export function createSlit(at, part, live, keep) {
  const { body } = at;
  const cap = body.caps.find(({ id }) => id === part.id);
  const calm = body.recipe.surface?.calm ?? 0;
  const life = keep.lifeOf(part.id, () => createSlitLife(part, body.recipe.seed));
  const step = (seconds, look) => live.set(part.id, { part: life(seconds, look) * (live.worn ? 1 - 0.6 * calm : 0) });
  if (!cap || !(part.open > 0.12)) return { step: () => {} };
  const random = dice(body.recipe.seed, part.id);
  const between = (a, b) => a + (b - a) * random();
  const { half, high, bow } = slitOf(part);
  /** x across, y up from its middle, `deep` cm in. */
  const spot = (x, y, deep) => Array.from(body.many(body.beside(part.id, x, y), inside(deep)));
  /** All spots of a sheet in there, rows × columns of them → (i, j) → the point. numbers: what `placeOf(part, …numbers)` has of chance. */
  const laid = (rows, columns, placeOf, ...numbers) => {
    const all = body.told(`slit ${part.id} ${rows} ${columns} ${numbers}`, spotsOf(part.id, rows, columns, placeOf, numbers));
    const place = placeOf(part, ...numbers);
    return (i, j) => (all ? Array.from(all.subarray((i * columns + j) * 3, (i * columns + j) * 3 + 3)) : spot(...place(i, j)));
  };

  if (part.kind === 'mouth') {
    const [t1, t2] = [between(-0.04, 0.04), between(0, 6)];
    const tongue = sheet(20, 48, laid(20, 48, tongueOf, t1, t2), (i) => 0.5 - 0.32 * (i / 19) ** 2, { round: true, flip: true, points: [0] });
    keep.put(tongue, fleshMaterial(at, live, { colour: colour('#94403d'), blood: colour('#70282b'), grain: 11, bumps: 0.42, tone: keep.tone, own: 0.9, wet: 0.5, rough: 0.12 }), { name: `${part.id} tongue` });

    // The gum behind the upper edge, uneven, with a paler crest where something might come through one day.
    const [g1, g2] = [between(0, 6), between(0, 6)];
    const gum = sheet(14, 64, laid(14, 64, gumOf, g1, g2), (i, j) => (0.25 + 0.5 * Math.sin((i / 13) * Math.PI)) * (1 - Math.abs((j / 63) * 2 - 1) ** 3 * 0.6));
    keep.put(gum, fleshMaterial(at, live, { colour: colour('#c0776e'), blood: colour('#a44c49'), grain: 9, bumps: 0.12, tone: keep.tone, own: 0.7, wet: 0.7, rough: 0.12 }), { name: `${part.id} gum` });
  }

  // Its one blunt tooth hangs from the upper edge, before the tongue, and a little askew.
  if (part.tooth !== undefined) {
    const x = part.tooth * half;
    const y = high * Math.sqrt(1 - part.tooth ** 2) + bow(x);
    const [a, b] = [spot(x, y, 0.2), spot(x, y - 0.6, 0.1)];
    const down = b.map((v, k) => v - a[k]);
    const long = Math.hypot(...down);
    const out = down.map((v) => v / long);
    const front = part.out.map((v, k) => v - out[k] * out.reduce((sum, w, i) => sum + w * part.out[i], 0));
    const face = Math.hypot(...front);
    crownIn(at, { id: `${part.id} tooth`, position: a, out, up: front.map((v) => v / face), across: part.across, surface: a, wide: 0.31 * half, long: high + 0.42 * half }, keep);
  }

  // ─── Spit ───
  const water = waterMaterial(at, live);
  const COUNT = 128;
  /** Round the slit on the ring `t`, against the clock from its right corner, with the way out of the skin there. */
  const ring = (t) => ringOf(body, part.id, t, COUNT);
  const [inner, edge, outer] = [ring(0.5), ring(0.565), ring(0.6)];
  const lowest = edge.reduce((low, p, i) => (p[1] < edge[low][1] ? i : low), 0);
  const waves = [between(0, 6), between(0, 6)];
  const line = Array.from({ length: COUNT / 2 - 7 }, (_, i) => COUNT / 2 + 4 + i);
  const much = (i) => (0.6 + 0.28 * Math.sin(i * 0.31 + waves[0]) + 0.18 * Math.sin(i * 0.83 + waves[1])) * Math.sin((Math.PI * (i + 0.5)) / line.length) ** 0.4 * (0.3 + 0.7 * Math.abs((2 * i) / line.length - 1) ** 1.6);
  const path = line.map((j) => {
    const across = [0, 1, 2].map((a) => outer[j][a] - inner[j][a]);
    const along = [0, 1, 2].map((a) => edge[(j + 1) % COUNT][a] - edge[j - 1][a]);
    const n = [across[1] * along[2] - across[2] * along[1], across[2] * along[0] - across[0] * along[2], across[0] * along[1] - across[1] * along[0]];
    const sign = n.reduce((sum, v, a) => sum + v * (part.out[a] + part.up[a]), 0) < 0 ? -1 : 1;
    const long = Math.hypot(...n) * sign || 1;
    return { at: edge[j], normal: n.map((v) => v / long) };
  });
  keep.put(trickle(path, (i) => 0.05 * much(i) + 0.003, (i) => 0.024 * much(i)), water, { order: ORDER.wet, name: `${part.id} wet edge` });

  if (part.kind === 'mouth') {
    // A thread from edge to edge, thick where it clings.
    // None in one that is hardly open: there it would be shorter than it is thick. And none in a healthy one.
    for (const where of high < 0.2 || calm ? [] : [between(0.3, 0.42), between(0.62, 0.7)].slice(0, random() < 0.6 ? 2 : 1)) {
      const j = Math.round((where * COUNT) / 2);
      const [a, b] = [edge[j], edge[COUNT - j - 2 - Math.round(4 * random())]];
      const thick = between(0.009, 0.013);
      const drop = between(0.45, 0.7);
      const thread = sheet(40, 10, (i, k) => {
        const t = i / 39;
        const r = thick * (1 + 3 * Math.abs(2 * t - 1) ** 9 + 1.9 * Math.exp(-(((t - drop) / 0.07) ** 2)));
        const turn = (k / 10) * Math.PI * 2;
        const sag = 0.05 * Math.sin(t * Math.PI);
        return a.map((v, c) => v + (b[c] - v) * t + r * (part.across[c] * Math.cos(turn) + part.out[c] * Math.sin(turn)) - part.out[c] * sag);
      }, () => 1, { round: true });
      keep.put(thread, water, { order: ORDER.wet, name: `${part.id} thread` });
    }
    // Some has run out at the lower corner, straight down the skin, and stopped there.
    if (!body.inside) {
      let dir = body.beside(part.id, 0, 0);
      {
        const p = edge[lowest];
        const d = p.map((v, a) => v - part.position[a]);
        const [x, y] = [part.across, part.up].map((axis) => d.reduce((sum, v, a) => sum + v * axis[a], 0));
        dir = body.beside(part.id, x * 1.03, y * 1.1);
      }
      const run = [];
      const long = between(0.5, 1.0);
      const STEPS = 26;
      const wander = between(0, 6);
      for (let i = 0; i < STEPS; i++) {
        const here = body.at(dir);
        run.push({ at: here.position, normal: here.normal });
        // Down, as far as the skin lets it.
        const [e, n] = [-here.east[1], -here.north[1]];
        const steep = Math.hypot(e, n);
        if (steep < 0.12) break;
        const bend = 0.35 * Math.sin(i * 0.4 + wander);
        const [x, y] = [(e + n * bend) / steep, (n - e * bend) / steep];
        const next = body.at(dir.map((v, a) => v + (here.east[a] * x + here.north[a] * y) * 0.004));
        const went = Math.hypot(...next.position.map((v, a) => v - here.position[a])) || 0.02;
        const k = (0.004 * (long / STEPS)) / went;
        dir = dir.map((v, a) => v + (here.east[a] * x + here.north[a] * y) * k);
        const l = Math.hypot(...dir);
        dir = dir.map((v) => v / l);
      }
      if (run.length > 6) {
        const last = run.length - 1;
        const w = (i) => 0.03 + 0.016 * Math.sin(i * 0.7 + wander) * (1 - i / last) + 0.026 * Math.exp(-(((i - last * 0.88) / 2.4) ** 2)) - 0.028 * Math.max(0, i - last + 1);
        keep.put(trickle(run, w, (i) => w(i) * 0.42 * Math.min(1, (last - i) * 0.6 + 0.05)), water, { order: ORDER.wet, name: `${part.id} run out` });
      }
    }
  }
  return { step };
}
