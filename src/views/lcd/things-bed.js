/** The things of the bed, in rows of characters as in things.js. */
import { is } from '../../game/read.js';

const BLANKET = [
  '..##############..',
  '.#oo##oo##oo##oo#.',
  '#oo##oo##oo##oo#o#',
  '#oooooooooooooooo#',
  '##################',
  '#o##oo##oo##oo##o#',
  '#oooooooooooooooo#',
  '##################',
];
const PILLOW = [
  '.###..............###.',
  '#ooo##############ooo#',
  '#oo#ooo#ooo#ooo#ooo#o#',
  '.#o#ooo#ooo#ooo#ooo##.',
  '.#o#ooo#ooo#ooo#ooo##.',
  '.#o#ooo#ooo#ooo#ooo##.',
  '#oo#ooo#ooo#ooo#ooo#o#',
  '#ooo##############ooo#',
  '.###..............###.',
];
/** Up on its long edge. */
const PILLOW_UP = [
  '.###..............###.',
  '#ooo##############ooo#',
  '#oo#ooo#ooo#ooo#ooo#o#',
  '.#o#ooo#ooo#ooo#ooo##.',
  '.#o#ooo#ooo#ooo#ooo##.',
  '.#o#ooo#ooo#ooo#ooo##.',
  '.#o#ooo#ooo#ooo#ooo##.',
  '.#o#ooo#ooo#ooo#ooo##.',
  '.#o#ooo#ooo#ooo#ooo##.',
  '.#o#ooo#ooo#ooo#ooo##.',
  '.#o#ooo#ooo#ooo#ooo##.',
  '.#o#ooo#ooo#ooo#ooo##.',
  '#oo#ooo#ooo#ooo#ooo#o#',
  '#ooo##############ooo#',
  '.###..............###.',
];
const BOTTLE = [
  '...####...',
  '...#oo#...',
  '...####...',
  '...#oo#...',
  '..######..',
  '.#oooooo#.',
  '#oo#oo#oo#',
  '#oo#oo#oo#',
  '#oo#oo#oo#',
  '#oo#oo#oo#',
  '#oo#oo#oo#',
  '#oo#oo#oo#',
  '.#oooooo#.',
  '..######..',
];
/** One ear left; two buttons for eyes that are not the same; a patch. */
const RABBIT = [
  '.##........',
  '#oo#.......',
  '#oo#.......',
  '#oo#..##...',
  '.#o#.#oo#..',
  '.#oo##ooo#.',
  '#ooooooooo#',
  '#o##ooo##o#',
  '#o##oo#oo##',
  '#oooooo##o#',
  '.#oo##ooo#.',
  '..#######..',
  '.#oooo###o#',
  '#o#ooo###o#',
  '.#ooooooo#.',
  '.###...###.',
];
const MUSICBOX = [
  '...########....',
  '..#o#oo#o#o#...',
  '..#oo#oo#oo#.##',
  '.############.#',
  '#oooooooooooo##',
  '#o#o#o#o#o#oo#.',
  '#oooooooooooo#.',
  '.############..',
];
const FLASHLIGHT = [
  '.##..............',
  '#oo###...........',
  '#oo#oo###########',
  '#oo#oo#oo##ooo#o#',
  '#oo#oo###########',
  '#oo###...........',
  '.##..............',
];
const LAMP_LIT = [
  '....#####....',
  '...#ooooo#...',
  '...#ooooo#...',
  '..#ooooooo#..',
  '..#ooooooo#..',
  '.#ooooooooo#.',
  '.###########.',
  '......#......',
  '....#####....',
  '...#ooooo#...',
  '...#ooooo#...',
  '....#####....',
];
const LAMP_OUT = LAMP_LIT.map((row, y) => (y > 0 && y < 6 ? [...row].map((one, x) => (one === 'o' && (x + y) % 2 ? '#' : one)).join('') : row));

/** By thing: (state) → rows. */
export const BED = {
  Blanket: () => BLANKET,
  Pillow: (state) => (is(state, 'Pillow is Standing') ? PILLOW_UP : PILLOW),
  Bottle: () => BOTTLE,
  Rabbit: () => RABBIT,
  Musicbox: () => MUSICBOX,
  Flashlight: () => FLASHLIGHT,
  'Nightstand Lamp': (state) => (is(state, 'Nightstand Lamp is On') ? LAMP_LIT : LAMP_OUT),
};
/** In a hand it stands on its end, its head up. */
export const FLASHLIGHT_UP = [
  '.#####.',
  '#ooooo#',
  '#ooooo#',
  '#######',
  '.#ooo#.',
  '.#####.',
  '..#o#..',
  '..#o#..',
  '..###..',
  '..#o#..',
  '..#o#..',
  '..###..',
];
/** A cone of light over its head, thinner the farther it is. */
export const BEAM = ['#..#..#..#..#', '.............', '..#..#..#..#.', '.............', '...#..#..#...', '....#.#.#....'];
/** Around the shade while the lamp is lit. */
export const SHINE = ['#.....#.....#', '.#....#....#.'];
