import { lerp } from '../util/math.js';

/** The effects of putting on a water tattoo in the 3D (docs/TATTOOS.md part 8), made with the tools of effects.js, in the same format. */
export const tattooEffects = ({ ping, puff, bubble }) => {
  /** A small paper that gives: `parts` dry crackles. */
  const rustle = (v, t, parts, loud, pitch) => {
    for (let i = 0; i < parts; i++) puff(v, t + i * 0.03 + v.random(0, 0.015), 'white', loud * v.random(0.5, 1), 0.002, 0.03, { from: v.random(2200, 4600) * pitch, Q: 1 });
  };
  return {
    /** Pressed flat on him. */
    'tattoo.laid': {
      gain: 1.6,
      build(v, t, { pitch }) {
        puff(v, t, 'pink', 0.9, 0.004, 0.08, { from: 520 * pitch, to: 300 * pitch, Q: 0.9 });
        rustle(v, t + 0.02, 2, 0.35, pitch);
      },
    },
    /** One stroke of the wet sponge on paper. */
    'tattoo.rub': {
      gain: 1.6,
      build(v, t, { strength, pitch }) {
        const from = v.random(900, 1500) * pitch;
        puff(v, t, 'pink', lerp(0.4, 0.8, strength), 0.05, 0.13, { from, to: from * 0.7, Q: 1.2 });
        for (let i = 0; i < 3; i++) bubble(v, t + v.random(0, 0.12), v.random(420, 1300) * pitch, 0.12 * v.random(0.4, 1), v.random(0.02, 0.05));
      },
    },
    /** Wet all over: it lets go. */
    'tattoo.soaked': { gain: 0.8, build: (v, t, { pitch }) => ping(v, t, 880 * pitch, 0.22, 0.1, { from: 0.7 }) },
    /** A little further off him. */
    'tattoo.peel': { gain: 1.2, build: (v, t, { pitch }) => puff(v, t, 'white', 0.35 * v.random(0.6, 1), 0.004, 0.045, { from: v.random(2000, 3200) * pitch, to: 3600 * pitch, Q: 1.4 }) },
    'tattoo.tear': { gain: 1.6, build: (v, t, { pitch }) => rustle(v, t, 9, 0.8, pitch * 0.9) },
    /** There it is. */
    'tattoo.there': {
      gain: 0.8,
      build(v, t) {
        ping(v, t, 523, 0.25, 0.12, { type: 'triangle' });
        ping(v, t + 0.13, 784, 0.25, 0.22, { type: 'triangle' });
      },
    },
  };
};
