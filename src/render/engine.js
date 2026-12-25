/**
 * The engine that draws the 3D views (ARCHITECTURE §5.1): three.js, or PlayCanvas. The scenes are described with three.js's data classes for both, and both have the
 * methods of its `WebGLRenderer`. Only the one that is asked for is loaded.
 */
const ENGINES = {
  three: () => import('./threeRenderer.js'),
  playcanvas: () => import('../pc/index.js'),
};
export const ENGINE_NAMES = Object.keys(ENGINES);
export const DEFAULT_ENGINE = 'three';

let name = null;
let loading = null;
let Made = null;

/** Begins to load an engine (one that is unknown: three.js); renderers made from then on are its. → a promise of it */
export function useEngine(asked) {
  const wanted = Object.hasOwn(ENGINES, asked) ? asked : DEFAULT_ENGINE;
  if (wanted === name) return loading;
  name = wanted;
  const mine = ENGINES[wanted]().then(({ Renderer }) => {
    if (loading === mine) Made = Renderer;
  });
  // One that did not come may be asked for again.
  mine.catch(() => loading === mine && (name = null));
  return (loading = mine);
}

/** To be waited for before the first renderer is made. */
export const engineReady = () => loading ?? useEngine(DEFAULT_ENGINE);
export const engineName = () => name;

/** What `new THREE.WebGLRenderer(options)` gives (three.js, beside this). */
export function makeRenderer(options) {
  if (!Made) throw new Error('no engine is loaded: wait for engineReady() first');
  return new Made(options);
}
