/**
 * The stories played from their first line to `Toma ends the Act.`, as sentences (docs/VIEWS.md part 13.1): one list for every view, and what the game
 * says of it with nobody watching.
 */
import { createCore } from '../../src/game/core.js';
import { stories, world } from './texts.mjs';

/** The time that the harness gives the device (harness.mjs). */
export const TODAY = new Date('2026-12-23T22:30:00');

export const VISITOR = {
  story: 'visitor',
  steps: [
    'Toma says Steps On The Stairs.',
    'Toma takes the Sponge.',
    'Toma dips the Sponge in the Basin.',
    'Toma washes Gotchii.',
    'Toma washes Gotchii.',
    'Toma puts the Sponge on the Desk.',
    'Toma takes the Towel.',
    'Toma dries Gotchii.',
    'Toma dries Gotchii.',
    'Toma puts the Towel on the Desk.',
    'Toma says Hold Still.',
    'Toma takes the Spoon.',
    'Toma dips the Spoon in the Bowl.',
    'Toma feeds Gotchii.',
    'Toma dips the Spoon in the Bowl.',
    'Toma feeds Gotchii.',
    'Toma puts the Spoon on the Desk.',
    'Toma takes the Brush.',
    'Toma brushes Gotchii.',
    'Toma brushes Gotchii.',
    'Toma puts the Brush on the Desk.',
    'Toma ends the Act.',
  ],
};

export const BEDTIME = {
  story: 'bedtime',
  steps: [
    'Toma says Good Night.',
    'Toma pokes the Lamp.',
    'Toma goes to the Bed.',
    'Toma takes the Blanket.',
    'Toma puts the Blanket on Gotchii.',
    'Toma tucks the Blanket at the Left.',
    'Toma tucks the Blanket at the Right.',
    'Toma ends the Act.',
  ],
};

/** From place to place, with no story: round the room, then the brush carried to the bed, left there, and fetched back. The first `going` steps only go. */
export const PLACES = {
  story: null,
  going: 7,
  steps: [
    ...['Bed', 'Window', 'Mirror', 'Floor', 'Desk', 'Bed', 'Desk'].map((place) => `Toma goes to the ${place}.`),
    'Toma takes the Brush.',
    'Toma goes to the Bed.',
    'Toma puts the Brush on the Bed.',
    'Toma goes to the Window.',
    'Toma goes to the Bed.',
    'Toma takes the Brush.',
    'Toma brushes Gotchii.',
    'Toma goes to the Desk.',
    'Toma puts the Brush on the Desk.',
  ],
};

/** The game alone, a new one, with its story opened → its State before the first step, then after each. Throws when a step is refused. first: what is so before the story, as sentences. */
export function reference({ story, steps }, { lang = 'en', today = TODAY, first = '' } = {}) {
  const core = createCore({ world, stories, lang, today });
  if (first) core.control('set', first);
  if (story) core.control('open', story);
  return [core.state(), ...steps.map((step) => {
    const { ok, why, state } = core.do(step);
    if (!ok) throw new Error(`${step} ${why}`);
    return state;
  })];
}
