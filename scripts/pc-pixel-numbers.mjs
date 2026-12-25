#!/usr/bin/env bun
/**
 * What the pixel view costs with each engine: three.js as players have it, and PlayCanvas (bench/pc-pixel). Turn by turn in one browser, so both meet the
 * same load; medians. Bytes as sent (brotli), the time to the first picture, a frame on the CPU and with the card waited for, draw calls, memory.
 *   bun scripts/pc-pixel-numbers.mjs [rounds]
 */
import { launch } from './lib/harness.mjs';
import { serveTrial } from './lib/pcSite.mjs';

const rounds = Number(process.argv[2] ?? 5);
const today = serveTrial({ today: true });
const trial = serveTrial();
const ENGINES = { three: [today, ''], threeLean: [trial, ''], playcanvas: [trial, '&engine=pc'] };
const h = await launch({ url: today.url, query: 'footsteps=0&fresh=1&mode=right' });
const { page } = h;
const cdp = await page.context().newCDPSession(page);
const median = (list) => list.toSorted((a, b) => a - b)[list.length >> 1];
const kb = (n) => +(n / 1000).toFixed(1);

/** Notes when the first picture is on the canvas (the card waited for), then gets out of the way. */
await page.addInitScript(() => {
  const P = WebGL2RenderingContext.prototype;
  const { bindFramebuffer, drawArrays, drawElements } = P;
  const on = new WeakMap();
  P.bindFramebuffer = function (kind, buffer) { on.set(this, buffer); return bindFramebuffer.call(this, kind, buffer); };
  const first = (draw) => function (...args) {
    draw.apply(this, args);
    if (on.get(this)) return;
    this.readPixels(0, 0, 1, 1, this.RGBA, this.UNSIGNED_BYTE, new Uint8Array(4));
    window.__firstPicture = performance.now();
    Object.assign(P, { bindFramebuffer, drawArrays, drawElements });
  };
  Object.assign(P, { drawArrays: first(drawArrays), drawElements: first(drawElements) });
});

const frames = () => h.game((game) => {
  const gl = game.pipeline.renderer.getContext();
  const one = new Uint8Array(4);
  const [cpu, both] = [[], []];
  for (let i = 0; i < 50; i++) {
    game.time.advance(1 / 60);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one);
    const t = performance.now();
    game.pipeline.render();
    const sent = performance.now();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one);
    if (i < 10) continue;
    cpu.push(sent - t);
    both.push(performance.now() - t);
  }
  const P = WebGL2RenderingContext.prototype;
  const names = Object.getOwnPropertyNames(P).filter((name) => typeof Object.getOwnPropertyDescriptor(P, name).value === 'function');
  const kept = names.map((name) => [name, P[name]]);
  let [calls, draws] = [0, 0];
  for (const [name, own] of kept) P[name] = function (...args) { calls++; if (name.startsWith('draw')) draws++; return own.apply(this, args); };
  game.pipeline.render();
  for (const [name, own] of kept) P[name] = own;
  const mid = (list) => list.sort((a, b) => a - b)[list.length >> 1];
  return { cpu: mid(cpu), card: mid(both), draws, calls, vram: game.pipeline.renderer.device?._vram };
});

const out = {};
const put = (where, engine, values) => {
  for (const [key, value] of Object.entries(values)) (((out[where] ??= {})[key] ??= {})[engine] ??= []).push(value);
};
try {
  for (const [where, size, slow] of [['1280x800', [1280, 800], 1], ['390x844, CPU 4x slower', [390, 844], 4]]) {
    await page.setViewportSize({ width: size[0], height: size[1] });
    for (let round = 0; round < rounds; round++) {
      for (const [engine, [site, more]] of Object.entries(ENGINES)) {
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
        // As a player opens it.
        site.sent.length = 0;
        await page.goto(`${site.url}?fresh=1&mode=right${more}`);
        await page.waitForFunction(() => window.__firstPicture, null, { timeout: 60000 });
        const js = [...new Set(site.sent)];
        const sum = (kind) => js.reduce((n, path) => n + site.bytes(path === '/' ? 'index.html' : path)[kind], 0);
        put(where, engine, { 'first picture, s': (await page.evaluate(() => window.__firstPicture)) / 1000, 'loaded by then, KB brotli': kb(sum('brotli')), 'KB gzip': kb(sum('gzip')), 'KB raw': kb(sum('raw')), files: js.length });
        // Frame by frame.
        await page.goto(`${site.url}?fresh=1&mode=right&footsteps=0&paused=1${more}`);
        await h.ready();
        for (const near of [false, true]) {
          await h.game((game, near) => {
            game.near.set(near);
            if (near) game.near.look();
            game.time.advance(2);
          }, near);
          const { cpu, card, draws, calls, vram } = await frames();
          put(`${where}${near ? ', near' : ''}`, engine, { 'CPU of a frame, ms': cpu, 'with the card, ms': card, 'draw calls': draws, 'calls to WebGL': calls });
          if (!near && vram) put(where, engine, { 'vram, MB': (vram.vb + vram.ib + vram.tex) / 1e6 });
        }
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
        await cdp.send('HeapProfiler.collectGarbage');
        const { usedSize } = await cdp.send('Runtime.getHeapUsage');
        put(where, engine, { 'JS heap, MB': usedSize / 1e6 });
      }
    }
  }
  for (const [where, rows] of Object.entries(out)) {
    console.log(`\n${where}`);
    for (const [what, by] of Object.entries(rows)) console.log(`  ${what.padEnd(28)}${Object.keys(ENGINES).map((e) => `${e} ${by[e] ? `${+median(by[e]).toFixed(2)} (${[Math.min(...by[e]), Math.max(...by[e])].map((n) => +n.toFixed(2)).join('–')})` : '-'}`.padEnd(38)).join('')}`);
  }
} finally {
  await h.close().catch((err) => console.log(err.message.slice(0, 2000)));
  today.close();
  trial.close();
}
