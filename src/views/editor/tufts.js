import { DEG, RADIUS, along, cross, dirOf, placeOf, unit } from '../../body/globe.js';
import { BORN, HAIR } from '../../gotchii/hairConfig.js';

/**
 * The hair of a recipe as the game says it (`state.hair`, src/game/hair.js), for the pixel 3D beside him: it draws that and nothing else. A patch that is where he is born with one, as
 * large and as thick and no more than three times as long, keeps the locks of that one; any other is one like those of the hair cream. Pure.
 */

/** The patches of the round one are as thick as can be in a recipe, and half as thick as the cream can make one. */
const THICK = 0.5;
/** Locks in one patch, at most. */
const MOST = 45;

const isNear = (a, b, by) => Math.abs(a - b) < by;
const bornAs = ({ at, size, length, thick, grown = 1 }) => BORN.findIndex((one) => isNear(at[0], one.at[0], 0.1) && isNear(at[1], one.at[1], 0.1) && isNear(size, one.angle * DEG * RADIUS, 0.02) && thick * grown > 0.95 && length <= one.length * HAIR.grow.longest);

/** → { patches, bald } for `control('hair', …)` */
export function hairOf({ parts }, placeOfBorn) {
  const patches = [];
  let left = HAIR.locks - BORN.reduce((sum, { locks }) => sum + locks, 0);
  let others = 0;
  for (const part of parts) {
    if (part.kind !== 'hair' || patches.length === HAIR.patches) continue;
    const { at, size, length, thick, grown = 1 } = part;
    const p = bornAs(part);
    if (p >= 0 && !patches.some(({ id }) => id === `p${p}`)) {
      const first = BORN.slice(0, p).reduce((sum, { locks }) => sum + locks, 0);
      const locks = Array.from({ length: BORN[p].locks }, (_, i) => [...placeOfBorn(first + i), length / BORN[p].length, `b${first + i}`]);
      patches.push({ id: `p${p}`, at: BORN[p].at, size, length: BORN[p].length, thick: THICK, locks });
      continue;
    }
    if (others === HAIR.patches - BORN.length) continue;
    const wide = size / RADIUS;
    const count = Math.min(left, MOST, Math.max(1, Math.round((wide / DEG) ** 2 * HAIR.density * THICK * thick * grown)));
    if (count < 1) continue;
    left -= count;
    const serial = 101 + others++;
    const dir = dirOf(at);
    const a = unit(cross(dir, Math.abs(dir[1]) > 0.98 ? [1, 0, 0] : [0, -1, 0]));
    const b = cross(dir, a);
    // A sunflower spread, as he is born with.
    const locks = Array.from({ length: count }, (_, i) => {
      const [out, turn] = [Math.sqrt((i + 0.5) / count) * wide * 0.92, i * 2.4];
      const aside = along(a.map((v) => v * Math.cos(turn)), b, Math.sin(turn));
      return [...placeOf(along(dir.map((v) => v * Math.cos(out)), aside, Math.sin(out))), 1, serial * 1000 + i];
    });
    patches.push({ id: `c${serial}`, at, size, length: Math.max(0.1, length), thick: THICK * thick, locks });
  }
  return { patches, bald: [] };
}
