import { PRESETS, PPI, SWITCHES, THREE_STEPS, askedChoice, choiceFrom, nameOf, specOf } from '../real/graphics/settings.js';
import { LIGHTS } from '../real/lights.js';
import { LIMITS } from '../../body/index.js';
import { plainField } from './fields.js';

/**
 * How he is looked at on the editor stage, beside what he is made of: how he feels, the light, the ground, and how fine the picture is (docs/VIEWS.md, editor). It is no part
 * of his recipe nor of the game. Each has a word of the address, the same as its name here. Pure.
 */

export const STAGE = {
  hunger: 0, dirt: 0, tangle: 0, tired: 0, wet: 0, asleep: false, inside: false,
  light: 'lamp', ground: '#8d857e', tone: null,
  graphics: PRESETS.low, triangles: null, hairs: null, wire: false,
  hand: null, reach: 8, halves: 'both',
};
export const GROUNDS = ['#8d857e', '#ffffff', '#7f7f7f', '#141414', '#2f7d4f', '#2f5f9e', '#b9524a'];
export const LIT = Object.keys(LIGHTS);
/** What a hand does on his bare skin: a stroke of the recipe (docs/BODY.md part 2.1), with a hold of so many cm (`reach`); null: it turns the view. */
export const HANDS = ['pull', 'press', 'turn'];
/** Which pictures of him there are: 3D realism, the pixel 3D, or both beside each other. */
export const HALVES = ['both', 'real', 'pixels'];
export const REACH = [LIMITS.reach[0], 20];
export { PPI, PRESETS, SWITCHES, THREE_STEPS, nameOf };

const share = (key) => plainField(key, [0, 1], { none: 0 });
export const moodFields = ['hunger', 'dirt', 'tangle', 'tired', 'wet'].map(share);
export const detailFields = [plainField('triangles', [6000, 60000]), plainField('hairs', [300, 60000])];

const RANGES = Object.fromEntries([...moodFields, ...detailFields].map(({ key, from, to }) => [key, [from, to]]));
RANGES.reach = REACH;
const isHex = (v) => /^#[0-9a-f]{6}$/i.test(v ?? '');
function good(key, v) {
  if (RANGES[key]) return v === null ? STAGE[key] === null : typeof v === 'number' && v >= RANGES[key][0] && v <= RANGES[key][1];
  if (typeof STAGE[key] === 'boolean') return typeof v === 'boolean';
  if (key === 'light') return LIT.includes(v);
  if (key === 'halves') return HALVES.includes(v);
  if (key === 'hand') return v === null || HANDS.includes(v);
  return key === 'graphics' ? Boolean(v) && typeof v === 'object' : isHex(v) || (key === 'tone' && v === null);
}
/** What was kept, and before it what the address says. */
export function stageFrom(kept, query) {
  const stage = { ...STAGE };
  for (const key of Object.keys(STAGE)) {
    const said = query.get(key);
    const asked = said === null || key === 'graphics' ? undefined : RANGES[key] ? Number(said) : typeof STAGE[key] === 'boolean' ? said === '1' : ['light', 'hand', 'halves'].includes(key) ? said : `#${said.replace('#', '')}`;
    const value = [asked, kept?.[key]].find((one) => one !== undefined && good(key, one));
    if (value !== undefined) stage[key] = value;
  }
  stage.graphics = choiceFrom(stage.graphics);
  stage.graphics = askedChoice(query, stage.graphics) ?? stage.graphics;
  return stage;
}

/** As scene.js draws him: { level: of the makers, how: his skin is woven }. */
export function levelOf({ graphics, triangles, hairs }) {
  const { level } = specOf(graphics);
  return { ...level, ...(hairs !== null && { hairs }), triangles };
}

const channels = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const luma = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;
/** Hungry, his skin goes to a sallow colour, as in the pixel 3D (src/gotchii/skinTones.js). */
export function hungryTone(hex, hunger) {
  if (!hunger) return hex;
  const base = channels(hex);
  const isDark = luma(base) < 0.36 * 255;
  const sallow = channels(isDark ? '#8f8a55' : '#a8994a');
  const k = (luma(base) * (isDark ? 1.3 : 0.86)) / luma(sallow);
  return `#${base.map((v, i) => Math.round(Math.min(255, v + (sallow[i] * k - v) * 0.75 * hunger)).toString(16).padStart(2, '0')).join('')}`;
}
