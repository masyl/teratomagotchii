import { POKE, RING } from './shapes.js';

/** Each time the index is in the ring (a contact): slow, then faster and faster. */
const IN = [0.62, 0.92, 1.14, 1.32, 1.48];

/** The poking hand: index to screen-left, palm down, thumb toward the viewer. */
const POKE_ROOT = [-70, 100, 0];
/** The ring hand (👌) turned to its thumb side, the ring open toward the poking finger. */
const RING_ROOT = [0, 60, -10];
/**
 * The ring hand's anchor (`pinch`, where thumb and index meet) and the hole, measured on the rig:
 * the hole's centre is 8 u left of the pinch, 6 u up, 8 u toward the viewer, between the index's
 * middle knuckle and the thumb's (in front) and their tips (behind), so a fingertip there has
 * passed over the tips and under the knuckles: through the ring.
 */
const PINCH = [-10, 2, 0];
const HOLE = [PINCH[0] - 8, PINCH[1] + 6, 8];
const OUT = [HOLE[0] + 38, HOLE[1] - 2, 8];

const pokes = IN.flatMap((t, i) => {
  const gap = i === 0 ? 0.3 : IN[i] - IN[i - 1];
  return [
    // Pull out (a little less each time, as it speeds up)…
    { t: t - gap * 0.55, ease: 'sine', at: [OUT[0] - i * 4, OUT[1], OUT[2]] },
    // …and in.
    { t, ease: 'quadIn', at: HOLE },
  ];
});

/**
 * Finger in the hole (rude) — the helping hand makes the ring of 👌 and our hand's index slides
 * in and out of it, faster each time, the ring giving a little at each push: the crude sexual mime.
 */
export default {
  id: 'finger-in-the-hole',
  label: 'Finger in the hole',
  glyph: '👌',
  tags: ['insult', 'mocking', 'rude'],
  description: 'An index slid in and out of the ring of an OK hand, faster and faster: a crude sexual mime.',
  duration: 2.0,
  poster: IN[1],
  reduced: { hold: 1.1 },
  right: {
    anchor: 'index_tip',
    keys: [
      { t: 0.3, ease: 'cubicOut', shape: POKE, root: POKE_ROOT, at: [OUT[0] + 6, OUT[1], OUT[2]] },
      ...pokes,
      // Out, and a beat before going home.
      { t: 1.66, ease: 'cubicOut', at: [OUT[0] + 4, OUT[1] + 2, OUT[2]] },
    ],
  },
  left: {
    anchor: 'pinch',
    keys: [
      { t: 0.3, ease: 'cubicOut', shape: RING, root: RING_ROOT, at: PINCH },
      // Each push nudges the ring a little.
      ...IN.flatMap((t) => [
        { t, ease: 'quadIn', root: [0, 60, -14], at: [PINCH[0] - 2, PINCH[1], 0] },
        { t: t + 0.09, ease: 'sine', root: RING_ROOT, at: PINCH },
      ]),
    ],
  },
  events: IN.map((t) => ({ t, type: 'contact' })),
};
