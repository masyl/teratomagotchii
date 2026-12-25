import { KINDS } from '../../body/parts.js';

/** What of a recipe his skin, his hair and the maps of his skin are made of, as words: the same words, the same skin (docs/VIEWS.md, editor). Pure. */

/** Only how a part looks: neither the skin nor the hair round it knows of it. */
const LOOKS = new Set(['iris', 'wide', 'pupil', 'cloud', 'aimX', 'aimY', 'shape', 'tooth', 'what', 'how', 'stitches', 'age', 'grown']);
const without = (part) => Object.fromEntries(Object.entries(part).filter(([key]) => !LOOKS.has(key)));
/** These open the skin, close it over themselves, or have it stand up round them. */
const shapes = ({ kind }) => KINDS[kind].hole || KINDS[kind].lids || KINDS[kind].collar;
const isInked = ({ surface }) => (surface?.marks ?? []).some(({ line, left = 1 }) => line && left > 0);

/**
 * skin: where every spot of it is. web: which triangles it has: while they stay he follows a change in the next picture. hair: which hairs grow on him, whatever shape he has under them.
 * maps: what is on his skin.
 */
export function keysOf(recipe, inside) {
  const { flesh, parts, surface, seed, bald } = recipe;
  const web = JSON.stringify([parts.filter(shapes).map(without), (surface?.calm ?? 0) > 0.5, inside, isInked(recipe)]);
  return {
    web,
    skin: JSON.stringify([flesh, surface?.calm ?? 0, web]),
    hair: JSON.stringify([web, seed, bald ?? [], parts.map((part) => (part.kind === 'hair' ? part : { ...without(part), grown: part.kind === 'eye' ? part.grown : 1 }))]),
    maps: JSON.stringify([seed, surface, web, parts.filter(({ kind }) => kind === 'scar')]),
  };
}
