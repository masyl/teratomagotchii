/** The water tattoos on him, seen from above (docs/TATTOOS.md part 9): one pixel of the screen for one of theirs, in the sixteen colours. */
import { SPOTS } from '../../game/tattoos.js';
import { tattoosBefore, turned } from '../../tattoos/flat.js';
import { GRID, pixelsOf } from '../../tattoos/pixels.js';
import { dithers } from './screen.js';

/** Letter of src/tattoos/pixels.js → number of palette.js: there is no green, so what is green is of the night blues. */
const COLOUR = { k: 0, w: 7, g: 15, c: 6, t: 1, y: 3, s: 15, b: 13, r: 5, n: 14, d: 13, o: 2, p: 6, l: 6, v: 4, m: 12, F: 15, S: 14, P: 6, V: 4, u: 15, U: 14 };
/** Its middle comes no nearer to his edge, of 1. */
const INSIDE = 0.78;

/** on: `state.tattoos.on`; [x, y]: his middle; [rx, ry]: half of him; isOn(x, y): whether that is he; scale: how large he is, of 1; isBack: seen from behind, as the mirror has him. */
export function drawTattoos(screen, on, [x, y], [rx, ry], isOn, { scale = 1, isBack = false } = {}) {
  const size = Math.round(GRID * scale);
  for (const { one, at, quarters } of tattoosBefore(on ?? [], isBack)) {
    const rows = pixelsOf(one.design);
    const [left, top] = [Math.round(x + at[0] * INSIDE * rx - size / 2), Math.round(y + at[1] * INSIDE * ry - size / 2)];
    for (let j = 0; j < size; j++) {
      for (let i = 0; i < size; i++) {
        const [u, v] = turned(Math.floor((i + 0.5) / scale), Math.floor((j + 0.5) / scale), GRID, quarters);
        const letter = rows[v]?.[u];
        if (!letter || letter === '.' || !isOn(left + i + 0.5, top + j + 0.5)) continue;
        const rest = (parseInt(one.left[Math.floor((v * SPOTS) / GRID) * SPOTS + Math.floor((u * SPOTS) / GRID)], 16) / 15) * (1 - 0.3 * one.wear);
        if (rest > 0.95 || dithers(left + i, top + j, rest)) screen.put(left + i, top + j, COLOUR[letter]);
      }
    }
  }
}
