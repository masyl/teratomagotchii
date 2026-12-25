/**
 * What a deed looks like while it is done (docs/VIEWS.md part 12): by the name of its Action, a function of how far it is (t, 0..1) and of what it is done with.
 * → { before: the state it started from is still shown; pose: of Gotchii; lift: rows he is higher; carry: [x, y] of the hand with what it holds;
 *     reach: { at: [x, y], kind }: the empty hand; extra(p): on top }
 */
import { is } from '../../game/read.js';
import { WIDE } from './dots.js';
import { REST } from './hands.js';
import { PLACES } from './model.js';
import { HIM, layOut } from './spots.js';

const lerp = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t));
const between = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
/** Out to a point and back, 0 → 1 → 0, staying there from `on` to `off`. */
const away = (t, on = 0.35, off = 0.7) => (t < on ? t / on : t < off ? 1 : 1 - (t - off) / (1 - off));
const [hx, hy] = HIM;
/** Below the edge: no hand. */
const gone = ({ side }) => [side > 0 ? WIDE - 12 : 12, 58];

const SUDS = [['.##.', '#oo#', '#oo#', '.##.'], ['###', '#o#', '###'], ['##', '##']];
const suds = (t) => (p) => [[-15, 18], [9, 24], [-4, 12], [14, 10], [-9, 28], [3, 19]].slice(0, 1 + Math.floor(t * 6)).forEach(([dx, up], i) => p.rows(SUDS[(i + Math.floor(t * 8)) % 3], hx + dx, hy - up, { halo: 1 }));
const SPLASH = [['.#...#.', '#..#..#'], ['#..#..#', '.......', '..#.#..']];
const NOTE = ['.##', '.#.', '##.'];

function burst(p) {
  for (let i = 0; i < 12; i++) {
    const [c, s] = [Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6)];
    p.line(hx + c * 27, hy - 14 + s * 19, hx + c * 33, hy - 14 + s * 25);
  }
}
/** Time goes by: the dots close over the picture, and open. */
const shutter = (t) => (p) => {
  const shown = 1 - Math.abs(t * 2 - 1);
  for (let y = 0; y < 54; y++) for (let x = 0; x < WIDE; x++) if ((x * 7 + y * 13) % 17 < shown * 20) p.set(x, y);
};

// ─── What several deeds have in common. `at`: where the thing is, or goes: its middle and its foot ───

/** What is held goes into something and comes out of it. */
const dip = (into) => (t, { rest, spots }) => {
  const [x, foot] = spots[into] ?? HIM;
  const down = t > 0.35 && t < 0.7;
  return { before: t < 0.5, carry: between(rest, [x, foot - 6 + (down ? 2 : 0)], away(t)), extra: down ? (p) => p.rows(SPLASH[Math.floor(t * 14) % 2], x - 3, foot - 24, { halo: 1 }) : null };
};
/** A finger on something. up: how far over its foot; beside: how far from its middle. */
const press = (thing, up, then = null, beside = 0) => (t, how) => {
  const [x, foot] = how.spots[thing] ?? HIM;
  return { before: t < 0.42, reach: { kind: 'point', at: between(gone(how), [x + beside, foot - up], away(t, 0.4, 0.58)) }, extra: then && t > 0.42 ? then(t, x, foot) : null };
};
const flip = (t) => ({
  before: t < 0.62,
  pose: t < 0.62 ? { squash: Math.round(9 * Math.abs(Math.sin(t * 16)) * (0.4 + t)), eyes: 'strain', mouth: 'strain', still: true } : { squash: Math.round(8 * (1 - t)), eyes: 'wide', still: true },
  extra: t > 0.56 && t < 0.72 ? burst : null,
});
const putDown = (t, { rest, at }) => (t < 0.55 ? { before: true, carry: between(rest, [at[0], at[1] - 1], t / 0.5) } : { reach: { kind: 'open', at: between([at[0], at[1] - 7], [rest[0], 60], (t - 0.55) / 0.4) } });
/** Something is given to him: it goes to him, and he looks at it. */
const give = (eyes) => (t, how) => ({ ...putDown(t, how), pose: { eyes: t < 0.55 ? 'open' : eyes, lean: t < 0.55 ? 0 : how.at[0] < hx ? -2 : 2, still: true, hearts: t > 0.8 ? 1 : 0 } });
/** One end of the blanket is drawn across him. */
const tuck = (side) => (t, how) => ({
  before: t < 0.6,
  reach: { kind: 'open', at: t < 0.25 ? between(gone(how), [hx + side * 21, hy - 13], t / 0.25) : t < 0.6 ? between([hx + side * 21, hy - 13], [hx + side * 6, hy - 10], (t - 0.25) / 0.35) : between([hx + side * 6, hy - 10], gone(how), (t - 0.6) / 0.4) },
  pose: { squash: t > 0.35 && t < 0.7 ? 3 : 0, eyes: t < 0.7 ? 'open' : 'happy', still: true },
});
const lifted = (from) => (t, how) => {
  const share = Math.min(1, t / 0.7);
  return {
    before: t < 0.35,
    lift: Math.round(9 * Math.sin(share * Math.PI)),
    pose: { squash: t > 0.7 ? Math.round(6 * (1 - t) * 3.3) : 0, stretch: t < 0.6 ? 2 : 0, eyes: t < 0.7 ? 'wide' : 'happy', mouth: t < 0.7 ? 'coo' : 'smile', still: true },
    reach: { kind: 'open', at: t < 0.7 ? [hx + how.side * 17, hy - 12 - from - 9 * Math.sin(share * Math.PI)] : between([hx + how.side * 17, hy - 12], gone(how), (t - 0.7) / 0.3) },
  };
};
const dropNotes = (t, x, foot) => (p) => [0, 1, 2].forEach((i) => t > 0.4 + i * 0.15 && p.rows(NOTE, x - 5 + i * 5, foot - 15 - Math.round((t - 0.4 - i * 0.15) * 14), { halo: 1 }));

/** (t, { side: 1 for the right hand, rest, spots, at }) → as above. */
export const DEEDS = {
  // The picture moves over to the one beside it: scene.js does it.
  ...Object.fromEntries(PLACES.map((place) => [`Going To The ${place}`, () => ({})])),
  Washing: (t, { side }) => ({ carry: [hx + side * 10 + Math.sin(t * 19) * 11, hy - 8 + Math.sin(t * 9) * 5], pose: { eyes: 'shut', lean: Math.sin(t * 19) * 2, still: true }, extra: suds(t) }),
  Drying: (t, { side }) => ({ carry: [hx + side * 12 + Math.sin(t * 22) * 11, hy - 9 + Math.cos(t * 11) * 6], pose: { eyes: 'happy', lean: Math.sin(t * 22) * 3, still: true } }),
  Brushing: (t, { side }) => {
    const stroke = (t * 3) % 1;
    return { carry: [hx + side * (9 + stroke * 11), hy - 27 + stroke * 9], pose: { eyes: 'happy', mouth: 'smile', lean: side * stroke * 2, still: true, hearts: t > 0.7 ? 1 : 0 } };
  },
  Feeding: (t, { side, rest }) => {
    const mouth = [hx + side * 6, hy - 3];
    return t < 0.45
      ? { before: true, carry: between(rest, mouth, t / 0.35), pose: { mouth: 'gape', still: true } }
      : { carry: between(mouth, rest, (t - 0.45) / 0.2), pose: { mouth: Math.floor(t * 14) % 2 ? 'chew' : 'chewed', eyes: 'happy', still: true, hearts: t > 0.8 ? 1 : 0 } };
  },
  'Giving A Candy': (t, how) => {
    const jar = how.spots.Jar ?? HIM;
    const mouth = [hx, hy - 9];
    return t < 0.5
      ? { before: true, reach: { kind: 'point', at: t < 0.2 ? between(gone(how), [jar[0], jar[1] - 7], t / 0.18) : between([jar[0], jar[1] - 7], mouth, (t - 0.22) / 0.22) }, pose: { mouth: t > 0.2 ? 'gape' : 'smile', still: true } }
      : { reach: { kind: 'point', at: between(mouth, gone(how), (t - 0.5) / 0.2) }, pose: { mouth: Math.floor(t * 14) % 2 ? 'chew' : 'chewed', eyes: 'happy', still: true, hearts: t > 0.8 ? 1 : 0 } };
  },
  Soaking: dip('Basin'),
  Loading: dip('Bowl'),
  Stroking: (t, how) => ({ reach: { kind: 'open', at: t < 0.15 ? between(gone(how), [hx, 14], t / 0.15) : [hx + how.side * 3 + Math.sin(t * 12) * 9, 15 + Math.abs(Math.cos(t * 12)) * 2] }, pose: { eyes: 'happy', mouth: 'smile', squash: 2, still: true, hearts: Math.floor(t * 3.4) } }),
  Poking: (t, how) => ({ reach: { kind: 'point', at: between(gone(how), [hx + how.side * 13, hy - 12], away(t, 0.3, 0.45)) }, pose: t > 0.25 && t < 0.75 ? { eyes: 'wide', mouth: 'coo', squash: t < 0.5 ? 4 : 0, lean: -how.side * 2, still: true } : {} }),
  Pressing: (t, how) => {
    const down = away(t, 0.35, 0.65);
    return { reach: { kind: 'open', at: t < 0.2 ? between(gone(how), [hx + how.side * 4, 9], t / 0.2) : [hx + how.side * 4, lerp(9, 24, down)] }, pose: { squash: t < 0.75 ? Math.round(12 * down) : 0, eyes: t < 0.7 ? 'strain' : 'wide', mouth: t < 0.7 ? 'strain' : 'coo', still: true } };
  },
  'Turning In': flip,
  'Turning Back': flip,
  'Putting The Lamp Out': press('Lamp', 9),
  'Putting The Lamp On': press('Lamp', 9),
  'Turning The Radio Off': press('Radio', 3, null, -5),
  'Turning The Radio On': press('Radio', 3, null, -5),
  Tuning: press('Radio', 4, dropNotes, -5),
  'Turning The Calendar': press('Calendar', 2),
  Taking: (t, { rest, at, side }) => (t < 0.4 ? { before: true, reach: { kind: 'open', at: between([rest[0], 60], [at[0] + side * 2, at[1] - 7], t / 0.35) } } : { carry: between([at[0], at[1] - 1], rest, (t - 0.4) / 0.5) }),
  ...Object.fromEntries(['Putting Down', ...PLACES.map((place) => `Putting Down On The ${place}`)].map((name) => [name, putDown])),
  // ─── The bed ───
  Covering: (t, { rest }) => (t < 0.5 ? { before: true, carry: between(rest, [hx, 26], t / 0.42), pose: { eyes: 'wide', still: true } } : { pose: { eyes: t < 0.75 ? 'shut' : 'happy', squash: t < 0.7 ? 4 : 0, still: true } }),
  'Covering The Ball': (t, { rest }) => (t < 0.5 ? { before: true, carry: between(rest, [hx, 30], t / 0.42) } : { pose: { squash: t < 0.7 ? 3 : 0 } }),
  'Tucking The Left End': tuck(-1),
  'Tucking The Right End': tuck(1),
  'Laying The Bottle Beside Him': give('happy'),
  'Sitting The Rabbit Beside Him': give('wide'),
  'Putting Him On The Pillow': lifted(0),
  'Taking Him Off The Pillow': lifted(5),
  Winding: (t, how) => {
    const [x, foot] = how.spots.Musicbox ?? HIM;
    return { before: t < 0.6, reach: { kind: 'open', at: t < 0.2 ? between(gone(how), [x + 7, foot - 5], t / 0.2) : t < 0.75 ? [x + 7 + Math.cos(t * 34) * 2, foot - 5 + Math.sin(t * 34) * 3] : between([x + 7, foot - 5], gone(how), (t - 0.75) / 0.25) }, extra: dropNotes(t - 0.15, x, foot) };
  },
  'Letting It Play': press('Musicbox', 5),
  'Stopping The Tune': press('Musicbox', 5),
  'Putting The Nightlight Out': press('Nightstand Lamp', 5),
  'Putting The Nightlight On': press('Nightstand Lamp', 5),
  'Lighting The Flashlight': (t, { rest }) => ({ before: t < 0.35, carry: [rest[0], rest[1] - 3 * Math.sin(Math.min(1, t * 1.6) * Math.PI)], pose: t > 0.35 && t < 0.85 ? { eyes: 'strain', still: true } : {} }),
  'Dousing The Flashlight': (t, { rest }) => ({ before: t < 0.35, carry: [rest[0], rest[1] - 3 * Math.sin(Math.min(1, t * 1.6) * Math.PI)] }),
  Waiting: (t) => ({ before: t < 0.5, extra: shutter(t) }),
  'Ending The Act': (t) => ({ before: t < 0.5, extra: shutter(t) }),
  refused: (t) => ({ pose: { lean: Math.round(Math.sin(t * 25) * 4 * (1 - t)), eyes: 'shut', still: true } }),
};
DEEDS['Brushing Him Bald'] = DEEDS.Brushing;

/** How long each is shown, ms. */
const LONG = {
  ...Object.fromEntries(PLACES.map((place) => [`Going To The ${place}`, 750])),
  Feeding: 1500, 'Giving A Candy': 1300, 'Turning In': 1300, 'Turning Back': 1300, Washing: 1100, Drying: 1100, Brushing: 1100, 'Brushing Him Bald': 1100, Stroking: 1300, Pressing: 1100, Winding: 1200,
  Taking: 550, 'Putting Down': 550, ...Object.fromEntries(PLACES.map((place) => [`Putting Down On The ${place}`, 550])), refused: 450,
};
export const lasts = (name) => (DEEDS[name] ? (LONG[name] ?? 800) : 0);

/** deed: { name, t, hand, before, thing }; now: the state after it → what it looks like, with the way its hand comes in (`root`). */
export function momentOf(deed, now) {
  const { name, t, hand, before, thing } = deed;
  const spots = { ...layOut(now), ...layOut(before) };
  // Where the thing was that is taken; where it is that was put down.
  const at = (name === 'Taking' ? layOut(before)[thing] : layOut(now)[thing]) ?? HIM;
  const side = hand === 'left' ? -1 : 1;
  const rest = REST[hand];
  const moment = DEEDS[name](t, { side, rest, spots, at, isTucked: is(now, 'Gotchii is Tucked In') });
  const x = (moment.carry ?? moment.reach?.at)?.[0];
  // The arm comes from the corner of its hand; to what lies on the other side it comes up from below, not across his face.
  const isAcross = x !== undefined && (x - hx) * side < -9;
  return { ...moment, side, root: x === undefined ? rest[0] : lerp(x, rest[0], isAcross ? 0.12 : 0.75) };
}
