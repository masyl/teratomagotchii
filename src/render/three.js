/**
 * What the game gets when it asks for `three` (vite.config.js): three.js's data classes (vectors, shapes, groups, materials, lights, targets), which draw nothing, and a
 * `WebGLRenderer` that is the one of the engine in use (engine.js).
 */
import { CubeTexture, WebGLRenderTarget } from 'three-core';
import { makeRenderer } from './engine.js';

export * from 'three-core';

export class WebGLRenderer {
  constructor(options) {
    return makeRenderer(options);
  }
}

/** three.js keeps this one with its renderer. */
export class WebGLCubeRenderTarget extends WebGLRenderTarget {
  constructor(size = 1, options = {}) {
    super(size, size, options);
    this.isWebGLCubeRenderTarget = true;
    const image = { width: size, height: size, depth: 1 };
    this.texture = new CubeTexture([image, image, image, image, image, image]);
    this._setTextureOptions(options);
    this.texture.isRenderTargetTexture = true;
  }
}
