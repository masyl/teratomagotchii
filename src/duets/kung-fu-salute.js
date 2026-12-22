import { FIST, FLAT } from './shapes.js';

/** The fist meets the palm. */
const MEET = 0.48;
/** The bow: down and forward, held, then up. */
const BOW = 0.78;
const RISE = 1.22;

/** The open hand of the salute: fingers together and straight, the thumb along them, bent a touch. */
const SALUTE_PALM = { ...FLAT, thumb_cmc: [16, -8, -12], thumb_mcp: [12, 0, 0], thumb_ip: [14, 0, 0] };
/** The fist of the salute: its knuckles at the open hand, the curled fingers to the viewer. */
const FIST_ROOT = [-30, 182, 90];
/** The open hand upright, its palm to the fist, the back of the hand turned a little to the viewer. */
const PALM_ROOT = [0, 38, 4];

/**
 * Kung fu salute (bàoquán) — the right fist meets the open left palm at the meeting point, both
 * bow forward together, hold, come up and part.
 */
export default {
  id: 'kung-fu-salute',
  label: 'Kung fu salute',
  glyph: '🙏',
  tags: ['greeting', 'salute', 'calm', 'china'],
  description: 'A fist pressed into an open palm, then a small bow: the martial-arts greeting, also a New Year wish.',
  duration: 1.95,
  poster: 0.9,
  reduced: { hold: 1.2 },
  right: {
    anchor: 'middle_pip_knuckle',
    keys: [
      { t: 0.32, ease: 'cubicOut', shape: FIST, root: FIST_ROOT, at: [44, 4, -8] },
      { t: MEET, ease: 'cubicIn', at: [16, 2, -8] },
      { t: BOW, ease: 'cubicInOut', root: [-14, 182, 90], at: [16, -12, -8] },
      { t: RISE, ease: 'linear', root: [-14, 182, 90], at: [16, -12, -8] },
      { t: 1.48, ease: 'cubicOut', root: FIST_ROOT, at: [18, 2, -8] },
      { t: 1.62, ease: 'sine', at: [34, 0, -8] },
    ],
  },
  left: {
    anchor: 'palm_center',
    keys: [
      { t: 0.32, ease: 'cubicOut', shape: SALUTE_PALM, root: PALM_ROOT, at: [-38, 10, 8] },
      { t: MEET, ease: 'cubicIn', at: [-2, 6, 8] },
      { t: BOW, ease: 'cubicInOut', root: [20, 38, 4], at: [-2, -8, 8] },
      { t: RISE, ease: 'linear', root: [20, 38, 4], at: [-2, -8, 8] },
      { t: 1.48, ease: 'cubicOut', root: PALM_ROOT, at: [-2, 6, 8] },
      { t: 1.62, ease: 'sine', at: [-26, 4, 8] },
    ],
  },
  events: [{ t: MEET, type: 'contact' }],
  // The impact ticks fan out of the open notch over the fist, right of the palm's fingers: drawn on
  // the fingers they read as an ink blot.
  overlays: [{ type: 'ticks', t: MEET, at: [28, 37, 40], count: 3, fan: [10, 60], r0: 14, len: 9, grow: 5, life: 0.22, hold: 0.05, still: false }],
};
