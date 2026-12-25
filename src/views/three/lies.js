/**
 * Where the things of the game lie on their place, in the 3D (docs/VIEWS.md part 6.5): as the list of the game has it (`state.lies`, src/game/lies.js). What a hand puts down is told with the deed (props.js), and what
 * goes elsewhere by itself afterwards (the ball rolls on, he sits down where something lay, it slips out of the water) as soon as it lies still. That this screen could not show a thing where the
 * list has it, and has it on the nearest free squares, is told to nobody: on a larger screen it is still where it was put.
 */
import { nameOf } from './names.js';
import { PROPS } from './props.js';

const DEGREES = 180 / Math.PI;

export function createLies(game) {
  const { link, objects, scenes, slots, placement, say, props, bed, events } = game;
  /** A stage of a view's own (the zoo, the museum) has its things where it wants them. */
  const isOff = Boolean(game.stage) || !objects.lieAt;
  let isReady = false;
  /** Of each: the entry of the list that was shown last, as text, and how it lay when the picture and the list last agreed. */
  const known = new Map();
  const seen = new Map();
  /** Those that a hand let go here: the entry that comes of it is right already. */
  const mine = new Set();

  /** Its entry in the list, when that is at this place. */
  function entryOf(id) {
    const entry = link.state.lies?.[nameOf(id)];
    return entry && entry.on === nameOf(scenes.current.id) ? entry : null;
  }
  const textOf = (id) => ((entry) => entry && JSON.stringify(entry))(entryOf(id));
  /** Where it is in the picture, or on its way to, as an entry; null: nowhere yet. */
  function lying(it) {
    const host = it.slot && slots.hostOf(it);
    const { x, z, yaw } = it.spot ?? {};
    // (A thing may be made in a slot that there is not: then it is nowhere.)
    if (!it.slot && ![x, z].every(Number.isFinite)) return null;
    return it.slot ? { at: [host?.object3D.position.x ?? it.object3D.position.x, host?.object3D.position.z ?? it.object3D.position.z, 0], slot: it.slot } : { at: [x, z, (yaw ?? 0) * DEGREES] };
  }
  const keyOf = (it) => ((lies) => lies && (lies.slot ?? lies.at.map((n) => n.toFixed(1)).join()))(lying(it));
  const spotOf = ({ at: [x, z, turn] }) => ({ x, z, yaw: turn / DEGREES });
  const isAsShown = (it, { at: [x, z], slot }) => (slot || it.slot ? it.slot === slot : Boolean(it.spot) && Math.hypot(it.spot.x - x, it.spot.z - z) < 0.1);
  /** What is on him, or round him, the game says another way (bed.js). */
  const isWorn = (it) => bed.isWorn(it.id) || (it.id === 'blanket' && it.slot?.startsWith('gotchii.'));

  events.on('release', ({ id }) => {
    if (isOff || !isReady || say.isQuiet || !PROPS.includes(id)) return;
    mine.add(id);
    seen.set(id, keyOf(objects.get(id)) ?? 'on its way');
  });

  function show(it, entry) {
    if (isAsShown(it, entry) || isWorn(it)) return;
    const { slot } = entry;
    if (slot && slots.open(it, slot)) return void say.quietly(() => objects.lieAt(it.id, scenes.current.id, { slot }));
    const near = spotOf(entry);
    // Where a thing belongs is not the same in every view: a small one that nobody has moved goes out of its way.
    const inTheWay = objects.list.filter((other) => other !== it && other.spot && !other.heldBy.length && !objects.isLarge(other) && PROPS.includes(other.id) && !entryOf(other.id) && placement.clash(it, { ...near, quarter: Math.round(entry.at[2] / 90) }, other)).map((other) => [other, other.spot]);
    for (const [other] of inTheWay) other.spot = null;
    say.quietly(() => {
      objects.lieAt(it.id, scenes.current.id, { near });
      for (const [other, spot] of inTheWay) {
        objects.lieAt(other.id, scenes.current.id, { near: placement.find(other, spot) ?? spot });
        seen.set(other.id, keyOf(other));
      }
    });
  }

  /** The picture has just been laid out by the list: what is so in it now is agreed. */
  function agree() {
    mine.clear();
    for (const id of PROPS) {
      const it = objects.get(id);
      known.set(id, textOf(id));
      if (it) seen.set(id, keyOf(it));
    }
  }

  return {
    /** For src/objects/: where a thing of the game lies here at the start, → { x, z, yaw, slot } or null. */
    of(id) {
      if (isOff || !PROPS.includes(id)) return null;
      const entry = entryOf(id);
      return entry && { ...spotOf(entry), slot: entry.slot ?? null };
    },
    /** Whether the game says of it that nobody has moved it. */
    isHome: (id) => !isOff && PROPS.includes(id) && !entryOf(id),
    /** What goes with the sentence that lays it down. */
    at: (id) => (isOff ? undefined : (lying(objects.get(id)) ?? undefined)),
    begin() {
      isReady = true;
      agree();
      events.on('scene', agree);
    },
    /** The game has begun anew, or went back. */
    anew: () => mine.clear(),
    /** Once a frame, after what is done and what the game has said of it. */
    update() {
      if (isOff || !isReady || game.closeups?.current || nameOf(scenes.current.id) !== link.state.here) return;
      const news = {};
      for (const id of PROPS) {
        const it = objects.get(id);
        if (!it) continue;
        if (it.heldBy.length) {
          seen.delete(id);
          mine.delete(id);
          continue;
        }
        if (props.isAsked(id)) continue;
        const text = textOf(id);
        const isMine = mine.delete(id);
        if (text !== known.get(id)) {
          known.set(id, text);
          if (isMine) continue;
          if (text) show(it, entryOf(id));
          seen.set(id, keyOf(it));
        } else if (it.lying || it.slot) {
          const now = keyOf(it);
          if (now && seen.has(id) && seen.get(id) !== now) news[nameOf(id)] = lying(it);
          seen.set(id, now);
        }
      }
      if (Object.keys(news).length) link.control('lies', news).then(({ ok, why }) => ok || console.warn(`[ttg] the game did not take where things lie: ${why}`));
    },
  };
}
