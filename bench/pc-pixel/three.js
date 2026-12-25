/**
 * What `three` is for the game in the trial build (vite.config.js beside this): three.js's math, scene and geometry, and the lights of the pixel
 * picture in our own GLSL in the place of its shader library, which nothing of the pixel view needs then. The renderer of three.js is a
 * file of its own, that only the path of three.js loads.
 */
export * from '../../node_modules/three/build/three.core.js';
export { LIGHTS } from '../../src/pc/pixel/lit.js';
import { LIGHTS } from '../../src/pc/pixel/lit.js';

export const ShaderChunk = { lights_fragment_begin: LIGHTS };
