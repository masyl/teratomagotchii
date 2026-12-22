import { STEEPLE, mirrorHand } from './shapes.js';

/** The fingertips meet over the meeting point. */
const MEET = 0.5;
/** The fingertips part (extended at the knuckles) for a tap. */
const PART = { index_mcp: [0, -3, 0], middle_mcp: [0, -1, 0], ring_mcp: [0, 1, 0], pinky_mcp: [0, 4, 0], index_pip: [0, 0, 0], middle_pip: [0, 0, 0], ring_pip: [0, 0, 0], pinky_pip: [0, 0, 0] };
/** Steepled, palms toward each other and a little to the viewer, fingers leaning in. */
const ROOT = [0, 124, 20];

const right = {
  anchor: 'palm_center',
  keys: [
    { t: 0.32, ease: 'cubicOut', shape: STEEPLE, root: [0, 128, 8], at: [56, -8, 0] },
    // Slowly, deliberately, the fingertips come together.
    { t: MEET, ease: 'sine', root: ROOT, at: [37, -2, 0] },
    // Tap, tap, tap, tap: the fingertips part and meet again.
    { t: 0.64, ease: 'sine', joints: PART },
    { t: 0.76, ease: 'quadIn', shape: STEEPLE },
    { t: 0.88, ease: 'sine', joints: PART },
    { t: 1.0, ease: 'quadIn', shape: STEEPLE },
    { t: 1.12, ease: 'sine', joints: PART },
    { t: 1.24, ease: 'quadIn', shape: STEEPLE },
    // Excellent… (a beat on it, rising a touch).
    { t: 1.56, ease: 'sine', at: [37, 2, 0] },
  ],
};

/**
 * Executive triangle — the scheming steeple: the hands come up with fingertips together, palms
 * apart, tap their fingertips together a few times, hold a beat, and part.
 */
export default {
  id: 'executive-triangle',
  label: 'Executive triangle',
  glyph: '🔺',
  tags: ['mocking', 'playful', 'calm'],
  description: 'Fingertips steepled, palms apart, tapping together: the scheming executive’s “excellent”.',
  duration: 2.0,
  poster: 0.7,
  reduced: { hold: 1.3 },
  right,
  left: mirrorHand(right),
  events: [
    { t: MEET, type: 'contact' },
    { t: 0.76, type: 'tap' },
    { t: 1.0, type: 'tap' },
    { t: 1.24, type: 'tap' },
  ],
  // A gleam at the apex: excellent.
  overlays: [{ type: 'ticks', t: 1.3, at: [0, 92, 40], count: 4, fan: [0, 360], r0: 5, len: 7, grow: 3, life: 0.34, hold: 0.12, still: false }],
};
