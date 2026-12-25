/**
 * The marker on him for a view that draws him flat: `state.ink` (docs/VIEWS.md part 6.5) as points of his front, or of his back as a mirror behind him has it. Pure.
 */
import { DEG } from '../../body/globe.js';
import { cellsOf } from '../../game/ink.js';
import { INKS } from '../../util/inks.js';

const known = new WeakMap();
/** marks: `state.ink` → { front, back }: each [{ x, y: -1 to 1, to the right and down, ink: its place in INKS, left: 0..1 }]. Kept for as long as the list is. */
export function flatInk(marks) {
  if (!marks?.length) return NONE;
  let flat = known.get(marks);
  if (!flat) {
    flat = { front: [], back: [] };
    for (const { at: [az, el], colour, left } of cellsOf(marks)) {
      const near = Math.cos(az * DEG) * Math.cos(el * DEG);
      flat[near > 0 ? 'front' : 'back'].push({ x: Math.sin(az * DEG) * Math.cos(el * DEG), y: -Math.sin(el * DEG), ink: INKS.indexOf(colour), left });
    }
    known.set(marks, flat);
  }
  return flat;
}
const NONE = Object.freeze({ front: [], back: [] });
