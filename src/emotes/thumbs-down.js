/** The hand lands at the bottom of its drop. */
const THUD = 0.34;
/** Disappointment ticks fan out under the thumb tip, a little clear of it. */
const TIP = { marker: 'thumb_tip', at: THUD, offset: [0, -3, 0] };

/**
 * Thumbs down 👎 — "Nope." The hand rises as it turns over into the Thumbs down handshape, hangs for
 * a moment, then drops heavily, accelerating, and lands with a thud (downward ink ticks under the
 * thumb), rebounds a little and sags; a small, slow, disappointed shake, then it gives up and goes
 * home. Plays from any pose and returns exactly to it.
 */
export default {
  id: 'thumbs-down',
  label: 'Thumbs down',
  glyph: '👎',
  key: 'n',
  description: 'Drops heavily into a thumbs down with downward ink ticks, a small disappointed shake, then back.',
  duration: 1.55,
  poster: 0.62,
  thumb: 0.37,
  reduced: { hold: 0.9 },
  hotspot: 'float',
  set: { pose: 'thumbs-down', facing: [140, -5, 90] },
  pivot: 'palm',
  recenter: { at: [THUD, 0.8], include: ['overlays'] },
  keys: [
    // Anticipation: rise while turning over into the shape, then hang at the top for a moment.
    { t: 0.16, ease: 'cubicOut', set: 0.85, rotate: [0, 0, -4], offset: [0, 10, 0] },
    { t: 0.22, ease: 'sine', set: 0.95, offset: [0, 11, 0] },
    // The heavy drop: accelerating all the way down.
    { t: THUD, ease: 'quadIn', set: 1, rotate: [0, 0, 3], offset: [0, -14, 0] },
    // Thud: a short rebound, then it sags.
    { t: 0.42, ease: 'quadOut', offset: [0, -9, 0], rotate: [0, 0, 1] },
    { t: 0.54, ease: 'sine', offset: [0, -13, 0], rotate: [0, 0, 0] },
    // The disappointed shake: slow, small, dying out.
    { t: 0.66, ease: 'sine', rotate: [0, 0, 9] },
    { t: 0.8, ease: 'sine', rotate: [0, 0, -8] },
    { t: 0.93, ease: 'sine', rotate: [0, 0, 5] },
    { t: 1.04, ease: 'sine', rotate: [0, 0, -2] },
    { t: 1.13, ease: 'sine', rotate: [0, 0, 0], offset: [0, -13, 0] },
    { t: 1.22, ease: 'linear', set: 1, offset: [0, -13, 0] },
  ],
  out: 'cubicInOut',
  overlays: [{ type: 'ticks', t: THUD, anchor: TIP, count: 3, fan: [225, 315], r0: 12, len: 9, life: 0.2, hold: 0.07 }],
  events: [{ t: THUD, type: 'contact' }],
};
