#!/usr/bin/env bun
/**
 * How fine the picture of the view `real` is (docs/BODY.md part 7.5, src/views/real/graphics/): every device begins low, with a canvas no larger than it may be; what a
 * phone lacks is done without; what fails is tried more simply; a start that did not come to its picture makes the next one the lowest of all; and the Graphics screen.
 *   bun scripts/check-graphics.mjs           --part weight|first|starts|tablet|fails|screen: one of them. --bench: what each switch costs, ms a picture at
 *   1280 × 800, and what the presets weigh. --shots: also the sheet of Low, Medium and High, with him, at the desk
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { serveSite } from './lib/site.mjs';
import { LOWEST, PRESETS, SWITCHES, askedChoice, choiceFrom, nameOf, ratioOf, specOf, stepsFrom } from '../src/views/real/graphics/settings.js';
import { STRINGS } from '../src/views/real/strings.js';
import { MOST } from '../src/views/real/world/weight.js';

/** So many shaders at most before the first picture at Low. */
const SHADERS = 85;
/** Draws of a whole picture at Low: what was asked for, and what no place may go over (docs/REALROOM.md part 3.6); before the mirror with what he sees in it. */
const DRAWS = [40, 105, 200];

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
  // A tablet gets no more spots than it has room for.
  assert(ratioOf('screen', 1366, 1024, 2, true) ** 2 * 1366 * 1024 <= 6e6 && ratioOf(1, 1366, 1024, 2, true) === ratioOf(1, 1366, 1024, 2));
  const asked = (words) => askedChoice(new URLSearchParams(words), PRESETS.low);
  assert.equal(asked('view=real'), null);
  assert.deepEqual(asked('graphics=high&off=blur,hair&ppi=0.75'), { ...PRESETS.high, blur: false, hair: false, ppi: 0.75 });
  assert.deepEqual(asked('off=all'), { ...PRESETS.low, shadows: false });
  assert.deepEqual(Object.keys(STRINGS.en).sort(), Object.keys(STRINGS.fr).sort());
  console.log('ok   settings: what is kept, asked for by the address, and gone down to');
}

if (process.argv.includes('--bench')) {
  const h = await launch({ view: 'told', withEngine: true, size: [1280, 800] });
  try {
    const told = await h.page.evaluate(async () => {
      const [{ PRESETS, SWITCHES, specOf }, { createWorld, placeOf }, { createBody }, { FIRST }, { weave }, { webOf }, { createSkin }, { createParts }, { createHair }] = await Promise.all(['graphics/settings.js', 'world/index.js', '../../body/index.js', '../../body/first/index.js', 'weave.js', 'common.js', 'skin/index.js', 'parts/index.js', 'hair/index.js'].map((one) => import(new URL(one, `${location.origin}/src/views/real/`).pathname)));
      const body = createBody(FIRST.slumps);
      const places = { desk: await placeOf('desk'), mirror: await placeOf('mirror') };
      const look = { tone: '#e2c4a0', dirt: 0.2, wet: 0, tangle: 0.2, tired: 0, flush: 0, gaze: [0, 0], asleep: false };
      const make = async (choice, scale = 1, place = places.desk) => {
        const { level, own } = specOf(choice);
        const { segments, hairs } = level;
        const [mesh, hair] = ['mesh', 'hair'].map((what) => weave({ what, recipe: FIRST.slumps, inside: false, web: webOf(level), nodes: segments + 1, hairs }));
        const from = performance.now();
        const world = createWorld({ place, level, own, body, mesh, seeds: { hair }, makers: [createSkin, createParts, createHair], look, state: { hour: 22.5, weather: 'fair', lamp: true, bulb: false, nightstand: false, radio: false, marks: {}, flags: {} } });
        world.size(1280, 800, scale);
        await world.load({ pause: () => new Promise((r) => setTimeout(r)), whole: true });
        await world.settle();
        const by = world.bytes();
        return { world, loaded: performance.now() - from, mb: Object.values(by).reduce((a, b) => a + b, 0) / 1e6, skin: mesh.indices ? mesh.indices.length / 3 : mesh.index?.length / 3 };
      };
      const pixel = new Uint8Array(4);
      /** ms of one of 24 pictures, one straight after the other, the card waited for at the end: with a pause between them it would clock itself down. */
      const time = ({ world }) => {
        const { gl } = world.gpu;
        world.renderer.info.autoReset = false;
        const from = performance.now();
        for (let i = 0; i < 24; i++) {
          world.pose({ breath: (i % 10) / 10 });
          world.renderer.info.reset();
          world.frame(1 / 60, { labours: 0 });
        }
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        return (performance.now() - from) / 24;
      };
      const least = async (it) => Math.min(...Array.from({ length: 8 }, () => time(it)).slice(2));
      const end = ({ world }) => (world.dispose(), world.renderer.forceContextLoss());
      const out = {};
      // One graphics context at a time: two of them slow each other down. Three rounds, and the least of each: what else the card has to do only adds to it.
      for (const base of ['low', 'high']) {
        const kinds = { '': PRESETS[base], ...Object.fromEntries(SWITCHES.map((name) => [name, { ...PRESETS[base], [name]: !PRESETS[base][name] }])) };
        const found = {};
        const more = {};
        const least_ = async (choice, place) => {
          const it = await make(choice, 1, place);
          const ms = await least(it);
          end(it);
          return [ms, it.loaded, it.mb];
        };
        for (let round = 0; round < 4; round++) for (const [name, choice] of Object.entries(kinds).sort(() => (round % 2 ? -1 : 1))) {
          const [ms, loaded, mb] = await least_(choice);
          (found[name] ??= []).push(ms);
          (more[name] ??= []).push([loaded, mb]);
        }
        const whole = Math.min(...found['']);
        for (const name of SWITCHES) {
          const other = Math.min(...found[name]);
          (out[name] ??= []).push([PRESETS[base][name] ? whole - other : other - whole, whole, [...found[name]].sort((a, b) => a - b)[1] - other, ...[0, 1].map((i) => { const [a, b] = ['', name].map((one) => Math.min(...more[one].map((all_) => all_[i]))); return PRESETS[base][name] ? a - b : b - a; })]);
        }
        // What the mirror costs is seen where it hangs.
        const at = { true: [], false: [] };
        for (let round = 0; round < 3; round++) for (const mirror of [true, false]) at[mirror].push((await least_({ ...PRESETS[base], mirror }, places.mirror))[0]);
        (out['mirror, at the mirror'] ??= []).push([Math.min(...at.true) - Math.min(...at.false), Math.min(...at.true), 0, 0, 0]);
      }
      const presets = {};
      for (const [name, one] of Object.entries(PRESETS)) {
        const it = await make(one, one.ppi);
        presets[name] = { ms: await least(it), drawn: it.world.renderer.info.render.triangles, place: it.world.triangles(), skin: it.skin, bytes: it.world.bytes() };
        end(it);
      }
      return { out, presets };
    });
    for (const [name, [low, high]] of Object.entries(told.out)) console.log(`${name.padEnd(8)} ${[['Low', low], ['High', high]].map(([where, [more, whole, apart, loads, mb]]) => `at ${where} ${more.toFixed(1)} ms (of ${whole.toFixed(1)}, ± ${apart.toFixed(1)}), ${mb.toFixed(0)} MB, loads ${(loads / 1000).toFixed(1)} s longer`).join(', ')}`);
    for (const [name, one] of Object.entries(told.presets)) console.log(name, JSON.stringify(one));
  } finally { await h.close(); }
  process.exit(0);
}
// ─── How much stands in each place, with every shape of him ───
if (!only || only === 'weight') {
  const h = await launch({ view: 'told', withEngine: true, size: [640, 400] });
  try {
    const told = await h.page.evaluate(async () => {
      const [{ PRESETS, specOf }, { createWorld, placeOf }, { createBody }, { SHAPES }, { weave }, { webOf }, { MAKERS }] = await Promise.all(['graphics/settings.js', 'world/index.js', '../../body/index.js', '../../body/first/index.js', 'weave.js', 'common.js', 'him.js'].map((one) => import(new URL(one, `${location.origin}/src/views/real/`).pathname)));
      const { level, own } = specOf(PRESETS.low);
      const look = { tone: '#e2c4a0', dirt: 0.2, wet: 0, tangle: 0.2, tired: 0, flush: 0, gaze: [0, 0], asleep: false };
      const men = Object.entries(SHAPES).flatMap(([name, recipe]) => [false, true].map((inside) => {
        const [mesh, hair] = ['mesh', 'hair'].map((what) => weave({ what, recipe, inside, web: webOf(level), nodes: level.segments + 1, hairs: level.hairs }));
        return { name: inside ? `${name}, inside out` : name, body: createBody(recipe, { inside }), mesh, seeds: { hair } };
      }));
      const out = [];
      for (const id of ['desk', 'bed', 'window', 'floor', 'mirror']) {
        const world = createWorld({ place: await placeOf(id), level, own, body: men[0].body, mesh: men[0].mesh, seeds: men[0].seeds, makers: MAKERS, look, state: { hour: 22.5, weather: 'fair', lamp: true, bulb: false, nightstand: false, radio: false, marks: {}, flags: {} } });
        world.size(640, 400, 1);
        const took = await world.load({ whole: true });
        const { info } = world.renderer;
        info.autoReset = false;
        const calm = () => { for (let i = 0; i < 3; i++) info.reset(), world.frame(1 / 60, { labours: 0 }); return info.render.calls; };
        const one = { id, draws: calm(), drawn: info.render.triangles, programs: info.programs.length, ms: took.all, shapes: {} };
        const { room, place } = world.triangles();
        for (const { name, ...who } of men) {
          world.house.wear(who.body, who.mesh, who.seeds);
          one.shapes[name] = room + place + world.triangles().him;
          one.draws = Math.max(one.draws, calm());
        }
        out.push({ ...one, room, place });
        world.dispose();
        world.renderer.forceContextLoss();
      }
      return out;
    });
    const over = told.flatMap(({ id, shapes }) => Object.entries(shapes).filter(([, n]) => n > MOST).map(([name, n]) => `${id} with ${name}: ${n - MOST} too many`));
    for (const { id, room, place, shapes, draws, programs } of told) console.log(`     ${id.padEnd(7)} room ${room}, things ${place}, whole ${Math.min(...Object.values(shapes))} to ${Math.max(...Object.values(shapes))} triangles, ${draws} draws at most (${draws - DRAWS[0]} over ${DRAWS[0]}), ${programs} programs`);
    assert.deepEqual(told.filter(({ id, draws }) => draws > DRAWS[id === 'mirror' ? 2 : 1]).map(({ id, draws }) => `${id}: ${draws} draws`), []);
    assert.deepEqual(over, []);
    console.log(`ok   at Low every place with every shape of him has at most ${MOST} triangles`);
  } finally { await h.close(); }
}
// ─── The first visit: no shader is known to the machine ───
if (!only || only === 'first') {
  const site = serveSite();
  const h = await launch({ view: 'told', url: site.url });
  try {
    await h.page.addInitScript(() => {
      const { shaderSource, linkProgram } = WebGL2RenderingContext.prototype;
      // Each address has shaders of its own, the same ones when it is asked for again.
      const seed = (sessionStorage[location.search] ??= 1000 + Math.floor(Math.random() * 1e8));
      window.links = 0;
      Object.assign(WebGL2RenderingContext.prototype, {
        linkProgram(one) { window.links++; return linkProgram.call(this, one); },
        // The same picture, by a text that nobody has seen.
        shaderSource(one, text) {
          const isLight = this.getShaderParameter(one, this.SHADER_TYPE) === this.FRAGMENT_SHADER;
          return shaderSource.call(this, one, text.replace(/void main\(\) ?\{/, (all) => `${all} if (${isLight ? `gl_FragCoord.x < -${seed}.0) discard` : `gl_VertexID == -${seed}) return`};`));
        },
      });
      const look = () => {
        const shown = window.__ttg?.views?.[0]?.picture && !document.querySelector('[data-ui="real-picture"]')?.hasAttribute('data-waits');
        if (shown) window.first = { programs: window.links, left: window.__ttg.views[0].picture.took.drawn[1] };
        else requestAnimationFrame(look);
      };
      look();
    });
    const at = (place) => `${site.url}?view=real&fresh=1&graphics=low&scene=${place}&engine=${process.env.TTG_ENGINE ?? 'three'}`;
    for (const place of ['desk', 'window', 'mirror']) {
      await h.page.goto(at(place));
      await h.page.waitForFunction(() => window.first, null, { timeout: 120000 });
      const { programs, left } = await h.page.evaluate(() => window.first);
      await h.page.waitForFunction(() => window.__ttg.views[0].picture.isWhole, null, { timeout: 120000 });
      const all = await h.page.evaluate(() => window.links);
      console.log(`     ${place.padEnd(7)} ${programs} shaders before the first picture, ${left} materials get their own after it, ${all} shaders in all`);
      assert.ok(programs <= SHADERS, `${place}: ${programs} shaders before the first picture, ${SHADERS} at most`);
      assert.ok(left > 0 && all > programs, `${place}: what is not needed at first comes after it`);
    }
    // The same ones once more: now it knows them.
    await h.page.goto(at('desk'));
    await h.page.waitForFunction(() => window.first, null, { timeout: 120000 });
    assert.equal(await h.page.evaluate(() => window.first.left), 0, 'the second time everything is there from the first picture on');
    console.log(`ok   on a machine that knows none of them a place at Low is there after at most ${SHADERS} shaders, and has the rest after it`);
  } finally { await h.close().finally(() => site.close()); }
}
// ─── A desktop ───
if (!only || only === 'starts') {
  const h = await launch({ view: 'real', asPlayer: true, query: 'fresh=1&fast=1', density: 2 });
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

if (!only || only === 'starts') {
  // By day, without a shadow map to tell it, the sun comes in by the window alone, and the eye is right for him.
  const h = await launch({ view: 'real', query: 'fresh=1&fast=1&scene=bed', size: [640, 400], deviceTime: '2026-12-23T11:00' });
  try {
    await ready(h);
    assert.equal((await now(h)).level, 'lowest');
    const { mean } = await looked(h);
    assert(mean > 90, `the bed by day: ${mean.toFixed(0)}`);
    console.log('ok   the lowest of all by day');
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
  const h = await launch({ view: 'real', asPlayer: true, query: 'fresh=1&fast=1&lang=fr', size: [390, 844], phone: true });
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
