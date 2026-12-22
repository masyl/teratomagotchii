import aslJ from '../poses/asl-j.js';

/**
 * ASL J, the movement — the pinky traces a J: down, then a hook toward the thumb as the forearm
 * turns the palm in (supination: yaw up from 180), then the hand settles back on the J pose.
 * Authored in signer space, so for the viewer the hook curves to the right (the mirror of a printed
 * J, as on charts; docs/research/collections/sign-language.md §2 rule 4). Hidden from the Emotes
 * list: the J pose plays it (`motion: 'asl-j'`). Over another pose it first takes the J handshape.
 */
export default {
  id: 'asl-j',
  label: 'J (trace)',
  glyph: '',
  listed: false,
  description: 'The pinky draws the J of ASL fingerspelling: down, then a hook toward the thumb as the palm turns in.',
  duration: 1.5,
  /** Reduced motion: the end of the hook, palm turned in. */
  poster: 0.92,
  /** Its thumbnail: the stem of the stroke, the handshape still clear. */
  thumb: 0.5,
  reduced: { hold: 0.9 },
  hotspot: 'float',
  set: { pose: 'asl-j', facing: aslJ.root },
  pivot: 'wrist',
  // The trace is centred on the pose: it starts above it and ends a little below and to the right.
  keys: [
    // Take the handshape (a no-op over the J pose) and lift to the top of the stroke.
    { t: 0.16, ease: 'quadOut', set: 1, offset: [0, 9, 0] },
    // The stem: straight down, the palm starting to turn.
    { t: 0.5, ease: 'sine', set: 1, offset: [0, -10, 0], rotate: [0, 12, 0] },
    // The hook: the pinky swings toward the thumb side (screen-right) and up as the palm turns in.
    { t: 0.8, ease: 'cubicOut', set: 1, offset: [8, -4, 0], rotate: [0, 62, -6] },
    // A beat on the finished J.
    { t: 1.05, ease: 'linear', set: 1, offset: [8, -3, 0], rotate: [0, 64, -6] },
  ],
  out: 'cubicInOut',
  events: [{ t: 0.8, type: 'peak' }],
};
