/**
 * What he has, wherever and however large it is, as a word: one of the same word is drawn with the same triangles and the same lists, so he can become it while one looks (follow.js).
 * Pure: no three.js.
 */
export const partsWord = ({ parts, surface = {} }, inside) => JSON.stringify([
  parts.filter(({ kind }) => kind !== 'hair').map(({ id, kind }) => [id, kind]), (surface.calm ?? 0) > 0.5, Boolean(inside), (surface.marks ?? []).some(({ line, left = 1 }) => line && left > 0),
]);
