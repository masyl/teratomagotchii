import * as THREE from 'three';

/**
 * Shared light setup for the stage and the glove. Directions point toward the light, in world space
 * (the lights belong to the stage, so the shading stays put while the camera orbits).
 */

/** Shapes the glove's faint shading: upper left, in front. */
export const KEY_DIRECTION = new THREE.Vector3(-0.5, 0.62, 0.6).normalize();

/**
 * Casts the drop shadow (and the glove's faint self-shadow). Nearly frontal, so the shadow lands just
 * below-right of the hand on the backdrop, like an icon's drop shadow.
 */
export const SHADOW_DIRECTION = new THREE.Vector3(-0.1, 0.17, 1).normalize();

/** '#RRGGBB' → THREE.Vector3 of raw sRGB components (shaders here write sRGB directly). */
export function srgb(hex, target = new THREE.Vector3()) {
  const n = typeof hex === 'number' ? hex : parseInt(hex.replace('#', ''), 16);
  return target.set(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}
