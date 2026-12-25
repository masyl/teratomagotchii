import { KINDS } from '../../body/parts.js';

/** What of a recipe his skin, his hair and the maps of his skin are made of, as words: the same words, the same skin (docs/VIEWS.md, editor). Pure. */

/** Only how a part looks: neither the skin nor the hair round it knows of it. */
const LOOKS = new Set(['iris', 'wide', 'pupil', 'cloud', 'aimX', 'aimY', 'shape', 'tooth', 'what', 'how', 'stitches', 'age', 'grown']);
const without = (part) => Object.fromEntries(Object.entries(part).filter(([key]) => !LOOKS.has(key)));
/** These open the skin, close it over themselves, or have it stand up round them. */
const shapes = ({ kind }) => KINDS[kind].hole || KINDS[kind].lids || KINDS[kind].collar;
const isInked = ({ surface }) => (surface?.marks ?? []).some(({ line, left = 1 }) => line && left > 0);

/**
 * web: what he has, wherever it is: while that stays he follows a change in the next picture. skin: where every spot of it is. tufts: his hair by itself; hair: with all that it goes round.
 * maps: what is on his skin.
 */
export function keysOf(recipe, inside) {
  const { flesh, parts, surface, seed, bald } = recipe;
  const isCalm = (surface?.calm ?? 0) > 0.5;
  const cut = JSON.stringify(parts.filter(shapes).map(without));
  const tufts = JSON.stringify([seed, bald ?? [], isCalm, inside, parts.filter(({ kind }) => kind === 'hair')]);
  return {
    web: JSON.stringify([parts.filter(({ kind }) => kind !== 'hair').map(({ id, kind }) => [id, kind]), isCalm, inside, isInked(recipe)]),
    skin: JSON.stringify([flesh, surface?.calm ?? 0, cut, inside]),
    tufts,
    hair: JSON.stringify([tufts, parts.map((part) => ({ ...without(part), grown: part.kind === 'eye' ? part.grown : 1 }))]),
    maps: JSON.stringify([surface, cut, parts.filter(({ kind }) => kind === 'scar')]),
  };
}
