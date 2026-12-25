/** The rug from above, worn thin in the middle: the boards around it, behind it the bottom of the door with its line of light. */
import { drawWall, leafHigh } from './desk.js';
import { BACK, EDGE } from './grid.js';
import { dithers } from './screen.js';
import { cushion, rail, telly } from './wall.js';

const doorOf = ({ width, columns }) => (columns > 16 ? { left: Math.round(width / 2) - 92, wide: 184 } : { left: Math.round(width / 2) - 54, wide: 108 });

/** Where that stands which is beside the door, where nothing is put down. */
const asideOf = (frame) => {
  const { left, wide } = doorOf(frame);
  const y = frame.y - 5;
  return frame.columns > 16 ? { cushion: [Math.round(left * 0.55), y], telly: [left + wide + Math.round((frame.width - left - wide) * 0.42), y] } : { cushion: [17, y], telly: [frame.width - 19, y] };
};

/** As deskWall. */
export function floorWall(frame, { beats = null } = {}) {
  const back = frame.y - BACK;
  const { left, wide } = doorOf(frame);
  const all = [];
  const add = (id, thing, at, ...boxes) => all.push({ id, thing, at, boxes });
  const { telly: tv, cushion: pad } = asideOf(frame);
  add('cushion', null, null, [pad[0] - 17, pad[1] - 23, 34, 24]);
  add('telly', 'Television', null, [tv[0] - 19, tv[1] - 34, 38, 35]);
  add('door', null, null, [left, 2, beats ? wide - 48 : wide, back - 2]);
  if (beats) add('story', null, [left + wide - 42, Math.max(6, back - 44)], [left + wide - 43, Math.max(4, back - 46), 36, leafHigh(beats) + 3]);
  return all;
}

export function drawFloor(s, frame, how) {
  const { width, height, y: gy } = frame;
  const back = gy - BACK;
  const { left, wide } = doorOf(frame);
  // The panels of the wall, the skirting board, the door.
  s.rect(0, 0, width, back, 14);
  for (let x = 8; x < width; x += 34) {
    s.rect(x, 0, 1, back, 13);
    s.rect(x + 1, 0, 1, back, 15);
  }
  rail(s, back, width);
  s.box(left - 8, -2, wide + 16, back + 2, 7, 0);
  s.rect(left - 6, 0, 2, back, 15);
  s.rect(left + wide + 4, 0, 2, back, 6);
  s.box(left, -2, wide, back - 1, 2, 0);
  for (const x of [left + 12, left + Math.round(wide / 2) + 5]) {
    const across = Math.round(wide / 2) - 17;
    s.box(x, -2, across, back - 13, 1, 0);
    s.box(x + 4, -2, across - 8, back - 21, 2, 0);
    s.rect(x + 5, back - 24, across - 10, 1, 3);
  }
  s.rect(left + 1, back - 4, wide - 2, 3, 3);
  // Boards, from the door toward the hand.
  s.rect(0, back, width, height - back, 2);
  for (let x = 11; x < width; x += 29) {
    s.rect(x, back, 1, height - back, 0);
    s.rect(x + 1, back, 1, height - back, 3);
  }
  for (let i = 0; i < width / 4; i++) s.rect((i * 71) % width, back + ((i * 37) % (height - back)), 1, 5 + (i % 9), 1);
  s.remap(0, back, width, 4, { 2: 1, 3: 2 });
  s.rect(left + 1, back, wide - 2, 2, 7);
  s.dither(left - 6, back + 2, wide + 12, 5, 3, 0.55);
  // The rug: a border, diamonds, thin in the middle.
  const [rx, ry, rw, rh] = [4, gy - 9, width - 8, height - gy + 1];
  s.remap(rx + 3, ry + 3, rw, rh, { 2: 1, 3: 1, 1: 0 });
  s.box(rx, ry, rw, rh, 5, 0);
  for (const [inset, colour] of [[3, 3], [4, 3], [7, 13], [8, 13], [9, 13], [12, 3]]) {
    s.rect(rx + inset, ry + inset, rw - inset * 2, 1, colour);
    s.rect(rx + inset, ry + inset, 1, rh, colour);
    s.rect(rx + rw - 1 - inset, ry + inset, 1, rh, colour);
  }
  const mid = Math.round(width / 2);
  for (let y = ry + 16; y < ry + rh - 2; y++) {
    for (let x = rx + 15; x < rx + rw - 15; x++) {
      const [u, v] = [Math.abs(((x - mid + 1000 * 48 + 24) % 48) - 24), Math.abs(((y - ry - 16 + 20) % 40) - 20)];
      const d = u / 24 + v / 20;
      if (d < 0.22) s.put(x, y, 3);
      else if (d < 0.5) s.put(x, y, 13);
      else if (d > 0.94 && d < 1.06) s.put(x, y, 6);
      else if (dithers(x, y, 0.22)) s.put(x, y, 4);
      const worn = 1 - Math.hypot((x - mid) / 120, (y - (ry + rh * 0.55)) / 62);
      if (worn > 0 && dithers(x, y + (x >> 1), worn * 0.55)) s.put(x, y, 6);
    }
  }
  // Rows of its weave, and the fringe.
  for (let y = ry + 2; y < ry + rh; y += 4) for (let x = rx + 2; x < rx + rw - 2; x += 4) s.remap(x + (y % 8 ? 2 : 0), y, 1, 1, { 5: 4, 13: 12, 3: 2, 6: 5 });
  s.rect(0, height - EDGE, width, EDGE, 1);
  s.rect(rx, height - EDGE, rw, 1, 0);
  for (let x = rx + 1; x < rx + rw - 2; x += 4) {
    s.rect(x, height - EDGE, 2, 7 + ((x * 7) % 3), 7);
    s.rect(x + 2, height - EDGE, 1, 6 + ((x * 7) % 3), 6);
  }
  const aside = asideOf(frame);
  cushion(s, ...aside.cushion);
  telly(s, ...aside.telly, how);
  drawWall(s, floorWall(frame, how), how);
}
