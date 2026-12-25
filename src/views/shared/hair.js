/**
 * His hair for a view that draws him flat, from the front (from above, the device): `state.hair` (docs/VIEWS.md part 6.4) as a few tufts. Pure.
 */
import { DEG } from '../../body/globe.js';
import { BORN, HAIR } from '../../gotchii/hairConfig.js';
import { placeOfBorn } from '../../game/hair.js';

const flatOf = ([az, el]) => ({ x: Math.sin(az * DEG) * Math.cos(el * DEG), y: -Math.sin(el * DEG), near: Math.cos(az * DEG) * Math.cos(el * DEG) });
/** The locks that he is born with, patch by patch, from the left to the right. */
const NAMES = BORN.map(({ locks }, p) => {
  const first = BORN.slice(0, p).reduce((sum, { locks: before }) => sum + before, 0);
  return Array.from({ length: locks }, (_, i) => first + i).sort((a, b) => flatOf(placeOfBorn(a)).x - flatOf(placeOfBorn(b)).x).map((i) => `b${i}`);
});

/**
 * → null as long as it is his own, or
 * { born: the three patches he is born with, each { longs: how long each lock is from the left to the right (1: as at first, 0: gone), style: null as long as it is hardly combed },
 *   more: those of the hair cream that are seen from the front: [{ x, y: -1 to 1, to the right and down, long, style }] }
 */
export function flatHair(hair) {
  if (!hair || hair.own) return null;
  const styleOf = ({ style, set }) => (set >= 0.25 ? style : null);
  const born = NAMES.map((names, p) => {
    const patch = hair.patches.find(({ id }) => id === `p${p}`);
    const longs = new Map(patch?.locks.map(([, , long, name]) => [name, long]));
    return { longs: names.map((name) => longs.get(name) ?? 0), style: patch ? styleOf(patch) : null };
  });
  const more = hair.patches.filter(({ id }) => id[0] !== 'p').map((patch) => ({ ...flatOf(patch.at), long: patch.locks.reduce((sum, [, , long]) => sum + long, 0) / patch.locks.length, style: styleOf(patch) })).filter(({ near }) => near > -0.15);
  return { born, more };
}
/** The lock `part` (0 to 1) of the way through them. */
export const longAt = (longs, part) => longs[Math.min(longs.length - 1, Math.floor(part * longs.length))];
export const isStub = (long) => long > 0 && long < HAIR.short;
