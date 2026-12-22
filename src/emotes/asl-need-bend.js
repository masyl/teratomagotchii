/** The two bends (the hand at its lowest, palm down). */
const BENDS = [0.3, 0.64];

/**
 * ASL NEED, its movement — hidden (`listed: false`, no key), played by the Need pose's `motion`.
 * The X hand bends down from the wrist twice (palm out toward palm down; Lifeprint: the double
 * movement is NEED / SHOULD, a single strong one MUST). Sets the Need handshape and facing.
 */
export default {
  id: 'asl-need-bend',
  label: 'Need (ASL)',
  glyph: '',
  listed: false,
  description: 'ASL NEED: the hooked index bends down at the wrist, twice.',
  duration: 1.1,
  poster: BENDS[0],
  reduced: { hold: 0.8 },
  hotspot: 'float',
  set: { pose: 'asl-need', facing: [20, -160, -25] },
  keys: [
    { t: 0.1, ease: 'cubicOut', set: 1 },
    // Wrist flex + bends the hand toward the palm: the hook dips toward the viewer and down.
    { t: BENDS[0], ease: 'cubicIn', wrist: [60, 0, 0], offset: [0, -5, 0] },
    { t: 0.48, ease: 'sine', wrist: [4, 0, 0], offset: [0, 0, 0] },
    { t: BENDS[1], ease: 'cubicIn', wrist: [60, 0, 0], offset: [0, -5, 0] },
    { t: 0.86, ease: 'sine', wrist: [0, 0, 0], offset: [0, 0, 0] },
    { t: 0.94, ease: 'linear', set: 1 },
  ],
  out: 'cubicInOut',
  events: BENDS.map((t) => ({ t, type: 'beat' })),
};
