/** The windowsill from above, deep, of painted wood: the lower sashes behind it, with the sky of the hour, curtains at both sides. */
import { drawWall, leafHigh } from './desk.js';
import { BACK, EDGE } from './grid.js';
import { dithers } from './screen.js';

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
  add('street', null, null, [drape + 6, 4, Math.round(width * 0.42) - drape, back - 14]);
  const mid = Math.round(width * 0.72);
  if (beats) add('story', null, [mid - 17, Math.max(5, back - 46)], [mid - 18, Math.max(3, back - 48), 36, leafHigh(beats) + 3]);
  return all;
}

export function drawWindow(s, frame, how) {
  const { width, height, y: gy } = frame;
  const back = gy - BACK;
  const { sky, roofs, lit } = SKY[how.period] ?? SKY.evening;
  for (let y = 0; y < back; y++) for (let x = 0; x < width; x++) s.put(x, y, dithers(x, y, y / back) ? sky[1] : sky[0]);
  // Roofs, one behind the other, a wire with birds on it.
  for (const [n, up, colour] of [[1, 26, roofs === 12 ? 13 : 14], [2, 14, roofs]]) {
    for (let x = -20, i = 0; x < width; i++) {
      const wide = 34 + Math.floor(chance(i, n) * 40);
      const high = up + Math.floor(chance(i, n + 5) * 14);
      const top = back - high;
      for (let k = 0; k < wide; k++) s.rect(x + k, top - Math.round(Math.min(k, wide - k) * 0.35), 1, back, colour);
      s.rect(x + 8, top - 9, 5, 9, colour);
      if (lit && n === 2) for (let w = 0; w < 3; w++) if (chance(i * 3 + w, 9) > 0.45) s.rect(x + 7 + w * 9, top + 4 + Math.floor(chance(i + w, 4) * 3), 3, 4, 3);
      x += wide;
    }
  }
  const wire = (x) => Math.round(9 + Math.sin((x / width) * Math.PI) * 5);
  for (let x = 0; x < width; x++) s.put(x, wire(x), 12);
  for (const part of [0.2, 0.24, 0.55]) {
    const x = Math.round(width * part);
    s.disc(x, wire(x) - 2, 2.4, 2, 12);
    s.rect(x + 2, wire(x) - 4, 2, 2, 12);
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
  for (let i = 0; i < width / 26; i++) {
    const [x, y, r] = [Math.floor(chance(i, 1) * width), Math.floor(gy + chance(i, 2) * (height - EDGE - gy - 6)), 1.4 + chance(i, 3) * 3];
    s.disc(x, y, r * 1.7 + 1, r * 0.8 + 1, 6);
    s.disc(x, y, r * 1.7, r * 0.8, i % 3 ? 2 : 3);
    s.rect(Math.round(x - r), Math.round(y - r * 0.5), Math.round(r * 1.6), 1, 1);
  }
  s.remap(0, back, width, 4, { 7: 6, 6: 5, 15: 14, 3: 2, 2: 1 });
  s.remap(0, back + 4, width, 4, { 7: 6, 6: 5, 15: 14, 3: 2, 2: 1 }, 0.5);
  s.rect(0, back, width, 1, 0);
  s.rect(0, height - EDGE, width, 2, 15);
  s.rect(0, height - EDGE + 2, width, 1, 6);
  s.rect(0, height - EDGE + 3, width, 1, 0);
  s.rect(0, height - EDGE + 4, width, EDGE - 4, 5);
  drawWall(s, windowWall(frame, how), how);
}
