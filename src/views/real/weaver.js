/**
 * Makes what takes long beside the page, so that nothing on it stands still: his skin as triangles and where his hairs grow (docs/BODY.md 7.5). There are two of these, one
 * for each, at work beside each other.
 * Asked { id, what: 'mesh' | 'hair', recipe, inside, edge, nodes, hairs } → { id, made } or { id, error }; the arrays are handed over, not copied.
 */
import { createBody } from '../../body/index.js';
import { growHair } from './hair/grow.js';
import { mostOf } from './hair/most.js';

onmessage = ({ data: { id, what, recipe, inside, edge, nodes, hairs } }) => {
  try {
    const body = createBody(recipe, { inside });
    const made = what === 'mesh' ? body.mesh({ edge }) : growHair({ body, nodes, most: mostOf(hairs) });
    postMessage({ id, made }, [...new Set(Object.values(made).filter(ArrayBuffer.isView).map(({ buffer }) => buffer))]);
  } catch (error) {
    postMessage({ id, error: String(error?.stack ?? error) });
  }
};
