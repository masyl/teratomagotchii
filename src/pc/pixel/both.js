import { createRenderer as createThree } from '../../render/threeRenderer.js';
import { PcRenderer } from './index.js';

/**
 * For the bench only (`engine=both`): both engines over one game, so that the very same frame is drawn by each and compared or timed.
 * `window.__engines.use('pc')`; three.js draws on the page's canvas, PlayCanvas on one of its own, laid over it while it draws.
 */
export function createRenderer(options) {
  const { canvas } = options;
  const over = document.createElement('canvas');
  over.id = 'view-pc';
  over.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated;pointer-events:none;visibility:hidden';
  canvas.after(over);
  const engines = { three: createThree(options), pc: new PcRenderer({ ...options, canvas: over }) };
  let now = engines.three;
  globalThis.__engines = {
    ...engines,
    pictures: () => import('../../render/snapshot.js'), // a build has no other way to it
    use(name) {
      now = engines[name];
      over.style.visibility = name === 'pc' ? 'visible' : 'hidden';
    },
  };
  return new Proxy({}, {
    get(_, key) {
      if (key === 'domElement') return canvas;
      if (key === 'setSize') return (...size) => Object.values(engines).forEach((engine) => engine.setSize(...size));
      const value = now[key];
      return typeof value === 'function' ? value.bind(now) : value;
    },
    set(_, key, value) {
      for (const engine of Object.values(engines)) engine[key] = value;
      return true;
    },
  });
}
