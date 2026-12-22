#!/usr/bin/env node
/**
 * Headless frame strips of emotes (and other timed motion), for judging timing and readability.
 * The emote clock is frozen (timeScale 0) and each frame is seeked exactly, so strips are repeatable.
 *
 *   node scripts/strip.mjs --emote bye-bye                        # 12 frames, front → shots/strips/bye-bye-pointer-front.png
 *   node scripts/strip.mjs --emote all --views front,three-quarter --pose stop
 *   node scripts/strip.mjs --emote jab-down --times 0,0.27,0.36,0.42,0.49,0.96 --cols 6
 *   node scripts/strip.mjs --emote point-down --reduced            # the reduced-motion poster
 *   node scripts/strip.mjs --frames 8 --step 0.05 --setup "app.setSetting('ragdoll', true)" \
 *     --each "window.dispatchEvent(new PointerEvent('pointermove', { clientX: 400 + 120 * Math.sin(i), clientY: 400 }))"
 *       (no --emote: real time runs --step seconds between frames; --each runs before each frame, with i)
 *
 * Options: --pose, --views, --size (tile, default 480x480), --frames, --times, --cols, --out, --query,
 * --reduced, --hotspot (show the hotspot dot), --setup (JS run once, with app/THREE), --helper.
 * The helping hand is off (helper=0) unless --helper (or a `helper` query): it runs on real time and
 * would wave and travel through the strip. With --helper, its bob is held and each frame waits for it
 * to settle (no reaction playing, its pose still, at rest where it is heading), so emote strips stay
 * repeatable; real-time strips (no --emote) show it as it is.
 * Page errors are printed and make the exit code 1.
 */
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
  const args = { emote: null, pose: 'pointer', views: ['front'], size: '480x480', frames: 12, times: null, cols: 6, out: 'shots/strips', query: '', reduced: false, hotspot: false, helper: false, setup: '', each: '', step: 1 / 30 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--emote') args.emote = next();
    else if (a === '--pose') args.pose = next();
    else if (a === '--view' || a === '--views') args.views = next().split(',');
    else if (a === '--size') args.size = next();
    else if (a === '--frames') args.frames = Number(next());
    else if (a === '--times') args.times = next().split(',').map(Number);
    else if (a === '--cols') args.cols = Number(next());
    else if (a === '--out') args.out = next();
    else if (a === '--query') args.query = next();
    else if (a === '--reduced') args.reduced = true;
    else if (a === '--hotspot') args.hotspot = true;
    else if (a === '--helper') args.helper = true;
    else if (a === '--setup') args.setup = next();
    else if (a === '--each') args.each = next();
    else if (a === '--step') args.step = Number(next());
    else if (a === '--help' || a === '-h') {
      console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0]);
      process.exit(0);
    } else throw new Error(`Unknown argument ${a}`);
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
const [width, height] = args.size.split('x').map(Number);

const server = await createServer({
  root,
  logLevel: 'error',
  cacheDir: join(tmpdir(), `byebye-hands-vite-${process.pid}`),
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { port: 0, host: '127.0.0.1', strictPort: false, hmr: false, fs: { strict: false } },
});
await server.listen();
const base = server.resolvedUrls.local[0];

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });

let problems = 0;
page.on('console', (msg) => {
  if (msg.type() === 'error' || msg.type() === 'warning') {
    if (msg.type() === 'error') problems++;
    console.log(`[page ${msg.type()}] ${msg.text()}`);
  }
});
page.on('pageerror', (err) => {
  problems++;
  console.log(`[page exception] ${err.stack || err.message}`);
});

async function sheet(tiles, cols, file) {
  const rows = Math.ceil(tiles.length / cols);
  const tw = width;
  const th = height + 26;
  const sheetPage = await browser.newPage({ viewport: { width: Math.min(cols, tiles.length) * tw, height: rows * th } });
  await sheetPage.setContent('<body style="margin:0;background:#16141C"><canvas id="c"></canvas></body>');
  await sheetPage.evaluate(
    async ({ items, cols, tw, th }) => {
      const c = document.getElementById('c');
      c.width = Math.min(cols, items.length) * tw;
      c.height = Math.ceil(items.length / cols) * th;
      const g = c.getContext('2d');
      g.fillStyle = '#16141C';
      g.fillRect(0, 0, c.width, c.height);
      for (const [i, it] of items.entries()) {
        const img = new Image();
        img.src = `data:image/png;base64,${it.b64}`;
        await img.decode();
        const x = (i % cols) * tw;
        const y = Math.floor(i / cols) * th;
        g.drawImage(img, x, y + 26);
        g.strokeStyle = '#16141C';
        g.lineWidth = 2;
        g.strokeRect(x + 1, y + 26, tw - 2, th - 26);
        g.fillStyle = '#FFFFFF';
        g.font = '500 14px ui-monospace, monospace';
        g.fillText(it.label, x + 8, y + 18);
      }
    },
    { items: tiles.map((t) => ({ b64: t.buffer.toString('base64'), label: t.label })), cols, tw, th },
  );
  await sheetPage.locator('#c').screenshot({ path: file });
  await sheetPage.close();
  console.log(file);
}

try {
  const query = new URLSearchParams(args.query);
  query.set('pose', args.pose);
  query.set('view', args.views[0]);
  if (!query.has('ui')) query.set('ui', '0');
  if (!query.has('anim')) query.set('anim', '1');
  if (!args.hotspot && !query.has('hotspot')) query.set('hotspot', '0');
  if (!query.has('helper')) query.set('helper', args.helper ? '1' : '0');
  await page.goto(`${base}?${query}`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });
  await page.evaluate(() => {
    const helper = window.__app.helpingHand;
    if (helper) helper.bob = false;
  });
  const outDir = resolve(root, args.out);
  mkdirSync(outDir, { recursive: true });

  const emotes = args.emote === 'all' ? await page.evaluate(() => window.__app.emotes.map((e) => e.id)) : args.emote ? args.emote.split(',') : [null];
  for (const emote of emotes) {
    for (const view of args.views) {
      const tiles = [];
      const info = await page.evaluate(
        async ({ emote, view, pose, setup, reduced }) => {
          const app = window.__app;
          app.emoteController.clear();
          app.emoteController.timeScale = 1;
          app.setView(view, { resetTiles: true }); // the same small views whatever was shot before
          await app.setPose(pose, { animate: false });
          if (setup) new Function('app', 'THREE', setup)(app, app.THREE);
          await app.whenSettled();
          if (!emote) return { duration: 0 };
          const def = app.emotes.find((e) => e.id === emote);
          app.emoteController.timeScale = 0;
          app.playEmote(emote, { reduced });
          await app.whenSettled();
          return { duration: reduced ? (def.reduced?.hold ?? 0.8) : def.duration, poster: def.poster };
        },
        { emote, view, pose: args.pose, setup: args.setup, reduced: args.reduced },
      );
      const times = args.times ?? Array.from({ length: args.frames }, (_, i) => (emote ? (info.duration * i) / (args.frames - 1) : i * args.step));
      for (const [i, t] of times.entries()) {
        await page.evaluate(
          async ({ emote, t, i, each, step }) => {
            const app = window.__app;
            if (each) new Function('app', 'THREE', 'i', 't', each)(app, app.THREE, i, t);
            if (emote) app.emoteController.seek(t);
            else if (i > 0) await new Promise((r) => setTimeout(r, step * 1000));
            app.requestRender();
            await app.whenSettled();
            // The helping hand (--helper) runs on real time: an emote frame waits for it to come to rest.
            const helper = app.helpingHand;
            if (emote && helper?.visible) {
              const raf = () => new Promise((r) => requestAnimationFrame(r));
              for (let k = 0; k < 600 && !helper.settled; k++) await raf();
              await raf();
            }
          },
          { emote, t, i, each: args.each, step: args.step },
        );
        const buffer = await page.screenshot();
        tiles.push({ buffer, label: `${emote ?? 'frame'} · ${t.toFixed(2)} s` });
      }
      const name = `${emote ?? 'frames'}-${args.pose}-${view}${args.reduced ? '-reduced' : ''}.png`;
      await sheet(tiles, args.cols, join(outDir, name));
    }
  }
} finally {
  await browser.close();
  await server.close();
}
if (problems) {
  console.log(`${problems} page error(s)`);
  process.exitCode = 1;
}
