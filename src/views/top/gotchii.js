/** Gotchii as he is seen from above: a lump of skin 24 wide, and on it what is so of him. No numbers: more or less of each. */
import { parseRows } from './screen.js';
import { SIGNS } from './sprites.js';

const cut = (text) => parseRows(text.split('\n').map((row) => row.trim()).filter(Boolean));

export const WIDE = 24;
export const HIGH = 18;

const BODY = cut(`
.......0000000..........
.....00bbbbbbb000.......
...00bbbaaaaaaaaa00.....
..0bbbaaaaaaaaaaaaa0....
.0bbaaaaaaaaaaaaaaaa00..
.0baaaaaaaaaaaaaaaaaaa0.
0bbaaaaaaaaaaaaaaaaaaa90
0baaaaaaaaaaaaaaaaaaaa90
0baaaaaaaaaaaaaaaaaaaa90
0aaaaaaaaaaaaaaaaaaaaa90
0aaaaaaaaaaaaaaaaaaaaa90
0aaaaaaaaaaaaaaaaaaaa990
09aaaaaaaaaaaaaaaaaaa980
099aaaaaaaaaaaaaaaaa9980
.0999aaaaaaaaaaaa999980.
.0899999999999999999880.
..00888999999999988000..
....0000000000000000....`);

/** Inside out: smooth, pink, a seam, and nothing else. */
const BALL = cut(`
........00000000........
.....000666666660 00.....
....066777666666660.....
...06776666666666650....
..0677666666666666550...
..0676666666666666550...
.066666666666666665550..
.066666666666666665550..
.055666666666666655550..
.066555666666665555550..
.066665555555555665540..
.066666666666666655540..
..0666666666666655540...
..0566666666666555540...
...05566666665555440....
....055555555554440.....
.....0004444444000......
........0000000.........`.replaceAll(' ', ''));

/** Three tufts, their roots on the top of him: [x, y] of the root's left, and how each stands when it is combed, half in knots, all in knots. */
const HAIR = [
  { at: [3, 5], low: ['..0..', '.010.', '01120', '01120', '.010.'], middle: ['.0.0..', '010100', '.01120', '01110.', '.010..'], high: ['.000..', '011110', '010210', '011110', '0010100', '010.010', '.0...0.'] },
  { at: [9, 2], low: ['...0...', '..010..', '.01120.', '0112110', '0112110', '.01110.'], middle: ['.0..00.', '01001 0.', '0111120', '.012110', '0111100', '.01110.'], high: ['..000...', '.011110.', '01201110', '01110210', '01211110', '00111010', '010.0110', '.0...00.'] },
  { at: [16, 4], low: ['..00.', '.0120', '01120', '0110.'], middle: ['0..00', '100120', '.01110', '01100.'], high: ['..000.', '.01110', '010210', '011110', '0100100', '.0..010', '.....0.'] },
].map(({ at, ...bands }) => ({ at, ...Object.fromEntries(Object.entries(bands).map(([band, rows]) => [band, parseRows(rows.map((row) => row.replaceAll(' ', '')))])) }));

/** Where he is dirty, first come first; and the grey in the folds. */
const SPECKS = [[4, 12], [17, 6], [18, 13], [12, 4], [5, 5], [20, 9], [9, 15], [15, 15]];

/**
 * him: { bands: { Hunger, Dirt, Tangle, Fatigue: 'low' | 'middle' | 'high' }, wet, insideOut, asleep, tucked }; [x, y]: the middle of what he sits on;
 * beat: a number that goes up twice a second; look: -1, 0, 1, where his eyes go; squash: rows that he is pressed down by; chew: his mouth is at work.
 * → { top, left, mouth: [x, y] }
 */
export function drawGotchii(screen, x, y, him, { beat = 0, look = 0, squash = 0, chew = false, isBlinking = false } = {}) {
  const left = x - WIDE / 2;
  const press = Math.max(squash, beat % 4 === 1 || beat % 4 === 2 ? 1 : 0);
  const top = y - HIGH;
  /** Row by row, the upper half brought down by `press`: he breathes, and is flat under a hand. */
  const at = (row) => (row < 9 ? Math.round(row + press * (1 - row / 9)) : row);
  const wider = squash > 2 ? 1 : 0;
  function body(sprite) {
    for (let j = 0; j < sprite.height; j++) {
      const row = { width: sprite.width, height: 1, data: sprite.data.subarray(j * sprite.width, (j + 1) * sprite.width) };
      if (wider && j > 7) {
        screen.draw(row, left - 1, top + at(j));
        screen.draw(row, left + 1, top + at(j));
      }
      screen.draw(row, left, top + at(j));
    }
  }
  // His shadow on what he sits on.
  for (let j = -4; j < 3; j++) screen.remap(left + Math.max(0, Math.abs(j) * 2 - 2), y + j, WIDE + 2 - Math.max(0, Math.abs(j) * 4 - 4), 1, { 3: 2, 2: 1, 7: 6, 6: 5, 13: 12, 14: 13, 15: 14 });

  if (him.insideOut) {
    body(BALL);
    if (him.bands.Dirt !== 'low') for (const [dx, dy] of SPECKS.slice(0, him.bands.Dirt === 'high' ? 8 : 4)) screen.rect(left + dx, top + at(dy), 2, 1, 4);
    if (him.wet) wet();
    return { left, top, mouth: [x, y - 6] };
  }
  body(BODY);

  const { Hunger, Dirt, Tangle, Fatigue } = him.bands;
  if (Dirt !== 'low') {
    const many = Dirt === 'high' ? 8 : 4;
    SPECKS.slice(0, many).forEach(([dx, dy], i) => {
      screen.rect(left + dx, top + at(dy), i % 3 ? 2 : 3, 1, 1);
      screen.put(left + dx + 1, top + at(dy) + 1, 1);
    });
    if (Dirt === 'high') screen.remap(left + 1, top + 11, WIDE - 2, 6, { 9: 1, 8: 0 }, 0.5);
  }

  // ─── The face: one eye larger than the other ───
  const lid = { low: 0, middle: 2, high: 3 }[Fatigue];
  const eye = (ex, ey, size) => {
    const cy = top + at(ey);
    screen.rect(left + ex + 1, cy - 1, size - 2, size + 2, 0);
    screen.rect(left + ex - 1, cy + 1, size + 2, size - 2, 0);
    screen.rect(left + ex, cy, size, size, 0);
    if (isBlinking || him.asleep) {
      screen.rect(left + ex, cy, size, size, 9);
      screen.rect(left + ex, cy + size - 2, size, 1, 0);
      return;
    }
    screen.rect(left + ex + 1, cy, size - 2, size, 7);
    screen.rect(left + ex, cy + 1, size, size - 2, 7);
    const pupil = size > 4 ? 2 : 1;
    const px = left + ex + Math.floor((size - pupil) / 2) + look;
    screen.rect(px, cy + size - pupil - 1, pupil, pupil, 0);
    if (!lid) return;
    const shut = Math.min(size - 2, size > 4 ? lid : lid - 1);
    if (shut > 0) {
      screen.rect(left + ex, cy, size, shut, 9);
      screen.rect(left + ex, cy + shut - 1, size, 1, 0);
    }
    if (Fatigue === 'high') screen.rect(left + ex, cy + size + 1, size, 1, 8);
  };
  eye(4, 6, 6);
  eye(14, 7, 4);

  const mx = left + 8;
  const my = top + 13;
  if (chew && beat % 2) screen.rect(mx + 1, my + 1, 6, 1, 0);
  else if (Hunger === 'low' && !chew) {
    // Content: the corners go up, and the one tooth shows.
    screen.rect(mx, my, 1, 1, 0);
    screen.rect(mx + 7, my, 1, 1, 0);
    screen.rect(mx + 1, my + 1, 6, 1, 0);
    screen.rect(mx + 4, my, 1, 1, 7);
  } else {
    const open = Hunger === 'high' || chew ? 3 : 2;
    screen.rect(mx, my, 7, open, 0);
    screen.rect(mx + 1, my + open, 5, 1, 0);
    if (open > 2) screen.rect(mx + 2, my + 2, 3, 1, 5);
    screen.rect(mx + 4, my, 2, open > 2 ? 2 : 1, 7);
    if (Hunger === 'high') {
      const long = 2 + (beat % 3);
      screen.rect(mx, my + 2, 1, long, 15);
      screen.put(mx, my + 2 + long, 14);
    }
  }
  screen.rect(left + 2, top + at(12), 2, 1, 6);
  screen.rect(left + 18, top + at(12), 2, 1, 6);

  for (const { at: [hx, hy], ...bands } of HAIR) {
    const tuft = bands[Tangle];
    // Knots hang down over him; combed hair stands up.
    screen.draw(tuft, left + hx - (Tangle === 'high' ? 1 : 0), top + at(hy) + (Tangle === 'high' ? 1 : 0) - tuft.height + 2);
  }
  if (him.wet) wet();
  if (him.tucked) {
    screen.rect(left - 2, y - 7, WIDE + 4, 9, 0);
    screen.rect(left - 1, y - 6, WIDE + 2, 7, 13);
    screen.rect(left - 1, y - 6, WIDE + 2, 2, 15);
  }
  return { left, top, mouth: [mx + 3, my + 2] };

  function wet() {
    [[1, 9], [21, 5], [12, 11], [7, 3], [19, 13]].forEach(([dx, dy], i) => {
      const fall = (beat + i) % 4;
      screen.put(left + dx, top + at(dy) + fall, 15);
      screen.put(left + dx, top + at(dy) + fall - 1, 14);
    });
    screen.draw(SIGNS.drop, left - 3, y - 5 + (beat % 2));
    screen.draw(SIGNS.drop, left + WIDE, y - 7 - (beat % 2));
  }
}
