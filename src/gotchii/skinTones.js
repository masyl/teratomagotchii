import * as THREE from 'three';
import { PALETTE } from '../palette.js';

/**
 * Every colour of Gotchii that is skin, from the picked skin colour (ARCHITECTURE §4, §9.1). Neglect
 * must read in the default, colour-weak vision: it changes the lightness, not only the hue. Dirt is
 * darker than a light skin and shows as a pale crust on a dark one.
 */

/** Below this lightness (display luma, 0..1) a skin takes the `dark` set. */
const DARK_BELOW = 0.36;
/** The scene's light leaves a dark skin darker than the same colour on the hands: up to this much more light. */
const DARK_LIFT = 1.5;

/** `[colour, how far the skin goes to it]`; `sallow` keeps the skin's own lightness, times `lightness`. */
const SETS = {
  light: {
    sallow: { hue: '#a8994a', lightness: 0.86 },
    grime: ['#4a4124', 0.92], grimeEdge: ['#7d6834', 0.85],
    bump: ['#a02a38', 0.88], head: ['#eadf9a', 0.9], bag: ['#5f3352', 0.85],
    flush: ['#d23f58', 0.62], blush: ['#842040', 0.8], lip: ['#b04a5c', 0.4], hair: PALETTE.hair, matted: '#2a2417',
  },
  dark: {
    sallow: { hue: '#8f8a55', lightness: 1.45 },
    grime: ['#a39a68', 0.85], grimeEdge: ['#6d6440', 0.85],
    bump: ['#b8454a', 0.85], head: ['#eadf9a', 0.9], bag: ['#86627e', 0.8],
    flush: ['#d8586a', 0.5], blush: ['#f39aa0', 0.7], lip: ['#c05a64', 0.5], hair: '#3c2521', matted: '#5a5032',
  },
};

const luma = (color) => {
  const { r, g, b } = color.clone().convertLinearToSRGB();
  return 0.299 * r + 0.587 * g + 0.114 * b;
};

/** `skin.shades` → THREE.Color per tone. */
export function skinTones(shades) {
  const base = new THREE.Color(shades.base);
  base.multiplyScalar(1 + DARK_LIFT * Math.max(0, 1 - luma(base) / DARK_BELOW));
  const lightness = luma(base);
  const { sallow, hair, matted, lip, ...stains } = SETS[lightness < DARK_BELOW ? 'dark' : 'light'];
  const toward = (from, [hex, amount]) => from.clone().lerp(new THREE.Color(hex), amount);
  const hue = new THREE.Color(sallow.hue).convertLinearToSRGB();
  hue.multiplyScalar((Math.max(lightness, 0.08) * sallow.lightness) / luma(new THREE.Color(sallow.hue)));
  return {
    base,
    sallow: hue.convertSRGBToLinear(),
    lip: toward(new THREE.Color(shades.dark), lip),
    hair: new THREE.Color(hair),
    matted: new THREE.Color(matted),
    ...Object.fromEntries(Object.entries(stains).map(([name, stain]) => [name, toward(base, stain)])),
  };
}
