import { LIMP } from './shapes.js';

/** The hand hangs from the wrist this far round (degrees, clockwise): fingers down, a little tilted. */
const HANG = -168;
const FREQ = 7;
const START = 0.3;
const END = 1.08;
const DECAY = 0.3;
const SWING = 26;
const SWAY = 6;

const round = (v) => Math.round(v * 1000) / 1000;
const env = (t) => Math.exp(-(t - START) / DECAY);

/**
 * The shake as keys: a decaying ~7 Hz swing of the hanging hand about the wrist (`swing`), keyed at
 * its extremes (sine in between), and the wrist swaying side to side a quarter cycle ahead of it.
 */
function shakeKeys() {
  const keys = [];
  const half = 1 / (2 * FREQ);
  for (let k = 0, t = START + half / 2; t <= END; k++, t += half) {
    // The first swing carries on the way the hand fell (clockwise), leaving the bottom at full speed.
    const side = k % 2 ? 1 : -1;
    keys.push({ t: round(t), ease: k ? 'sine' : 'sineOut', swing: [0, 0, side * SWING * env(t)] });
    const tx = t - half / 2;
    keys.push({ t: round(tx), ease: 'sine', offset: [-side * SWAY * env(tx), 0, 0] });
  }
  return keys;
}

/** Times the hand passes the bottom of a swing (fastest): droplets fly off then. */
const crossings = (count) => Array.from({ length: count }, (_, k) => round(START + k / (2 * FREQ)));

/**
 * Shake off 💦 — the hand goes limp and drops to hang from the wrist, then shakes loose, fast and
 * decaying, like shaking water off: the fingers trail and flop behind every swing and ink droplets
 * fly off the fingertips. Then it pulls itself back up into the pose.
 */
export default {
  id: 'shake-off',
  label: 'Shake off',
  glyph: '💦',
  key: 's',
  description: 'Goes limp and drops to hang from the wrist, shakes loose at about 7 Hz with droplets flying, then pulls back up.',
  duration: 1.5,
  poster: 0.35,
  /** Thumbnail: mid-shake, droplets flying off both sides. */
  thumb: 0.5,
  reduced: { hold: 0.7 },
  hotspot: 'float',
  set: { joints: LIMP, facing: 'upright' },
  /** The flop spins the hand about the middle of the limp hand, so it falls over in place. */
  pivot: [-3, 50, 0],
  recenter: { at: [0.4, 0.45] },
  follow: { k: 0.55, lag: 0.035, stagger: 0.012, max: 16, curl: 14 },
  keys: [
    // A small hitch up, then the hand falls over (accelerating) and swings straight into the shake.
    { t: 0.07, ease: 'quadOut', set: 0.5, rotate: [0, 0, 7], offset: [0, 2, 0] },
    { t: START, ease: 'quadIn', set: 1, rotate: [0, 0, HANG], swing: [0, 0, 0] },
    ...shakeKeys(),
    { t: 1.12, ease: 'sine', set: 1, rotate: [0, 0, HANG], swing: [0, 0, 0] },
  ],
  out: 'back(1.2)',
  overlays: [{ type: 'drops', t: crossings(6), each: 2, life: 0.42, speed: 0.3, gravity: 300 }],
  events: [{ t: START, type: 'peak' }],
};
