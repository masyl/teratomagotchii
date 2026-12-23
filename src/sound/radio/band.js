/**
 * The instruments of the radio: cheap ones, a few nodes per note. createBand(v, out) → play(note, t), with the
 * tools of voice.js. A note is what station.js makes: { inst, midi, long, loud, from }.
 */

const hertz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** x → softly rounded, more with more `drive`. */
const rounded = (drive) => Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * drive));

export function createBand(v, out) {
  /** Opens within `attack`, holds, and is gone about 1.5 × `release` after `long`. */
  function env(t, peak, attack, long, release) {
    const node = v.gain(0);
    node.gain.setValueAtTime(0, t);
    node.gain.linearRampToValueAtTime(peak, t + attack);
    node.gain.setTargetAtTime(0, t + Math.max(attack, long), release / 4);
    return node;
  }
  /** Its pitch may slide up or down into the note, and shake once it stands (cents, from `after` s on). */
  function tone(type, n, t, end, { ratio = 1, detune = 0, shake = 0, after = 0.2, rate = 5.4 } = {}) {
    const osc = v.osc(type, hertz(n.midi) * ratio, t, end);
    osc.detune.setValueAtTime(detune + (n.from ?? 0) * 100, t);
    if (n.from) osc.detune.linearRampToValueAtTime(detune, t + 0.07);
    if (shake && n.long > after + 0.1) {
      const depth = v.gain(0);
      depth.gain.setValueAtTime(0, t + after);
      depth.gain.linearRampToValueAtTime(shake, t + after + 0.25);
      v.chain(v.osc('sine', rate * v.random(0.95, 1.05), t, end), depth).connect(osc.detune);
    }
    return osc;
  }
  /** A burst of noise. */
  function burst(t, type, frequency, Q, loud, decay, attack = 0.001) {
    v.chain(v.noise('white', t, t + attack + decay * 1.6), v.filter(type, frequency, Q), v.pluck(t, loud, attack, decay), out);
  }
  /** A drum's skin: a sine that falls from one pitch to another. */
  function skin(t, from, to, fall, loud, decay) {
    const osc = v.osc('sine', from, t, t + decay * 1.7);
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + fall);
    v.chain(osc, v.pluck(t, loud, 0.002, decay), out);
  }

  /** What a guitar is plugged into: far too much of everything, then a box that keeps the middle. */
  function amp(drive, high, loud) {
    const input = v.gain(1);
    v.chain(input, v.filter('highpass', 140), new WaveShaperNode(v.ctx, { curve: rounded(drive), oversample: '2x' }), v.filter('lowpass', high, 0.9), v.gain(loud), out);
    return input;
  }
  /** One each, so that a chord and a melody do not grind each other down. Made when first played. */
  const amps = {};
  const amped = (name, ...what) => (amps[name] ??= amp(...what));

  /** A string that is plucked: bright at first, and dying from the start. */
  function string(n, t, { bright, dull, loud, ring = 0.6, body = 'triangle', edge = 0.25 }, to = out) {
    const long = Math.min(n.long, 2.5);
    const end = t + long + 0.25;
    const tones = v.filter('lowpass', bright, 0.8);
    tones.frequency.setValueAtTime(bright, t);
    tones.frequency.setTargetAtTime(dull, t, ring * 0.25);
    v.chain(tone(body, n, t, end, { detune: n.drift }), tones);
    if (edge) v.chain(tone('sawtooth', n, t, end, { detune: n.drift }), v.gain(edge), tones);
    const fade = v.gain(1);
    fade.gain.setValueAtTime(1, t);
    fade.gain.setTargetAtTime(0.12, t, ring);
    v.chain(tones, env(t, loud * n.loud, 0.003, long, 0.1), fade, to);
  }

  /** Two sines, one bending the other: a bell at first, then nearly plain. */
  function epiano(n, t, { soft = 1, drift = 0 } = {}) {
    const long = Math.min(n.long, 3);
    const end = t + long + 0.5;
    const body = tone('sine', n, t, end, { detune: drift });
    const bend = v.gain(0);
    bend.gain.setValueAtTime(hertz(n.midi) * 1.5 * n.loud * soft, t);
    bend.gain.setTargetAtTime(hertz(n.midi) * 0.18 * soft, t, 0.12);
    v.chain(tone('sine', n, t, end, { ratio: 1, detune: drift }), bend).connect(body.frequency);
    const loud = env(t, 0.15 * n.loud, 0.004, long, 0.22);
    // It dies away while the key is down, too.
    const fade = v.gain(1);
    fade.gain.setValueAtTime(1, t);
    fade.gain.setTargetAtTime(0.25, t, 0.9);
    v.chain(body, loud, fade, out);
  }

  const play = {
    // --- Drums ---
    kick(n, t) {
      skin(t, 210, 58, 0.09, 1.3 * n.loud, 0.24);
      burst(t, 'bandpass', 1500, 0.8, 0.25 * n.loud, 0.012);
    },
    snare(n, t) {
      burst(t, 'bandpass', 2100, 0.5, 1.1 * n.loud, 0.13);
      skin(t, 260, 180, 0.04, 0.4 * n.loud, 0.09);
    },
    brush: (n, t) => burst(t, 'bandpass', 2600, 0.5, 0.6 * n.loud, 0.12, 0.015),
    rim(n, t) {
      burst(t, 'bandpass', 1900, 3, 0.9 * n.loud, 0.02);
      skin(t, 880, 800, 0.02, 0.35 * n.loud, 0.035);
    },
    hat: (n, t) => burst(t, 'highpass', 3300, 0.7, 2 * n.loud, 0.035),
    open: (n, t) => burst(t, 'highpass', 3200, 0.7, 1.1 * n.loud, 0.26),
    ride(n, t) {
      burst(t, 'highpass', 3400, 0.7, 0.7 * n.loud, 0.3);
      skin(t, 3150, 3140, 0.1, 0.05 * n.loud, 0.3);
    },
    /** The backbeat from an old record: short, dull, no snap. */
    dusty(n, t) {
      burst(t, 'bandpass', 1350, 0.7, 2.2 * n.loud, 0.1, 0.002);
      skin(t, 220, 165, 0.05, 0.5 * n.loud, 0.09);
    },
    shaker: (n, t) => burst(t, 'highpass', 3400, 0.7, 1 * n.loud, 0.05, 0.025),
    crash(n, t) {
      burst(t, 'highpass', 2600, 0.6, 0.7 * n.loud, 1.1);
      burst(t, 'bandpass', 3700, 2, 0.4 * n.loud, 0.6);
    },
    /** A grain of dust under the needle. */
    dust: (n, t) => burst(t, 'bandpass', 2600, 1.5, 1.4 * n.loud, 0.004),
    tom: (n, t) => skin(t, hertz(n.midi) * 1.5, hertz(n.midi), 0.09, 0.75 * n.loud, 0.2),

    // --- Basses ---
    bass(n, t) {
      const end = t + n.long + 0.2;
      const low = v.filter('lowpass', 700, 0.8);
      const loud = env(t, 0.75 * n.loud, 0.008, n.long, 0.09);
      v.chain(tone('triangle', n, t, end), low);
      v.chain(tone('sawtooth', n, t, end), v.gain(0.22), low);
      v.chain(low, loud, out);
    },

    rockbass: (n, t) => string(n, t, { bright: 1500, dull: 500, loud: 0.62, ring: 1.2, body: 'sawtooth', edge: 0 }),
    softbass: (n, t) => string(n, t, { bright: 1100, dull: 480, loud: 1.15, ring: 0.9, edge: 0.28 }),
    /** Hardly more than a sine; the little on top is what the speaker can play. */
    round: (n, t) => string(n, t, { bright: 850, dull: 420, loud: 1.15, ring: 1.4, edge: 0.32 }),
    /** The thumb: a knock, and a filter that snaps shut. */
    slap(n, t) {
      string(n, t, { bright: 3200, dull: 650, loud: 1.05, ring: 0.5, edge: 0.7 });
      burst(t, 'bandpass', 1900, 1.2, 0.22 * n.loud, 0.01);
    },
    /** The finger that pulls: thinner and louder. */
    pop(n, t) {
      string(n, t, { bright: 4200, dull: 900, loud: 0.8, ring: 0.35, edge: 0.9 });
      burst(t, 'bandpass', 2800, 1.2, 0.35 * n.loud, 0.012);
    },

    // --- Chords ---
    epiano: (n, t) => epiano(n, t),
    keys: (n, t) => epiano(n, t, { soft: 0.55, drift: n.drift }),
    nylonchord: (n, t) => string(n, t, { bright: 2100, dull: 600, loud: 0.12, ring: 0.7 }),
    /** Two strings a hair apart, into the loud amplifier. */
    power(n, t) {
      const end = t + n.long + 0.12;
      const loud = env(t, 0.3 * n.loud, 0.003, n.long, 0.07);
      for (const detune of [-6, 7]) v.chain(tone('sawtooth', n, t, end, { detune }), loud);
      loud.connect(amped('power', 5, 3000, 0.17));
    },
    /** The same with the hand on the strings. */
    chug: (n, t) => string({ ...n, long: 0.09 }, t, { bright: 1100, dull: 300, loud: 0.8, ring: 0.09, body: 'sawtooth' }, amped('power', 5, 3000, 0.17)),
    /** Strings that are only scratched, through a pedal that opens. */
    scratch(n, t) {
      const pedal = v.filter('bandpass', 900, 2.5);
      pedal.frequency.setValueAtTime(900, t);
      pedal.frequency.exponentialRampToValueAtTime(2400 * v.random(0.8, 1.2), t + 0.05);
      v.chain(v.noise('white', t, t + 0.08), pedal, v.pluck(t, 1.7 * n.loud, 0.002, 0.035), out);
    },
    chank(n, t) {
      const end = t + 0.2;
      const pedal = v.filter('bandpass', 1000, 1.4);
      pedal.frequency.setValueAtTime(1000, t);
      pedal.frequency.exponentialRampToValueAtTime(2300, t + 0.08);
      v.chain(tone('sawtooth', n, t, end), pedal, env(t, 0.3 * n.loud, 0.002, 0.07, 0.07), out);
    },
    clav(n, t) {
      const long = Math.min(n.long, 0.3);
      const end = t + long + 0.12;
      const thin = v.filter('bandpass', 1500, 0.9);
      v.chain(tone('square', n, t, end), thin);
      v.chain(thin, env(t, 0.2 * n.loud, 0.002, long, 0.06), out);
    },
    brass(n, t) {
      const end = t + n.long + 0.15;
      const bell = v.filter('lowpass', 600, 1.2);
      bell.frequency.setValueAtTime(600, t);
      bell.frequency.linearRampToValueAtTime(3200, t + 0.045);
      bell.frequency.setTargetAtTime(1700, t + 0.045, 0.12);
      for (const detune of [-7, 6]) v.chain(tone('sawtooth', n, t, end, { detune }), bell);
      v.chain(bell, env(t, 0.13 * n.loud, 0.018, n.long, 0.08), out);
    },

    // --- Melodies ---
    /** A reed: a saw and a square through the formants of the horn, breath, and a vibrato that comes late. */
    sax(n, t) {
      const end = t + n.long + 0.25;
      const horn = v.filter('lowpass', 900 + 1500 * n.loud, 1);
      horn.frequency.setValueAtTime(700, t);
      horn.frequency.linearRampToValueAtTime(1100 + 1500 * n.loud, t + 0.06);
      const color = v.filter('peaking', 1250, 1.4, 7);
      const vibrato = { shake: 22, after: 0.22 };
      v.chain(tone('sawtooth', n, t, end, vibrato), v.gain(0.6), horn);
      v.chain(tone('square', n, t, end, vibrato), v.gain(0.25), horn);
      v.chain(v.noise('white', t, end), v.filter('bandpass', 2200, 0.8), v.gain(0.12), horn);
      v.chain(horn, color, env(t, 0.19 * n.loud, 0.035, n.long, 0.12), out);
    },
    /** A clean one, in octaves. */
    guitar(n, t) {
      const long = Math.min(n.long * 1.1, 1.6);
      const end = t + long + 0.3;
      const body = v.filter('lowpass', 2600, 0.8);
      body.frequency.setValueAtTime(2600, t);
      body.frequency.setTargetAtTime(700, t, 0.18);
      v.chain(tone('triangle', n, t, end), body);
      v.chain(tone('sawtooth', n, t, end), v.gain(0.3), body);
      v.chain(tone('triangle', { ...n, midi: n.midi - 12 }, t, end), v.gain(0.7), body);
      const fade = v.gain(1);
      fade.gain.setValueAtTime(1, t);
      fade.gain.setTargetAtTime(0.15, t, 0.5);
      v.chain(body, env(t, 0.34 * n.loud, 0.004, long, 0.12), fade, out);
    },
    /** The loud one: sings, bends into its notes and shakes them. */
    solo(n, t) {
      const end = t + n.long + 0.15;
      const loud = env(t, 0.5 * n.loud, 0.006, n.long, 0.09);
      v.chain(tone('sawtooth', n, t, end, { shake: 28, after: 0.18, rate: 5.8 }), v.filter('lowpass', 2600), loud, amped('solo', 7, 3400, 0.24));
    },
    /** The same guitar before the amplifier is turned up. */
    clean: (n, t) => string(n, t, { bright: 3000, dull: 1000, loud: 0.26, ring: 0.6, edge: 0.4 }),
    nylon: (n, t) => string(n, t, { bright: 2800, dull: 800, loud: 0.3, ring: 0.5 }),
    flute(n, t) {
      const end = t + n.long + 0.2;
      const loud = env(t, 0.21 * n.loud, 0.05, n.long, 0.12);
      const shake = { shake: 14, after: 0.25, rate: 5 };
      v.chain(tone('sine', n, t, end, shake), loud);
      v.chain(tone('triangle', n, t, end, shake), v.gain(0.35), loud);
      v.chain(v.noise('white', t, end), v.filter('bandpass', hertz(n.midi) * 2, 3), v.gain(0.35), loud);
      loud.connect(out);
    },
    vibes(n, t) {
      const ring = Math.max(0.5, Math.min(n.long * 1.6, 1.8));
      for (const [ratio, loud, long] of [[1, 0.3, ring], [3.98, 0.1, 0.18], [9.2, 0.03, 0.05]]) {
        v.chain(tone('sine', n, t, t + long * 1.6, { ratio, detune: n.drift }), v.pluck(t, loud * n.loud, 0.002, long), out);
      }
    },
    /** A piano with a cloth over its strings. */
    felt(n, t) {
      string(n, t, { bright: 1500, dull: 450, loud: 0.3, ring: 0.7, edge: 0.15 });
      burst(t, 'bandpass', 700, 1, 0.12 * n.loud, 0.012);
    },
    /** One oscillator, a filter that quacks. */
    buzz(n, t) {
      const end = t + n.long + 0.1;
      const open = v.filter('lowpass', 500, 6);
      open.frequency.setValueAtTime(500, t);
      open.frequency.linearRampToValueAtTime(2600, t + 0.05);
      open.frequency.setTargetAtTime(1100, t + 0.05, 0.12);
      v.chain(tone('sawtooth', n, t, end, { shake: 18 }), open);
      v.chain(tone('square', n, t, end, { ratio: 0.5, shake: 18 }), v.gain(0.4), open);
      v.chain(open, env(t, 0.2 * n.loud, 0.006, n.long, 0.06), out);
    },
    /** Drawbars: sines one over the other, and a click where the key goes down. */
    organ(n, t) {
      const end = t + n.long + 0.06;
      const loud = env(t, 0.16 * n.loud, 0.004, n.long, 0.04);
      for (const [ratio, share] of [[0.5, 0.6], [1, 1], [1.5, 0.6], [2, 0.5], [3, 0.35]]) v.chain(tone('sine', n, t, end, { ratio, shake: 12, after: 0.1, rate: 6.6 }), v.gain(share), loud);
      loud.connect(out);
      burst(t, 'bandpass', 2400, 1, 0.12 * n.loud, 0.006);
    },
  };
  return (n, t) => play[n.inst](n, t);
}
