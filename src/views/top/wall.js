/** What hangs on the walls and stands along them, from close by. [x, y]: the top left of a thing that hangs, the middle of the foot of one that stands. */
import { thirstOf } from '../../game/plant.js';
import { parseRows } from './screen.js';
import { shadow, solid } from './solid.js';
import { write } from './font.js';

const cut = (text) => parseRows(text.split('\n').map((row) => row.trim()).filter(Boolean));
/** The paper: sprigs, every second row shifted by half. */
const SPRIG = cut(`
...f...
..fff..
...f...
.f.d.f.
..fdf..
...d...
...d...`);

export function paper(s, x, y, wide, high) {
  s.rect(x, y, wide, high, 14);
  for (let j = 0; j * 15 < high + 15; j++) for (let i = -1; i * 26 < wide + 26; i++) s.draw(SPRIG, x + i * 26 + (j % 2) * 13 + 4, y + high - 18 - j * 15);
  // A lighter stripe between the rows.
  for (let i = x; i < x + wide; i += 26) for (let j = y; j < y + high; j += 3) s.put(i, j, 15);
}

/** The skirting board, or the back edge of what the picture is of. */
export function rail(s, y, wide) {
  s.rect(0, y - 4, wide, 1, 0);
  s.rect(0, y - 3, wide, 2, 7);
  s.rect(0, y - 1, wide, 1, 6);
}

/** month: { cells: [{ day, own, past, today, circled }] } of src/closeups/month.js, or null for a plain page. 36 × 42. isAway: it is in the hand: its nail, and the paper that the sun did not reach. */
export function calendar(s, x, y, month = null, isAway = false) {
  if (isAway) {
    s.dither(x, y, 36, 42, 13, 0.18);
    s.rect(x + 16, y - 5, 3, 3, 0);
    s.put(x + 17, y - 4, 15);
    return;
  }
  s.rect(x + 17, y - 5, 1, 5, 0);
  s.rect(x + 2, y + 2, 36, 42, 13);
  s.box(x, y, 36, 42, 7, 0);
  s.rect(x + 1, y + 1, 34, 13, 5);
  s.rect(x + 1, y + 13, 34, 1, 4);
  // The molar on its picture.
  s.draw(cut(`
..777.777..
.777777776.
.770770776.
.777777776.
.777000766.
..7777766..
..776.766..
..77...66..
...7...6...`), x + 12, y + 3);
  for (let j = 0; j < 6; j++) {
    for (let i = 0; i < 7; i++) {
      const cell = month?.cells[j * 7 + i] ?? { past: j * 7 + i < 24, today: j * 7 + i === 24, own: true, circled: [9, 18, 30].includes(j * 7 + i) };
      const [cx, cy] = [x + 4 + i * 4, y + 17 + j * 4];
      if (cell.today) s.rect(cx - 1, cy - 1, 4, 4, 3);
      if (cell.circled) s.box(cx - 1, cy - 1, 4, 4, 7, 5);
      s.rect(cx, cy, 2, 2, cell.today ? 0 : cell.own === false ? 6 : cell.past ? 5 : 1);
    }
  }
}

/** A picture of a planet with a ring, over hills. */
export function poster(s, x, y) {
  s.box(x, y, 30, 38, 13, 0);
  for (const [i, j] of [[4, 5], [8, 21], [25, 4], [26, 21], [12, 3], [3, 14]]) s.put(x + i, y + j, 15);
  const ring = (from, to) => { for (let a = from; a < to; a += 3) s.rect(Math.round(x + 14.5 + Math.cos((a * Math.PI) / 180) * 12), Math.round(y + 12 + Math.sin((a * Math.PI) / 180) * 3.4 - Math.cos((a * Math.PI) / 180) * 3), 2, 1, 7); };
  ring(180, 360);
  s.disc(x + 15, y + 12, 7, 7, 3);
  s.disc(x + 17, y + 14, 5, 5, 2);
  s.rect(x + 10, y + 9, 9, 1, 2);
  s.rect(x + 9, y + 13, 7, 1, 2);
  ring(0, 180);
  for (let i = 1; i < 29; i++) s.rect(x + i, y + 25 + Math.round(Math.sin(i / 5) * 2.5), 1, 12 - Math.round(Math.sin(i / 5) * 2.5), 12);
  s.rect(x + 5, y + 33, 20, 1, 14);
  s.rect(x + 9, y + 35, 12, 1, 14);
  s.rect(x + 12, y - 1, 6, 3, 7);
}

/** A leaf with something written on it, held by a pin. */
export function leaf(s, x, y, wide, high, colour, lines) {
  s.rect(x + 1, y + 1, wide, high, 13);
  s.box(x, y, wide, high, colour, 0);
  for (let i = 0; i < lines; i++) s.rect(x + 3, y + 5 + i * 3, wide - 6 - ((i * 5) % 7), 1, colour === 7 ? 13 : 1);
  s.disc(x + wide / 2, y + 1, 1.8, 1.8, 5);
}
/** The story: a leaf with a box for each of its beats. beats: [done, …] */
export function storyLeaf(s, x, y, beats, isOver) {
  const wide = 34;
  const high = 9 + Math.ceil(beats.length / 3) * 10;
  s.rect(x + 1, y + 1, wide, high, 13);
  s.box(x, y, wide, high, 7, 0);
  s.rect(x + 1, y + high - 2, wide - 2, 1, 6);
  beats.forEach((done, i) => write(s, done ? '☑' : '☐', x + 5 + (i % 3) * 9, y + 6 + Math.floor(i / 3) * 10, done ? 5 : 1));
  if (isOver) s.rect(x + 5, y + high - 4, wide - 10, 1, 5);
  s.rect(x + 12, y - 2, 10, 4, 3);
  return high;
}

export function books(s, x, foot, many = 6) {
  const all = [[5, 27, 9], [13, 31, 10], [7, 24, 8], [2, 29, 11], [14, 26, 8], [5, 30, 9], [13, 22, 10]];
  for (const [colour, high, wide] of all.slice(0, many)) {
    s.box(x, foot - high, wide, high, colour, 0);
    s.rect(x + 1, foot - high + 1, 1, high - 2, { 5: 6, 13: 14, 7: 15, 2: 3, 14: 15 }[colour]);
    s.rect(x + 2, foot - high + 5, wide - 4, 2, colour === 7 ? 5 : 3);
    s.rect(x + 2, foot - high + 10, wide - 4, 1, colour === 7 ? 5 : 3);
    // Their tops, seen from above.
    s.rect(x + 1, foot - high - 4, wide - 2, 4, 6);
    s.rect(x, foot - high - 4, 1, 4, 0);
    s.rect(x + wide - 1, foot - high - 4, 1, 4, 0);
    s.rect(x, foot - high - 5, wide, 1, 0);
    x += wide - 1;
  }
}

export function pencils(s, x, foot) {
  shadow(s, x + 3, foot - 2, 12, 5);
  [[-6, -34, 3], [-2, -38, 5], [3, -33, 15], [6, -36, 3]].forEach(([dx, up, colour], i) => {
    const lean = i - 1.5;
    s.line(x + dx + lean, foot + up, x + dx * 0.6, foot - 14, 0, 4);
    s.line(x + dx + lean + 1, foot + up + 1, x + dx * 0.6 + 1, foot - 14, colour, 2);
    s.rect(Math.round(x + dx + lean) + 1, foot + up, 2, 3, 7);
  });
  s.disc(x + 0.5, foot - 17, 9, 4, 0);
  s.rect(x - 8, foot - 17, 17, 14, 0);
  s.disc(x + 0.5, foot - 4, 8.5, 4, 0);
  s.rect(x - 7, foot - 16, 15, 13, 14);
  s.disc(x + 0.5, foot - 4, 7.5, 3, 14);
  s.rect(x - 7, foot - 16, 3, 14, 15);
  s.rect(x + 4, foot - 16, 4, 14, 13);
  s.rect(x - 7, foot - 11, 15, 2, 7);
}

export function cactus(s, x, foot) {
  shadow(s, x + 4, foot - 2, 14, 5);
  const ramp = [12, 13, 14, 15];
  const arm = (cx, cy, rx, ry) => solid(s, [cx - rx, cy - ry, cx + rx, cy + ry], (px, py) => ((d) => (d >= 1 ? null : Math.sqrt(1 - d) * rx))(((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2), { ramp, steps: [0.3, 0.55, 0.97] });
  arm(x + 11, foot - 28, 4, 7);
  s.rect(x + 5, foot - 26, 6, 4, 13);
  arm(x - 10, foot - 24, 3.6, 5.6);
  s.rect(x - 9, foot - 22, 5, 3, 14);
  arm(x, foot - 27, 7.4, 16);
  for (const [dx, dy] of [[-3, -38], [1, -34], [4, -29], [-4, -27], [0, -24], [3, -20], [-3, -19], [11, -31], [-10, -26]]) s.put(x + dx, foot + dy, 7);
  s.disc(x + 1, foot - 43, 3, 2.4, 0);
  s.disc(x + 1, foot - 43, 2, 1.6, 6);
  s.rect(x - 9, foot - 14, 19, 5, 0);
  s.rect(x - 8, foot - 13, 17, 3, 6);
  for (let j = 0; j < 9; j++) {
    const half = 8 - Math.floor(j / 3);
    s.rect(x - half, foot - 9 + j, half * 2 + 1, 1, 0);
    if (j < 8) s.rect(x - half + 1, foot - 9 + j, half * 2 - 1, 1, 5);
    if (j < 8) s.rect(x + half - 4, foot - 9 + j, 4, 1, 4);
  }
}

/** 46 × 34. */
export function radio(s, x, foot, isOn, beat = 0) {
  shadow(s, x + 4, foot - 1, 25, 6);
  s.line(x + 14, foot - 30, x + 26, foot - 50, 0, 2);
  s.put(x + 26, foot - 51, 15);
  solid(s, [x - 23, foot - 32, x + 23, foot], (px, py) => {
    const [dx, dy] = [Math.max(Math.abs(px - x) - 19, 0), Math.max(Math.abs(py - foot + 16) - 12, 0)];
    const inside = 4 - Math.hypot(dx, dy);
    return inside <= 0 ? null : Math.min(4, inside + Math.min(4, 23 - Math.abs(px - x), 16 - Math.abs(py - foot + 16)));
  }, { ramp: [5, 6, 7, 7], steps: [0.4, 0.66, 0.9] });
  s.box(x - 19, foot - 27, 22, 21, 1, 0);
  for (let j = 0; j < 9; j++) for (let i = 0; i < 10; i++) if (Math.hypot(i - 4.5, (j - 4) * 1.05) < 4.9) s.put(x - 17 + i * 2, foot - 25 + j * 2, isOn && (i + j + Math.floor(beat)) % 5 === 0 ? 3 : 0);
  s.box(x + 5, foot - 27, 15, 8, isOn ? 3 : 14, 0);
  for (let i = 0; i < 6; i++) s.rect(x + 7 + i * 2, foot - 25, 1, i % 2 ? 2 : 3, 0);
  s.rect(x + 13, foot - 26, 1, 6, 5);
  s.disc(x + 13, foot - 11, 5, 5, 0);
  s.disc(x + 13, foot - 11.5, 4, 4, 14);
  s.rect(x + 13, foot - 15, 1, 4, 7);
  s.box(x + 5, foot - 8, 4, 4, isOn ? 5 : 1, 0);
  // The tape on one corner.
  s.line(x + 16, foot - 32, x + 23, foot - 25, 15, 3);
}

/** The desk lamp: its foot on the desk at [x, foot], its head at [hx, hy], bent over the middle. */
export function lamp(s, x, foot, hx, hy, isOn) {
  shadow(s, x + 5, foot - 2, 17, 6);
  const up = [x - 4, hy - 2];
  for (const [w, c, d] of [[5, 0, 0], [3, 13, 1], [1, 14, 1]]) {
    s.line(x + d, foot - 9, up[0] + d, up[1] + d, c, w);
    s.line(up[0] + d, up[1] + d, hx - 8 + d, hy - 9 + d, c, w);
  }
  s.disc(up[0] + 2.5, up[1] + 2.5, 4, 4, 0);
  s.disc(up[0] + 2.5, up[1] + 2.5, 3, 3, 14);
  s.disc(x + 2, foot - 5, 15, 6.5, 0);
  s.disc(x + 2, foot - 6, 14, 5.4, 13);
  s.disc(x, foot - 7.4, 10, 3, 14);
  s.rect(x, foot - 13, 5, 7, 0);
  s.rect(x + 1, foot - 12, 3, 6, 14);
  // The shade leans over the desk: a dome, its opening, the bulb.
  solid(s, [hx - 22, hy - 16, hx + 22, hy + 10], (px, py) => {
    const [dx, dy] = [(px - hx) / 21, (py - hy - 6) / 20];
    const d = dx * dx + dy * dy;
    return d >= 1 || py > hy + 7 ? null : Math.sqrt(1 - d) * 15;
  }, { ramp: [12, 13, 13, 14], steps: [0.25, 0.4, 0.9] });
  s.disc(hx, hy + 8, 21.5, 6.6, 0);
  s.disc(hx, hy + 8, 20.4, 5.6, isOn ? 3 : 13);
  s.disc(hx, hy + 8.4, 15, 3.8, isOn ? 7 : 12);
  s.box(hx - 5, hy - 15, 9, 5, 5, 0);
}

export function bulb(s, x, y, isOn) {
  s.rect(x, 0, 1, y - 7, 0);
  s.rect(x - 2, y - 9, 5, 5, 0);
  s.rect(x - 1, y - 8, 3, 3, 2);
  s.disc(x + 0.5, y, 5.6, 5.8, 0);
  s.disc(x + 0.5, y, 4.6, 4.8, isOn ? 7 : 13);
  s.rect(x - 2, y - 2, 1, 2, isOn ? 3 : 15);
}

/** A geranium in its pot; [x, y]: the middle of its foot. 36 wide, 44 high. water, grown: 0..1 (src/game/plant.js): dry, its leaves hang and go pale; its flowers come one after the other. */
export function geranium(s, x, y, { water = 0.6, grown = 1 } = {}) {
  const hangs = thirstOf(water);
  const [deep, mid, light] = hangs > 0.3 ? [2, 5, 6] : [12, 13, 14];
  s.disc(x + 3, y - 1, 13, 4, 6);
  for (let j = 0; j < 14; j++) {
    const half = 10 - Math.floor(j / 4);
    s.rect(x - half, y - 15 + j, half * 2 + 1, 1, 0);
    if (j < 13) for (let i = 1 - half; i < half; i++) s.put(x + i, y - 15 + j, i < -half * 0.45 ? 6 : i > half * 0.4 ? 4 : 5);
  }
  s.box(x - 12, y - 19, 25, 6, 5, 0);
  s.rect(x - 11, y - 18, 22, 1, 6);
  // Leaves: round, one over the other, dark below.
  for (const [i, j, r] of [[-12, -21, 5], [12, -22, 5], [-5, -20, 5], [5, -21, 5], [-15, -28, 4], [15, -29, 4], [-8, -28, 6], [8, -29, 6], [0, -26, 6], [-3, -34, 5], [6, -35, 4]].map(([a, b, c]) => [a * (1 + 0.15 * hangs), b * (1 - 0.28 * hangs), c]).map((one) => one.map(Math.round))) {
    s.disc(x + i, y + j, r + 1, r, 0);
    s.disc(x + i, y + j, r, r - 1, j < -25 ? mid : deep);
    s.disc(x + i - 1, y + j - 1, r - 2, r - 2.6, j < -25 ? light : mid);
    s.put(x + i, y + j + 1, deep);
  }
  for (const [i, high, from] of [[-10, -36, 0.4], [2, -41, 0.65], [13, -36, 0.85]]) {
    if (grown < from) continue;
    const j = Math.round(high * (1 - 0.25 * hangs));
    s.rect(x + i, y + j, 1, 7, deep);
    s.disc(x + i, y + j, 5, 4.4, 0);
    s.disc(x + i, y + j, 4, 3.4, 5);
    for (const [a, b] of [[-2, -2], [1, -2], [-1, 0], [2, 0], [-3, 1], [0, 1]]) s.put(x + i + a, y + j + b, 6);
  }
}

/** The small television: off, a dark pane with the room's light on it, no more; on, the game that waits in its console: a hand, a round one, a ball. [x, y]: the middle of its foot. 38 wide, 40 high. */
export function telly(s, x, y, { telly: isOn = false } = {}) {
  s.disc(x + 2, y, 20, 3, 1);
  s.line(x - 3, y - 29, x - 13, y - 40, 0);
  s.line(x + 2, y - 29, x + 9, y - 41, 0);
  s.disc(x - 13, y - 40, 1.6, 1.6, 0);
  s.disc(x + 9, y - 41, 1.6, 1.6, 0);
  s.box(x - 19, y - 30, 38, 29, 5, 0);
  s.rect(x - 18, y - 29, 36, 2, 6);
  s.rect(x - 18, y - 4, 36, 2, 4);
  s.box(x - 16, y - 26, 25, 21, 4, 0);
  s.box(x - 14, y - 24, 21, 17, 12, 0);
  if (isOn) {
    s.rect(x - 13, y - 23, 19, 15, 13);
    s.rect(x - 13, y - 10, 19, 2, 5);
    s.rect(x - 11, y - 14, 3, 4, 7);
    s.disc(x + 2, y - 12, 2.4, 2.4, 3);
    s.rect(x - 4, y - 19, 2, 2, 7);
  } else for (let k = 0; k < 9; k++) s.rect(x - 11 + k, y - 14 - k, 2, 1, 13);
  for (const j of [-23, -16]) {
    s.disc(x + 14, y + j, 3, 3, 0);
    s.disc(x + 14, y + j, 2, 2, 3);
  }
  for (let j = 0; j < 3; j++) s.rect(x + 11, y - 11 + j * 2, 6, 1, 4);
  s.rect(x - 15, y - 1, 4, 2, 0);
  s.rect(x + 11, y - 1, 4, 2, 0);
}

/** A floor cushion, sat flat; [x, y]: the middle of its foot. 34 wide, 24 high. */
export function cushion(s, x, y) {
  s.disc(x + 1, y - 7, 17, 9, 1);
  s.disc(x, y - 10, 17, 10, 0);
  s.disc(x, y - 10, 16, 9, 12);
  s.disc(x, y - 12, 15.4, 8.4, 13);
  s.disc(x - 2, y - 14, 11, 5, 14);
  for (let i = -14; i <= 14; i += 4) s.put(x + i, Math.round(y - 5 + (1 - (i / 15) ** 2) * 3), 3);
  s.disc(x, y - 13, 2, 1.6, 0);
  s.put(x, y - 14, 3);
  s.line(x - 9, y - 16, x - 3, y - 14, 13);
  s.line(x + 9, y - 16, x + 3, y - 14, 13);
}

/** An instant photo of Gotchii in brown, 19 × 21. isNear: only his eye and his tooth. */
export function photo(s, x, y, isNear = false) {
  s.rect(x + 1, y + 2, 19, 20, 1);
  s.box(x, y, 19, 21, 7, 0);
  s.box(x + 2, y + 2, 15, 13, isNear ? 2 : 6, 1);
  if (isNear) {
    s.disc(x + 7, y + 7, 4, 4, 1);
    s.disc(x + 7, y + 7, 3, 3, 7);
    s.disc(x + 7.6, y + 7.4, 1.6, 1.6, 0);
    s.rect(x + 12, y + 10, 3, 3, 7);
  } else {
    // As flat as he is, wider than the picture is high; one large eye, one small one, the tooth: nobody else looks like that.
    s.disc(x + 9.5, y + 10.4, 7.4, 4.4, 1);
    s.disc(x + 9.5, y + 10, 6.6, 3.8, 3);
    for (const [i, up] of [[3, 2], [5, 3], [9, 2], [10, 3], [14, 3], [15, 2]]) s.rect(x + i, y + 8 - up, 1, up, 1);
    s.box(x + 5, y + 7, 5, 5, 7, 1);
    s.rect(x + 7, y + 9, 2, 2, 0);
    s.rect(x + 12, y + 9, 2, 2, 0);
    s.rect(x + 9, y + 12, 4, 1, 0);
    s.rect(x + 11, y + 12, 2, 2, 7);
  }
  s.rect(x + 4, y + 17, 9, 1, 14);
}
