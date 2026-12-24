import { bed } from '../../../scene/defs/bed.js';
import { desk } from '../../../scene/defs/desk.js';
import { floor } from '../../../scene/defs/floor.js';
import { mirror } from '../../../scene/defs/mirror.js';
import { windowsill } from '../../../scene/defs/window.js';

/**
 * The five places with nothing on them yet: what the light needs to know of each, in the place's own frame, cm (docs/REALROOM.md part 3). A place's module takes its own
 * from here and adds what stands there. def: the 3D's definition: the camera, the bounds, the grid and where each thing lies.
 *
 *   third   the lamp that casts shadows here besides the sun and the bulb: 'lamp' or 'nightstand'
 *   near    the box in which light is worked out finely: what the front view shows of the place, and a hand over it
 *   sunny   how much the eye minds the sun where he does not lie in it: little where no sun ever gets into the picture
 *   probe   from where shining things see the room: a hand over his head
 */
export const BARE = {
  desk: { id: 'desk', def: desk, third: 'lamp', near: { from: [-63, -5, -45], to: [63, 47, 27] }, probe: [2, 15, 4] },
  bed: { id: 'bed', def: bed, third: 'nightstand', near: { from: [-48, -6, -36], to: [48, 40, 36] }, probe: [0, 18, 6], sunny: 0.004 },
  window: { id: 'window', def: windowsill, third: 'lamp', near: { from: [-48, -5, -20], to: [40, 45, 24] }, probe: [0, 16, 6] },
  floor: { id: 'floor', def: floor, third: 'lamp', near: { from: [-48, -2, -50], to: [48, 42, 36] }, probe: [0, 16, 4] },
  mirror: { id: 'mirror', def: mirror, third: 'nightstand', near: { from: [-50, -5, -34], to: [40, 45, 28] }, probe: [0, 16, 4], sunny: 0.004 },
};
