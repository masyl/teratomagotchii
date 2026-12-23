import { lerp } from '../util/math.js';

/** The effects of the objects of the bed that came after the bottle (docs/SCENES.md part 4), made with the tools of effects.js, in the same format. */
export const bedtimeEffects = ({ ping, puff, strike, rustle, squeak, squish, impact, WOOD, METAL }) => ({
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
  // --- The music box: a small wooden box with a spring and a steel comb in it ---
  'musicbox.grab': {
    gain: 0.8,
    build(v, t, { pitch }) {
      strike(v, t, 520 * pitch, 0.22, WOOD);
      // The comb hums.
      strike(v, t + 0.02, 1570 * pitch, 0.04, METAL);
    },
  },
  'musicbox.land': {
    gain: 0.9,
    build(v, t, { strength, pitch }) {
      const loud = impact(strength);
      strike(v, t, 430 * pitch, 0.4 * loud, WOOD);
      puff(v, t, 'brown', 0.9 * loud, 0.002, 0.06, { type: 'lowpass', from: 420, to: 160 });
      for (const hz of [1240, 1680, 2090]) strike(v, t + v.random(0.01, 0.05), hz * pitch, 0.035 * loud, METAL);
    },
  },
  /** One tooth of the ratchet. */
  'musicbox.wind': {
    gain: 1.5,
    build(v, t, { pitch }) {
      puff(v, t, 'white', 0.55, 0.001, 0.012, { from: 2700 * pitch, Q: 1.6 });
      ping(v, t, 880 * pitch, 0.09, 0.03);
      puff(v, t, 'brown', 0.5, 0.004, 0.05, { from: 300 * pitch, Q: 1.2 });
    },
  },
  /** One tooth of the comb, plucked by a pin; `pitch` 1 is 440 Hz. Under a pillow only the low part of it gets out. */
  'musicbox.note': {
    gain: 0.75,
    build(v, t, { strength, pitch, muffled }) {
      const hertz = 440 * pitch;
      const out = muffled ? v.filter('lowpass', 620, 0.6) : v.gain(1);
      out.connect(v.out);
      const loud = 0.3 * strength * (muffled ? 0.6 : 1);
      for (const [ratio, share, ring] of [[1, 1, 0.75], [2.01, 0.16, 0.4], [6.1, 0.12, 0.07]]) {
        if (hertz * ratio > 12000) continue;
        v.chain(v.osc('sine', hertz * ratio, t, t + 0.002 + ring * 1.6), v.pluck(t, loud * share, 0.002, ring), out);
      }
    },
  },
  /** A finger on the crank: the spring pushes once more against the ratchet, and the comb rings out. */
  'musicbox.stop': {
    gain: 1.1,
    build(v, t, { pitch }) {
      puff(v, t, 'white', 0.4, 0.001, 0.016, { from: 2100 * pitch, Q: 1.6 });
      puff(v, t, 'brown', 0.7, 0.003, 0.05, { type: 'lowpass', from: 420 * pitch, to: 180 });
      for (const hz of [1320, 1760]) strike(v, t + 0.01, hz * pitch, 0.05, METAL);
    },
  },
  /** Let go: it slips a tooth, and turns. */
  'musicbox.go': {
    gain: 1.1,
    build(v, t, { pitch }) {
      for (const at of [0, 0.06]) puff(v, t + at, 'white', 0.45, 0.001, 0.012, { from: 2700 * pitch, Q: 1.6 });
      ping(v, t + 0.06, 880 * pitch, 0.08, 0.04);
    },
  },
  // --- The flashlight: a tin tube with two batteries in it ---
  'flashlight.grab': {
    gain: 0.9,
    build(v, t, { pitch }) {
      strike(v, t, 760 * pitch, 0.16, METAL);
      puff(v, t, 'brown', 0.6, 0.004, 0.05, { type: 'lowpass', from: 500, to: 200 });
      strike(v, t + 0.05, 480 * pitch, 0.08, WOOD); // the batteries shift
    },
  },
  'flashlight.land': {
    gain: 0.9,
    build(v, t, { strength, pitch }) {
      const loud = impact(strength);
      strike(v, t, 640 * pitch, 0.26 * loud, METAL);
      strike(v, t + 0.06, 450 * pitch, 0.14 * loud, WOOD);
      puff(v, t, 'brown', 0.9 * loud, 0.003, 0.07, { type: 'lowpass', from: 420, to: 150 });
    },
  },
  /** Its slide switch: over the bump, and home. */
  'flashlight.on': {
    gain: 1.2,
    build(v, t, { pitch }) {
      puff(v, t, 'white', 0.25, 0.002, 0.012, { from: 1500 * pitch, Q: 1.4 });
      puff(v, t + 0.035, 'white', 0.6, 0.001, 0.014, { from: 2600 * pitch, Q: 1.5 });
      strike(v, t + 0.035, 1150 * pitch, 0.1, WOOD);
    },
  },
  'flashlight.off': {
    gain: 1.2,
    build(v, t, { pitch }) {
      puff(v, t, 'white', 0.5, 0.001, 0.014, { from: 1900 * pitch, Q: 1.5 });
      strike(v, t, 820 * pitch, 0.1, WOOD);
    },
  },
  // --- Shadow puppets on the blanket: Toma does the voices, in a whisper ---
  /** An end of it pushed in under him, and out again when he is lifted. */
  'blanket.tuck': {
    gain: 0.9,
    build(v, t, { pitch }) {
      rustle(v, t, 5, 0.22, 0.9, pitch * 0.6);
      puff(v, t + 0.2, 'brown', 1.1, 0.02, 0.12, { type: 'lowpass', from: 320 * pitch, to: 120 });
    },
  },
  'blanket.loose': { gain: 0.9, build: (v, t, { pitch }) => rustle(v, t, 4, 0.2, 0.9, pitch * 0.7) },
  'blanket.figure': {
    gain: 0.8,
    build(v, t, { pitch }) {
      rustle(v, t, 2, 0.1, 0.9, pitch);
      puff(v, t + 0.04, 'pink', 0.8, 0.01, 0.07, { from: 700 * pitch, to: 1100 * pitch, Q: 1 });
    },
  },
  'blanket.rabbit': {
    gain: 0.8,
    build(v, t, { pitch }) {
      for (const at of [0, 0.08, 0.17]) puff(v, t + at, 'pink', 0.6, 0.008, 0.035, { from: 2300 * pitch, to: 3000 * pitch, Q: 1.8 });
      ping(v, t + 0.17, 1250 * pitch, 0.08, 0.05, { type: 'triangle', from: 0.8, attack: 0.01 });
    },
  },
  'blanket.dog': {
    gain: 0.9,
    build(v, t, { pitch }) {
      for (const [at, hz] of [[0, 250], [0.17, 225]]) {
        ping(v, t + at, hz * pitch, 0.3, 0.07, { type: 'triangle', from: 1.5, attack: 0.008 });
        puff(v, t + at, 'pink', 0.9, 0.006, 0.07, { from: 900 * pitch, to: 420 * pitch, Q: 1 });
      }
    },
  },
  'blanket.cat': {
    gain: 0.8,
    build(v, t, { pitch }) {
      ping(v, t, 620 * pitch, 0.2, 0.22, { type: 'triangle', from: 0.72, attack: 0.05 });
      puff(v, t, 'pink', 0.5, 0.06, 0.24, { from: 1500 * pitch, to: 800 * pitch, Q: 2 });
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
