/** What the dial and the buttons stand for in a state: pure, the same for a press, for what is shown and for a plan. */
import { actionsOn, can, plain, thingsAt } from '../../game/read.js';

export const TOMA = 'Toma';

/** What the dial goes through: Toma, Gotchii, then what is at the place and in the hands, by name: a thing that is taken keeps its turn. */
export function targetsOf(state) {
  const held = Object.values(state.hands).filter(Boolean);
  const things = [...new Set([...thingsAt(state, state.here), ...held])].sort();
  return [TOMA, ...things.filter((name) => name === 'Gotchii'), ...things.filter((name) => name !== 'Gotchii')];
}

const verbOf = (sentence) => /^Toma (\w+)/.exec(sentence)?.[1] ?? '';
/** What comes first when a thing is turned to: what the hands are ready for, then what is gentle, what it is, and last what undoes. */
const RANK = { looks: 90, puts: 70, gives: 75, flips: 60, waits: 30, takes: 20, strokes: 25, dips: 15, ends: 1, stays: 2, goes: 35 };
/** The world lets him take what he holds already, which does nothing: the very last. */
const isHeld = (state, { name, object }) => name === 'Taking' && Object.values(state.hands).includes(object);
const rankOf = (state, action) => (action.name === 'Looking Around' ? 5 : isHeld(state, action) ? 99 : (RANK[verbOf(action.sentence)] ?? (action.with ? 10 : 40)));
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

/** Looking at what the dial is on. */
export const lookAt = (target) => (target === TOMA ? 'Toma looks around.' : `Toma looks at the ${target}.`);
/** Putting a thing down where Toma is, as the world says it when it can be done. */
export const putDown = (state, thing) => {
  const said = `Toma puts the ${thing} on the ${state.here}.`;
  return can(state, said)?.sentence ?? said;
};

/** The shortest way round from one place on a ring to another: so many steps on, or back when it is negative. */
export function turns(from, to, count) {
  const on = (to - from + count) % count;
  return on <= count / 2 ? on : on - count;
}

/**
 * The presses that make the device say a sentence from where it stands (docs/VIEWS.md part 13.2): names of what is pressed, `next`, `previous`, `look`, `select`,
 * `do`, `back`, or `{ line }` for a bubble; null when it has no way. ui: { target, chosen, held }, held being what was taken, the last one last.
 */
export function planOf(state, ui, sentence) {
  const line = state.lines.find(({ name }) => plain(`Toma says ${name}.`) === plain(sentence));
  if (line) return [{ line: line.name }];
  const wanted = can(state, sentence)?.sentence;
  if (!wanted) return null;
  const targets = targetsOf(state);
  const to = (target) => {
    const steps = turns(targets.indexOf(ui.target), targets.indexOf(target), targets.length);
    return Array(Math.abs(steps)).fill(steps < 0 ? 'previous' : 'next');
  };
  const last = ui.held.at(-1);
  if (last && plain(putDown(state, last)) === plain(wanted)) return ui.chosen === null ? ['back'] : ['back', 'back'];
  const looked = targets.find((target) => plain(lookAt(target)) === plain(wanted));
  if (looked) return [...to(looked), 'look'];
  const ways = targets.flatMap((target) => {
    const deeds = deedsOf(state, target);
    const at = deeds.findIndex(({ sentence: one }) => one === wanted);
    if (at < 0) return [];
    const from = target === ui.target ? deeds.indexOf(deedOf(state, ui)) : 0;
    return [[...to(target), ...Array((at - from + deeds.length) % deeds.length).fill('select'), 'do']];
  });
  return ways.sort((a, b) => a.length - b.length)[0] ?? null;
}

/** The icon of the row over the dots that a deed belongs to, or null. */
const ICON = { Feeding: 'feed', Loading: 'feed', Washing: 'wash', Soaking: 'wash', Drying: 'dry', Brushing: 'brush', 'Turning In': 'turn', 'Turning Back': 'turn', 'Putting The Lamp Out': 'light', 'Putting The Lamp On': 'light', 'Turning The Radio Off': 'radio', 'Turning The Radio On': 'radio' };
export const iconOf = (deed) => ICON[deed?.name] ?? null;
