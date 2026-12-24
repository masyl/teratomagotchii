/**
 * The sixteen colours of the view from above (docs/VIEWS.md part 11): four ramps of four, dark to light, and the same sixteen after dusk, away from the
 * lamps. A picture is made of their numbers; which colour a number is, is only known when it goes to the screen.
 */
import { createSkin } from '../../core/skin.js';
import { seen } from '../shared/vision.js';

/** A character of a sprite → the number of its colour: 0-3 wood, 4-7 cloth, 8-b skin, c-f night blue. */
export const WOOD = 0;
export const CLOTH = 4;
export const SKIN = 8;
export const NIGHT = 12;
/** What is left out. */
export const CLEAR = 255;

const DAY = {
  wood: ['#2a1a2c', '#74433a', '#b87a4a', '#efc070'],
  cloth: ['#6e2b4c', '#c6525c', '#e8a28e', '#fdf3d8'],
  night: ['#1c1d42', '#38568f', '#62a2ac', '#c8e8df'],
};
const DARK = {
  wood: ['#120f24', '#332a45', '#54476a', '#81749a'],
  cloth: ['#2b1c42', '#5a3a63', '#7d6b93', '#a9a7cc'],
  night: ['#0e1130', '#223365', '#3b5f8c', '#7a9fc4'],
};
/** What the dark leaves of a colour of the skin: the share of it, and what it goes to. */
const DUSK = { keep: 0.42, to: [58, 58, 118], share: 0.36 };

const channels = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const hexOf = (rgb) => `#${rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;
const dusky = (hex) => hexOf(channels(hex).map((v, i) => v * DUSK.keep + DUSK.to[i] * DUSK.share));

/** The skin's four, dark to light, of a preset id or '#rrggbb' (core/skin.js). */
export function skinRamp(skin) {
  const { deep, dark, base, light } = createSkin({ settings: { get: () => skin, set() {} }, events: { emit() {} } }).shades;
  return [deep, dark, base, light];
}

/** { day, dark }: sixteen '#rrggbb' each, as Toma sees them. */
export function palettes({ skin, vision }) {
  const ramp = skinRamp(skin);
  const set = ({ wood, cloth, night }, own) => [...wood, ...cloth, ...own, ...night].map((hex) => seen(hex, vision));
  return { day: set(DAY, ramp), dark: set(DARK, ramp.map(dusky)) };
}

/** Colours → what an ImageData holds, one number each (little endian, as every machine that runs a browser). */
export const packed = (colours) => Uint32Array.from(colours, (hex) => (([r, g, b]) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0)(channels(hex)));
