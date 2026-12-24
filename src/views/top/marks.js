/** What of a state is to be seen in the room, and where: from a thing to its mark (docs/VIEWS.md part 5.4), its picture's foot and the tile that he faces. */
import { actionsOn, markOf } from '../../game/read.js';
import { groundOf, MARKS, sameTile, STANDS } from './plan.js';

/** What lies at a place: { thing, place, fact, at: [x, y], tiles }, the farther ones first. fact: the state's own sentence. */
export function lying(state) {
  const spare = {};
  return state.facts
    .flatMap((fact) => {
      const [, thing, place] = /^(.+) is (?:on|in|at) (.+)\.$/.exec(fact) ?? [];
      if (!thing || thing === 'Toma' || !STANDS[place]) return [];
      let mark = MARKS[markOf(state, thing)];
      if (!mark) {
        // It has none, or they are all taken: beside the last spare one, a little farther each.
        const { at: [x, y], tile } = MARKS[`${place} Spare Three`];
        spare[place] = (spare[place] ?? 0) + 1;
        mark = { at: [x + spare[place] * 5, y + spare[place] * 2], tile };
      }
      return [{ thing, place, fact, at: mark.at, tiles: [mark.tile, ...(mark.also ?? [])] }];
    })
    .sort((a, b) => a.at[1] - b.at[1]);
}

/** The tiles of the floor that something lies on: nobody walks there. */
export const takenBy = (things) => new Set(things.filter(({ place }) => place === 'Floor').flatMap(({ tiles }) => tiles.map(([x, y]) => `${x},${y}`)));

const isLook = ({ sentence }) => /^Toma looks\b/.test(sentence);
/**
 * What can be done at a tile, as entries of state.actions: to what lies there, else to the place itself. What uses a thing in his hands comes first, what
 * only looks comes last.
 */
export function actionsAt(state, things, tile) {
  const here = things.filter(({ tiles }) => tiles.some((one) => sameTile(one, tile))).reverse();
  const names = here.length ? here.map(({ thing }) => thing) : [groundOf(tile)].filter(Boolean);
  const all = [...new Set(names.flatMap((name) => actionsOn(state, name)))];
  const held = Object.values(state.hands);
  const rank = (action) => (isLook(action) ? 2 : action.with && held.includes(action.with) ? 0 : 1);
  return { names, actions: all.sort((a, b) => rank(a) - rank(b)) };
}
