/**
 * ASL BLUE, its movement — hidden (`listed: false`, no key), played by the Blue pose's `motion`.
 * The B hand twists back and forth from the elbow (a forearm turn about the vertical through the
 * wrist; the wrist itself does not bend), twice. Sets the Blue handshape and facing.
 */
export default {
  id: 'asl-blue-twist',
  label: 'Blue (ASL)',
  glyph: '',
  listed: false,
  description: 'ASL BLUE: the B hand twists back and forth from the elbow, twice.',
  duration: 1.05,
  poster: 0.26,
  reduced: { hold: 0.8 },
  hotspot: 'float',
  set: { pose: 'asl-blue', facing: [5, 160, 8] },
  pivot: 'wrist',
  keys: [
    { t: 0.08, ease: 'cubicOut', set: 1 },
    // Yaw about the wrist: the palm turns toward screen-right, then back past the pose.
    { t: 0.26, ease: 'sine', rotate: [0, 50, 0] },
    { t: 0.44, ease: 'sine', rotate: [0, -35, 0] },
    { t: 0.62, ease: 'sine', rotate: [0, 50, 0] },
    { t: 0.8, ease: 'sine', rotate: [0, -35, 0] },
    { t: 0.92, ease: 'sine', set: 1, rotate: [0, 0, 0] },
  ],
  out: 'cubicInOut',
};
