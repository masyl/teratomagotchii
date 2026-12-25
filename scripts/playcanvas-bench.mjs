#!/usr/bin/env bun
/**
 * three.js against PlayCanvas (ARCHITECTURE §5.1), one after the other in the same run, on a build as a player loads it: how long until the first picture, with shaders that the
 * card has never seen and with known ones, ms a picture (the page's own work, and with the card waited for), calls to the card, and its memory, counted the same way for both.
 *   bun scripts/playcanvas-bench.mjs [--rounds 5] [--views 3d,real] [--sizes wide,phone] [--calls]     --calls: only the calls, by name
 * wide: 1280 × 800. phone: 390 × 844, the processor four times slowed down. The median of the rounds. Run it when nothing else works on the machine.
 */
import { launch } from './lib/harness.mjs';
import { serveSite } from './lib/site.mjs';

const word = (name, other) => (process.argv.includes(`--${name}`) ? process.argv[process.argv.indexOf(`--${name}`) + 1] : other);
const rounds = Number(word('rounds', 5));
const views = word('views', '3d,real').split(',');
const sizes = word('sizes', 'wide,phone').split(',');
const isCalls = process.argv.includes('--calls');
const SIZES = { wide: [1280, 800, 1], phone: [390, 844, 4] };
const QUERY = { '3d': 'mode=right', real: 'view=real&graphics=low&adjusts=0' };
const median = (all) => [...all].sort((a, b) => a - b)[all.length >> 1];

/** In the page, before anything: `bench.how` says what is done there: 'new' shaders, 'count' or 'time'. */
function install() {
  const how = (sessionStorage.getItem('bench') ?? '').split(',');
  const GL = WebGL2RenderingContext;
  const proto = GL.prototype;
  const bench = (window.bench = { frames: [], calls: {}, bytes: 0, isOn: false });
  if (how.includes('new')) {
    const { shaderSource } = proto;
    const own = 1000 + Math.floor(Math.random() * 1e7);
    proto.shaderSource = function (shader, text) {
      const isVertex = this.getShaderParameter(shader, this.SHADER_TYPE) === this.VERTEX_SHADER;
      return shaderSource.call(this, shader, text.replace(/void\s+main\s*\(\s*(void)?\s*\)\s*\{/, (all) => `${all} if (${isVertex ? `gl_VertexID < -${own}` : `gl_FragCoord.x < -${own}.0`}) return;`));
    };
  }
  if (how.includes('count')) {
    // What is on the card: by the calls that make room there.
    const SIZE = { 0x8229: 1, 0x822b: 2, 0x8058: 4, 0x8c43: 4, 0x822d: 2, 0x822f: 4, 0x881a: 8, 0x822e: 4, 0x8230: 8, 0x8814: 16, 0x81a5: 2, 0x81a6: 4, 0x8cac: 4, 0x88f0: 4, 0x8c3a: 4, 0x8051: 3, 0x8056: 2, 0x8d62: 2, 0x1908: 4, 0x1907: 3 };
    const held = new Map();
    const bound = new Map();
    let unit = 0;
    const strange = (bench.strange = new Set());
    const size = (format) => SIZE[format] ?? (strange.add(format.toString(16)), 4);
    const set = (it, part, bytes) => it && (held.get(it) ?? held.set(it, new Map()).get(it)).set(part, bytes);
    const flat = (target) => (target >= 0x8515 && target <= 0x851a ? 0x8513 : target);
    const texture = (target) => bound.get(`${unit} ${flat(target)}`);
    const whole = (levels, w, h, d, f) => Array.from({ length: levels }, (_, i) => Math.max(1, w >> i) * Math.max(1, h >> i) * d * size(f)).reduce((a, b) => a + b, 0);
    const hear = {
      activeTexture: (one) => (unit = one),
      bindTexture: (target, it) => bound.set(`${unit} ${target}`, it),
      bindBuffer: (target, it) => bound.set(target, it),
      bindRenderbuffer: (_, it) => bound.set('render', it),
      bufferData: (target, data) => set(bound.get(target), 0, typeof data === 'number' ? data : data?.byteLength ?? 0),
      texStorage2D: (target, levels, f, w, h) => set(texture(target), 'all', whole(levels, w, h, target === 0x8513 ? 6 : 1, f)),
      texStorage3D: (target, levels, f, w, h, d) => set(texture(target), 'all', whole(levels, w, h, d, f)),
      texImage2D: (target, level, f, ...more) => { const [w, h] = more.length > 3 ? more : [more[2].width, more[2].height]; set(texture(target), `${target} ${level}`, w * h * size(f)); },
      texImage3D: (target, level, f, w, h, d) => set(texture(target), `${level}`, w * h * d * size(f)),
      generateMipmap: (target) => { const all = held.get(texture(target)); if (all && !all.has('all')) all.set('copies', [...all].filter(([part]) => part !== 'copies').reduce((sum, [, v]) => sum + v, 0) / 3); },
      renderbufferStorage: (_, f, w, h) => set(bound.get('render'), 0, w * h * size(f)),
      renderbufferStorageMultisample: (_, n, f, w, h) => set(bound.get('render'), 0, w * h * size(f) * Math.max(1, n)),
      deleteTexture: (it) => held.delete(it), deleteBuffer: (it) => held.delete(it), deleteRenderbuffer: (it) => held.delete(it),
    };
    Object.defineProperty(bench, 'bytes', { get: () => [...held.values()].reduce((sum, parts) => sum + [...parts.values()].reduce((a, b) => a + b, 0), 0) });
    for (const name of Object.getOwnPropertyNames(proto)) {
      const real = Object.getOwnPropertyDescriptor(proto, name).value;
      if (typeof real !== 'function' || name === 'constructor') continue;
      const also = hear[name];
      proto[name] = function (...given) {
        if (bench.isOn) bench.calls[name] = (bench.calls[name] ?? 0) + 1;
        also?.(...given);
        return real.apply(this, given);
      };
    }
  }
  const ask = window.requestAnimationFrame;
  const pixel = new Uint8Array(4);
  window.requestAnimationFrame = (fn) => ask((at) => {
    if (!bench.isOn) return fn(at);
    const from = performance.now();
    fn(at);
    const mine = performance.now() - from;
    if (mine < 0.2) return undefined;
    bench.isOn = false;
    const gl = document.querySelector('canvas[data-engine]:not(.ghost)').getContext('webgl2');
    const before = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, before);
    bench.frames.push([mine, performance.now() - from]);
    bench.isOn = true;
    return undefined;
  });
  // The moment of the first picture.
  const wait = () => {
    if (window.__game ? window.__game.gotchii && window.bench.isReady : window.__ttg?.views?.[0]?.picture) bench.first ??= performance.now();
    else {
      if (window.__game && !bench.isAsked) (bench.isAsked = true), window.__game.ready.then(() => (bench.isReady = true));
      setTimeout(wait, 5);
    }
  };
  wait();
}

const site = serveSite();
const h = await launch({ url: site.url, view: 'told', query: 'fresh=1&lang=en' });
const found = {};
try {
  const { page } = h;
  const card = await page.context().newCDPSession(page);
  await page.addInitScript(install);
  const visit = async (view, engine, how) => {
    await page.evaluate((how) => sessionStorage.setItem('bench', how), how);
    await page.goto(`${site.url}?${QUERY[view]}&fresh=1&lang=en&footsteps=0&mute=1&engine=${engine}`);
    await page.waitForFunction(() => window.bench.first, null, { timeout: 120000 });
    if (view === 'real') await h.ttg((ttg) => ttg.views[0].settled());
    return page.evaluate(() => window.bench.first);
  };
  const frames = async (many) => {
    await page.evaluate(() => { window.bench.frames = []; window.bench.calls = {}; window.bench.isOn = true; });
    await page.waitForFunction((many) => window.bench.frames.length >= many, many, { timeout: 60000 });
    return page.evaluate(() => { window.bench.isOn = false; return { frames: window.bench.frames, calls: window.bench.calls, bytes: window.bench.bytes, strange: [...(window.bench.strange ?? [])] }; });
  };
  for (const size of sizes) {
    const [width, height, slow] = SIZES[size];
    await page.setViewportSize({ width, height });
    await card.send('Emulation.setCPUThrottlingRate', { rate: slow });
    for (const view of views) {
      for (let round = 0; round < (isCalls ? 1 : rounds); round++) for (const engine of round % 2 ? ['playcanvas', 'three'] : ['three', 'playcanvas']) {
        const mine = ((found[`${view}, ${size}`] ??= {})[engine] ??= { new: [], known: [], page: [], all: [] });
        if (!isCalls) {
          mine.new.push(await visit(view, engine, 'new'));
          mine.known.push(await visit(view, engine, ''));
          await frames(20);
          const { frames: all } = await frames(60);
          mine.page.push(median(all.map(([a]) => a)));
          mine.all.push(median(all.map(([, a]) => a)));
        }
        if (round) continue;
        await visit(view, engine, 'count');
        await frames(20);
        const { frames: { length }, calls, bytes, strange } = await frames(30);
        if (strange.length) console.log(`formats of unknown size: ${strange}`);
        Object.assign(mine, { calls: Object.fromEntries(Object.entries(calls).map(([name, n]) => [name, n / length])), mb: bytes / 1e6 });
      }
    }
  }
} finally {
  await h.close();
  site.close();
}
const sum = (calls) => Object.values(calls).reduce((a, b) => a + b, 0);
if (isCalls) {
  for (const [where, by] of Object.entries(found)) {
    console.log(`\n${where}: calls a picture, three.js and PlayCanvas`);
    for (const name of [...new Set(Object.values(by).flatMap(({ calls }) => Object.keys(calls)))].sort((a, b) => (by.playcanvas.calls[b] ?? 0) - (by.playcanvas.calls[a] ?? 0))) {
      const [a, b] = [by.three, by.playcanvas].map(({ calls }) => calls[name] ?? 0);
      if (a > 0.5 || b > 0.5) console.log(`${name.padEnd(30)} ${a.toFixed(1).padStart(8)} ${b.toFixed(1).padStart(8)}`);
    }
    console.log(`${'all'.padEnd(30)} ${sum(by.three.calls).toFixed(1).padStart(8)} ${sum(by.playcanvas.calls).toFixed(1).padStart(8)}   ${by.three.mb.toFixed(1)} and ${by.playcanvas.mb.toFixed(1)} MB`);
  }
} else {
  console.log('\n| Where | Engine | First picture, new shaders, ms | known shaders, ms | A picture: the page, ms | with the card, ms | Calls a picture | Card, MB |\n|---|---|---|---|---|---|---|---|');
  for (const [where, by] of Object.entries(found)) for (const [engine, one] of Object.entries(by)) console.log(`| ${where} | ${engine} | ${median(one.new).toFixed(0)} | ${median(one.known).toFixed(0)} | ${median(one.page).toFixed(2)} | ${median(one.all).toFixed(2)} | ${sum(one.calls).toFixed(0)} | ${one.mb.toFixed(1)} |`);
}
