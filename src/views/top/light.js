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
function poolsOf({ width, height, form, x, y, wall }, place, { lamp, bulb, night, telly }) {
  const isWide = form === 'wide';
  const [c, r] = homeOf(form, place, 'Gotchii');
  const pools = [];
  if (lamp && place === 'Desk') pools.push([x + c * SQUARE + 26, y + r * SQUARE + 24, isWide ? 164 : 124, isWide ? 116 : 122, 0.17]);
  if (night && place === 'Bed') pools.push([width - (isWide ? 44 : 30), 30, isWide ? 372 : 205, isWide ? 240 : 330, 0.2]);
  if (bulb) pools.push([width / 2, height * 0.46, width * 0.62, height * 0.74, 0.22]);
  if (telly && place === 'Floor') pools.push([width - (isWide ? 96 : 20), wall + 6, isWide ? 170 : 112, isWide ? 92 : 96, 0.3]);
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
/**
 * The window is somewhere else at each place. The sill has it behind: two panes that lie toward the hand, long: how many px, lean: px to the right for each px
 * down. The others have it at their left or right hand; panes: which of them come so far; from: where they begin; lean: more slope.
 */
const SILL = {
  dawn: { long: 128, lean: 0.85, share: 0.5 },
  morning: { long: 112, lean: 0.5, share: 1 },
  noon: { long: 70, lean: 0.06, share: 1 },
  afternoon: { long: 112, lean: -0.5, share: 1 },
  dusk: { long: 134, lean: -0.9, share: 0.6 },
};
const FROM = {
  Bed: { isRight: false, panes: [8, 58, 108], from: -0.02, lean: 0.22 },
  Mirror: { isRight: true, panes: [30, 80], from: 0, lean: 0.12 },
  Floor: { isRight: false, panes: [64, 114, 164], from: 0.06, lean: -0.04 },
};
function isOnSill({ width, wall }, { long, lean, share }, x, y) {
  const down = y - wall + 18;
  if (down < 0 || down > long) return false;
  const at = Math.abs(x - down * lean - width / 2);
  return at > 7 && at < width * 0.36 && dithers(x, y, share * Math.min(1, 1.6 - (1.6 * down) / long));
}
/** Whether the sun falls on a pixel of the ground of a place. */
export function isSunny(scene, period, x, y, place = 'Desk') {
  const { width, wall } = scene;
  const sun = SUN[period];
  if (!sun || y < wall) return false;
  if (place === 'Window') return isOnSill(scene, SILL[period], x, y);
  const { isRight = false, panes = PANES, from: more = 0, lean = 0 } = FROM[place] ?? {};
  if (isRight) x = width - 1 - x;
  const [from, long] = [(sun.start + more) * width, sun.long * width];
  if (x < from || x >= from + long) return false;
  const v = y - wall - (x - from) * (sun.slope + lean);
  return panes.some((pane) => v >= pane && v < pane + PANE) && dithers(x, y, sun.share * Math.min(1, 0.1 + (4 * (x - from)) / long, 1.5 - (1.4 * (x - from)) / long));
}
const SUNLIT = { 0: 0, 1: 2, 2: 3, 3: 7, 4: 5, 5: 6, 6: 7, 12: 13, 13: 14, 14: 15 };
/** Lays the sun of the day on the ground, under all that lies there. */
export function sunOn(s, scene, period, place = 'Desk') {
  if (isDark(period) || !SUN[period]) return;
  for (let y = scene.wall; y < scene.height; y++) for (let x = 0; x < scene.width; x++) if (isSunny(scene, period, x, y, place)) s.remap(x, y, 1, 1, SUNLIT);
    // White paint is no lighter in the sun: it is the rest that is in the shade.
    else if (place === 'Window' && dithers(x, y, 0.4)) s.remap(x, y, 1, 1, { 7: 6 });
}

/** Where the flashlight shines: [x, y] of its glass, [x, y] the way it points → the round of light that it throws. */
export const roundOf = ([x, y], [dx, dy]) => [x + dx * 62, y + dy * 62, 46, 38];
/** The mask with that round in it, and a faint way to it from the glass. */
export function shineOn(mask, { width, height }, from, way) {
  const lit = Uint8Array.from(mask);
  const [cx, cy, rx, ry] = roundOf(from, way);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const far = Math.hypot((x - cx) / rx, (y - cy) / ry);
    const [along, aside] = [(x - from[0]) * way[0] + (y - from[1]) * way[1], Math.abs((x - from[0]) * way[1] - (y - from[1]) * way[0])];
    if (far < 0.9 || (far < 1 && dithers(x, y, (1 - far) * 10)) || (along > 0 && along < 40 && aside < 6 + along * 0.5 && dithers(x, y, 0.5))) lit[y * width + x] = 1;
  }
  return lit;
}
/** By itself it makes the ground a tone lighter where it falls, so that it is seen under a lamp as well. */
export function roundOn(s, { width, height }, from, way) {
  const [cx, cy, rx, ry] = roundOf(from, way);
  for (let y = Math.max(0, Math.floor(cy - ry)); y < Math.min(height, cy + ry); y++) for (let x = Math.max(0, Math.floor(cx - rx)); x < Math.min(width, cx + rx); x++) {
    const far = Math.hypot((x - cx) / rx, (y - cy) / ry);
    if (far < 1 && dithers(x, y, far > 0.86 ? 0.5 : far < 0.5 ? 0.8 : 0.6)) s.remap(x, y, 1, 1, SUNLIT);
  }
}

/** on: { period, lamp, bulb, night, telly }: which lamps are lit, and the small TV → the mask of a scene (grid.js). */
export function lightOf(scene, place, on) {
  const { width, height } = scene;
  const mask = new Uint8Array(width * height).fill(1);
  if (!isDark(on.period)) return mask;
  const pools = poolsOf(scene, place, on);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let light = 0;
      for (const [px, py, rx, ry, edge] of pools) light = Math.max(light, (1 - Math.hypot((x - px) / rx, (y - py) / ry)) / edge);
      mask[y * width + x] = light >= 1 || (light > 0 && dithers(x, y, light)) || (!on.weather && isSunny(scene, on.period, x, y, place)) ? 1 : 0;
    }
  }
  return mask;
}
