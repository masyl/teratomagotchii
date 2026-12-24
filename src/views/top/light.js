/** Where it is light after dusk: the desk lamp's pool, the bulb's wider one, the nightstand's. By day it is light everywhere. */
import { dithers } from './screen.js';
import { HEIGHT, WIDTH } from './room.js';

/** The pools: a middle, how far they reach, and how wide the edge is in which they give out, 0..1 of that. */
const POOLS = {
  lamp: { x: 118, y: 74, rx: 84, ry: 50, edge: 0.2 },
  bulb: { x: 200, y: 108, rx: 156, ry: 118, edge: 0.16 },
  night: { x: 111, y: 194, rx: 58, ry: 40, edge: 0.25 },
};
/** The line under the door, and the screen of the small TV, light the floor before them. */
const DOOR = { x: 304, y: 141, rx: 20, ry: 26, edge: 0.6 };

/** on: { dark, lamp, bulb, night } → one number for each pixel: 1 where the day's colours hold, 0 where the dusk's do. */
export function lightOf(on, mask = new Uint8Array(WIDTH * HEIGHT)) {
  mask.fill(1);
  if (!on.dark) return mask;
  const pools = [...Object.keys(POOLS).filter((id) => on[id]).map((id) => POOLS[id]), DOOR];
  // What is around the room stays as the page is.
  for (let y = 6; y < HEIGHT - 6; y++) {
    for (let x = 5; x < WIDTH - 5; x++) {
      let light = 0;
      for (const pool of pools) light = Math.max(light, (1 - Math.hypot((x - pool.x) / pool.rx, (y - pool.y) / pool.ry)) / pool.edge);
      mask[y * WIDTH + x] = light >= 1 || (light > 0 && dithers(x, y, light)) ? 1 : 0;
    }
  }
  return mask;
}
