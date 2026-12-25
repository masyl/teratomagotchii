/**
 * What is drawn on Gotchii's skin with a marker (docs/VIEWS.md part 6.5), a part of the game that every view shares: which of the fine cells of his globe (src/body/cells.js)
 * have ink, of which colour, and how much of it is left. A view with a marker, or that knows where the sponge was, says how it is then (`set`); a wash of the text takes
 * half of all of it. Every view draws of it what it can. Pure: no DOM, no three.js.
 *
 * A mark is one whole number, as saved games always had it: the triangle × 100, the colour (its place in INKS) × 10, how much is left in ninths (1..9); and over that,
 * unless it is the whole triangle, a bit for each cell that is so, × 1 000 000. `cellsOf` takes them apart.
 */
import { CELLS, TRIANGLES, cellAt } from '../body/cells.js';
import { INKS } from '../util/inks.js';

const SOME = 1e6;
const WHOLE = 2 ** CELLS - 1;
/** Of what is left, a wash that nobody said the place of takes so many ninths. */
const WASH = 5;

/** A mark → { triangle, colour, left: 1..9, cells: bits }, or null when it is none. */
export function markOf(number) {
  if (!Number.isSafeInteger(number) || number < 0) return null;
  const cells = Math.floor(number / SOME) || WHOLE;
  const n = number % SOME;
  const [triangle, colour, left] = [Math.floor(n / 100), Math.floor(n / 10) % 10, n % 10];
  return triangle < TRIANGLES && colour < INKS.length && left && cells <= WHOLE ? { triangle, colour, left, cells } : null;
}
const numberOf = ({ triangle, colour, left, cells }) => (cells === WHOLE ? 0 : cells * SOME) + triangle * 100 + colour * 10 + left;
const isPart = (cells, cell) => Math.floor(cells / 2 ** cell) % 2 === 1;

/** What is drawn, cell by cell: [{ at: [azimuth, elevation], colour: '#rrggbb', left: 0..1 }]. */
export const cellsOf = (marks) =>
  marks.map(markOf).filter(Boolean).flatMap(({ triangle, colour, left, cells }) => Array.from({ length: CELLS }, (_, cell) => cell).filter((cell) => isPart(cells, cell)).map((cell) => ({ at: cellAt(triangle, cell), colour: INKS[colour], left: left / 9 })));

/** saved: what save() gave; before: the marks of the record `gotchii` of the pixel 3D from when only it knew them. */
export function createInk({ saved = null, before = null } = {}) {
  const tidy = (list) => (Array.isArray(list) ? list.map(markOf).filter(Boolean).map(numberOf) : []);
  let marks = tidy(saved ?? before);
  /** The views that say what their sponge took off, by id: a wash of theirs is in it already. */
  const located = new Set();
  const change = (to) => (JSON.stringify(to) === JSON.stringify(marks) ? marks : (marks = to));
  return {
    /** given: { marks }: all that is drawn now; washed: where the sponge of that view (`by`) was is in it. → null, or why not */
    set(given, by) {
      if (!Array.isArray(given?.marks)) return 'it is not said what is drawn on him';
      if (given.washed) located.add(by);
      change(tidy(given.marks));
      return null;
    },
    /** He was washed. Whoever did not say where washed all of him. */
    washed(by) {
      if (!located.has(by) && marks.length) change(marks.map(markOf).map((mark) => ({ ...mark, left: mark.left - WASH })).filter(({ left }) => left > 0).map(numberOf));
    },
    clear: () => change([]),
    /** As `state.ink` has it: the marks. The same list until something changes. */
    look: () => marks,
    save: () => marks,
  };
}
