/** Songs, as notes { at, long, from, to, loud }: seconds, and pitches as multiples of the bird's own. */
const SONGS = {
  chirps: (v) =>
    Array.from({ length: Math.round(v.random(1, 4)) }, (_, i) => ({ at: i * 0.17 + v.random(0, 0.03), long: 0.07, from: 1.45, to: 0.95, loud: 1 })),
  trill(v) {
    const step = v.random(0.055, 0.085);
    const count = Math.round(v.random(6, 14));
    return Array.from({ length: count }, (_, i) => ({ at: i * step, long: step * 0.75, from: i % 2 ? 1.2 : 1, to: i % 2 ? 1.05 : 1.12, loud: 0.45 + (0.45 * i) / count }));
  },
  whistle: () => [
    { at: 0, long: 0.2, from: 0.92, to: 1.08, loud: 0.8 },
    { at: 0.26, long: 0.28, from: 0.84, to: 0.8, loud: 0.7 },
  ],
  tweet: () => [
    { at: 0, long: 0.06, from: 0.85, to: 1.3, loud: 0.8 },
    { at: 0.075, long: 0.09, from: 1.35, to: 0.8, loud: 1 },
  ],
};

/** pitch: Hz. pan: -1..1. near: loudness. echo: how much of the garden comes with it. rest: s between songs. */
const BIRDS = [
  { type: 'sine', pitch: 3300, pan: -0.55, near: 1, echo: 0.25, rest: [1.5, 6], songs: ['chirps', 'tweet', 'trill'] },
  { type: 'triangle', pitch: 4500, pan: 0.5, near: 0.55, echo: 0.35, rest: [3, 9], songs: ['trill', 'chirps'] },
  { type: 'sine', pitch: 2400, pan: 0.15, near: 0.6, echo: 0.6, rest: [5, 14], songs: ['whistle', 'whistle', 'tweet'] },
  { type: 'sine', pitch: 5400, pan: -0.85, near: 0.3, echo: 0.7, rest: [2, 8], songs: ['tweet', 'chirps'] },
];

/** A few birds that sing now and then, over the faint air of a garden. */
export function birds(v) {
  v.chain(v.noise('pink'), v.filter('bandpass', 700, 0.4), v.gain(0.012), v.out);
  const garden = v.room(1.6);
  garden.connect(v.out);

  BIRDS.forEach((bird, i) => {
    const near = v.pan(bird.pan);
    near.connect(v.out);
    v.chain(near, v.gain(bird.echo), garden);
    v.every(i * v.random(0.8, 1.6), (t) => sing(v, bird, near, t) + v.random(...bird.rest));
  });
}

/** One song on one oscillator. → its length, s */
function sing(v, bird, near, t) {
  const notes = SONGS[v.pick(bird.songs)](v);
  const pitch = bird.pitch * v.random(0.93, 1.07);
  const loud = 0.25 * bird.near * v.random(0.6, 1);
  const { at, long } = notes.at(-1);
  const beak = v.gain(0);
  const syrinx = v.osc(bird.type, pitch, t, t + at + long + 0.05);
  for (const note of notes) {
    const on = t + note.at;
    syrinx.frequency.setValueAtTime(pitch * note.from, on);
    syrinx.frequency.exponentialRampToValueAtTime(pitch * note.to, on + note.long);
    beak.gain.setValueAtTime(0, on);
    beak.gain.linearRampToValueAtTime(loud * note.loud, on + note.long * 0.25);
    beak.gain.linearRampToValueAtTime(0, on + note.long);
  }
  v.chain(syrinx, beak, near);
  return at + long;
}
