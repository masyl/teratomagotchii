import { lerp } from '../util/math.js';

/** The effects of the objects of the windowsill (docs/SCENES.md part 4), made with the tools of effects.js, in the same format. */
export const windowEffects = ({ ping, puff, strike, bubble, squeak, impact, WOOD, METAL }) => ({
  // --- The plant mister: a thin plastic bottle, half full, with a pump on it ---
  'mister.grab': {
    gain: 0.9,
    build(v, t, { pitch }) {
      ping(v, t, 330 * pitch, 0.2, 0.05);
      puff(v, t + 0.04, 'pink', 0.6, 0.05, 0.16, { from: 420 * pitch, to: 900 * pitch, Q: 1.4 });
      for (const at of [0.1, 0.19]) bubble(v, t + at, v.random(420, 760) * pitch, 0.09, 0.05);
    },
  },
  'mister.land': {
    gain: 0.9,
    build(v, t, { strength, pitch }) {
      const loud = impact(strength);
      puff(v, t, 'brown', 1.1 * loud, 0.003, 0.08, { type: 'lowpass', from: 480 * pitch, to: 150 });
      ping(v, t, 260 * pitch, 0.24 * loud, 0.06);
      bubble(v, t + 0.07, 520 * pitch, 0.1 * loud, 0.06);
    },
  },
  /** One pull: the spring creaks, the air hisses through the water. */
  'mister.spray': {
    gain: 0.9,
    build(v, t, { pitch }) {
      ping(v, t, 1250 * pitch, 0.06, 0.04, { type: 'triangle', from: 1.25 });
      puff(v, t + 0.03, 'white', 0.75, 0.02, 0.15, { from: 5200 * pitch, to: 3400 * pitch, Q: 0.6 });
      puff(v, t + 0.03, 'pink', 0.3, 0.02, 0.1, { from: 1500 * pitch, Q: 1 });
      puff(v, t + 0.24, 'pink', 0.25, 0.01, 0.05, { from: 700 * pitch, Q: 2 });
    },
  },
  /** Water in his face: a small sneeze, or a valve. */
  'gotchii.mist': {
    gain: 0.85,
    build(v, t, { strength, pitch, rough, muffled }) {
      squeak(v, t + 0.08, { hertz: 610 * pitch, seconds: 0.07, loud: lerp(0.2, 0.4, strength), bend: 1.5, rough, muffled });
      puff(v, t + 0.2, 'pink', 0.8, 0.006, 0.09, { from: 2300 * pitch, to: 900 * pitch, Q: 0.8 });
    },
  },
});
