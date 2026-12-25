import { lerp } from '../util/math.js';
import { bedtimeEffects } from './bedtime.js';
import { sweetEffects } from './sweets.js';
import { doorstepEffects } from './doorstep.js';
import { tellyEffects } from './telly.js';
import { dressingEffects } from './dressing.js';
import { hairEffects } from './hair.js';
import { tattooEffects } from './tattoos.js';
import { toyEffects } from './toys.js';
import { windowEffects } from './windowsill.js';

/**
 * The short sounds of things (ARCHITECTURE §11), by name: `build(v, t, { strength, pitch })` with the
 * tools of voice.js. strength: 0..1, how hard. pitch: a factor around 1, another one each time. rough,
 * muffled: the state of Gotchii's voice (see squeak).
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

/** A switch: the spring gives, then the contact snaps; the tin around it rings a little. */
function click(v, t, pitch) {
  puff(v, t, 'white', 0.25, 0.001, 0.008, { from: 2400 * pitch, Q: 1.5 });
  puff(v, t + 0.028, 'white', 0.7, 0.001, 0.012, { from: 3200 * pitch, Q: 1.5 });
  strike(v, t + 0.028, 1300 * pitch, 0.18, [[1, 1, 0.05], [2.3, 0.5, 0.03]]);
}

/** A click in a box: the same, lower, and the box answers. */
function clunk(v, t, pitch) {
  click(v, t, pitch * 0.62);
  strike(v, t + 0.028, 240 * pitch, 0.2, [[1, 1, 0.09], [1.9, 0.5, 0.05]]);
}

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

/**
 * A little voice, or air pressed out of a body: a buzz that bends up by `bend` and falls back, through a
 * small mouth. rough 0..1: lower, hoarse and unsteady. muffled: his mouth is on the inside.
 */
function squeak(v, t, { hertz, seconds, loud, bend = 1.25, rough = 0, muffled = false }) {
  const end = t + seconds * 2.2;
  const base = hertz * lerp(1, 0.72, rough);
  const cords = v.osc('sawtooth', base, t, end);
  cords.frequency.setValueAtTime(base * 0.8, t);
  cords.frequency.linearRampToValueAtTime(base * bend, t + seconds * 0.35);
  cords.frequency.exponentialRampToValueAtTime(base * 0.75, t + seconds * 1.3);
  const body = v.pluck(t, loud, seconds * 0.25, seconds);
  const mouth = muffled ? v.filter('lowpass', 520) : v.gain(1);
  if (rough > 0.05) {
    // The buzz breaks up into a rattle, with breath in it.
    const rattle = v.gain(1 - 0.4 * rough);
    v.chain(v.osc('triangle', v.random(34, 52), t, end), v.gain(0.55 * rough)).connect(rattle.gain);
    v.chain(v.osc('sine', v.random(17, 25), t, end), v.gain(base * 0.07 * rough)).connect(cords.frequency);
    v.chain(cords, rattle, body);
    v.chain(v.noise('pink', t, end), v.gain(0.9 * rough), body);
  } else cords.connect(body);
  for (const [formant, Q, share] of [[950, 4, 1], [2300, 6, 0.4]]) v.chain(body, v.filter('bandpass', formant * lerp(1, 0.8, rough), Q), v.gain(share), mouth);
  mouth.connect(v.out);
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
  // Thick wool: lower and longer than the towel; in two hands it is shaken open.
  'blanket.grab': { gain: 1.2, build: (v, t, { pitch }) => rustle(v, t, 7, 0.4, 1, pitch * 0.6) },
  'blanket.spread': {
    gain: 1,
    build(v, t, { pitch }) {
      puff(v, t + 0.16, 'brown', 1.5, 0.05, 0.16, { type: 'lowpass', from: 520 * pitch, to: 140 });
      rustle(v, t + 0.18, 4, 0.22, 0.8, pitch * 0.75);
    },
  },
  'blanket.land': {
    gain: 1,
    build(v, t, { strength, pitch }) {
      const loud = impact(strength);
      puff(v, t, 'brown', 1.6 * loud, 0.02, 0.2, { type: 'lowpass', from: 260 * pitch, to: 90 });
      rustle(v, t + 0.02, 5, 0.26, 0.8 * loud, pitch * 0.55);
    },
  },
  // Feathers in cotton: soft and dull, and it sighs when it is pressed.
  'pillow.grab': {
    gain: 1.1,
    build(v, t, { pitch }) {
      puff(v, t, 'brown', 1.1, 0.03, 0.16, { type: 'lowpass', from: 420 * pitch, to: 160 });
      rustle(v, t + 0.02, 4, 0.2, 0.6, pitch * 0.9);
    },
  },
  'pillow.land': {
    gain: 1.1,
    build: (v, t, { strength, pitch }) => puff(v, t, 'brown', 1.9 * impact(strength), 0.012, 0.22, { type: 'lowpass', from: 340 * pitch, to: 80 }),
  },
  /** Knocked into shape on its edge, and let fall over. */
  'pillow.stand': {
    gain: 0.9,
    build(v, t, { pitch }) {
      rustle(v, t, 3, 0.12, 0.7, pitch * 0.7);
      puff(v, t + 0.08, 'brown', 1.1, 0.004, 0.09, { type: 'lowpass', from: 420 * pitch, to: 150 });
    },
  },
  'pillow.lay': {
    gain: 0.9,
    build(v, t, { pitch }) {
      rustle(v, t, 2, 0.1, 0.5, pitch * 0.6);
      puff(v, t + 0.12, 'brown', 1.2, 0.01, 0.14, { type: 'lowpass', from: 340 * pitch, to: 110 });
    },
  },
  'pillow.press': {
    gain: 0.9,
    build(v, t, { pitch }) {
      puff(v, t, 'pink', 0.6, 0.12, 0.4, { from: 700 * pitch, to: 260 * pitch, Q: 0.8 });
      rustle(v, t, 3, 0.3, 0.4, pitch * 0.8);
    },
  },
  // Rubber full of hot water: a dull squeak of the skin, and the weight that rolls about in it.
  'bottle.grab': {
    gain: 0.9,
    build(v, t, { pitch }) {
      puff(v, t, 'pink', 0.6, 0.02, 0.09, { from: 480 * pitch, to: 700 * pitch, Q: 2.5 });
      slosh(v, t + 0.05, 0.55, pitch * 0.7);
    },
  },
  'bottle.land': {
    gain: 0.9,
    build(v, t, { strength, pitch }) {
      const loud = impact(strength);
      puff(v, t, 'brown', 1.8 * loud, 0.006, 0.14, { type: 'lowpass', from: 300 * pitch, to: 80 });
      slosh(v, t + 0.04, 0.7 * loud, pitch * 0.65);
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
    build(v, t, { pitch, rough, muffled }) {
      squish(v, t, 0.9, pitch);
      squeak(v, t + 0.05, { hertz: 520 * pitch, seconds: 0.14, loud: 0.5, rough, muffled });
    },
  },
  'gotchii.land': {
    gain: 0.8,
    build(v, t, { strength, pitch, rough, muffled }) {
      const loud = impact(strength);
      puff(v, t, 'brown', 1.8 * loud, 0.004, 0.12, { type: 'lowpass', from: 280, to: 90 });
      squish(v, t + 0.01, loud, pitch * 0.8);
      squeak(v, t + 0.04, { hertz: lerp(400, 620, strength) * pitch, seconds: 0.09 + 0.05 * strength, loud: 0.45 * loud, rough, muffled });
    },
  },

  // --- Tools on Gotchii: each of these is one stroke of something that goes on ---
  'gotchii.wash': {
    gain: 1.7,
    build(v, t, { strength, pitch }) {
      const loud = lerp(0.35, 1, strength);
      const from = v.random(700, 1300) * pitch;
      puff(v, t, 'pink', 0.9 * loud, 0.05, 0.15, { from, to: from * v.random(0.6, 1.6), Q: 1.3 });
      // Suds: water pressed out and sucked in again.
      for (let i = 0; i < 3; i++) bubble(v, t + v.random(0, 0.13), v.random(380, 1300) * pitch, 0.13 * loud * v.random(0.3, 1), v.random(0.02, 0.05));
    },
  },
  'gotchii.dry': {
    gain: 1.6,
    build(v, t, { strength, pitch }) {
      const from = v.random(1100, 2200) * pitch;
      puff(v, t, 'pink', 0.85 * lerp(0.3, 1, strength), 0.06, 0.15, { from, to: from * v.random(0.7, 1.3), Q: 0.5 });
    },
  },
  'gotchii.brush': {
    gain: 0.9,
    build(v, t, { strength, pitch }) {
      const loud = lerp(0.35, 1, strength);
      puff(v, t, 'white', 0.5 * loud, 0.04, 0.12, { from: 3400 * pitch, Q: 0.7 });
      // The bristles let go of the hair one row after the other.
      for (let i = 0; i < 6; i++) puff(v, t + i * 0.018 + v.random(0, 0.012), 'white', 2.6 * loud * v.random(0.3, 1), 0.002, 0.014, { from: v.random(2600, 5200) * pitch, Q: 2 });
    },
  },
  'gotchii.feed': {
    gain: 0.9,
    build(v, t, { pitch }) {
      // Slurped in, bubbling, then chewed as long as he chews (CARE.kinds.feed).
      for (let i = 0; i < 6; i++) puff(v, t + i * 0.05, 'pink', v.random(0.4, 0.8), 0.012, 0.05, { from: (500 + i * 260) * pitch, to: (700 + i * 300) * pitch, Q: 3 });
      bubble(v, t + 0.32, 480 * pitch, 0.35, 0.05);
      [0.5, 0.95, 1.38].forEach((at, i) => squelch(v, t + at + v.random(-0.03, 0.03), 0.9 - 0.2 * i, pitch * v.random(0.9, 1.15)));
    },
  },

  // --- Hands on Gotchii ---
  'gotchii.poke': {
    gain: 0.9,
    build(v, t, { pitch, rough, muffled }) {
      squish(v, t, 0.6, pitch * 1.3);
      squeak(v, t + 0.02, { hertz: 680 * pitch, seconds: 0.09, loud: 0.55, bend: 1.45, rough, muffled });
    },
  },
  'gotchii.squash': {
    gain: 0.75,
    build(v, t, { pitch, rough }) {
      squish(v, t + 0.05, 0.7, pitch * 0.7);
      squeak(v, t + 0.1, { hertz: 300 * pitch, seconds: 0.4, loud: 0.4, bend: 0.8, rough, muffled: true });
    },
  },
  'gotchii.spring': {
    gain: 0.8,
    build(v, t, { strength, pitch, rough, muffled }) {
      ping(v, t, 240 * pitch, 0.35 * strength, 0.12, { from: 0.6 });
      squeak(v, t + 0.03, { hertz: 520 * pitch, seconds: 0.14, loud: lerp(0.3, 0.5, strength), bend: 1.5, rough, muffled });
    },
  },
  'gotchii.startle': {
    gain: 0.9,
    build: (v, t, { pitch, rough, muffled }) => squeak(v, t, { hertz: 760 * pitch, seconds: 0.16, loud: 0.65, bend: 1.7, rough, muffled }),
  },
  'gotchii.stroke': {
    gain: 1.3,
    build(v, t, { strength, pitch }) {
      const from = v.random(500, 900) * pitch;
      puff(v, t, 'pink', 0.6 * lerp(0.35, 1, strength), 0.06, 0.15, { from, to: from * v.random(0.8, 1.3), Q: 0.7 });
    },
  },
  'gotchii.coo': {
    gain: 0.6,
    build: (v, t, { pitch, rough, muffled }) => squeak(v, t, { hertz: v.random(330, 430) * pitch, seconds: v.random(0.2, 0.32), loud: 0.5, bend: v.random(1.05, 1.3), rough, muffled }),
  },
  'gotchii.press': {
    gain: 0.75,
    build(v, t, { pitch, rough, muffled }) {
      squish(v, t, 0.5, pitch * 0.8);
      squeak(v, t + 0.02, { hertz: 390 * pitch, seconds: 0.24, loud: 0.45, bend: 1.12, rough, muffled });
    },
  },
  'gotchii.squeeze': {
    gain: 0.75,
    build(v, t, { strength, pitch, rough, muffled }) {
      squish(v, t, 0.6 * strength, pitch);
      squeak(v, t + 0.02, { hertz: lerp(460, 760, strength) * pitch, seconds: 0.22, loud: lerp(0.3, 0.6, strength), bend: 1.2, rough, muffled });
    },
  },

  // --- Turning inside-out: rubber that creaks higher and higher (strength: how far he is), then a pop ---
  'gotchii.turn': {
    gain: 0.8,
    build(v, t, { strength, pitch }) {
      const hertz = lerp(130, 420, strength ** 1.5) * pitch;
      const skin = v.osc('sawtooth', hertz, t, t + 0.3);
      skin.frequency.setValueAtTime(hertz * 0.9, t);
      skin.frequency.linearRampToValueAtTime(hertz * 1.15, t + 0.2);
      v.chain(skin, v.filter('bandpass', hertz * 3, 3), v.pluck(t, lerp(0.25, 0.5, strength), 0.03, 0.12), v.out);
      puff(v, t, 'pink', 0.4, 0.04, 0.12, { from: 500 + 900 * strength, Q: 1.5 });
    },
  },
  'gotchii.pop': {
    gain: 1,
    build(v, t, { pitch }) {
      ping(v, t, 520 * pitch, 0.6, 0.07, { from: 0.35 });
      puff(v, t, 'white', 0.5, 0.001, 0.03, { from: 1800 * pitch, Q: 0.7 });
      squish(v, t + 0.04, 0.8, pitch);
    },
  },

  // --- The desk lamp: a rocker switch in a tin shade ---
  'lamp.on': { gain: 1.6, build: (v, t, { pitch }) => click(v, t, pitch) },
  'lamp.off': { gain: 1.5, build: (v, t, { pitch }) => click(v, t, pitch * 0.82) },

  // --- The radio: a big loose switch in a hollow plastic box, and a dial with a worn detent ---
  'radio.on': { gain: 1.5, build: (v, t, { pitch }) => clunk(v, t, pitch) },
  'radio.off': { gain: 1.5, build: (v, t, { pitch }) => clunk(v, t, pitch * 0.85) },
  /** One notch of the tuning knob. */
  'radio.dial': {
    gain: 3,
    build(v, t, { pitch }) {
      puff(v, t, 'white', 0.8 * v.random(0.6, 1), 0.001, 0.012, { from: 2100 * pitch, Q: 2 });
      ping(v, t, 720 * pitch, 0.05, 0.02);
    },
  },
  'radio.knob': {
    gain: 4,
    build(v, t, { pitch }) {
      puff(v, t, 'pink', 0.7, 0.002, 0.02, { from: 1100 * pitch, Q: 1.2 });
    },
  },

  // --- The wall calendar: a felt pen that crosses a day off, and a page of thick paper that is turned ---
  'calendar.day': {
    gain: 3.6,
    build(v, t, { pitch }) {
      for (const [at, from, to] of [[0, 1900, 2700], [0.13, 2600, 1800]]) puff(v, t + at, 'pink', 0.8, 0.02, 0.06, { from: from * pitch, to: to * pitch, Q: 2.2 });
      puff(v, t, 'brown', 0.8, 0.003, 0.03, { type: 'lowpass', from: 420 * pitch, to: 200 });
    },
  },
  'calendar.page': {
    gain: 1.2,
    build(v, t, { pitch }) {
      puff(v, t, 'pink', 0.7, 0.1, 0.16, { from: 1300 * pitch, to: 3400 * pitch, Q: 0.9 });
      puff(v, t + 0.24, 'white', 0.5, 0.004, 0.07, { from: 1700 * pitch, to: 700 * pitch, Q: 0.9 });
      puff(v, t + 0.24, 'brown', 1, 0.004, 0.05, { type: 'lowpass', from: 500 * pitch, to: 180 });
    },
  },

  // --- A close-up comes up or goes: a wooden box that slides over a table ---
  'closeup.open': { gain: 1, build: (v, t, { pitch }) => puff(v, t, 'pink', 0.6, 0.12, 0.16, { from: 420 * pitch, to: 900 * pitch, Q: 0.8 }) },
  'closeup.close': { gain: 1.9, build: (v, t, { pitch }) => puff(v, t, 'pink', 0.6, 0.05, 0.16, { from: 800 * pitch, to: 380 * pitch, Q: 0.8 }) },

  // --- The toys of the rug by the door ---
  ...toyEffects({ ping, puff, strike, bubble, squeak, squish, impact, WOOD }),

  // --- More things of the bed ---
  ...bedtimeEffects({ ping, puff, strike, rustle, squeak, squish, impact, WOOD, METAL }),

  // --- The plate beside the door: big wall switches in a hollow wall, a dial with a notch for each degree, a soft button ---
  'plate.on': { gain: 1.7, build: (v, t, { pitch }) => clunk(v, t, pitch * 1.25) },
  'plate.off': { gain: 1.7, build: (v, t, { pitch }) => clunk(v, t, pitch * 1.05) },
  'plate.degree': {
    gain: 3,
    build(v, t, { pitch }) {
      puff(v, t, 'white', 0.8, 0.001, 0.014, { from: 1500 * pitch, Q: 1.8 });
      ping(v, t, 480 * pitch, 0.06, 0.03);
    },
  },
  'plate.button': {
    gain: 2,
    build(v, t, { pitch }) {
      puff(v, t, 'pink', 0.8, 0.002, 0.03, { from: 700 * pitch, Q: 1.1 });
      ping(v, t, 260 * pitch, 0.12, 0.04);
    },
  },

  // --- The things of the windowsill ---
  ...windowEffects({ ping, puff, strike, bubble, squeak, impact, WOOD, METAL }),

  // --- The jar of candies ---
  ...sweetEffects({ puff, strike, impact }),
  // --- The small TV by the rug ---
  ...tellyEffects({ ping, puff }),
  // --- The bedroom door ---
  ...doorstepEffects({ ping, puff, strike, impact, WOOD }),

  // --- What he is dressed up and groomed with ---
  ...dressingEffects({ ping, puff, strike, rustle, squeak, squish, impact, WOOD, METAL }),

  // --- The menu "Hair": the razor and the cream ---
  ...hairEffects({ ping, puff, strike, rustle, squeak, squish, WOOD }),

  // --- The water tattoos ---
  ...tattooEffects({ ping, puff, bubble }),
};
