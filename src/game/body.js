/**
 * Gotchii's body (docs/BODY.md part 6), a part of the game that every view shares: the recipe he is made by, once somebody gave him one; until then null, and every view has
 * the shape of its own. Whoever gives one has proved it (`prove`, which takes seconds); here it is only looked at. Pure: no DOM, no three.js.
 */
import { tidy, validate } from '../body/index.js';

/** Letters of a name; and how many of those he was are kept, to go back to. */
const LONGEST = 40;
const KEPT = 3;

/** → { recipe, name } as they are kept, or { why } not. */
function bodyFrom(given) {
  try {
    const { recipe: its, name } = given;
    const recipe = tidy({ ...its, parts: its.parts ?? [], flesh: { ...its.flesh, strokes: its.flesh?.strokes ?? [] } });
    const [why] = validate(recipe);
    return why ? { why } : { recipe, name: typeof name === 'string' && name.trim() ? name.trim().slice(0, LONGEST) : null };
  } catch {
    return { why: 'that is no recipe of a body' };
  }
}

/** saved: what save() gave. */
export function createOwnBody({ saved = null } = {}) {
  const good = (one) => one !== null && one !== undefined && !bodyFrom(one).why;
  let now = good(saved?.now) ? bodyFrom(saved.now) : null;
  /** Those that he was before, the newest last. Before the first of them each view had its own. */
  let former = (Array.isArray(saved?.former) ? saved.former : []).filter(good).map(bodyFrom).slice(-KEPT);
  let version = Number.isInteger(saved?.version) ? saved.version : 0;
  let shown = null;
  const change = (next) => {
    now = next;
    version += 1;
    shown = now && { ...now, version };
  };
  shown = now && { ...now, version };

  return {
    /** given: { recipe, name: or null }, or 'back': the one before → null, or why not */
    set(given) {
      if (given === 'back') {
        if (!now) return 'there is none before him';
        change(former.at(-1) ?? null);
        former = former.slice(0, -1);
        return null;
      }
      const next = bodyFrom(given);
      if (next.why) return next.why;
      if (now) former = [...former, now].slice(-KEPT);
      change(next);
      return null;
    },
    /** As `state.body` has it: { recipe, name, version }, or null. The same object until it is another. */
    look: () => shown,
    save: () => (version ? { now, former, version } : null),
  };
}
