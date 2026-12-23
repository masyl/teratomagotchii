import { lerp } from '../util/math.js';

/** The effects of the toys (docs/SCENES.md, the rug by the door), made with the tools of effects.js, in the same format. */
export const toyEffects = ({ ping, puff, strike, bubble, squeak, squish, impact, WOOD }) => {
  /** Rubber on wood: the slap, the air inside ringing up. */
  function boing(v, t, loud, pitch) {
    puff(v, t, 'brown', 1.3 * loud, 0.002, 0.06, { type: 'lowpass', from: 520 * pitch, to: 170 });
    ping(v, t, 185 * pitch, 0.5 * loud, 0.11, { from: 0.72 });
    ping(v, t + 0.004, 640 * pitch, 0.1 * loud, 0.05, { from: 0.85 });
  }

  return {
    // --- The rubber ball: a hollow skin full of air ---
    'ball.grab': {
      gain: 0.9,
      build(v, t, { pitch }) {
        puff(v, t, 'pink', 0.7, 0.01, 0.07, { from: 900 * pitch, to: 500 * pitch, Q: 1.2 });
        ping(v, t, 310 * pitch, 0.18, 0.06, { from: 0.8 });
      },
    },
    'ball.land': { gain: 0.9, build: (v, t, { strength, pitch }) => boing(v, t, impact(strength), pitch) },
    'ball.bounce': { gain: 0.8, build: (v, t, { strength, pitch }) => boing(v, t, lerp(0.25, 1.1, strength), pitch * 1.06) },
    /** One bit of rolling: the seam that comes round, on wood. */
    'ball.roll': {
      gain: 1.1,
      build(v, t, { strength, pitch }) {
        puff(v, t, 'brown', lerp(0.5, 1.4, strength), 0.06, 0.16, { from: 210 * pitch, to: 170 * pitch, Q: 1.2 });
        strike(v, t + v.random(0, 0.05), 520 * pitch, 0.05 * strength, WOOD);
      },
    },
    // --- What he thinks of it ---
    'gotchii.bump': {
      gain: 0.85,
      build(v, t, { strength, pitch, rough, muffled }) {
        squish(v, t, 0.7, pitch);
        squeak(v, t + 0.03, { hertz: 470 * pitch, seconds: 0.08, loud: lerp(0.25, 0.45, strength), bend: 1.15, rough, muffled });
      },
    },
    /** Indignant: a yelp that breaks upward, then a shorter one that has the last word. */
    'gotchii.bounce': {
      gain: 0.85,
      build(v, t, { strength, pitch, rough, muffled }) {
        const loud = lerp(0.4, 0.6, strength);
        squish(v, t, 0.9, pitch * 1.2);
        squeak(v, t + 0.02, { hertz: 700 * pitch, seconds: 0.13, loud, bend: 1.7, rough, muffled });
        squeak(v, t + 0.42, { hertz: 560 * pitch, seconds: 0.07, loud: loud * 0.7, bend: 0.85, rough, muffled });
      },
    },
    /** He goes over: soft weight on the table, a little air pressed out. */
    'gotchii.roll': {
      gain: 1.1,
      build(v, t, { strength, pitch }) {
        puff(v, t, 'brown', lerp(0.6, 1.4, strength), 0.04, 0.12, { type: 'lowpass', from: 260 * pitch, to: 110 });
        squish(v, t + 0.04, 0.35 * lerp(0.5, 1, strength), pitch * 0.9);
        bubble(v, t + v.random(0.02, 0.1), v.random(200, 320) * pitch, 0.08, 0.05);
      },
    },
  };
};
