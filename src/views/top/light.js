/**
 * Where it is light at a place. By day everywhere, and the sun lies on the ground in panes. From dusk to dawn inside the round of a lamp, with a ragged
 * edge; at both ends of the night a low sun still comes, or comes already. A mask over all of the picture: one number for each pixel, 1 where the day's
 * colours hold, 0 where the dusk's do.
 */
import { homeOf, SQUARE } from './grid.js';
import { dithers } from './screen.js';

/** Whether there is a dark that a lamp can light. */
export const isDark = (period) => ['dusk', 'evening', 'night', 'dawn'].includes(period);

/** The round of each lamp at the place that has it: its middle, how far it reaches, how wide the edge is in which it gives out. */
function poolsOf({ width, height, form, x, y, wall }, place, { lamp, bulb, night }) {
  const isWide = form === 'wide';
  const [c, r] = homeOf(form, place, 'Gotchii');
  const pools = [];
  if (lamp && place === 'Desk') pools.push([x + c * SQUARE + 26, y + r * SQUARE + 24, isWide ? 164 : 124, isWide ? 116 : 122, 0.17]);
  if (night && place === 'Bed') pools.push([width - (isWide ? 44 : 30), 30, isWide ? 372 : 205, isWide ? 240 : 330, 0.2]);
  if (bulb) pools.push([width / 2, height * 0.46, width * 0.62, height * 0.74, 0.22]);
  // The line under the door.
  if (place === 'Floor') pools.push([width / 2, wall + 2, isWide ? 106 : 66, 16, 0.6]);
  return pools;
}

/**
 * The sun by period, as src/room/daylight.js has it: from the left, low at both ends of the day. start, long: where it falls, from the left edge, and how
 * far, in shares of the width; slope: px down for each px to the right; share: so many of the pixels, fewer at the far end.
 */
const SUN = {
  dawn: { start: 0.24, long: 0.6, slope: 0.3, share: 0.5 },
  morning: { start: 0.1, long: 0.46, slope: 0.3, share: 0.8 },
  noon: { start: 0.02, long: 0.26, slope: 0.08, share: 0.8 },
  afternoon: { start: 0.12, long: 0.5, slope: -0.2, share: 0.8 },
  dusk: { start: 0.2, long: 0.66, slope: -0.08, share: 0.6 },
};
const PANES = [16, 66, 116, 166];
const PANE = 42;
/** Whether the sun falls on a pixel of the ground. */
export function isSunny({ width, wall }, period, x, y) {
  const sun = SUN[period];
  if (!sun || y < wall) return false;
  const [from, long] = [sun.start * width, sun.long * width];
  if (x < from || x >= from + long) return false;
  const v = y - wall - (x - from) * sun.slope;
  return PANES.some((pane) => v >= pane && v < pane + PANE) && dithers(x, y, sun.share * Math.min(1, 0.1 + (4 * (x - from)) / long, 1.5 - (1.4 * (x - from)) / long));
}
const SUNLIT = { 0: 0, 1: 2, 2: 3, 3: 7, 4: 5, 5: 6, 6: 7, 12: 13, 13: 14, 14: 15 };
/** Lays the sun of the day on the ground, under all that lies there. */
export function sunOn(s, scene, period) {
  if (isDark(period) || !SUN[period]) return;
  for (let y = scene.wall; y < scene.height; y++) for (let x = 0; x < scene.width; x++) if (isSunny(scene, period, x, y)) s.remap(x, y, 1, 1, SUNLIT);
}

/** on: { period, lamp, bulb, night }: which lamps are lit → the mask of a scene (grid.js). */
export function lightOf(scene, place, on) {
  const { width, height } = scene;
  const mask = new Uint8Array(width * height).fill(1);
  if (!isDark(on.period)) return mask;
  const pools = poolsOf(scene, place, on);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let light = 0;
      for (const [px, py, rx, ry, edge] of pools) light = Math.max(light, (1 - Math.hypot((x - px) / rx, (y - py) / ry)) / edge);
      mask[y * width + x] = light >= 1 || (light > 0 && dithers(x, y, light)) || isSunny(scene, on.period, x, y) ? 1 : 0;
    }
  }
  return mask;
}
