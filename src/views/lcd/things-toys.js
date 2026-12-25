/** What lies at the window, on the trunk and on the rug, in rows of characters as in things.js. */
import { is } from '../../game/read.js';
import { PHOTO_NAMES } from '../../game/photos.js';

const MISTER = [
  '..#######.',
  '###oooooo#',
  '#o#oooooo#',
  '.#.#######',
  '...#o##o#.',
  '..#oooooo#',
  '..#oo#ooo#',
  '..#o###oo#',
  '..#oo#ooo#',
  '..#oo#ooo#',
  '..#oooooo#',
  '..########',
];
const HANDFAN = [
  '...#####...',
  '..#oo##o#..',
  '.#ooo###oo#',
  '.###oo#ooo#',
  '.######oo##',
  '.#oo#o####.',
  '.#oo##oo##.',
  '..#o##oo#..',
  '...#####...',
  '....#o#....',
  '...#ooo#...',
  '..#######..',
];
const MAGNIFIER = [
  '..#####.......',
  '.#ooooo#......',
  '#oo#oooo#.....',
  '#o#ooooo#.....',
  '#ooooooo#####.',
  '#oooooo######.',
  '#ooooooo#####.',
  '.#ooooo#......',
  '..#####.......',
];
const GLOBE = [
  '...#####...',
  '..#o#ooo##.',
  '.#oo##oooo#',
  '#oo#oo#o#o#',
  '#o#oooo#oo#',
  '#o######o##',
  '#oo#o##o#o#',
  '.#########.',
  '..#######..',
  '..#ooooo#..',
  '.#########.',
];
const COMB = [
  '.##############.',
  '#oooooooooooooo#',
  '################',
  '#o#o#o#o#o#o#...',
  '#.#.#.#.#.#.#...',
  '#.#.#.#...#.#...',
  '#.#.#.#...#.#...',
];
const SCISSORS = [
  '##.........###..',
  '.###......#ooo#.',
  '...####..##oo#..',
  '.....######.#...',
  '...####..##oo#..',
  '.###......#ooo#.',
  '##.........###..',
];
const CAMERA = [
  '..############..',
  '.#o########ooo#.',
  '#oooooooooooooo#',
  '#oo##o####o###o#',
  '#oo###oooo#oooo#',
  '#oo##oo##oo#o#o#',
  '#oo##oo##oo#ooo#',
  '#oo###oooo#oooo#',
  '#oo##o####oooo##',
  '#oo##ooooooooo#.',
  '.##############.',
];
const BALL = [
  '..#####..',
  '.#ooooo#.',
  '#o##oooo#',
  '#o#ooooo#',
  '#ooooooo#',
  '#########',
  '#ooooooo#',
  '.##ooo##.',
  '..#####..',
];
const MARKERS = [
  '....########.##.',
  '####oooooo#o###.',
  '....########.##.',
  '.#####oooo#o###.',
  '.###########.##.',
  '.#o#o#oooo#o#o#.',
  '.###########.##.',
];
const PAPER = [
  '############..',
  '#oooooooooo##.',
  '#o#######oo###',
  '#oooooooooo###',
  '#o######ooo###',
  '#oooooooooo###',
  '#o########o###',
  '#oooooooooo###',
  '############.#',
  '..############',
];
const CONTROLLER = [
  '.........#......',
  '........#.......',
  '.##############.',
  '#ooo#oooooooooo#',
  '#oo###oo##oo##o#',
  '#ooo#oooooo###o#',
  '#oooooooooooooo#',
  '.##############.',
];
/** A corner of his is bitten off. */
const BITTEN = [
  '.........#......',
  '........#.......',
  '.##########.....',
  '#ooo#oooooo##...',
  '#oo###oo##oo##..',
  '#ooo#oooooo###o#',
  '#oooooooooooooo#',
  '.##############.',
];
const PHOTO = [
  '##########',
  '#oooooooo#',
  '#o######o#',
  '#o#o###oo#',
  '#o##o##oo#',
  '#o######o#',
  '#o######o#',
  '#oooooooo#',
  '#oooooooo#',
  '##########',
];
/** On the sill: in flower, not yet, and thirsty. */
const POT = ['.########.', '.#oooooo#.', '..#o##o#..', '..#o##o#..', '..######..'];
const FLOWERING = ['...##..##.', '..#oo##oo#', '..#oo##oo#', '...##..##.', '.##.#..#..', '#oo##.#.##', '.##.###oo#', '...##.###.', ...POT];
const GREEN = ['....#.....', '...###.##.', '..##.#.##.', '...###.#..', '.##.#..#..', '#oo##.#.##', '.##.###oo#', '...##.###.', ...POT];
const HANGING = ['...##.##..', '..#..#..#.', '.#...#...#', '##...#..##', '#...##...#', ...POT];
/** On, with the game that waits in it. */
const TV_OFF = ['..#.....#...', '...#...#....', '....#.#.....', '############', '#oooooooooo#', '#o#######oo#', '#o#######o##', '#o#######oo#', '#o#######o##', '#o#######oo#', '#oooooooooo#', '############', '..##....##..'];
const TV_ON = TV_OFF.map((row, y) => ({ 5: '#o#######oo#', 6: '#o#oooo#o##', 7: '#o#o##o#oo#', 8: '#o#oooo#o##' })[y] ?? row);
export const TOYS = {
  Television: (state) => (is(state, 'Television is On') ? TV_ON : TV_OFF),
  Geranium: (state) => (is(state, 'Geranium is Thirsty') ? HANGING : is(state, 'Geranium is Flowering') ? FLOWERING : GREEN),
  ...Object.fromEntries(PHOTO_NAMES.map((name) => [name, () => PHOTO])),
  Mister: () => MISTER, Handfan: () => HANDFAN, Magnifier: () => MAGNIFIER, Globe: () => GLOBE, Comb: () => COMB, Scissors: () => SCISSORS, Camera: () => CAMERA,
  Ball: () => BALL, Markers: () => MARKERS, Paper: () => PAPER, Controller: () => CONTROLLER, 'Controller Two': () => BITTEN,
};
