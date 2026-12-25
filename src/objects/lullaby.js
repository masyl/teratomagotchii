import { clamp } from '../util/math.js';
import { mulberry32 } from '../util/rng.js';

/** The lullaby of the music box, as notes and nothing else: for the box in 3D (musicbox.js) and for the view from above. */
export const STEPS = 6; // in a bar

const F = 77; // the F two octaves over the middle C's neighbour, in half tones (MIDI)
const SCALE = [0, 2, 4, 5, 7, 9, 11];
/** The chords by bar, on this degree of the scale: a question, an answer, the question again, home. */
const BARS = [0, 5, 3, 4, 0, 5, 4, 0];

/** The one tune on its drum, made up by rule from `seed`: 48 steps, each { high, low }: a note (MIDI) or null. */
export function makeTune(seed = 7) {
  const rng = mulberry32(seed);
  const note = (degree) => F + 12 * Math.floor(degree / 7) + SCALE[((degree % 7) + 7) % 7];
  const steps = Array.from({ length: BARS.length * STEPS }, () => ({ high: null, low: null }));
  let at = 4;
  BARS.forEach((root, bar) => {
    const first = bar * STEPS;
    steps[first].low = note(root) - 24 + (root > 3 ? 0 : 12);
    steps[first + 3].low = note(root + 4) - 24;
    // The question comes back as it was.
    if (bar === 4 || bar === 5) {
      for (let i = 0; i < STEPS; i++) steps[first + i].high = steps[first - 4 * STEPS + i].high;
      return;
    }
    const last = bar === BARS.length - 1;
    for (const i of last ? [0, 3] : [0, 2, 3, 5]) {
      if ((i === 2 || i === 5) && rng() < 0.35) continue;
      if (i === 0 || i === 3) {
        // On the beat: the note of the chord that is nearest to where the tune is going.
        const aim = at + (rng() < 0.5 ? -1 : 1) * (1 + Math.floor(rng() * 2));
        at = [-1, 0, 1].flatMap((o) => [0, 2, 4].map((third) => root + third + 7 * o)).filter((d) => d >= -1 && d <= 8).sort((a, b) => Math.abs(a - aim) - Math.abs(b - aim))[0];
      } else at = clamp(at + (rng() < 0.6 ? -1 : 1), -1, 8);
      if (last) at = i ? 0 : 2;
      steps[first + i].high = note(at);
    }
  });
  return steps;
}
