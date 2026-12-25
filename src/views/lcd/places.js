/** The line of each place, behind everything (docs/VIEWS.md part 12). */
import { WIDE } from './dots.js';

const FLOWER = ['.#.', '###', '.#.'];
/** The geranium on the sill. */
const GERANIUM = ['...##..##.', '..#oo##oo#', '..#oo##oo#', '...##..##.', '.##.#..#..', '#oo##.#.##', '.##.###oo#', '...##.###.', '.########.', '.#oooooo#.', '..#o##o#..', '..#o##o#..', '..######..'];
/** The small TV beside the rug, and the cushion. */
const TELLY = ['...#...#...', '....#.#....', '.#########.', '#ooooooooo#', '#oooooo#o##', '#oo##oooo##', '#oooooo##o#', '#o##ooooo##', '#o#######o#', '.#########.', '..##...##..'];
const CUSHION = ['.###########.', '#ooooooooooo#', '#oo#oo#oo#oo#', '#ooooooooooo#', '.###########.', '#ooooooooooo#', '.###########.'];
/** Stickers on the trunk. */
const STICKERS = [['.###.', '#o#o#', '#ooo#', '.###.'], ['#####', '#o#o#', '##o##', '#####'], ['..#..', '.#o#.', '#####', '.#.#.']];
const PLACES = {
  Desk(p) {
    // Its back edge, and its front one below.
    p.line(0, 27, WIDE - 1, 27);
    p.line(0, 29, 12, 29);
    p.line(82, 29, WIDE - 1, 29);
    // The cactus at the back.
    p.rows(['..##..', '#.##.#', '#.####', '####..', '..##..', '######', '#oooo#', '.####.'], 65, 19);
    // The grain of its wood.
    for (const [x0, x1, y] of [[0, 9, 33], [3, 7, 36], [0, 5, 39], [87, 95, 33], [84, 92, 38], [89, 95, 41], [0, 10, 53], [32, 64, 53], [86, 95, 53]]) p.line(x0, y, x1, y);
  },
  Bed(p) {
    // The head of the bed: two posts with their knobs, its rails; the duvet, quilted, falls toward us.
    for (const x of [1, 94]) {
      p.line(x - 1, 14, x - 1, 53);
      p.line(x + 1, 14, x + 1, 53);
      p.rows(['.###.', '#ooo#', '#ooo#', '.###.'], x - 2, 10);
    }
    p.line(3, 15, 92, 15);
    p.line(3, 17, 92, 17);
    for (let x = 12; x < 90; x += 9) p.line(x, 18, x, 26);
    p.line(3, 27, 92, 27);
    for (let y = 30; y < 54; y++) for (let x = 4; x < 92; x++) if ((x + y * 2) % 14 === 0 && y % 2 === 0) p.set(x, y);
  },
  Window(p) {
    for (const [x0, y0, x1, y1] of [[14, 1, 81, 1], [14, 2, 81, 2], [14, 1, 14, 44], [15, 1, 15, 44], [80, 1, 80, 44], [81, 1, 81, 44], [47, 1, 47, 44], [48, 1, 48, 44], [14, 22, 81, 22], [6, 44, 89, 44], [6, 45, 89, 45], [6, 45, 6, 49], [89, 45, 89, 49]]) p.line(x0, y0, x1, y1);
    // Outside: a wire with two birds on it, and the roofs over the way.
    p.line(16, 8, 46, 12);
    p.line(49, 12, 79, 9);
    p.rows(['.##..', '####.', '.####', '..#..'], 24, 5);
    p.rows(['..##.', '.####', '####.', '..#..'], 68, 6);
    for (const [x0, y0, x1, y1] of [[16, 33, 24, 27], [24, 27, 33, 34], [62, 33, 70, 26], [70, 26, 79, 33]]) p.line(x0, y0, x1, y1);
    p.rows(['###', '#o#', '#o#', '#o#'], 73, 25);
    p.rows(['##', '##'], 21, 34);
    p.rows(['##', '##'], 69, 32);
    p.rows(GERANIUM, 84, 31, { halo: 1 });
    // The curtain, drawn to the side.
    for (const x of [0, 3, 6, 9]) p.line(x, 1, x + (x > 4 ? -1 : 0), 38);
    p.line(0, 39, 9, 39);
    p.line(0, 0, 95, 0);
  },
  Mirror(p) {
    for (const x of [18, 20, 75, 77]) p.line(x, 4, x, 53);
    for (const y of [2, 4]) p.line(18, y, 77, y);
    // The upper part of the glass is fogged from edge to edge: nothing but dew there.
    for (let y = 6; y < 20; y++) for (let x = 22; x < 74; x++) if ((x * 5 + y * 3) % 11 === 0) p.set(x, y);
    p.rows(['..#..', '.#o#.', '#ooo#', '.#o#.', '..#..'], 67, 8, { halo: 1 });
    p.rows(FLOWER, 25, 28);
    // The hinges and the knob of the wardrobe's door, and what hangs over it.
    for (const y of [9, 30]) p.rows(['###', '#o#', '#o#', '###'], 14, y);
    p.line(4, 0, 4, 43);
    p.line(91, 0, 91, 43);
    p.rows(['.##.', '#oo#', '#oo#', '.##.'], 82, 26);
    // The trunk he sits on.
    p.line(8, 44, 88, 44);
    p.line(8, 45, 8, 53);
    p.line(88, 45, 88, 53);
    p.rows(STICKERS[0], 12, 48);
    p.rows(STICKERS[1], 21, 47);
    p.rows(STICKERS[2], 71, 48);
    p.rows(STICKERS[1], 80, 48);
    p.rows(['####', '#oo#', '####'], 46, 44, { halo: 1 });
  },
  Floor(p) {
    // The door, with its light under it; the rug with its fringe.
    for (const x of [30, 66]) p.line(x, 0, x, 23);
    p.rows(['.##.', '#oo#', '#oo#', '.##.'], 59, 11);
    p.line(0, 24, 29, 24);
    p.line(67, 24, 95, 24);
    for (let x = 32; x < 65; x += 2) p.set(x, 24);
    p.line(10, 32, 85, 32);
    p.line(10, 32, 2, 51);
    p.line(85, 32, 93, 51);
    p.line(2, 51, 93, 51);
    p.line(14, 35, 81, 35, { every: 2 });
    p.line(8, 48, 87, 48, { every: 2 });
    for (let x = 4; x < 94; x += 4) p.line(x, 52, x, 53);
    p.rows(TELLY, 82, 21, { halo: 1 });
    p.rows(CUSHION, 3, 25, { halo: 1 });
    // The panels of the door.
    p.line(34, 4, 44, 4);
    p.line(34, 4, 34, 17);
    p.line(44, 4, 44, 17);
    p.line(34, 17, 44, 17);
    p.line(49, 4, 57, 4);
    p.line(49, 4, 49, 17);
    p.line(57, 4, 57, 17);
    p.line(49, 17, 57, 17);
  },
};
export const drawPlace = (p, place) => (PLACES[place] ?? PLACES.Desk)(p);
