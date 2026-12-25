/** One of the hands of scene.js beside the page: { id, what: a name of WORK, … } → { id, made } or { id, error }; new arrays are handed over, not copied. */
import { WORK } from './weave.js';

const buffersOf = (made) => (made && typeof made === 'object' ? Object.values(made).flatMap((one) => (ArrayBuffer.isView(one) ? [one.buffer] : one && !Array.isArray(one) && typeof one === 'object' ? buffersOf(one) : [])) : []);

onmessage = ({ data: { id, what, ...given } }) => {
  try {
    const made = WORK[what](given);
    postMessage({ id, made }, [...new Set(buffersOf(made))]);
  } catch (error) {
    postMessage({ id, error: String(error?.stack ?? error) });
  }
};
