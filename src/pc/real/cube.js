import { CubeTexture, WebGLRenderTarget } from 'three-core';

/** three keeps this one with its renderer. */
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
