/** What the dial and the buttons stand for in a state: pure, the same for a press, for what is shown and for a plan. */
import { actionsOn, can, is, plain, thingsAt, value } from '../../game/read.js';
import { STATIONS } from '../../sound/radio/stations.js';

export const TOMA = 'Toma';
/** The notches of the slider, from the top down: the keys 1 to 5. */
export const PLACES = ['Desk', 'Bed', 'Window', 'Mirror', 'Floor'];

/** What the dial goes through: Toma, Gotchii, then what is at the place and in the hands, by name: a thing that is taken keeps its turn. */
export function targetsOf(state) {
  const held = Object.values(state.hands).filter(Boolean);
  const things = [...new Set([...thingsAt(state, state.here), ...held])].sort();
  return [TOMA, ...things.filter((name) => name === 'Gotchii'), ...things.filter((name) => name !== 'Gotchii')];
}

const verbOf = (sentence) => /^Toma (\w+)/.exec(sentence)?.[1] ?? '';
/** What comes first when a thing is turned to: what the hands are ready for, then what is gentle, what it is, and last what undoes. */
const RANK = { looks: 90, puts: 70, gives: 75, flips: 60, waits: 30, takes: 20, strokes: 25, dips: 15, ends: 1, stays: 2, goes: 35, turns: 95 };
/** The world lets him take what he holds already, which does nothing: the very last. */
const isHeld = (state, { name, object }) => name === 'Taking' && Object.values(state.hands).includes(object);
const rankOf = (state, action) => (state.asked && action.name === `Going To The ${state.asked}` ? 3 : action.name === 'Looking Around' ? 5 : isHeld(state, action) ? 99 : action.name === 'Picking Him Up' ? 65 : (RANK[verbOf(action.sentence)] ?? (action.with ? 10 : 40)));
const ranked = (state, actions) => actions.map((action, i) => ({ action, i })).sort((a, b) => rankOf(state, a.action) - rankOf(state, b.action) || a.i - b.i).map(({ action }) => action);

/** What Select goes through on a target. On Toma: whatever belongs to nothing that the dial can be on, so that all of it can be reached. */
export function deedsOf(state, target) {
  if (target !== TOMA) return ranked(state, actionsOn(state, target));
  const others = new Set(targetsOf(state).filter((name) => name !== TOMA).flatMap((name) => actionsOn(state, name)));
  return ranked(state, state.actions.filter((action) => !others.has(action)));
}

/** The deed that Do does: the one chosen while it is there, else the first. */
export const deedOf = (state, { target, chosen }) => {
  const deeds = deedsOf(state, target);
  return deeds.find(({ sentence }) => sentence === chosen) ?? deeds[0] ?? null;
};

/** Whether something is open that Back closes before it puts anything down. */
export const isOpen = ({ chosen, line, page }) => chosen !== null || Boolean(line) || Boolean(page);

/** Looking at what the dial is on. */
export const lookAt = (target) => (target === TOMA ? 'Toma looks around.' : `Toma looks at the ${target}.`);
/** Putting a thing down where Toma is, as the world says it when it can be done. */
export const putDown = (state, thing) => {
  const said = `Toma puts the ${thing} on the ${state.here}.`;
  return (can(state, `Toma stows ${thing}.`) ?? can(state, said))?.sentence ?? said;
};

/**
 * What the shell's own controls ask for, the dial being on `target`: { sentence, hand }, or { why } when the device itself says why not (a key of strings.js).
 * A grip takes with its hand, and puts down what that hand holds. The world would let a hand take what the other one holds, and nothing would happen: the grip says so.
 */
export function gripOf(state, hand, target) {
  const held = state.hands[hand];
  if (held) return { sentence: putDown(state, held), hand };
  if (target === TOMA) return { why: 'bare' };
  if (Object.values(state.hands).includes(target)) return { why: 'other' };
  const said = `Toma takes the ${target}.`;
  return { sentence: can(state, said)?.sentence ?? said, hand };
}
const asked = (state, said) => ({ sentence: can(state, said)?.sentence ?? said });
/** The lamp that the switch is wired to: the one within reach of the bed, else that of the desk. */
export const lampAt = (state) => (state.here === 'Bed' ? 'Nightstand Lamp' : 'Lamp');
export const isLampOn = (state) => is(state, `${lampAt(state)} is On`);
export const lampOf = (state) => asked(state, `Toma pokes the ${lampAt(state)}.`);
export const placeOf = (state, place) => asked(state, `Toma goes to the ${place}.`);
export const radioOf = (state) => asked(state, 'Toma pokes the Radio.');
export const stationOf = (state) => value(state, 'Radio', 'Station') ?? STATIONS[0];
/** So many stations on, or back: one on is the next, whichever that is; farther, straight to that one. */
export const stationFrom = (state, steps) => STATIONS[(((STATIONS.indexOf(stationOf(state)) + steps) % STATIONS.length) + STATIONS.length) % STATIONS.length];
export const tuneOf = (state, steps = 1) => asked(state, steps === 1 ? 'Toma tunes the Radio.' : `Toma tunes the Radio "${stationFrom(state, steps)}".`);
export const latchOf = (state) => asked(state, 'Toma flips Gotchii.');
/** A turn of the crank: the act that can end does, else time goes by. */
export const crankOf = (state) => asked(state, can(state, 'Toma ends the Act.') ? 'Toma ends the Act.' : 'Toma waits.');
/** The line that Talk goes on to from the one that is shown (its name, or null). */
export const nextLine = (state, line) => state.lines[(state.lines.findIndex(({ name }) => name === line) + 1) % state.lines.length]?.name ?? null;

/** The shortest way round from one place on a ring to another: so many steps on, or back when it is negative. */
export function turns(from, to, count) {
  const on = (to - from + count) % count;
  return on <= count / 2 ? on : on - count;
}

/**
 * The presses that make the device say a sentence from where it stands (docs/VIEWS.md part 13.2), the fewest: names of what is pressed, `next`, `previous`, `look`,
 * `select`, `do`, `back`, `talk`, `left`, `right` (the grips), `lamp`, `latch`, `crank`, `radio`, `place <Place>` (the slider there), `tune <n>` (the wheel of the
 * radio so many notches on, or back); null when it has no way.
 * ui: { target, chosen, line, page, held }: what Select chose, the line that Talk shows, the page over the picture, what was taken, the last one last.
 */
export function planOf(state, ui, sentence) {
  const line = state.lines.findIndex(({ name }) => plain(`Toma says ${name}.`) === plain(sentence));
  if (line >= 0) {
    const from = state.lines.findIndex(({ name }) => name === ui.line);
    return [...Array(from < 0 ? line + 1 : (line - from + state.lines.length) % state.lines.length).fill('talk'), 'do'];
  }
  const wanted = can(state, sentence)?.sentence;
  if (!wanted) return null;
  const targets = targetsOf(state);
  const to = (target) => {
    const steps = turns(targets.indexOf(ui.target), targets.indexOf(target), targets.length);
    return Array(Math.abs(steps)).fill(steps < 0 ? 'previous' : 'next');
  };
  const last = ui.held.at(-1);
  if (last && plain(putDown(state, last)) === plain(wanted) && !isOpen(ui)) return ['back'];
  const own = { lamp: lampOf(state), latch: latchOf(state), crank: crankOf(state), radio: radioOf(state), 'tune 1': tuneOf(state), left: state.hands.left ? gripOf(state, 'left') : {}, right: state.hands.right ? gripOf(state, 'right') : {} };
  const control = Object.keys(own).find((name) => own[name].sentence === wanted);
  if (control) return [control];
  const place = PLACES.find((one) => placeOf(state, one).sentence === wanted);
  if (place) return [`place ${place}`];
  // Straight to a station by its name: the wheel goes there in one turn.
  const station = [1, 2, -2, -1, STATIONS.length].find((steps) => plain(`Toma tunes the Radio "${stationFrom(state, steps)}".`) === plain(wanted));
  if (station !== undefined) return [`tune ${station}`];
  const looked = targets.find((target) => plain(lookAt(target)) === plain(wanted));
  if (looked) return [...to(looked), 'look'];
  const ways = targets.flatMap((target) => {
    const deeds = deedsOf(state, target);
    const at = deeds.findIndex(({ sentence: one }) => one === wanted);
    if (at < 0) return [];
    const from = target === ui.target ? deeds.indexOf(deedOf(state, ui)) : 0;
    const selects = Array((at - from + deeds.length) % deeds.length).fill('select');
    // While Talk shows a line, Do says it: that is closed first, unless the dial or Select does.
    return [[...(ui.line && target === ui.target && !selects.length ? ['back'] : []), ...to(target), ...selects, 'do']];
  });
  // The hand that takes when nobody names one: the right, or the left when it is full.
  const hand = state.hands.right ? 'left' : 'right';
  const thing = targets.find((target) => gripOf(state, hand, target).sentence === wanted);
  if (thing && !state.hands[hand]) ways.push([...to(thing), hand]);
  return ways.sort((a, b) => a.length - b.length)[0] ?? null;
}

/** The icon of the row over the dots that a deed belongs to, or null. */
const ICON = { Feeding: 'feed', 'Giving A Candy': 'feed', Loading: 'feed', Washing: 'wash', Soaking: 'wash', Drying: 'dry', Brushing: 'brush', 'Turning In': 'turn', 'Turning Back': 'turn', 'Putting The Lamp Out': 'light', 'Putting The Lamp On': 'light', 'Turning The Radio Off': 'radio', 'Turning The Radio On': 'radio', Tuning: 'radio', 'Putting The Nightlight Out': 'light', 'Putting The Nightlight On': 'light' };
export const iconOf = (deed) => ICON[deed?.name] ?? null;
