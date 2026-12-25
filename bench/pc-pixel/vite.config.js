import { resolve } from 'node:path';
import { mergeConfig } from 'vite';
import own from '../../vite.config.js';

const root = resolve(import.meta.dirname, '../..');
const gl = resolve(root, 'node_modules/three/build/three.module.js');
/** The files that need the drawing half of three.js: its own renderer, and the view `real`. */
const needsAll = (from) => from.endsWith('/render/threeRenderer.js') || from.includes('/src/views/real/') || from.includes('/three/examples/');

/** The game as it is, with three.js in two halves (three.js beside this), for the trial of PlayCanvas in the pixel view. */
export default (env) => mergeConfig(own(env), {
  root,
  plugins: [{ name: 'three-in-two', enforce: 'pre', resolveId: (id, from = '') => (id === 'three' ? (needsAll(from) ? gl : resolve(import.meta.dirname, 'three.js')) : null) }],
});
