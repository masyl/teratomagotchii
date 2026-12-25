/**
 * Toma's hands on the dots, as he sees them himself (docs/VIEWS.md part 11): their fingers away from him, the backs of them toward him, the right one at the
 * right. Each is a hand alone: no arm is ever drawn, the outline breaks off at the wrist. The right one is written out; mirrored, it is the left.
 */
import { WIDE } from './dots.js';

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
  '....oooooooo....',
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
  '.....oooooooo.....',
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
  '....oooooooo....',
];
const HANDS = { fist: FIST, open: OPEN, point: POINT };
/** From the finger's end to the middle of the hand, for the right one. */
const TIP = { point: 4 };

/** Behind the wrist the outline breaks off. */
const WRIST = ['................', '...#........#...', '................'];

/** A hand: its fingers' ends at x, y. */
export function drawHand(p, x, y, { left = false, kind = 'open' } = {}) {
  const rows = HANDS[kind];
  const middle = Math.round(x + (left ? -1 : 1) * (TIP[kind] ?? 0));
  const top = Math.round(y);
  p.rows(rows, middle - rows[0].length / 2 + 1, top, { flip: left, halo: 1 });
  p.rows(WRIST, middle - 7, top + rows.length, { flip: left });
}
