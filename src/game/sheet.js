/**
 * What is drawn on the paper (docs/VIEWS.md part 6.5), a part of the game that every view shares: the top sheet, small squares across and down, each bare or of one of the
 * inks (src/util/inks.js). A view with a marker says how the sheet is then (`set`); `Toma draws on Paper.` draws Gotchii on it here. Pure: no DOM, no three.js.
 */
import { INKS } from '../util/inks.js';

/** Squares across and down: two for each cm of the sheet in the pixel 3D. */
export const SHEET = [22, 21];
export const BLANK = '.'.repeat(SHEET[0] * SHEET[1]);
/** Marks as text, a character for each square, row by row from the top left: '.' or the place of the colour in INKS. */
export const isSheet = (marks) => typeof marks === 'string' && marks.length === BLANK.length && new RegExp(`^[.0-${INKS.length - 1}]*$`).test(marks);

/** Gotchii, as Toma draws him: flat, one large eye and a small one, a tooth, three tufts. (No picture may look like Toma himself: docs/VIEWS.md part 11.) */
export const FACE = ['#...#....#', '.#..#...#.', '..######..', '.#......#.', '#.###....#', '#.#.#..#.#', '#.###....#', '.#...##.#.', '..######..'];
/** Where on the sheet there is room for one. */
const ROOM = [[1, 1], [12, 1], [1, 11], [12, 11]];
const square = ([x0, y0], x, y) => (y0 + y) * SHEET[0] + x0 + x;

/** saved: what save() gave; before: what the pixel 3D had on its paper when only it knew. */
export function createSheet({ saved = null, before = null } = {}) {
  let marks = isSheet(saved) ? saved : saved === null && isSheet(before) ? before : BLANK;
  return {
    /** → null, or why not */
    set(to) {
      if (!isSheet(to)) return 'it is not said what is drawn on the paper';
      marks = to;
      return null;
    },
    /** A face where there is room for one, else over what is there. colour: its place in INKS. */
    draw(colour) {
      const isFree = (at) => FACE.every((row, y) => [...row].every((_, x) => marks[square(at, x, y)] === '.'));
      const at = ROOM.find(isFree) ?? ROOM[[...marks].filter((one) => one !== '.').length % ROOM.length];
      const next = [...marks];
      FACE.forEach((row, y) => [...row].forEach((one, x) => one === '#' && (next[square(at, x, y)] = String(colour))));
      marks = next.join('');
    },
    clear: () => void (marks = BLANK),
    get isBlank() {
      return marks === BLANK;
    },
    /** As `state.paper` has it. */
    look: () => marks,
    save: () => (marks === BLANK ? null : marks),
  };
}
