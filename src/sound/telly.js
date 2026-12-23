/** The effects of the small TV and its console (ARCHITECTURE §10.5), made with the tools of effects.js, in the same format. */
export const tellyEffects = ({ ping, puff }) => {
  /** The chip in the console: one voice, no filter to speak of. `notes`: [at, Hz, seconds]. */
  const chip = (v, t, notes, loud, pitch) => {
    for (const [at, hz, seconds] of notes) {
      ping(v, t + at, hz * pitch, loud, seconds, { type: 'square' });
      ping(v, t + at, hz * 2 * pitch, loud * 0.25, seconds * 0.6, { type: 'square' });
    }
  };
  return {
    /** The knob, the tube that comes up with a thump and a thin whine. */
    'telly.on': {
      gain: 0.9,
      build(v, t, { pitch }) {
        puff(v, t, 'pink', 0.9, 0.001, 0.02, { from: 1700 * pitch, Q: 2 });
        ping(v, t, 240 * pitch, 0.25, 0.04);
        puff(v, t + 0.05, 'brown', 1.1, 0.02, 0.22, { type: 'lowpass', from: 260, to: 120 });
        ping(v, t + 0.08, 5200, 0.018, 0.9, { from: 0.55 });
        puff(v, t + 0.1, 'pink', 0.18, 0.05, 0.5, { from: 3800, to: 5200, Q: 0.8 });
      },
    },
    'telly.off': {
      gain: 1.6,
      build(v, t, { pitch }) {
        puff(v, t, 'pink', 0.9, 0.001, 0.02, { from: 1500 * pitch, Q: 2 });
        ping(v, t, 215 * pitch, 0.25, 0.04);
        ping(v, t + 0.02, 900, 0.05, 0.25, { from: 4 });
      },
    },
    'telly.start': { gain: 1.1, build: (v, t, { pitch }) => chip(v, t, [[0, 330, 0.09], [0.1, 440, 0.09], [0.2, 660, 0.18]], 0.16, pitch) },
    /** The player's side has the ball, or his. */
    'telly.hit': { gain: 1.6, build: (v, t, { pitch }) => chip(v, t, [[0, 520, 0.07]], 0.17, pitch) },
    'telly.back': { gain: 1.6, build: (v, t, { pitch }) => chip(v, t, [[0, 390, 0.07]], 0.17, pitch) },
    'telly.point': { gain: 1.1, build: (v, t, { pitch }) => chip(v, t, [[0, 260, 0.1], [0.11, 175, 0.22]], 0.16, pitch) },
    /** His controller is missing. */
    'telly.wait': { gain: 1.1, build: (v, t, { pitch }) => chip(v, t, [[0, 150, 0.12], [0.16, 150, 0.12]], 0.16, pitch) },
    'telly.win': { gain: 1.1, build: (v, t, { pitch }) => chip(v, t, [[0, 440, 0.1], [0.12, 550, 0.1], [0.24, 660, 0.1], [0.36, 880, 0.3]], 0.16, pitch) },
    /** He won: the same, not quite in tune. */
    'telly.lose': { gain: 1.1, build: (v, t, { pitch }) => chip(v, t, [[0, 415, 0.1], [0.12, 494, 0.1], [0.24, 622, 0.1], [0.36, 587, 0.4]], 0.16, pitch) },
  };
};
