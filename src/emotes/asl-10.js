import ten from '../poses/asl-10.js';

/** The swings' extremes (s): the thumb is farthest out, small ink ticks flick off its tip. */
const SWINGS = [0.2, 0.36, 0.52, 0.68];
const TIP = { marker: 'thumb_tip', offset: [0, 2, 0] };

/**
 * ASL 10, the shake — the motion of the number ten (docs/research/collections/sign-language.md
 * §3c): the thumbs-up fist twists back and forth at the wrist, four quick swings that die down,
 * with small ink ticks off the thumb tip at the first ones. Played after the ASL 10 pose is
 * selected (its `motion`); it sets that handshape and facing, so it reads from any pose. Hidden
 * from the Emotes panel (`listed: false`).
 */
export default {
  id: 'asl-10',
  label: 'ASL 10',
  glyph: '',
  listed: false,
  description: 'The number ten in ASL: the thumbs-up fist twists back and forth at the wrist a few times.',
  duration: 1.0,
  poster: SWINGS[0],
  thumb: SWINGS[0],
  reduced: { hold: 0.8 },
  hotspot: 'float',
  /** Plays in place, where the pose is drawn: a pose's own motion, not a gesture to frame. */
  fit: false,
  set: { pose: ten.id, facing: ten.root },
  pivot: 'wrist',
  /** Framed like the pose at rest (t 0.82: set, no swing), so over its own pose it never slides. */
  recenter: { at: 0.82 },
  keys: [
    // The twist about the forearm (the virtual wrist's own axis) turns the thumb toward and away
    // from the viewer; a small roll about the wrist wags it on screen so the shake reads head-on.
    { t: SWINGS[0], ease: 'quadOut', set: 1, wrist: [0, 0, -18], rotate: [0, 0, 5] },
    { t: SWINGS[1], ease: 'sine', set: 1, wrist: [0, 0, 18], rotate: [0, 0, -5] },
    { t: SWINGS[2], ease: 'sine', wrist: [0, 0, -14], rotate: [0, 0, 4] },
    { t: SWINGS[3], ease: 'sine', wrist: [0, 0, 9], rotate: [0, 0, -2] },
    { t: 0.82, ease: 'sine', set: 1, wrist: [0, 0, 0], rotate: [0, 0, 0] },
  ],
  out: 'cubicInOut',
  overlays: [
    { type: 'ticks', t: SWINGS[0], anchor: { ...TIP, at: SWINGS[0] }, count: 2, fan: [140, 190], r0: 12, len: 7, life: 0.16, hold: 0.05 },
    { type: 'ticks', t: SWINGS[1], anchor: { ...TIP, at: SWINGS[1] }, count: 2, fan: [-10, 40], r0: 12, len: 7, life: 0.16, hold: 0.05, still: false },
  ],
  events: [{ t: SWINGS[0], type: 'peak' }],
};
