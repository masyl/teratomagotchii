/** The small signs over the picture and on the buttons, as rows of palette numbers. */
import { parseRows } from './screen.js';

const cut = (text) => parseRows(text.trim().split('\n'));

export const SIGNS = {
  tuft: cut(`
0..1..0
.0.0.0.
..000..
.1..0.1
`),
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
  candy: cut(`
..000..
.05750.
0575550
0755570
0555750
.05750.
..000..`),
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
