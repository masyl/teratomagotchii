/** From the Bye pose (fingers half folded) to open straight and to folded down. */
const OPEN = { 'fingers.mcp': [-55, 0, 0], 'fingers.pip': [-10, 0, 0] };
const FOLD = { 'fingers.mcp': [30, 0, 0], 'fingers.pip': [15, 0, 0] };
/** The folds (fingers down). */
const FOLDS = [0.36, 0.64, 0.92];

/**
 * ASL BYE, its movement — hidden (`listed: false`, no key), played by the Bye pose's `motion`.
 * The open B hand, palm out, opens straight, then folds its fingers down at the knuckles and back
 * three times, and settles half folded. Sets the Bye handshape and facing.
 */
export default {
  id: 'asl-bye-fold',
  label: 'Bye (ASL)',
  glyph: '',
  listed: false,
  description: 'ASL BYE: the open hand folds its fingers down at the knuckles and back, three times.',
  duration: 1.3,
  /** Reduced motion: the first fold, held. */
  poster: FOLDS[0],
  reduced: { hold: 0.8 },
  hotspot: 'float',
  set: { pose: 'asl-bye', facing: [10, 150, 0] },
  keys: [
    { t: 0.1, ease: 'cubicOut', set: 1 },
    { t: 0.22, ease: 'sine', joints: OPEN },
    { t: FOLDS[0], ease: 'sine', joints: FOLD },
    { t: 0.5, ease: 'sine', joints: OPEN },
    { t: FOLDS[1], ease: 'sine', joints: FOLD },
    { t: 0.78, ease: 'sine', joints: OPEN },
    { t: FOLDS[2], ease: 'sine', joints: FOLD },
    { t: 1.1, ease: 'sine', set: 1, joints: { 'fingers.mcp': [0, 0, 0], 'fingers.pip': [0, 0, 0] } },
  ],
  out: 'cubicInOut',
};
