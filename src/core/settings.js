import { CONFIG } from '../config.js';

const STORAGE_KEY = 'ttg:settings';

/**
 * A phone-sized screen (its short side under 600 CSS px): the world's pixels would be huge there, so
 * the scene defaults to the hands' own pixel size (factor 1). The debug panel and `scene=` still change it.
 */
const PHONE = typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 600;

/** The settings that persist, with their defaults. */
const DEFAULTS = {
  lang: 'en',
  vision: 'toma',
  mode: 'right',
  pixelHand: CONFIG.pixel.hand,
  pixelScene: PHONE ? 1 : CONFIG.pixel.sceneFactor,
};

function readStored() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {};
  } catch {
    return {};
  }
}

/** URL parameters → overrides of the settings above plus session-only values (hud, paused, stub, only). */
function readUrl(search) {
  const q = new URLSearchParams(search);
  const list = (name) => (q.get(name) ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const out = { hud: q.get('hud') === '1', paused: q.get('paused') === '1', stub: list('stub'), only: list('only') };
  for (const name of ['lang', 'vision', 'mode']) if (q.get(name)) out[name] = q.get(name);
  if (Number(q.get('hand')) > 0) out.pixelHand = Number(q.get('hand'));
  if (Number(q.get('scene')) > 0) out.pixelScene = Number(q.get('scene'));
  return out;
}

/**
 * get(key): the URL's value, else the stored one, else the default. The owner of a key checks the
 * value (a URL or an old store can hold anything).
 * set(key, value): takes over from the URL's value and is stored; URL values never are.
 */
export function createSettings(search = location.search) {
  const url = readUrl(search);
  const stored = readStored();
  return {
    get: (key) => url[key] ?? stored[key] ?? DEFAULTS[key],
    set(key, value) {
      delete url[key];
      stored[key] = value;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
      } catch {
        // No storage (private window): the value still holds for this session.
      }
    },
  };
}
