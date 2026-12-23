import { lerp } from '../util/math.js';

/**
 * The short sounds of things (ARCHITECTURE §11), by name: `build(v, t, { strength, pitch })` with the
 * tools of voice.js. strength: 0..1, how hard. pitch: a factor around 1, another one each time.
 * `gain` balances their loudness against each other and against the ambiences.
 */

// --- What they are made of ---

/** A tone that dies away over `ring` s; its pitch starts at `from` times its own. */
function ping(v, t, hertz, loud, ring, { type = 'sine', from = 1, attack = 0.001 } = {}) {
  const tone = v.osc(type, hertz, t, t + attack + ring * 1.6);
  if (from !== 1) {
    tone.frequency.setValueAtTime(hertz * from, t);
    tone.frequency.exponentialRampToValueAtTime(hertz, t + attack + ring * 0.6);
  }
  v.chain(tone, v.pluck(t, loud, attack, ring), v.out);
}

/** A thing that rings when it is struck: one ping per [ratio, loud, ring]. */
const strike = (v, t, hertz, loud, partials) => partials.forEach(([ratio, share, ring]) => ping(v, t, hertz * ratio, loud * share, ring));

/** A breath of noise through a filter whose frequency goes from `from` to `to`. */
function puff(v, t, colour, loud, attack, decay, { type = 'bandpass', from, to = from, Q = 0.8 }) {
  const filter = v.filter(type, from, Q);
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
  v.chain(v.noise(colour, t, t + attack + decay * 1.6), filter, v.pluck(t, loud, attack, decay), v.out);
}

/** A bubble of water or air that closes: a short tone going up. */
const bubble = (v, t, hertz, loud, ring) => ping(v, t, hertz, loud, ring, { from: 0.55, attack: 0.004 });

/** Folds of cloth sliding over each other: `count` soft rustles over `seconds`. */
function rustle(v, t, count, seconds, loud, pitch) {
  for (let i = 0; i < count; i++) {
    const from = v.random(1600, 3400) * pitch;
    puff(v, t + (i / count) * seconds + v.random(0, 0.03), 'pink', loud * v.random(0.5, 1), v.random(0.02, 0.05), v.random(0.1, 0.2), { from, to: from * v.random(0.6, 1.3), Q: 0.6 });
  }
}

/** Water that swings in a basin: `loud` 0..1. */
function slosh(v, t, loud, pitch) {
  puff(v, t, 'pink', 1.1 * loud, 0.12, 0.5, { from: 380 * pitch, to: 900 * pitch, Q: 1.2 });
  puff(v, t + v.random(0.28, 0.4), 'pink', 0.6 * loud, 0.14, 0.45, { from: 850 * pitch, to: 420 * pitch, Q: 1.2 });
  for (let i = 0; i < 4; i++) bubble(v, t + v.random(0.05, 0.7), v.random(350, 900) * pitch, 0.12 * loud * v.random(0.4, 1), v.random(0.04, 0.09));
}

/** Drops that fall one after the other into water, fewer and fainter over `seconds`. */
function drops(v, t, count, seconds, loud, pitch) {
  for (let i = 0; i < count; i++) {
    const at = (i / count) ** 1.6 * seconds + v.random(0, 0.06);
    bubble(v, t + at, v.random(750, 1700) * pitch, loud * lerp(1, 0.35, i / count) * v.random(0.6, 1), v.random(0.03, 0.06));
  }
}

/** Mush pushed around: thick, wet, low. */
function squelch(v, t, loud, pitch) {
  puff(v, t, 'pink', loud, 0.03, 0.12, { from: 420 * pitch, to: 1100 * pitch, Q: 2.5 });
  puff(v, t + 0.11, 'pink', 0.7 * loud, 0.03, 0.14, { from: 1000 * pitch, to: 350 * pitch, Q: 2.5 });
  bubble(v, t + v.random(0.08, 0.16), 300 * pitch, 0.2 * loud, 0.06);
}

/** Wet flesh giving way. */
function squish(v, t, loud, pitch) {
  puff(v, t, 'pink', loud, 0.02, 0.16, { from: 900 * pitch, to: 260 * pitch, Q: 1.6 });
  bubble(v, t + 0.03, 240 * pitch, loud * 0.25, 0.08);
}

/** A little voice, or air pressed out of a body: a buzz that bends up and falls back, through a small mouth. */
function squeak(v, t, { hertz, seconds, loud }) {
  const end = t + seconds * 2.2;
  const cords = v.osc('sawtooth', hertz, t, end);
  cords.frequency.setValueAtTime(hertz * 0.8, t);
  cords.frequency.linearRampToValueAtTime(hertz * 1.25, t + seconds * 0.35);
  cords.frequency.exponentialRampToValueAtTime(hertz * 0.75, t + seconds * 1.3);
  const body = v.pluck(t, loud, seconds * 0.25, seconds);
  cords.connect(body);
  for (const [formant, Q, share] of [[950, 4, 1], [2300, 6, 0.4]]) v.chain(body, v.filter('bandpass', formant, Q), v.gain(share), v.out);
}

/** How loud a landing is, from a thing laid down to one dropped. */
const impact = (strength) => lerp(0.45, 1.25, strength);

// --- The sounds ---

const METAL = [[1, 1, 0.32], [2.76, 0.6, 0.2], [5.4, 0.3, 0.1]];
const ENAMEL = [[1, 1, 0.16], [2.31, 0.55, 0.11], [3.9, 0.25, 0.06]];
const HOLLOW = [[1, 1, 0.3], [1.59, 0.6, 0.22], [2.92, 0.3, 0.12]];
const WOOD = [[1, 1, 0.045], [1.62, 0.6, 0.03], [2.7, 0.35, 0.02]];

export const EFFECTS = {
  'sponge.grab': {
    gain: 1.3,
    build(v, t, { pitch }) {
      puff(v, t, 'pink', 1, 0.05, 0.16, { from: 1300 * pitch, to: 420 * pitch });
      for (let i = 0; i < 3; i++) bubble(v, t + v.random(0.03, 0.14), v.random(260, 520) * pitch, 0.08, 0.05);
    },
  },
  'sponge.land': {
    gain: 1.3,
    build(v, t, { strength, pitch }) {
      const loud = impact(strength);
      puff(v, t, 'brown', 1.6 * loud, 0.006, 0.09, { type: 'lowpass', from: 420 * pitch, to: 160 });
      puff(v, t + 0.015, 'pink', 0.8 * loud, 0.03, 0.14, { from: 600 * pitch, to: 1100 * pitch });
    },
  },
  'sponge.dip': {
    gain: 0.9,
    build(v, t, { strength, pitch }) {
      const loud = impact(strength);
      // The slap on the water, the spray, then what falls back.
      puff(v, t, 'brown', 1.2 * loud, 0.006, 0.1, { type: 'lowpass', from: 600 * pitch, to: 180 });
      puff(v, t + 0.01, 'white', 0.4 * loud, 0.02, 0.22, { from: 2600 * pitch, to: 900 * pitch, Q: 0.6 });
      slosh(v, t + 0.06, 0.7 * loud, pitch);
      drops(v, t + 0.18, 5, 0.5, 0.14 * loud, pitch);
    },
  },
  'sponge.lift': {
    gain: 0.9,
    build(v, t, { pitch }) {
      puff(v, t, 'pink', 0.6, 0.06, 0.25, { from: 700 * pitch, to: 1500 * pitch, Q: 1 });
      drops(v, t + 0.08, 9, 1.1, 0.2, pitch);
    },
  },
  'towel.grab': { gain: 1.1, build: (v, t, { pitch }) => rustle(v, t, 5, 0.26, 1, pitch) },
  'towel.land': {
    gain: 1,
    build(v, t, { strength, pitch }) {
      const loud = impact(strength);
      puff(v, t, 'brown', 1.2 * loud, 0.012, 0.12, { type: 'lowpass', from: 300 * pitch, to: 120 });
      rustle(v, t + 0.01, 3, 0.12, 0.8 * loud, pitch * 0.8);
    },
  },
  'brush.grab': {
    gain: 0.5,
    build(v, t, { pitch }) {
      strike(v, t, 1050 * pitch, 0.3, WOOD);
      strike(v, t + v.random(0.05, 0.08), 1250 * pitch, 0.18, WOOD);
      puff(v, t + 0.02, 'white', 0.25, 0.01, 0.06, { from: 4200 * pitch });
    },
  },
  'brush.land': {
    gain: 0.75,
    build(v, t, { strength, pitch }) {
      const loud = impact(strength);
      strike(v, t, 780 * pitch, 0.45 * loud, WOOD);
      strike(v, t + 0.06 + 0.05 * strength, 900 * pitch, 0.22 * loud, WOOD);
      puff(v, t, 'brown', 0.8 * loud, 0.002, 0.05, { type: 'lowpass', from: 500, to: 200 });
    },
  },
  'spoon.grab': { gain: 0.45, build: (v, t, { pitch }) => strike(v, t, 2300 * pitch, 0.22, METAL) },
  'spoon.land': {
    gain: 0.6,
    build(v, t, { strength, pitch }) {
      const loud = impact(strength);
      // It rattles to rest: three knocks, closer and fainter.
      let at = t;
      for (const share of [1, 0.5, 0.25]) {
        strike(v, at, 1950 * pitch * v.random(0.96, 1.04), 0.3 * loud * share, METAL);
        at += (0.05 + 0.06 * strength) * (0.4 + share);
      }
    },
  },
  'spoon.dip': {
    gain: 0.7,
    build(v, t, { strength, pitch }) {
      // The spoon against the bowl, then into the mush.
      strike(v, t, 2100 * pitch, 0.18 * impact(strength), METAL);
      strike(v, t + 0.004, 690 * pitch, 0.2 * impact(strength), ENAMEL);
      squelch(v, t + 0.06, 1.1, pitch);
    },
  },
  'spoon.lift': {
    gain: 0.7,
    build(v, t, { pitch }) {
      squelch(v, t, 0.8, pitch * 1.15);
      bubble(v, t + 0.2, 260 * pitch, 0.3, 0.07);
      strike(v, t + v.random(0.1, 0.16), 2250 * pitch, 0.06, METAL);
    },
  },
  'bowl.grab': { gain: 0.6, build: (v, t, { pitch }) => strike(v, t, 720 * pitch, 0.28, ENAMEL) },
  'bowl.land': {
    gain: 0.8,
    build(v, t, { strength, pitch }) {
      const loud = impact(strength);
      strike(v, t, 610 * pitch, 0.4 * loud, ENAMEL);
      strike(v, t + 0.05 + 0.03 * strength, 640 * pitch, 0.18 * loud, ENAMEL);
      puff(v, t, 'brown', 1 * loud, 0.002, 0.06, { type: 'lowpass', from: 400, to: 160 });
    },
  },
  'basin.grab': {
    gain: 0.75,
    build(v, t, { pitch }) {
      strike(v, t, 230 * pitch, 0.35, HOLLOW);
      slosh(v, t + 0.05, 0.7, pitch);
    },
  },
  'basin.land': {
    gain: 0.9,
    build(v, t, { strength, pitch }) {
      const loud = impact(strength);
      strike(v, t, 185 * pitch, 0.55 * loud, HOLLOW);
      puff(v, t, 'brown', 1.4 * loud, 0.003, 0.1, { type: 'lowpass', from: 260, to: 90 });
      slosh(v, t + 0.04, 0.9 * loud, pitch);
    },
  },
  'gotchii.grab': {
    gain: 0.9,
    build(v, t, { pitch }) {
      squish(v, t, 0.9, pitch);
      squeak(v, t + 0.05, { hertz: 520 * pitch, seconds: 0.14, loud: 0.5 });
    },
  },
  'gotchii.land': {
    gain: 0.8,
    build(v, t, { strength, pitch }) {
      const loud = impact(strength);
      puff(v, t, 'brown', 1.8 * loud, 0.004, 0.12, { type: 'lowpass', from: 280, to: 90 });
      squish(v, t + 0.01, loud, pitch * 0.8);
      squeak(v, t + 0.04, { hertz: lerp(400, 620, strength) * pitch, seconds: 0.09 + 0.05 * strength, loud: 0.45 * loud });
    },
  },
};
