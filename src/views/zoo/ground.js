/**
 * What a stage of the zoo stands on, as a scene for `game.stage` (ARCHITECTURE §10.8): the table of the museum (src/views/museum/stage.js), which does not move here, or, for what cannot
 * be tried without it, a place of the room (`place` in stages.js) with nothing of the room but that: the window with its sill, the mirror over the trunk, the door and the small TV on the rug.
 */
import { DEFS } from '../../scene/defs/index.js';
import { createTable } from '../museum/stage.js';

/** Where he sits on the table, x, y, z. */
const HIM = [0, 0, -2];
/** On the table, in a window upright, everything is drawn together by so much, across and to the front. */
const NARROW = { aspect: 0.9, across: 0.66, front: 1.15 };
/** What of the room there is at each place, by the names in its model. */
const PARTS = { window: ['wall-window', 'sill-wall'], mirror: ['trunk', 'mirror'], floor: ['floor', 'rug', 'small-tv', 'wall-door'] };

/** Only these of the room are to be seen; its lights stay. */
function bare(root, names) {
  (function look(node, isIn) {
    const isHere = isIn || names.includes(node.name);
    if (node.isMesh && !isHere) {
      // (A thing that shows itself or not by its own rules is never outside of its place.)
      node.userData.wasSeen ??= node.visible;
      node.visible = false;
    } else if (node.isMesh && 'wasSeen' in node.userData) {
      node.visible = node.userData.wasSeen;
      delete node.userData.wasSeen;
    }
    for (const child of node.children) look(child, isHere);
  })(root, false);
}

export function createGround() {
  const table = createTable();
  let [wide, narrow] = [{}, {}];
  let place = null;
  const live = {
    get spawns() {
      return wide;
    },
  };
  const upright = (rest) => ({
    aspect: NARROW.aspect,
    get spawns() {
      return narrow;
    },
    rest,
  });
  const tableDef = { ...table.def, camera: { position: [0, 34, 47], target: [0, 1.5, 2], fov: 50, minHalfWidth: 0.4 }, rest: [21, 3, 17], narrow: upright([10, 3, 22]) };
  /** The game in memory calls all of them the desk. */
  const placeDef = (id) => {
    const its = DEFS.find((def) => def.id === id);
    return {
      ...its,
      id: 'desk',
      looks: { front: { yaw: 0, pitch: 0 } },
      narrow: upright(its.narrow.rest),
      fixtures(all) {
        table.root.visible = false;
        all.room.group.visible = true;
        all.room.shade.on = true;
        bare(all.room.part().group, PARTS[id]);
        return its.fixtures?.(all) ?? [];
      },
    };
  };
  const onTable = {
    ...tableDef,
    fixtures(all) {
      table.root.visible = true;
      return tableDef.fixtures(all);
    },
  };
  const def = {};
  function be(id) {
    place = id;
    for (const key of Object.keys(def)) delete def[key];
    Object.assign(def, id ? placeDef(id) : onTable);
    Object.defineProperties(def, Object.getOwnPropertyDescriptors(live));
  }
  be(null);
  return {
    def,
    /** The things of a row of stages.js, at home here from now on → whether it is another place than before, which is then to be entered. */
    set({ things, upright: its, place: to = null }) {
      const isOther = to !== place;
      if (isOther) be(to);
      const own = to && DEFS.find(({ id }) => id === to);
      const lay = (all, him, across = 1, front = 1) => ({ gotchii: him, ...Object.fromEntries(Object.entries(all).map(([id, [x, z]]) => [id, [x * across, 0, z * front]])) });
      wide = lay(things, own?.spawns.gotchii ?? HIM);
      narrow = its ? lay({ ...things, ...its }, own?.narrow.spawns.gotchii ?? HIM) : lay(things, own?.narrow.spawns.gotchii ?? HIM, NARROW.across, NARROW.front);
      return isOther;
    },
    set light(to) {
      table.light = to;
    },
  };
}
