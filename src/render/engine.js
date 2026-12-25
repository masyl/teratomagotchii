/**
 * The engine that draws the 3D views (ARCHITECTURE §5.1): three.js, or PlayCanvas. The scenes are described with three.js's data classes for both, and both have the
 * methods of its `WebGLRenderer`. Only the one that is asked for is loaded. Where PlayCanvas cannot draw, three.js is taken, until the player chooses again or the tab is closed.
 */
const ENGINES = {
  three: () => import('./threeRenderer.js'),
  playcanvas: () => import('../pc/index.js'),
};
export const ENGINE_NAMES = Object.keys(ENGINES);
export const DEFAULT_ENGINE = 'three';

let asked_ = DEFAULT_ENGINE; // for the first one that is waited for
let name = null;
let loading = null;
let Made = null;

// ─── What went wrong with PlayCanvas, for every view and pane of this tab ───

const NOTE = 'ttg:engine-trouble';
let trouble = null;
const listeners = new Set();
/** In words, short; null: nothing. */
export function engineTrouble() {
  try {
    return trouble ?? sessionStorage.getItem(NOTE);
  } catch {
    return trouble;
  }
}
/** The next page of this tab will know it. */
export function isTroubleKept() {
  try {
    return sessionStorage.getItem(NOTE) !== null;
  } catch {
    return false;
  }
}
/** PlayCanvas could not draw here: three.js is the engine from now on, and begins to load. Whoever has a picture by the old one hears of it. */
export function engineFailed(why) {
  if (engineName() === DEFAULT_ENGINE) return;
  trouble = String(why).slice(0, 200);
  try {
    sessionStorage.setItem(NOTE, trouble);
  } catch {
    // Not allowed: it holds until the page is closed.
  }
  console.warn(`[ttg] PlayCanvas cannot draw here, three.js does: ${trouble}`);
  useEngine(DEFAULT_ENGINE).catch(() => {}); // whoever waits for it says so
  for (const fn of [...listeners]) fn(trouble);
}
/** fn(why): once PlayCanvas could not draw. → stops that */
export function onEngineTrouble(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
/** The player has chosen: it is tried again. */
export function forgetTrouble() {
  trouble = null;
  try {
    sessionStorage.removeItem(NOTE);
  } catch {
    // It was not kept either.
  }
}
/** The one that draws when this one is chosen. */
export const engineFor = (chosen) => (Object.hasOwn(ENGINES, chosen) && !engineTrouble() ? chosen : DEFAULT_ENGINE);

// ─── The engine in use ───

/** Begins to load an engine (one that is unknown, or had trouble: three.js); renderers made from then on are its. → a promise of it */
export function useEngine(asked) {
  const wanted = engineFor(asked);
  if (wanted === name) return loading;
  name = wanted;
  const mine = ENGINES[wanted]().then(
    ({ Renderer }) => {
      if (loading !== mine) return loading;
      Made = Renderer;
      return undefined;
    },
    (error) => {
      if (loading !== mine) return loading;
      if (wanted !== DEFAULT_ENGINE) {
        engineFailed(`not loaded: ${error.message}`);
        return loading;
      }
      name = null; // it may be asked for again
      throw error;
    },
  );
  return (loading = mine);
}

/** The one to load when one is waited for, if none is loaded by then. */
export const chooseEngine = (asked) => (asked_ = asked);
/** To be waited for before the first renderer is made. */
export const engineReady = () => (name ? loading : useEngine(asked_));
export const engineName = () => name ?? engineFor(asked_);

/** What `new THREE.WebGLRenderer(options)` gives (three.js, beside this). */
export function makeRenderer(options) {
  if (!Made) throw new Error('no engine is loaded: wait for engineReady() first');
  if (name === DEFAULT_ENGINE) return new Made(options);
  try {
    const renderer = new Made(options);
    renderer.onBroken = engineFailed;
    return renderer;
  } catch (error) {
    engineFailed(`not started: ${error.message}`);
    throw error;
  }
}
