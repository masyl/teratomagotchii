/**
 * Makes what takes long beside the page, so that nothing on it stands still: his skin as triangles and where his hairs grow (docs/BODY.md 7.5). There are two of these, one
 * for each, at work beside each other.
 * Asked { id, what: 'mesh' | 'hair' | 'rest', recipe, inside, web, nodes, hairs } → { id, made } or { id, error }; the arrays are handed over, not copied.
 */
import { weave } from './weave.js';

onmessage = ({ data: { id, ...message } }) => {
  try {
    const made = weave(message);
    postMessage({ id, made }, [...new Set(Object.values(made).filter(ArrayBuffer.isView).map(({ buffer }) => buffer))]);
  } catch (error) {
    postMessage({ id, error: String(error?.stack ?? error) });
  }
};
