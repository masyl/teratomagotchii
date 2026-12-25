/** The things on the dots, in rows of characters: `#` dark, `o` clear, `.` whatever is behind. Each stands on its lowest row. */
import { CLOTHES } from './clothes.js';
import { is, value } from '../../game/read.js';
import { drawHand } from './hands.js';
import { BEAM, BED, FLASHLIGHT_UP, SHINE } from './things-bed.js';
import { TOYS } from './things-toys.js';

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
/** In a hand the spoon and the brush stand on their handles, the right one's to the left. */
const SPOON_UP = [
  '.#####.......',
  '#ooooo#......',
  '#oooooo#.....',
  '#oooo##o#....',
  '.####..#o#...',
  '........#o#..',
  '.........#o#.',
  '..........#o#',
  '...........##',
];
const HEAPED_UP = ['..##.........', '.####.#......', '#######......', ...SPOON_UP.slice(1)];
const BRUSH_UP = [
  '....#####.',
  '#####ooo#.',
  '....#o#o#.',
  '#####ooo#.',
  '....#o#o#.',
  '#####ooo#.',
  '....#o#o#.',
  '#####ooo#.',
  '....#ooo#.',
  '.....###..',
  '.....#o#..',
  '.....#o#..',
  '.....#o#..',
  '.....#o#..',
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

const TUBE = ['...###...', '...#o#...', '.#######.', '.#ooooo#.', '.#ooooo#.', '.#ooooo#.', '.#ooooo#.', '.#o#o#o#.', '.#######.', '#########'];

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
  ...BED,
  ...CLOTHES,
  ...TOYS,
  Razor: () => ['.#.#.#.#.', '#########', '#ooooooo#', '#########', '.#ooooo#.', '.#o###o#.', '.#o###o#.', '.#ooooo#.', '.#ooooo#.', '.#######.'],
  Cream: () => TUBE,
  Remover: () => TUBE.map((row, y) => (y === 6 ? '.#######.' : row)),
  'Water Tattoo': () => ['#########', '#ooooooo#', '#o##o##o#', '#o#####o#', '#oo###oo#', '#ooo#ooo#', '#ooooooo#', '#########'],
};
const HELD = { Spoon: (state) => (is(state, 'Spoon is Loaded') ? HEAPED_UP : SPOON_UP), Brush: () => BRUSH_UP, Flashlight: () => FLASHLIGHT_UP };
export const pictureOf = (state, thing, isHeld = false) => ((isHeld && HELD[thing]) || (PICTURES[thing] ?? (() => PARCEL)))(state);

/** Draws a thing with its middle at x and its foot on y, and what goes on about it. beat: 0 or 1, twice a second; held: by which hand, or null. */
export function drawThing(p, state, thing, x, y, beat, held = null) {
  const rows = pictureOf(state, thing, held !== null);
  const wide = Math.max(...rows.map((row) => row.length));
  const left = x - Math.floor(wide / 2);
  const top = y - rows.length + 1;
  p.rows(rows, left, top, { halo: 1, flip: held === 'left' });
  if (thing === 'Sponge' && is(state, 'Sponge is Wet')) p.rows(DRIPS[beat], left, held ? top - 3 : y + 1);
  if (thing === 'Basin') p.rows([RIPPLES[beat]], left, top + 1);
  if (thing === 'Bowl') p.rows(STEAM[beat], left + 3, top - 4);
  if (thing === 'Lamp' && is(state, 'Lamp is On')) p.part('Lamp is On.', () => p.rows(RAYS, left + 3, top + 10));
  if (thing === 'Radio' && is(state, 'Radio is On')) p.part('Radio is On.', () => p.rows(NOTES[beat], left + 2 + beat, top - 1 - beat));
  if (thing === 'Musicbox' && is(state, 'Musicbox is On')) for (const i of [0, 1]) p.rows(NOTES[(beat + i) % 2], left + 2 + i * 6, top - 6 - ((beat + i) % 2) * 2, { halo: 1 });
  if (thing === 'Nightstand Lamp' && is(state, 'Nightstand Lamp is On')) p.rows(SHINE, left, top + 8);
  if (thing === 'Flashlight' && is(state, 'Flashlight is On') && held) p.rows(BEAM, x - 6, top - BEAM.length, {});
}

/** A thing in a hand: x the middle of the fist, y its topmost row, out of which the thing stands. */
export function drawHeld(p, state, thing, x, y, beat, { left = false } = {}) {
  drawThing(p, state, thing, x, y + 1, beat, left ? 'left' : 'right');
  drawHand(p, x, y, { left, kind: 'fist' });
}
