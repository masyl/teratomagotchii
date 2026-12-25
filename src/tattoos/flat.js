/**
 * Where the water tattoos lie on a flat picture of him (docs/TATTOOS.md part 9). The views from above and LCD draw him from his front in few pixels: there a tattoo lies flat
 * and whole at its place, upright or on a side, not foreshortened, or nobody would know it again. No DOM.
 */
import { dirOf } from '../body/globe.js';

/** Farther round than this it is not seen from the front. */
const SEEN = 0.12;

/** on: `state.tattoos.on` → those one sees, the last put on last: { one, at: [x, y] from his middle, -1 to 1 to the right and down, quarters: turned against the clock }. isBack: from behind, as the mirror has him. */
export function tattoosBefore(on, isBack = false) {
  return on.flatMap((one) => {
    const [x, y, z] = dirOf(one.at);
    const s = isBack ? -1 : 1;
    return z * s < SEEN ? [] : [{ one, at: [x * s, -y], quarters: ((Math.round(one.turn / 90) % 4) + 4) % 4 }];
  });
}
/** Of a picture of `size` × `size` cells turned so: the cell that is seen at column x, row y → [column, row]. */
export function turned(x, y, size, quarters) {
  for (let i = 0; i < quarters; i++) [x, y] = [size - 1 - y, x];
  return [x, y];
}
