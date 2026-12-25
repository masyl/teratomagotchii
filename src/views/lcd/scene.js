/** The picture on the dots, made anew from a state each time: the place, what lies there, Gotchii, what the hands hold, and the name of what the dial is on. */
import { bandOf, is, markOf, nameOf, thingsAt, value, visible } from '../../game/read.js';
import { createPainter, WIDE } from './dots.js';
import { LINE, write } from './font.js';
import { drawGotchii } from './gotchii.js';
import { PLACES as ORDER } from './model.js';
import { drawHand, drawHeld, drawThing, pictureOf } from './things.js';

/** Where he sits, and where the name stands. */
const HIM = [48, 51];
const TEXT_Y = 55;
/** The mark a thing lies on → its middle and the row of its foot. */
const DESK = {
  'Far Left': [8, 26], 'Back Left': [20, 37], Left: [7, 45], 'Front Left': [19, 53],
  'Far Right': [88, 26], 'Back Right': [78, 38], Right: [88, 43], 'Front Right': [79, 53],
  'Spare One': [6, 53], 'Spare Two': [91, 53], 'Spare Three': [91, 11],
  'Back Middle': [28, 28],
  // On the wall behind him, between the hands.
  Wall: [58, 13],
};
const ELSEWHERE = { 'Spare One': [12, 51], 'Spare Two': [84, 51], 'Spare Three': [84, 32] };
/** For what has no mark: nothing at a place goes unseen. */
const LEFT_OVER = [[12, 32], [28, 14], [68, 14], [12, 16], [84, 14]];
/** Where a hand waits with what it holds: its wrist, its fingers' ends. */
const HANDS = { left: [24, 9], right: [73, 9] };
const ARROW = ['#####', '.###.', '..#..'];
const SUDS = [['.##.', '#oo#', '#oo#', '.##.'], ['###', '#o#', '###'], ['##', '##']];

/** The line of each place, behind everything. */
const PLACES = {
  Desk(p) {
    p.line(0, 29, WIDE - 1, 29);
    p.line(3, 33, 11, 33);
    p.line(88, 47, 95, 47);
    p.line(27, 40, 31, 40);
  },
  Bed(p) {
    for (const x of [2, 3, 92, 93]) p.line(x, 6, x, 53);
    for (const y of [10, 11, 24]) p.line(4, y, 91, y);
    for (let x = 12; x < 90; x += 8) p.line(x, 12, x, 23);
    for (let y = 0; y < 14; y++) for (let x = 4; x < 92; x++) if (y < 1 || ((x + y * 2) % 8 === 0 && y % 2 === 0)) p.set(x, 40 + y);
  },
  Window(p) {
    for (const [x0, y0, x1, y1] of [[14, 1, 81, 1], [14, 2, 81, 2], [14, 1, 14, 44], [15, 1, 15, 44], [80, 1, 80, 44], [81, 1, 81, 44], [47, 1, 47, 44], [48, 1, 48, 44], [14, 22, 81, 22], [6, 44, 89, 44], [6, 45, 89, 45], [6, 45, 6, 49], [89, 45, 89, 49]]) p.line(x0, y0, x1, y1);
  },
  Mirror(p) {
    for (const x of [18, 20, 75, 77]) p.line(x, 4, x, 53);
    for (const y of [2, 4]) p.line(20, y, 75, y);
    for (let i = 0; i < 3; i++) p.line(26 + i * 4, 18 - i, 40 + i * 4, 6 - i, { every: 1 });
    p.rows(['.###.', '##.##', '#...#', '##.##', '.###.'], 68, 8);
  },
  Floor(p) {
    p.line(10, 34, 85, 34);
    p.line(10, 34, 2, 52);
    p.line(85, 34, 93, 52);
    p.line(2, 52, 93, 52);
    p.line(14, 37, 81, 37, { every: 2 });
    p.line(8, 49, 87, 49, { every: 2 });
    for (let x = 4; x < 94; x += 4) p.line(x, 52, x, 54);
    p.line(30, 0, 30, 24);
    p.line(66, 0, 66, 24);
    p.line(0, 24, 95, 24);
  },
};

const lerp = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t));
/** Out to a point and back, 0 → 1 → 0, staying there from `on` to `off`. */
const away = (t, on = 0.35, off = 0.7) => (t < on ? t / on : t < off ? 1 : 1 - (t - off) / (1 - off));

/** Where everything at the place lies: { thing: [x, foot] }. */
function layOut(state) {
  const spots = state.here === 'Desk' ? DESK : ELSEWHERE;
  const free = [...LEFT_OVER];
  return Object.fromEntries(
    thingsAt(state, state.here).filter((name) => name !== 'Gotchii').map((name) => [name, spots[markOf(state, name)?.slice(state.here.length + 1)] ?? free.shift() ?? LEFT_OVER[0]]),
  );
}

/**
 * What a deed looks like while it is done: t 0..1 → { hand: [x, y] of the one that does it, pose of Gotchii, extra(p) on top, before: the state of before is
 * still shown, pointing: the hand is empty and points }. By the name of the Action; one that is not here is a small hop.
 */
const [hx, hy] = HIM;
const lamp = [15, 14];
const radio = [90, 17];
const suds = (t, only) => (p) => [[-15, 18], [9, 24], [-4, 12], [14, 10], [-9, 28], [3, 19]].slice(0, 1 + Math.floor(t * 6)).forEach(([dx, up], i) => p.rows(SUDS[(i + Math.floor(t * 8)) % 3], hx + dx, hy - up - (only ? 6 : 0), { halo: 1 }));
const dip = (to) => (t, home) => ({ before: t < 0.5, hand: [lerp(home[0], to[0], away(t)), lerp(home[1], to[1], away(t)) + (t > 0.35 && t < 0.7 ? 2 : 0)] });
const press = (at) => (t) => ({ before: t < 0.45, pointing: [at[0], lerp(-4, at[1], away(t, 0.45, 0.6))] });
const flip = (t) => ({ before: t < 0.62, pose: t < 0.62 ? { squash: Math.round(9 * Math.abs(Math.sin(t * 16)) * (0.4 + t)), eyes: 'strain', mouth: 'strain', still: true } : { squash: Math.round(8 * (1 - t)), eyes: 'wide', still: true }, extra: t > 0.56 && t < 0.72 ? burst : null });
function burst(p) {
  for (let i = 0; i < 12; i++) {
    const [c, s] = [Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6)];
    p.line(hx + c * 27, hy - 14 + s * 19, hx + c * 33, hy - 14 + s * 25);
  }
}
const DEEDS = {
  // The picture moves over to the one beside it: drawScene does it.
  ...Object.fromEntries(ORDER.map((place) => [`Going To The ${place}`, () => ({})])),
  Washing: (t) => ({ hand: [hx + 4 + Math.sin(t * 19) * 14, 18 + Math.sin(t * 9) * 5], pose: { eyes: 'shut', lean: Math.sin(t * 19) * 2, still: true }, extra: suds(t) }),
  Drying: (t) => ({ hand: [hx + 4 + Math.sin(t * 22) * 12, 18 + Math.cos(t * 11) * 4], pose: { eyes: 'happy', lean: Math.sin(t * 22) * 3, still: true } }),
  Brushing: (t) => ({ hand: [hx - 8 + ((t * 3) % 1) * 24, 13 + ((t * 3) % 1) * 5], pose: { eyes: 'happy', mouth: 'smile', lean: ((t * 3) % 1) * 2, still: true, hearts: t > 0.7 ? 1 : 0 } }),
  Feeding: (t, home) =>
    t < 0.45
      ? { before: true, hand: [lerp(home[0], hx + 7, t / 0.35), lerp(home[1], hy - 14, t / 0.35)], pose: { mouth: 'gape', still: true } }
      : { hand: [lerp(hx + 7, home[0], (t - 0.45) / 0.2), lerp(hy - 14, home[1], (t - 0.45) / 0.2)], pose: { mouth: Math.floor(t * 14) % 2 ? 'chew' : 'chewed', eyes: 'happy', still: true, hearts: t > 0.8 ? 1 : 0 } },
  'Giving A Candy': (t, home) =>
    t < 0.5
      ? { before: true, pointing: [lerp(DESK['Back Middle'][0], hx + 7, (t - 0.15) / 0.3), lerp(DESK['Back Middle'][1] - 8, hy - 14, (t - 0.15) / 0.3)], pose: { mouth: 'gape', still: true } }
      : { pointing: [lerp(hx + 7, home[0], (t - 0.5) / 0.2), lerp(hy - 14, -6, (t - 0.5) / 0.2)], pose: { mouth: Math.floor(t * 14) % 2 ? 'chew' : 'chewed', eyes: 'happy', still: true, hearts: t > 0.8 ? 1 : 0 } },
  Soaking: dip([DESK['Back Left'][0], DESK['Back Left'][1] - 13]),
  Loading: dip([DESK['Back Right'][0], DESK['Back Right'][1] - 15]),
  Stroking: (t) => ({ over: [hx - 9 + Math.sin(t * 12) * 9, 18 + Math.abs(Math.cos(t * 12)) * 2], pose: { eyes: 'happy', mouth: 'smile', squash: 2, still: true, hearts: Math.floor(t * 3.4) } }),
  Poking: (t) => ({ pointing: [hx + 9, lerp(-4, hy - 24, away(t, 0.3, 0.45))], pose: t > 0.25 && t < 0.75 ? { eyes: 'wide', mouth: 'coo', squash: t < 0.5 ? 4 : 0, still: true } : {} }),
  Pressing: (t) => {
    const down = away(t, 0.35, 0.65);
    return { over: [hx - 2, lerp(4, hy - 14, down)], pose: { squash: t < 0.75 ? Math.round(12 * down) : 0, eyes: t < 0.7 ? 'strain' : 'wide', mouth: t < 0.7 ? 'strain' : 'coo', still: true } };
  },
  'Turning In': flip,
  'Turning Back': flip,
  'Putting The Lamp Out': press(lamp),
  'Putting The Lamp On': press(lamp),
  'Turning The Radio Off': press(radio),
  'Turning The Radio On': press(radio),
  Taking: (t, home, at) => (t < 0.4 ? { before: true, over: [at[0], lerp(-4, at[1], t / 0.35)] } : { hand: [lerp(at[0], home[0], (t - 0.4) / 0.5), lerp(at[1], home[1], (t - 0.4) / 0.5)] }),
  'Putting Down': (t, home, at) => (t < 0.55 ? { before: true, hand: [lerp(home[0], at[0], t / 0.5), lerp(home[1], at[1], t / 0.5)] } : { over: [at[0], lerp(at[1], -6, (t - 0.55) / 0.4)] }),
  Waiting: (t) => ({ before: t < 0.5, extra: shutter(t) }),
  'Ending The Act': (t) => ({ before: t < 0.5, extra: shutter(t) }),
  refused: (t) => ({ pose: { lean: Math.round(Math.sin(t * 25) * 4 * (1 - t)), eyes: 'shut', still: true } }),
};
/** Time goes by: the dots close over the picture, and open. */
const shutter = (t) => (p) => {
  const shown = 1 - Math.abs(t * 2 - 1);
  for (let y = 0; y < TEXT_Y - 1; y++) for (let x = 0; x < WIDE; x++) if ((x * 7 + y * 13) % 17 < shown * 20) p.set(x, y);
};
/** How long each is shown, ms. */
const LONG = { ...Object.fromEntries(ORDER.map((place) => [`Going To The ${place}`, 750])),  Feeding: 1500, 'Giving A Candy': 1300, 'Turning In': 1300, 'Turning Back': 1300, Washing: 1100, Drying: 1100, Brushing: 1100, Stroking: 1300, Pressing: 1100, Taking: 500, 'Putting Down': 500, refused: 450 };
export const lasts = (name) => (DEEDS[name] ? (LONG[name] ?? 800) : 0);

/**
 * state; target: what the dial is on; beat: 0 or 1; scroll: how far a name that is too long has gone, dots; deed: { name, t, hand, before, thing } while one is
 * shown, before being the state it started from. → the painter
 */
export function drawScene({ state: now, target, beat = 0, scroll = 0, deed = null, heading = null }) {
  if (deed?.before && deed.before.here !== now.here) return drawGoing({ from: deed.before, to: now, t: deed.t, beat });
  const p = createPainter();
  const home = HANDS[deed?.hand ?? 'right'];
  const spot = deed?.thing ? (layOut(deed.before)[deed.thing] ?? layOut(now)[deed.thing] ?? HIM) : HIM;
  const moment = deed ? DEEDS[deed.name](deed.t, home, [spot[0], spot[1] - 5]) : {};
  const state = moment.before ? deed.before : now;
  const spots = layOut(state);
  const lying = new Map(visible(state).flatMap((fact) => (fact.startsWith('Toma is') ? [] : (/^(.+) is (?:on|in|at) /.exec(fact) ? [[/^(.+) is (?:on|in|at) /.exec(fact)[1], fact]] : []))));

  p.part(`Toma is at ${state.here}.`, () => (PLACES[state.here] ?? PLACES.Desk)(p));
  // What stands further back first.
  const order = Object.keys(spots).sort((a, b) => spots[a][1] - spots[b][1]);
  for (const name of order) p.part(lying.get(name), () => drawThing(p, state, name, ...spots[name], beat));
  const him = lying.get('Gotchii');
  if (him) {
    const band = (what) => bandOf(value(state, 'Gotchii', what) ?? 0);
    const how = {
      hunger: band('Hunger'), dirt: band('Dirt'), tangle: band('Tangle'), fatigue: band('Fatigue'),
      isBall: is(state, 'Gotchii is Inside Out'), isAsleep: is(state, 'Gotchii is Asleep'), isTucked: is(state, 'Gotchii is Tucked In'), isBald: is(state, 'Gotchii is Bald'),
      wet: value(state, 'Gotchii', 'Wetness') ?? 0,
    };
    p.part(him, () => drawGotchii(p, ...HIM, how, { beat, ...moment.pose }));
  }
  for (const hand of ['left', 'right']) {
    const thing = state.hands[hand];
    if (!thing) continue;
    const at = deed?.hand === hand && moment.hand ? moment.hand.map(Math.round) : HANDS[hand];
    p.part(`${hand === 'left' ? 'Left' : 'Right'} Hand holds ${thing}.`, () => drawHeld(p, state, thing, ...at, beat, { flip: hand === 'left' }));
  }
  if (moment.over) drawHand(p, ...moment.over.map(Math.round), { flip: deed.hand === 'left' });
  if (moment.pointing) drawHand(p, ...moment.pointing.map(Math.round), { pointing: true, flip: deed.hand === 'left' });
  moment.extra?.(p);

  // What the dial is on: an arrow over it, its name under the picture.
  const held = Object.entries(state.hands).find(([, thing]) => thing === target)?.[0];
  const point = held ? [HANDS[held][0], HANDS[held][1] + pictureOf(state, target).length + 2] : target === 'Gotchii' && him ? [hx, 8] : spots[target] ? [spots[target][0] + (target === 'Radio' ? -3 : 0), spots[target][1] - pictureOf(state, target).length - 2] : null;
  if (point && !deed) p.rows(held ? [...ARROW].reverse() : ARROW, point[0] - 2, Math.max(0, point[1] - 2 + beat), { halo: 1 });
  for (let y = TEXT_Y - 1; y < TEXT_Y + LINE; y++) for (let x = 0; x < WIDE; x++) p.set(x, y, 0);
  // Under a hand on the slider, where it would go.
  const name = write(nameOf(state, heading ?? target));
  const long = name[0].length;
  if (long <= WIDE - 4) p.rows(name, Math.floor((WIDE - long) / 2), TEXT_Y);
  else p.rows(name.map((row) => `${row}............${row}`), 2 - (scroll % (long + 12)), TEXT_Y);
  return p;
}
/** From one place to another: the one picture pushes the other out, to the side on which its notch lies further down, and the name of the new one stands under it. */
function drawGoing({ from, to, t, beat }) {
  const p = createPainter();
  const way = ORDER.indexOf(to.here) > ORDER.indexOf(from.here) ? 1 : -1;
  const eased = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
  const far = Math.round(eased * (WIDE + 4));
  const [out, into] = [from, to].map((state) => drawScene({ state, target: state.here, beat }));
  for (let y = 0; y < TEXT_Y - 1; y++) {
    for (let x = 0; x < WIDE; x++) if (out.get(x + way * far, y) || into.get(x + way * (far - WIDE - 4), y)) p.set(x, y);
  }
  for (let y = TEXT_Y - 1; y < TEXT_Y + LINE; y++) for (let x = 0; x < WIDE; x++) if (into.get(x, y)) p.set(x, y);
  return p;
}
export const isLong = (state, target) => write(nameOf(state, target))[0].length > WIDE - 4;
