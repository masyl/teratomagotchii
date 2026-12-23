/**
 * What goes along in the hands when the player goes to another place, and where a thing is then (ARCHITECTURE §9.4). A thing is in
 * one place only: here, or among what is kept of another. One that lies where it does not belong says so in its saved entry
 * (`carried`), so that it is not at home too, and a reset of either place sends it back.
 */
export function createTravel({ scenes, slots, list, kept, isHome, triedAt }) {
  /** Belongs to no place: made by another thing (`def.made`: a photo), or a piece of one (`def.of`). */
  const roams = ({ def }) => !!(def.made || def.of);
  /** The place it goes back to; while its own is not built, the one where it is tried. */
  const placeOf = ({ def }) => (scenes.list().includes(def.home) ? def.home : triedAt);

  const travel = {
    placeOf,

    /** It lies, or is held, at a place that is not its own. */
    isCarried: (it) => !roams(it) && !isHome(it) && placeOf(it) !== scenes.current.id,

    /** It was put down at another place than its own, and that is not here. */
    elsewhere: (it) => Object.values(kept()).some((things) => things[it.id]?.carried),

    /** Those that lie at a place that is not their own, here or elsewhere; not what is in the hands, or sits in what is. */
    away(catalog) {
      const inHand = (it) => [it, ...slots.hosts(it)].some(({ heldBy }) => heldBy?.length);
      return catalog.flatMap((it) => {
        const here = list.includes(it) && travel.isCarried(it) && !inHand(it);
        const at = here ? scenes.current.id : Object.keys(kept()).find((place) => kept()[place][it.id]?.carried);
        return at ? [{ id: it.id, nameKey: it.nameKey, at }] : [];
      });
    },

    /** What the hands hold, with what sits in it, and in that; not Gotchii on the pillow, nor what lies on him. `worn`: what he wears too (`def.worn`, §9.11). */
    along({ worn = true } = {}) {
      const all = list.filter((it) => (it.heldBy.length && it.travels) || (worn && it.def.worn && it.slot?.startsWith('gotchii.')));
      for (const it of all) all.push(...slots.guests(it).filter((guest) => guest.kind === 'object'));
      return new Set(all);
    },

    /** Those that belong here are no longer where they were put down → the ids of them. */
    recall(catalog) {
      const ids = [];
      for (const things of Object.values(kept())) {
        for (const it of catalog) {
          if (!things[it.id]?.carried || placeOf(it) !== scenes.current.id) continue;
          delete things[it.id];
          ids.push(it.id);
        }
      }
      return ids;
    },
  };
  return travel;
}
