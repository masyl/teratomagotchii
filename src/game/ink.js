/**
 * What is drawn on Gotchii's skin with a marker (docs/VIEWS.md part 6.5), a part of the game that every view shares: which of the fine cells of his globe (src/body/cells.js)
 * have ink, of which colour, and how much of it is left. A view with a marker, or that knows where the sponge was, says how it is then (`set`); a wash of the text takes
 * half of all of it. Every view draws of it what it can. Pure: no DOM, no three.js.
 *
 * A mark is one whole number, as saved games always had it: the triangle × 100, the colour (its place in INKS) × 10, how much is left in ninths (1..9); and over that,
 * unless it is the whole triangle, a bit for each cell that is so, × 1 000 000. `cellsOf` takes them apart.
 */
import { CELLS, TRIANGLES, cellAt, middleOf } from '../body/cells.js';
import { DEG, dirOf, dot, frameAt } from '../body/globe.js';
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

/** Where Toma draws a star when he only says so, one after the other: on his forehead, his cheeks, his belly. */
const PLACES = [[-6, 40], [44, -2], [-46, -8], [16, -34], [-22, -36], [70, 26], [-74, 30]];
/** A star of five points in one line, and how wide that is, as sines. */
const STAR = { size: 0.21, wide: 0.024 };
const TIPS = Array.from({ length: 6 }, (_, i) => ((a) => [Math.sin(a) * STAR.size, Math.cos(a) * STAR.size])(i * 2 * 72 * DEG));
const fromLine = ([x, y], [ax, ay], [bx, by]) => (([dx, dy]) => ((t) => Math.hypot(x - ax - dx * t, y - ay - dy * t))(Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))))([bx - ax, by - ay]);
/** The cells that a star there covers: triangle → bits. */
function starAt(place) {
  const dir = dirOf(place);
  const { east, north } = frameAt(dir);
  const found = new Map();
  for (let triangle = 0; triangle < TRIANGLES; triangle++) for (let cell = 0; cell < CELLS; cell++) {
    const at = middleOf(triangle, cell);
    if (dot(at, dir) < 0.95) continue;
    const spot = [dot(at, east), dot(at, north)];
    if (TIPS.slice(1).some((tip, i) => fromLine(spot, TIPS[i], tip) < STAR.wide)) found.set(triangle, (found.get(triangle) ?? 0) + 2 ** cell);
  }
  return found;
}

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
    /** A star, where there is none yet. colour: its place in INKS. */
    star(colour) {
      const has = (found) => marks.map(markOf).some(({ triangle }) => found.has(triangle));
      const all = PLACES.map(starAt);
      const found = all.find((one) => !has(one)) ?? all[marks.length % all.length];
      const under = marks.filter((mark) => !found.has(markOf(mark).triangle));
      change([...under, ...[...found].map(([triangle, cells]) => numberOf({ triangle, colour, left: 9, cells }))]);
    },
    clear: () => change([]),
    /** As `state.ink` has it: the marks. The same list until something changes. */
    look: () => marks,
    save: () => marks,
  };
}
