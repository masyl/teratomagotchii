/** The desk from above, its top from edge to edge: the wall's front with what hangs and stands there, the wood, the mat. */
import { books, bulb, cactus, calendar, lamp, leaf, paper, pencils, poster, radio, rail, storyLeaf } from './wall.js';
import { BACK, EDGE } from './grid.js';
import { dithers } from './screen.js';

/** How high the leaf of the story is, for so many beats. */
export const leafHigh = (beats) => 9 + Math.ceil(beats.length / 3) * 10;

/**
 * What hangs on the wall and stands along it: [{ id, thing: what it is in the game, boxes: where a finger finds it, the first one first, at }]. Every place has
 * such a list. frame: the scene of layoutOf (grid.js), how: as for drawDesk.
 */
export function deskWall({ width, x: gx, y: gy, columns }, { beats = null } = {}) {
  const back = gy - BACK;
  const foot = gy - 5;
  const all = [];
  const add = (id, thing, at, ...boxes) => all.push({ id, thing, at, boxes });
  if (columns > 16) {
    // More room than the squares need goes to both sides, the lamp and the cactus with it.
    const dx = gx - 21;
    const lampAt = Math.max(18, 24 + dx);
    const cactusAt = Math.min(width - 18, 396 + dx);
    add('lamp', 'Lamp', [lampAt, foot, 78 + dx, back - 30], [56 + dx, back - 46, 45, 32], [lampAt - 14, foot - 40, 34, 42]);
    add('poster', 'Pictures', [110 + dx, back - 45], [110 + dx, back - 45, 30, 32]);
    add('books', null, [148 + dx, foot], [148 + dx, foot - 34, 50, 34]);
    add('bulb', 'Bulb', [200 + dx, 14], [190 + dx, 1, 22, 24]);
    add('calendar', 'Calendar', [212 + dx, back - 46], [213 + dx, back - 46, 37, 43]);
    add('pencils', null, [264 + dx, foot], [252 + dx, foot - 36, 22, 36]);
    add('notes', 'Pictures', [274 + dx, back - 45], [276 + dx, back - 45, 30, 29]);
    add('radio', 'Radio', [318 + dx, foot], [295 + dx, foot - 33, 46, 34]);
    if (beats) add('story', null, [344 + dx, back - 45], [343 + dx, back - 47, 36, leafHigh(beats) + 3]);
    add('cactus', null, [cactusAt, foot], [cactusAt - 14, foot - 42, 28, 43]);
  } else {
    const dx = gx - 1;
    const top = Math.max(5, back - 48);
    add('lamp', 'Lamp', [Math.max(14, 14 + dx), foot, 50 + dx, top + 10], [28 + dx, Math.max(0, top - 6), 45, 30], [2 + dx, foot - 34, 26, 36]);
    add('calendar', 'Calendar', [78 + dx, top], [78 + dx, top, 36, 42]);
    add('pencils', null, [122 + dx, foot], [111 + dx, foot - 28, 22, 28]);
    if (beats) add('story', null, [122 + dx, top - 4], [121 + dx, Math.max(0, top - 6), 36, leafHigh(beats) + 3]);
    add('notes', 'Pictures', [161 + dx, top - 4], [159 + dx, Math.max(0, top - 5), 22, 22]);
    add('radio', 'Radio', [158 + dx, foot], [135 + dx, foot - 33, 46, 34]);
    add('bulb', 'Bulb', [187 + dx, 10], [Math.min(width - 22, 178 + dx), 0, 22, 22]);
  }
  return all;
}

/** frame: the scene of layoutOf (grid.js): the picture, and where the squares begin in it. how: { lamp, bulb, radio, beat, beats, isOver, month } */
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

  drawWall(s, deskWall(frame, how), how);
}

/** What is on a wall, each at its place. */
export function drawWall(s, wall, how) {
  const draw = {
    poster: ([x, y]) => poster(s, x, y),
    calendar: ([x, y]) => calendar(s, x, y, how.month, how.isAway),
    notes: ([x, y]) => {
      leaf(s, x, y, 17, 15, 3, 3);
      if (wall.some(({ id }) => id === 'poster')) leaf(s, x + 10, y + 11, 21, 17, 6, 3);
    },
    story: ([x, y]) => storyLeaf(s, x, y, how.beats, how.isOver),
    books: ([x, foot]) => books(s, x, foot, 6),
    pencils: ([x, foot]) => pencils(s, x, foot),
    radio: ([x, foot]) => radio(s, x, foot, how.radio, how.beat),
    cactus: ([x, foot]) => cactus(s, x, foot),
    lamp: (at) => lamp(s, ...at, how.lamp),
    bulb: ([x, y]) => bulb(s, x, y, how.bulb),
  };
  for (const { id, at } of wall) draw[id]?.(at);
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
