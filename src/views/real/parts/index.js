import { createEye } from './eye.js';
import { atShare, keeper } from './flesh.js';
import { HARD } from './hard.js';
import { livingOf } from './living.js';
import { createSlit } from './mouth.js';

export { withLiving } from './living.js';

/** Looked up so often, s: whether an eye is in the lamp. */
const LOOKS = 0.3;

/** What is hard or wet on him (docs/BODY.md 8.1): eyes, teeth, bones, nails, things, what lies in the slit. at: part 8.2; at.was: the same of the shape of him before this one. → { object, update(seconds, look), dispose() } */
export function createParts(at) {
  const { body, shared } = at;
  const live = livingOf(at);
  const keep = keeper(at, live);
  const eyes = [];
  const slits = [];
  atShare(at.level.cut, () => {
  for (const part of body.parts) {
    if (['under', 'deep'].includes(part.seen)) continue;
    if (part.kind === 'eye') eyes.push({ part, step: createEye(at, part, live, keep).step, light: 0.5, left: 0, ...at.was?.lightOf(part.id) });
    else if (part.kind === 'mouth' || part.kind === 'orifice') slits.push(createSlit(at, part, live, keep));
    else HARD[part.kind]?.(at, part, keep);
  }
  });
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
    const window_ = shared.uWindowTo.value;
    const day = (Math.max(...shared.uWindowColour.value) * Math.max(0, window_.reduce((sum, v, a) => sum + v * out[a], 0))) / Math.hypot(...window_);
    const dark = facing <= 0 || body.rays(position.map((v, a) => v + out[a] * size * 1.3), to).some(({ away: far }) => far > 0.5);
    // Twice the light is always one step more, as for a real eye.
    one.light = Math.min(1, Math.max(0, 0.5 + 0.22 * Math.log2(0.02 + strong * (dark ? 0.04 : 0.25 + 0.75 * facing) + day)));
    return one.light;
  }
  function update(seconds, look) {
    keep.tone.value.set(look.tone);
    for (const one of eyes) one.step(seconds, look, lightOn(one, seconds));
    for (const one of slits) one.step(seconds, look);
    keep.wet.value = body.inside ? 1 : look.wet ?? 0;
  }
  update(0, at.look);
  return {
    object: keep.group, update, dispose: keep.dispose, lives: keep.lives,
    /** While he changes it is not looked again. */
    lightOf(id) {
      const { light, left } = eyes.find(({ part }) => part.id === id) ?? { light: 0.5, left: 0 };
      return { light, left: Math.max(left, LOOKS) };
    },
  };
}
