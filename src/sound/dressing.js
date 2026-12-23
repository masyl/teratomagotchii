import { lerp } from '../util/math.js';

/** The effects of what is at home at the wardrobe mirror besides the camera (docs/SCENES.md part 4), made with the tools of effects.js, in the same format. */
export const dressingEffects = ({ ping, puff, strike, rustle, squeak, squish, impact, WOOD, METAL }) => ({
  // --- The wool hat: thick knitted wool ---
  'hat.grab': {
    gain: 1.3,
    build(v, t, { pitch }) {
      rustle(v, t, 3, 0.12, 0.6, pitch * 0.55);
      puff(v, t, 'brown', 0.7, 0.03, 0.1, { type: 'lowpass', from: 380 * pitch, to: 170 });
    },
  },
  /** Pulled open between two hands: the stitches creak. */
  'hat.spread': {
    gain: 1.3,
    build(v, t, { pitch }) {
      for (let i = 0; i < 6; i++) puff(v, t + i * 0.035, 'pink', 0.95, 0.004, 0.02, { from: lerp(700, 1300, i / 5) * pitch, Q: 3 });
      puff(v, t, 'pink', 0.8, 0.09, 0.14, { from: 500 * pitch, to: 850 * pitch, Q: 0.9 });
    },
  },
  'hat.land': {
    gain: 1.5,
    build(v, t, { strength, pitch }) {
      const loud = impact(strength);
      puff(v, t, 'brown', 2.2 * loud, 0.008, 0.1, { type: 'lowpass', from: 340 * pitch, to: 110 });
      puff(v, t + 0.01, 'pink', 0.8 * loud, 0.01, 0.08, { from: 800 * pitch, to: 450 * pitch });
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
  // --- The sock: thinner wool, and elastic at the top ---
  'sock.grab': { gain: 1.4, build: (v, t, { pitch }) => rustle(v, t, 3, 0.12, 0.7, pitch * 0.85) },
  'sock.land': {
    gain: 1.4,
    build(v, t, { strength, pitch }) {
      const loud = impact(strength);
      puff(v, t, 'brown', 1.6 * loud, 0.006, 0.07, { type: 'lowpass', from: 380 * pitch, to: 140 });
      puff(v, t + 0.01, 'pink', 1.1 * loud, 0.01, 0.07, { from: 1200 * pitch, to: 600 * pitch });
    },
  },
  /** Over his head and all the way down; his eyes come out of the hole, one after the other. */
  'sock.on': {
    gain: 0.95,
    build(v, t, { pitch }) {
      puff(v, t, 'pink', 0.8, 0.12, 0.2, { from: 700 * pitch, to: 1600 * pitch, Q: 0.9 });
      [0.3, 0.42].forEach((at, i) => ping(v, t + at, (380 + 90 * i) * pitch, 0.26, 0.05, { from: 0.5 }));
    },
  },
  /** Into it, feet first if he had any. */
  'sock.tuck': {
    gain: 0.95,
    build(v, t, { pitch }) {
      puff(v, t, 'pink', 0.8, 0.14, 0.26, { from: 1200 * pitch, to: 420 * pitch, Q: 0.8 });
      puff(v, t + 0.34, 'brown', 1.1, 0.01, 0.12, { type: 'lowpass', from: 340 * pitch, to: 110 });
    },
  },
  /** Pulled over a hand; off it. */
  'sock.puppet': {
    gain: 0.95,
    build(v, t, { pitch }) {
      puff(v, t, 'pink', 0.8, 0.1, 0.2, { from: 600 * pitch, to: 1500 * pitch, Q: 0.9 });
      ping(v, t + 0.26, 340 * pitch, 0.24, 0.05, { from: 0.5 });
    },
  },
  'sock.bare': { gain: 0.9, build: (v, t, { pitch }) => puff(v, t, 'pink', 0.8, 0.08, 0.16, { from: 700 * pitch, to: 1900 * pitch, Q: 0.9 }) },
  /** The puppet: one syllable, Toma through his teeth, high; and a nibble at him. */
  'sock.say': {
    gain: 0.8,
    build(v, t, { pitch }) {
      const hz = v.random(250, 420) * pitch;
      ping(v, t, hz, 0.34, 0.09, { type: 'triangle', from: v.random(0.8, 1.35), attack: 0.012 });
      puff(v, t, 'pink', 0.7, 0.01, 0.08, { from: hz * 3.2, to: hz * v.random(4, 6.5), Q: 2.5 });
    },
  },
  'sock.nibble': {
    gain: 0.8,
    build(v, t, { pitch }) {
      for (const at of [0, 0.07, 0.14]) puff(v, t + at, 'pink', 1.5, 0.006, 0.035, { from: 900 * pitch, to: 500 * pitch, Q: 1.4 });
    },
  },
  'sock.off': {
    gain: 0.9,
    build(v, t, { pitch }) {
      puff(v, t, 'pink', 0.7, 0.1, 0.16, { from: 600 * pitch, to: 2100 * pitch, Q: 0.9 });
      ping(v, t + 0.2, 300 * pitch, 0.22, 0.05, { from: 0.5 }); // the elastic
    },
  },
  // --- The comb: hard thin plastic ---
  'comb.grab': { gain: 0.8, build: (v, t, { pitch }) => [0, 0.03, 0.055].forEach((at, i) => ping(v, t + at, (1500 + 260 * i) * pitch, 0.22, 0.02)) },
  'comb.land': {
    gain: 1.1,
    build(v, t, { strength, pitch }) {
      const loud = impact(strength);
      strike(v, t, 1150 * pitch, 0.3 * loud, WOOD);
      strike(v, t + 0.045 + 0.03 * strength, 1320 * pitch, 0.18 * loud, WOOD);
    },
  },
  /** A thumb down the teeth. */
  'comb.style': {
    gain: 0.8,
    build(v, t, { pitch }) {
      for (let i = 0; i < 11; i++) ping(v, t + i * 0.021, (820 + 95 * i) * pitch, 0.2, 0.016);
    },
  },
  /** One stroke of it through combed hair. */
  'gotchii.comb': {
    gain: 1.4,
    build(v, t, { strength, pitch }) {
      const loud = lerp(0.4, 1, strength);
      puff(v, t, 'white', 1.2 * loud, 0.04, 0.13, { from: 4300 * pitch, Q: 0.9 });
      for (let i = 0; i < 9; i++) puff(v, t + i * 0.013 + v.random(0, 0.006), 'white', 2.6 * loud * v.random(0.5, 1), 0.001, 0.008, { from: v.random(4200, 6800) * pitch, Q: 3 });
    },
  },
  /** It catches: the teeth slip one by one, and he says so. */
  'gotchii.snag': {
    gain: 0.85,
    build(v, t, { pitch, rough, muffled }) {
      for (let i = 0; i < 4; i++) ping(v, t + i * 0.024, (640 - 60 * i) * pitch, 0.3, 0.018);
      squeak(v, t + 0.09, { hertz: 700 * pitch, seconds: 0.1, loud: 0.5, bend: 1.6, rough, muffled });
    },
  },
  // --- The scissors ---
  'scissors.grab': {
    gain: 0.8,
    build(v, t, { pitch }) {
      strike(v, t, 2100 * pitch, 0.2, METAL);
      strike(v, t + 0.05, 1500 * pitch, 0.14, WOOD);
    },
  },
  'scissors.land': {
    gain: 0.8,
    build(v, t, { strength, pitch }) {
      const loud = impact(strength);
      strike(v, t, 1700 * pitch, 0.22 * loud, METAL);
      strike(v, t + 0.04, 900 * pitch, 0.25 * loud, WOOD);
    },
  },
  /** Two blades along each other, and shut. */
  'scissors.snip': {
    gain: 0.9,
    build(v, t, { pitch }) {
      puff(v, t, 'white', 0.8, 0.05, 0.03, { from: 3200 * pitch, to: 6200 * pitch, Q: 2 });
      strike(v, t + 0.075, 3100 * pitch, 0.16, METAL);
      puff(v, t + 0.075, 'white', 0.8, 0.001, 0.02, { from: 4800 * pitch, Q: 1.2 });
    },
  },
  /** Through thick wool. */
  'hat.cut': {
    gain: 0.9,
    build(v, t, { pitch }) {
      for (const at of [0, 0.16]) puff(v, t + at, 'pink', 1.3, 0.05, 0.05, { from: 900 * pitch, to: 2400 * pitch, Q: 1.4 });
    },
  },
  /** Wiped off the table. */
  'tufts.sweep': { gain: 1.5, build: (v, t, { pitch }) => puff(v, t, 'pink', 0.9, 0.05, 0.1, { from: 1500 * pitch, to: 2600 * pitch, Q: 0.8 }) },
  // --- What he does in them ---
  /** The dark comes: a breath in, and it stays in. */
  'gotchii.freeze': {
    gain: 1.4,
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
