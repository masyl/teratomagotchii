import { lerp } from '../util/math.js';

/** The effects of the jar of candies (ARCHITECTURE §9.10), made with the tools of effects.js, in the same format. */
export const sweetEffects = ({ puff, strike, impact }) => {
  const GLASS = [[1, 1, 0.24], [2.32, 0.6, 0.15], [4.25, 0.3, 0.08]];
  /** Boiled sugar on something hard. */
  const TICK = [[1, 1, 0.022], [2.7, 0.5, 0.012]];
  const tick = (v, t, loud, pitch) => strike(v, t, v.random(2100, 3300) * pitch, loud, TICK);
  /** `count` candies knocking about in the glass over `seconds`. */
  function rattle(v, t, count, seconds, loud, pitch) {
    for (let i = 0; i < count; i++) tick(v, t + (i / count) ** 1.5 * seconds + v.random(0, 0.02), loud * lerp(1, 0.4, i / count) * v.random(0.5, 1), pitch * 0.8);
  }

  return {
    'jar.grab': {
      gain: 0.7,
      build(v, t, { pitch }) {
        strike(v, t, 1450 * pitch, 0.22, GLASS);
        rattle(v, t + 0.03, 6, 0.2, 0.2, pitch);
      },
    },
    'jar.land': {
      gain: 0.75,
      build(v, t, { strength, pitch }) {
        const loud = impact(strength);
        puff(v, t, 'brown', 1.2 * loud, 0.003, 0.07, { type: 'lowpass', from: 420 * pitch, to: 150 });
        strike(v, t, 980 * pitch, 0.3 * loud, GLASS);
        rattle(v, t + 0.01, 8, 0.22, 0.24 * loud, pitch);
      },
    },
    /** The glass comes down on its side. */
    'jar.bounce': {
      gain: 0.7,
      build(v, t, { strength, pitch }) {
        const loud = lerp(0.5, 1.2, strength);
        puff(v, t, 'brown', 1.1 * loud, 0.003, 0.08, { type: 'lowpass', from: 360 * pitch, to: 130 });
        strike(v, t, 760 * pitch, 0.34 * loud, GLASS);
        rattle(v, t + 0.02, 7, 0.25, 0.26 * loud, pitch);
      },
    },
    'candy.grab': { gain: 0.7, build: (v, t, { pitch }) => (tick(v, t, 0.35, pitch), tick(v, t + 0.035, 0.18, pitch * 1.1)) },
    'candy.land': {
      gain: 0.7,
      build(v, t, { strength, pitch }) {
        const loud = impact(strength);
        tick(v, t, 0.4 * loud, pitch);
        strike(v, t, 640 * pitch, 0.16 * loud, [[1, 1, 0.035], [1.6, 0.5, 0.02]]);
      },
    },
    'candy.bounce': { gain: 0.6, build: (v, t, { strength, pitch }) => tick(v, t, lerp(0.25, 0.8, strength), pitch * 1.05) },
    /** A bit of rolling: its stripes on the wood. */
    'candy.roll': {
      gain: 0.7,
      build(v, t, { strength, pitch }) {
        puff(v, t, 'pink', lerp(0.25, 0.7, strength), 0.05, 0.12, { from: 900 * pitch, to: 650 * pitch, Q: 1.4 });
        for (let i = 0; i < 3; i++) tick(v, t + v.random(0, 0.14), 0.1, pitch * 0.7);
      },
    },
    /** Back into the jar: on the glass, on the others. */
    'candy.dip': {
      gain: 0.7,
      build(v, t, { pitch }) {
        strike(v, t, 1600 * pitch, 0.24, GLASS);
        rattle(v, t + 0.02, 4, 0.14, 0.3, pitch);
      },
    },
  };
};
