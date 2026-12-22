/**
 * ASL WHERE, its movement — hidden (`listed: false`, no key), played by the Where pose's `motion`.
 * The raised index pivots side to side twice from the wrist (Lifeprint: from the wrist and elbow,
 * never bending the finger): the pose leans 16° right, the wag swings it 28° to lean 12° left and
 * back. Sets the Where handshape and facing.
 */
export default {
  id: 'asl-where-wag',
  label: 'Where (ASL)',
  glyph: '',
  listed: false,
  description: 'ASL WHERE: the raised index pivots side to side, twice.',
  duration: 1.0,
  poster: 0.28,
  reduced: { hold: 0.8 },
  hotspot: 'float',
  set: { pose: 'asl-where', facing: [5, 178, -16] },
  pivot: 'wrist',
  keys: [
    { t: 0.08, ease: 'cubicOut', set: 1 },
    // Roll + = counter-clockwise on screen: the fingertip swings to the left.
    { t: 0.28, ease: 'sine', rotate: [0, 0, 28] },
    { t: 0.46, ease: 'sine', rotate: [0, 0, 0] },
    { t: 0.64, ease: 'sine', rotate: [0, 0, 28] },
    { t: 0.82, ease: 'sine', rotate: [0, 0, 0] },
    { t: 0.88, ease: 'linear', set: 1 },
  ],
  out: 'cubicInOut',
};
