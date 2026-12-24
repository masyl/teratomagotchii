/** What moves and what is held, as rows of characters: each is a palette entry in hexadecimal (palette.js), a point is nothing. */
import { parseRows } from './screen.js';

const cut = (text) => parseRows(text.split('\n').map((row) => row.trim()).filter(Boolean));

// ─── Toma: 16 × 24, a head and a body. From above and behind: his hair is always over his face ───

const HEAD_UP = `
......00........
....00110000....
...0111111110...
..011111111110..
.01122222111110.
0112211111122110
0121111111111210
0111111111111110
0111111001111110
0111110110111110
.01111111111110.
.01101111110110.
..010011100110..
...0..000..00...`;
const HEAD_DOWN = `
.......000......
....000111000...
..0011111111100.
.01111111111110.
.01111222221110.
0112211111122110
0121111111111110
0111101111011110
0111101110011110
0110101110110110
.01101101101010.
.01101001100110.
..0010a0aa0100..
....0099990.....`;
const HEAD_RIGHT = `
.....000........
...0011100000...
..011111111110..
.01111111111110.
0111222221111110
0112211111122110
0121111111111110
0111111111111010
0111110111110110
.01111011101100.
.011111011011a0.
..011101110aa0..
..00100110a90...
....00.08890....`;

const BODY_UP = [
  `
..00dd0000dd00..
.0ddeddddddedd0.
.0dcdddddddddcd0
0dd0dddddddd0dd0
0dd0dddddddd0dd0
0aa0dccccccd0aa0
.00.0dddddd0.00.
....0111110.....
....0110110.....
....0110110.....
....0770770.....
....0000000.....`,
  `
..00dd0000dd00..
.0ddeddddddedd0.
0ddcdddddddddcd0
0dd0dddddddd0dd0
0aa0dddddddd0dd0
.00.dccccccd0aa0
....0dddddd0.00.
....0111110.....
....0110110.....
....0770110.....
....0000110.....
.......0770.....`,
];
const BODY_DOWN = [
  `
..00d0a99a0d00..
.0ddedd77dddedd0
.0dcdddd7ddddcd0
0dd0dd7dd7dd0dd0
0dd0dddddddd0dd0
0aa0dceeeecd0aa0
.00.0dddddd0.00.
....0111110.....
....0110110.....
....0110110.....
....0770770.....
....0000000.....`,
  `
..00d0a99a0d00..
.0ddedd77dddedd0
0ddcdddd7ddddcd0
0dd0dd7dd7dd0dd0
0aa0dddddddd0dd0
.00.dceeeecd0aa0
....0dddddd0.00.
....0111110.....
....0110110.....
....0770110.....
....0000110.....
.......0770.....`,
];
const BODY_RIGHT = [
  `
....0ddddd0.....
...0ddeddde0....
...0dddedddd0...
...0dd0ddddd0...
...0dd0ddddd0...
...0ddd0dddd0...
...0caa0dcc0....
....0000dd0.....
.....011110.....
.....011110.....
.....0777770....
.....0000000....`,
  `
....0ddddd0.....
...0ddeddde0....
...0dddedddd0...
..0dd0dddddd0...
.0ddd0ddddddd0..
.0aa00dddd0dd0..
..000cccccd0aa0.
....0dddddd000..
....01111110....
...0110..0110...
..0770...01170..
..000.....0000..`,
  `
....0ddddd0.....
...0ddeddde0....
...0dddedddd0...
...0ddd0dddd0...
...0ddd0dddd0...
....0dd0dddd0...
....0caa0cc0....
.....0000d0.....
.....01110......
.....0110110....
....0110.0770...
....07770000....`,
];

const heads = { up: cut(HEAD_UP), down: cut(HEAD_DOWN), right: cut(HEAD_RIGHT) };
const bodies = { up: BODY_UP.map(cut), down: BODY_DOWN.map(cut), right: BODY_RIGHT.map(cut) };

/**
 * Draws him, his feet's middle at [x, y] (the bottom of his tile). way: 'up', 'down', 'left', 'right'; step: 0 stands, 1 to 4 the parts of a walk;
 * lift: his arms are up, holding something over his head.
 */
export function drawToma(screen, x, y, { way = 'down', step = 0, lift = false } = {}) {
  const side = way === 'left' ? 'right' : way;
  const flip = way === 'left';
  const isSide = side === 'right';
  const frame = step % 2 === 0 ? 0 : isSide ? (step === 1 ? 1 : 2) : 1;
  const bob = step % 2;
  const left = x - 8;
  const top = y - 25;
  screen.draw(bodies[side][frame], left, top + 13, { flip: isSide ? flip : step === 3 });
  screen.draw(heads[side], left, top + bob, { flip });
  if (!lift) return;
  // One arm up beside his head, the hand under what it holds.
  const at = way === 'up' || way === 'right' ? left + 12 : left + 1;
  screen.rect(at, top - 1, 4, 15, 0);
  screen.rect(at + 1, top + 3, 2, 11, 13);
  screen.rect(at + 1, top, 2, 3, 10);
}

// ─── What lies on the desk and what a hand takes ───

export const PROPS = {
  Sponge: cut(`
..00000000000.
.0333323333330
03332333333230
03333333233330
02223222222220
02322222322220
.022222222220.
..0000000000..`),
  'Sponge wet': cut(`
..00000000000.
.0223222232220
0222212222f220
02f22222212220
01112111111110
0111111f111110
.0111111111f0.
..0000000000f.
..f...f...f...`),
  Towel: cut(`
.000000000000.
07777777777770
07555555555570
07777777777770
07777777777770
06555555555560
06666666666660
07777777777670
06666666666660
.000000000000.`),
  Brush: cut(`
.....000000000.
0000033233333 0
02230322222220
02220222222220
00000111111110
....07c7c7c70.
....07c7c7c70.
....0c7c7c7c0.
.....0000000..`.replaceAll(' ', '')),
  Spoon: cut(`
..........000.
.........0fff0
........0ff7f0
........0fff0.
.......0f000..
......0f0.....
.....0f0......
....0e0.......
...0e0........
..0e0.........
..00..........`),
  'Spoon loaded': cut(`
.........0000.
........077330
.......07333 30
.......033330.
.......03330..
......0f000...
.....0f0......
....0e0.......
...0e0........
..0e0.........
..00..........`.replaceAll(' ', '')),
  Basin: cut(`
...000000000000...
.00dddddddddddd00.
0dd777777777777dd0
0d7eeeeffeeeeee7d0
0d7efffeeeeefee7d0
0d77eeeeeeeeeee7d0
07dd7777777777d070
077dddddddddddd770
0777777777777f7770
.07777707777ff770.
..07f77f77fff770..
...000000000000...`),
  Bowl: cut(`
...00000000...
.005555555500.
05773333333550
05733733333350
05333333373350
05533333333550
05555555555550
04555655555540
.045555555540.
..0444444440..
...00000000...`),
  Lamp: cut(`
......00000.........
.....0dddde00.......
....0ddeeede0.......
....0dd0000dd0......
...0dd0....0dd0.....
...0dd0.....0dd000..
...0dd0....00ddddd0.
...0dd0...0deeddddd0
...0dd0..0deeddddddd
...0dd0..0eddddddddd
...0dd0..00000000000
...0dd0...0ccccccc0.
...0dd0....0000000..
...0dd0.............
...0dd0.............
..00dd00............
.0dddddd0...........
0ddeeeddd0..........
0cddddddc0..........
.0cccccc0...........
..000000............`),
  'Lamp lit': cut(`
......00000.........
.....0dddde00.......
....0ddeeede0.......
....0dd0000dd0......
...0dd0....0dd0.....
...0dd0.....0dd000..
...0dd0....00ddddd0.
...0dd0...0deeddddd0
...0dd0..0deeddddddd
...0dd0..0eddddddddd
...0dd0..03333333333
...0dd0...377777773.
...0dd0....3777773..
...0dd0.............
...0dd0.............
..00dd00............
.0dddddd0...........
0ddeeeddd0..........
0cddddddc0..........
.0cccccc0...........
..000000............`),
  Radio: cut(`
.............0..
............0...
...........0....
.0000000000000..
077777777777770.
07eeeeee7f66670.
0776666677f6770.
0767676767000770
0776767676050770
0767676767000670
0776666677666670
06666666666dd660
.000000000000dd.
..00.......00...`),
  'Radio on': cut(`
.............0..
............0...
...........0....
.0000000000000..
077777777777770.
0733333373333370
07766666773f3770
0767676767000770
0776767676030770
0767676767000670
0776666677666670
06666666666dd660
.000000000000dd.
..00.......00...`),
  /** A thing that this view has no picture of: a parcel. */
  Unknown: cut(`
.00000000000.
033335533333 0
0222255222220
0555555555550
0222255222220
0222255222220
0222255222220
0111144111110
.00000000000.`.replaceAll(' ', '')),
  // As it is painted on the wall (room.js).
  Calendar: cut(Array.from({ length: 20 }, (_, y) => (y % 19 ? `0${(y < 6 ? '5' : y > 7 && y % 3 === 2 ? '71' : '7').repeat(13).slice(0, 13)}0` : '0'.repeat(15))).join('\n')),
};

/** Small signs over the picture. */
export const SIGNS = {
  note: cut(`
..000
.0770
.0700
.070.
0070.
0770.
0000.`),
  z: cut(`
00000
0fff0
000f0
.0f00
0f000
0fff0
00000`),
  drop: cut(`
.0.
0f0
0f0
.0.`),
  bubble: cut(`
.ff.
f..7
f...
.ff.`),
  hand: cut(`
.000000..
0a9a9a0..
0a9a9a00.
0a9a9a0a0
0aaaaaaa0
0aaaaaa0.
.0aaaaa0.
..0aaa0..
..00000..`),
  /** A story wants him there. */
  asks: cut(`
.000000000.
03333333330
03330003330
03300700330
03307003330
03330033330
03333333330
03330033330
.0330033300
..03333300.
...033300..
....030....
.....0.....`),
  mark: cut(`
0000000
0777770
.07770.
..070..
...0...`),
};
