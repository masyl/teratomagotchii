import { CONFIG } from '../config.js';

const STORAGE_KEY = 'ttg:settings';

/** The settings that persist, with their defaults. What a browser has stored under another name is dropped. */
const DEFAULTS = {
  lang: 'en',
  vision: 'toma',
  mode: 'right',
  /** Index into CONFIG.pixel.steps. */
  density: CONFIG.pixel.step,
  /** 'classic' or 'stable' (src/stable). */
  renderer: 'stable',
  /** The stable renderer: the dither on what has a grid of its own, its light not rounded, and which things have texel shading. */
  dither: true,
  fine: true,
  texels: [],
  /** A preset id of core/skin.js, or '#rrggbb'. */
  skin: 'beige',
  /** Whether the daylight comes in at the window. */
  daylight: true,
  /** Whether the small TV by the rug is on (room/telly.js). */
  telly: false,
  /** The ambiences that are on. */
  sound: [],
  /** Whether the hands, the objects and Gotchii make sounds. */
  effects: true,
  /** Whether somebody walks around the house every few minutes. */
  footsteps: true,
  volume: 0.6,
  /** Whether an open game reloads itself when a new version is released. */
  autoUpdate: true,
  /** Whether the placement grid shows (debug). */
  grid: false,
  /** How warm the room is, °C (room/temperature.js). */
  temperature: 20,
  /** The views that the page shows, by id (views/index.js). */
  views: ['3d'],
  /** Whether the page is silent. */
  mute: false,
  /** Whether the camera comes near Gotchii for close work (near/index.js). */
  near: true,
  /** How loud the desk radio is set, 0..1: undefined until it is turned. */
  radiovolume: undefined,
  /** Three lights that were settings once: the game takes them over (host/index.js). */
  lamp: undefined,
  bulb: undefined,
  nightstand: undefined,
  /** The page at which the folder of tattoos opens, 1 … 4 (views/three/tattoos/). */
  folder: 1,
  /** What draws the 3D views: 'three' (three.js) or 'playcanvas' (render/engine.js). */
  engine: 'three',
  /** Which body the pixel 3D draws Gotchii with: 'own' or 'shared' (gotchii/model.js); and how fine the shared one is: 'low', 'medium' or 'high'. */
  body: 'own',
  detail: 'medium',
};

function readStored() {
  try {
    const all = Object.entries(JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {});
    return Object.fromEntries(all.filter(([key]) => key in DEFAULTS));
  } catch {
    return {};
  }
}

/** URL parameters → overrides of the settings above plus session-only values (hud, paused, fresh, radio, station, dial, radiovolume, closeup, scene, look, clock, spawn, stub, only, story, view, pane, link, fast, hair, tattoo, condition). */
function readUrl(search) {
  const q = new URLSearchParams(search);
  const list = (name) => (q.get(name) ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const flag = (name) => q.get(name) === '1';
  const out = { hud: flag('hud'), paused: flag('paused'), fresh: flag('fresh'), stub: list('stub'), only: list('only') };
  for (const name of ['lang', 'vision', 'mode', 'renderer']) if (q.get(name)) out[name] = q.get(name);
  if (q.get('px')) out.density = Number(q.get('px')) - 1;
  if (q.get('skin')) out.skin = q.get('skin').replace(/^(?=[0-9a-f]{6}$)/i, '#');
  for (const name of ['lamp', 'effects', 'footsteps', 'grid', 'dither', 'fine', 'bulb', 'daylight', 'telly', 'nightstand', 'near']) if (q.get(name)) out[name] = q.get(name) !== '0';
  if (q.get('update')) out.autoUpdate = q.get('update') !== '0';
  if (q.has('sound')) out.sound = list('sound');
  if (q.has('texels')) out.texels = list('texels');
  if (q.get('volume')) out.volume = Number(q.get('volume'));
  // Not settings, but where the saved game is overruled: `radio`, `station` or `dial`, with `lamp`, `bulb` and `nightstand` (host/index.js).
  if (q.get('radio')) out.radio = q.get('radio') !== '0';
  if (q.get('station')) out.station = q.get('station');
  // The date and time the game's clock starts from, over the saved one (core/clock.js): '2026-12-23T06:10' is local.
  if (q.get('clock') && !Number.isNaN(Date.parse(q.get('clock')))) out.clock = new Date(q.get('clock'));
  // Objects to try on the desk before their own place is built (objects/index.js).
  if (q.has('spawn')) out.spawn = list('spawn');
  if (q.get('dial')) out.dial = Number(q.get('dial'));
  if (q.get('radiovolume')) out.radiovolume = Number(q.get('radiovolume'));
  // The place the game starts at, over the saved one (host/index.js).
  if (q.get('scene')) out.scene = q.get('scene');
  // The close-up that is open at the start.
  if (q.get('closeup')) out.closeup = q.get('closeup');
  // The side the view is turned to at the start (a name of the scene's `looks`).
  if (q.get('look')) out.look = q.get('look');
  if (q.get('temperature')) out.temperature = q.get('temperature');
  // The story to begin with, when the saved game has none (story/index.js).
  if (q.get('story')) out.story = q.get('story');
  // The views of this page, over the stored ones, and which pane of it this is (host/index.js); the game in a terminal; nothing animated.
  if (q.has('view')) out.view = list('view');
  if (/^\d+$/.test(q.get('pane') ?? '')) out.pane = Number(q.get('pane'));
  if (flag('link')) out.link = true;
  if (flag('fast')) out.fast = true;
  if (q.get('mute')) out.mute = q.get('mute') !== '0';
  // Gotchii's hair at the start, over the saved one (gotchii/groom.js, `ask`; the room in 3D).
  if (q.has('hair')) out.hair = list('hair');
  // The folder of tattoos, open at this page, and the one that is taken out of it (views/three/tattoos/).
  if (/^[1-4]$/.test(q.get('folder') ?? '')) out.folder = Number(q.get('folder'));
  if (q.get('tattoo')) out.tattoo = q.get('tattoo');
  if (q.get('engine')) out.engine = q.get('engine');
  // How Gotchii is at the start, over the saved game: a step (`bad`), or his states (`hunger:lot,dirt:none`); game/condition.js.
  if (q.has('condition')) out.condition = list('condition');
  // The body of Gotchii in the pixel 3D, and how fine (gotchii/model.js).
  for (const name of ['body', 'detail']) if (q.get(name)) out[name] = q.get(name);
  return out;
}

/**
 * get(key): the URL's value, else the stored one, else the default. The owner of a key checks the
 * value (a URL or an old store can hold anything).
 * set(key, value): takes over from the URL's value and is stored; URL values never are.
 * asked(key): the URL's value alone.
 * defaultOf(key): what a reset goes back to.
 */
export function createSettings(search = location.search) {
  const url = readUrl(search);
  const stored = readStored();
  return {
    get: (key) => url[key] ?? stored[key] ?? DEFAULTS[key],
    asked: (key) => url[key],
    defaultOf: (key) => DEFAULTS[key],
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
