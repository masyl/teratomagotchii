import { LEVELS } from '../common.js';

/**
 * How fine the picture of the view `real` is (docs/BODY.md part 7.5): what the player chooses in the Graphics screen, and what skin, hair, parts, stage and room get of it.
 * Pure: no three.js, no page. A choice is { ppi, models, textures, and one true or false for each of SWITCHES }.
 */

/** Device pixels to a CSS px; `screen`: as many as the screen has. */
export const PPI = [0.5, 0.75, 1, 1.5, 2, 'screen'];
/** So many spots a picture has at the most, however large the window is: a tablet's page is given little memory. */
const MOST = { 0.5: 6e5, 0.75: 9e5, 1: 1.3e6, 1.5: 3e6, 2: 6e6, screen: 12e6 };
export const THREE_STEPS = ['low', 'medium', 'high'];
/** soft: soft shadows, and the dark in corners. */
export const SWITCHES = ['shadows', 'soft', 'bounce', 'mirror', 'glow', 'flesh', 'hair', 'blur', 'edges'];

const all = (value) => Object.fromEntries(SWITCHES.map((name) => [name, value]));
export const PRESETS = {
  low: { ppi: 1, models: 'low', textures: 'low', ...all(false), shadows: true },
  medium: { ppi: 1.5, models: 'medium', textures: 'medium', ...all(true), blur: false },
  high: { ppi: 2, models: 'high', textures: 'high', ...all(true) },
};
/** The least that there is: for a start that did not come to its picture, and where even `low` is too much. */
export const LOWEST = { ppi: 0.5, models: 'low', textures: 'low', ...all(false) };

const KEYS = Object.keys(LOWEST);
const same = (a, b) => KEYS.every((key) => a[key] === b[key]);
/** 'low' | 'medium' | 'high' | 'lowest' | 'custom' */
export const nameOf = (choice) => Object.keys(PRESETS).find((name) => same(PRESETS[name], choice)) ?? (same(LOWEST, choice) ? 'lowest' : 'custom');

const isGood = { ppi: (v) => PPI.includes(v), models: (v) => THREE_STEPS.includes(v), textures: (v) => THREE_STEPS.includes(v), ...Object.fromEntries(SWITCHES.map((name) => [name, (v) => typeof v === 'boolean'])) };
/** Whatever was kept, or came with the address, as a whole choice. */
export const choiceFrom = (kept, base = PRESETS.low) => Object.fromEntries(KEYS.map((key) => [key, isGood[key](kept?.[key]) ? kept[key] : base[key]]));

/** What the address says of it: `graphics=low|medium|high|lowest`, `ppi=0.5 … 2|screen`, `models=`, `textures=`, and `on=`, `off=` with names of SWITCHES (or `all`) between commas. null: nothing. */
export function askedChoice(query, base) {
  const preset = { ...PRESETS, lowest: LOWEST }[query.get('graphics')];
  const change = {};
  const ppi = query.get('ppi');
  if (ppi) change.ppi = ppi === 'screen' ? ppi : Number(ppi);
  for (const key of ['models', 'textures']) if (query.get(key)) change[key] = query.get(key);
  for (const [word, value] of [['on', true], ['off', false]]) for (const name of query.get(word)?.split(',') ?? []) Object.assign(change, name === 'all' ? all(value) : SWITCHES.includes(name) && { [name]: value });
  return preset || Object.keys(change).length ? choiceFrom({ ...(preset ?? base), ...change }, preset ?? base) : null;
}

/** A phone or a tablet has at most so much of that: with smooth edges a spot takes 120 bytes, and its page is ended when it has too much. */
const TOUCH = 0.5;

/** → device pixels to a CSS px that a window of w × h gets, on a screen that has `ratio`. */
export function ratioOf(ppi, w, h, ratio = 1, isTouch = false) {
  const k = ppi === 'screen' ? ratio : Math.min(ppi, ratio);
  const most = isTouch ? Math.max(MOST[1], MOST[ppi] * TOUCH) : MOST[ppi];
  return Math.min(k, Math.sqrt(Math.min(most, ppi < 1 ? MOST[ppi] : Infinity) / Math.max(1, w * h)) * 0.999);
}

const step = (name) => THREE_STEPS.indexOf(name);
const [BODY, SIZES] = [[LEVELS.light, LEVELS.middle, LEVELS.full], [
  // tiles: a side of them is so many times shorter; sharp: seen aslant; bake: of the maps of his skin, eye: of his eyes, print: of a tattoo; spots.
  { tiles: 4, sharp: 2, bake: 512, eye: 512, print: 256 }, { tiles: 2, sharp: 4, bake: 1024, eye: 1024, print: 512 }, { tiles: 1, sharp: 8, bake: 2048, eye: 2048, print: 768 },
]];
// dense: of fibres; loose: how far a shape may be off its true line, cm (world/loose.js).
const ROOM = [{ loose: 0.055, dense: 0.3, room: 20, near: 5, rays: 32 }, { loose: 0.014, dense: 0.6, room: 16, near: 3.8, rays: 40 }, { loose: 0, dense: 1, room: 14, near: 3, rays: 48 }];

/**
 * A choice as the makers get it → { key, name, choice, level: as LEVELS of ../common.js has them, own: as WORLD_LEVELS of ../world/stage.js, kept: places that stay beside the one that is shown }.
 * The resolution is no part of it, so that it can be changed without anything being made anew.
 */
export function specOf(choice, name = nameOf(choice)) {
  const { models, textures, shadows, soft, bounce, mirror, glow, flesh, hair, blur, edges } = choice;
  const [m, t] = [step(models), step(textures)];
  const [body, size] = [BODY[m], SIZES[t]];
  const isSoft = shadows && soft;
  return {
    key: KEYS.filter((key) => key !== 'ppi').map((key) => (typeof choice[key] === 'boolean' ? Number(choice[key]) : step(choice[key]))).join(''),
    name, choice,
    level: { ...body, scale: 8, hairs: hair ? Math.max(8000, body.hairs) : 1200, samples: edges ? 4 : 0, spread: flesh, shade: [512, 1024, 2048][t], taps: isSoft ? body.taps : 6, shadows, bake: size.bake, eye: size.eye, print: size.print, shrink: size.tiles, frame: body.frame },
    own: {
      ...ROOM[m], turns: 2, tiles: size.tiles, sharp: size.sharp, still: [1024, 1536, 2048][t], his: [512, 1024, 1024][t], hollows: isSoft ? 1 + Number(m > 0) : 0,
      shadows, soft: isSoft, bounce, mirror, glare: glow, blur: blur ? 6 : 0, focus: 1.12, fibres: hair ? ROOM[m].dense : 0,
    },
    kept: Math.min(m, t),
  };
}

/** Of each the lesser. */
const lesser = (a, b) => Object.fromEntries(KEYS.map((key) => [key, key === 'ppi' ? [a.ppi, b.ppi].sort((x, y) => PPI.indexOf(x) - PPI.indexOf(y))[0] : typeof a[key] === 'boolean' ? a[key] && b[key] : THREE_STEPS[Math.min(step(a[key]), step(b[key]))]]));
/** What the view may go down to by itself, the choice first; never more of anything than was chosen. */
export function stepsFrom(choice) {
  const list = [choice, PRESETS.medium, PRESETS.low, LOWEST].reduce((sum, one, i) => [...sum, i ? lesser(sum[i - 1], one) : one], []);
  const specs = list.map((one) => specOf(one));
  return specs.filter(({ key }, i) => specs.findIndex((one) => one.key === key) === i);
}
