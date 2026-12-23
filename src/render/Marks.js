import * as THREE from 'three';
import { MARK_LAYER } from './layers.js';

/**
 * The silhouettes the outline is drawn around (ARCHITECTURE §5): each marked thing whole, whatever
 * hides it, on the game's pixel grid. R: linear view depth in cm; A: 0 nothing, 1 or 2 which thing.
 */

const VERTEX = /* glsl */ `
varying float vDepth;
void main() {
  vec4 eye = modelViewMatrix * vec4(position, 1.0);
  vDepth = -eye.z;
  gl_Position = projectionMatrix * eye;
}`;
const FRAGMENT = /* glsl */ `
uniform float uMark;
varying float vDepth;
void main() {
  gl_FragColor = vec4(vDepth, 0.0, 0.0, uMark);
}`;

const material = (mark, side) => new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { uMark: { value: mark } }, side, blending: THREE.NoBlending, toneMapped: false });

export class Marks {
  constructor(options) {
    this.target = new THREE.WebGLRenderTarget(1, 1, { ...options, type: THREE.HalfFloatType });
    /** By thing (one per hand at most), then by side: a thing covers exactly the pixels it covers in the scene. */
    this.materials = [1, 2].map((mark) => new Map([THREE.FrontSide, THREE.BackSide, THREE.DoubleSide].map((side) => [side, material(mark, side)])));
  }

  /** Give `objects` (two at most) the look of a silhouette, on MARK_LAYER. Returns the way back. */
  dress(objects) {
    const swapped = [];
    objects.forEach((object, i) =>
      object.traverseVisible((o) => {
        if (!o.isMesh) return;
        swapped.push([o, o.material]);
        o.material = this.materials[i].get(o.material.side);
        o.layers.enable(MARK_LAYER);
      }),
    );
    return () => {
      for (const [o, own] of swapped) {
        o.material = own;
        o.layers.disable(MARK_LAYER);
      }
    };
  }

  /** Draw `objects` of `world`, whose background must be off. */
  render(renderer, world, camera, objects) {
    const undress = this.dress(objects);
    camera.layers.set(MARK_LAYER);
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(this.target);
    renderer.render(world, camera);
    undress();
  }
}
