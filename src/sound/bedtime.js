import { lerp } from '../util/math.js';

/** The effects of the objects of the bed that came after the bottle (docs/SCENES.md part 4), made with the tools of effects.js, in the same format. */
export const bedtimeEffects = ({ ping, puff, rustle, squeak, squish, impact }) => ({
  // --- The plush rabbit: cloth over old crumbs of foam ---
  'rabbit.grab': {
    gain: 0.9,
    build(v, t, { pitch }) {
      rustle(v, t, 2, 0.08, 0.6, pitch * 0.7);
      puff(v, t, 'brown', 0.8, 0.02, 0.1, { type: 'lowpass', from: 420 * pitch, to: 160 });
    },
  },
  'rabbit.land': {
    gain: 0.9,
    build(v, t, { strength, pitch }) {
      const loud = impact(strength);
      puff(v, t, 'brown', 1.6 * loud, 0.005, 0.11, { type: 'lowpass', from: 380 * pitch, to: 110 });
      puff(v, t + 0.01, 'pink', 0.4 * loud, 0.01, 0.09, { from: 900 * pitch, to: 500 * pitch });
    },
  },
  /** Its squeaker has a hole: two notes in, air out. */
  'rabbit.talk': {
    gain: 0.8,
    build(v, t, { pitch }) {
      for (const [at, hz, ring] of [[0, 940, 0.07], [0.16, 1180, 0.05], [0.3, 760, 0.1]]) {
        ping(v, t + at, hz * pitch, 0.2, ring, { type: 'triangle', from: 0.8, attack: 0.012 });
        puff(v, t + at, 'pink', 0.5, 0.012, ring, { from: hz * 1.8 * pitch, Q: 1.6 });
      }
      puff(v, t + 0.42, 'pink', 0.4, 0.03, 0.14, { from: 1500 * pitch, to: 700 * pitch, Q: 1 });
    },
  },
  // --- What he thinks of it ---
  /** Played with: quick breaths that jump up. */
  'gotchii.play': {
    gain: 0.85,
    build(v, t, { strength, pitch, rough, muffled }) {
      for (const [at, hz] of [[0, 560], [0.1, 690]]) squeak(v, t + at, { hertz: hz * pitch, seconds: 0.05, loud: lerp(0.25, 0.42, strength), bend: 1.35, rough, muffled });
      squish(v, t + 0.02, 0.35, pitch * 1.2);
    },
  },
  /** Something sits on his head: air let out through the nose, long, and a low grumble under it. */
  'gotchii.sulk': {
    gain: 0.9,
    build(v, t, { pitch, rough, muffled }) {
      puff(v, t, 'pink', 0.8, 0.06, 0.34, { from: 620 * pitch, to: 260 * pitch, Q: 0.9 });
      squeak(v, t + 0.05, { hertz: 210 * pitch, seconds: 0.26, loud: 0.3, bend: 0.72, rough, muffled });
    },
  },
});
