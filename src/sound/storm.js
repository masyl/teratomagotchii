import { dropsBuffer } from './buffers.js';

/** A storm: heavy rain, wind that rises and falls, distant thunder every 8 to 25 s. */
export function storm(v) {
  const sheet = v.gain(0.3);
  v.chain(v.noise('pink'), v.filter('highpass', 250), v.filter('lowpass', 5000), sheet, v.out);
  v.wander(sheet.gain, 0.26, 0.5, [2, 5]);
  v.chain(v.loop(dropsBuffer(v.ctx, { rate: 420, low: 900, high: 4500, ring: 0.004 })), v.gain(0.6), v.out);

  // The wind: a broad gust, and a thin howl on top.
  for (const { low, high, q, loud } of [
    { low: 180, high: 650, q: 1.6, loud: 0.9 },
    { low: 420, high: 1000, q: 9, loud: 0.5 },
  ]) {
    const band = v.filter('bandpass', low, q);
    const gust = v.gain(0);
    v.chain(v.noise('pink'), band, gust, v.out);
    v.wander(band.frequency, low, high, [2.5, 7]);
    v.wander(gust.gain, loud * 0.15, loud, [2, 6]);
  }

  // The first one comes early, so that rain with wind says "storm" at once.
  v.every(v.random(2, 5), (t) => {
    thunder(v, t);
    return v.random(8, 25);
  });
}

/** A few rolls that overlap, each fainter and darker, then a long rumble that dies away. */
function thunder(v, t) {
  const roar = v.gain(0);
  const dull = v.filter('lowpass', 100, 0.5);
  const far = v.random(0.5, 1);
  dull.frequency.setValueAtTime(v.random(450, 900), t);
  dull.frequency.setTargetAtTime(130, t + 0.4, 2.2);

  const rolls = Math.round(v.random(4, 7));
  let at = t;
  for (let i = 0; i < rolls; i++) {
    const loud = 2.4 * far * v.random(0.5, 1) * (1 - i / (rolls + 2));
    roar.gain.setTargetAtTime(loud, at, v.random(0.05, 0.18));
    at += v.random(0.2, 0.5);
    roar.gain.setTargetAtTime(loud * 0.35, at, v.random(0.25, 0.5));
    at += v.random(0.3, 1);
  }
  roar.gain.setTargetAtTime(0, at, 1.4);
  v.chain(v.noise('brown', t, at + 11), v.filter('highpass', 40), dull, roar, v.pan(v.random(-0.5, 0.5)), v.out);
}
