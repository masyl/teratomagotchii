/** The bedroom itself, drawn once for each period of the day: the walls' fronts, the floor, what stands along them. Tiles of 16 px; see plan.js. */
import { isSunny } from './light.js';
import { parseRows } from './screen.js';

export const WIDTH = 320;
export const HEIGHT = 240;

const cut = (text) => parseRows(text.split('\n').map((row) => row.trim()).filter(Boolean));

/** The paper on the wall, 16 × 12: small sprigs, every second row shifted by half. */
const PAPER = cut(`
eeeeeeeeeeeeeeee
eeeefeeeeeeeeeee
eeefefeeeeeeeeee
eeeefeeeeeeeeeee
eeeedeeeeeeeeeee
eeeeeeeeeeeeeeee
eeeeeeeeeeeeeeee
eeeeeeeeeeeefeee
eeeeeeeeeeefefee
eeeeeeeeeeeefeee
eeeeeeeeeeeedeee
eeeeeeeeeeeeeeee`);
/** The floor: boards, 32 × 16, their ends out of line. */
const BOARDS = cut(`
22222222222222222222122222222222
22222222222222222222122222222222
22222222222222222222122222222222
22222222222222222222122233322222
22222222222222222222122222222222
22222222222222222222122222222222
22222222222222222222122222222222
11111111111111111111111111111111
22222122222222222222222222222222
22222122222222222222222222222222
22222122222222222222222222222222
22222122222222222222222222222222
22222122222222222222222222222222
22222122223332222222222222222222
22222122222222222222222222222222
11111111111111111111111111111111`);

const CACTUS = cut(`
....00....
...0ee0...
.000fe000.
0e00ed0e0.
0e00fe0d0.
0dd0eddd0.
.000fe00..
...0ed0...
.00000000.
.05666540.
..055540..
..000000..`);
const PENCILS = cut(`
..0..0.....
.0300f0.0..
.030 0f0050.
.0300f00500
.0030f05030
00000000000
0dddeddddd0
0deddddddc0
0dddddddcc0
.000000000.`.replaceAll(' ', ''));
const GERANIUM = cut(`
...00..00...
..0550055 0..
.055650565 0.
.0555055550.
..00e00ee00.
.0eeed0eed0.
0eed0edeeed0
.0dee0ed0d0.
..00d0d000..
.0000000000.
.0566666540.
..05555540..
..05555540..
...000000...`.replaceAll(' ', ''));

/** What the pane shows, from its far end to its near one; light: whether the sun is up enough to lie on the floor as in the day. */
const SKY = {
  dawn: { sky: 6, far: 14, light: false },
  morning: { sky: 15, far: 14, light: true },
  noon: { sky: 15, far: 14, light: true },
  afternoon: { sky: 15, far: 14, light: true },
  dusk: { sky: 6, far: 5, light: false },
  evening: { sky: 13, far: 12, light: false },
  night: { sky: 12, far: 12, light: false },
};

function tiled(s, tile, x, y, w, h) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) s.put(x + i, y + j, tile.data[((y + j) % tile.height) * tile.width + ((x + i) % tile.width)]);
}
/** Darker where something stands on the floor. */
const shade = (s, x, y, w, h, share = 1) => s.remap(x, y, w, h, { 3: 2, 2: 1, 1: 0, 7: 6, 6: 5, 5: 4 }, share);

function walls(s) {
  s.rect(0, 0, WIDTH, HEIGHT, 12);
  tiled(s, PAPER, 6, 7, WIDTH - 12, 41);
  // The rail, the panels under it, the skirting board.
  s.rect(6, 6, WIDTH - 12, 1, 0);
  s.rect(6, 7, WIDTH - 12, 2, 7);
  s.rect(6, 9, WIDTH - 12, 1, 13);
  s.rect(6, 42, WIDTH - 12, 5, 7);
  s.rect(6, 42, WIDTH - 12, 1, 0);
  s.rect(6, 45, WIDTH - 12, 1, 6);
  s.rect(6, 47, WIDTH - 12, 1, 0);
  // The two at the sides lean away: darker, and their corner goes down with the floor.
  for (const side of [0, 1]) {
    const px = (x) => (side ? WIDTH - 1 - x : x);
    for (let y = 6; y < 234; y++) {
      const edge = Math.min(15, 5 + Math.floor((y - 6) / 4));
      for (let x = 5; x <= edge; x++) s.put(px(x), y, x === 5 || x === edge ? 0 : edge === 15 && x > 11 ? (x === 12 ? 0 : 6) : (y + (x % 2) * 6) % 12 === 0 && x % 4 === 2 ? 14 : 13);
    }
  }
}

function floor(s) {
  tiled(s, BOARDS, 16, 48, 288, 186);
  shade(s, 16, 48, 288, 5);
  shade(s, 16, 53, 288, 2, 0.5);
  shade(s, 16, 48, 3, 186, 0.5);
  s.rect(16, 233, 288, 1, 0);
  s.rect(6, 234, WIDTH - 12, 6, 12);
  s.rect(6, 234, WIDTH - 12, 1, 13);
}

function window(s, period) {
  const { sky, far, light } = SKY[period] ?? SKY.noon;
  // The opening, in the wall that leans: the glass, two bars, the frame.
  s.box(3, 53, 12, 88, sky, 0);
  for (const y of [54, 82, 110]) {
    s.rect(4, y, 10, 27, sky);
    // Roofs across the street, in the lower part of what can be seen: here the part next to the sill.
    for (let i = 0; i < 27; i++) s.rect(4, y + i, 3 + ((i * 7 + y) % 5 > 2 ? 2 : 0), 1, far);
  }
  if (period === 'night' || period === 'evening') for (const [x, y] of [[11, 60], [9, 74], [12, 93], [10, 118], [12, 130]]) s.put(x, y, 15);
  if (period === 'evening' || period === 'dusk') for (const [x, y] of [[5, 64], [5, 91], [6, 122], [4, 99]]) s.rect(x, y, 1, 2, 3);
  for (const y of [81, 109]) s.rect(4, y, 10, 1, 7);
  s.rect(9, 54, 1, 86, 7);
  s.rect(14, 52, 2, 90, 7);
  s.rect(16, 52, 1, 90, 0);
  // The sill, a deep board.
  s.rect(16, 50, 17, 98, 0);
  s.rect(17, 51, 13, 92, 7);
  s.rect(28, 51, 2, 92, 6);
  s.rect(17, 143, 15, 4, 6);
  s.rect(30, 51, 2, 96, 5);
  s.rect(17, 51, 13, 1, 15);
  shade(s, 33, 54, 4, 98, 0.75);
  // Curtains, drawn to both ends.
  for (const [y, h] of [[44, 14], [136, 14]]) {
    s.box(4, y, 16, h, 5, 0);
    for (let i = 1; i < h - 1; i += 3) s.rect(5, y + i, 14, 1, 4);
    s.rect(5, y + 1, 14, 1, 6);
  }
  s.draw(GERANIUM, 17, 49);
  // By day the sun on the floor is a lighter wood; from dusk to dawn it is one of the lights (light.js).
  if (!light) return;
  for (let y = 48; y < 233; y++) for (let x = 33; x < 304; x++) if (isSunny(period, x, y)) s.remap(x, y, 1, 1, { 2: 3, 1: 2, 3: 7 });
}

function posters(s) {
  s.box(66, 13, 17, 23, 13, 0);
  s.disc(74.5, 22, 5, 5, 3);
  s.rect(68, 27, 13, 6, 12);
  s.dither(68, 25, 13, 4, 12, 0.5);
  s.rect(68, 15, 1, 1, 7);
  s.box(43, 16, 14, 17, 7, 0);
  s.rect(45, 18, 10, 8, 5);
  s.disc(50, 22, 3, 3, 6);
  s.rect(45, 28, 8, 1, 14);
  s.rect(45, 30, 6, 1, 14);
  // The calendar.
  s.box(141, 13, 15, 20, 7, 0);
  s.rect(142, 14, 13, 5, 5);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) s.put(143 + i * 2, 21 + j * 3, (i + j * 6) % 7 === 3 ? 5 : 1);
  s.rect(148, 11, 1, 2, 0);
  // Notes pinned up.
  s.box(164, 18, 9, 9, 3, 0);
  s.rect(166, 21, 5, 1, 1);
  s.rect(166, 23, 3, 1, 1);
  s.box(176, 14, 11, 9, 6, 0);
  s.rect(178, 17, 7, 1, 4);
  s.rect(178, 19, 5, 1, 4);
}

function desk(s) {
  const [x, y, w] = [64, 46, 160];
  shade(s, x - 2, 88, w + 6, 11);
  // The front, with its drawers and the hollow for the knees.
  s.rect(x + 1, 80, w - 2, 17, 0);
  s.rect(x + 2, 81, w - 4, 14, 1);
  s.rect(x + 46, 83, 68, 13, 0);
  s.rect(x + 46, 83, 68, 2, 12);
  for (const dx of [5, 117]) {
    s.box(x + dx, 83, 38, 11, 2, 0);
    s.rect(x + dx + 1, 84, 36, 1, 3);
    s.rect(x + dx + 1, 91, 36, 2, 1);
    s.box(x + dx + 14, 86, 10, 4, 3, 0);
  }
  // The top.
  s.box(x, y, w, 36, 3, 0);
  s.rect(x + 1, y + 1, w - 2, 1, 2);
  s.rect(x + 1, 79, w - 2, 2, 2);
  s.rect(x + 1, 78, w - 2, 1, 7);
  for (const [gx, gy, gw] of [[12, 57, 22], [50, 65, 30], [96, 55, 18], [120, 72, 26], [20, 74, 16], [70, 73, 14], [132, 60, 16]]) s.rect(x + gx, gy, gw, 1, 2);
  // A mat in the middle, where he sits.
  s.box(127, 60, 34, 18, 14, 0);
  s.rect(128, 61, 32, 1, 15);
  s.dither(129, 63, 30, 13, 13, 0.25);
  // Against the wall: books, pencils, the cactus.
  const books = [[5, 11, 3], [13, 13, 4], [14, 12, 4], [6, 10, 3], [3, 13, 4], [13, 11, 3], [5, 12, 4]];
  let bx = 95;
  for (const [colour, high, wide] of books) {
    s.box(bx, 54 - high, wide + 2, high, colour, 0);
    s.rect(bx + 1, 54 - high + 3, wide, 1, 7);
    bx += wide + 1;
  }
  s.draw(PENCILS, 166, 43);
  s.draw(CACTUS, 193, 40);
}

function wardrobe(s) {
  const [x, y] = [240, 6];
  shade(s, x - 3, 70, 68, 14);
  s.rect(x, y, 64, 76, 0);
  // Its top, seen from above.
  s.rect(x + 1, y + 1, 62, 6, 2);
  s.rect(x + 1, y + 1, 62, 1, 3);
  s.rect(x + 1, y + 8, 62, 66, 1);
  // The open half, with what hangs in it.
  s.rect(x + 33, y + 10, 29, 59, 0);
  s.rect(x + 34, y + 13, 27, 1, 14);
  [[34, 5, 34], [40, 14, 28], [46, 7, 36], [51, 13, 30], [56, 3, 33]].forEach(([dx, colour, high]) => {
    s.put(x + dx + 2, y + 12, 15);
    s.rect(x + dx, y + 16, 6, high, 0);
    s.rect(x + dx + 1, y + 15, 4, high, colour);
    s.rect(x + dx + 4, y + 17, 1, high - 3, { 5: 4, 14: 13, 7: 6, 13: 12, 3: 2 }[colour]);
  });
  // Shoes and a box at the bottom.
  s.box(x + 35, y + 60, 12, 8, 6, 0);
  s.rect(x + 36, y + 63, 10, 1, 5);
  s.box(x + 50, y + 64, 10, 4, 13, 0);
  // The leaf with the mirror, on the left.
  s.box(x + 1, y + 9, 31, 66, 2, 0);
  s.rect(x + 2, y + 10, 1, 64, 3);
  s.box(x + 6, y + 13, 21, 54, 14, 0);
  s.rect(x + 7, y + 14, 19, 52, 14);
  s.dither(x + 7, y + 14, 19, 20, 15, 0.5);
  for (let i = 0; i < 12; i++) {
    s.rect(x + 9 + i, y + 45 - i, 2, 1, 15);
    if (i < 8) s.rect(x + 16 + i, y + 58 - i, 1, 1, 15);
  }
  // Stickers.
  s.disc(x + 10, y + 18, 2.5, 2.5, 5);
  s.rect(x + 20, y + 16, 5, 4, 3);
  s.rect(x + 8, y + 59, 4, 4, 6);
  s.disc(x + 24, y + 61, 2, 2, 7);
  // The trunk before it, as long as the wardrobe is wide: he sits before the glass, and there is room beside him.
  shade(s, x - 3, 92, 70, 7);
  s.rect(x, 74, 64, 23, 0);
  s.rect(x + 1, 75, 62, 13, 5);
  s.rect(x + 1, 75, 62, 1, 6);
  s.rect(x + 1, 89, 62, 7, 4);
  for (const dx of [5, 56]) {
    s.rect(x + dx, 75, 3, 21, 2);
    s.rect(x + dx, 88, 3, 1, 0);
  }
  s.box(x + 29, 87, 6, 5, 3, 0);
}

function bin(s) {
  shade(s, 224, 76, 15, 5);
  s.rect(226, 62, 11, 17, 0);
  s.rect(227, 64, 9, 14, 14);
  s.disc(231.5, 64, 5, 2.5, 0);
  s.rect(229, 60, 4, 4, 7);
  s.rect(232, 61, 3, 3, 6);
  for (let y = 68; y < 77; y += 3) s.dither(227, y, 9, 1, 13, 0.5);
}

function door(s) {
  // In the wall at the right: the leaf, its frame, its handle, the light under it.
  s.rect(304, 118, 13, 46, 0);
  s.rect(305, 116, 10, 2, 7);
  s.rect(305, 164, 10, 2, 7);
  s.rect(305, 119, 9, 44, 2);
  s.rect(305, 119, 1, 44, 3);
  s.box(307, 123, 5, 15, 1, 0);
  s.box(307, 143, 5, 15, 1, 0);
  s.rect(311, 139, 3, 2, 3);
  for (let y = 119; y < 163; y++) s.remap(300, y, 4, 1, { 2: 3, 1: 2 });
}

function rug(s) {
  const [x, y, w, h] = [210, 130, 76, 60];
  shade(s, x + 1, y + 2, w, h);
  s.box(x, y, w, h, 5, 0);
  s.box(x + 3, y + 3, w - 6, h - 6, 5, 7);
  s.box(x + 5, y + 5, w - 10, h - 10, 5, 4);
  for (let i = 0; i < w - 14; i += 6) for (const dy of [7, h - 10]) {
    s.rect(x + 8 + i, y + dy, 3, 3, 3);
    s.put(x + 9 + i, y + dy + 1, 4);
  }
  for (let j = -9; j <= 9; j++) {
    const wide = 9 - Math.abs(j);
    for (const cx of [-18, 0, 18]) {
      s.rect(x + w / 2 + cx - wide, y + h / 2 + j, wide * 2, 1, Math.abs(j) > 6 || wide < 3 ? 7 : cx ? 4 : 13);
      if (wide > 4) s.rect(x + w / 2 + cx - wide + 2, y + h / 2 + j, wide * 2 - 4, 1, cx ? 6 : 3);
    }
  }
  // Worn thin in the middle, a fringe at both ends.
  s.dither(x + 24, y + 22, 28, 16, 6, 0.25);
  for (let j = 1; j < h - 1; j += 3) {
    s.rect(x - 3, y + j, 3, 1, 7);
    s.rect(x + w, y + j, 3, 1, 7);
  }
  // The cushion.
  shade(s, x + w - 24, y + h - 6, 22, 5);
  s.disc(x + w - 13, y + h - 13, 10.5, 7.5, 0);
  s.disc(x + w - 13, y + h - 14, 9.5, 6.5, 14);
  s.disc(x + w - 14, y + h - 16, 6.5, 3.5, 15);
  s.rect(x + w - 14, y + h - 15, 2, 2, 13);
}

function bed(s) {
  const [x, y, w] = [16, 126, 82];
  shade(s, x, 212, w + 5, 21);
  shade(s, x + w, y + 8, 5, 100);
  s.box(x, y, w, 104, 1, 0);
  s.rect(x + 1, y + 1, w - 2, 1, 2);
  // The sheet and the pillow, at the lower end.
  s.box(x + 2, y + 4, w - 5, 88, 7, 0);
  s.rect(x + 3, y + 88, w - 7, 3, 6);
  s.rect(x + 13, y + 70, 54, 20, 0);
  s.rect(x + 11, y + 72, 58, 16, 0);
  s.rect(x + 13, y + 71, 54, 18, 15);
  s.rect(x + 12, y + 73, 56, 14, 15);
  s.rect(x + 14, y + 85, 52, 3, 14);
  s.rect(x + 12, y + 83, 3, 3, 14);
  s.disc(x + 40, y + 79, 17, 5, 14);
  s.disc(x + 40, y + 80, 16, 4.4, 15);
  // The duvet, thick, thrown open at the top end of it.
  const [dx, dy, dw, dh] = [x + 1, y + 3, w - 1, 66];
  s.rect(dx, dy + 2, dw, dh - 4, 0);
  s.rect(dx + 2, dy, dw - 4, dh, 0);
  s.rect(dx + 1, dy + 3, dw - 2, dh - 6, 13);
  s.rect(dx + 3, dy + 1, dw - 6, dh - 2, 13);
  // Squares, stitched.
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 5; i++) {
      const [qx, qy] = [dx + 3 + i * 15, dy + 3 + j * 14];
      s.rect(qx + 1, qy + 1, 12, 1, 14);
      s.rect(qx + 1, qy + 1, 1, 10, 14);
      s.rect(qx, qy + 12, 14, 1, 12);
      if ((i + j) % 2) {
        s.put(qx + 6, qy + 6, 3);
        s.rect(qx + 5, qy + 7, 3, 1, 3);
        s.put(qx + 6, qy + 8, 3);
      }
    }
  }
  s.rect(dx + 1, dy + dh - 9, dw - 2, 7, 15);
  s.rect(dx + 1, dy + dh - 10, dw - 2, 1, 0);
  s.rect(dx + 1, dy + dh - 4, dw - 2, 2, 14);
  // The hollow in the middle: its upper edge throws a shadow into it, its lower one takes the light.
  for (let j = -9; j <= 9; j++) {
    const half = (at, wide, high) => (Math.abs(at) > high ? 0 : Math.round(wide * Math.sqrt(1 - (at / (high + 0.5)) ** 2)));
    const wide = half(j, 23, 9);
    const inner = half(j - 4, 21, 8);
    const [px, py] = [x + 46, y + 43 + j];
    s.remap(px - wide, py, wide - inner, 1, { 13: 12, 14: 12, 3: 13 });
    s.remap(px + inner, py, wide - inner, 1, { 13: 12, 14: 12, 3: 13 });
    s.remap(px - inner, py, inner * 2, 1, { 13: 12, 14: 13 }, j < 1 ? 0.5 : 0.12);
    if (j > 5) {
      const next = j === 9 ? 0 : half(j + 1, 23, 9);
      s.remap(px - wide, py, wide - next + 1, 1, { 13: 14, 12: 14 });
      s.remap(px + next - 1, py, wide - next + 1, 1, { 13: 14, 12: 14 });
    }
  }
  // The headboard, from behind.
  s.box(x, y + 93, w, 13, 2, 0);
  s.rect(x + 1, y + 94, w - 2, 2, 3);
  s.rect(x + 4, y + 99, w - 8, 1, 1);
  s.rect(x + 1, y + 103, w - 2, 2, 1);
}

/** What stands freely, so that he can be behind it: { base, draw(s, state) }, base: the px its foot is at. */
export const STANDING = [
  {
    base: 224,
    draw(s, { nightLamp }) {
      const [x, y] = [100, 196];
      shade(s, x - 1, 216, 34, 9);
      s.box(x, y, 28, 28, 2, 0);
      s.rect(x + 1, y + 1, 26, 11, 3);
      s.rect(x + 1, y + 12, 26, 1, 0);
      s.box(x + 4, y + 15, 20, 8, 1, 0);
      s.box(x + 11, y + 17, 6, 3, 3, 0);
      // A small lamp, a glass of water.
      s.rect(x + 9, y - 3, 3, 9, 0);
      s.disc(x + 10.5, y + 6, 5, 2.5, 0);
      s.disc(x + 10.5, y + 5.5, 4, 1.5, 6);
      const [shadeOf, rim] = nightLamp ? [3, 7] : [6, 5];
      for (let j = 0; j < 10; j++) {
        const wide = 4 + Math.floor(j / 2);
        s.rect(x + 10 - wide, y - 12 + j, wide * 2 + 1, 1, 0);
        s.rect(x + 11 - wide, y - 12 + j, wide * 2 - 1, 1, j === 0 ? 0 : j > 7 ? rim : shadeOf);
      }
      s.rect(x + 3, y - 3, 16, 1, 0);
      s.box(x + 20, y + 1, 5, 7, 15, 0);
      s.rect(x + 21, y + 4, 3, 3, 14);
    },
  },
  {
    base: 208,
    draw(s, { telly }) {
      const [x, y] = [284, 178];
      shade(s, x - 2, 202, 22, 8);
      s.line(x + 8, y, x + 3, y - 9, 0);
      s.line(x + 11, y, x + 16, y - 9, 0);
      s.box(x, y, 20, 28, 1, 0);
      s.rect(x + 1, y + 1, 18, 7, 2);
      s.rect(x + 1, y + 1, 18, 1, 3);
      s.box(x + 2, y + 10, 13, 12, telly ? 15 : 13, 0);
      if (!telly) s.rect(x + 4, y + 12, 4, 1, 14);
      s.rect(x + 16, y + 11, 2, 2, 3);
      s.rect(x + 16, y + 15, 2, 2, 7);
      s.rect(x + 2, y + 24, 16, 1, 0);
    },
  },
  {
    base: 224,
    draw(s) {
      const [x, y] = [226, 207];
      shade(s, x - 2, 217, 34, 8);
      s.disc(x + 15, y + 5, 14, 6, 0);
      s.rect(x + 1, y + 5, 28, 13, 0);
      s.rect(x + 3, y + 18, 24, 2, 0);
      s.rect(x + 2, y + 7, 26, 11, 3);
      for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) s.rect(x + 2 + i * 3 + (j % 2), y + 8 + j * 4, 2, 2, 2);
      // Clothes in it.
      s.disc(x + 10, y + 3, 7, 4, 13);
      s.disc(x + 20, y + 3, 6, 4, 7);
      s.disc(x + 15, y + 1, 6, 3, 5);
      s.rect(x + 10, y, 5, 1, 6);
      s.rect(x + 1, y + 6, 28, 1, 0);
    },
  },
];

/** The room without what can be moved, for a period of the day, into a screen of 320 × 240. */
export function drawRoom(s, { period }) {
  walls(s);
  floor(s);
  rug(s);
  window(s, period);
  posters(s);
  desk(s);
  bin(s);
  wardrobe(s);
  door(s);
  bed(s);
}

/** The bulb on its long cord, nearer than everything else. */
export function drawBulb(s, isLit) {
  const [x, y] = [232, 33];
  s.rect(x, 0, 1, y - 5, 0);
  s.rect(x - 1, y - 6, 3, 4, 0);
  s.disc(x + 0.5, y, 3.6, 3.6, 0);
  s.disc(x + 0.5, y, 2.6, 2.6, isLit ? 7 : 13);
  if (isLit) s.rect(x, y, 1, 1, 3);
  else s.put(x - 1, y - 1, 15);
}
