/** Pure helpers over a State (docs/VIEWS.md part 4.3): what a view asks of it. The same in a page, in a pane and against a terminal. */
import { isDay } from '../core/month.js';
import { CARE } from '../gotchii/careConfig.js';
import { parse, remember, sentence, thingId, verbId } from '../story/lang.js';
import { dayIn } from '../story/today.js';

/** Other names of the language itself: a light that is lit is on. */
const SAME = { lit: 'on', you: 'toma' };
const idOf = (thing) => ((id) => SAME[id] ?? id)(thingId(thing));
/** The one plain sentence of a text, taken apart; null when it is none. */
const factOf = remember((text) => {
  const { statements, errors } = parse(text);
  if (errors.length || statements.length !== 1 || statements[0].kind !== 'fact') return null;
  const fact = statements[0];
  return { ...fact, s: idOf(fact.subject), v: verbId(fact.verb), o: fact.object ? idOf(fact.object) : '', w: fact.where ? idOf(fact.where) : null };
});
const keyOf = ({ s, v, o }) => `${s}|${v}|${o}`;

const indexes = new WeakMap();
/** The facts of a state, by thing, verb and thing. */
function indexOf(state) {
  if (!indexes.has(state)) indexes.set(state, new Map(state.facts.map(factOf).map((fact) => [keyOf(fact), fact])));
  return indexes.get(state);
}

const COMPARE = { 'more than': (a, b) => a > b, 'less than': (a, b) => a < b, 'at least': (a, b) => a >= b, 'at most': (a, b) => a <= b };

/** Whether a sentence is so: `Sponge is Wet`, `Lamp is Off`, `Gotchii has Hunger at least 0.7`. */
export function is(state, text) {
  const asked = factOf(text);
  if (!asked) return false;
  const found = indexOf(state).get(keyOf(asked));
  const agrees = found && (asked.value === undefined || (asked.compare ? typeof found.value === 'number' && COMPARE[asked.compare](found.value, asked.value) : found.value === asked.value));
  return Boolean(agrees) !== asked.not;
}

/** The value of `<thing> has <what>`: a number or a text, or undefined. */
export const value = (state, thing, what) => indexOf(state).get(`${idOf(thing)}|have|${idOf(what)}`)?.value;

const facts = (state, test) => [...indexOf(state).values()].filter(test);
const isPlace = (state, id) => indexOf(state).has(`${id}|is|place`);

/** Where a thing is: { spot: 'Desk' }, { hand: 'left' }, or null when it is at no place. */
export function where(state, thing) {
  const id = idOf(thing);
  for (const hand of ['left', 'right']) if (state.hands[hand] && idOf(state.hands[hand]) === id) return { hand };
  const at = facts(state, ({ s, v, o }) => s === id && ['is on', 'is in', 'is at'].includes(v) && isPlace(state, o))[0];
  return at ? { spot: at.object } : null;
}

/** What lies at a place, by name; what a hand holds is not there, nor is Toma. */
export const thingsAt = (state, place) =>
  facts(state, ({ s, v, o }) => o === idOf(place) && ['is on', 'is in', 'is at'].includes(v) && s !== 'toma').map(({ subject }) => subject).filter((name) => !where(state, name)?.hand).sort();

/** The marks of a place, by name. */
export const marksOf = (state, place) => facts(state, ({ v, o }) => v === 'is mark of' && o === idOf(place)).map(({ subject }) => subject).sort();

/**
 * The mark a thing lies on. At home, or in a hand: the one it belongs at. Brought to another place: one of the spare marks there, given out by name.
 * Gotchii sits on the middle of whatever place he is at. Null when it has none, or when the spare ones are all taken.
 */
export function markOf(state, thing) {
  const home = facts(state, ({ s, v }) => s === idOf(thing) && v === 'belong at')[0]?.object ?? null;
  const spot = where(state, thing)?.spot;
  if (!spot) return home;
  const marks = marksOf(state, spot);
  const isHere = (mark) => mark !== null && marks.some((one) => idOf(one) === idOf(mark));
  if (isHere(home)) return home;
  if (idOf(thing) === 'gotchii') return marks.find((mark) => idOf(mark) === `${idOf(spot)} middle`) ?? null;
  const brought = thingsAt(state, spot).filter((name) => idOf(name) !== 'gotchii' && !isHere(facts(state, ({ s, v }) => s === idOf(name) && v === 'belong at')[0]?.object ?? null));
  const spare = ['one', 'two', 'three'].map((word) => marks.find((mark) => idOf(mark) === `${idOf(spot)} spare ${word}`)).filter(Boolean);
  return spare[brought.findIndex((name) => idOf(name) === idOf(thing))] ?? null;
}

/** A sentence as the state writes it: `Toma takes the Sponge.` → `Toma takes Sponge.` */
export const plain = (text) => {
  const fact = factOf(text);
  return fact ? sentence(fact) : String(text).trim();
};
const sameDeed = (a, b) => a && b && keyOf(a) === keyOf(b) && a.w === b.w && a.prep === b.prep;

/**
 * The entry of `state.actions` that does this sentence, or null. One that is there for every day (it has `day`) comes back as that of the day that was asked for.
 */
export function can(state, text) {
  const asked = factOf(text);
  const found = state.actions.find((each) => sameDeed(factOf(each.sentence), asked)) ?? null;
  // Said with a word of its own (`Toma tunes Radio "funk".`), it is done with that word.
  if (!found?.day) return found && asked.value !== undefined ? { ...found, sentence: plain(text) } : found;
  return isDay(asked.value) ? { ...found, sentence: plain(text), text: found.day.replace('…', () => dayIn(state.lang, asked.value)) } : null;
}

/** The entries of `state.actions` that are done to a thing, or into it, or with it while a hand holds it. */
export function actionsOn(state, thing) {
  const id = idOf(thing);
  return state.actions.filter((each) => {
    const { o, w } = factOf(each.sentence);
    return o === id || w === id || (each.with !== null && idOf(each.with) === id);
  });
}

/** The name of a thing in the player's language, as in the middle of a sentence. */
export const nameOf = (state, thing) => state.texts[thing]?.text ?? thing;
/** What things lie on at a place, in words: the windowsill of the window. */
export const surfaceOf = (state, place) => state.texts[`${place} Middle`]?.text ?? nameOf(state, place);

const two = (number) => String(number).padStart(2, '0');
/** A Date, local, as the clock says it: `Clock has Date "2026-12-24". Clock has Hour 20. Clock has Minute 30.` */
export const timeSaid = (date) => `Clock has Date "${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}". Clock has Hour ${date.getHours()}. Clock has Minute ${date.getMinutes()}.`;

/** How gross he is, 0..1, from his four numbers. */
export const grossness = (state) => Object.entries(CARE.grossness.weights).reduce((sum, [what, share]) => sum + share * (value(state, 'Gotchii', what) ?? 0), 0);

const NUMBERS = ['Hunger', 'Dirt', 'Tangle', 'Fatigue'];
/** A number of his as a view shows it: 'low' under 0.3, 'high' from 0.7, else 'middle'. */
export const bandOf = (number) => (number < 0.3 ? 'low' : number >= 0.7 ? 'high' : 'middle');

/**
 * The least that a view shows of a state, in the form of its `shown()` (part 13.3), sorted: where Toma is, what each hand holds, what lies at the place,
 * the lamp, the radio, how Gotchii is, his numbers as bands (`Gotchii has Hunger "high".`), the act (`Act has Phase "stage".`) and its beats that are done.
 */
export function visible(state) {
  const held = Object.entries(state.hands).filter(([, thing]) => thing).map(([hand, thing]) => `${hand === 'left' ? 'Left' : 'Right'} Hand holds ${thing}.`);
  const lying = facts(state, ({ s, v, o }) => o === idOf(state.here) && ['is on', 'is in', 'is at'].includes(v) && s !== 'toma').map(sentence);
  const so = ['Lamp is On.', 'Radio is On.', 'Gotchii is Inside Out.', 'Gotchii is Tucked In.'].filter((each) => is(state, each));
  const bands = NUMBERS.map((what) => `Gotchii has ${what} "${bandOf(value(state, 'Gotchii', what) ?? 0)}".`);
  const act = [`Act has Phase "${state.act.phase}".`, ...state.act.beats.filter(({ done }) => done).map(({ name }) => `${name} is Done.`)];
  return [`Toma is at ${state.here}.`, ...held, ...lying, ...so, ...bands, ...act].sort();
}
