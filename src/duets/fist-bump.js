import { FIST, mirrorHand } from './shapes.js';

/** The bump: the two fists' punching faces meet at the meeting point. */
export const BUMP = 0.5;
/** The Fist (✊) rolled a quarter turn: its knuckles at the other hand, the curled fingers to the viewer, the thumb on top (🤛). */
export const BUMP_ROOT = [-30, 182, 90];

export const right = {
  // The flat of the curled fingers (the middle finger's PIP knuckle is its centre).
  anchor: 'middle_pip_knuckle',
  keys: [
    { t: 0.3, ease: 'cubicOut', shape: FIST, root: BUMP_ROOT, at: [42, 0, 0] },
    // Pull back (anticipation)…
    { t: 0.41, ease: 'sine', root: [-30, 182, 100], at: [56, 3, 0] },
    // …and punch in, accelerating, onto the other fist.
    { t: BUMP, ease: 'quadIn', root: [-30, 182, 86], at: [21, 0, 0] },
    // Knocked back a little, then held a beat.
    { t: 0.6, ease: 'cubicOut', root: [-30, 182, 82], at: [31, 1, 0] },
    { t: 0.86, ease: 'sine', root: [-30, 182, 90], at: [27, 0, 0] },
  ],
};

/**
 * Fist bump — both hands make a fist, pull back and bump knuckles at the meeting point with an ink
 * pop, are knocked back a little, hold a beat, and go back to what they were doing.
 */
export default {
  id: 'fist-bump',
  label: 'Fist bump',
  glyph: '🤜',
  tags: ['greeting', 'punch', 'friendly'],
  description: 'Two fists pull back and bump knuckles with a little ink pop.',
  duration: 1.3,
  poster: BUMP + 0.03,
  reduced: { hold: 1.1 },
  right,
  left: mirrorHand(right),
  events: [{ t: BUMP, type: 'contact' }],
  overlays: [
    { type: 'ticks', t: BUMP, at: [0, 4, 40], count: 3, fan: [60, 120], r0: 22, len: 10, grow: 6, life: 0.22, hold: 0.06 },
    { type: 'ticks', t: BUMP, at: [0, -4, 40], count: 3, fan: [240, 300], r0: 22, len: 10, grow: 6, life: 0.22, hold: 0.06, still: false },
  ],
};
