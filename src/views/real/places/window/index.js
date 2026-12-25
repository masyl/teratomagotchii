import { BARE } from '../../world/bare.js';
import { birds } from './birds.js';
import { frame } from './frame.js';
import { panes } from './pane.js';
import { plants } from './plants.js';
import { things } from './things.js';
import { createTown } from './town.js';

/** What the eye takes at most in the dark; how bright the sky may get in it at most, times what is white. */
const [DARK, SKY] = [38, { fair: 3.4, rain: 2.2, storm: 1.7 }];
let now = null; // the world this place stands in: one at a time

export const place = {
  ...BARE.window,
  without: ['window'],
  tiles: ['soil', 'plastic', 'steel', 'wood', 'paper'],
  /** A little lower than the 3D's: there the sky begins under the horizon, here it does not. */
  camera: { position: [0, 29, 47], target: [0, 11.5, -5], fov: 52, minHalfWidth: 0.42 },
  sunny: 0.12,
  /**
   * The eye looks out of the window, and what is before it lies in its own shade: so it takes the sky into account too. The stage asks for this each time it has
   * measured the light at his spot; what it makes of that alone is worked out here once more.
   */
  get exposure() {
    if (!now?.eye.from) return 1;
    const [up, on, side] = now.eye.from;
    const own = Math.min(40, (1.2 / Math.max(1e-4, 0.35 * up + 0.55 * on + 0.1 * side + this.sunny * now.light.uKeyColour.value[0].y)) ** 0.84);
    const [r, g, b] = now.sources.sky.bands[2];
    const most = Math.min(DARK, SKY[now.kit.state.weather] / (0.25 * r + 0.6 * g + 0.15 * b));
    return (own ** -3 + most ** -3) ** (-1 / 3) / own;
  },
  * build(kit, world) {
    now = world;
    const town = createTown(kit, world);
    const { dispose } = town.sheet;
    town.sheet.dispose = () => {
      dispose();
      if (now === world) now = null;
    };
    yield;
    yield* frame(kit);
    yield* panes(kit, town);
    birds(kit, world, town);
    yield;
    (yield* plants(kit)).grows(world);
    yield* things(kit, town);
  },
};
