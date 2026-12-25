/**
 * The picture on the dots, made anew from a state each time: the place, what lies there, Gotchii, Toma's own hands with what they hold, as he sees
 * them, and the name of what the dial is on. Where things lie: spots.js; the hands: hands.js; what a deed looks like: deeds.js.
 */
import { bandOf, is, nameOf, value, visible } from '../../game/read.js';
import { lasts, momentOf } from './deeds.js';
import { createPainter, WIDE } from './dots.js';
import { LINE, write } from './font.js';
import { drawGotchii } from './gotchii.js';
import { flatHair } from '../shared/hair.js';
import { drawHand, REST } from './hands.js';
import { PLACES as ORDER } from './model.js';
import { drawPlace } from './places.js';
import { HIM, hisSeat, isOnLedge, isSeated, layOut } from './spots.js';
import { drawHeld, drawThing, pictureOf } from './things.js';

export { lasts };

/** Where the name stands. */
const TEXT_Y = 55;
const ARROW = ['#####', '.###.', '..#..'];

/** What the facts say of him, for his picture. */
function lookOf(state) {
  const band = (what) => bandOf(value(state, 'Gotchii', what) ?? 0);
  return {
    hunger: band('Hunger'), dirt: band('Dirt'), tangle: band('Tangle'), fatigue: band('Fatigue'),
    isBall: is(state, 'Gotchii is Inside Out'), isAsleep: is(state, 'Gotchii is Asleep'), isTucked: is(state, 'Gotchii is Tucked In'), isBald: is(state, 'Gotchii is Bald'),
    isCovered: is(state, 'Blanket is on Gotchii'), left: is(state, 'Left End is Tucked'), right: is(state, 'Right End is Tucked'), isWarm: is(state, 'Gotchii is Warm'),
    wet: value(state, 'Gotchii', 'Wetness') ?? 0,
    tattoos: state.tattoos?.on, ink: state.ink, hair: flatHair(state.hair),
    hat: !is(state, 'Hat is on Gotchii') ? null : is(state, 'Hat is Pulled Down') ? (is(state, 'Hat is Cut') ? 'cut' : 'down') : 'on', isSocked: is(state, 'Sock is on Gotchii'),
  };
}

/**
 * state; target: what the dial is on; beat: 0 or 1; scroll: how far a name that is too long has gone, dots; heading: the place whose name stands there instead;
 * deed: { name, t, hand, before, thing } while one is shown, before being the state it started from. → the painter
 */
export function drawScene({ state: now, target, beat = 0, scroll = 0, deed = null, heading = null }) {
  if (deed?.before && deed.before.here !== now.here) return drawGoing({ from: deed.before, to: now, t: deed.t, beat });
  const p = createPainter();
  const moment = deed ? momentOf(deed, now) : {};
  const state = moment.before ? deed.before : now;
  const spots = layOut(state);
  const lying = new Map(visible(state).flatMap((fact) => (fact.startsWith('Toma is') ? [] : (/^(.+) is (?:on|in|at) /.exec(fact) ? [[/^(.+) is (?:on|in|at) /.exec(fact)[1], fact]] : []))));

  p.part(`Toma is at ${state.here}.`, () => drawPlace(p, state));
  // What stands further back first; what was laid against him lies before him.
  const isBefore = (name) => is(state, `${name} is at Gotchii`);
  const order = Object.keys(spots).sort((a, b) => spots[a][1] - spots[b][1]);
  const isOnPillow = isSeated(state);
  const put = (name) => p.part(lying.get(name), () => {
    if (name === 'Pillow' && isOnPillow) return drawSeat(p);
    if (isOnLedge(state, name, spots[name])) p.line(spots[name][0] - 9, spots[name][1] + 1, spots[name][0] + 9, spots[name][1] + 1);
    return drawThing(p, state, name, ...spots[name], beat);
  });
  order.filter((name) => !isBefore(name)).forEach(put);
  const [hx, seat] = hisSeat(state);
  const hy = seat - (moment.lift ?? 0);
  const him = lying.get('Gotchii');
  if (him) p.part(him, () => drawGotchii(p, hx, hy, { ...lookOf(state), blanket: lying.get('Blanket'), hatIs: lying.get('Hat'), sockIs: lying.get('Sock') }, { beat, ...moment.pose }));
  order.filter(isBefore).forEach(put);
  moment.extra?.(p);
  for (const hand of ['left', 'right']) {
    const thing = state.hands[hand];
    if (!thing) continue;
    // He is seen over his place, held up.
    if (thing === 'Gotchii') {
      p.part(`${hand === 'left' ? 'Left' : 'Right'} Hand holds Gotchii.`, () => drawHand(p, hx + (hand === 'left' ? -20 : 20), hy - 4, { left: hand === 'left', kind: 'open' }));
      continue;
    }
    const isMoving = deed?.hand === hand && moment.carry;
    const at = isMoving ? moment.carry.map(Math.round) : REST[hand];
    p.part(`${hand === 'left' ? 'Left' : 'Right'} Hand holds ${thing}.`, () => drawHeld(p, state, thing, ...at, beat, { left: hand === 'left' }));
  }
  if (moment.reach) drawHand(p, ...moment.reach.at, { left: moment.side < 0, kind: moment.reach.kind });

  // What the dial is on: an arrow over it, its name under the picture.
  const held = Object.entries(state.hands).find(([, thing]) => thing === target)?.[0];
  const over = (thing, isHeld) => pictureOf(state, thing, isHeld).length + 2;
  const point = held ? [REST[held][0], REST[held][1] - over(target, true)] : target === 'Gotchii' && him ? [hx, hy - 43] : target === 'Blanket' && !spots.Blanket && him ? [hx - 21, hy - 30] : target === 'Hat' && !spots.Hat && him ? [hx, hy - 47] : target === 'Sock' && !spots.Sock && him ? [hx + 21, hy - 26] : spots[target] ? [spots[target][0] + (target === 'Radio' ? -3 : 0), spots[target][1] - over(target)] : null;
  if (point && !deed) p.rows(ARROW, point[0] - 2, Math.max(0, point[1] - 2 + beat), { halo: 1 });
  for (let y = TEXT_Y - 1; y < TEXT_Y + LINE; y++) for (let x = 0; x < WIDE; x++) p.set(x, y, 0);
  // Under a hand on the slider, where it would go.
  const name = write(nameOf(state, heading ?? target));
  const long = name[0].length;
  if (long <= WIDE - 4) p.rows(name, Math.floor((WIDE - long) / 2), TEXT_Y);
  else p.rows(name.map((row) => `${row}............${row}`), 2 - (scroll % (long + 12)), TEXT_Y);
  return p;
}

/** The pillow under him, as wide as he is and more. */
function drawSeat(p) {
  const [x, y] = [HIM[0], HIM[1] + 2];
  for (let row = 0; row < 9; row++) {
    const half = [25, 27, 28, 28, 28, 28, 28, 27, 25][row];
    for (let cx = -half; cx <= half; cx++) p.set(x + cx, y - 8 + row, row === 0 || row === 8 || Math.abs(cx) >= half - (row === 1 || row === 7 ? 1 : 0) || cx % 5 === 0 ? 1 : 0);
  }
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
