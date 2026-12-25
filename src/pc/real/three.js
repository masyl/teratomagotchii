/**
 * What the view `real` gets when it asks for `three`, on the path that PlayCanvas draws: three's words for a scene (vectors, shapes, groups, materials,
 * targets: data, no drawing) and a renderer with the same methods as three's that draws with PlayCanvas. A build puts this file in the place of `three`
 * (scripts/pc-real/build.mjs); `three-core` is node_modules/three/build/three.core.js.
 */
import { CubeTexture, WebGLRenderTarget } from 'three-core';
import lights_fragment_begin from 'three/src/renderers/shaders/ShaderChunk/lights_fragment_begin.glsl.js';

export * from 'three-core';
export { PlayCanvasRenderer as WebGLRenderer } from './renderer.js';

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

/** The pixel 3D's lampshade changes this text when its file is read (src/room/shade.js); the view `real` takes only sizes from there and never draws it. */
export const ShaderChunk = { lights_fragment_begin };
