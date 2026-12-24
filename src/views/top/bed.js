/** The bed from above, seen from its pillow: the duvet from edge to edge with the hollow he sits in, its foot board, the wall and the nightstand behind it. */
import { drawWall, leafHigh } from './desk.js';
import { paper } from './wall.js';
import { dithers } from './screen.js';
import { shadow } from './solid.js';

const PATCH = [46, 40];

/** As deskWall. The lamp on the nightstand is a thing of the game when the world has it. */
export function bedWall({ width, y: gy, columns }, { beats = null } = {}) {
  const isWide = columns > 16;
  const board = gy - 14;
  const all = [];
  const add = (id, thing, at, ...boxes) => all.push({ id, thing, at, boxes });
  add('curtain', null, null, [0, 4, isWide ? 84 : 40, board - 18]);
  if (beats) add('story', null, [isWide ? Math.round(width / 2) + 49 : 52, Math.max(4, board - 52)], [isWide ? Math.round(width / 2) + 48 : 51, Math.max(2, board - 54), 36, leafHigh(beats) + 3]);
  add('bulb', 'Bulb', [isWide ? Math.round(width / 2) - 27 : 112, 13], [isWide ? Math.round(width / 2) - 38 : 101, 0, 22, 23]);
  const stand = width - (isWide ? 62 : 48);
  add('nightlamp', 'Nightstand Lamp', null, [stand + 7, board - 54, 30, 34]);
  add('glass', null, null, [Math.min(width - 22, stand + 38), board - 38, 22, 24]);
  return all;
}

/** frame, how: as for the desk; how.night: the lamp on the nightstand; hollow: [x, y], the middle of his squares */
export function drawBed(s, frame, how, hollow) {
  const { width, height, y: gy, columns } = frame;
  const isWide = columns > 16;
  const board = gy - 14;
  paper(s, 0, 0, width, board - 14);
  // The window's curtain on the left, near the foot of the bed.
  const drape = isWide ? 84 : 40;
  for (let x = 0; x < drape; x++) {
    const fold = (x + Math.round(Math.sin(x / 9) * 2)) % 11;
    s.rect(x, 0, 1, board - 12, x === drape - 1 ? 0 : fold < 2 ? 4 : fold > 7 ? 6 : 5);
  }
  s.rect(0, 3, drape + 6, 3, 0);
  s.rect(0, 4, drape + 5, 1, 3);
  // The foot board.
  s.rect(0, board - 14, width, 17, 0);
  s.rect(0, board - 13, width, 4, 3);
  s.rect(0, board - 9, width, 1, 1);
  s.rect(0, board - 8, width, 10, 2);
  for (let x = 14; x < width; x += 58) {
    s.box(x, board - 7, 46, 8, 1, 0);
    s.rect(x + 1, board - 6, 44, 1, 2);
  }
  // The duvet: squares sewn together, each a little full, some with a sprig or stripes.
  const [pw, ph] = PATCH;
  const top = board + 3;
  const left = Math.round(width / 2 - pw / 2) % pw - pw;
  for (let j = 0; top + j * ph < height; j++) {
    for (let i = 0; left + i * pw < width; i++) {
      const [x, y] = [left + i * pw, top + j * ph];
      const kind = (i * 3 + j * 5) % 7;
      const [fill, light, dark] = kind === 2 ? [5, 6, 4] : kind === 5 ? [14, 15, 13] : [13, 14, 12];
      s.rect(x, y, pw, ph, fill);
      for (let b = 0; b < ph; b++) {
        for (let a = 0; a < pw; a++) {
          const [dx, dy] = [a / pw - 0.5, b / ph - 0.5];
          const lit = -dx * 0.9 - dy * 1.1;
          const rim = Math.max(Math.abs(dx), Math.abs(dy)) * 2;
          if (lit > 0.42 && rim > 0.7 && dithers(x + a, y + b, (lit - 0.36) * 2.4)) s.put(x + a, y + b, light);
          if (lit < -0.36 && rim > 0.66 && dithers(x + a, y + b, (-lit - 0.3) * 2.2)) s.put(x + a, y + b, dark);
        }
      }
      if (kind === 0 || kind === 4) for (const [a, b] of [[11, 10], [32, 12], [21, 24], [36, 30], [9, 31]]) {
        s.rect(x + a, y + b - 1, 1, 3, 3);
        s.rect(x + a - 1, y + b, 3, 1, 3);
      }
      if (kind === 5) for (let a = 7; a < pw - 4; a += 8) s.rect(x + a, y + 4, 2, ph - 8, 13);
      if (kind === 2) for (let b = 6; b < ph - 3; b += 7) for (let a = 6 + ((b % 2) * 4); a < pw - 4; a += 8) s.rect(x + a, y + b, 2, 2, 6);
      // The seams, with their stitches.
      s.rect(x, y, pw, 1, 12);
      s.rect(x, y, 1, ph, 12);
      for (let a = 3; a < pw; a += 5) s.rect(x + a, y + 2, 2, 1, light);
      for (let b = 3; b < ph; b += 5) s.rect(x + 2, y + b, 1, 2, light);
    }
  }
  s.remap(0, top, width, 4, { 13: 12, 14: 13, 15: 14, 5: 4, 6: 5, 3: 2 });
  s.remap(0, top + 4, width, 4, { 13: 12, 14: 13, 15: 14, 5: 4, 6: 5, 3: 2 }, 0.5);
  // The hollow: dark toward the light, lit on its far side, folds that run into it.
  const [cx, cy] = hollow;
  for (let y = cy - 50; y < cy + 52; y++) {
    for (let x = cx - 66; x < cx + 66; x++) {
      const [dx, dy] = [(x - cx) / 62, (y - cy) / 46];
      const d = Math.hypot(dx, dy);
      if (d > 1) continue;
      const wall = Math.sin(Math.min(1, d) * Math.PI);
      const lit = (dx * 0.6 + dy * 0.9) * wall;
      if (lit < -0.12 && dithers(x, y, -lit * 1.9)) s.remap(x, y, 1, 1, { 13: 12, 14: 13, 15: 14, 5: 4, 6: 5, 3: 2 });
      if (lit > 0.26 && dithers(x, y, (lit - 0.2) * 1.5)) s.remap(x, y, 1, 1, { 12: 13, 13: 14, 14: 15, 4: 5, 5: 6 });
    }
  }
  const folds = new Set();
  // Folds that run into it: short, soft, only a shade darker.
  for (const [angle, from, to] of [[204, 60, 88], [157, 62, 92], [-26, 60, 90], [20, 62, 94], [118, 50, 72], [62, 50, 74]]) {
    for (let d = from; d < to; d += 0.5) {
      const bend = angle + Math.sin((d - from) / 14) * 7;
      const [x, y] = [cx + Math.cos((bend * Math.PI) / 180) * d, cy + Math.sin((bend * Math.PI) / 180) * d * 0.76];
      const wide = Math.max(1, Math.round(4 * (1 - (d - from) / (to - from))));
      for (let k = 0; k < wide; k++) folds.add(`${Math.round(x)} ${Math.round(y) + k}`);
    }
  }
  for (const spot of folds) {
    const [x, y] = spot.split(' ').map(Number);
    if (dithers(x, y, 0.5)) s.remap(x, y, 1, 1, { 13: 12, 14: 13, 15: 14, 5: 4, 6: 5 });
  }
  // Its near end is turned down: the sheet.
  s.rect(0, height - 11, width, 1, 12);
  s.rect(0, height - 10, width, 10, 15);
  s.rect(0, height - 10, width, 1, 7);
  for (let x = 6; x < width; x += 23) s.line(x, height - 8, x + 9, height - 2, 14);

  nightstand(s, width - (isWide ? 62 : 48), board, how.night);
  drawWall(s, bedWall(frame, how), how);
}

/** Its top and front beside the foot of the bed, 58 wide, with the small lamp and a glass of water. */
function nightstand(s, x, foot, isOn) {
  const top = foot - 30;
  s.box(x, top, 70, 32, 2, 0);
  s.rect(x + 1, top + 1, 68, 13, 3);
  s.rect(x + 1, top + 14, 68, 1, 0);
  s.box(x + 8, top + 18, 44, 12, 1, 0);
  s.disc(x + 30, top + 24, 3, 2, 3);
  shadow(s, x + 26, top + 9, 12, 4);
  s.disc(x + 22, top + 7, 9, 4, 0);
  s.disc(x + 22, top + 6.4, 8, 3, 6);
  s.rect(x + 20, top - 6, 5, 12, 0);
  s.rect(x + 21, top - 5, 3, 11, 6);
  for (let j = 0; j < 19; j++) {
    const half = 8 + Math.floor(j / 2.4);
    s.rect(x + 22 - half, top - 23 + j, half * 2 + 1, 1, 0);
    if (j && j < 18) for (let i = -half + 1; i < half; i++) s.put(x + 22 + i, top - 23 + j, isOn ? (i > half * 0.4 ? 3 : 7) : i > half * 0.4 ? 5 : 6);
  }
  s.rect(x + 8, top - 6, 29, 1, isOn ? 3 : 4);
  s.box(x + 41, top - 5, 10, 13, 15, 0);
  s.rect(x + 42, top + 1, 8, 6, 14);
  s.rect(x + 43, top - 3, 1, 8, 7);
}
