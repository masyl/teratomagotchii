import { createEye } from './eye.js';
import { keeper } from './flesh.js';
import { HARD } from './hard.js';
import { livingOf } from './living.js';
import { createSlit } from './mouth.js';

export { withLiving } from './living.js';

/** Looked up so often, s: whether an eye is in the lamp. */
const LOOKS = 0.3;

/** What is hard or wet on him (docs/BODY.md 8.1): eyes, teeth, bones, nails, things, what lies in the slit. at: part 8.2. → { object, update(seconds, look), dispose() } */
export function createParts(at) {
  const { body, shared } = at;
  const live = livingOf(at);
  const keep = keeper(at, live);
  const eyes = [];
  const slits = [];
  for (const part of body.parts) {
    if (['under', 'deep'].includes(part.seen)) continue;
    if (part.kind === 'eye') eyes.push({ part, step: createEye(at, part, live, keep).step, light: 0.5, left: 0 });
    else if (part.kind === 'mouth' || part.kind === 'orifice') slits.push(createSlit(at, part, live, keep));
    else HARD[part.kind]?.(at, part, keep);
  }
  /** How much of the lamp an eye sees, 0 … 1: for its pupil. */
  function lightOn(one, seconds) {
    one.left -= seconds;
    if (one.left > 0) return one.light;
    one.left = LOOKS;
    const { position, out, size } = one.part;
    const to = shared.uLampAt.value.map((v, a) => v - position[a]);
    const away = Math.hypot(...to);
    const facing = to.reduce((sum, v, a) => sum + v * out[a], 0) / away;
    const strong = (Math.max(...shared.uLampColour.value) * 900) / (away * away);
    const dark = facing <= 0 || body.rays(position.map((v, a) => v + out[a] * size * 1.3), to).some(({ away: far }) => far > 0.5);
    one.light = Math.min(1, (dark ? 0.12 : 0.25 + 0.75 * facing) * Math.min(1.2, strong / 2.5));
    return one.light;
  }
  function update(seconds, look) {
    keep.tone.value.set(look.tone);
    for (const one of eyes) one.step(seconds, look, lightOn(one, seconds));
    for (const one of slits) one.step(seconds, look);
    keep.wet.value = body.inside ? 1 : look.wet ?? 0;
  }
  update(0, at.look);
  return { object: keep.group, update, dispose: keep.dispose };
}
