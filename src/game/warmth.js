/**
 * How warm Gotchii's skin is, 0..1: `Gotchii has Warmth 0.4.` (docs/VIEWS.md part 6.5). A view that knows more of it by the second, as the room in 3D does (the bottle held
 * against him, a cold mist), says it (`control('warmth', …)`); else it goes with the time that passes here, by the same numbers. Pure.
 */
import { CARE } from '../gotchii/careConfig.js';

/** After so many seconds more. is(fact): whether that is so. */
export function warmthAfter(now, seconds, is) {
  const { warmth } = CARE.comfort;
  const isBall = is('Gotchii is Inside Out');
  const isUnder = is('Blanket is on Gotchii') && isBall;
  const isWrapped = is('Sock is on Gotchii');
  const { to, rate } = is('Bottle is at Gotchii') ? (isUnder || (isWrapped && isBall) ? warmth.under : warmth.beside) : { to: 0, rate: 0 };
  if (now < to) return Math.min(to, now + rate * seconds);
  return Math.max(to, now - (isUnder || isWrapped ? warmth.coolsCovered : warmth.cools) * seconds);
}
