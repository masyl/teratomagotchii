/** The desk from above, its top from edge to edge: the wall's front with what hangs and stands there, the wood, the mat. */
import { books, bulb, cactus, calendar, lamp, leaf, paper, pencils, poster, radio, rail, storyLeaf } from './wall.js';
import { dithers } from './screen.js';

/** The desk goes on so far behind the first row of squares: there stand the things along the wall. */
export const BACK = 20;
/** Its near edge, and what is seen of the front under it. */
export const EDGE = 10;

/** frame: { width, height, x, y, columns, rows }: the picture, and where the squares begin in it. how: { lamp, bulb, radio, beat, beats, month } */
export function drawDesk(s, frame, how) {
  const { width, height, x: gx, y: gy, columns } = frame;
  const back = gy - BACK;
  const isWide = columns > 16;
  paper(s, 0, 0, width, back);
  s.rect(0, back - 1, width, 1, 0);
  // The wood: boards from left to right, their joints out of line, the grain along them.
  s.rect(0, back, width, height - back, 3);
  const boards = [];
  for (let y = back + 22; y < height - EDGE; y += 41) boards.push(y);
  boards.forEach((y, n) => {
    s.rect(0, y, width, 1, 1);
    s.rect(0, y + 1, width, 1, 7);
    const joint = (n * 157 + 70) % width;
    s.rect(joint, y, 1, Math.min(41, height - EDGE - y), 1);
    s.rect(joint + 1, y + 1, 1, Math.min(40, height - EDGE - y - 1), 7);
  });
  const chance = (i, n) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < width * 0.32; i++) {
    const [x, y, long] = [Math.floor(chance(i, 1) * width), back + 4 + Math.floor(chance(i, 2) * (height - back - EDGE - 6)), 6 + Math.floor(chance(i, 3) * 26)];
    if (boards.some((b) => Math.abs(b - y) < 3)) continue;
    for (let k = 0; k < long; k++) if (dithers(x + k, y, 0.8)) s.put(x + k, y + (k > long * 0.6 ? 1 : 0), 2);
  }
  // Knots in it, a ring that a cup left, scratches.
  for (const [kx, ky] of [[0.12, 0.42], [0.8, 0.72], [0.62, 0.3]]) {
    const [x, y] = [Math.round(width * kx), Math.round(back + (height - back) * ky)];
    s.disc(x, y, 6, 2.6, 2);
    s.disc(x, y, 4.4, 1.6, 3);
    s.disc(x, y, 2.4, 1, 1);
  }
  const [rx, ry] = [gx + (isWide ? 296 : 150), gy + (isWide ? 118 : 150)];
  for (let a = 0; a < 300; a += 3) if (dithers(a, a >> 2, 0.8)) s.put(Math.round(rx + Math.cos((a * Math.PI) / 180) * 13), Math.round(ry + Math.sin((a * Math.PI) / 180) * 10), 2);
  s.line(gx + 26, gy + 128, gx + 43, gy + 122, 2);
  s.line(gx + 30, gy + 132, gx + 40, gy + 128, 2);
  // Dark along the wall.
  s.remap(0, back, width, 3, { 3: 2, 2: 1, 7: 3, 1: 0 });
  s.remap(0, back + 3, width, 3, { 3: 2, 2: 1, 7: 3 }, 0.5);
  // The near edge.
  s.rect(0, height - EDGE, width, 1, 7);
  s.rect(0, height - EDGE + 1, width, 2, 2);
  s.rect(0, height - EDGE + 3, width, 1, 0);
  s.rect(0, height - EDGE + 4, width, EDGE - 4, 1);
  s.rect(0, height - EDGE + 4, width, 1, 0);

  const foot = gy - 5;
  if (isWide) {
    poster(s, 110, back - 45);
    calendar(s, 212, back - 46, how.month);
    leaf(s, 274, back - 45, 17, 15, 3, 3);
    leaf(s, 284, back - 34, 21, 17, 6, 3);
    if (how.beats) storyLeaf(s, 350, back - 43, how.beats, how.isOver);
    books(s, 148, foot, 6);
    pencils(s, 264, foot);
    radio(s, 318, foot, how.radio, how.beat);
    cactus(s, 396, foot);
    lamp(s, 24, foot, 78, back - 30, how.lamp);
    bulb(s, 200, 14, how.bulb);
  } else {
    const top = Math.max(5, back - 48);
    calendar(s, 78, top, how.month);
    if (how.beats) storyLeaf(s, 124, top - 6, how.beats, how.isOver);
    leaf(s, 163, top - 4, 17, 15, 3, 3);
    pencils(s, 122, foot);
    radio(s, 158, foot, how.radio, how.beat);
    lamp(s, 14, foot, 50, top + 10, how.lamp);
    bulb(s, 186, 10, how.bulb);
  }
}

/** The mat that he sits on: [x, y] the top left of his squares. */
export function drawMat(s, x, y) {
  const [left, top, wide, high] = [x - 14, y - 2, 92, 74];
  s.remap(left + 3, top + high, wide - 2, 3, { 3: 2, 2: 1, 7: 3 });
  s.box(left, top, wide, high, 14, 0);
  s.rect(left + 1, top + 1, wide - 2, 1, 15);
  s.rect(left + 1, top + high - 2, wide - 2, 1, 13);
  for (let i = 8; i < wide - 2; i += 8) s.rect(left + i, top + 3, 1, high - 6, i % 40 ? 13 : 15);
  for (let j = 8; j < high - 2; j += 8) for (let i = 3; i < wide - 3; i += j % 40 ? 2 : 1) s.put(left + i, top + j, j % 40 ? 13 : 15);
  s.line(left + 6, top + 62, left + 17, top + 55, 15);
  s.line(left + 70, top + 66, left + 84, top + 60, 15);
}
