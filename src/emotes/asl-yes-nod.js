/** The two nods (the wrist at its lowest). */
const NODS = [0.3, 0.62];

/**
 * ASL YES, its movement — hidden (`listed: false`, no key), played by the Yes pose's `motion`.
 * The S hand bobs down twice at the wrist like a nodding head: a quick drop, a softer rise, then a
 * beat on the fist. Sets the Yes handshape and facing, so it reads over any base (its thumbnail).
 */
export default {
  id: 'asl-yes-nod',
  label: 'Yes (ASL)',
  glyph: '',
  listed: false,
  description: 'ASL YES: the S hand nods down twice at the wrist.',
  duration: 1.05,
  poster: NODS[0],
  reduced: { hold: 0.8 },
  hotspot: 'float',
  set: { pose: 'asl-yes', facing: [10, 175, -4] },
  keys: [
    { t: 0.1, ease: 'cubicOut', set: 1 },
    // Wrist flex + bends the fist toward the palm: down and toward the viewer.
    { t: NODS[0], ease: 'quadIn', wrist: [38, 0, 0], offset: [0, -3, 0] },
    { t: 0.46, ease: 'sine', wrist: [0, 0, 0], offset: [0, 0, 0] },
    { t: NODS[1], ease: 'quadIn', wrist: [38, 0, 0], offset: [0, -3, 0] },
    { t: 0.8, ease: 'sine', wrist: [0, 0, 0], offset: [0, 0, 0] },
    { t: 0.9, ease: 'linear', set: 1 },
  ],
  out: 'cubicInOut',
  events: NODS.map((t) => ({ t, type: 'beat' })),
};
