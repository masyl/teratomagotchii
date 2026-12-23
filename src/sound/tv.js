/** First two formants of a few vowels, Hz. */
const VOWELS = [[750, 1200], [520, 1800], [310, 2200], [490, 900], [340, 800], [500, 1400], [640, 1600]];

/** pitch: Hz of the voice. size: how much higher its formants lie. pace: s per syllable. */
const SPEAKERS = [
  { pitch: 105, size: 1, pace: 0.19 },
  { pitch: 205, size: 1.17, pace: 0.16 },
  { pitch: 135, size: 1.05, pace: 0.15 },
  { pitch: 175, size: 1.12, pace: 0.21 },
];

/** A television in the next room: people talking, now and then a bit of music, all behind a wall. */
export function tv(v) {
  const set = v.gain(1);
  // The wall lets the lows through; the room it stands in adds a short echo.
  const wall = v.filter('lowpass', 560);
  const room = v.room(0.7);
  set.connect(wall);
  v.chain(set, v.gain(0.4), room, wall);
  v.chain(wall, v.filter('lowpass', 700), v.filter('highpass', 90), v.filter('peaking', 230, 0.8, 4), v.out);

  v.chain(v.noise('pink'), v.gain(0.03), set);
  talk(v, set);
  v.every(v.random(5, 12), (t) => tune(v, set, t) + v.random(18, 45));
}

/** Babble with the rhythm and melody of speech: a buzz and some breath, shaped by moving formants. */
function talk(v, set) {
  const buzz = v.osc('sawtooth', 120);
  const mouth = v.gain(0);
  buzz.connect(mouth);
  v.chain(v.noise('pink'), v.gain(0.4), mouth);
  const formants = [v.filter('bandpass', 500, 5), v.filter('bandpass', 1400, 7)];
  formants.forEach((formant, i) => v.chain(mouth, formant, v.gain([1.6, 1][i]), set));

  let speaker = v.pick(SPEAKERS);
  let count = 0;
  let said = 0;
  v.every(0.05, (t) => {
    if (said === count) {
      // A new sentence, sometimes by someone else.
      said = 0;
      count = Math.round(v.random(4, 15));
      if (Math.random() < 0.4) speaker = v.pick(SPEAKERS.filter((other) => other !== speaker));
    }
    said++;
    const last = said === count;
    const long = speaker.pace * v.random(0.7, 1.35) * (last ? 1.5 : 1);
    const loud = v.random(0.45, 1) * (last ? 0.7 : 1);
    // The voice falls over a sentence, with stresses on the way.
    buzz.frequency.setTargetAtTime(speaker.pitch * (1.18 - (0.33 * said) / count) * v.random(0.93, 1.12), t, 0.035);
    v.pick(VOWELS).forEach((hertz, i) => formants[i].frequency.setTargetAtTime(hertz * speaker.size, t, 0.025));
    mouth.gain.setTargetAtTime(loud, t, 0.015);
    mouth.gain.setTargetAtTime(last ? 0 : loud * v.random(0.05, 0.4), t + long * 0.6, 0.025);
    if (!last) return long;
    return long + (Math.random() < 0.25 ? v.random(1, 2.2) : v.random(0.25, 0.8));
  });
}

/** Four bars of show music, faint: chords, a bass and a little melody. → its length, s */
function tune(v, set, t) {
  const root = 196 * 2 ** (Math.round(v.random(-3, 4)) / 12);
  const beat = v.random(0.26, 0.36);
  const note = (type, steps, at, long, loud) =>
    v.chain(v.osc(type, root * 2 ** (steps / 12), at, at + long * 1.5 + 0.05), v.pluck(at, loud, 0.015, long), set);
  const bars = [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14]];
  bars.forEach((chord, bar) => {
    const start = t + bar * 4 * beat;
    for (const step of chord) note('triangle', step, start, beat * 4, 0.05);
    for (const half of [0, 2]) note('triangle', chord[0] - 12, start + half * beat, beat * 1.6, 0.13);
    for (let i = 0; i < 4; i++) if (Math.random() < 0.8) note('square', v.pick(chord) + 12, start + i * beat, beat, 0.035);
  });
  return bars.length * 4 * beat;
}
