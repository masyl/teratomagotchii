import { KINDS } from '../../body/parts.js';

/** What of a recipe his skin, his hair and the maps of his skin are made of, as words: the same words, the same skin (docs/VIEWS.md, editor). Pure. */

/** Only how a part looks: neither the skin nor the hair round it knows of it. */
const LOOKS = new Set(['iris', 'wide', 'pupil', 'cloud', 'aimX', 'aimY', 'shape', 'tooth', 'what', 'how', 'stitches', 'age', 'grown']);
const without = (part) => Object.fromEntries(Object.entries(part).filter(([key]) => !LOOKS.has(key)));
/** These open the skin, close it over themselves, or have it stand up round them. */
const shapes = ({ kind }) => KINDS[kind].hole || KINDS[kind].lids || KINDS[kind].collar;

export const skinOf = ({ flesh, parts, surface }, inside) => JSON.stringify([flesh, parts.filter(shapes).map(without), surface?.calm ?? 0, inside]);
export const hairOf = (recipe, inside) => JSON.stringify([skinOf(recipe, inside), recipe.seed, recipe.bald ?? [], recipe.parts.map((part) => (part.kind === 'hair' ? part : { ...without(part), grown: part.kind === 'eye' ? part.grown : 1 }))]);
export const mapsOf = ({ parts, surface, seed }, inside) => JSON.stringify([seed, surface, inside, parts.filter((part) => shapes(part) || part.kind === 'scar').map((part) => (part.kind === 'scar' ? part : without(part)))]);
