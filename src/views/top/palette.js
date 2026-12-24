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
/**
 * What a period does to the colours: `day`: the light that comes in everywhere; `dark`: what is left where neither a lamp nor the sun falls, in the
 * periods that have such a place (light.js). times: the share of red, green and blue that is left; to, share: the colour that is mixed in, and how much.
 */
const PERIODS = {
  dawn: { dark: { from: 0.45, times: [0.86, 0.86, 1], to: '#8d7fb0', share: 0.16 } },
  morning: { day: { times: [0.99, 1.01, 1], to: '#e4f4f4', share: 0.1 } },
  noon: { day: { times: [1.06, 1.06, 1.05], to: '#fffbe8', share: 0.07 } },
  afternoon: { day: { times: [1.03, 0.93, 0.78], to: '#ff9f4a', share: 0.12 } },
  dusk: { dark: { from: 0.3, times: [1, 0.84, 0.96], to: '#b04a72', share: 0.2 } },
  evening: {},
  night: { dark: { from: 0, times: [0.7, 0.74, 0.86], to: '#0e1130', share: 0.12 } },
};
/** The darkest of the night blues is around the room as well, where the page begins: it is the same all day. */
const STAYS = 12;

/** What the dark leaves of a colour of the skin: the share of it, and what it goes to. */
const DUSK = { keep: 0.54, to: [112, 52, 104], share: 0.32 };

const channels = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const hexOf = (rgb) => `#${rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;
const dusky = (hex) => hexOf(channels(hex).map((v, i) => v * DUSK.keep + DUSK.to[i] * DUSK.share));

/** The skin's four, dark to light, of a preset id or '#rrggbb' (core/skin.js). */
export function skinRamp(skin) {
  const { deep, dark, base, light } = createSkin({ settings: { get: () => skin, set() {} }, events: { emit() {} } }).shades;
  return [deep, dark, base, light];
}

export const mixed = (a, b, share) => (([from, to]) => hexOf(from.map((v, i) => v + (to[i] - v) * share)))([channels(a), channels(b)]);
const tinted = (hex, { times, to, share }) => mixed(hexOf(channels(hex).map((v, i) => v * times[i])), to, share);

/**
 * Sixteen '#rrggbb' each, as Toma sees them. page: what is no part of the room (the box, the strip, the buttons), the same at every hour; day: the room in
 * the light of the period, or of a lamp; dark: the room away from it.
 */
export function palettes({ skin, vision, period = 'evening' }) {
  const ramp = skinRamp(skin);
  const all = ({ wood, cloth, night }, own) => [...wood, ...cloth, ...own, ...night];
  const [day, dark] = [all(DAY, ramp), all(DARK, ramp.map(dusky))];
  const { day: light, dark: rest } = PERIODS[period] ?? {};
  const sets = {
    page: day,
    day: light ? day.map((hex, i) => (i === STAYS ? hex : tinted(hex, light))) : day,
    dark: rest ? dark.map((hex, i) => tinted(mixed(hex, day[i], rest.from), rest)) : dark,
  };
  return Object.fromEntries(Object.entries(sets).map(([name, set]) => [name, set.map((hex) => seen(hex, vision))]));
}

/** Colours → what an ImageData holds, one number each (little endian, as every machine that runs a browser). */
export const packed = (colours) => Uint32Array.from(colours, (hex) => (([r, g, b]) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0)(channels(hex)));
