import x from '../poses/lsq-x.js';

/** The bottom of the curve (s): the hook is lowest and tightest. */
const LOW = 0.42;

/**
 * LSQ X, the hook down — the curved arrow down on the Institut Raymond-Dewar chart
 * (docs/research/collections/sign-language.md §3b): the X hand dips along a short curve, the index
 * hooking tighter at the bottom, then comes back. What the arrow means is still to be confirmed
 * with a Deaf LSQ consultant. Played after the LSQ X pose is selected (its `motion`); it sets that
 * handshape and facing, so it reads from any pose. Hidden from the Emotes panel (`listed: false`).
 */
export default {
  id: 'lsq-x',
  label: 'LSQ X',
  glyph: '',
  listed: false,
  description: 'The LSQ letter X: the hooked index dips along a short curve, hooking tighter, then comes back.',
  duration: 0.95,
  poster: LOW,
  thumb: LOW,
  reduced: { hold: 0.8 },
  hotspot: 'float',
  /** Plays in place, where the pose is drawn: a pose's own motion, not a gesture to frame. */
  fit: false,
  set: { pose: x.id, facing: x.root },
  pivot: 'palm',
  /** Framed like the pose at rest (t 0.08: set, not moved yet), so over its own pose it never slides. */
  recenter: { at: 0.08 },
  keys: [
    { t: 0.08, ease: 'quadOut', set: 1, offset: [0, 0, 0], rotate: [0, 0, 0] },
    // A lift and a lean out to start the curve.
    { t: 0.18, ease: 'quadOut', set: 1, offset: [2, 4, 0], rotate: [0, 0, -4] },
    // Down along the curve, the hook closing.
    { t: LOW, ease: 'cubicInOut', set: 1, offset: [-3, -12, 0], rotate: [0, 0, 6], joints: { index_mcp: [12, 0, 0], index_pip: [8, 0, 0] } },
    { t: 0.6, ease: 'sine', set: 1, offset: [-3, -11, 0], rotate: [0, 0, 5], joints: { index_mcp: [10, 0, 0], index_pip: [6, 0, 0] } },
  ],
  out: 'cubicInOut',
  events: [{ t: LOW, type: 'peak' }],
};
