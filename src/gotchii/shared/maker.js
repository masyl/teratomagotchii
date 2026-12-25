/** Makes his skin beside the page, so that the picture does not wait for it (make.js). Asked { recipe, triangles, inside } → { made } or { error }. */
import { buffersOf, makeSkin } from './make.js';

onmessage = ({ data }) => {
  try {
    const made = makeSkin(data);
    postMessage({ made }, buffersOf(made));
  } catch (error) {
    postMessage({ error: String(error?.stack ?? error) });
  }
};
