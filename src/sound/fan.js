/** A soft fan: smooth moving air, the slow flutter of the blades, a low motor hum. */
export function fan(v) {
  const air = v.gain(0.5);
  v.chain(v.noise('pink'), v.filter('highpass', 120), v.filter('lowpass', 1100, 0.5), air, v.out);
  v.swing(air.gain, 0.05, 6.3);
  v.swing(air.gain, 0.03, 0.31);

  // Mains hum at 60 Hz and its multiples; the upper ones are what small speakers can play.
  const motor = v.gain(1);
  v.swing(motor.gain, 0.12, 6.3);
  motor.connect(v.out);
  for (const [hertz, loud] of [[60, 0.05], [120, 0.045], [181, 0.012], [240, 0.012]]) v.osc('sine', hertz).connect(v.gain(loud)).connect(motor);
}
