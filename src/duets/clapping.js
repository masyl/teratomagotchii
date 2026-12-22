import { clapHands, clapTicks } from './claps.js';

/** Six even claps, about 2.8 a second. */
const BEATS = [0.5, 0.86, 1.22, 1.58, 1.94, 2.3];
const POSTER = BEATS[2];

/**
 * Clapping — applause: both hands clap together at an even pace, the palms meeting flat with a
 * little tick of ink at each clap, then go back to what they were doing.
 */
export default {
  id: 'clapping',
  label: 'Clapping',
  glyph: '👏',
  tags: ['approval', 'celebration', 'friendly'],
  description: 'Hands clapping at an even pace, a little ink tick on every clap: applause.',
  duration: 2.95,
  poster: POSTER,
  reduced: { hold: 1.2 },
  ...clapHands({ beats: BEATS, face: 30, open: 16, hinge: 16 }),
  events: BEATS.map((t) => ({ t, type: 'contact' })),
  overlays: clapTicks(BEATS, { poster: POSTER }),
};
