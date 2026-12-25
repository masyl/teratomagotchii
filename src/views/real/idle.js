import { clamp } from '../../body/globe.js';
import { dice } from './parts/life.js';

/** What he does by himself beside breath and blinks (docs/BODY.md 7.1): he sags a little and comes back; his eye goes to the pointer, late, and not always. Pure. */

const SAG = { most: 0.026, tired: 0.02 };

/** → { step(seconds, { tired, asleep, pointer }) → { squeeze: { tall, wide }, gaze: [aside, up] } }; pointer: the way from the eye to where the pointer is, degrees aside and up, or null. */
export function createIdle(seed) {
  const random = dice(seed, 'idle');
  const between = (a, b) => a + (b - a) * random();
  let [sag, next, looks, until] = [0, between(5, 11), false, between(1.5, 4)];
  let gaze = [0, 0];
  return {
    step(seconds, { tired = 0, asleep = false, pointer = null } = {}) {
      next -= seconds;
      if (next <= 0) {
        // As when one lets out a breath: down, for a while, and up again.
        sag = sag ? 0 : between(0.35, 1);
        next = sag ? between(4, 9) : between(9, 24);
      }
      until -= seconds;
      if (until <= 0) {
        looks = !looks && random() < 0.75 - 0.5 * tired;
        until = looks ? between(1.6, 5) : between(2.5, 9);
      }
      gaze = looks && pointer && !asleep ? [clamp(pointer[0], -24, 24), clamp(pointer[1], -16, 16)] : [0, 0];
      const down = SAG.most * Math.max(sag, asleep ? 0.8 : 0) + SAG.tired * tired;
      return { squeeze: { tall: 1 - down, wide: 1 + down * 0.45 }, gaze };
    },
  };
}
