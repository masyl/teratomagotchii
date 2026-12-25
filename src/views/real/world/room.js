import { BULB, LAMP, NIGHT_LAMP } from '../../../room/plan.js';
import { ceilingBulb, deskLamp, nightLamp } from './lamps.js';
import { createOutside } from './outside.js';
import { createShell } from './shell.js';
import { createStands } from './stand.js';

/** The whole bedroom round a place (docs/REALROOM.md part 4). `without`: what the place brings itself: names of stand.js, 'window', 'door', 'radiator', 'lamp', 'bulb', 'nightlamp'. */
export function* createRoom(kit, { sources, gpu, without = [] }) {
  createOutside(kit, sources, gpu);
  yield;
  yield* createShell(kit, without);
  yield* createStands(kit, without);
  for (const [name, build, at] of [['lamp', deskLamp, LAMP.position], ['bulb', ceilingBulb, BULB], ['nightlamp', nightLamp, NIGHT_LAMP.position]]) {
    if (without.includes(name)) continue;
    kit.off(at);
    build(kit, sources);
    yield;
  }
}
/** The tiles that every place needs. */
createRoom.tiles = ['planks', 'wood', 'boards', 'paint', 'wallpaper', 'plaster', 'enamel', 'glaze', 'steel', 'plastic', 'rubber', 'cotton', 'wool', 'leather', 'cardboard', 'paper'];
