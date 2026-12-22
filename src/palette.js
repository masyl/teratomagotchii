import * as THREE from 'three';

/** Shared named colours, sRGB hex. The world is authored in full colour (vision is a post-process). */
export const PALETTE = {
  // Gotchii
  skin: '#e58f98',
  skinLight: '#f6b9b5',
  skinDark: '#b95f74',
  lining: '#a8718f',
  liningDark: '#764a6c',
  hair: '#4a2f2b',
  // Room
  wood: '#9a6a45',
  woodDark: '#6b452f',
  wall: '#7d7a94',
  wallDark: '#545069',
  // Things
  cloth: '#e3cf9d',
  clothDark: '#b3935f',
  water: '#5fa9c4',
  enamel: '#e6e9ea',
  metal: '#a3abb5',
  food: '#c9a13f',
  sponge: '#edc64a',
  // Hands and lines
  ink: '#1b1620',
  hand: '#f7f4ef',
  handShade: '#c9c0c4',
  handDark: '#8f8593',
};

/**
 * A colour as raw display (sRGB) components, for uniforms of the composite's look chunks, which work
 * on display colour. A plain `new THREE.Color(hex)` is linear: right for materials, not for chunks.
 */
export function displayColor(hex) {
  return new THREE.Color(hex).convertLinearToSRGB();
}
