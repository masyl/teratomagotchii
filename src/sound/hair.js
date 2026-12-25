import { lerp } from '../util/math.js';

/** The effects of the menu "Hair" (ARCHITECTURE §9.12): the razor, the tubes of cream, and hair that comes or goes. Made with the tools of effects.js, in the same format. */
export const hairEffects = ({ ping, puff, strike, rustle, squeak, squish, WOOD }) => ({
  // --- The razor: a small motor in a plastic case ---
  /** The switch, and the motor starts. */
  'razor.grab': {
    gain: 0.9,
    build(v, t, { pitch }) {
      strike(v, t, 900 * pitch, 0.35, WOOD);
      const motor = v.osc('sawtooth', 60, t + 0.05, t + 0.6);
      motor.frequency.setValueAtTime(48 * pitch, t + 0.05);
      motor.frequency.exponentialRampToValueAtTime(118 * pitch, t + 0.28);
      v.chain(motor, v.filter('lowpass', 900), v.pluck(t + 0.05, 0.3, 0.12, 0.26), v.out);
    },
  },
  /** One piece of its hum; they run into each other. In hair (`strength` 1) it works harder: higher and louder. */
  'razor.hum': {
    gain: 0.5,
    build(v, t, { strength }) {
      const hertz = lerp(116, 158, strength) * v.random(0.985, 1.015);
      const loud = lerp(0.2, 0.42, strength);
      v.chain(v.osc('sawtooth', hertz, t, t + 0.6), v.filter('lowpass', lerp(620, 1500, strength)), v.pluck(t, loud, 0.13, 0.22), v.out);
      v.chain(v.osc('square', hertz * 2.01, t, t + 0.6), v.filter('bandpass', lerp(900, 1700, strength), 2), v.pluck(t, loud * 0.35, 0.13, 0.22), v.out);
      puff(v, t, 'white', 0.12 + 0.2 * strength, 0.12, 0.2, { from: 4200, Q: 0.8 });
    },
  },
  /** Hair between its teeth. */
  'razor.bite': {
    gain: 1.2,
    build(v, t, { pitch }) {
      for (let i = 0; i < 6; i++) puff(v, t + i * 0.014 + v.random(0, 0.007), 'white', 1.8 * v.random(0.5, 1), 0.001, 0.01, { from: v.random(2600, 5200) * pitch, Q: 2.4 });
    },
  },
  /** Off, and back where it came from. */
  'razor.away': {
    gain: 0.9,
    build(v, t, { pitch }) {
      const motor = v.osc('sawtooth', 118, t, t + 0.5);
      motor.frequency.setValueAtTime(118 * pitch, t);
      motor.frequency.exponentialRampToValueAtTime(40 * pitch, t + 0.3);
      v.chain(motor, v.filter('lowpass', 800), v.pluck(t, 0.3, 0.01, 0.2), v.out);
      strike(v, t + 0.02, 760 * pitch, 0.35, WOOD);
    },
  },
  // --- The tube ---
  'cream.grab': {
    gain: 1.1,
    build(v, t, { pitch }) {
      rustle(v, t, 2, 0.08, 0.5, pitch * 1.1);
      ping(v, t + 0.08, 820 * pitch, 0.24, 0.03, { from: 1.6 }); // the cap
    },
  },
  /** Out of the nozzle, with some air. */
  'cream.squeeze': {
    gain: 0.95,
    build(v, t, { pitch }) {
      squish(v, t, 0.8, pitch * 1.25);
      puff(v, t + 0.05, 'pink', 0.9, 0.05, 0.12, { from: 500 * pitch, to: 1500 * pitch, Q: 2.8 });
      ping(v, t + 0.17, 300 * pitch, 0.26, 0.05, { from: 0.5 });
    },
  },
  /** Rubbed in: wet, and less so. */
  'cream.rub': {
    gain: 1.2,
    build(v, t, { strength, pitch }) {
      puff(v, t, 'pink', lerp(0.7, 1.1, strength), 0.05, 0.1, { from: 700 * pitch, to: 1300 * pitch, Q: 1.8 });
      ping(v, t + v.random(0.02, 0.07), v.random(380, 620) * pitch, 0.1, 0.03, { from: 0.6 });
    },
  },
  'cream.away': { gain: 1.1, build: (v, t, { pitch }) => (strike(v, t, 700 * pitch, 0.4, WOOD), rustle(v, t + 0.03, 2, 0.08, 0.5, pitch)) },
  // --- The other tube: lower and softer, so that it is heard which one it is ---
  'remover.grab': {
    gain: 1.1,
    build(v, t, { pitch }) {
      rustle(v, t, 2, 0.08, 0.5, pitch * 0.85);
      ping(v, t + 0.08, 560 * pitch, 0.26, 0.04, { from: 1.4 });
    },
  },
  /** A soft squeeze. */
  'remover.squeeze': {
    gain: 0.9,
    build(v, t, { pitch }) {
      squish(v, t, 0.6, pitch * 0.9);
      puff(v, t + 0.04, 'pink', 0.8, 0.08, 0.16, { from: 380 * pitch, to: 900 * pitch, Q: 2.2 });
      ping(v, t + 0.2, 220 * pitch, 0.22, 0.06, { from: 0.6 });
    },
  },
  'remover.rub': {
    gain: 1.2,
    build(v, t, { strength, pitch }) {
      puff(v, t, 'pink', lerp(0.7, 1.1, strength), 0.05, 0.12, { from: 520 * pitch, to: 980 * pitch, Q: 1.6 });
      ping(v, t + v.random(0.02, 0.07), v.random(280, 460) * pitch, 0.1, 0.035, { from: 0.6 });
    },
  },
  'remover.away': { gain: 1.1, build: (v, t, { pitch }) => (strike(v, t, 520 * pitch, 0.4, WOOD), rustle(v, t + 0.03, 2, 0.08, 0.5, pitch * 0.85)) },
  // --- What he says to it ---
  /** Hair lets go and floats off: a light "fff". */
  'gotchii.shed': {
    gain: 1.1,
    build(v, t, { pitch }) {
      puff(v, t, 'white', 0.5, 0.06, 0.32, { from: 4600 * pitch, to: 2300 * pitch, Q: 0.7 });
      puff(v, t + 0.1, 'pink', 0.45, 0.09, 0.3, { from: 1900 * pitch, to: 1100 * pitch, Q: 0.9 });
    },
  },
  /** Cold: a breath in through his tooth. */
  'gotchii.cold': {
    gain: 1,
    build(v, t, { pitch, rough, muffled }) {
      puff(v, t, 'pink', 0.7, 0.12, 0.05, { from: 900 * pitch, to: 2600 * pitch, Q: 1.4 });
      squeak(v, t + 0.12, { hertz: 640 * pitch, seconds: 0.08, loud: 0.35, bend: 1.5, rough, muffled });
    },
  },
  /** One lock after the other comes through his skin. */
  'gotchii.sprout': {
    gain: 1,
    build(v, t, { pitch }) {
      for (let i = 0; i < 6; i++) ping(v, t + i * 0.085 + v.random(0, 0.03), (360 + 70 * i) * pitch * v.random(0.95, 1.05), 0.2, 0.035, { from: 0.55 });
    },
  },
  /** All of it at once, a step longer: a rope that is let out. */
  'gotchii.grow': {
    gain: 1,
    build(v, t, { pitch }) {
      puff(v, t, 'pink', 0.6, 0.35, 0.4, { from: 380 * pitch, to: 1700 * pitch, Q: 1.3 });
      for (let i = 0; i < 9; i++) puff(v, t + 0.05 + i * 0.075, 'pink', 0.7, 0.004, 0.025, { from: lerp(500, 1500, i / 8) * pitch, Q: 3 });
    },
  },
});
