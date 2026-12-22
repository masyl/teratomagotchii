import { clapHands, clapTicks } from './claps.js';

/** Four claps, 0.9 s apart: unhurried, every one the same. */
const BEATS = [0.62, 1.52, 2.42, 3.32];
const POSTER = BEATS[1];

/**
 * Slow clap — sarcastic applause: the hands part wide and come together slowly and evenly, no
 * flourish (flat hands, barely opening at the fingertips), each clap held a beat with one dry tick
 * of ink, the last one held longer, deadpan. Then back to what they were doing.
 */
export default {
  id: 'slow-clap',
  label: 'Slow clap',
  glyph: '👏',
  tags: ['disapproval', 'mocking', 'calm'],
  description: 'Four slow, even claps held a beat each, deadpan: sarcastic applause, “well done”.',
  duration: 4.75,
  poster: POSTER,
  reduced: { hold: 1.4 },
  ...clapHands({
    beats: BEATS,
    face: 28,
    centre: [0, -16],
    open: 24,
    lead: 0.5,
    hinge: 3,
    apex: 0.42,
    hold: 0.14,
    inEase: 'sineIn',
    outEase: 'sine',
    end: { hold: 0.36, after: 0.42, open: 12, hinge: 2, ease: 'sine' },
  }),
  events: BEATS.map((t) => ({ t, type: 'contact' })),
  // One dry tick: just "clap".
  overlays: clapTicks(BEATS, { poster: POSTER, at: [0, 64], count: 1, fan: [90, 90], r0: 11, len: 8, grow: 3, life: 0.3, hold: 0.12 }),
};
