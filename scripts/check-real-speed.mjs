#!/usr/bin/env bun
/**
 * How long the view `real` keeps one waiting (docs/REALROOM.md part 2.2). First: twenty changes of place leave nothing on the card, and a picture that was made simpler
 * comes back by itself. With --times instead, by the clock on the wall and so not in the sweep, on a build as the site has it and
 * with nothing kept by the browser: from the address to the first picture, from a press on a place to its picture, and back to the place just left.
 *   bun scripts/check-real-speed.mjs [desk bed …]     --times: how long it takes, instead; with it:
 *     --first: each place as the first one too     --parts: what the time went into     --light: also until the light is as fine as it gets     --size 1280x800
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { serveSite } from './lib/site.mjs';

const has = (one) => process.argv.includes(`--${one}`);
const at = process.argv.indexOf('--size');
const size = (at > 0 ? process.argv[at + 1] : '1280x800').split('x').map(Number);
const chosen = process.argv.slice(2).filter((one, i) => !one.startsWith('--') && i + 2 !== at + 1);
const ids = chosen.length ? chosen : ['desk', 'bed', 'window', 'floor', 'mirror'];
/** s that it may take on a machine that others use too: three times what it takes on a quiet one, or somebody has undone it. */
const MOST = { first: 8, change: 4.5, back: 0.5 };

if (!has('times')) {
  const h = await launch({ view: 'told', withEngine: true, size: [500, 400] });
  try {
    const told = await h.page.evaluate(async () => {
      const { createScene } = await import('/src/views/real/scene.js');
      const live = { Texture: 0, Buffer: 0, Framebuffer: 0, Renderbuffer: 0, VertexArray: 0, Program: 0, Shader: 0 };
      const proto = WebGL2RenderingContext.prototype;
      for (const kind of Object.keys(live)) {
        const [make, free] = [proto[`create${kind}`], proto[`delete${kind}`]];
        proto[`create${kind}`] = function (...a) { live[kind]++; return make.apply(this, a); };
        proto[`delete${kind}`] = function (one) { if (one) live[kind]--; return free.call(this, one); };
      }
      let opened = 0;
      const open = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...a) { if (kind.startsWith('webgl') && !this.dataset.known) opened++, this.dataset.known = 1; return open.call(this, kind, ...a); };
      const wrong = [];
      const none = () => {};
      const scene = createScene({
        box: document.body, first: 'slumps', inside: false, place: 'desk', light: 'lamp', levels: ['light'], vision: 'toma', fast: false, isFixed: true, isUsed: () => true,
        facts: { hour: 22.5, weather: 'fair', date: '2026-12-10T12:00:00', lamp: true, bulb: false, nightstand: true, radio: false, away: [], flags: {} },
        look: { tone: '#e2c4a0', dirt: 0, wet: 0, tangle: 0, tired: 0, asleep: false },
        on: { first: none, still: none, level: none, going: none, bare: () => wrong.push('bare'), poor: () => wrong.push('poor'), lost: (error) => wrong.push(String(error?.stack ?? 'lost')) },
      });
      scene.size(480, 300, 1);
      const there = async (id) => {
        scene.place(id);
        while (scene.now?.place !== id) {
          if (wrong.length) throw new Error(wrong.join());
          await new Promise(requestAnimationFrame);
        }
        for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
      };
      const places = ['desk', 'bed', 'window', 'floor', 'mirror'];
      const after = [];
      for (let i = 0; i <= 20; i++) {
        await there(places[i % 5]);
        // The light gets finer while one looks, and leaves more there: only the same moment can be compared.
        after.push({ ...live });
      }
      // Quickly there and back, before it was made: he is where he was asked to be at last.
      scene.place('bed');
      await new Promise(requestAnimationFrame);
      await there('desk');
      const last = scene.now.place;
      scene.dispose();
      return { after, opened, last, wrong };
    });
    assert.deepEqual(told.wrong, []);
    assert.equal(told.last, 'desk');
    assert.equal(told.opened, 1, `${told.opened} canvases for one view`);
    console.log(`ok   twenty changes: ${JSON.stringify(told.after[10])} after ten, ${JSON.stringify(told.after[20])} after twenty`);
    for (const [kind, n] of Object.entries(told.after[20])) assert(n <= told.after[10][kind] + 1, `${kind}: ${told.after.map((one) => one[kind])}`);
  } finally { await h.close(); }
}

if (!has('times')) {
  // The clock of the pictures is the check's own: a machine that is busy for a while, and then has time again.
  const h = await launch({ view: 'told', withEngine: true, size: [500, 400] });
  try {
    const told = await h.page.evaluate(async () => {
      const { createScene } = await import('/src/views/real/scene.js');
      const next = window.requestAnimationFrame.bind(window);
      let [ms, time] = [16.7, 0];
      const began = [];
      const none = () => {};
      let scene;
      window.requestAnimationFrame = (call) => next(() => call((time += ms)));
      scene = createScene({
        box: document.body, first: 'slumps', inside: false, place: 'floor', light: 'lamp', levels: ['middle', 'light'], vision: 'toma', fast: false, isFixed: false, isUsed: () => true,
        facts: { hour: 22.5, weather: 'fair', date: '2026-12-10T12:00:00', lamp: true, bulb: false, nightstand: true, radio: false, away: [], flags: {} },
        look: { tone: '#e2c4a0', dirt: 0, wet: 0, tangle: 0, tired: 0, asleep: false },
        on: { first: (now) => began.push(now.level), still: none, level: none, going: () => began.push('going'), bare: () => began.push('bare'), room: none, poor: () => began.push('poor'), lost: (error) => began.push(String(error?.stack ?? 'lost')) },
      });
      scene.size(160, 100, 1);
      const until = async (what) => {
        for (let i = 0; i < 9000 && !what(); i++) await new Promise(next);
      };
      await until(() => began.length === 1);
      ms = 33;
      await until(() => began.length === 2);
      ms = 16.7;
      let drawn = 0; // it goes on while the finer one is made
      await until(() => ((drawn = Math.max(drawn, scene.now?.drawn ?? 0)), began.length === 3));
      await until(() => scene.now.fine === 1);
      const out = { began, now: { level: scene.now.level, fine: scene.now.fine, place: scene.now.place }, canvases: document.body.querySelectorAll('canvas:not(.ghost)').length };
      scene.dispose();
      return out;
    });
    assert.deepEqual(told, { began: ['middle', 'light', 'middle'], now: { level: 'middle', fine: 1, place: 'floor' }, canvases: 1 });
    console.log('ok   made simpler while the machine was busy, it is as fine as before when there is time again');
  } finally { await h.close(); }
}

if (!has('times')) {
  // The same clock. Too slow for the room: the simple desk, and the room again later, as index.js asks for it. And level after level: one graphics context lives, no more.
  const h = await launch({ view: 'told', withEngine: true, size: [500, 400] });
  try {
    const told = await h.page.evaluate(async () => {
      const { createScene } = await import('/src/views/real/scene.js');
      const next = window.requestAnimationFrame.bind(window);
      let [ms, time] = [16.7, 0];
      window.requestAnimationFrame = (call) => next(() => call((time += ms)));
      const contexts = new Set();
      const open = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...a) {
        const gl = open.call(this, kind, ...a);
        if (gl && kind.startsWith('webgl')) contexts.add(gl);
        return gl;
      };
      const alive = () => [...contexts].filter((gl) => !gl.isContextLost()).length;
      const none = () => {};
      const run = async (levels, act) => {
        const said = [];
        const scene = createScene({
          box: document.body, first: 'slumps', inside: false, place: 'floor', light: 'lamp', levels, vision: 'toma', fast: false, isFixed: false, isUsed: () => true,
          facts: { hour: 22.5, weather: 'fair', date: '2026-12-10T12:00:00', lamp: true, bulb: false, nightstand: true, radio: false, away: [], flags: {} },
          look: { tone: '#e2c4a0', dirt: 0, wet: 0, tangle: 0, tired: 0, asleep: false },
          on: { first: (now) => said.push(`${now.place ?? 'simple desk'}, ${now.level}`), still: none, level: none, going: none, bare: () => said.push('bare'), room: () => { said.push('room'); scene.place('floor'); }, poor: () => said.push('poor'), lost: (error) => said.push(String(error?.stack ?? 'lost')) },
        });
        scene.size(160, 100, 1);
        const until = async (what) => {
          for (let i = 0; i < 9000 && !what(); i++) await new Promise(next);
          for (let i = 0; i < 60; i++) await new Promise(next); // the old picture has faded
        };
        const out = await act({ scene, said, until });
        scene.dispose();
        return out;
      };
      const state = () => ({ alive: alive(), canvases: document.body.querySelectorAll('canvas').length });
      const desk = await run(['light'], async ({ scene, said, until }) => {
        await until(() => said.length);
        ms = 70;
        await until(() => said.includes('simple desk, light'));
        ms = 16.7;
        await until(() => said.filter((one) => one === 'floor, light').length === 2);
        return { said, place: scene.now.place, ...state() };
      });
      const swings = await run(['middle', 'light'], async ({ scene, said, until }) => {
        const seen = [];
        await until(() => said.length);
        for (let i = 0; i < 4; i++) {
          const n = said.length;
          ms = i % 2 ? 16.7 : 33;
          await until(() => said.length > n);
          seen.push({ level: scene.now.level, ...state(), ...scene.now.card });
        }
        return { said, seen };
      });
      return { desk, swings, opened: contexts.size, left: state() };
    });
    console.log(JSON.stringify(told));
    assert.deepEqual(told.desk, { said: ['floor, light', 'bare', 'simple desk, light', 'room', 'floor, light'], place: 'floor', alive: 1, canvases: 1 });
    assert.deepEqual(told.swings.said, ['floor, middle', 'floor, light', 'floor, middle', 'floor, light', 'floor, middle']);
    for (const one of told.swings.seen) assert.deepEqual([one.alive, one.canvases], [1, 1], JSON.stringify(one));
    assert.deepEqual(told.left, { alive: 0, canvases: 0 });
    console.log('ok   from the simple desk back into the room; four changes of level leave one context, and none when the view goes');
  } finally { await h.close(); }
}

if (has('times')) {
  const site = serveSite();
  /** Until its picture is there → ms on the page's clock. isFine: until its light is as fine as it gets. */
  const there = (h, id, isFine = false) => h.page.evaluate(([want, isFine]) => new Promise((done) => {
    let from = null;
    (function look() {
      const now = window.__ttg?.views[0]?.picture;
      if (now?.place === want && now.drawn > (from ??= now.drawn) && (!isFine || now.isFine)) done(performance.now());
      else requestAnimationFrame(look);
    })();
  }), [id, isFine]);
  const parts = async (h) => (has('parts') ? `\n      ${JSON.stringify(await h.page.evaluate(() => window.__ttg.views[0].picture.took))}` : '');
  const start = async (id) => {
    const h = await launch({ url: site.url, view: 'real', query: `fresh=1&quality=full&scene=${id}`, size, density: 2 });
    const s = (await there(h, id)) / 1000;
    const fine = has('light') ? `, all its light after ${((await there(h, id, true)) / 1000).toFixed(1)} s` : '';
    console.log(`first ${id}: ${s.toFixed(2)} s${fine}${await parts(h)}`);
    if (s > MOST.first) process.exitCode = 1;
    return h;
  };
  try {
    if (has('first')) for (const id of ids.slice(1)) await (await start(id)).close();
    const h = await start(ids[0]);
    try {
      const go = async (id, word, most) => {
        // As one who has looked at it for a moment.
        const drawn = await h.page.evaluate(() => window.__ttg.views[0].picture.drawn);
        await h.page.waitForFunction((n) => window.__ttg.views[0].picture.drawn > n, drawn + 60, { timeout: 60000 });
        const from = await h.page.evaluate((to) => { const t = performance.now(); document.querySelector(`[data-ui="real-place-${to}"]`).click(); return t; }, id);
        const s = ((await there(h, id)) - from) / 1000;
        console.log(`${word} ${id}: ${s.toFixed(2)} s${await parts(h)}`);
        assert(s < most, `${word} ${id} took ${s} s`);
      };
      for (const id of ids.slice(1)) await go(id, 'to', MOST.change);
      if (ids.length > 1) await go(ids.at(-2), 'back to', MOST.back);
    } finally { await h.close(); }
    assert(!process.exitCode, `the first place took more than ${MOST.first} s`);
  } finally { site.close(); }
}
console.log('check-real-speed: ok');
