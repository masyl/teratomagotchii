/**
 * Loads the game in headless Chrome on its own Vite server (a free port) or from a given address, for smoke.mjs and the
 * packages' check-<key>.mjs scripts. Several tracks run checks at once: a launch waits while the
 * machine is over 80 % CPU or under 20 % free memory (80 % used) (ten minutes at most), and a check script runs
 * its browsers one after another, not side by side. ARCHITECTURE §2.
 *
 * TTG_RENDERER=classic (or stable) in the environment makes that the game's default renderer for the whole run, reloads included;
 * a renderer in the address still wins. TTG_ENGINE=playcanvas does the same for the engine of both 3D views (ARCHITECTURE §5.1). TTG_BODY=shared: the shared
 * body in the pixel 3D (gotchii/model.js). On the dev server only.
 *
 * The device's clock in the page starts at DEVICE_TIME, at every load: at night no daylight comes into the room (ARCHITECTURE §10.1), so
 * a check sees the same light at any hour of the day.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const READY_TIMEOUT = 30000;
/** Local time. */
const DEVICE_TIME = '2026-12-23T22:30:00';
const BUSY = 0.8;
const LOW_MEMORY = 20;
const BUSY_WAIT = 600000;

/** The share of all cores in use, measured over 300 ms. */
async function cpuUse() {
  const read = () => cpus().reduce((sum, { times: t }) => ({ idle: sum.idle + t.idle, all: sum.all + t.user + t.nice + t.sys + t.irq + t.idle }), { idle: 0, all: 0 });
  const a = read();
  await new Promise((r) => setTimeout(r, 300));
  const b = read();
  return b.all > a.all ? 1 - (b.idle - a.idle) / (b.all - a.all) : 0;
}

/** The system's free memory in percent (macOS memory_pressure), or 100 when it cannot be read. */
function memoryFree() {
  try {
    const m = /free percentage:\s*(\d+)%/.exec(execFileSync('memory_pressure', { encoding: 'utf8', timeout: 5000 }));
    return m ? Number(m[1]) : 100;
  } catch {
    return 100;
  }
}

/**
 * Several tracks run their checks on this workstation at once. A launch is held back while the
 * machine is over 80 % CPU or under 20 % free memory (80 % used), ten minutes at most: a check always runs in
 * the end. The gate reads the machine, it does not count browsers.
 */
async function waitForQuietMachine() {
  const start = Date.now();
  let said = false;
  while (Date.now() - start < BUSY_WAIT) {
    const use = await cpuUse();
    const free = memoryFree();
    if (use <= BUSY && free >= LOW_MEMORY) return;
    if (!said) console.log(`[harness] machine at ${Math.round(use * 100)} % CPU, ${free} % memory free: waiting for under ${BUSY * 100} % CPU and over ${LOW_MEMORY} % free (ten minutes at most)`);
    said = true;
    await new Promise((r) => setTimeout(r, 1500 + (process.pid % 7) * 300));
  }
}

/**
 * @param {object} [options]
 * @param {string[]} [options.only] load these packages for real and stub all others (none: all real)
 * @param {string[]} [options.stub] stub these packages
 * @param {string} [options.query] more URL parameters, "k=v&k=v"
 * @param {[number, number]} [options.size] CSS px
 * @param {string} [options.deviceTime] what the device's clock says when the browser starts, local time
 * @param {boolean | string[]} [options.places] the desk with two places that only the checks have (lib/places.js), or those of them that are named; dev server only
 * @param {boolean} [options.phone] a touch screen: fingers instead of a mouse, no hover, as on a phone's browser
 * @param {boolean} [options.near] the near view (src/near) as a player has it. Without it, it is off: the checks point at places of the wide view.
 * @param {string} [options.view] the views to show, "told" or "top,lcd" (docs/VIEWS.md part 8): waits for them instead of the 3D game
 * @param {number} [options.density] device pixels to a CSS px
 * @param {boolean} [options.asPlayer] the view `real` begins as for a player. Without it, and when `query` says nothing of how fine it is, it is at its lowest: half the spots, nothing costly.
 * @param {boolean} [options.withEngine] three.js, or what TTG_ENGINE says, is loaded (src/render/engine.js), for a check that makes a stage or a room by itself in a page that shows none
 * @param {string} [options.url] load the game from here (lib/site.mjs) instead of a dev server of its own
 * @returns {Promise<{ page, errors: string[], game(fn, arg), ttg(fn, arg), ready(), shot(name), close() }>}
 *   game(fn, arg): runs `fn(game, arg)` in the page (it sees nothing of the caller's scope) and
 *   returns its JSON value; ttg(fn, arg): the same with `window.__ttg`; ready(): waits as the launch does, after a reload. close(): always stops everything, then throws if there were errors.
 */
export async function launch({ only = [], stub = [], query = '', size = [1280, 800], deviceTime = DEVICE_TIME, places = false, phone = false, near = false, view, url, density = 1, asPlayer = false, withEngine = false } = {}) {
  const cacheDir = join(tmpdir(), `ttg-vite-${process.pid}`);
  let server;
  let browser;
  await waitForQuietMachine();
  const stop = async () => {
    await browser?.close();
    await server?.close();
    rmSync(cacheDir, { recursive: true, force: true });
  };
  try {
    if (!url) {
      server = await createServer({
        root,
        logLevel: 'error',
        cacheDir,
        optimizeDeps: { noDiscovery: true, include: [] },
        server: { port: 0, host: '127.0.0.1', strictPort: false, hmr: false },
      });
      await server.listen();
      url = server.resolvedUrls.local[0];
    }
    browser = await chromium.launch({
      channel: 'chrome',
      headless: true,
      args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
    });
    const page = await browser.newPage({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: density, hasTouch: phone, isMobile: phone });

    await page.addInitScript((ahead) => {
      const Device = Date;
      globalThis.Date = class Date extends Device {
        constructor(...args) {
          super(...(args.length ? args : [Device.now() + ahead]));
        }
        static now() {
          return Device.now() + ahead;
        }
      };
    }, new Date(deviceTime).getTime() - Date.now());

    // In the place of the game's own list, at every load.
    if (places) await page.route('**/src/scene/defs/index.js*', (route) => route.fulfill({ contentType: 'text/javascript', body: `import { DEFS as all } from '/scripts/lib/places.js'; export const DEFS = all.filter(({ id }) => ${JSON.stringify(places === true ? null : places)}?.includes(id) ?? true);` }));

    const { TTG_RENDERER: renderer, TTG_ENGINE: engine, TTG_BODY: model } = process.env;
    // Only what the dev server serves: a build has no such file, and a page that is listened in on hides some headers.
    if (server && (renderer || engine || model || (!near && !process.env.TTG_NEAR))) {
      await page.route('**/src/core/settings.js*', async (route) => {
        // Whole: a pane, or a reload, asks whether what the browser has is still good, and the answer to that has no text.
        const { 'if-none-match': known, ...headers } = route.request().headers();
        const response = await route.fetch({ headers });
        const body = await response.text();
        const line = /renderer: ["']\w+["']/;
        if (!line.test(body)) throw new Error('TTG_RENDERER: core/settings.js has no default renderer');
        if (engine && !/engine: ["']\w+["']/.test(body)) throw new Error('TTG_ENGINE: core/settings.js has no default engine');
        const own = (renderer ? body.replace(line, `renderer: '${renderer}'`) : body).replace(...(engine ? [/engine: ["']\w+["']/, `engine: '${engine}'`] : ['', ''])).replace(...(model ? [/body: ["']own["']/, `body: '${model}'`] : ['', '']));
        await route.fulfill({ response, body: near || process.env.TTG_NEAR ? own : own.replace(/\bnear: true/, 'near: false') });
      });
    }

    const errors = [];
    page.on('console', (msg) => {
      // A check that is asked to run by an engine is not to pass by the other one.
      if (msg.type() === 'error' || (engine && msg.text().includes('PlayCanvas cannot draw here'))) errors.push(msg.text());
      else if (msg.type() === 'warning') console.log(`[page warning] ${msg.text()}`);
    });
    page.on('pageerror', (err) => errors.push(err.stack || err.message));

    const params = new URLSearchParams(query);
    params.set('paused', '1');
    if (view) params.set('view', view);
    if (view?.includes('real') && !asPlayer && !['quality', 'graphics', 'ppi', 'models', 'textures', 'on', 'off'].some((word) => params.has(word))) params.set('graphics', 'lowest');
    if (only.length) params.set('only', only.join(','));
    if (stub.length) params.set('stub', stub.join(','));
    await page.goto(`${url}?${params}`);
    /** What the page is waited for. */
    const name = view && view !== '3d' ? '__ttg' : '__game';
    const ready = async () => {
      try {
        await page.waitForFunction((key) => window[key]?.ready, name, { timeout: READY_TIMEOUT });
        await page.evaluate(
          ([key, ms]) => Promise.race([window[key].ready, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]).then(() => {}),
          [name, READY_TIMEOUT],
        );
      } catch (err) {
        throw new Error([`The game did not start: ${err.message}`, ...errors].join('\n'));
      }
    };
    await ready();
    if (withEngine) await page.evaluate(async (asked) => void (await (await import('/src/render/engine.js')).useEngine(asked)), process.env.TTG_ENGINE ?? 'three');

    const loaded = await page.evaluate(() => window.__game?.loaded ?? {});
    for (const key of only) {
      if (loaded[key] !== 'real') throw new Error([`Package "${key}" is ${loaded[key] ?? 'unknown'}, not real`, ...errors].join('\n'));
    }

    return {
      page,
      errors,
      ready,
      ttg: (fn, arg) => page.evaluate(({ source, arg }) => (0, eval)(`(${source})`)(window.__ttg, arg), { source: String(fn), arg }),
      game: (fn, arg) => page.evaluate(({ source, arg }) => (0, eval)(`(${source})`)(window.__game, arg), { source: String(fn), arg }),
      async shot(name) {
        const path = join(root, 'shots', `${name}.png`);
        mkdirSync(dirname(path), { recursive: true });
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        await page.screenshot({ path });
        return path;
      },
      async close() {
        await stop();
        if (errors.length) throw new Error(`${errors.length} page error(s):\n${errors.join('\n')}`);
      },
    };
  } catch (err) {
    await stop();
    throw err;
  }
}
