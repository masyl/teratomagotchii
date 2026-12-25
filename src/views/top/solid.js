/**
 * Round things in few colours: a shape is a height for each pixel, its colour comes from how the light falls on it, in four tones with a dither between
 * two of them, and a dark line goes around it. Pure, like screen.js.
 */
import { dithers } from './screen.js';

/** The light comes from the upper left, and from above. */
const LIGHT = ((v) => v.map((n) => n / Math.hypot(...v)))([-0.46, -0.62, 0.95]);
/** From which brightness on a tone holds, dark to light, and how wide the dither between two is. */
const STEPS = [0.34, 0.6, 0.93];
const BAND = 0.09;

/** 0..3: the tone of a brightness at a pixel. */
export function toneOf(x, y, light, steps = STEPS, band = BAND) {
  let tone = 0;
  for (const step of steps) {
    const part = (light - step) / band + 0.5;
    if (part >= 1 || (part > 0 && dithers(x, y, part))) tone++;
  }
  return tone;
}

/**
 * height(x, y) → how high it stands there, px, or null beside it; [x0, y0, x1, y1]: where to look for it. ramp: its four colours, dark to light.
 * line: the colour of the line around it, null for none; crease: the colour where one part of it stands before another; share(x, y): how much of it is
 * there, 0..1, for what dissolves. → the heights, by row.
 */
export function solid(screen, [x0, y0, x1, y1], height, { ramp, line = 0, crease = null, steps, band, share = null, lift = 1 }) {
  [x0, y0, x1, y1] = [Math.floor(x0), Math.floor(y0), Math.ceil(x1), Math.ceil(y1)];
  const [wide, high] = [x1 - x0 + 3, y1 - y0 + 3];
  const field = new Float32Array(wide * high).fill(-Infinity);
  for (let j = 0; j < high; j++) {
    for (let i = 0; i < wide; i++) {
      const h = height(x0 - 1 + i + 0.5, y0 - 1 + j + 0.5);
      if (h !== null) field[j * wide + i] = h;
    }
  }
  const at = (i, j) => (i < 0 || j < 0 || i >= wide || j >= high ? -Infinity : field[j * wide + i]);
  const isIn = (i, j) => at(i, j) > -Infinity;
  for (let j = 0; j < high; j++) {
    for (let i = 0; i < wide; i++) {
      const [x, y] = [x0 - 1 + i, y0 - 1 + j];
      if (share && !dithers(x, y, share(x, y))) continue;
      const here = at(i, j);
      if (here === -Infinity) {
        if (line !== null && (isIn(i - 1, j) || isIn(i + 1, j) || isIn(i, j - 1) || isIn(i, j + 1))) screen.put(x, y, line);
        continue;
      }
      const slope = (a, b) => {
        const [low, up] = [isIn(...a) ? at(...a) : here - 2.2, isIn(...b) ? at(...b) : here - 2.2];
        return Math.max(-4, Math.min(4, (up - low) / 2)) * lift;
      };
      const [dx, dy] = [slope([i - 1, j], [i + 1, j]), slope([i, j - 1], [i, j + 1])];
      const light = (-dx * LIGHT[0] - dy * LIGHT[1] + LIGHT[2]) / Math.hypot(dx, dy, 1);
      const isUnder = crease !== null && Math.max(at(i - 1, j), at(i + 1, j), at(i, j - 1), at(i, j + 1)) - here > 2.6;
      screen.put(x, y, isUnder ? crease : ramp[toneOf(x, y, light, steps, band)]);
    }
  }
  return field;
}

/** A capsule: from [x, y, z, r] to [x, y, z, r] → its height at a point, or null. */
export function capsule([ax, ay, az, ar], [bx, by, bz, br]) {
  const [vx, vy] = [bx - ax, by - ay];
  const length = vx * vx + vy * vy || 1e-6;
  return (x, y) => {
    const t = Math.min(1, Math.max(0, ((x - ax) * vx + (y - ay) * vy) / length));
    const r = ar + (br - ar) * t;
    const d = (x - ax - vx * t) ** 2 + (y - ay - vy * t) ** 2;
    return d > r * r ? null : az + (bz - az) * t + Math.sqrt(r * r - d);
  };
}

/** What is under a thing, darker: an ellipse with a ragged edge. */
const UNDER = { 3: 2, 2: 1, 1: 0, 7: 6, 6: 5, 5: 4, 15: 14, 14: 13, 13: 12 };
export function shadow(screen, cx, cy, rx, ry, share = 1) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
      if (d < 1 && dithers(x, y, Math.min(share, (1 - d) * 4))) screen.remap(x, y, 1, 1, UNDER);
    }
  }
}

/** The height of a slab with round corners and a soft edge, for solid(). */
export const slab = (x, y, wide, high, { corner = 5, edge = 4, thick = 5 } = {}) => (px, py) => {
  const [dx, dy] = [Math.max(x + corner - px, px - (x + wide - corner), 0), Math.max(y + corner - py, py - (y + high - corner), 0)];
  const inside = corner - Math.hypot(dx, dy);
  if (inside <= 0 || px < x || py < y || px > x + wide || py > y + high) return null;
  const near = Math.min(px - x, x + wide - px, py - y, y + high - py, dx || dy ? inside : Infinity);
  return thick * Math.sqrt(1 - (1 - Math.min(1, near / edge)) ** 2);
};
