import { FLAT, OPEN, SPLAY, mirrorHand } from './shapes.js';

/** The slap: palms meet at the meeting point. */
const SLAP = 0.46;

const right = {
  anchor: 'palm_center',
  keys: [
    // Wind up: out, down and back, the palm turning to face the other hand, fingers leaning out.
    { t: 0.32, ease: 'cubicOut', shape: FLAT, root: [-8, 128, -30], at: [56, -10, 0] },
    // The swing in and up, accelerating: palms meet, fingers in a V, bent back by the impact.
    { t: SLAP, ease: 'quadIn', root: [0, 114, -10], at: [10, 8, 0], joints: { index_mcp: [-14, -8, 0], middle_mcp: [-14, -2, 0], ring_mcp: [-14, 5, 0], pinky_mcp: [-14, 12, 0] } },
    { t: 0.52, ease: 'linear', hold: 0.02 },
    // Recoil: apart and up, fingers flung open.
    { t: 0.7, ease: 'cubicOut', shape: SPLAY, root: [0, 124, -24], at: [40, 16, 0] },
    // Settle, relaxed, before going home.
    { t: 0.94, ease: 'sine', shape: OPEN, root: [0, 128, -14], at: [42, 6, 0] },
  ],
};

/**
 * High five — our hand and the helping hand wind up, swing in and slap palms at the meeting point
 * (fingers bent back by the impact, a burst of ink over it), spring apart with their fingers flung
 * open, and go back to what they were doing.
 */
export default {
  id: 'high-five',
  label: 'High five',
  glyph: '🙏',
  tags: ['celebration', 'greeting', 'playful'],
  description: 'Both hands wind up and slap palms with a burst of ink, then spring apart.',
  duration: 1.38,
  poster: SLAP + 0.04,
  reduced: { hold: 1.1 },
  right,
  left: mirrorHand(right),
  events: [{ t: SLAP, type: 'contact' }],
  overlays: [
    { type: 'ticks', t: SLAP, at: [0, 58, 40], count: 5, fan: [30, 150], r0: 16, len: 12, grow: 8, life: 0.26, hold: 0.07 },
    { type: 'lines', t: 0.37, at: [76, 34, 40], dir: 180, count: 3, gap: 10, len: 20, life: 0.18, still: false },
    { type: 'lines', t: 0.37, at: [-76, 34, 40], dir: 0, count: 3, gap: 10, len: 20, life: 0.18, still: false },
  ],
};
