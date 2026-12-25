/**
 * What the whole game gets when it asks for `three`, in a build that has both engines: three's words for a scene, and the renderer that was asked for, loaded
 * only then. So a player loads one of them: `?engine=playcanvas`, or else three.js. Only src/render/Pipeline.js, the pixel 3D, asks for three's own drawing.
 *
 * In the trial the address says which, and the module waits for it here; built for good, the scene waits for it before its first renderer (scene.js, make()).
 */
import lights_fragment_begin from 'three/src/renderers/shaders/ShaderChunk/lights_fragment_begin.glsl.js';

export * from 'three-core';
export { WebGLCubeRenderTarget } from './cube.js';
export const ShaderChunk = { lights_fragment_begin };

const asked = typeof document === 'undefined' ? null : new URLSearchParams(location.search).get('engine');
const isReal = typeof document !== 'undefined' && new URLSearchParams(location.search).get('view') === 'real';
const Chosen = !isReal ? null : asked === 'playcanvas' ? (await import('./renderer.js')).PlayCanvasRenderer : (await import('three-drawing')).WebGLRenderer;

export class WebGLRenderer {
  constructor(options) {
    return new Chosen(options);
  }
}
