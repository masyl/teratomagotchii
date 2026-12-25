/**
 * The whole game in the view `real`, as a player opens it, with three.js and with PlayCanvas: what is loaded, when the first picture stands, and that it goes on.
 *   bun scripts/pc-real/app.mjs [--rounds 3] [--phone]
 */
import { mkdirSync } from 'node:fs';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import { launch } from '../lib/harness.mjs';
import { buildApp, serve } from './build.mjs';

const args = process.argv.slice(2);
const rounds = args.includes('--rounds') ? Number(args[args.indexOf('--rounds') + 1]) : 3;
const isPhone = args.includes('--phone');
// --both: one build with both engines in it, chosen in the address; else a build for each.
const isBoth = args.includes('--both');
if (!args.includes('--no-build')) for (const which of isBoth ? ['both'] : ['three', 'pc']) await buildApp(which);
const pageOf = (which) => (isBoth ? `${site.url}/app-both/?engine=${which === 'pc' ? 'playcanvas' : 'three'}&` : `${site.url}/app-${which}/?`);
mkdirSync('shots/pc-real', { recursive: true });
const site = serve();
const middle = (list) => list.sort((a, b) => a - b)[Math.floor(list.length / 2)];
const game = await launch({ url: `${site.url}/app-${isBoth ? 'both' : 'three'}/`, view: 'real', size: isPhone ? [390, 844] : [1280, 800], phone: isPhone, query: 'quality=light' });
const all = { three: [], pc: [] };
try {
  const { page } = game;
  const cdp = await page.context().newCDPSession(page);
  if (isPhone) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  for (let i = 0; i < rounds; i++) for (const which of i % 2 ? ['pc', 'three'] : ['three', 'pc']) {
    const loaded = new Map();
    const listen = async (response) => { if (/\.(js|css)$/.test(new URL(response.url()).pathname)) loaded.set(response.url(), await response.body().catch(() => Buffer.alloc(0))); };
    page.on('response', listen);
    await page.goto(`${pageOf(which)}view=real&quality=light&fast=1&paused=1`);
    const from = Date.now();
    await page.waitForFunction(() => window.__ttg?.ready);
    const ready = await page.evaluate(() => Promise.resolve(window.__ttg.ready).then(() => performance.now()));
    await page.waitForFunction(() => document.querySelector('.view-real canvas, canvas'), null, { timeout: 60000 });
    const seen = await page.evaluate(() => new Promise((done) => {
      const look = () => {
        const isDrawn = [...document.querySelectorAll('canvas')].some((one) => one.width > 300 && one.isConnected);
        if (isDrawn) requestAnimationFrame(() => done(performance.now()));
        else requestAnimationFrame(look);
      };
      look();
    }));
    page.off('response', listen);
    const engine = await page.evaluate(() => [...document.querySelectorAll('canvas')].map((one) => one.dataset.engine).filter(Boolean).join());
    const sum = (how) => [...loaded.values()].reduce((n, body) => n + how(body), 0) / 1e3;
    const one = { ready, seen, files: loaded.size, raw: sum((b) => b.length), gzip: sum((b) => gzipSync(b, { level: 9 }).length), brotli: sum((b) => brotliCompressSync(b).length) };
    all[which].push(one);
    console.log(which, `[${engine}]`, Object.entries(one).map(([key, n]) => `${key} ${n.toFixed(0)}`).join(', '), Date.now() - from);
    if (i === 0) await page.waitForTimeout(1500), await page.screenshot({ path: `shots/pc-real/app-${isPhone ? 'phone-' : ''}${which}.png` });
  }
} finally {
  await game.close().catch((error) => console.log(error.message.slice(0, 2500)));
  site.close();
}
for (const which of ['three', 'pc']) console.log(which, Object.keys(all[which][0]).map((key) => `${key} ${middle(all[which].map((one) => one[key])).toFixed(0)}`).join(', '));
