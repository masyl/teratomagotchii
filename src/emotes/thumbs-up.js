/** The thumb snaps up (the set's peak). */
const SNAP = 0.24;
/** The second, smaller hop of the bounce. */
const HOP = 0.48;
/** Approval ticks fan out above the thumb tip, a little clear of it. */
const TIP = { marker: 'thumb_tip', at: SNAP, offset: [0, 3, 0] };

/**
 * Thumbs up 👍 — "Approved." A quick cock back while the fist starts to close, then a confident
 * snap into the Thumbs up handshape (the thumb overshoots and springs back), a bounce with a second
 * little hop, and ink approval ticks over the thumb on the snap and the hop. A beat on it, then
 * home. Plays from any pose and returns exactly to it.
 */
export default {
  id: 'thumbs-up',
  label: 'Thumbs up',
  glyph: '👍',
  key: 'u',
  description: 'Snaps into a thumbs up with a bounce and a few ink approval ticks over the thumb, then back.',
  duration: 1.25,
  poster: 0.7,
  thumb: 0.27,
  reduced: { hold: 0.9 },
  hotspot: 'float',
  set: { pose: 'thumbs-up', facing: [70, -5, -90] },
  pivot: 'palm',
  recenter: { at: [SNAP, 0.7], include: ['overlays'] },
  keys: [
    // Anticipation: cock back and down while the fingers start to curl.
    { t: 0.1, ease: 'quadOut', set: 0.3, rotate: [0, 0, 10], offset: [0, -6, 0] },
    // The snap: up and into the shape, the thumb overshooting (set weight past 1).
    { t: SNAP, ease: 'back(2.4)', set: 1, rotate: [0, 0, -5], offset: [0, 10, 0] },
    // Bounce: down, a smaller hop, settle.
    { t: 0.36, ease: 'sine', set: 1, rotate: [0, 0, 1], offset: [0, -2, 0] },
    { t: HOP, ease: 'quadOut', offset: [0, 5, 0], rotate: [0, 0, -2] },
    { t: 0.62, ease: 'sine', offset: [0, 1, 0], rotate: [0, 0, 0] },
    // A beat on it.
    { t: 0.92, ease: 'linear', set: 1, offset: [0, 1, 0] },
  ],
  out: 'cubicInOut',
  overlays: [
    { type: 'ticks', t: SNAP, anchor: TIP, count: 3, fan: [45, 135], r0: 12, len: 9, life: 0.22, hold: 0.07 },
    { type: 'ticks', t: HOP, anchor: { ...TIP, at: HOP }, count: 2, fan: [65, 115], r0: 15, len: 7, life: 0.2, still: false },
  ],
  events: [{ t: SNAP, type: 'peak' }],
};
