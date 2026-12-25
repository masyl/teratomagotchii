/**
 * What every view of a page shares (docs/VIEWS.md part 7.3): the settings of the player, the words, the one menu. The page that holds the game makes
 * `createShared` once; every pane makes a `createPage` over the same one.
 */
import { createMenu } from './menu.js';
import { DEFAULT_ENGINE, ENGINE_NAMES } from '../render/engine.js';
import { DEFAULT_VIEWS, VIEWS, viewsOf } from '../views/index.js';
import { VOLUME } from '../sound/radio/stations.js';
import { DEFAULT_MODE, VISION_MODES } from '../vision/modes.js';

export const LANGS = ['en', 'fr'];

/** What a view may read and set, each made good: an address or an old store can hold anything. */
const KEYS = {
  lang: (value) => (LANGS.includes(value) ? value : LANGS[0]),
  vision: (value) => (Object.hasOwn(VISION_MODES, value) ? value : DEFAULT_MODE),
  volume: (value) => (Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0.6),
  radiovolume: (value) => (Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : VOLUME),
  mute: (value) => value === true,
  views: (value) => viewsOf(value ?? DEFAULT_VIEWS),
  skin: (value) => String(value),
  engine: (value) => (ENGINE_NAMES.includes(value) ? value : DEFAULT_ENGINE),
};

/**
 * views: what this page shows, by id; show(views): shows others; draw(engine): has the 3D views drawn by another engine; model(key, value): draws Gotchii of the pixel 3D from another body, or finer; again(): loads the page as it is, with three.js in the place of an engine that failed; restart(): starts the game over; stories: those that can be begun (stories.js); condition: how Gotchii is, and what sets it (game/condition.js); isActive(pane): whether that pane is the one in use;
 * next(): the keys go
 * to the next pane; width(): of the whole page, px; version: of the build.
 */
export function createShared({ settings, views, show, draw, model, again, restart, stories, condition, isActive, next, width, version }) {
  const listeners = new Set();
  let isFinger = matchMedia('(pointer: coarse)').matches;
  let isKnown = false;
  return {
    get: (key) => KEYS[key]?.(settings.get(key)),
    set(key, value) {
      if (!KEYS[key]) throw new Error(`page: "${key}" is not a setting that the views share`);
      const good = KEYS[key](value);
      if (JSON.stringify(good) === JSON.stringify(KEYS[key](settings.get(key)))) return;
      settings.set(key, good);
      for (const fn of [...listeners]) fn({ key, value: good });
    },
    on(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    fast: settings.get('fast') || matchMedia('(prefers-reduced-motion: reduce)').matches,
    get touch() {
      return isFinger;
    },
    /** The first pointer that comes down, in any pane, says whether it is a finger. */
    pointer(type) {
      if (!isKnown) isFinger = type === 'touch';
      isKnown = true;
    },
    views,
    show,
    draw,
    model,
    again,
    restart,
    stories,
    condition,
    isActive,
    next,
    width,
    version,
  };
}

/** The page as one view has it. pane: its place among several, or null when it is alone. */
export function createPage({ shared, view, pane = null }) {
  const offs = new Set();
  addEventListener('pagehide', () => offs.forEach((off) => off()));
  /** The menus in the page, the newest last. */
  const menus = [];

  const page = {
    /** The part that all panes have in common: for the panes, not for a view. */
    shared,
    get: shared.get,
    set: shared.set,
    on(fn) {
      const stop = shared.on(fn);
      const off = () => {
        stop();
        offs.delete(off);
      };
      offs.add(off);
      return off;
    },
    t: (strings) => (key, vars = {}) => (strings[shared.get('lang')]?.[key] ?? strings.en[key] ?? key).replace(/\{(\w+)\}/g, (all, name) => vars[name] ?? all),
    menu() {
      const menu = createMenu(page, { view, pane });
      menus.push(menu);
      return menu.element;
    },
    get audible() {
      return shared.isActive(pane);
    },
    fast: shared.fast,
    get touch() {
      return shared.touch;
    },
    /** The page's own keys, for a view that hands on what it has no use for: O the menu, L the language, V the vision → whether it was one of them. */
    key(event) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.repeat) return false;
      if (event.code === 'KeyO') {
        const menu = menus.findLast(({ element }) => element.isConnected);
        menu?.toggle();
        return Boolean(menu);
      }
      const all = { KeyL: ['lang', LANGS], KeyV: ['vision', Object.keys(VISION_MODES)] }[event.code];
      if (!all) return false;
      const [key, values] = all;
      page.set(key, values[(values.indexOf(page.get(key)) + 1) % values.length]);
      return true;
    },
  };
  return page;
}

/** The names of the views, for a menu: say is page.t(SHARED). */
export const viewName = (say, id) => (VIEWS[id].stub ? say('view.coming', { name: say(VIEWS[id].nameKey) }) : say(VIEWS[id].nameKey));
