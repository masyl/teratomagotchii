import { recipeFrom } from './edit.js';

/** What the editor keeps in the browser: the one that is being edited, what he began as, those that were saved under a name, and how he is looked at (stage.js). */

const KEPT = 'ttg:editor';
/** So many letters has a name at the most. */
export const LONGEST = 40;

export function createStore() {
  let kept = {};
  try {
    kept = JSON.parse(localStorage.getItem(KEPT)) ?? {};
  } catch {
    // Not readable: as if there were nothing.
  }
  const saved = (Array.isArray(kept.saved) ? kept.saved : []).map(({ name, recipe }) => ({ name: String(name ?? '').slice(0, LONGEST), recipe: recipeFrom(recipe) })).filter(({ name, recipe }) => name && recipe);
  const all = { now: recipeFrom(kept.now), base: recipeFrom(kept.base), from: typeof kept.from === 'string' ? kept.from : null, open: Array.isArray(kept.open) ? kept.open : null, stage: kept.stage ?? null, saved };
  return {
    all,
    /** → whether it could be kept */
    keep(change) {
      Object.assign(all, change);
      try {
        localStorage.setItem(KEPT, JSON.stringify(all));
        return true;
      } catch {
        return false;
      }
    },
  };
}
