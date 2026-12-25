/**
 * For check-playcanvas alone, on the dev server, in the place of src/pc/index.js: both engines over one game, so that the very same frame is drawn by each.
 * `window.__engines.use('playcanvas')`; three.js draws on the page's canvas, PlayCanvas on one of its own.
 */
import { Renderer as PlayCanvas } from '/src/pc/index.js?alone';
import { Renderer as Three } from '/src/render/threeRenderer.js';

export class Renderer {
  constructor(options) {
    const engines = { three: new Three(options), playcanvas: new PlayCanvas({ ...options, canvas: document.createElement('canvas') }) };
    let now = engines.three;
    globalThis.__engines = { ...engines, use: (name) => (now = engines[name]) };
    return new Proxy({}, {
      get(_, key) {
        if (key === 'domElement') return options.canvas;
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
}
