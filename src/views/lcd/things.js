/** The things on the dots, in rows of characters: `#` dark, `o` clear, `.` whatever is behind. Each stands on its lowest row. */
import { is, value } from '../../game/read.js';

const SPONGE = [
  '.###########.',
  '#ooooooooooo#',
  '#oo#ooo##ooo#',
  '#ooooooooo#o#',
  '#o##oo#ooooo#',
  '#oooooooo#oo#',
  '#############',
  '#o#o#o#o#o#o#',
  '.###########.',
];
const DRIPS = [['.#....#....#.', '.............', '...#....#....'], ['...#....#....', '.#....#....#.', '.............']];
const TOWEL = [
  '.############..',
  '#oooooooooooo#.',
  '#oooooooooooo##',
  '#############o#',
  '#oooooooooooo##',
  '#############o#',
  '#o#o#o#o#o#o##.',
  '.############..',
];
const BRUSH = [
  '....................',
  '.########...........',
  '#oooooooo#########..',
  '#o#o#o#oo#ooooooo##.',
  '#oooooooo#########..',
  '.########...........',
  '.#.#.#.#............',
  '.#.#.#.#............',
].map((row) => row.slice(0, 17));
const SPOON = [
  '...........##',
  '..........#o#',
  '.........#o#.',
  '........#o#..',
  '.####..#o#...',
  '#oooo##o#....',
  '#oooooo#.....',
  '#ooooo#......',
  '.#####.......',
];
const HEAPED = [
  '...........##',
  '..........#o#',
  '..##.....#o#.',
  '.####...#o#..',
  '######.#o#...',
  '#######o#....',
  '#oo##oo#.....',
  '#ooooo#......',
  '.#####.......',
];
const BASIN = [
  '#################',
  '#ooooooooooooooo#',
  '.###############.',
  '.#ooooooooooooo#.',
  '.#oooooooooooo#..',
  '..#ooooooooooo#..',
  '..#oooooooooo#...',
  '...##########....',
];
const RIPPLES = ['..oo##oo##oo##oo.', '..##oo##oo##oo##.'];
const BOWL = [
  '...###..##....',
  '..#ooo##oo##..',
  '.#ooooooooo#..',
  '##############',
  '#oooooooooooo#',
  '.#oo##oo##oo#.',
  '.#oooooooooo#.',
  '..#oooooooo#..',
  '...########...',
  '...#oooooo#...',
  '...########...',
];
const STEAM = [['..#...#..', '.#...#...', '..#...#..'], ['...#...#.', '..#...#..', '...#...#.']];
const LAMP = [
  '...#####.......',
  '..##...##......',
  '.##.....##.....',
  '.#.....####....',
  '##....######...',
  '##...#oooo###..',
  '##..#oooooo###.',
  '##.#oooooooo###',
  '##.############',
  '##.....####....',
  '##......##.....',
  '##.............',
  '##.............',
  '##.............',
  '##.............',
  '.##............',
  '.##............',
  '.##............',
  '#######........',
  '#ooooo##.......',
  '########.......',
];
/** Its light falls from under the shade. */
const RAYS = ['#....##....#', '.#..........', '...#..#..#..', '#..........#', '..#..#..#...'];
const RADIO = [
  '...........##',
  '..........#..',
  '.........#...',
  '........#....',
  '#############',
  '#oooooooooo##',
  '#o####ooooo##',
  '#o#oo#o####o#',
  '#o####ooooo##',
  '#oooooo####o#',
  '#############',
  '.##.......#..',
];
const NOTES = [['.##', '.#.', '##.'], ['.#.', '.##', '##.']];
/** Three dots wide, five high. */
const FIGURES = ['####.##.##.####', '.#.##..#..#.###', '###..#####..###', '###..####..####', '#.##.####..#..#', '####..###..####', '####..####.####', '###..#..#..#..#', '####.#####.####', '####.####..####'];
/** On its nail, as large as it can be there: the bar of the month, and the day it is. */
function calendarOf(state) {
  const figures = [...String(Number(state.time.date.slice(-2)))].map((one) => FIGURES[one]);
  const rows = Array.from({ length: 5 }, (_, y) => figures.map((dots) => dots.slice(y * 3, y * 3 + 3).replaceAll('.', 'o')).join('o'));
  const side = 'o'.repeat((9 - rows[0].length) / 2);
  return ['.....#.....', '###########', '###########', '#ooooooooo#', ...rows.map((row) => `#${side}${row}${side}#`), '#ooooooooo#', '###########'];
}
/** The jar, with as many rows of sweets in it as there are fours. */
function jarOf(state) {
  const rows = Math.ceil((value(state, 'Jar', 'Candies') ?? 0) / 4);
  const inside = Array.from({ length: 3 }, (_, i) => (i < 3 - rows ? '#ooooooo#' : i % 2 ? '##.##.###' : '#.##.##.#'));
  return ['.#######.', '.#ooooo#.', '.#######.', '#ooooooo#', ...inside, '#########', '.#######.'];
}
/** What has no picture here yet: a small parcel tied with string. */
const PARCEL = ['..##.##..', '...###...', '#########', '#ooo#ooo#', '#ooo#ooo#', '#########', '#ooo#ooo#', '#ooo#ooo#', '#########'];

/** The picture of a thing as the facts have it. */
const PICTURES = {
  Sponge: () => SPONGE,
  Towel: () => TOWEL,
  Brush: () => BRUSH,
  Spoon: (state) => (is(state, 'Spoon is Loaded') ? HEAPED : SPOON),
  Basin: () => BASIN,
  Bowl: () => BOWL,
  Lamp: () => LAMP,
  Radio: () => RADIO,
  Calendar: calendarOf,
  Jar: jarOf,
};
export const pictureOf = (state, thing) => (PICTURES[thing] ?? (() => PARCEL))(state);

/** Draws a thing with its middle at x and its foot on y, and what goes on about it. beat: 0 or 1, twice a second. */
export function drawThing(p, state, thing, x, y, beat) {
  const rows = pictureOf(state, thing);
  const left = x - Math.floor(rows[0].length / 2);
  const top = y - rows.length + 1;
  p.rows(rows, left, top, { halo: 1 });
  if (thing === 'Sponge' && is(state, 'Sponge is Wet')) p.rows(DRIPS[beat], left, y + 1);
  if (thing === 'Basin') p.rows([RIPPLES[beat]], left, top + 1);
  if (thing === 'Bowl') p.rows(STEAM[beat], left + 3, top - 4);
  if (thing === 'Lamp' && is(state, 'Lamp is On')) p.part('Lamp is On.', () => p.rows(RAYS, left + 3, top + 10));
  if (thing === 'Radio' && is(state, 'Radio is On')) p.part('Radio is On.', () => p.rows(NOTES[beat], left + 2 + beat, top - 1 - beat));
}

/** A hand that comes in from the top edge, its fingers down: the right one; mirrored, the left. */
const HAND = [
  '...#ooooo#....',
  '...#ooooo#....',
  '..#ooooooo##..',
  '.#oooooooooo#.',
  '#oo#oo#oo#ooo#',
  '#oo#oo#oo##oo#',
  '#oo#oo#oo##oo#',
  '.##.##.##..##.',
];
const POINTING = [
  '...#ooooo#....',
  '...#ooooo#....',
  '..#ooooooo##..',
  '.#oooooooooo#.',
  '#oooo##o##ooo#',
  '#ooo#..##..##.',
  '#oo#..........',
  '#oo#..........',
  '#oo#..........',
  '.##...........',
];
/** The hand with its wrist at x and its fingers' ends at y; the wrist goes up out of the screen. */
export function drawHand(p, x, y, { flip = false, pointing = false } = {}) {
  const rows = pointing ? POINTING : HAND;
  const top = y - rows.length + 1;
  const sleeve = Array.from({ length: Math.max(0, top) }, () => '...#ooooo#....');
  p.rows([...sleeve, ...rows], x - 7, top - sleeve.length, { flip, halo: 1 });
}

/** A thing in a hand: x its middle, y the fingers' ends. */
export function drawHeld(p, state, thing, x, y, beat, { flip = false } = {}) {
  const rows = pictureOf(state, thing);
  drawThing(p, state, thing, x, y - 2 + rows.length, beat);
  drawHand(p, x, y, { flip });
}
