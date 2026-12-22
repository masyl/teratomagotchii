import { CLAP, clapHands, clapTicks } from './claps.js';

/** Nine hard claps, 5 a second. */
const BEATS = Array.from({ length: 9 }, (_, i) => +(0.46 + i * 0.2).toFixed(3));
const POSTER = BEATS[4];

/** The hands flung wide between claps: fingers bent back and apart, the thumb out. */
const FLING = {
  ...CLAP,
  thumb_cmc: [-6, 16, -10],
  thumb_mcp: [-8, 0, 0],
  thumb_ip: [-10, 0, 0],
  index_mcp: [-14, 2, 0],
  index_pip: [-2, 0, 0],
  middle_mcp: [-16, 1, 0],
  middle_pip: [-2, 0, 0],
  ring_mcp: [-14, -2, 0],
  ring_pip: [-2, 0, 0],
  pinky_mcp: [-12, -4, 0],
  pinky_pip: [-2, 0, 0],
};

/** The pair bounces with the beat: strikes low and swaying left and right, apexes high. */
const bob = (i, apex) => [i % 2 ? 4 : -4, apex ? 8 : -3];

/**
 * Vigorous clapping — wild applause: big, fast, hard claps, the hands flung wide open between them
 * and bouncing with the beat, a burst of ink on every clap.
 */
export default {
  id: 'vigorous-clapping',
  label: 'Vigorous clapping',
  glyph: '👏',
  tags: ['celebration', 'approval', 'emphatic'],
  description: 'Big, fast, hard claps with the hands flung wide between them: wild applause, bravo.',
  duration: BEATS[BEATS.length - 1] + 0.8,
  poster: POSTER,
  reduced: { hold: 1.2 },
  ...clapHands({
    beats: BEATS,
    start: 0.3,
    face: 30,
    open: 34,
    lead: 0.5,
    hinge: 24,
    apex: 0.4,
    shape: { apex: FLING, end: CLAP },
    inEase: 'quadIn',
    outEase: 'cubicOut',
    bob,
    end: { after: 0.3, open: 20, hinge: 12 },
  }),
  events: BEATS.map((t) => ({ t, type: 'contact' })),
  overlays: clapTicks(BEATS, { poster: POSTER, at: (i) => [bob(i, false)[0], 64 + bob(i, false)[1]], count: 5, fan: [25, 155], r0: 13, len: 12, grow: 8, life: 0.18, hold: 0.04 }),
};
