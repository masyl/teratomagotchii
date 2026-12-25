/**
 * The blanket on Gotchii, from close by: around his head, its two ends lying loose beside him or drawn across the front of him up to the chin; or over all of
 * him when he is a ball. Drawn from the upper left of his squares, [x, y]. Pure.
 */
import { CLEAR } from './palette.js';
import { dithers } from './screen.js';
import { shadow, solid } from './solid.js';

/** The wool, dark to light, and its fringe. */
export const WOOL = { ramp: [12, 13, 14, 14], light: 15, line: 13, fringe: 7 };

/** The checks of the wool on what was drawn as wool: broad bands each way, with a thin light thread. at(px, py) → [u, v], how far along and across it is. */
export function checks(s, [x0, y0, x1, y1], at, isWool = () => true) {
  for (let py = Math.floor(y0); py < y1; py++) {
    for (let px = Math.floor(x0); px < x1; px++) {
      const colour = s.get(px, py);
      if (colour === CLEAR || colour === 0 || !isWool(px, py)) continue;
      const [u, v] = at(px, py).map((n) => ((Math.round(n) % 12) + 12) % 12);
      if (u < 4 && v < 4) s.put(px, py, colour === 14 ? 13 : 12);
      else if ((u < 4 || v < 4) && dithers(px, py, 0.5)) s.put(px, py, colour === 14 ? 13 : 12);
      else if ((u === 8 || v === 8) && colour === 14) s.put(px, py, 15);
    }
  }
}

/** The middle of him, and where the wool is open for his face: half of it across, up. */
const MIDDLE = [32, 33];
const FACE = { rx: 22.5, ry: 18 };

/** left, right: which end is tucked in; isBall: over all of him. */
export function drawCover(s, x, y, { left = false, right = false, isBall = false } = {}) {
  const [cx, cy] = [x + MIDDLE[0], y + MIDDLE[1]];
  shadow(s, cx + 4, cy + 27, 40, 13);
  const [rx, ry] = isBall ? [36, 34] : [36, 37];
  const bottom = (px) => cy + 35 - 5 * ((px - cx) / 44) ** 2 + Math.sin(px * 0.55) * 0.9;
  const dome = (px, py) => {
    const [dx, dy] = [(px - cx) / rx, (py - cy) / ry];
    // From his widest part down it hangs, and lies on the bed.
    const d = dy < 0 ? Math.hypot(dx, dy) : Math.abs(dx) / (1 + dy * 0.2);
    if (d >= 1 || py > bottom(px)) return null;
    const round = Math.sqrt(Math.max(0, 1 - d * d)) * 21;
    // It falls in folds, deeper toward its hem.
    const fold = dy > -0.4 ? Math.sin((px - cx) / 3.1 + Math.sign(px - cx) * dy * 2) * (0.5 + Math.max(0, dy) * 1.1) : Math.sin((px - cx) / 5 + dy * 4) * 0.35;
    return 4 + round + fold;
  };
  const area = [cx - 48, cy - 40, cx + 48, cy + 40];
  const isOpen = (px, py) => {
    const [dx, dy] = [px - cx - 0.5, py - cy - 3];
    // Without an end drawn across it the front of him is seen down to the bed.
    return dy < 0 ? (dx / FACE.rx) ** 2 + (dy / FACE.ry) ** 2 < 1 : Math.abs(dx) < FACE.rx + dy * 0.12;
  };
  const back = (px, py) => {
    const h = dome(px, py);
    if (h === null || (!isBall && isOpen(px, py))) return null;
    // Rolled in along his face.
    const [dx, dy] = [px - cx - 0.5, Math.min(0, py - cy - 3)];
    const near = isBall ? 9 : Math.hypot(dx / FACE.rx, dy / FACE.ry) * 20 - 20;
    return h + (near < 4 ? 2.4 * Math.sin((near / 4) * Math.PI) : 0);
  };
  solid(s, area, back, { ramp: WOOL.ramp, crease: 12, steps: [0.3, 0.56, 0.9] });
  checks(s, area, (px, py) => [px - cx + (py - cy) * 0.12 * Math.sign(px - cx), py - cy + Math.abs(px - cx) * 0.2], (px, py) => back(px + 0.5, py + 0.5) !== null);
  if (isBall) return fringe(s, cx, 34, bottom);

  // An end: from his side to past the middle, its upper edge up to his chin.
  for (const [isIn, side] of [[left, -1], [right, 1]]) {
    if (!isIn) continue;
    const edge = (px) => {
      const along = Math.min(1, Math.abs(px - cx) / 34);
      return side * (px - cx) < -11 ? Infinity : cy + 20.5 - 9 * along * along + Math.sin(px * 0.5) * 0.6 + (side * (px - cx) < 0 ? (-side * (px - cx)) ** 2 * 0.12 : 0);
    };
    const flap = (px, py) => {
      const h = dome(px, py);
      if (h === null || side * (px - cx) > 35 || py < edge(px)) return null;
      const down = py - edge(px);
      return h + 3 + (down < 3.5 ? Math.sin((down / 3.5) * Math.PI) * 2 : 0) + Math.sin((side * (px - cx)) / 3.4 + (py - cy) * 0.16) * 0.7;
    };
    solid(s, area, flap, { ramp: WOOL.ramp, crease: 12, steps: [0.3, 0.56, 0.9] });
    checks(s, area, (px, py) => [side * (px - cx) + (py - cy) * 0.3, py - cy - side * (px - cx) * 0.18], (px, py) => flap(px + 0.5, py + 0.5) !== null);
  }
  for (const [isIn, side] of [[left, -1], [right, 1]]) {
    if (isIn) continue;
    // Loose: the corner lies on the bed at his side, with its fringe.
    const corner = (px, py) => {
      const [u, v] = [side * (px - cx) - 23, py - cy - 12];
      if (u < 0 || v < 0 || u > 22 - Math.max(0, 6 - v) * 1.6 || v > 23 - u * 0.12 + Math.sin(u * 0.9) * 0.6) return null;
      return 5 + Math.sin(u / 2.6 + v * 0.12) * 1.2 + (v < 4 ? v : 4);
    };
    solid(s, area, corner, { ramp: WOOL.ramp, crease: 12, steps: [0.3, 0.56, 0.9] });
    checks(s, area, (px, py) => [side * (px - cx), py - cy], (px, py) => corner(px + 0.5, py + 0.5) !== null);
    for (let v = 14; v < 34; v += 3) s.rect(Math.round(cx + side * 45) - (side < 0 ? 3 : 0), Math.round(cy + v), 4, 1, WOOL.fringe);
  }
  return undefined;
}
function fringe(s, cx, half, bottom) {
  for (let i = -half; i <= half; i += 3) s.rect(Math.round(cx + i), Math.round(bottom(cx + i)), 1, 4, WOOL.fringe);
}
