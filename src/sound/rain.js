import { dropsBuffer } from './buffers.js';

/** Steady rain on a window: the hush of the rain outside, its patter on the glass, single drops. */
export function rain(v) {
  const hush = v.gain(0.3);
  v.chain(v.noise('pink'), v.filter('highpass', 700), v.filter('lowpass', 6500), hush, v.out);
  v.wander(hush.gain, 0.22, 0.42, [3, 8]);

  const patter = v.gain(0.8);
  v.chain(v.loop(dropsBuffer(v.ctx, { rate: 260, low: 1400, high: 6000, ring: 0.003 })), patter, v.out);
  v.wander(patter.gain, 0.6, 1, [2, 6]);

  // A drop on the pane: a short knock whose pitch falls.
  v.every(0.4, (t) => {
    const pitch = v.random(700, 2100);
    const ring = v.random(0.03, 0.08);
    const drop = v.osc('sine', pitch, t, t + 0.2);
    drop.frequency.setValueAtTime(pitch * 1.5, t);
    drop.frequency.exponentialRampToValueAtTime(pitch, t + 0.015);
    v.chain(drop, v.pluck(t, 0.12 * v.random(0.3, 1) ** 2, 0.001, ring), v.pan(v.random(-0.8, 0.8)), v.out);
    return v.random(0.05, 0.7);
  });
}
