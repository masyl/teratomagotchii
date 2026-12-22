/**
 * Settings as a viewer left them, in this browser's localStorage (a per-viewer convenience, never
 * required): the panel's values and the selections (the pose, the view, the zoom). main.js loads
 * them under the URL's (the URL wins) and remembers each key the viewer changes; keys only the URL
 * set are not written. The Reset button (app.resetSettings) forgets them all. Custom poses (Mine,
 * src/capture/customPoses.js) live under their own key and are never touched here.
 */
import { DEFAULT_SETTINGS } from './config.js';

export const SETTINGS_STORAGE_KEY = 'bb-hands:settings';
/** Writes wait this long for more changes (a slider being dragged), ms; pagehide writes at once. */
const WRITE_DELAY = 250;

/**
 * Not remembered here: per visit (ui and rig: URL-only, for scripts and debugging; ragdoll: a
 * moment's limp), or remembered by their own modules under their own keys (dominant: HandSwap.js,
 * twoHanded: TwoHands.js, googlyEyes: GooglyEyes.js).
 */
const NOT_STORED = new Set(['ui', 'rig', 'ragdoll', 'dominant', 'twoHanded', 'googlyEyes']);
/** The settings keys this store remembers. */
export const STORED_KEYS = new Set(Object.keys(DEFAULT_SETTINGS).filter((key) => !NOT_STORED.has(key)));
/** Keys the Reset button returns to their defaults: the stored ones and those remembered elsewhere. */
export const RESET_KEYS = [...STORED_KEYS, 'dominant', 'twoHanded', 'googlyEyes', 'ragdoll'];

/** A stored value of the default's type (a finite number; zoom: a % or 'auto'), or undefined. */
function valid(key, value) {
  const fallback = DEFAULT_SETTINGS[key];
  if (key === 'zoom') return value === 'auto' || Number.isFinite(value) ? value : undefined;
  if (typeof fallback === 'number') return Number.isFinite(value) ? value : undefined;
  return typeof value === typeof fallback ? value : undefined;
}

export class SettingsStore {
  constructor() {
    /** The remembered values: only keys the viewer changed (and that are STORED_KEYS). */
    this.values = {};
    this._timer = 0;
    try {
      const data = JSON.parse(window.localStorage.getItem(SETTINGS_STORAGE_KEY) ?? 'null');
      for (const [key, value] of Object.entries(data?.settings ?? {})) {
        if (!STORED_KEYS.has(key)) continue;
        const v = valid(key, value);
        if (v !== undefined) this.values[key] = v;
      }
    } catch {
      // Nothing remembered (none yet, unreadable, or storage unavailable: private mode, blocked).
    }
    window.addEventListener('pagehide', () => this.flush());
  }

  /** Remember `value` for `key` (a STORED_KEYS key; others are ignored). */
  set(key, value) {
    if (!STORED_KEYS.has(key) || valid(key, value) === undefined || this.values[key] === value) return;
    this.values[key] = value;
    this._schedule();
  }

  /** Forget `key`: the next visit takes its default (or the URL's). */
  delete(key) {
    if (!(key in this.values)) return;
    delete this.values[key];
    this._schedule();
  }

  /** Forget every key. */
  clear() {
    this.values = {};
    this._schedule();
    this.flush();
  }

  /** Write now if a write is waiting; silently not where storage is unavailable. */
  flush() {
    if (!this._timer) return;
    clearTimeout(this._timer);
    this._timer = 0;
    try {
      if (Object.keys(this.values).length) window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ version: 1, settings: this.values }));
      else window.localStorage.removeItem(SETTINGS_STORAGE_KEY);
    } catch {
      // Not remembered: this visit keeps them, the next one starts from the defaults.
    }
  }

  _schedule() {
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this.flush(), WRITE_DELAY);
  }
}
