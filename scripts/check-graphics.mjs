#!/usr/bin/env bun
/**
 * How fine the picture of the view `real` is (docs/BODY.md part 7.5, src/views/real/graphics/): every device begins low, with a canvas no larger than it may be; what a
 * phone lacks is done without; what fails is tried more simply; a start that did not come to its picture makes the next one the lowest of all; and the Graphics screen.
 *   bun scripts/check-graphics.mjs           --part starts|tablet|fails|screen: one of them. --shots: also the sheet of Low, Medium and High, with him, at the desk
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { LOWEST, PRESETS, SWITCHES, askedChoice, choiceFrom, nameOf, ratioOf, specOf, stepsFrom } from '../src/views/real/graphics/settings.js';
import { STRINGS } from '../src/views/real/strings.js';

const only = process.argv.includes('--part') ? process.argv[process.argv.indexOf('--part') + 1] : null;
const ready = async (h) => {
  await h.page.waitForFunction(() => window.__ttg.views[0]?.picture, null, { timeout: 90000 });
  await h.ttg((ttg) => ttg.views[0].settled());
};
const now = (h) => h.ttg((ttg) => ttg.views[0].picture);
const kept = (h) => h.page.evaluate(() => JSON.parse(localStorage.getItem('ttg:real') ?? '{}'));
/** How bright the middle of the picture is, and how much it differs from spot to spot: 0 … 255. */
const looked = async (h, [w, high] = [64, 40]) => h.page.evaluate(async ([one, w, high]) => {
  const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${one}`)).blob());
  const sheet = new OffscreenCanvas(w, high);
  const pen = sheet.getContext('2d');
  pen.drawImage(picture, 0, 0, w, high);
  const all = [...pen.getImageData(0, 0, w, high * 0.75).data].filter((_, i) => i % 4 < 3);
  const mean = all.reduce((sum, v) => sum + v, 0) / all.length;
  return { all, mean, spread: Math.sqrt(all.reduce((sum, v) => sum + (v - mean) ** 2, 0) / all.length) };
}, [(await h.page.screenshot()).toString('base64'), w, high]);
const isPicture = ({ mean, spread }, what) => assert(mean > 25 && mean < 200 && spread > 14, `${what}: brightness ${mean.toFixed(0)}, spread ${spread.toFixed(0)}`);

// ─── Without a page ───
{
  assert.deepEqual(choiceFrom(undefined), PRESETS.low);
  assert.deepEqual(choiceFrom({ ppi: 7, models: 'huge', hair: 1, soft: true }), { ...PRESETS.low, soft: true });
  for (const [name, one] of Object.entries(PRESETS)) assert.equal(nameOf(one), name);
  assert.equal(nameOf({ ...PRESETS.low, blur: true }), 'custom');
  // By itself it goes down only, never to more of anything.
  for (const choice of [...Object.values(PRESETS), { ...PRESETS.low, ppi: 'screen', blur: true, models: 'high' }]) {
    const steps = stepsFrom(choice);
    assert.equal(steps[0].key, specOf(choice).key);
    assert.equal(steps.at(-1).key, specOf(LOWEST).key);
    for (const { choice: one } of steps) for (const name of SWITCHES) assert(!one[name] || choice[name], name);
  }
  assert(ratioOf(1, 1366, 1024, 2) ** 2 * 1366 * 1024 <= 1.3e6);
  assert.equal(ratioOf(2, 390, 844, 3), 2);
  assert.equal(ratioOf('screen', 390, 844, 3), 3);
  const asked = (words) => askedChoice(new URLSearchParams(words), PRESETS.low);
  assert.equal(asked('view=real'), null);
  assert.deepEqual(asked('graphics=high&off=blur,hair&ppi=0.75'), { ...PRESETS.high, blur: false, hair: false, ppi: 0.75 });
  assert.deepEqual(asked('off=all'), { ...PRESETS.low, shadows: false });
  assert.deepEqual(Object.keys(STRINGS.en).sort(), Object.keys(STRINGS.fr).sort());
  console.log('ok   settings: what is kept, asked for by the address, and gone down to');
}

// ─── A desktop ───
if (!only || only === 'starts') {
  const h = await launch({ view: 'real', query: 'fresh=1&fast=1', density: 2 });
  try {
    await ready(h);
    const one = await now(h);
    assert.deepEqual([one.level, one.size, one.place], ['low', [1280, 800], 'desk']);
    isPicture(await looked(h), 'low');
    assert.equal((await kept(h)).start ?? null, null);
    console.log('ok   a desktop begins low, one spot to a CSS px');
    // Every place at this level has shaders of its own.
    for (const place of ['bed', 'window', 'floor', 'mirror']) {
      await h.page.locator(`[data-ui="real-place-${place}"]`).click();
      await h.page.waitForFunction((id) => window.__ttg.views[0].picture?.place === id, place, { timeout: 60000 });
      await h.ttg((ttg) => ttg.views[0].settled());
      assert.equal((await now(h)).level, 'low', place);
      isPicture(await looked(h), place);
    }
    assert.equal((await kept(h)).trouble ?? null, null);
    console.log('ok   and so is each of the other places');
  } finally { await h.close(); }
}

// ─── A tablet that has no whole floats, no worker, and two samples ───
if (!only || only === 'tablet') {
  const h = await launch({ view: 'told', size: [1366, 1024], density: 2, phone: true });
  try {
    await h.page.addInitScript(() => {
      const proto = WebGL2RenderingContext.prototype;
      const ask = proto.getExtension;
      proto.getExtension = function (name) { return ['EXT_color_buffer_float', 'OES_texture_float_linear', 'EXT_float_blend'].includes(name) ? null : ask.call(this, name); };
      window.contexts = [];
      const open = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...a) {
        const gl = open.call(this, kind, ...a);
        if (gl && kind === 'webgl2' && !window.contexts.includes(gl)) {
          window.contexts.push(gl);
          window.most = Math.max(window.most ?? 0, window.contexts.filter((each) => !each.isContextLost()).length);
        }
        return gl;
      };
      window.Worker = class { constructor() { setTimeout(() => this.onerror?.({ message: 'no worker here' })); } postMessage() {} terminate() {} };
    });
    await h.page.evaluate(() => history.replaceState(null, '', '?view=real&fresh=1&fast=1&paused=1'));
    await h.page.reload();
    await h.ready();
    await ready(h);
    const one = await now(h);
    assert(one.size[0] * one.size[1] <= 1.3e6, `${one.size}`);
    assert.deepEqual([one.level, one.place], ['low', 'desk']);
    isPicture(await looked(h), 'half floats alone');
    assert.equal(await h.page.evaluate(() => window.contexts.at(-1).getError()), 0);
    assert.equal(await h.page.evaluate(() => window.most), 1, 'two graphics contexts at a time');
    if (process.argv.includes('--shots')) await h.shot('graphics-tablet');
    console.log(`ok   a tablet with half floats alone and no worker: ${one.size.join(' × ')}, ${one.level}, one graphics context`);
  } finally { await h.close(); }
}

// ─── What fails ───
if (!only || only === 'fails') {
  const h = await launch({ view: 'real', query: 'fresh=1&fast=1&graphics=low', size: [640, 480] });
  try {
    await ready(h);
    const lose = async () => {
      const drawn = await h.page.evaluate(() => {
        document.querySelector('[data-ui="real-picture"] canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
        return new Promise((done) => setTimeout(done));
      });
      return drawn;
    };
    await lose();
    await h.page.waitForFunction(() => window.__ttg.views[0].picture?.level === 'lowest', null, { timeout: 60000 });
    await h.ttg((ttg) => ttg.views[0].settled());
    isPicture(await looked(h), 'lowest');
    await lose();
    await h.page.waitForFunction(() => window.__ttg.views[0].picture && window.__ttg.views[0].picture.place === null, null, { timeout: 60000 });
    await h.ttg((ttg) => ttg.views[0].settled());
    isPicture(await looked(h), 'the simple desk');
    await lose();
    await h.page.waitForSelector('[data-ui="real-again"]:visible');
    assert.match(await h.page.locator('[data-ui="real-why"]').textContent(), /graphics card was lost/);
    await h.page.locator('[data-ui="real-again"]').click();
    await ready(h);
    console.log('ok   lost three times: one level lower, the simple desk, then the words, and it can be asked for again');

    // A page that was ended on the way: the note of the start is still there.
    await h.page.evaluate(() => {
      localStorage.setItem('ttg:real', JSON.stringify({ graphics: { ppi: 2, models: 'high' }, start: 1 }));
      history.replaceState(null, '', '?view=real&fast=1&paused=1');
    });
    await h.page.reload();
    await h.ready();
    await ready(h);
    const one = await now(h);
    assert.deepEqual([one.level, one.size], ['lowest', [320, 240]]);
    assert.match(await h.page.locator('[data-ui="real-note"]').textContent(), /lowest graphics/);
    const record = await kept(h);
    assert.deepEqual([record.start ?? null, record.graphics], [null, LOWEST]);
    console.log('ok   after a start that did not come to its picture: the lowest of all, in words too');
  } finally { await h.close(); }
}
// ─── The Graphics screen, on a phone ───
if (!only || only === 'screen') {
  const h = await launch({ view: 'real', query: 'fresh=1&fast=1&lang=fr', size: [390, 844], phone: true });
  const ui = (name) => h.page.locator(`[data-ui="${name}"]`);
  const made = async () => {
    await h.page.waitForFunction(() => !window.__ttg.views[0].scene.isBusy && !window.__ttg.views[0].scene.now?.isNew, null, { timeout: 60000 });
    await h.ttg((ttg) => ttg.views[0].settled());
  };
  /** A press as with a finger, wherever in the list it is. */
  const press = async (name) => {
    await ui(name).scrollIntoViewIfNeeded();
    await ui(name).tap();
    await made();
  };
  try {
    await ready(h);
    await ui('real-graphics-open').tap();
    const small = await h.page.evaluate(() => [...document.querySelectorAll('[data-ui="real-graphics"] button')].filter((one) => one.getBoundingClientRect().height < 44 || one.scrollWidth > one.clientWidth + 1).map((one) => one.dataset.ui));
    assert.deepEqual(small, []);
    assert.equal(await h.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('.real').scrollWidth <= innerWidth), true);
    /** The picture alone: the list has levers that move too. */
    const seen = async () => {
      const cover = (on) => h.page.evaluate((hide) => document.querySelectorAll('.real > :not(.picture)').forEach((one) => (one.style.opacity = hide ? 0 : '')), on);
      await cover(true);
      const { all } = await looked(h, [390, 844]);
      await cover(false);
      return all;
    };
    let before = await seen();
    // One after the other on, so that all of them are at the end; then the shadows off.
    for (const name of [...SWITCHES.slice(1), 'shadows']) {
      const { key } = await now(h);
      await press(`graphics-${name}`);
      assert.notEqual((await now(h)).key, key, name);
      const after = await seen();
      const apart = before.reduce((sum, v, i) => sum + Math.abs(v - after[i]), 0) / before.length;
      assert(apart > 0.05, `${name} changes nothing (${apart.toFixed(3)})`);
      before = after;
    }
    assert.equal(await ui('graphics-soft').isDisabled(), true);
    console.log('ok   the Graphics screen, with a finger: every switch changes the picture, and all of them on at once are drawn');
    await press('graphics-low-again');
    await press('graphics-ppi-0.75');
    assert.deepEqual((await now(h)).size, [293, 633]);
    assert.match(await ui('real-graphics').textContent(), /Personnalisée/);
    await press('graphics-models-medium');
    await press('graphics-glow');
    const chosen = await now(h);
    assert.equal(chosen.level, 'custom');
    await h.page.evaluate(() => history.replaceState(null, '', '?view=real&fast=1&paused=1'));
    await h.page.reload();
    await h.ready();
    await ready(h);
    const again = await now(h);
    assert.deepEqual([again.key, again.size], [chosen.key, chosen.size]);
    assert.equal((await kept(h)).start ?? null, null);
    console.log('ok   what was chosen is there after a reload');
  } finally { await h.close(); }
}
console.log('check-graphics: ok');
