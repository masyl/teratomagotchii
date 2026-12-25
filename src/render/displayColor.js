import * as THREE from 'three';

/**
 * A colour as raw display (sRGB) components, for uniforms of the composite's look chunks, which work
 * on display colour. A plain `new THREE.Color(hex)` is linear: right for materials, not for chunks.
 */
export function displayColor(hex) {
  return new THREE.Color(hex).convertLinearToSRGB();
}
