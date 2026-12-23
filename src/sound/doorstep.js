/** The effects of the bedroom door, and of the notes that come under it (ARCHITECTURE §10.5), made with the tools of effects.js, in the same format. */
export const doorstepEffects = ({ ping, puff, strike, impact, WOOD }) => {
  /** A small piece of paper that gives: `parts` dry crackles. */
  const rustle = (v, t, parts, loud, pitch) => {
    for (let i = 0; i < parts; i++) puff(v, t + i * 0.045 + v.random(0, 0.02), 'white', loud * v.random(0.5, 1) * 0.6, 0.003, 0.05, { from: v.random(2200, 4200) * pitch, Q: 0.9 });
  };
  return {
    /** One knuckle on a hollow door. */
    'door.knock': {
      gain: 1.3,
      build(v, t, { pitch }) {
        ping(v, t, 128 * pitch, 0.5, 0.09);
        strike(v, t, 310 * pitch, 0.35, WOOD);
        puff(v, t, 'pink', 0.7, 0.001, 0.02, { from: 900 * pitch, Q: 1.2 });
      },
    },
    /** Paper over the boards. */
    'note.slide': {
      gain: 1.6,
      build(v, t, { pitch }) {
        puff(v, t, 'pink', 0.55, 0.05, 0.4, { from: 2600 * pitch, to: 1300 * pitch, Q: 0.9 });
        rustle(v, t + 0.1, 3, 0.5, pitch);
      },
    },
    'note.grab': { gain: 2.8, build: (v, t, { pitch }) => rustle(v, t, 3, 0.7, pitch * 1.1) },
    'note.land': { gain: 2.6, build: (v, t, { strength, pitch }) => rustle(v, t, 2, 0.6 + 0.4 * impact(strength), pitch * 0.9) },
    'note.flutter': { gain: 2.2, build: (v, t, { pitch }) => rustle(v, t, 5, 0.7, pitch * 1.2) },
    'note.tear': {
      gain: 1.5,
      build(v, t, { pitch }) {
        for (let i = 0; i < 9; i++) puff(v, t + i * 0.026, 'white', 0.3 + 0.04 * i, 0.002, 0.03, { from: (1700 + 190 * i) * pitch, Q: 1.3 });
        rustle(v, t + 0.27, 2, 0.5, pitch * 1.1);
      },
    },
  };
};
