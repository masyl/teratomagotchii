import * as THREE from 'three';
import { shadeOfRoom } from '../room/shade.js';
import { mulberry32 } from './rng.js';

/**
 * A small hand-plotted texture: nearest-filtered, sRGB, repeating, no mipmaps.
 * `draw(put, rng)`: put(x, y, colour, w = 1, h = 1) fills texels with a CSS colour, (0, 0) at the top left.
 */
export function pixelTexture({ size: [width, height], seed = 1, draw }) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const texture = new THREE.CanvasTexture(canvas);
  repaint(texture, { seed, draw });
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Draws another picture over the whole of a pixelTexture. */
export function repaint(texture, { seed = 1, draw }) {
  const g = texture.image.getContext('2d');
  const put = (x, y, color, w = 1, h = 1) => {
    g.fillStyle = color;
    g.fillRect(Math.floor(x), Math.floor(y), w, h);
  };
  draw(put, mulberry32(seed));
  texture.needsUpdate = true;
}

/** The world's material: flat-shaded Lambert, lit by the scene's lights, with the furniture in the way of the daylight. */
export function worldMaterial({ map = null, color = '#ffffff', emissive = '#000000' } = {}) {
  const material = new THREE.MeshLambertMaterial({ map, color, emissive, flatShading: true });
  material.onBeforeCompile = shadeOfRoom;
  return material;
}
