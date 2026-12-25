/** The windowsill from above, deep, of painted wood: the lower sashes behind it, with the sky of the hour, curtains at both sides. */
import { GLASS } from '../../game/pane.js';
import { drawWall, leafHigh } from './desk.js';
import { BACK, EDGE } from './grid.js';
import { isDark } from './light.js';
import { dithers } from './screen.js';
import { geranium } from './wall.js';

/** The sky from far to near, the roofs, the windows across the street that are lit. */
const SKY = {
  dawn: { sky: [6, 7], roofs: 13, lit: 0 },
  morning: { sky: [15, 7], roofs: 13, lit: 0 },
  noon: { sky: [15, 15], roofs: 13, lit: 0 },
  afternoon: { sky: [15, 3], roofs: 13, lit: 0 },
  dusk: { sky: [5, 6], roofs: 12, lit: 1 },
  evening: { sky: [13, 13], roofs: 12, lit: 1 },
  night: { sky: [12, 13], roofs: 12, lit: 1 },
};
const chance = (i, n) => ((v) => v - Math.floor(v))(Math.sin(i * 91.7 + n * 47.3) * 43758.5453);
const drapeOf = ({ columns }) => (columns > 16 ? 46 : 20);

/** As deskWall. */
export function windowWall(frame, { beats = null } = {}) {
  const { width, y: gy } = frame;
  const back = gy - BACK;
  const drape = drapeOf(frame);
  const all = [];
  const add = (id, thing, at, ...boxes) => all.push({ id, thing, at, boxes });
  add('curtain', null, null, [0, 0, Math.max(22, drape), back - 4], [width - Math.max(22, drape), 0, Math.max(22, drape), back - 4]);
  add('geranium', 'Geranium', null, [drape + 3, gy - 45, 36, 44]);
  const post = Math.round(width / 2);
  add('handle', null, null, [post - 9, back - 20, 26, 22]);
  add('street', 'Pane', null, [drape + 41, 4, post - drape - 52, back - 14]);
  const mid = Math.round(width * 0.72);
  if (beats) add('story', null, [mid - 17, Math.max(5, back - 46)], [mid - 18, Math.max(3, back - 48), 36, leafHigh(beats) + 3]);
  return all;
}

export function drawWindow(s, frame, how) {
  const { width, height, y: gy } = frame;
  const back = gy - BACK;
  const { sky, roofs, lit } = SKY[how.period] ?? SKY.evening;
  for (let y = 0; y < back; y++) for (let x = 0; x < width; x++) s.put(x, y, dithers(x, y, y / back) ? sky[1] : sky[0]);
  if (how.period === 'evening' || how.period === 'night') {
    for (let i = 0; i < width / 9; i++) s.put(Math.floor(chance(i, 2) * width), Math.floor(chance(i, 6) * back * 0.6), i % 4 ? 14 : 7);
  } else for (const [part, high, long] of [[0.24, 0.2, 40], [0.58, 0.34, 54], [0.83, 0.14, 34]]) {
    // Clouds, drawn out along the roofs.
    for (let k = 0; k < long; k++) s.rect(Math.round(width * part) + k, Math.round(back * high - Math.sin((k / long) * Math.PI) * (3 + 2 * Math.sin(k / 5))), 1, Math.round(2 + Math.sin((k / long) * Math.PI) * 4), how.period === 'dawn' || how.period === 'dusk' ? 5 + (k % 2) : 7);
  }
  // Roofs, one behind the other, a wire with birds on it.
  const tops = new Array(width).fill(back);
  for (const [n, up, colour] of [[1, 26, roofs === 12 ? 13 : 14], [2, 14, roofs]]) {
    for (let x = -20, i = 0; x < width; i++) {
      const wide = 34 + Math.floor(chance(i, n) * 40);
      const high = up + Math.floor(chance(i, n + 5) * 14);
      const top = back - high;
      for (let k = 0; k < wide; k++) {
        const y = top - Math.round(Math.min(k, wide - k) * 0.35);
        s.rect(x + k, y, 1, back, colour);
        if (x + k >= 0 && x + k < width) tops[x + k] = Math.min(tops[x + k], y - (k > 5 && k < 16 ? 9 : 0));
      }
      s.rect(x + 8, top - 9, 5, 9, colour);
      if (lit && n === 2) for (let w = 0; w < 3; w++) if (chance(i * 3 + w, 9) > 0.45) s.rect(x + 7 + w * 9, top + 4 + Math.floor(chance(i + w, 4) * 3), 3, 4, 3);
      x += wide;
    }
  }
  // The moon, where there is the most sky: over one half of the street in the evening, over the other one at night.
  if (how.period === 'evening' || how.period === 'night') {
    const [from, to] = how.period === 'evening' ? [0.56, 0.8] : [0.32, 0.46];
    const sky_ = (x) => Math.min(...tops.slice(x - 6, x + 7));
    let mx = Math.round(width * from);
    for (let x = mx; x < width * to; x++) if (sky_(x) > sky_(mx)) mx = x;
    const my = Math.min(9, sky_(mx) - 6);
    for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) if (Math.hypot(i, j) <= 5.4 && Math.hypot(i - 3, j + 1) >= 4.2) s.put(mx + i, my + j, 7);
  }
  const wire = (x) => Math.round(9 + Math.sin((x / width) * Math.PI) * 5);
  for (let x = 0; x < width; x++) s.put(x, wire(x), 12);
  // Three birds: one of them looks the other way.
  const BIRD = ['....##.', '...####', '.#####.', '######.', '..###..', '..#.#..'];
  for (const [part, isLeft] of [[0.17, false], [0.215, true], [0.6, false]]) {
    const x = Math.round(width * part);
    BIRD.forEach((row, j) => [...row].forEach((dot, i) => dot === '#' && s.put(x + (isLeft ? 6 - i : i), wire(x + 3) - 6 + j, 12)));
  }
  // Rain on the way down, and drops that run on the glass; in a storm more of it, and slanted.
  if (how.weather) {
    const isStorm = how.weather === 'storm';
    for (let y = 0; y < back; y++) for (let x = 0; x < width; x++) if (dithers(x, y, isStorm ? 0.5 : 0.3)) s.put(x, y, isDark(how.period) ? 12 : 14);
    for (let i = 0; i < width / (isStorm ? 2.4 : 4); i++) {
      const [x, y, long] = [Math.floor(chance(i, 11) * width), Math.floor(chance(i, 12) * back), 4 + Math.floor(chance(i, 13) * 5)];
      for (let k = 0; k < long; k++) s.put(x - Math.floor(k * (isStorm ? 0.8 : 0.25)), y + k, k > long - 2 ? 7 : 15);
    }
  }
  // The fog on the glass, and what a finger drew in it: a pixel for a square, the lower part of each pane in the middle of the one here. What is wider here has the fog of the edge.
  if (how.pane) {
    const [from, high, half] = [drapeOf(frame), back - 12, GLASS[0] >> 1];
    for (let x = from; x < width - from; x++) {
      const isLeft = x < width / 2;
      const middle = Math.round(isLeft ? (from + width / 2) / 2 : (width / 2 + width - from) / 2);
      const column = Math.max(0, Math.min(half - 1, x - middle + (half >> 1))) + (isLeft ? 0 : half + 1);
      for (let y = 0; y < high; y++) {
        const much = Number(how.pane[Math.max(0, GLASS[1] - high + y) * GLASS[0] + column]);
        if (much && dithers(x, y, 0.28 + 0.17 * much)) s.put(x, y, (x + y) % 5 ? 15 : 7);
      }
    }
  }
  // The frame: a post in the middle and the lower rail.
  const post = Math.round(width / 2);
  s.box(post - 6, -2, 12, back + 2, 7, 0);
  s.rect(post - 4, 0, 1, back, 15);
  s.rect(post + 3, 0, 2, back, 6);
  s.box(-2, back - 11, width + 4, 12, 7, 0);
  s.rect(0, back - 4, width, 2, 6);
  // Its handle.
  s.box(post - 4, back - 16, 8, 12, 14, 0);
  s.box(post - 3, back - 14, 18, 5, 15, 0);
  const drape = drapeOf(frame);
  for (const side of [0, 1]) for (let i = 0; i < drape; i++) {
    const x = side ? width - 1 - i : i;
    const fold = (i + Math.round(Math.sin(i / 8) * 2)) % 11;
    s.rect(x, 0, 1, back - 3 + Math.round(Math.sin(i / 3)), i === drape - 1 ? 0 : fold < 2 ? 4 : fold > 7 ? 6 : 5);
  }
  // The sill: painted boards, chipped where things were dragged over it.
  s.rect(0, back, width, height - back, 7);
  for (let y = back; y < height - EDGE; y++) for (let x = 0; x < width; x++) if (dithers(x, y, 0.1 + 0.14 * Math.sin(y / 23 + x / 190))) s.put(x, y, 6);
  for (const part of [0.3, 0.68]) {
    const y = Math.round(gy + (height - EDGE - gy) * part);
    s.rect(0, y, width, 1, 5);
    s.rect(0, y + 1, width, 1, 15);
  }
  // Where the paint came off, along the joints, the wood shows: a ragged patch, dark where the paint stands over it.
  for (let i = 0; i < width / 60; i++) {
    const wide = 9 + Math.floor(chance(i, 3) * 18);
    const x0 = Math.floor((i + 0.1 + chance(i, 1) * 0.6) * 60);
    const y0 = Math.round(gy + (height - EDGE - gy) * [0.3, 0.68][i % 2]);
    for (let k = 0; k < wide; k++) {
      const bulge = Math.sin(((k + 0.5) / wide) * Math.PI) ** 0.5;
      const [up, under] = [6, 8].map((n) => Math.round(bulge * (1 + chance(i, n) * 2) + chance(i * 40 + (k >> 1), n) * 1.3 - 0.5));
      s.rect(x0 + k, y0 - up, 1, up + under + 1, 3);
      if (dithers(x0 + k, i, 0.4)) s.put(x0 + k, y0 + 1, 2);
      s.put(x0 + k, y0 - up, 1);
      s.put(x0 + k, y0, 2);
    }
  }
  s.remap(0, back, width, 4, { 7: 6, 6: 5, 15: 14, 3: 2, 2: 1 });
  s.remap(0, back + 4, width, 4, { 7: 6, 6: 5, 15: 14, 3: 2, 2: 1 }, 0.5);
  s.rect(0, back, width, 1, 0);
  // After dusk the lamps of the street lie on its far edge, cold, a pane on each side of the post.
  if (isDark(how.period)) for (let y = back + 2; y < back + 34; y++) for (let x = drape; x < width - drape; x++) if (Math.abs(x - post) > 7 && dithers(x, y, 0.8 - (y - back) / 40)) s.remap(x, y, 1, 1, { 7: 15, 6: 14, 5: 13 });
  geranium(s, drape + 21, gy - 2, how.plant);
  s.rect(0, height - EDGE, width, 2, 15);
  s.rect(0, height - EDGE + 2, width, 1, 6);
  s.rect(0, height - EDGE + 3, width, 1, 0);
  s.rect(0, height - EDGE + 4, width, EDGE - 4, 5);
  drawWall(s, windowWall(frame, how), how);
}
