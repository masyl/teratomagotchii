/**
 * Where it is light. By day everywhere, and the sun lies on the floor. From dusk to dawn in the desk lamp's pool, the bulb's wider one, the nightstand's; at
 * both ends of the night a low sun still comes, or comes already, through the window.
 */
import { COLUMNS, ROWS, TILE } from './plan.js';
import { dithers } from './screen.js';

const WIDTH = COLUMNS * TILE;
const HEIGHT = ROWS * TILE;

/** The pools: a middle, how far they reach, and how wide the edge is in which they give out, 0..1 of that. */
const POOLS = {
  lamp: { x: 118, y: 74, rx: 84, ry: 50, edge: 0.2 },
  bulb: { x: 200, y: 108, rx: 156, ry: 118, edge: 0.16 },
  night: { x: 111, y: 194, rx: 58, ry: 40, edge: 0.25 },
};
/** The line under the door, and the screen of the small TV, light the floor before them. */
const DOOR = { x: 304, y: 141, rx: 20, ry: 26, edge: 0.6 };

/**
 * The sun through the three panes, by period, as src/room/daylight.js has it: it goes from before the desk to behind Toma, low at both ends of the day. start,
 * long: from the sill to where it falls, and how far, px; slope: rows down for each px to the right; share: so many of the pixels, fewer at the far end.
 */
const SUN = {
  dawn: { start: 40, long: 128, slope: 0.34, share: 0.45 },
  morning: { start: 26, long: 74, slope: 0.3, share: 1 },
  noon: { start: 10, long: 34, slope: 0.06, share: 1 },
  afternoon: { start: 24, long: 84, slope: -0.24, share: 1 },
  dusk: { start: 34, long: 136, slope: -0.05, share: 0.6 },
};
const PANES = [54, 82, 110];
const SILL = 33;
/** Where the wall ends: what falls higher is not on the floor nor on the desk. */
const BOARD = 48;
/** Whether the sun falls on a pixel of the floor, in a period. */
export function isSunny(period, x, y) {
  const sun = SUN[period];
  if (!sun || y < BOARD || x < SILL + sun.start || x >= SILL + sun.start + sun.long) return false;
  const from = y - (x - SILL) * sun.slope;
  return PANES.some((pane) => from >= pane + 2 && from < pane + 25) && (sun.share >= 1 || dithers(x, y, sun.share * Math.min(1, 1.5 - (1.4 * (x - SILL - sun.start)) / sun.long)));
}

/** Whether there is a dark that a lamp can light. */
export const isDark = (period) => ['dusk', 'evening', 'night', 'dawn'].includes(period);

/** on: { period, dark, lamp, bulb, night } → one number for each pixel: 1 where the day's colours hold, 0 where the dusk's do. */
export function lightOf(on, mask = new Uint8Array(WIDTH * HEIGHT)) {
  mask.fill(1);
  if (!on.dark) return mask;
  const pools = [...Object.keys(POOLS).filter((id) => on[id]).map((id) => POOLS[id]), DOOR];
  // What is around the room stays as the page is.
  for (let y = 6; y < HEIGHT - 6; y++) {
    for (let x = 5; x < WIDTH - 5; x++) {
      let light = 0;
      for (const pool of pools) light = Math.max(light, (1 - Math.hypot((x - pool.x) / pool.rx, (y - pool.y) / pool.ry)) / pool.edge);
      mask[y * WIDTH + x] = light >= 1 || (light > 0 && dithers(x, y, light)) || isSunny(on.period, x, y) ? 1 : 0;
    }
  }
  return mask;
}
