/**
 * Toma's hands on the dots, as he sees them himself (docs/VIEWS.md part 11): they come in from the lower edge of the picture, the backs of them toward him, the
 * right one at the right. The right one is written out; mirrored, it is the left.
 */
import { WIDE } from './dots.js';

/** The picture ends above the row where the name stands: from there the hands come in. */
export const EDGE = 53;
/** Where a fist waits with what it holds: its middle and its topmost row. */
export const REST = { left: [8, 43], right: [WIDE - 10, 43] };

/** Closed around something that stands out over it: four knuckles, the thumb at the inner side. */
const FIST = [
  '...###########..',
  '..#oo#oo#oo#oo#.',
  '..#oo#oo#oo#oo##',
  '.##oooooooooo##.',
  '#oo##oooooooo##.',
  '#ooo##ooooooo##.',
  '.##oooooooooo#..',
  '..##oooooooo##..',
  '...#oooooooo#...',
];
const OPEN = [
  '.......###........',
  '...###.#oo###.....',
  '...#oo##oo#oo##...',
  '...#oo#oo#oo#oo#..',
  '...#oo#oo#oo#oo#..',
  '...#oo#oo#oo#oo##.',
  '##.#oo#oo#oo#oo##.',
  '#o##ooooooooooo##.',
  '#oo#ooooooooooo##.',
  '.#oooooooooooo##..',
  '..##oooooooooo#...',
  '....#oooooooo#....',
];
/** The first finger out, the one next to the thumb. */
const POINT = [
  '..####..........',
  '..#oo#..........',
  '..#oo#..........',
  '..#oo#..........',
  '..#oo#..........',
  '..#oo########...',
  '..#oo#oo#oo#o#..',
  '###oo#oo#oo#o##.',
  '#o#oooooooooo##.',
  '#oo#ooooooooo##.',
  '.##ooooooooo##..',
  '...#oooooooo#...',
];
const HANDS = { fist: FIST, open: OPEN, point: POINT };
/** From the finger's end to the middle of the hand, for the right one. */
const TIP = { point: 4 };

/**
 * A hand: its fingers' ends at x, y; root: where its arm would like to leave the picture at the lower edge. It goes no flatter than an arm can.
 */
export function drawHand(p, x, y, { left = false, kind = 'open', root = x } = {}) {
  const rows = HANDS[kind];
  const middle = Math.round(x + (left ? -1 : 1) * (TIP[kind] ?? 0));
  const top = Math.round(y);
  const wrist = top + rows.length - 1;
  const down = Math.max(0, EDGE - wrist);
  const over = Math.max(-down * 0.8, Math.min(down * 0.8, root - middle));
  const at = (cy) => Math.round(middle + (down ? (over * (cy - wrist)) / down : 0));
  for (let cy = wrist; cy <= EDGE; cy++) {
    for (let cx = at(cy) - 5; cx <= at(cy) + 6; cx++) p.set(cx, cy, 0);
    for (const edge of [-4, 5, left ? -5 : 6]) p.set(at(cy) + edge, cy);
  }
  p.rows(rows, middle - rows[0].length / 2 + 1, top, { flip: left, halo: 1 });
}
