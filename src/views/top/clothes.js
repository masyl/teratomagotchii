/**
 * What Gotchii wears, seen from above (docs/VIEWS.md part 11): the wool hat and the big sock, as they lie there and on him. x, y: the upper left of their squares, or of
 * his 64 × 64 px.
 */
import { shadow, solid } from './solid.js';

const HAT = [4, 5, 5, 6];
const CREAM = [6, 6, 7, 7];
const SOCK = [6, 6, 7, 7];
/** The middle of him, from the upper left of his squares. */
const HIM = [32, 34];

/** Knit: a rib in every so many columns, only over what is drawn there. */
function ribs(s, [x0, y0, x1, y1], isOn, [from, to], every = 4) {
  for (let y = Math.floor(y0); y <= y1; y++) for (let x = Math.floor(x0); x <= x1; x++) if ((x + (y % 2)) % every === 0 && isOn(x + 0.5, y + 0.5) && s.get(x, y) === from) s.put(x, y, to);
}
/** cx: its middle; top, foot: its rows; wide: half of its brim; high: of the brim. */
function hat(s, cx, top, foot, wide, high, { holed = false } = {}) {
  const crown = (px, py) => {
    const down = (py - top) / (foot - high + 3 - top);
    const half = wide * Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, down)) ** 2));
    const dx = (px - cx) / half;
    return down <= 0 || down > 1 || Math.abs(dx) >= 1 ? null : Math.sqrt(1 - dx * dx) * 13;
  };
  const box = [cx - wide - 2, top - 1, cx + wide + 2, foot + 2];
  solid(s, box, crown, { ramp: HAT, steps: [0.3, 0.55, 0.97] });
  ribs(s, box, (x, y) => crown(x, y) !== null, [5, 4]);
  // The brim goes around, lower at the middle.
  const brim = (px, py) => {
    const dx = (px - cx) / (wide + 1.5);
    const low = foot - 3.5 * dx * dx;
    return Math.abs(dx) >= 1 || py > low || py < low - high ? null : Math.sqrt(1 - dx * dx) * 14 + Math.sin(((py - low + high) / high) * Math.PI) * 2;
  };
  solid(s, box, brim, { ramp: CREAM, steps: [0.3, 0.5, 0.9] });
  ribs(s, box, (x, y) => brim(x, y) !== null, [7, 6], 3);
  // The pompom.
  solid(s, [cx - 8, top - 9, cx + 8, top + 5], (px, py) => (([d]) => (d >= 1 ? null : Math.sqrt(1 - d * d) * 6 + Math.sin(px * 2.1) * Math.cos(py * 1.7) * 0.8))([Math.hypot(px - cx, py - top + 2) / 6.5]), { ramp: CREAM, steps: [0.3, 0.55, 0.9] });
  if (holed) for (const [dx, r] of [[-9, 5.4], [10, 4.4]]) {
    s.disc(cx + dx, foot - high - 7, r + 1, r + 1, 4);
    s.disc(cx + dx, foot - high - 7, r, r, 7);
    s.disc(cx + dx, foot - high - 6, 2, 2, 0);
  }
}
export function drawHat(s, x, y, { isHeld = false, holed = false } = {}) {
  if (!isHeld) shadow(s, x + 25, y + 39, 23, 8);
  hat(s, x + 23, y + 11, y + 42, 20, 9, { holed });
}
/** isDown: over his eyes, down to his mouth; holed: he looks out of it. */
export function wearHat(s, x, y, { isDown = false, holed = false } = {}) {
  if (isDown) hat(s, x + HIM[0], y - 6, y + 41, 27, 8, { holed });
  else hat(s, x + HIM[0], y - 15, y + 15, 18, 7);
}

/** Its bands, across it, by how far along one is, px. */
const band = (along) => (((along % 11) + 11) % 11 < 4 ? 13 : null);
export function drawSock(s, x, y, { isHeld = false } = {}) {
  if (!isHeld) shadow(s, x + 26, y + 26, 24, 7);
  const [left, top] = [x + 1, y + 3];
  // The leg lies to the right, the foot comes toward the player at its left.
  const height = (px, py) => {
    const near = (ax, ay, bx, by, r) => {
      const t = Math.min(1, Math.max(0, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
      const d = Math.hypot(px - ax - (bx - ax) * t, py - ay - (by - ay) * t) / r;
      return d >= 1 ? 0 : Math.sqrt(1 - d * d) * 5;
    };
    const most = Math.max(near(left + 9, top + 18, left + 18, top + 9, 8.4), near(left + 18, top + 9, left + 38, top + 9, 8));
    return most || null;
  };
  const box = [left, top - 1, left + 47, top + 28];
  solid(s, box, height, { ramp: SOCK, steps: [0.2, 0.5, 0.95] });
  for (let py = top; py < top + 28; py++) for (let px = left; px < left + 48; px++) {
    if (height(px + 0.5, py + 0.5) === null || ![6, 7].includes(s.get(px, py))) continue;
    const isToe = px - py < left - top - 5;
    if (isToe) s.put(px, py, 2);
    else if (px > left + 17 && band(px - left)) s.put(px, py, 13);
  }
  s.disc(left + 7, top + 21, 2.6, 2, 0);
}
/** All of him in it, his eyes in the hole of its toe; isBag: the ball he is inside out, up to its chest. */
export function wearSock(s, x, y, { isBag = false } = {}) {
  const [cx, cy] = [x + HIM[0], y + HIM[1]];
  const [rx, ry, top] = isBag ? [32, 27, cy - 2] : [32, 30, cy - 34];
  const height = (px, py) => {
    const d = Math.hypot((px - cx) / rx, (py - cy) / ry);
    const isIn = !isBag && Math.hypot((px - cx) / 21, (py - cy + 2) / 11) < 1;
    return d >= 1 || isIn || (isBag && py < top + 3 * (1 - ((px - cx) / rx) ** 2)) ? null : Math.sqrt(1 - d * d) * 23;
  };
  const box = [cx - rx - 1, cy - ry - 1, cx + rx + 1, cy + ry + 1];
  solid(s, box, height, { ramp: SOCK, steps: [0.3, 0.5, 0.97] });
  for (let py = Math.floor(box[1]); py <= box[3]; py++) for (let px = Math.floor(box[0]); px <= box[2]; px++) {
    if (height(px + 0.5, py + 0.5) === null || ![6, 7].includes(s.get(px, py))) continue;
    const bend = py - cy - 6 * (1 - ((px - cx) / rx) ** 2);
    if (!isBag && py < cy - 15) s.put(px, py, s.get(px, py) === 6 ? 1 : 2);
    else if (band(bend + 40)) s.put(px, py, s.get(px, py) === 6 ? 12 : 13);
  }
}
