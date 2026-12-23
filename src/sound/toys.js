import { lerp } from '../util/math.js';

/** The effects of the toys (docs/SCENES.md, the rug by the door), made with the tools of effects.js, in the same format. */
export const toyEffects = ({ ping, puff, strike, bubble, squeak, squish, impact, WOOD }) => {
  /** Rubber on wood: the slap, the air inside ringing up. */
  function boing(v, t, loud, pitch) {
    puff(v, t, 'brown', 1.3 * loud, 0.002, 0.06, { type: 'lowpass', from: 520 * pitch, to: 170 });
    ping(v, t, 185 * pitch, 0.5 * loud, 0.11, { from: 0.72 });
    ping(v, t + 0.004, 640 * pitch, 0.1 * loud, 0.05, { from: 0.85 });
  }

  /** A hollow plastic shell, and the loose buttons in it. */
  function clack(v, t, loud, pitch) {
    puff(v, t, 'brown', 0.9 * loud, 0.001, 0.04, { type: 'lowpass', from: 900 * pitch, to: 300 });
    ping(v, t, 390 * pitch, 0.22 * loud, 0.05);
    for (const at of [0.03, 0.055]) ping(v, t + at, v.random(1100, 1500) * pitch, 0.07 * loud, 0.02);
  }

  /** A sheet that bends: `parts` crackles, one after the other. */
  function rustle(v, t, parts, loud, pitch) {
    for (let i = 0; i < parts; i++) puff(v, t + i * 0.045 + v.random(0, 0.02), 'pink', loud * v.random(0.5, 1), 0.008, 0.05, { from: v.random(2200, 3600) * pitch, to: 2000 * pitch, Q: 0.9 });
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
    /** Under the door, on the bare boards of the hallway: it rolls away, duller and duller, and meets the wall out there. */
    'ball.under': {
      gain: 1.1,
      build(v, t, { pitch }) {
        for (let i = 0; i < 7; i++) puff(v, t + i * 0.11, 'brown', 1.3 * 0.78 ** i, 0.05, 0.16, { from: (230 - i * 16) * pitch, to: (180 - i * 12) * pitch, Q: 1.2 });
        strike(v, t + 0.86, 240 * pitch, 0.16, WOOD);
        puff(v, t + 0.86, 'brown', 0.6, 0.004, 0.1, { type: 'lowpass', from: 300 * pitch, to: 120 });
      },
    },
    /** A foot sends it back: a dull push, then it comes nearer over the boards. */
    'ball.back': {
      gain: 1.1,
      build(v, t, { pitch }) {
        puff(v, t, 'brown', 0.9, 0.005, 0.12, { type: 'lowpass', from: 420 * pitch, to: 130 });
        ping(v, t + 0.01, 190 * pitch, 0.16, 0.08, { from: 1.3 });
        for (let i = 0; i < 4; i++) puff(v, t + 0.1 + i * 0.1, 'brown', 0.6 + 0.2 * i, 0.05, 0.15, { from: (170 + i * 18) * pitch, to: (150 + i * 14) * pitch, Q: 1.2 });
      },
    },
    // --- The markers and the paper ---
    'markers.grab': {
      gain: 1.1,
      build(v, t, { pitch }) {
        for (const [at, hz] of [[0, 1500], [0.03, 1900], [0.05, 1350]]) {
          ping(v, t + at, hz * pitch, 0.09, 0.025);
          puff(v, t + at, 'pink', 0.35, 0.002, 0.02, { from: 2200 * pitch, Q: 1.5 });
        }
      },
    },
    'markers.land': {
      gain: 0.9,
      build(v, t, { strength, pitch }) {
        const loud = impact(strength);
        strike(v, t, 760 * pitch, 0.3 * loud, WOOD);
        for (const at of [0.035, 0.075]) ping(v, t + at, v.random(1200, 1700) * pitch, 0.08 * loud, 0.03);
      },
    },
    /** One cap on, the next one off. */
    'markers.cap': {
      gain: 0.9,
      build(v, t, { pitch }) {
        puff(v, t, 'pink', 0.8, 0.001, 0.015, { from: 2600 * pitch, Q: 2 });
        ping(v, t, 1250 * pitch, 0.14, 0.03);
        puff(v, t + 0.13, 'pink', 0.6, 0.004, 0.03, { from: 1500 * pitch, to: 2600 * pitch, Q: 2 });
        ping(v, t + 0.14, 820 * pitch, 0.2, 0.05, { from: 0.7 });
      },
    },
    /** One bit of a line: felt on dry paper, with its little squeak. */
    'markers.paper': {
      gain: 1.6,
      build(v, t, { strength, pitch }) {
        puff(v, t, 'pink', lerp(0.35, 0.8, strength), 0.03, 0.08, { from: 3000 * pitch, to: 2500 * pitch, Q: 1.3 });
        ping(v, t + 0.01, v.random(1500, 1900) * pitch, 0.025 * strength, 0.06, { from: 0.94 });
      },
    },
    /** The same on skin: duller, and it drags. */
    'markers.skin': {
      gain: 1.3,
      build(v, t, { strength, pitch }) {
        puff(v, t, 'pink', lerp(0.5, 1, strength), 0.03, 0.09, { from: 1300 * pitch, to: 1000 * pitch, Q: 1.4 });
        ping(v, t + 0.01, v.random(700, 900) * pitch, 0.04 * strength, 0.07, { from: 0.9 });
      },
    },
    'paper.grab': { gain: 1.5, build: (v, t, { pitch }) => rustle(v, t, 3, 0.7, pitch) },
    'paper.land': { gain: 1.4, build: (v, t, { strength, pitch }) => rustle(v, t, 2, lerp(0.6, 1, strength), pitch * 0.8) },
    'paper.sheet': { gain: 0.9, build: (v, t, { pitch }) => rustle(v, t, 7, 0.9, pitch) },
    // --- The game controllers: hollow plastic. His is a little higher, and cracked. ---
    ...Object.fromEntries([['controller', 1], ['controller-2', 1.22]].flatMap(([id, own]) => [
      [`${id}.grab`, { gain: 1.4, build: (v, t, { pitch }) => clack(v, t, 0.7, pitch * own) }],
      [`${id}.land`, { gain: 0.9, build: (v, t, { strength, pitch }) => clack(v, t, impact(strength), pitch * own * 0.85) }],
      [`${id}.press`, {
        gain: 1.6,
        build(v, t, { pitch }) {
          // Down, and up again.
          puff(v, t, 'pink', 0.6, 0.001, 0.014, { from: 2100 * pitch * own, Q: 1.8 });
          ping(v, t, 540 * pitch * own, 0.12, 0.025);
          puff(v, t + 0.07, 'pink', 0.3, 0.001, 0.012, { from: 2900 * pitch * own, Q: 1.8 });
        },
      }],
    ])),
    // --- The instant camera and its photos ---
    'camera.grab': { gain: 0.9, build: (v, t, { pitch }) => clack(v, t, 0.9, pitch * 0.7) },
    'camera.land': {
      gain: 0.9,
      build(v, t, { strength, pitch }) {
        clack(v, t, impact(strength) * 1.1, pitch * 0.6);
        strike(v, t, 330 * pitch, 0.2 * impact(strength), WOOD);
      },
    },
    /** The button, the blades open and shut, and the flash goes with a dull pop. */
    'camera.shutter': {
      gain: 1.2,
      build(v, t, { pitch }) {
        for (const [at, hz, loud] of [[0, 1700, 0.5], [0.03, 2900, 0.9], [0.075, 2300, 0.8]]) puff(v, t + at, 'white', loud, 0.001, 0.014, { from: hz * pitch, Q: 1.6 });
        ping(v, t + 0.03, 820 * pitch, 0.16, 0.04);
        puff(v, t + 0.032, 'brown', 1.1, 0.002, 0.07, { type: 'lowpass', from: 700 * pitch, to: 160 });
        // It charges again: a whine too high to be sure of.
        ping(v, t + 0.12, 5200 * pitch, 0.018, 0.7, { from: 0.6, attack: 0.15 });
      },
    },
    /** A small motor with worn gears, the card sliding out between two rollers, and the stop. */
    'camera.eject': {
      gain: 1,
      build(v, t, { pitch }) {
        const long = 1.05;
        for (let i = 0; i < 26; i++) {
          const at = t + (i / 26) * long;
          const hz = 148 * pitch * (i < 3 ? 0.8 + i * 0.07 : 1 + 0.03 * Math.sin(i * 2.1));
          ping(v, at, hz, 0.2, 0.05, { type: 'triangle', attack: 0.012 });
          ping(v, at, hz * 6.1, 0.035, 0.03, { type: 'triangle', attack: 0.008 });
        }
        for (let i = 0; i < 9; i++) puff(v, t + 0.08 + i * 0.1, 'pink', 0.3, 0.05, 0.09, { from: (2300 + 90 * i) * pitch, to: 2700 * pitch, Q: 0.9 });
        puff(v, t + long, 'pink', 0.8, 0.001, 0.02, { from: 1500 * pitch, Q: 1.6 });
        ping(v, t + long, 420 * pitch, 0.18, 0.05);
      },
    },
    /** No film: the button, and nothing behind it. */
    'camera.empty': {
      gain: 1.6,
      build(v, t, { pitch }) {
        puff(v, t, 'white', 0.6, 0.001, 0.012, { from: 1700 * pitch, Q: 1.6 });
        ping(v, t + 0.01, 300 * pitch, 0.14, 0.04);
      },
    },
    'photo.grab': {
      gain: 1.9,
      build(v, t, { pitch }) {
        puff(v, t, 'pink', 0.6, 0.004, 0.04, { from: 2400 * pitch, to: 1500 * pitch, Q: 1 });
        ping(v, t + 0.02, 640 * pitch, 0.07, 0.04);
      },
    },
    'photo.land': {
      gain: 0.8,
      build(v, t, { strength, pitch }) {
        puff(v, t, 'pink', 0.7 * impact(strength), 0.002, 0.03, { from: 1500 * pitch, to: 900 * pitch, Q: 1 });
        strike(v, t, 620 * pitch, 0.12 * impact(strength), WOOD);
      },
    },
    /** A stiff card through the air, there and back. */
    'photo.shake': {
      gain: 0.9,
      build(v, t, { pitch }) {
        for (let i = 0; i < 4; i++) {
          puff(v, t + i * 0.09, 'pink', 0.55, 0.03, 0.05, { from: (i % 2 ? 900 : 1300) * pitch, to: 700 * pitch, Q: 0.9 });
          ping(v, t + i * 0.09 + 0.03, 260 * pitch, 0.06, 0.04, { from: 1.3 });
        }
      },
    },
    /** Torn across, and the halves let go. */
    'photo.tear': {
      gain: 1.5,
      build(v, t, { pitch }) {
        for (let i = 0; i < 12; i++) puff(v, t + i * 0.028, 'white', 0.35 + 0.03 * i, 0.002, 0.03, { from: (1500 + 160 * i) * pitch, Q: 1.3 });
        rustle(v, t + 0.38, 2, 0.5, pitch);
      },
    },
    /** Stuck on the mirror: a dull pat on the glass, the leaf of the wardrobe behind it, and a thumb along the tape. */
    'photo.stick': {
      gain: 1.6,
      build(v, t, { pitch }) {
        puff(v, t, 'brown', 0.9, 0.002, 0.06, { type: 'lowpass', from: 620 * pitch, to: 200 });
        ping(v, t + 0.004, 1380 * pitch, 0.07, 0.09, { from: 0.97 });
        ping(v, t + 0.01, 176 * pitch, 0.16, 0.1);
        puff(v, t + 0.12, 'pink', 0.5, 0.04, 0.11, { from: 1500 * pitch, to: 2600 * pitch, Q: 1.4 });
      },
    },
    /** Off the glass again: the tape lets go, faster and faster. */
    'photo.peel': {
      gain: 1.6,
      build(v, t, { pitch }) {
        for (let i = 0; i < 9; i++) puff(v, t + 0.2 * Math.sqrt(i / 9), 'white', 0.22 + 0.04 * i, 0.001, 0.022, { from: (1300 + 210 * i) * pitch, Q: 1.8 });
        ping(v, t + 0.2, 900 * pitch, 0.08, 0.03, { from: 0.7 });
      },
    },
    'markers.photo': {
      gain: 2,
      build(v, t, { strength, pitch }) {
        puff(v, t, 'pink', lerp(0.3, 0.7, strength), 0.03, 0.08, { from: 2100 * pitch, to: 1700 * pitch, Q: 1.6 });
        ping(v, t + 0.01, v.random(1900, 2400) * pitch, 0.04 * strength, 0.06, { from: 0.92 });
      },
    },
    // --- What he thinks of it ---
    /** A marker on him: a small breath through the nose, up and down. */
    'gotchii.tickle': {
      gain: 0.8,
      build(v, t, { pitch, rough, muffled }) {
        for (const [at, hz] of [[0, 620], [0.12, 700], [0.23, 640]]) squeak(v, t + at, { hertz: hz * pitch, seconds: 0.05, loud: 0.22, bend: 1.2, rough, muffled });
      },
    },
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
