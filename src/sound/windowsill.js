import { lerp } from '../util/math.js';

/** The effects of the objects of the windowsill (docs/SCENES.md part 4), made with the tools of effects.js, in the same format. */
export const windowEffects = ({ ping, puff, strike, bubble, squeak, impact, WOOD, METAL }) => {
  /** A sheet in the wind: a few quick slaps, then it sails. */
  const flutter = (v, t, pitch) => {
    for (const [at, loud] of [[0, 0.8], [0.055, 0.6], [0.1, 0.7], [0.17, 0.4]]) puff(v, t + at, 'white', loud, 0.006, 0.03, { from: v.random(1500, 2400) * pitch, Q: 1.1 });
    puff(v, t + 0.1, 'pink', 0.4, 0.08, 0.2, { from: 700 * pitch, Q: 0.8 });
  };
  return {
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

    // --- The glass of the window: a wet fingertip that squeaks, and a drop that ends in the frame ---
    'finger.pane': {
      gain: 1.2,
      build(v, t, { strength, pitch }) {
        const hz = v.random(880, 1180) * pitch * lerp(0.9, 1.15, strength);
        ping(v, t, hz, 0.05 + 0.05 * strength, 0.1, { type: 'triangle', from: 0.88, attack: 0.02 });
        puff(v, t, 'pink', lerp(0.25, 0.5, strength), 0.03, 0.09, { from: 1900 * pitch, to: 2500 * pitch, Q: 2 });
      },
    },
    'pane.drop': { gain: 1.9, build: (v, t, { pitch }) => bubble(v, t, v.random(700, 1000) * pitch, 0.1, 0.05) },

    // --- The geranium: fine drops patter on its leaves; and when it stands up again, they rustle and a stem creaks ---
    'plant.mist': {
      gain: 4.5,
      build(v, t, { pitch }) {
        for (let i = 0; i < 7; i++) puff(v, t + 0.06 + 0.035 * i + v.random(0, 0.03), 'pink', v.random(0.35, 0.6), 0.002, 0.02, { from: v.random(900, 1900) * pitch, Q: 2.2 });
      },
    },
    'plant.perk': {
      gain: 1.4,
      build(v, t, { pitch }) {
        for (const at of [0.1, 0.32, 0.5]) puff(v, t + at, 'pink', 0.5, 0.05, 0.12, { from: 1300 * pitch, to: 2300 * pitch, Q: 1.2 });
        [523, 659, 784].forEach((hz, i) => ping(v, t + 0.12 + 0.19 * i, hz * pitch, 0.11, 0.16, { type: 'triangle', from: 0.94, attack: 0.02 }));
      },
    },

    // --- The hand fan: a small motor, three soft blades ---
    'handfan.grab': {
      gain: 0.9,
      build(v, t, { pitch }) {
        ping(v, t, 520 * pitch, 0.18, 0.05);
        puff(v, t + 0.02, 'pink', 0.5, 0.004, 0.05, { from: 1300 * pitch, Q: 1.4 });
      },
    },
    'handfan.land': {
      gain: 0.9,
      build(v, t, { strength, pitch }) {
        const loud = impact(strength);
        puff(v, t, 'brown', 1.1 * loud, 0.003, 0.07, { type: 'lowpass', from: 560 * pitch, to: 180 });
        ping(v, t, 430 * pitch, 0.26 * loud, 0.05);
      },
    },
    'handfan.on': {
      gain: 0.9,
      build(v, t, { pitch }) {
        puff(v, t, 'pink', 1.2, 0.001, 0.02, { from: 2300 * pitch, Q: 2 });
        ping(v, t + 0.02, 62 * pitch, 0.4, 0.5, { type: 'triangle', from: 0.4 });
        puff(v, t + 0.05, 'pink', 0.35, 0.35, 0.3, { from: 300 * pitch, to: 900 * pitch, Q: 0.8 });
      },
    },
    'handfan.off': {
      gain: 0.9,
      build(v, t, { pitch }) {
        puff(v, t, 'pink', 1, 0.001, 0.02, { from: 1700 * pitch, Q: 2 });
        ping(v, t + 0.02, 70 * pitch, 0.35, 0.7, { type: 'triangle', from: 1.6 });
        puff(v, t + 0.02, 'pink', 0.35, 0.02, 0.55, { from: 850 * pitch, to: 240 * pitch, Q: 0.8 });
      },
    },
    /** While it runs, over and over, one into the other: soft in and soft out. */
    'handfan.hum': {
      gain: 0.5,
      build(v, t, { strength }) {
        puff(v, t, 'pink', lerp(0.2, 0.62, strength), 0.13, 0.22, { from: lerp(360, 820, strength), Q: 0.6 });
        ping(v, t, lerp(60, 98, strength), 0.24 * strength, 0.24, { type: 'triangle', attack: 0.12 });
      },
    },
    // --- What its wind lifts ---
    'paper.flutter': { gain: 1, build: (v, t, { pitch }) => flutter(v, t, pitch) },
    'photo.flutter': { gain: 1, build: (v, t, { pitch }) => flutter(v, t, pitch * 0.8) },

    // --- The magnifying glass: glass in a brass ring ---
    'magnifier.grab': {
      gain: 0.9,
      build(v, t, { pitch }) {
        ping(v, t, 1650 * pitch, 0.12, 0.09);
        ping(v, t, 2480 * pitch, 0.05, 0.05);
        puff(v, t, 'pink', 0.4, 0.004, 0.04, { from: 1500 * pitch, Q: 1.2 });
      },
    },
    'magnifier.land': {
      gain: 0.9,
      build(v, t, { strength, pitch }) {
        const loud = impact(strength);
        puff(v, t, 'brown', 0.9 * loud, 0.003, 0.05, { type: 'lowpass', from: 700 * pitch, to: 220 });
        strike(v, t, 1180 * pitch, 0.2 * loud, METAL);
      },
    },
    /** Somebody looks back: two small notes that ask. */
    'magnifier.found': {
      gain: 2.2,
      build(v, t, { pitch }) {
        squeak(v, t, { hertz: 1150 * pitch, seconds: 0.07, loud: 0.25, bend: 1.3 });
        squeak(v, t + 0.13, { hertz: 1420 * pitch, seconds: 0.1, loud: 0.22, bend: 1.45 });
      },
    },
    /** Paper under the hot spot, over and over: a hiss with crackles in it. */
    'magnifier.sizzle': {
      gain: 2.6,
      build(v, t) {
        puff(v, t, 'white', 0.3, 0.05, 0.16, { from: 4600, to: 3600, Q: 0.7 });
        for (let i = 0; i < 3; i++) puff(v, t + v.random(0, 0.16), 'white', v.random(0.25, 0.6), 0.001, 0.008, { from: v.random(1800, 3600), Q: 2 });
      },
    },
    /** Too hot. */
    'gotchii.burn': {
      gain: 0.9,
      build(v, t, { pitch, rough, muffled }) {
        squeak(v, t, { hertz: 700 * pitch, seconds: 0.13, loud: 0.5, bend: 1.9, rough, muffled });
        puff(v, t + 0.12, 'pink', 0.5, 0.01, 0.12, { from: 1500 * pitch, to: 600 * pitch, Q: 0.8 });
      },
    },

    // --- The snow globe: thick glass full of water, on a wooden foot ---
    'globe.grab': {
      gain: 0.9,
      build(v, t, { pitch }) {
        ping(v, t, 940 * pitch, 0.16, 0.09);
        bubble(v, t + 0.06, 360 * pitch, 0.14, 0.09);
      },
    },
    'globe.spread': {
      gain: 0.9,
      build(v, t, { pitch }) {
        ping(v, t, 860 * pitch, 0.14, 0.08);
        ping(v, t + 0.05, 1010 * pitch, 0.12, 0.08);
      },
    },
    'globe.land': {
      gain: 0.9,
      build(v, t, { strength, pitch }) {
        const loud = impact(strength);
        strike(v, t, 210 * pitch, 0.6 * loud, WOOD);
        ping(v, t, 920 * pitch, 0.14 * loud, 0.12);
        bubble(v, t + 0.08, 320 * pitch, 0.1 * loud, 0.08);
      },
    },
    /** Water thrown from side to side, and what swims in it against the glass. */
    'globe.shake': {
      gain: 0.9,
      build(v, t, { pitch }) {
        puff(v, t, 'pink', 0.7, 0.03, 0.14, { from: 480 * pitch, to: 1100 * pitch, Q: 1.1 });
        bubble(v, t + 0.05, v.random(300, 460) * pitch, 0.14, 0.07);
        for (let i = 0; i < 4; i++) ping(v, t + v.random(0, 0.14), v.random(2600, 4200), 0.05, 0.03);
      },
    },
    /** One note now and then while the snow comes down, as from very far away. */
    'globe.chime': {
      gain: 0.9,
      build(v, t) {
        const hertz = 1046.5 * 2 ** ([0, 2, 4, 7, 9, 12][Math.floor(v.random(0, 5.99))] / 12);
        ping(v, t, hertz, 0.11, 0.9, { attack: 0.01 });
        ping(v, t, hertz * 2.76, 0.025, 0.3);
      },
    },
  };
};
