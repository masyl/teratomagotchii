/** A picture of palette numbers, and what is drawn into it. No page, no canvas: the same under Bun. */
import { CLEAR } from './palette.js';

/** The numbers of a sprite: rows of characters, one for each palette entry in hexadecimal; anything else is left out. */
export function parseRows(rows) {
  const width = Math.max(...rows.map((row) => row.length));
  const data = new Uint8Array(width * rows.length).fill(CLEAR);
  rows.forEach((row, y) => [...row].forEach((c, x) => /[0-9a-f]/.test(c) && (data[y * width + x] = parseInt(c, 16))));
  return { width, height: rows.length, data };
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Whether a pixel is on in a dither of this share, 0..1. */
export const dithers = (x, y, share) => BAYER[(y & 3) * 4 + (x & 3)] < share * 16;

export function createScreen(width, height) {
  const data = new Uint8Array(width * height).fill(CLEAR);
  const screen = {
    width,
    height,
    data,
    clear(colour = CLEAR) {
      data.fill(colour);
    },
    copy(other) {
      data.set(other.data);
    },
    get: (x, y) => (x < 0 || y < 0 || x >= width || y >= height ? CLEAR : data[y * width + x]),
    put(x, y, colour) {
      if (x >= 0 && y >= 0 && x < width && y < height) data[y * width + x] = colour;
    },
    rect(x, y, w, h, colour) {
      for (let j = Math.max(0, y); j < Math.min(height, y + h); j++) for (let i = Math.max(0, x); i < Math.min(width, x + w); i++) data[j * width + i] = colour;
    },
    /** A rectangle with a line around it, inside its size. */
    box(x, y, w, h, fill, line) {
      screen.rect(x, y, w, h, line);
      screen.rect(x + 1, y + 1, w - 2, h - 2, fill);
    },
    /** So many of its pixels. */
    dither(x, y, w, h, colour, share) {
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (dithers(i, j, share)) screen.put(i, j, colour);
    },
    /** Every pixel here changes by a table: { from: to }. */
    remap(x, y, w, h, table, share = 1) {
      for (let j = Math.max(0, y); j < Math.min(height, y + h); j++) {
        for (let i = Math.max(0, x); i < Math.min(width, x + w); i++) {
          const to = table[data[j * width + i]];
          if (to !== undefined && (share >= 1 || dithers(i, j, share))) data[j * width + i] = to;
        }
      }
    },
    line(x0, y0, x1, y1, colour, thick = 1) {
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let i = 0; i <= steps; i++) screen.rect(Math.round(x0 + ((x1 - x0) * i) / steps), Math.round(y0 + ((y1 - y0) * i) / steps), thick, thick, colour);
    },
    /** A filled ellipse about a middle. */
    disc(cx, cy, rx, ry, colour) {
      for (let j = Math.floor(cy - ry); j <= Math.ceil(cy + ry); j++) for (let i = Math.floor(cx - rx); i <= Math.ceil(cx + rx); i++) if (((i + 0.5 - cx) / rx) ** 2 + ((j + 0.5 - cy) / ry) ** 2 <= 1) screen.put(i, j, colour);
    },
    /** A sprite, its top left at [x, y]. flip: mirrored; table: { from: to } of its colours. */
    draw(sprite, x, y, { flip = false, table = null } = {}) {
      for (let j = 0; j < sprite.height; j++) {
        for (let i = 0; i < sprite.width; i++) {
          const colour = sprite.data[j * sprite.width + (flip ? sprite.width - 1 - i : i)];
          if (colour !== CLEAR) screen.put(x + i, y + j, table?.[colour] ?? colour);
        }
      }
    },
  };
  return screen;
}
