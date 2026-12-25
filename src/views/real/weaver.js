/**
 * Makes what takes long beside the page, so that nothing on it stands still: his skin as triangles and where his hairs grow (docs/BODY.md 7.5).
 * Asked { id, recipe, inside, edge, nodes, hairs } → { id, mesh, hair } or { id, error }; the arrays are handed over, not copied.
 */
import { createBody } from '../../body/index.js';
import { growHair } from './hair/grow.js';
import { mostOf } from './hair/most.js';

onmessage = ({ data: { id, recipe, inside, edge, nodes, hairs } }) => {
  try {
    const body = createBody(recipe, { inside });
    const mesh = body.mesh({ edge });
    const hair = growHair({ body, nodes, most: mostOf(hairs) });
    const handed = new Set([...Object.values(mesh), ...Object.values(hair)].filter(ArrayBuffer.isView).map(({ buffer }) => buffer));
    postMessage({ id, mesh, hair }, [...handed]);
  } catch (error) {
    postMessage({ id, error: String(error?.stack ?? error) });
  }
};
