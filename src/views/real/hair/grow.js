import { RADIUS, along, clamp, dot, frameAt, lerp, ramp, smooth, unit } from '../../../body/globe.js';
import { createGround, randomOf, spotOf } from './ground.js';
import { baldAt, longAt } from './his.js';

/**
 * Which hairs he has and how each of them lies: root, thickness, and its line in three states, dry and combed, tangled, wet. Pure: no three.js.
 * A patch is locks, a lock is wisps, a wisp is a few hairs. A lock follows the comb, its own mind and its weight over the skin; the hairs go along with it.
 *
 * What the game says of a patch (his.js: how long each lock is, where he is bald, how it is combed) goes over what it would be by itself.
 *
 * step: cm between two spots of the sheets that they are laid on: a wide one is quicker, for what is being changed.
 * growHair({ body, nodes, most, step }) → { count, single (so many are coarse ones and lashes, and come first), nodes, lines (3 states × count × nodes × [x, y, z, how high over the skin]), about (count × 16 numbers), locks }
 * sheets, sheet, seats: what each of them lies on, for seat.js: the sheets { dir, across, up, reach, of: the part that it goes along with, or null; and of a patch, size and long: how it was when it grew }; of each hair the number of its sheet, or −1 − that of `eyes` (ids) for a lash; and
 * of each of its points the place on that sheet (3 states × count × nodes × [x, y]).
 * about: [normal at the root, thickness cm], [normal at the tip, length cm], [lock, a random number, how dark 0…1, how much it gives way], [hair round it 0…1, how high the patch is there, what it is, 0]
 */
export const KIND = { fine: 0, coarse: 1, lash: 2 };
export const STATES = 3;

/**
 * density: hairs to a cm², for a patch of thick 0 and of thick 1; wisp: hairs in one; whorl: how much they turn out of a whorl, not only the way they are combed; loose: how
 * many go with no wisp. A newborn has little hair and all ways; the healthy one (`calm`) has the full tufts of the pixel 3D.
 */
const NEWBORN = { density: [110, 400], wisp: 4, whorl: 1, loose: 0.16, astray: 0.35, tight: (luck) => 0.06 + 0.34 * luck ** 1.5, apart: [0.2, 0.17] };
const TUFTS = { density: [260, 900], wisp: 9, whorl: 0, loose: 0.09, astray: 0.22, tight: (luck) => 0.25 + 0.55 * luck, apart: [0.13, 0.09] };
/** How far apart locks are, cm. */
const LOCK = 0.34;
/** Shaved: what is left, cm. */
const STUBBLE = 0.17;
/** Pieces of the line that a lock follows. */
const GUIDE = 24;

const noiseOf = (random) => {
  const waves = Array.from({ length: 5 }, (_, i) => [random() * 6.283, random() * 6.283, 1 + i * 0.7, random() * 6.283]);
  /** About −1 … 1, over places in cm divided by `wide`. */
  return (x, y, wide = 1) => waves.reduce((sum, [a, p, f, q]) => sum + Math.sin(((x * Math.cos(a) + y * Math.sin(a)) * f) / wide + p + 0.8 * Math.sin(((y * Math.cos(a) - x * Math.sin(a)) * f * 0.7) / wide + q)), 0) / 2.6;
};

/** How far the sheet of a patch goes, cm. */
export const reachOf = (size, long) => size + long * 1.25 + 0.4;

/** Where no hair has its root: in and at a hole, on the edge of a lid, under a nail or a tooth, in a scar. */
export function bareOf(body) {
  const spots = body.parts.filter(({ kind, seen }) => ['nail', 'tooth', 'bone', 'thing', 'scar'].includes(kind) && !['under', 'deep'].includes(seen));
  return (d) => {
    for (const cap of body.caps) {
      const c = dot(d, cap.dir);
      if (c <= cap.cos || cap.type === 'collar') continue;
      const t = Math.acos(clamp(c, -1, 1)) / cap.angle;
      // On a sealed lid only the seam is bare.
      if (cap.open > 0 ? t < 0.72 : Math.abs(dot(d, cap.north)) * RADIUS < 0.15 && t < 0.6) return true;
    }
    return spots.some((part) => {
      if (dot(d, part.dir) < 0.6) return false;
      if (part.kind !== 'scar') return dot(d, part.dir) > Math.cos((part.size * 1.15) / RADIUS);
      const { east, north } = frameAt(part.dir, part.turn);
      const [x, y] = [dot(d, east) * RADIUS, dot(d, north) * RADIUS];
      return Math.abs(x) < part.size && Math.abs(y) < 0.18 + 0.25 * Math.abs(part.bend ?? 0) * part.size;
    });
  };
}

export function growHair({ body, nodes, most, step }) {
  const { seed } = body.recipe;
  /** One who is healthy has his hair in his patches, and no single ones that begin here and there. */
  const isCalm = (body.recipe.surface?.calm ?? 0) > 0.5;
  const kind = isCalm ? TUFTS : NEWBORN;
  const [holed, bald] = [bareOf(body), baldAt(body.recipe)];
  const bare = (d) => bald(d) || holed(d);
  const hairs = [];
  const locks = [];
  const [sheets, eyes] = [[], []];
  const groundOf = (frame, reach, fine) => {
    sheets.push({ ...frame, reach });
    return createGround(body, frame, reach, fine);
  };
  const spot = spotOf();

  /** The line of a lock over the skin, in the sheet's own places: [x, y, heading x, heading y, steepness] × (GUIDE + 1). */
  function guide(ground, { x, y, heading, length, curl, wave, weight, phase }) {
    const line = new Float32Array((GUIDE + 1) * 5);
    const step = length / GUIDE;
    for (let k = 0; k <= GUIDE; k++) {
      const s = k * step;
      ground.at(x, y, spot);
      const [nx, ny, nz, ax, ay, az, bx, by, bz] = spot.subarray(3);
      const turn = heading + curl * s + wave * (Math.sin(s * 3.1 + phase) - Math.sin(phase));
      const [c, z] = [Math.cos(turn), Math.sin(turn)];
      const long = [Math.hypot(ax, ay, az) || 1, Math.hypot(bx, by, bz) || 1];
      // Its own way along the skin, and more and more the way down.
      const w = weight * ramp(0, 2.4, s);
      const g = [ny * nx, ny * ny - 1, ny * nz];
      const v = [c * (ax / long[0]) + z * (bx / long[1]) + g[0] * w, c * (ay / long[0]) + z * (by / long[1]) + g[1] * w, c * (az / long[0]) + z * (bz / long[1]) + g[2] * w];
      const l = Math.hypot(...v) || 1;
      const [va, vb] = [(v[0] * ax + v[1] * ay + v[2] * az) / l, (v[0] * bx + v[1] * by + v[2] * bz) / l];
      const [aa, ab, bb] = [long[0] ** 2, ax * bx + ay * by + az * bz, long[1] ** 2];
      const det = aa * bb - ab * ab || 1;
      const [dx, dy] = [(va * bb - vb * ab) / det, (vb * aa - va * ab) / det];
      line.set([x, y, dx, dy, ny], k * 5);
      x += dx * step;
      y += dy * step;
    }
    return { line, step };
  }
  const follow = ({ line, step }, s, out) => {
    const u = Math.min(GUIDE - 0.001, s / step);
    const k = u | 0;
    for (let a = 0; a < 5; a++) out[a] = lerp(line[k * 5 + a], line[k * 5 + 5 + a], u - k);
  };

  /** How long it can be before it hangs into an open eye or a hole, or lies on a tooth: up to there. */
  function open(ground, lead, x, y, length) {
    const way = [0, 0, 0, 0, 0];
    for (let s = 0.2; s < length; s += 0.2) {
      follow(lead, s, way);
      if (holed(ground.dirAt(way[0] + (x - lead.line[0]) * (1 - s / length), way[1] + (y - lead.line[1]) * (1 - s / length)))) return s - 0.2;
    }
    return length;
  }

  /** One hair on a sheet: `ways`: for each state how it goes with its lock's line. */
  const at = new Float32Array(5);
  function lay(ground, hair, ways) {
    const { x, y, length } = hair;
    const lines = new Float32Array(STATES * nodes * 4);
    const seats = new Float32Array(STATES * nodes * 2);
    ways.forEach((way, state) => {
      const { lead, tight, knot = 0, off, out, soon, layer, droop, fly = 0, waves } = way;
      // A short one has no room to wave, or to rise far.
      const short = clamp(length / 1.3, 0.12, 1);
      const [wide, lift] = [way.wide * short, way.lift * Math.sqrt(short)];
      for (let k = 0; k < nodes; k++) {
        const t = k / (nodes - 1);
        const s = t * length;
        follow(lead, s, at);
        // It comes together with its wisp toward the tip; in a knot half way, and out of it again.
        const hold = tight * (knot ? Math.max(ramp(0, knot, t) * (1 - 0.7 * ramp(knot, 1, t)), 0) : ramp(-0.05, 0.85, t));
        const own = 1 - hold;
        const [ox, oy] = [(x - lead.line[0]) * own + off[0] * hold, (y - lead.line[1]) * own + off[1] * hold];
        const l = Math.hypot(at[2], at[3]) || 1;
        const side = out * s + wide * ramp(0, 0.35, t) * (Math.sin(waves[0] + t * waves[1]) + 0.6 * Math.sin(waves[2] + t * waves[3]));
        const [px, py] = [at[0] + ox - (at[3] / l) * side, at[1] + oy + (at[2] / l) * side];
        ground.at(px, py, spot);
        seats[(state * nodes + k) * 2] = px;
        seats[(state * nodes + k) * 2 + 1] = py;
        // By a lid the sheet is over the skin: the hair starts on the skin and goes up to it.
        const down = ground.over(px, py) * (1 - ramp(0, Math.max(0.35, 0.7 * length), s));
        const hang = Math.max(0, -at[4] - 0.1) * s * 0.7;
        const high = (lift * (1 - Math.exp(-s / soon)) * (1 - droop * smooth(t)) + layer * ramp(0, 0.3, t) + fly * t * t + hang + 0.35 * wide * ramp(0.1, 0.5, t) * (1 + Math.sin(waves[2] + t * waves[1]))) * 1;
        const o = (state * nodes + k) * 4;
        for (let a = 0; a < 3; a++) lines[o + a] = spot[a] + spot[3 + a] * (high - down);
        lines[o + 1] = Math.max(lines[o + 1], 0.02);
        lines[o + 3] = high;
        if (state === 0 && k === 0) hair.root = Array.from(spot.subarray(3, 6));
        if (state === 0 && k === nodes - 1) hair.tip = Array.from(spot.subarray(3, 6));
      }
    });
    hairs.push({ ...hair, lines, seats, sheet: sheets.length - 1 });
  }

  const patches = body.parts.filter(({ kind, seen }) => kind === 'hair' && !['under', 'deep'].includes(seen));
  const wanted = patches.reduce((sum, { size, thick }) => sum + lerp(...kind.density, thick) * Math.PI * size * size * 0.62, 0);
  const share = Math.min(1, most / (wanted || 1));

  for (const part of patches) {
    const random = randomOf(seed, part.id);
    const about = (v, k) => v * (1 + (random() * 2 - 1) * k);
    const noise = noiseOf(random);
    const { size, thick, grown, stand = 0 } = part;
    const long = part.length;
    const { neat = 0, up = 0, flat = 0 } = part.his ?? {};
    const longOf = longAt(part);
    const { east, north } = frameAt(part.dir, part.turn);
    const ground = groundOf({ dir: part.dir, across: east, up: north, of: part.id, size, long }, reachOf(size, long), step);
    const comb = Math.PI / 2 + (part.comb * Math.PI) / 180;
    /** 1 in the middle of the patch, ragged toward its edge, thin here and there. */
    const thickness = (x, y) => {
      const r = Math.hypot(x, y) / size;
      const edge = 0.86 + 0.2 * noise(x * 1.4, y * 1.4, size * 0.55);
      return (1 - ramp(0.45, 1.15, r / edge)) * clamp(0.86 + 0.4 * noise(x + 40, y, size * 0.4), 0.12, 1);
    };
    const whorl = [-0.35 * size * Math.cos(comb), -0.35 * size * Math.sin(comb), random() < 0.5 ? 1.05 : -1.05];
    // ─── Locks ───
    const own = [];
    const tries = Math.ceil((4 * size * size) / (LOCK * LOCK) * 1.35);
    for (let i = 0; i < tries; i++) {
      const [x, y] = [(random() * 2 - 1) * size, (random() * 2 - 1) * size];
      const full = thickness(x, y);
      if (full < 0.03 || own.some((lock) => Math.hypot(lock.x - x, lock.y - y) < LOCK * 0.55)) continue;
      // Tufts that stand: each goes its own way, and up.
      const wild = stand ? random() * 2 - 1 : 0;
      // Out of a whorl, turning, and farther from it the way it is combed.
      const [wx, wy] = [x - whorl[0], y - whorl[1]];
      const swirl = Math.atan2(wy, wx) + whorl[2];
      const near_ = kind.whorl * (1 - neat) * Math.exp(-((Math.hypot(wx, wy) / (0.75 * size)) ** 2));
      const own_ = comb + 0.55 * (1 - 0.7 * neat) * noise(x, y, 2.6);
      const heading = Math.atan2(lerp(Math.sin(own_), 1.3 * Math.sin(swirl), near_), lerp(Math.cos(own_), 1.3 * Math.cos(swirl), near_)) + kind.astray * (1 - 0.6 * neat) * (random() * 2 - 1) + 1.5 * stand * wild;
      const length = long * lerp(0.45, 1, Math.sqrt(full)) * about(0.95, 0.25);
      const base = { x, y, length: length * 1.15, phase: random() * 6.28, weight: 0.55 * (1 - 0.8 * stand) * (1 - up) + 0.5 * flat };
      const mad = heading + 1.7 * (random() * 2 - 1);
      own.push({
        x, y, full, length, id: locks.length + own.length, lift: about(0.13, 0.5) * (0.6 + 0.4 * full) * (1 - 0.6 * flat), knot: 0.45 + 0.3 * random(), knotted: random() < 0.55, rise: stand * length * (0.38 + 0.2 * Math.abs(wild) + 0.35 * up),
        dry: guide(ground, { ...base, heading, curl: about(0, 0) + 0.28 * (random() * 2 - 1), wave: 0.16 * random() }),
        mad: guide(ground, { ...base, heading: mad, curl: 1.5 * (random() * 2 - 1), wave: 0.5 + 0.5 * random(), weight: 0.3 }),
        wet: guide(ground, { ...base, heading: heading + 0.16 * (random() * 2 - 1), curl: 0.5 * (random() * 2 - 1), wave: 0.22 * random(), weight: 1.1 }),
      });
    }
    if (!own.length) continue;
    // ─── Hairs ───
    const count = Math.round(lerp(...kind.density, thick) * share * 4 * size * size);
    const wisps = new Map();
    for (let i = 0; i < count; i++) {
      const [x, y] = [(random() * 2 - 1) * size, (random() * 2 - 1) * size];
      const full = thickness(x, y);
      const [luck, coarse, odd] = [random(), random(), random()];
      if (luck > full + 0.03 || Math.hypot(x, y) > size * 1.02 || bare(ground.dirAt(x, y))) continue;
      let lock = own[0];
      let near = Infinity;
      for (const one of own) {
        const far = Math.hypot(one.x - x, one.y - y) * (0.85 + 0.3 * random());
        if (far < near) [lock, near] = [one, far];
      }
      const list = wisps.get(lock.id) ?? wisps.set(lock.id, []).get(lock.id);
      if (!list.length || (list.at(-1).left -= 1) <= 0) {
        const [a, r] = [random() * 6.283, LOCK * 0.42 * Math.sqrt(random())];
        list.push({ left: kind.wisp * (0.4 + 1.2 * random()), off: [r * Math.cos(a), r * Math.sin(a)], tight: kind.tight(random()), out: kind.apart[0] * (random() * 2 - 1), layer: 0.09 * random(), length: 0.75 + 0.35 * random() });
      }
      const wisp = list[(random() * list.length) | 0];
      const loose = odd < kind.loose;
      const rough = coarse < 0.004;
      const share_ = longOf(x, y);
      const isStub = share_ === 0;
      const wished = isStub ? STUBBLE * 1.1 : share_ * Math.min(lock.length * 1.14, lock.length * wisp.length * (0.55 + 0.5 * Math.sqrt(random())) * lerp(0.4, 1, smooth(clamp(full * 1.7))));
      const length = open(ground, lock.dry, x, y, wished) * lerp(0.8, 1, random());
      if (length < (isStub ? 0.08 : 0.15)) continue;
      const [tuft, rise] = isStub ? [0, 0.1] : [1, lock.rise * share_];
      const waves = [random() * 6.283, 1.5 + 3 * random(), random() * 6.283, 3.5 + 4 * random()];
      const tiny = [0.03 * (random() * 2 - 1), 0.03 * (random() * 2 - 1)];
      const off = [wisp.off[0] + tiny[0], wisp.off[1] + tiny[1]];
      lay(ground, {
        x, y, length, lock: lock.id, luck: random(), full, high: lock.lift + 0.1,
        thick: (rough ? 0.0046 : lerp(0.0021, 0.0034, random()) * lerp(0.8, 1.05, grown) * lerp(0.75, 1, full)) * (share < 1 ? share ** -0.55 : 1),
        dark: (rough ? 0.8 : clamp(0.42 + 0.7 * (random() - 0.5) + 0.2 * noise(x, y, 0.8))) + 1.8 * (part.dark ?? 0), give: 0.7 + 0.6 * random(), kind: rough ? KIND.coarse : KIND.fine,
      }, [
        { lead: lock.dry, tight: loose ? 0.05 * tuft : wisp.tight * tuft, off, out: wisp.out + (loose ? 0.5 : kind.apart[1]) * (random() * 2 - 1), lift: lock.lift * (loose ? 1.6 : 0.55 + 0.7 * random()) + rise * wisp.length, soon: 0.22 + 0.9 * stand, layer: wisp.layer, droop: 0.55 * (1 - stand), fly: (loose ? 0.45 * random() : 0) + 0.3 * rise, wide: loose ? 0.045 : 0.013, waves },
        { lead: lock.mad, tight: (0.35 + 0.55 * wisp.tight) * tuft, knot: lock.knotted ? lock.knot : 0, off, out: wisp.out * 2 + 0.55 * (random() * 2 - 1), lift: lock.lift * (1.1 + 1.3 * random()) + 0.8 * rise * wisp.length, soon: 0.3 + 0.7 * stand, layer: wisp.layer * 2, droop: 0.35, fly: loose ? 0.8 * random() : 0.12 * random(), wide: 0.07 + 0.08 * random(), waves },
        { lead: lock.wet, tight: 0.94 * tuft, off: [wisp.off[0] * 0.22 + tiny[0] * 0.5, wisp.off[1] * 0.22 + tiny[1] * 0.5], out: 0.012 * (random() * 2 - 1) + (loose ? 0.12 * (random() * 2 - 1) : 0), lift: 0.018 + 0.03 * random(), soon: 0.1, layer: 0.02 * random(), droop: 0.4, wide: 0.006, waves },
      ]);
    }
    for (const lock of own) locks.push({ length: lock.length });
  }

  // ─── Single coarse ones, where they should not be ───
  if (!body.inside && !isCalm) {
    const random = randomOf(seed, 'stray');
    const places = [];
    for (const cap of body.caps) {
      if (cap.type === 'collar') continue;
      const a = random() * 6.283;
      const far = cap.angle * RADIUS * (cap.open > 0 ? 1.12 + 0.2 * random() : 0.62 + 0.2 * random());
      for (let i = 0; i < (cap.open > 0 ? 1 : 2); i++) places.push(unit(along(along(cap.dir, cap.east, (far / RADIUS) * Math.cos(a + i * 0.35)), cap.north, (far / RADIUS) * Math.sin(a + i * 0.35))));
    }
    for (let i = 0; i < 40 && places.length < 7; i++) {
      const [z, a] = [random() * 1.35 - 0.35, random() * 6.283];
      const r = Math.sqrt(1 - Math.min(1, z * z));
      const d = [r * Math.cos(a), z, r * Math.sin(a)];
      if (!patches.some((part) => dot(d, part.dir) > Math.cos((part.size * 0.8) / RADIUS))) places.push(d);
    }
    for (const dir of places) {
      if (bare(dir)) continue;
      const { east, north } = frameAt(dir, 0);
      const length = 0.4 + 0.9 * random() ** 1.6;
      const ground = groundOf({ dir, across: east, up: north, of: null }, length * 1.2 + 0.3, 0.12);
      const base = { x: 0, y: 0, length: length * 1.1, heading: random() * 6.283, phase: random() * 6.283, curl: ((random() < 0.5 ? -1 : 1) * (0.5 + 1.1 * random())) / Math.sqrt(length), wave: 0.4 * random(), weight: 0.35 };
      const stand = 0.25 + 0.55 * random();
      const way = { tight: 0, off: [0, 0], out: 0, soon: 0.35 + 0.3 * length, layer: 0, droop: 0.35, wide: 0.02, waves: [random() * 6.283, 4, random() * 6.283, 7] };
      const lead = guide(ground, base);
      lay(ground, { x: 0, y: 0, length, lock: locks.length, luck: random(), full: 0, high: 0.4, thick: 0.0026 + 0.0014 * random(), dark: 0.4 + 0.25 * random(), give: 1, kind: KIND.coarse }, [
        { ...way, lead, lift: stand * length }, { ...way, lead, lift: stand * length * 0.9, wide: 0.05 }, { ...way, lead: guide(ground, { ...base, weight: 1.2 }), lift: 0.03, soon: 0.1, wide: 0.004 },
      ]);
      locks.push({ length });
    }
  }

  // ─── Lashes, only begun: few, uneven, more on the upper lid ───
  for (const cap of isCalm ? [] : body.caps) {
    if (cap.type !== 'lids' || cap.open < 0.12) continue;
    const random = randomOf(seed, `${cap.id} lashes`);
    const { grown } = cap.part;
    const middle = body.part(cap.id);
    eyes.push(cap.id);
    for (const upper of [true, false]) {
      const count = Math.round((upper ? 26 : 11) * (0.5 + 0.6 * grown));
      for (let i = 0; i < count; i++) {
        const u = clamp((i + 0.5 + 0.6 * (random() - 0.5)) / count, 0.03, 0.97);
        // More of them to the outer side, and gaps.
        if (random() < (Math.abs(u - 0.38) < 0.06 ? 0.5 : 0.12)) continue;
        const a = (upper ? 1 : -1) * Math.acos(lerp(0.93, -0.93, u));
        const t = 0.570 + 0.007 * random();
        const [x, y] = [cap.reach * t * Math.cos(a), cap.reach * t * Math.sin(a)];
        const root = body.at(unit(along(along(cap.dir, cap.east, x / RADIUS), cap.north, y / RADIUS)));
        const { out, up, across } = middle;
        const aside = clamp(dot(root.position.map((v, c) => v - middle.position[c]), across) / middle.size, -1, 1);
        const length = (upper ? 0.36 : 0.19) * (0.45 + 0.6 * random()) * (0.7 + 0.5 * (1 - Math.abs(aside) * 0.6));
        const lines = new Float32Array(STATES * nodes * 4);
        const [fan, bend, droop] = [aside * 0.8 + 0.6 * (random() - 0.5), 0.5 + 1.3 * random(), random()];
        for (let state = 0; state < STATES; state++) {
          let p = along(root.position, root.normal, -0.012);
          const wet = state === 2;
          for (let k = 0; k < nodes; k++) {
            const s = k / (nodes - 1);
            const o = (state * nodes + k) * 4;
            lines.set([...p, 0.02 + s * 0.3], o);
            const lean = (upper ? 1 : -1) * (lerp(-0.15, 1.25, s) * bend * (wet ? 0.3 : 1) - (upper ? 0.12 : 0.05));
            const way = unit(along(along(out, up, lean), across, fan * (state === 1 ? 1.8 : 1) * lerp(1, wet ? 0.4 : 1.1, s) + (state === 1 ? 0.6 * (droop - 0.5) : 0)));
            p = along(p, way, length / (nodes - 1));
          }
        }
        hairs.push({ lines, root: root.normal, tip: root.normal, length, lock: locks.length, luck: random(), full: 0, high: 0.3, thick: 0.0024 + 0.0012 * random(), dark: 0.36 + 0.24 * random(), give: 0.1, kind: KIND.lash, seats: null, sheet: -eyes.length });
      }
    }
    locks.push({ length: 0.3 });
  }

  // ─── A brow that is only begun, over an open eye that has no patch of hair there ───
  for (const cap of body.inside || isCalm ? [] : body.caps) {
    if (cap.type !== 'lids' || cap.open < 0.12) continue;
    const random = randomOf(seed, `${cap.id} brow`);
    const noise = noiseOf(random);
    const arc = cap.reach * 0.93;
    const over = unit(along(cap.dir, cap.north, (arc + 0.4) / RADIUS));
    if (patches.some((part) => dot(over, part.dir) > Math.cos((part.size * 0.7) / RADIUS))) continue;
    const ground = groundOf({ dir: cap.dir, across: cap.east, up: cap.north, of: cap.id }, arc + 1.2, 0.12);
    // From the side of his middle outward, whichever that is.
    const away = random() < 0.5 ? 1 : -1;
    for (let i = 0; i < 130; i++) {
      const u = random();
      const x = away * lerp(-0.85, 1.05, u) * cap.half;
      const y = arc + 0.13 * (random() + random() - 1) * lerp(1.7, 0.6, u) - 0.17 * (x / cap.half) ** 2 * cap.half + 0.07 * noise(x, 0, 0.6);
      if (random() > clamp(0.5 + 0.55 * noise(x * 1.5, 9, 0.5)) * lerp(1, 0.45, u) || bare(ground.dirAt(x, y))) continue;
      const length = (0.22 + 0.34 * random()) * lerp(1, 0.75, u);
      const heading = (away > 0 ? 0 : Math.PI) + away * (lerp(1.15, -0.25, Math.sqrt(u)) + 0.5 * (random() - 0.5));
      const lead = guide(ground, { x, y, heading, length: length * 1.1, curl: -away * 0.8 * random(), wave: 0, weight: 0, phase: 0 });
      const way = { lead, tight: 0, off: [0, 0], out: 0, soon: 0.1, layer: 0.02, droop: 0.4, wide: 0.01, waves: [random() * 6, 3, random() * 6, 6] };
      lay(ground, { x, y, length, lock: locks.length, luck: random(), full: 0.1, high: 0.15, thick: 0.0022 + 0.0016 * random(), dark: 0.45 + 0.3 * random(), give: 0.3, kind: KIND.fine }, [
        { ...way, lift: 0.05 + 0.05 * random() }, { ...way, lift: 0.08, wide: 0.12, out: random() - 0.5 }, { ...way, lift: 0.012 },
      ]);
    }
    locks.push({ length: 0.4 });
  }

  // ─── As numbers for the card ───
  // The single ones first: they are drawn whatever else is left out.
  hairs.sort((a, b) => (a.kind === KIND.fine) - (b.kind === KIND.fine));
  const single = hairs.filter(({ kind }) => kind !== KIND.fine).length;
  const count = hairs.length;
  const lines = new Float32Array(STATES * count * nodes * 4);
  const about = new Float32Array(count * 16);
  const seats = new Float32Array(STATES * count * nodes * 2);
  const sheet = new Int16Array(count);
  hairs.forEach((hair, i) => {
    for (let state = 0; state < STATES; state++) {
      lines.set(hair.lines.subarray(state * nodes * 4, (state + 1) * nodes * 4), (state * count + i) * nodes * 4);
      if (hair.seats) seats.set(hair.seats.subarray(state * nodes * 2, (state + 1) * nodes * 2), (state * count + i) * nodes * 2);
    }
    sheet[i] = hair.sheet;
    about.set([...hair.root, hair.thick, ...hair.tip, hair.length, hair.lock, hair.luck, hair.dark, hair.give, hair.full, hair.high, hair.kind, 0], i * 16);
  });
  // How a lock is moved, and from where: the middle of its hairs, at the root and at the tip.
  const sums = locks.map(({ length }) => ({ length, count: 0, root: [0, 0, 0], tip: [0, 0, 0], normal: [0, 0, 0] }));
  hairs.forEach(({ lock, root, lines: own }) => {
    const sum = sums[lock];
    sum.count++;
    for (let a = 0; a < 3; a++) {
      sum.root[a] += own[a];
      sum.tip[a] += own[(nodes - 1) * 4 + a];
      sum.normal[a] += root[a];
    }
  });
  for (const sum of sums) {
    for (const key of ['root', 'tip']) sum[key] = sum[key].map((v) => v / (sum.count || 1));
    sum.normal = unit(sum.normal);
  }
  return { count, single, nodes, lines, about, locks: sums, sheets, sheet, seats, eyes };
}
