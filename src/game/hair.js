/**
 * Gotchii's hair (docs/VIEWS.md part 6.4), a part of the game that every view shares: where on the ball it grows, how long it is there, where he is bald for good, what
 * cream still lies on him, and how each patch is combed. A view with tools for his hair says what came of a stroke of them (`set`); what time, water, knots and the
 * brush of the text do to it is done here. Every view draws of it what it can. Pure: no DOM, no three.js.
 *
 * A patch is a part of the kind `hair` of docs/BODY.md with the roots that stand in it: { id, kind: 'hair', at: [az, el], size (cm), length (cm, of a hair that is as long as
 * it was at first), thick 0..1, style: 'part' | 'spike' | 'flat' | null, set 0..1 (how much of the style is in it), comb (degrees, as in BODY.md; null without a style),
 * locks: [[az, el, long, name], …] }: long is 1 as he was born with it, 0.03 stubble, up to 3; a lock that is gone for good is not there.
 */
import { DEG, RADIUS, along, angle, clamp, cross, dirOf, dot, frameAt, placeOf, unit } from '../body/globe.js';
import { CARE } from '../gotchii/careConfig.js';
import { BORN, HAIR } from '../gotchii/hairConfig.js';

export const STYLES = ['part', 'spike', 'flat'];
const DOWN = [0, -1, 0];
const isNumber = (v, least = -Infinity, most = Infinity) => typeof v === 'number' && Number.isFinite(v) && v >= least && v <= most;
const isPlace = (at) => Array.isArray(at) && at.length === 2 && at.every((v) => isNumber(v, -360, 360));
const to = (digits) => (v) => +v.toFixed(digits) + 0;
const [one, three] = [to(1), to(3)];
const cmOf = (degrees) => three(degrees * DEG * RADIUS);

/** Where the locks stand that he is born with, patch by patch: a sunflower spread, even, never in rows. */
const PLACES = BORN.map(({ at, angle: wide, locks }) => {
  const dir = dirOf(at);
  const a = unit(cross(dir, DOWN));
  const b = cross(dir, a);
  return Array.from({ length: locks }, (_, i) => {
    const out = Math.sqrt((i + 0.5) / locks) * wide * DEG * 0.92;
    const spread = along(a.map((v) => v * Math.cos(i * 2.4)), b, Math.sin(i * 2.4));
    return placeOf(along(dir.map((v) => v * Math.cos(out)), spread, Math.sin(out))).map(one);
  });
});
const FIRST = BORN.map(({ locks }, p) => BORN.slice(0, p).reduce((sum, { locks: before }) => sum + before, 0));
const COUNT = BORN.reduce((sum, { locks }) => sum + locks, 0);
/** The place of lock `b<n>`, as he was born with it. */
export const placeOfBorn = (n) => PLACES.flat()[n];
const nearTo = (a, b) => angle(dirOf(a), dirOf(b)) < 0.2 * DEG;

/** The hair he is born with. */
const born = () => ({
  patches: BORN.map(({ at, angle: wide, length, locks }, p) => ({
    id: `p${p}`, kind: 'hair', at, size: cmOf(wide), length, thick: three(locks / (wide ** 2 * HAIR.density)), style: null, set: 0, comb: null,
    locks: PLACES[p].map((place, i) => [...place, 1, `b${FIRST[p] + i}`]),
  })),
  bald: [],
  cream: [],
});

/** Which way a combed patch goes, degrees from its own up, against the clock as one looks at him (docs/BODY.md 2.3). */
function combOf(at, style) {
  if (!style) return null;
  if (style === 'spike') return 0;
  const dir = dirOf(at);
  // Over his head from side to side, at his sides from the back to the front; flat hair hangs there.
  const side = along([1, 0, 0], dir, -dir[0]);
  let way = dot(side, side) > 0.3 ? unit(side) : unit(along([0, 0, 1], dir, -dir[2]));
  if (style === 'flat') way = dir[1] < 0.8 ? [0, -1, 0.35] : [-way[0], -way[1], -way[2] + 0.35];
  const { east, north } = frameAt(dir);
  return Math.round(Math.atan2(-dot(way, east), dot(way, north)) / DEG) + 0;
}

function tidyPatch(patch) {
  const { id, at, size, length, thick, style = null, set = 0, locks } = patch ?? {};
  if (typeof id !== 'string' || !isPlace(at) || !isNumber(size, 0.1, 22) || !isNumber(length, 0.1, 9) || !isNumber(thick, 0) || !Array.isArray(locks)) return null;
  const standing = locks.filter((lock) => Array.isArray(lock) && isPlace(lock.slice(0, 2)) && isNumber(lock[2]) && lock[2] > 0 && ['string', 'number'].includes(typeof lock[3]));
  const isCombed = STYLES.includes(style) && isNumber(set) && set > 0;
  return standing.length ? {
    id, kind: 'hair', at: at.map(one), size: three(size), length, thick: three(Math.min(1, thick)),
    style: isCombed ? style : null, set: isCombed ? three(clamp(set)) : 0, comb: isCombed ? combOf(at, style) : null,
    locks: standing.map(([az, el, long, name]) => [one(az), one(el), three(clamp(long, HAIR.stubble, HAIR.grow.longest)), name]),
  } : null;
}
const spots = (list) => list.filter((spot) => isPlace(spot?.at) && isNumber(spot.size, 0)).map(({ at, size }) => ({ at: at.map(one), size: three(size) }));
const dabs = (list) => list.filter((dab) => isPlace(dab?.at) && ['cream', 'remover'].includes(dab.what)).map(({ what, at }) => ({ what, at: at.map(one) }));

/** Whether nobody has done anything to it, or all of that is undone. */
const isOwn = ({ patches, bald, cream }) => !bald.length && !cream.length && patches.length === BORN.length && patches.every(({ id, style, locks }, p) => id === `p${p}` && !style && locks.length === BORN[p].locks && locks.every(([az, el, long, name]) => long === 1 && /^b\d+$/.test(name) && nearTo([az, el], placeOfBorn(Number(name.slice(1))))));

/** What was given or saved, as it is kept, whoever gives it: in the same words it comes out the same. */
export function tidyHair({ patches = [], bald = [], cream = [] }) {
  const hair = { patches: patches.slice(0, HAIR.patches).map(tidyPatch).filter(Boolean), bald: spots(bald), cream: dabs(cream) };
  return { own: isOwn(hair), ...hair };
}

/** The record `gotchii` of the pixel 3D from when only it knew his hair: { hair: styles, locks, patches, bald, cream, remover }, each left out when there was nothing to say. */
function fromPicture({ hair: styles, locks = [], patches: made = [], bald = [], cream = [], remover = [] }) {
  const { patches } = born();
  const changed = new Map(locks.map(([i, long, ...way]) => [`b${i}`, { long, way }]));
  for (const patch of patches) patch.locks = patch.locks.flatMap(([az, el, long, name]) => {
    const { long: now = long, way = [] } = changed.get(name) ?? {};
    return now > 0 ? [[...(way.length === 3 && way.every(Number.isFinite) ? placeOf(way) : [az, el]), now, name]] : [];
  });
  for (const { is, at, size, length, thick, serial, locks: some = [] } of made) {
    const mine = some.map(([az, el, long, seed]) => [az, el, long, seed]);
    if (patches[is]) Object.assign(patches[is], { at, size: cmOf(size), thick, locks: [...patches[is].locks, ...mine] });
    else patches.push({ id: `c${serial}`, at, size: cmOf(size), length, thick, locks: mine });
  }
  patches.forEach((patch, i) => Array.isArray(styles?.[i]) && Object.assign(patch, { style: styles[i][0], set: styles[i][1] }));
  const lying = (what, list) => list.filter((way) => way?.length === 3).map((way) => ({ what, at: placeOf(way) }));
  return { patches, bald: bald.map(({ at, size }) => ({ at, size: cmOf(size) })), cream: [...lying('cream', cream), ...lying('remover', remover)] };
}

/** saved: what save() gave; before: the record of the pixel 3D from when it had his hair to itself, for a game that was saved without it. */
export function createHair({ saved = null, before = null } = {}) {
  let hair = tidyHair(born());
  if (saved?.patches) hair = tidyHair(saved);
  else if (!saved && before) {
    try {
      hair = tidyHair(fromPicture(before));
    } catch (err) {
      console.warn('[ttg] his hair as the room in 3D had it cannot be read:', err);
    }
  }
  /** The brush was said by the place already, since he was last brushed. */
  let isBrushed = false;
  /** Every change makes a new one: others would hold the same object. */
  const change = (more) => (hair = tidyHair({ ...hair, ...more }));
  const loosen = (much) => hair.patches.some(({ style }) => style) && change({ patches: hair.patches.map((patch) => ({ ...patch, set: patch.set - much })) });

  return {
    /** given: { patches, bald, cream }, whichever of them is another now, whole; brushed: where the brush was is in it. → null, or why not */
    set(given) {
      if (!given || !['patches', 'bald', 'cream'].every((key) => given[key] === undefined || Array.isArray(given[key]))) return 'it is not said how his hair is';
      if (given.brushed) isBrushed = true;
      if (given.patches || given.bald || given.cream) change({ patches: given.patches ?? hair.patches, bald: given.bald ?? hair.bald, cream: given.cream ?? hair.cream });
      return null;
    },
    /** The hair he was born with, as it was. */
    own: () => change(born()),
    /** So many seconds went by: what was cut grows, up to the length he was born with; water that he drips with takes a style out. */
    pass(seconds, { wet }) {
      if (wet > CARE.wet.eases.to) loosen(seconds / CARE.hair.soaked);
      if (hair.patches.some(({ locks }) => locks.some(([, , long]) => long < 1))) {
        change({ patches: hair.patches.map((patch) => ({ ...patch, locks: patch.locks.map(([az, el, long, name]) => [az, el, long < 1 ? Math.min(1, long + seconds / CARE.scissors.grows) : long, name]) })) });
      }
    },
    /** He was brushed. Whoever did not say where brushed all of him. */
    brushed() {
      if (!isBrushed) loosen(CARE.hair.brush);
      isBrushed = false;
    },
    /** The comb went through all of it, that way. */
    combed: (style) => void change({ patches: hair.patches.map((patch) => ({ ...patch, style, set: 1 })) }),
    /** The scissors went over all of it. */
    trimmed: () => void change({ patches: hair.patches.map((patch) => ({ ...patch, locks: patch.locks.map(([az, el, long, name]) => [az, el, Math.min(long, Math.max(CARE.scissors.least, long * CARE.scissors.leaves)), name]) })) }),
    /** He was washed, and is so wet now. */
    washed: (wet) => wet > CARE.wet.eases.to && loosen(0.5),
    /** So much of his hair is in knots now, and was before: no style outlasts it. */
    tangled: (now, was) => now > CARE.hair.snags && was <= CARE.hair.snags && loosen(1),
    /** As `state.hair` has it: { own, patches, bald: [{ at, size (cm) }], cream: [{ what: 'cream' | 'remover', at }] }. The same object until something changes. */
    look: () => hair,
    save: () => (hair.own ? { own: true } : hair),
    /** What is plain to see of it, for the game: { `Bald`: true, …, Hairstyle: 'spike' | null }. */
    told() {
      const { patches, bald } = hair;
      const longs = patches.flatMap(({ locks }) => locks.map(([, , long]) => long));
      const share = (test, list = longs) => list.filter(test).length / (list.length || 1);
      const isStub = (long) => long < HAIR.short;
      const isNone = !longs.length;
      const lost = COUNT - patches.reduce((sum, { locks }) => sum + locks.filter(([, , , name]) => typeof name === 'string').length, 0);
      const isBare = lost > 0 || bald.some((spot) => patches.some((patch) => angle(dirOf(spot.at), dirOf(patch.at)) * RADIUS < spot.size + patch.size));
      const isShaved = !isNone && share(isStub) > 0.9;
      const grown = longs.filter((long) => !isStub(long));
      const combed = patches.filter(({ style, set }) => style && set >= 0.25).sort((a, b) => b.locks.length - a.locks.length)[0];
      return {
        Bald: isNone,
        'Bald In Places': !isNone && isBare,
        Shaved: isShaved,
        'Shaved In Places': !isNone && !isShaved && patches.some(({ locks }) => locks.length > 1 && share(isStub, locks.map(([, , long]) => long)) >= 0.2),
        'Long Haired': !isNone && !isShaved && share((long) => long >= 1.4) >= 0.5,
        Cropped: !isNone && !isShaved && share((long) => long < 0.75, grown) >= 0.4,
        Hairstyle: isShaved ? null : combed?.style ?? null,
      };
    },
  };
}
