/**
 * The folder of water tattoos (docs/TATTOOS.md part 4), a part of the game that every view shares: which designs one has, and how many of each. Six different
 * ones in a new game, and a pack of three different ones for each day of the game that had none yet. Pure: no DOM.
 */

/** The 24 designs, page by page, in the order of the pockets. Their drawings: src/tattoos/. */
export const PAGES = {
  beasts: ['snail', 'bat', 'goldfish', 'trex', 'cat', 'beetle'],
  space: ['planet', 'rocket', 'moon', 'comet', 'saucer', 'robot'],
  tough: ['anchor', 'heart', 'skull', 'die', 'lightning', 'dagger'],
  sweet: ['tooth', 'eyeball', 'strawberry', 'mushroom', 'rainbow', 'ghost'],
};
export const DESIGNS = Object.values(PAGES).flat();
export const FIRST = 6;
export const PACK = 3;

/** saved: what save() gave, or null for a new folder; date: the game's day ("2026-12-24"); random() → 0..1 */
export function createTattoos({ saved = null, date, random = Math.random }) {
  const have = {};
  /** The days that had their pack. */
  let days = [];
  /** What came since the folder was last looked at, with doubles. */
  let fresh = [];

  function draw(count) {
    const left = [...DESIGNS];
    const drawn = Array.from({ length: count }, () => left.splice(Math.min(left.length - 1, Math.floor(random() * left.length)), 1)[0]);
    for (const id of drawn) have[id] = (have[id] ?? 0) + 1;
    fresh.push(...drawn);
  }

  if (saved) {
    for (const id of DESIGNS) if (Number.isInteger(saved.have?.[id]) && saved.have[id] > 0) have[id] = saved.have[id];
    days = (saved.days ?? []).filter((day) => typeof day === 'string');
    fresh = (saved.fresh ?? []).filter((id) => have[id]);
  } else {
    draw(FIRST);
    fresh = [];
    days = [date];
  }

  return {
    /** A pack, when this day had none: once for each day, also when the calendar is turned back and forth. → whether one came */
    day(now) {
      if (days.includes(now)) return false;
      days.push(now);
      draw(PACK);
      return true;
    },
    /** The folder was looked at: nothing in it is new any more. */
    seen() {
      fresh = [];
    },
    /** As `state.tattoos` has it. */
    look: () => ({ have: { ...have }, fresh: [...fresh] }),
    save: () => ({ have: { ...have }, fresh: [...fresh], days: [...days] }),
  };
}
