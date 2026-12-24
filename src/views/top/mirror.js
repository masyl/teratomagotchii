/** The lid of the trunk from above, before the mirror in the wardrobe's open door. The glass is fogged from edge to edge: nothing is seen in it. */
import { drawWall, leafHigh } from './desk.js';
import { BACK, EDGE } from './grid.js';
import { dithers } from './screen.js';

const sizeOf = ({ width, columns }) => (columns > 16 ? { left: Math.round(width / 2) - 108, wide: 216 } : { left: Math.round(width / 2) - 62, wide: 124 });

/** As deskWall. */
export function mirrorWall(frame, { beats = null } = {}) {
  const back = frame.y - BACK;
  const { left, wide } = sizeOf(frame);
  const all = [];
  const add = (id, thing, at, ...boxes) => all.push({ id, thing, at, boxes });
  add('glass-mirror', 'Mirror', null, [left + 26, 2, wide - 52, back - 8]);
  add('stickers', null, null, [left + 2, Math.max(2, back - 36), 24, 30]);
  if (beats) {
    const x = Math.min(frame.width - 37, left + wide + 8);
    add('story', null, [x, Math.max(6, back - 44)], [x - 1, Math.max(4, back - 46), 36, leafHigh(beats) + 3]);
  }
  return all;
}

export function drawMirror(s, frame, how) {
  const { width, height, x: gx, y: gy, columns } = frame;
  const back = gy - BACK;
  const { left, wide } = sizeOf(frame);
  // The door of the wardrobe, its boards, the dark beside it.
  s.rect(0, 0, width, back, 2);
  for (let x = 6; x < width; x += 26) {
    s.rect(x, 0, 1, back, 1);
    s.rect(x + 1, 0, 1, back, 3);
  }
  for (let i = 0; i < width / 5; i++) s.rect((i * 53) % width, (i * 29) % back, 1, 4 + (i % 6), 1);
  // The frame and the glass: one level bank of fog, its lower edge a dither, clear glass under it.
  s.box(left - 6, -2, wide + 12, back + 2, 3, 0);
  s.rect(left - 4, 0, 2, back - 2, 7);
  s.rect(left - 6, back - 7, wide + 12, 1, 0);
  s.rect(left - 5, back - 6, wide + 10, 5, 2);
  s.rect(left - 5, back - 6, wide + 10, 1, 3);
  s.box(left, -2, wide, back - 4, 14, 0);
  for (let y = 0; y < back - 7; y++) for (let x = left + 1; x < left + wide - 1; x++) {
    const fog = 1 - (y - back * 0.5) / (back * 0.34);
    if (fog >= 1 || dithers(x, y, fog)) s.put(x, y, 15);
    else if ((x + y * 2) % 47 < 3) s.put(x, y, 15);
    else if (y > back - 14) s.put(x, y, 13);
  }
  // Stickers along the edge: a fried egg, a fish, a moon.
  const at = Math.max(6, back - 30);
  s.disc(left + 9, at + 2, 6, 5, 0);
  s.disc(left + 9, at + 2, 5, 4, 7);
  s.disc(left + 8, at + 2, 2, 2, 3);
  s.disc(left + 11, at + 15, 6, 4, 0);
  s.disc(left + 11, at + 15, 5, 3, 5);
  s.rect(left + 3, at + 13, 3, 5, 5);
  s.put(left + 13, at + 14, 7);
  const [mx, my] = [left + wide - 10, at + 8];
  s.disc(mx, my, 7, 7, 0);
  s.disc(mx, my, 6, 6, 3);
  s.disc(mx + 3, my - 1, 4.4, 4.4, 15);
  s.rect(mx - 4, my + 4, 3, 1, 2);
  // The lid: dark leather between its hoops of wood, brass at the corners.
  s.rect(0, back, width, height - back, 4);
  for (let y = back; y < height - EDGE; y++) for (let x = 0; x < width; x++) if (dithers(x, y, 0.16 + 0.12 * Math.sin(x / 31) * Math.sin(y / 17)) || (x * 7 + y * 13) % 61 === 0) s.put(x, y, 1);
  const hoops = columns > 16 ? [gx + 24, gx + 136, gx + 248, gx + 360] : [gx + 12, gx + 172];
  for (const x of hoops) {
    s.rect(x - 9, back, 18, height - back, 0);
    s.rect(x - 8, back, 16, height - back, 2);
    s.rect(x - 8, back, 2, height - back, 3);
    s.rect(x + 6, back, 2, height - back, 1);
    for (let y = back + 14; y < height - 16; y += 30) {
      s.disc(x, y, 2.6, 2.6, 0);
      s.disc(x, y, 1.6, 1.6, 3);
      s.put(x - 1, y - 1, 7);
    }
  }
  const corner = (x, flip) => {
    for (let k = 0; k < 30; k++) {
      const long = 30 - k;
      s.rect(flip ? x - long : x, height - EDGE - 30 + k, long, 1, k === 0 ? 0 : 3);
      s.put(flip ? x - long : x + long - 1, height - EDGE - 30 + k, 0);
    }
  };
  corner(0, false);
  corner(width, true);
  s.remap(0, back, width, 4, { 4: 0, 1: 0, 2: 1, 3: 2 });
  s.remap(0, back + 4, width, 4, { 4: 0, 1: 0, 2: 1, 3: 2 }, 0.5);
  s.rect(0, height - EDGE, width, 1, 3);
  s.rect(0, height - EDGE + 1, width, 2, 2);
  s.rect(0, height - EDGE + 3, width, 1, 0);
  s.rect(0, height - EDGE + 4, width, EDGE - 4, 4);
  s.box(Math.round(width / 2) - 13, height - EDGE - 5, 26, 14, 3, 0);
  s.rect(Math.round(width / 2) - 2, height - EDGE, 4, 5, 0);
  drawWall(s, mirrorWall(frame, how), how);
}
