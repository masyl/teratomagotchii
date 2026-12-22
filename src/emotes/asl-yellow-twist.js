/**
 * ASL YELLOW, its movement — hidden (`listed: false`, no key), played by the Yellow pose's `motion`.
 * The Y hand twists at the wrist a couple of times (Lifeprint's variation with a small sideways
 * drift is left out: the clip must end where it began). Sets the Yellow handshape and facing.
 */
export default {
  id: 'asl-yellow-twist',
  label: 'Yellow (ASL)',
  glyph: '',
  listed: false,
  description: 'ASL YELLOW: the Y hand twists at the wrist, twice.',
  duration: 1.05,
  poster: 0.26,
  reduced: { hold: 0.8 },
  hotspot: 'float',
  set: { pose: 'asl-yellow', facing: [10, 170, 0] },
  pivot: 'palm',
  keys: [
    { t: 0.08, ease: 'cubicOut', set: 1 },
    { t: 0.26, ease: 'sine', rotate: [0, 50, 0] },
    { t: 0.44, ease: 'sine', rotate: [0, -40, 0] },
    { t: 0.62, ease: 'sine', rotate: [0, 50, 0] },
    { t: 0.8, ease: 'sine', rotate: [0, -40, 0] },
    { t: 0.92, ease: 'sine', set: 1, rotate: [0, 0, 0] },
  ],
  out: 'cubicInOut',
};
