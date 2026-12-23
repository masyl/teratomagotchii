import { lerp } from '../util/math.js';

/** The effects of what is at home at the wardrobe mirror besides the camera (docs/SCENES.md part 4), made with the tools of effects.js, in the same format. */
export const dressingEffects = ({ ping, puff, strike, rustle, squeak, squish, impact, WOOD, METAL }) => ({
  // --- The wool hat: thick knitted wool ---
  'hat.grab': {
    gain: 0.9,
    build(v, t, { pitch }) {
      rustle(v, t, 3, 0.12, 0.6, pitch * 0.55);
      puff(v, t, 'brown', 0.7, 0.03, 0.1, { type: 'lowpass', from: 380 * pitch, to: 170 });
    },
  },
  /** Pulled open between two hands: the stitches creak. */
  'hat.spread': {
    gain: 0.9,
    build(v, t, { pitch }) {
      for (let i = 0; i < 6; i++) puff(v, t + i * 0.035, 'pink', 0.95, 0.004, 0.02, { from: lerp(700, 1300, i / 5) * pitch, Q: 3 });
      puff(v, t, 'pink', 0.8, 0.09, 0.14, { from: 500 * pitch, to: 850 * pitch, Q: 0.9 });
    },
  },
  'hat.land': {
    gain: 0.9,
    build(v, t, { strength, pitch }) {
      const loud = impact(strength);
      puff(v, t, 'brown', 1.5 * loud, 0.008, 0.1, { type: 'lowpass', from: 340 * pitch, to: 110 });
      puff(v, t + 0.01, 'pink', 0.35 * loud, 0.01, 0.08, { from: 800 * pitch, to: 450 * pitch });
    },
  },
  /** On, with a pat. */
  'hat.on': {
    gain: 0.95,
    build(v, t, { pitch }) {
      rustle(v, t, 4, 0.2, 0.55, pitch * 0.6);
      puff(v, t + 0.24, 'brown', 1.2, 0.006, 0.08, { type: 'lowpass', from: 420 * pitch, to: 140 });
    },
  },
  /** Down over his eyes in one pull. */
  'hat.down': {
    gain: 0.95,
    build(v, t, { pitch }) {
      puff(v, t, 'pink', 0.9, 0.05, 0.16, { from: 1500 * pitch, to: 420 * pitch, Q: 0.9 });
      puff(v, t + 0.15, 'brown', 1.4, 0.005, 0.1, { type: 'lowpass', from: 360 * pitch, to: 110 });
    },
  },
  'hat.off': {
    gain: 0.9,
    build(v, t, { pitch }) {
      puff(v, t, 'pink', 0.7, 0.06, 0.12, { from: 450 * pitch, to: 1300 * pitch, Q: 0.9 });
      ping(v, t + 0.13, 210 * pitch, 0.18, 0.05, { from: 0.6 }); // it lets go of him
    },
  },
  // --- What he does in it ---
  /** The dark comes: a breath in, and it stays in. */
  'gotchii.freeze': {
    gain: 0.9,
    build(v, t, { pitch, rough, muffled }) {
      puff(v, t, 'pink', 0.7, 0.13, 0.03, { from: 700 * pitch, to: 1500 * pitch, Q: 1.2 });
      squeak(v, t + 0.06, { hertz: 520 * pitch, seconds: 0.07, loud: 0.22, bend: 1.4, rough, muffled });
    },
  },
  /** And out again, all of it, very slowly. */
  'gotchii.doze': {
    gain: 0.9,
    build(v, t, { pitch, rough, muffled }) {
      puff(v, t, 'pink', 0.7, 0.35, 0.8, { from: 560 * pitch, to: 240 * pitch, Q: 0.9 });
      squeak(v, t + 0.2, { hertz: 230 * pitch, seconds: 0.5, loud: 0.16, bend: 0.75, rough, muffled });
    },
  },
});
