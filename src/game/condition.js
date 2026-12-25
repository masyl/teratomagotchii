/**
 * Gotchii's physical condition, as a menu shows and sets it (docs/VIEWS.md part 7.3): four steps for all of him, and each of his four numbers as none, some or a
 * lot. Time never changes them (docs/DESIGN.md part 81). No DOM: the same for every view, and for `condition=` in the address.
 */
import { bandOf, is, value } from './read.js';

export const STATES = ['hunger', 'dirt', 'tangle', 'fatigue'];
const NAMES = { hunger: 'Hunger', dirt: 'Dirt', tangle: 'Tangle', fatigue: 'Fatigue' };

/** Each step reads differently in the views that have words for a number and none for its size (`bandOf`). */
export const STEPS = {
  well: { hunger: 0, dirt: 0, tangle: 0, fatigue: 0 },
  little: { hunger: 0.35, dirt: 0.35, tangle: 0.35, fatigue: 0.35 },
  neglected: { hunger: 0.6, dirt: 0.75, tangle: 0.75, fatigue: 0.6 },
  bad: { hunger: 1, dirt: 1, tangle: 1, fatigue: 1 },
};
export const LEVELS = { none: 0, some: 0.5, lot: 1 };
const LEVEL_OF = { low: 'none', middle: 'some', high: 'lot' };

/** So near a step he is at it. */
const NEAR = 0.05;

/** What a menu shows → { step: a name of STEPS, or null between them; levels: { hunger: 'some', … }; isBald: nothing of him can tangle } */
export function conditionOf(state) {
  const isBald = is(state, 'Gotchii is Bald');
  const numbers = Object.fromEntries(STATES.map((what) => [what, value(state, 'Gotchii', NAMES[what]) ?? 0]));
  const counted = STATES.filter((what) => !(isBald && what === 'tangle'));
  const step = Object.keys(STEPS).find((id) => counted.every((what) => Math.abs(numbers[what] - STEPS[id][what]) <= NEAR)) ?? null;
  return { step, levels: Object.fromEntries(STATES.map((what) => [what, LEVEL_OF[bandOf(numbers[what])]])), isBald };
}

/** The numbers as the game is told them (`control('set', …)`): `Gotchii has Hunger 1, has Dirt 0.5.` */
export const conditionSaid = (numbers) => `Gotchii ${STATES.filter((what) => what in numbers).map((what) => `has ${NAMES[what]} ${numbers[what]}`).join(', ')}.`;

/** What the address asks for: ['bad'], ['hunger:lot', 'dirt:none'], or a step and then what differs → { numbers, unknown: the words that are none } */
export function conditionAsked(words) {
  const numbers = {};
  const unknown = [];
  for (const word of words) {
    const [what, level] = word.split(':');
    if (level === undefined && Object.hasOwn(STEPS, what)) Object.assign(numbers, STEPS[what]);
    else if (STATES.includes(what) && Object.hasOwn(LEVELS, level ?? '')) numbers[what] = LEVELS[level];
    else unknown.push(word);
  }
  return { numbers, unknown };
}

/** For the menus of a page. link: the game's → { now(), step(id), level(what, id) } */
export function createCondition(link) {
  const set = (numbers) => link.control('set', conditionSaid(numbers));
  return {
    now: () => (link.state ? conditionOf(link.state) : null),
    step: (id) => set(STEPS[id]),
    level: (what, id) => set({ [what]: LEVELS[id] }),
  };
}
