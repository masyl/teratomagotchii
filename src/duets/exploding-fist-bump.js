import { BUMP, right as bump } from './fist-bump.js';
import { OPEN, SPLAY, mirrorHand } from './shapes.js';

/** The fists spring open: the explosion. */
const BOOM = BUMP + 0.08;

const right = {
  anchor: bump.anchor,
  keys: [
    // The fist bump's way in: fist, pull back, bump.
    ...bump.keys.filter((key) => key.t <= BUMP),
    // A beat pressed together, squeezing…
    { t: BOOM, ease: 'sine', root: [-30, 182, 84], at: [19, -1, 0] },
    // …then both hands burst open and fly apart and up, palms out, fingers flung wide.
    { t: BOOM + 0.16, ease: 'expoOut', shape: SPLAY, root: [-6, 186, -38], at: [86, 30, 0] },
    // Floating down, fingers fluttering (twinkling sparks).
    { t: BOOM + 0.42, ease: 'sine', root: [-4, 184, -30], at: [92, 22, 0], joints: { index_mcp: [-2, 10, 0], middle_mcp: [-14, 6, 0], ring_mcp: [-2, -16, 0], pinky_mcp: [-14, -18, 0] } },
    { t: BOOM + 0.64, ease: 'sine', root: [-4, 182, -26], at: [94, 14, 0], joints: { index_mcp: [-14, 22, 0], middle_mcp: [-2, 2, 0], ring_mcp: [-14, -8, 0], pinky_mcp: [-2, -26, 0] } },
    { t: BOOM + 0.86, ease: 'sine', shape: OPEN, root: [0, 180, -18], at: [90, 6, 0] },
  ],
};

/**
 * Exploding fist bump — a fist bump, then both hands burst open and fly apart with a ring of ink
 * rays from where they met, float down with their fingers fluttering like sparks, and go home.
 */
export default {
  id: 'exploding-fist-bump',
  label: 'Exploding fist bump',
  glyph: '💥',
  tags: ['celebration', 'punch', 'playful'],
  description: 'A fist bump that blows up: both hands burst open and fly apart in a ring of ink rays.',
  duration: BOOM + 1.3,
  poster: BOOM + 0.12,
  reduced: { hold: 1.2 },
  right,
  left: mirrorHand(right),
  events: [
    { t: BUMP, type: 'contact' },
    { t: BOOM, type: 'burst' },
  ],
  overlays: [
    { type: 'ticks', t: BUMP, at: [0, 4, 40], count: 3, fan: [60, 120], r0: 22, len: 10, grow: 6, life: 0.16, hold: 0.04, still: false },
    // Rays up and down: the hands fly out sideways, the rays never cross them.
    { type: 'burst', t: BOOM, at: [0, 0, 40], count: 5, fan: [55, 125], r0: 16, reach: 54, len: 20, life: 0.42, stillAt: 0.3 },
    { type: 'burst', t: BOOM, at: [0, 0, 40], count: 5, fan: [235, 305], r0: 16, reach: 46, len: 18, life: 0.42, stillAt: 0.3, seed: 3 },
    { type: 'ring', t: BOOM, at: [0, 0, 40], r: [10, 34], life: 0.3, still: false },
  ],
};
