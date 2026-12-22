import { OPEN } from './shapes.js';

/**
 * Bye bye 👋 — the signature mark wave (docs/research/improvements/04-emote-bye-bye.md, #3).
 * The open hand dips, swings two and a half times from the wrist at about 2.6 Hz with the fingers
 * trailing, freezes for a beat on the exact brand mark (open hand, roll +14°) with both pairs of
 * motion arcs, then settles back. It keeps the side the base shows (back or palm) and stands the
 * hand upright, so it reads as the logo from any pose.
 */
export default {
  id: 'bye-bye',
  label: 'Bye bye',
  glyph: '👋',
  key: 'b',
  description: 'The brand mark comes alive: a dip, two and a half swings from the wrist, a beat on the logo frame with its motion arcs, and home.',
  duration: 1.35,
  /** Reduced motion: the mark frame with both arc pairs, held. */
  poster: 1.0,
  reduced: { hold: 0.9 },
  hotspot: 'float',
  /** On a palm-facing base the arcs are mirrored, so the whole wave plays as the mark's mirror image. */
  mirror: true,
  set: { joints: OPEN, facing: 'upright' },
  recenter: { at: 1.0, include: ['overlays'] },
  follow: { k: 0.35, lag: 0.05, stagger: 0.012, max: 8 },
  keys: [
    // Anticipation: dip against the swing while the fingers start opening.
    { t: 0.12, ease: 'quadOut', set: 0.7, rotate: [0, 0, -6], offset: [0, -3, 0] },
    { t: 0.28, ease: 'cubicOut', set: 1, rotate: [0, 0, 16], offset: [0, 0, 0] },
    { t: 0.47, ease: 'sine', rotate: [0, 0, -12] },
    { t: 0.66, ease: 'sine', rotate: [0, 0, 16] },
    { t: 0.85, ease: 'sine', rotate: [0, 0, -10] },
    // The mark frame: the logo, held.
    { t: 1.0, ease: 'sine', rotate: [0, 0, 14] },
    { t: 1.12, ease: 'linear', set: 1, rotate: [0, 0, 14] },
  ],
  out: 'cubicInOut',
  overlays: [
    { type: 'arcs', side: 'thumb', anchor: { at: 1.0 }, in: [0.26, 0.08], out: [1.12, 0.12] },
    { type: 'arcs', side: 'pinky', anchor: { at: 1.0 }, in: [0.45, 0.08], out: [1.12, 0.12] },
  ],
  events: [{ t: 1.0, type: 'beat' }],
};
