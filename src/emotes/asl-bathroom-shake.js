const LEFT = { offset: [-7, 0, 0], rotate: [0, 0, 10] };
const RIGHT = { offset: [7, 0, 0], rotate: [0, 0, -10] };

/**
 * ASL BATHROOM, its movement — hidden (`listed: false`, no key), played by the Bathroom pose's
 * `motion`. The T hand shakes side to side a couple of times (two back-and-forths, a little roll
 * with each), then settles. Sets the Bathroom handshape and facing.
 */
export default {
  id: 'asl-bathroom-shake',
  label: 'Bathroom (ASL)',
  glyph: '',
  listed: false,
  description: 'ASL BATHROOM: the T hand shakes side to side, twice.',
  duration: 1.0,
  poster: 0.24,
  reduced: { hold: 0.8 },
  hotspot: 'float',
  set: { pose: 'asl-bathroom', facing: [15, 180, 0] },
  pivot: 'wrist',
  keys: [
    { t: 0.08, ease: 'cubicOut', set: 1 },
    { t: 0.24, ease: 'sine', ...LEFT },
    { t: 0.38, ease: 'sine', ...RIGHT },
    { t: 0.52, ease: 'sine', ...LEFT },
    { t: 0.66, ease: 'sine', ...RIGHT },
    { t: 0.8, ease: 'sine', offset: [0, 0, 0], rotate: [0, 0, 0] },
    { t: 0.86, ease: 'linear', set: 1 },
  ],
  out: 'cubicInOut',
};
