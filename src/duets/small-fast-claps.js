import { CLAP, clapHands, clapTicks } from './claps.js';

/** Twelve tiny claps, 8 a second, after a quick lift. */
const BEATS = Array.from({ length: 12 }, (_, i) => +(0.42 + i * 0.125).toFixed(3));
const POSTER = BEATS[3];

/**
 * Fingers pressed together and bent toward the other hand at the knuckles, each finger a little
 * more the shorter it is, so the four fingertips lead together and meet the other hand's at once
 * while the palms stay apart.
 */
const TIPS = {
  ...CLAP,
  index_mcp: [31, -8, 0],
  index_pip: [12, 0, 0],
  index_dip: [6, 0, 0],
  middle_mcp: [22, -2, 0],
  middle_pip: [12, 0, 0],
  middle_dip: [6, 0, 0],
  ring_mcp: [19, 5, 0],
  ring_pip: [12, 0, 0],
  ring_dip: [6, 0, 0],
  pinky_mcp: [25, 12, 0],
  pinky_pip: [12, 0, 0],
  pinky_dip: [6, 0, 0],
};

/** Half the palm-centre distance when the TIPS fingertips touch (u), measured on the rig. */
const TIPS_CONTACT = 19.95;

/**
 * Small fast claps — excited: hands up, heels apart, only the fingertips clapping, quick and light,
 * the pair bouncing a little, a tiny tick of ink on every other clap.
 */
export default {
  id: 'small-fast-claps',
  label: 'Small fast claps',
  glyph: '👏',
  tags: ['celebration', 'playful', 'friendly'],
  description: 'Quick little fingertip claps with the hands held up: excited, can’t wait.',
  duration: BEATS[BEATS.length - 1] + 0.75,
  poster: POSTER,
  reduced: { hold: 1.1 },
  ...clapHands({
    beats: BEATS,
    start: 0.26,
    face: 30,
    centre: [0, 4],
    contact: TIPS_CONTACT,
    open: TIPS_CONTACT + 2,
    lead: 0.5,
    hinge: 12,
    apex: 0.5,
    shape: { strike: TIPS },
    inEase: 'sineIn',
    outEase: 'sineOut',
    // Bouncing: the pair hops up on every other clap.
    bob: (i, apex) => [0, apex ? 3 : i % 2 ? 4 : 0],
    end: { after: 0.22, hinge: 6 },
  }),
  events: BEATS.map((t) => ({ t, type: 'contact' })),
  overlays: clapTicks(BEATS.filter((_, i) => i % 2 === 1), { poster: POSTER, at: [0, 70], count: 2, fan: [70, 110], r0: 8, len: 5, grow: 3, life: 0.14, hold: 0.03 }),
};
