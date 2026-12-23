import { createBand } from './band.js';

/**
 * The radio itself: what a small cheap speaker makes of a station (ARCHITECTURE §11). Everything becomes one channel, is
 * squeezed, a little overdriven and robbed of its lows and highs, with hiss and mains hum added.
 */

/** Where it stands: to the right. */
const PAN = 0.35;
/** The static between two stations, s, and when the new one is found. */
const STATIC = { long: 0.75, found: 0.45 };
/** Notes are put on the clock in lots of this many seconds. */
const LOT = 0.5;

const drive = Float32Array.from({ length: 2049 }, (_, i) => {
  const x = i / 1024 - 1;
  return (Math.tanh(1.7 * x + 0.12) - Math.tanh(0.12)) / 1.7; // lopsided, as a worn cone is
});

/**
 * The recipe of one station on the radio, for createVoice (voice.js).
 * clock()   the station's time now, s; it goes on when nobody listens
 * tuning    begin with the static of the dial
 * heard(n)  called for each note, with its time on the audio clock in `t`
 * wire(params)  is given what the knobs move while it plays: { clear, loud }, the gains of the station and of the whole
 */
export const radio = (station, { clock, tuning = false, heard = () => {}, wire = () => {} }) => (v) => {
  const { ctx } = v;
  const set = new GainNode(ctx, { gain: 1, channelCount: 1, channelCountMode: 'explicit' });
  const box = v.filter('peaking', 1050, 0.9, 5);
  const loud = v.gain(1);
  const clear = v.gain(1);
  v.chain(
    set,
    v.filter('highpass', 90),
    new DynamicsCompressorNode(ctx, { threshold: -20, knee: 10, ratio: 5, attack: 0.006, release: 0.18 }),
    new WaveShaperNode(ctx, { curve: drive, oversample: '2x' }),
    v.filter('highpass', 240, 0.8),
    v.filter('highpass', 170, 0.7),
    box,
    v.filter('peaking', 2500, 5, 4), // something in there is loose
    v.filter('lowpass', 4600, 0.8),
    v.filter('lowpass', 6000, 0.6),
    loud,
    v.pan(PAN),
    v.out,
  );
  /** What does not come from the station: straight into the speaker. */
  const air = new GainNode(ctx, { gain: 1, channelCount: 1, channelCountMode: 'explicit' });
  air.connect(box);
  v.chain(v.noise('white'), v.filter('highpass', 1500), v.gain(0.012), air);
  for (const [hertz, loud] of [[120, 0.02], [180, 0.007], [240, 0.008], [360, 0.004]]) v.osc('sine', hertz).connect(v.gain(loud)).connect(air);

  const program = v.gain(1);
  program.connect(clear).connect(set);
  wire({ clear: clear.gain, loud: loud.gain });
  const start = ctx.currentTime + 0.02;
  if (tuning) {
    program.gain.setValueAtTime(0, start);
    program.gain.setValueAtTime(0, start + STATIC.found);
    program.gain.linearRampToValueAtTime(1, start + STATIC.long);
    crackle(v, air, start);
  }

  const band = createBand(v, program);
  const ahead = clock() - ctx.currentTime;
  v.every(0, (t) => {
    for (const note of station.notes(t + ahead, t + ahead + LOT)) {
      const at = note.at - ahead;
      band(note, at);
      heard({ ...note, t: at });
    }
    return LOT;
  });
};

/**
 * What the dial finds between two stations, for createVoice: static in gusts, and the whistle of a carrier that falls as it comes nearer.
 * `wire` is given { noise, loud, whistle, hertz }: the gains of the static, of the whole and of the whistle, and its pitch.
 */
export const between = (wire) => (v) => {
  const loud = v.gain(1);
  const noise = v.gain(0);
  const whistle = v.gain(0);
  const gusts = v.gain(0.6);
  const band = v.filter('bandpass', 1600, 0.5);
  v.chain(v.noise('white'), band, gusts, noise, v.filter('highpass', 380), v.filter('lowpass', 4600, 0.8), loud, v.pan(PAN), v.out);
  const carrier = v.osc('sine', 1200);
  v.chain(carrier, whistle, loud);
  v.wander(band.frequency, 1000, 2600, [0.15, 0.6]);
  v.wander(gusts.gain, 0.35, 1, [0.04, 0.16]);
  wire({ noise: noise.gain, loud: loud.gain, whistle: whistle.gain, hertz: carrier.frequency });
};

/** On the way to a station that was chosen by its name: noise that comes and goes in gusts, and the whistle of a carrier passing by. */
function crackle(v, to, t) {
  const end = t + STATIC.long;
  const gusts = v.gain(0);
  gusts.gain.setValueAtTime(0, t);
  for (let at = t + 0.02; at < end - 0.12; at += v.random(0.03, 0.09)) gusts.gain.linearRampToValueAtTime(v.random(0.15, 0.7), at);
  gusts.gain.linearRampToValueAtTime(0, end);
  const band = v.filter('bandpass', 1200, 0.7);
  band.frequency.setValueAtTime(v.random(700, 1200), t);
  band.frequency.exponentialRampToValueAtTime(v.random(2200, 3600), end);
  v.chain(v.noise('white', t, end), band, gusts, to);
  const whistle = v.osc('sine', 2400, t, end);
  whistle.frequency.setValueAtTime(v.random(2400, 3200), t);
  whistle.frequency.exponentialRampToValueAtTime(v.random(300, 500), t + STATIC.found);
  v.chain(whistle, v.pluck(t, 0.05, 0.05, STATIC.found), to);
}
