/** What a stage of the zoo stands on: the table of the museum (src/views/museum/stage.js) that does not move, as a scene for `game.stage` (ARCHITECTURE §10.8). It is asked anew for each stage. */
import { createTable } from '../museum/stage.js';

/** Where he sits, x, y, z. */
const HIM = [0, 0, -2];
/** In a window upright everything is drawn together by so much, across and to the front. */
const NARROW = { aspect: 0.9, across: 0.66, front: 1.15 };

export function createGround() {
  const table = createTable();
  let [wide, narrow] = [{}, {}];
  const def = {
    ...table.def,
    camera: { position: [0, 34, 47], target: [0, 1.5, 2], fov: 50, minHalfWidth: 0.4 },
    get spawns() {
      return wide;
    },
    rest: [21, 3, 17],
    narrow: {
      aspect: NARROW.aspect,
      get spawns() {
        return narrow;
      },
      rest: [10, 3, 22],
    },
  };
  return {
    def,
    /** The things of a row of stages.js, at home here from now on. */
    set({ things }) {
      const lay = (across, front) => ({ gotchii: HIM, ...Object.fromEntries(Object.entries(things).map(([id, [x, z]]) => [id, [x * across, 0, z * front]])) });
      wide = lay(1, 1);
      narrow = lay(NARROW.across, NARROW.front);
    },
    set light(to) {
      table.light = to;
    },
  };
}
