#!/usr/bin/env bun
/**
 * PlayCanvas beside three.js (ARCHITECTURE §5.1): both draw the very same frame, and only the one that is asked for is loaded.
 *   bun scripts/check-playcanvas.mjs [--whole] [--part pixel,real,choice,sturdy,files]
 * The pixel 3D pixel for pixel, 3D realism to 1 of 255. Run it when a material, a light, a texture or a pass changes. --whole: every place, light, look and way of moving (the sweep).
 * What differs is in shots/playcanvas-<name>.png: three.js, PlayCanvas, and where (black: the same). --shots: all of them.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch } from './lib/harness.mjs';
import { serveSite } from './lib/site.mjs';
import { createCore } from '../src/game/core.js';
import { DESIGNS, SPOTS } from '../src/game/tattoos.js';

const isWhole = process.argv.includes('--whole');
const isShown = process.argv.includes('--shots');
const parts = process.argv.includes('--part') ? process.argv[process.argv.indexOf('--part') + 1].split(',') : ['pixel', 'real', 'choice', 'sturdy', 'files'];
const failed = [];
function check(ok, text) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`);
  if (!ok) failed.push(text);
}
const save = (name, url) => {
  mkdirSync('shots', { recursive: true });
  writeFileSync(`shots/playcanvas-${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
};

/** In the page: how far two pictures { w, h, data } are apart, and a sheet of both. */
function installApart() {
  window.apart = (a, b) => {
    let [differ, most] = [0, 0];
    const where = [];
    const mask = new Uint8ClampedArray(a.data.length);
    for (let i = 0; i < a.data.length; i += 4) {
      const d = Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2]));
      mask.set(d ? [255, 255 - d, 60, 255] : [0, 0, 0, 255], i);
      if (!d) continue;
      differ++;
      most = Math.max(most, d);
      if (where.length < 4) where.push([(i / 4) % a.w, a.h - 1 - Math.floor(i / 4 / a.w)]);
    }
    return { size: `${a.w}x${a.h}`, isSame: a.w === b.w && a.h === b.h, differ, most, where, colours: new Set(new Uint32Array(b.data.buffer)).size, mask };
  };
  window.sheet = (a, b, mask) => {
    const canvas = Object.assign(document.createElement('canvas'), { width: a.w * 3 + 16, height: a.h });
    const pen = canvas.getContext('2d');
    [a.data, b.data, mask].forEach((data, k) => {
      const upright = new ImageData(a.w, a.h);
      for (let y = 0; y < a.h; y++) upright.data.set(data.subarray((a.h - 1 - y) * a.w * 4, (a.h - y) * a.w * 4), y * a.w * 4);
      for (let i = 3; i < upright.data.length; i += 4) upright.data[i] = 255;
      pen.putImageData(upright, k * (a.w + 8), 0);
    });
    return canvas.toDataURL();
  };
}
const inPage = (h, fn) => h.page.evaluate(`(${fn})()`);

const QUERY = 'engine=playcanvas&footsteps=0&fresh=1&lang=en&mode=right&vision=toma';
const first = parts.some((part) => ['pixel', 'real'].includes(part)) && (await launch({ query: QUERY, size: [900, 600] }));
if (first) try {
  const h = first;
  const g = (fn, arg) => h.game(fn, arg);

  if (parts.includes('pixel')) {
    check((await g((game) => game.pipeline.renderer.domElement.dataset.engine)).startsWith('PlayCanvas 2.25'), 'the dev server opens the pixel 3D with engine=playcanvas');
    // From now on by both.
    await h.page.route(/\/src\/pc\/index\.js$/, (route) => route.fulfill({ contentType: 'text/javascript', body: "export * from '/scripts/lib/both-engines.js';" }));
    const open = async (more = '') => {
      await h.page.goto(`${new URL(h.page.url()).origin}/?${QUERY}&paused=1&near=0&${more}`);
      await h.ready();
      await inPage(h, installApart);
      await g((game) => {
        const frame = (name) => {
          window.__engines.use(name);
          game.pipeline.render();
          const gl = window.__engines[name].getContext();
          const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
          const data = new Uint8Array(w * h * 4);
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
          return { w, h, data };
        };
        window.compare = (isShown) => {
          const [a, b] = [frame('three'), frame('playcanvas')];
          const { mask, ...told } = window.apart(a, b);
          return { ...told, ...((isShown || told.differ) && { sheet: window.sheet(a, b, mask) }) };
        };
        window.go = async (id) => {
          const there = game.scenes.goTo(id, { fade: 0 });
          game.time.advance(1);
          await there;
          game.time.advance(1);
        };
        game.time.advance(1);
      });
    };
    const say = (name, { sheet, ...r }, more = '') => {
      if (sheet) save(name, sheet);
      check(r.isSame && r.differ === 0 && r.colours > 3, `${name}${more}: ${r.differ} of ${r.size} pixels differ${r.differ ? `, by ${r.most} at most, at ${JSON.stringify(r.where)}` : ''}; ${r.colours} colours`);
    };
    const compare = async (name, isShown_ = isShown) => say(name, await g((_, isShown) => window.compare(isShown), isShown_));
    /** `act` a frame at a time, compared after each. */
    const moving = async (name, frames, act) => {
      const seen = await g((game, [frames, act]) => {
        const step = new Function('game', 'i', act);
        return Array.from({ length: frames }, (_, i) => (step(game, i), game.time.advance(1 / 60), window.compare()));
      }, [frames, act]);
      say(name, seen.reduce((a, b) => (b.differ > a.differ ? b : a)), `, the worst of ${frames} frames`);
    };
    const go = (id) => g((_, id) => window.go(id), id);

    await open();
    await g((game) => game.pipeline.setRenderer('classic'));
    await compare('desk-classic');
    await g((game) => game.pipeline.setRenderer('stable'));
    await compare('desk', true);
    await g((game) => { const { x, y } = game.debug.screenOf('brush'); game.debug.pointer('move', x, y); game.time.advance(0.5); });
    check((await g((game) => game.pipeline.marked.length)) === 1, 'a hand is over the brush: its outline is there');
    await moving('carrying', isWhole ? 40 : 15, "if (!i) game.debug.pointer('down'); if (i === 8) game.debug.pointer('up'); if (i > 8) game.debug.pointer('move', 450 + 200 * Math.sin(i / 9), 320 + 100 * Math.cos(i / 7));");
    await g((game) => (game.controls.drop('all'), game.time.advance(1)));
    // His vertices change in every frame.
    await g((game) => { const it = game.interactables.get('gotchii'); window.sides = ['left', 'right']; it.heldBy.push(...window.sides); it.onGrab({ sides: window.sides }); });
    await moving('squeezed', isWhole ? 40 : 8, "const it = game.interactables.get('gotchii'); const spread = 1 - Math.min(1, i / 8) * 0.6; it.object3D.position.lerp({ x: 0, y: 14, z: 0 }, 0.2); it.onHeld({ dt: 1 / 60, sides: window.sides, squeeze: Math.min(1, (1 - spread) * 2), spread });");
    await g((game) => { const it = game.interactables.get('gotchii'); it.heldBy.length = 0; it.onRelease({ sides: window.sides, velocity: { x: 0, y: 0, z: 0 } }); game.time.advance(1); });
    const core = createCore({ world: [], random: () => 0.4 });
    core.control('tattoos', { put: { design: Object.keys(core.state().tattoos.have)[0], at: [20, 10], turn: -30 } });
    await g((game, on) => game.gotchii.tattoo(on), core.state().tattoos.on);
    await compare('tattoo');
    await go('mirror');
    await compare('mirror');

    if (isWhole) {
      await go('desk');
      for (const mode of await g((game) => game.vision.modes)) {
        await g((game, mode) => (game.vision.set(mode), game.time.advance(2)), mode);
        await compare(`vision-${mode}`);
      }
      await g((game) => (game.vision.set('toma'), game.time.advance(2)));
      for (const texels of ['texelObjects', 'texelHands', 'texelGotchii']) {
        await g((game, name) => (game.pipeline.stable.set(name, true), game.time.advance(0.1)), texels);
        await compare(texels);
      }
      await g((game) => { for (const name of ['texelObjects', 'texelHands', 'texelGotchii']) game.pipeline.stable.set(name, false); game.near.set(true); game.near.look(); game.time.advance(2); });
      await compare('near');
      await g((game) => (game.near.stepBack(), game.near.set(false), game.time.advance(1)));
      for (const id of await g((game) => game.closeups.ids ?? ['radio'])) {
        await g((game, id) => (game.closeups.open(id), game.time.advance(1)), id);
        await compare(`closeup-${id}`);
        await g((game) => (game.closeups.close({ now: true }), game.time.advance(0.5)));
      }
      await g((game) => (game.grid.set(true), game.time.advance(0.1)));
      await compare('grid');
      await g((game) => (game.grid.set(false), game.time.advance(0.1)));
      const photo = await g(async (game) => {
        const { takePicture } = await import('/src/render/snapshot.js');
        return ['three', 'playcanvas'].map((name) => (window.__engines.use(name), takePicture(game, { matrix: game.camera.matrixWorld.clone(), fov: 56, size: 64 })));
      });
      check(photo[0] === photo[1] && new Set(photo[0]).size > 4, `a photo: the same text of ${photo[0].length} characters`);
      for (const place of ['window', 'bed', 'floor']) {
        await go(place);
        await compare(`night-${place}`);
      }
      await g((game) => (game.room.telly.set(true), game.time.advance(1.5)));
      await moving('telly', 10, '');
      // The flashlight in the hand, him covered, and the shadow of a free hand on the blanket (a picture of its own).
      await g(async (game) => {
        await window.go('bed');
        const tap = (id) => { game.debug.moveTo(id); game.time.advance(0.35); game.debug.click(id); game.time.advance(1.2); };
        for (const light of game.room.lights.names) game.room.lights.set(light, false);
        game.controls.setMode('both');
        tap('blanket');
        tap('gotchii');
        game.controls.setMode('right');
        tap('flashlight');
        document.querySelector('[data-ui="action"]').click();
        game.debug.moveTo([18, 0, 14]);
        game.time.advance(1);
        game.controls.setMode('left');
        game.debug.moveTo([2, 0, 15]);
        game.time.advance(1);
      });
      await compare('flashlight');
      // What a place leaves on the card when Toma goes on: nothing that grows.
      const bytes = await g(async () => {
        const out = [];
        for (let round = 0; round < 3; round++) {
          for (const id of ['bed', 'floor', 'mirror', 'window', 'desk']) await window.go(id), window.compare();
          const { vb, ib, tex } = window.__engines.playcanvas.device._vram;
          out.push(+((vb + ib + tex) / 1e6).toFixed(2));
        }
        return out;
      });
      check(bytes[2] - bytes[1] < 0.5, `memory of the card after each round of the five places, MB: ${bytes.join(', ')}`);
    }

    // By day: the sun with the window's picture, the furniture in its way.
    for (const [name, clock] of isWhole ? [['noon', '2026-12-31T12:20'], ['late', '2026-12-31T15:40']] : [['noon', '2026-12-31T12:20']]) {
      await open(`daylight=1&clock=${clock}`); // the lights put out above are kept, the daylight's switch too
      check(await g((game) => game.room.lights.get('daylight')), `${name}: the daylight comes in`);
      for (const place of isWhole ? ['desk', 'bed', 'mirror', 'window', 'floor'] : ['desk', 'bed']) {
        await go(place);
        await compare(`${name}-${place}`);
      }
    }
    // The card is lost, as a phone does it, and comes back; then the engine is closed whole.
    const lost = await g(async (game) => {
      const { playcanvas } = window.__engines;
      const wait = (name) => new Promise((done) => playcanvas.domElement.addEventListener(name, () => setTimeout(done), { once: true }));
      const gone = wait('webglcontextlost');
      const back = wait('webglcontextrestored');
      playcanvas.forceContextLoss();
      await gone;
      window.__engines.use('playcanvas');
      game.pipeline.render(); // a picture while there is none must not throw
      playcanvas.forceContextRestore();
      await back;
      return window.compare();
    });
    say('lost-and-back', lost);
    const left = await g((game) => {
      const { playcanvas } = window.__engines;
      const { device } = playcanvas;
      const { render } = game.pipeline;
      window.__engines.use('playcanvas');
      window.__ttg.views[0].unmount();
      game.pipeline.resize();
      render.call(game.pipeline); // once more: nothing happens
      return { textures: device.textures.size, targets: device.targets.size, buffers: device.buffers.size, shaders: device.shaders.length, bytes: device._vram.tex + device._vram.vb + device._vram.ib };
    });
    check(Object.values(left).every((n) => n === 0), `the view is closed, its engine leaves nothing: ${JSON.stringify(left)}`);
    if (isWhole) {
      await h.page.setViewportSize({ width: 390, height: 844 });
      await open();
      await compare('phone');
    }
    await h.page.unrouteAll({ behavior: 'wait' });
  }

  if (parts.includes('real')) {
    const WHOLE = 'f'.repeat(SPOTS * SPOTS);
    const tattoos = DESIGNS.slice(0, 3).map((design, i) => ({ id: `t${i + 1}`, kind: 'tattoo', design, at: [-35 + 40 * i, 38 - 14 * (i % 2)], turn: 20 * i, size: 1.5, wear: 0, left: WHOLE }));
    const cases = {
      desk: { tattoos },
      ...(isWhole && {
        medium: { preset: 'medium' }, high: { preset: 'high', place: 'mirror' }, fine: { preset: 'high', place: 'desk', hour: 10, frames: 12 },
        middle: { level: 'middle' }, hair: { body: 'rises', camera: { away: 0.55, turn: 20, rise: 15 } }, mirror: { place: 'mirror', body: 'spreads' },
        window: { place: 'window' }, bed: { place: 'bed' }, floor: { place: 'floor' }, day: { place: 'window', hour: 13, body: 'rises' },
      }),
    };
    // A page without any engine of its own.
    await h.page.goto(`${new URL(h.page.url()).origin}/?view=told&fresh=1&paused=1&lang=en`);
    await h.page.waitForFunction(() => window.__ttg?.ready);
    await h.page.addScriptTag({ type: 'module', url: '/scripts/lib/real-by-both.js' });
    await h.page.waitForFunction(() => window.__draw, null, { timeout: 60000 });
    await inPage(h, installApart);
    for (const [name, given] of Object.entries(cases)) {
      const { sheet, left, names, ...r } = await h.page.evaluate(async ([given, isShown]) => {
        const a = await window.__draw('three', given);
        const b = await window.__draw('playcanvas', given);
        const { mask, ...told } = window.apart(a, b);
        return { ...told, names: [a.name, b.name], wrong: a.broken ?? b.broken ?? (a.error || b.error || null), left: b.left, ...((isShown || told.most > 1) && { sheet: window.sheet(a, b, mask) }) };
      }, [given, isShown || name === 'desk']);
      if (sheet) save(`real-${name}`, sheet);
      check(r.isSame && r.most <= 1 && r.colours > 200 && !r.wrong, `3D realism, ${name}, ${names.join(' and ')}: ${r.most} of 255 apart at most (${r.differ} of ${r.size} pixels)${r.wrong ? `; ${r.wrong}` : ''}`);
      check(Object.values(left).every((n) => n === 0), `closed, it leaves nothing: ${JSON.stringify(left)}`);
    }
  }
} finally {
  await first.close().catch((error) => failed.push(error.message));
}

if (parts.includes('choice')) {
  // As a player finds it, on a phone and in a wide window: the button in the menu of each of the two views, and what it leaves.
  const h = await launch({ query: 'fresh=1&lang=en&mode=right&engine=three', size: [390, 844], phone: true });
  try {
    const { page } = h;
    const ui = (name) => page.locator(`[data-ui="${name}"]`);
    const drawer = () => page.evaluate(() => [...document.querySelectorAll('canvas[data-engine]')].map((canvas) => canvas.dataset.engine).join());
    const visit = async (query) => {
      await page.goto(`${new URL(page.url()).origin}/?${query}`);
      await page.waitForFunction(() => window.__game?.ready || window.__ttg?.views?.[0]?.picture, null, { timeout: 90000 });
      if (await page.evaluate(() => Boolean(window.__game))) await h.ready();
    };
    /** A press loads the page anew. */
    const press = async (name) => {
      await Promise.all([page.waitForEvent('load'), ui(name).tap()]);
      await page.waitForFunction(() => window.__game?.ready || window.__ttg?.views?.[0]?.picture, null, { timeout: 90000 });
      if (await page.evaluate(() => Boolean(window.__game))) await h.ready();
    };
    const isIn = (name) => ui(name).evaluate((node) => { const { left, right, top, bottom } = node.getBoundingClientRect(); return left >= 0 && right <= innerWidth && top >= 0 && bottom <= innerHeight; });
    const openMenu = async () => {
      if (!(await ui('render').isVisible())) await ui('tools').tap();
      await ui('render').tap();
      await ui('render-engine-playcanvas').scrollIntoViewIfNeeded();
    };
    await openMenu();
    check((await isIn('render-engine-three')) && (await isIn('render-engine-playcanvas')), 'the room, 390x844: both engines are in the menu Rendering, in sight');
    await h.shot('playcanvas-choice-3d');
    await press('render-engine-playcanvas');
    check((await drawer()).startsWith('PlayCanvas') && !page.url().includes('engine='), `pressed: drawn by ${await drawer()}, and the address says nothing of it`);
    await visit('view=real&graphics=lowest&lang=fr');
    await h.ttg((ttg) => ttg.views[0].settled());
    check((await drawer()).startsWith('PlayCanvas'), `kept for the other view too: ${await drawer()}`);
    await ui('real-graphics-open').tap();
    await ui('graphics-drawer').scrollIntoViewIfNeeded();
    const words = await ui('graphics-drawer').textContent();
    check(/^Dessiné par PlayCanvas 2/.test(words) && (await ui('graphics-engine-playcanvas').getAttribute('aria-pressed')) === 'true', `the Graphics screen says so: ${words}`);
    await ui('graphics-engine-three').scrollIntoViewIfNeeded();
    await h.shot('playcanvas-choice-real');
    await press('graphics-engine-three');
    check((await drawer()).startsWith('three.js'), `and back: ${await drawer()}`);
    await page.setViewportSize({ width: 1280, height: 800 });
    await visit('mode=right&lang=en');
    check((await drawer()).startsWith('three.js'), 'in the room as well');
    await openMenu();
    check((await isIn('render-engine-three')) && (await isIn('render-engine-playcanvas')), 'the room, 1280x800: in sight');
    await h.shot('playcanvas-choice-wide');
    await page.keyboard.press('KeyH');
    const said = await page.locator('[data-ui="debug"] .note', { hasText: 'Drawn by' }).textContent();
    check(/^Drawn by three\.js/.test(said), `the debug panel says: ${said}`);
  } finally {
    await h.close().catch((error) => failed.push(error.message));
  }
}

if (parts.includes('sturdy')) {
  // Where PlayCanvas cannot draw, three.js does, at once, and it is said; and the card that is taken away and comes back, in the running game.
  const h = await launch({ view: 'told', query: 'fresh=1&lang=en', size: [390, 844], phone: true });
  const { page } = h;
  const ui = (name) => page.locator(`[data-ui="${name}"]`);
  const settled = async () => {
    await page.waitForFunction(() => window.__game?.ready || window.__ttg?.views?.[0]?.picture, null, { timeout: 90000 });
    if (await page.evaluate(() => Boolean(window.__game))) return h.ready();
    return h.ttg((ttg) => ttg.views[0].settled());
  };
  const visit = async (query, wrong = '') => {
    await page.evaluate((wrong) => (sessionStorage.clear(), sessionStorage.setItem('wrong', wrong)), wrong);
    await page.goto(`${new URL(page.url()).origin}/?lang=en&footsteps=0&${query}`);
  };
  /** By three.js, and it is said → what came to the console meanwhile. */
  const fallen = async (name) => {
    await page.waitForFunction(() => [...document.querySelectorAll('canvas[data-engine]')].some((canvas) => canvas.dataset.engine.startsWith('three')), null, { timeout: 90000 });
    await settled();
    const [by, notice, why] = await page.evaluate(() => [[...document.querySelectorAll('canvas[data-engine]:not(.ghost)')].map((canvas) => canvas.dataset.engine).join(), document.querySelector('[data-ui="notice"]')?.textContent, sessionStorage.getItem('ttg:engine-trouble')]);
    const said = h.errors.splice(0).filter((one) => !/Failed to compile|Failed to load|was not compiled|ERR_FAILED|link shader/.test(one));
    check(by.startsWith('three.js') && notice === 'PlayCanvas cannot draw here, so three.js does.' && !said.length, `${name}: drawn by ${by}; "${notice}" (${why?.slice(0, 90)})${said.length ? `; ${said}` : ''}`);
  };
  /** How bright the picture is, and how much it differs from spot to spot: over the hands, which move by themselves. */
  const looks = async () => (await page.evaluate(() => Promise.all([...document.querySelectorAll('canvas[data-engine]')].flatMap((one) => one.getAnimations().map(({ finished }) => finished))).then(() => null)), page.evaluate(async (one) => {
    const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${one}`)).blob());
    const sheet = new OffscreenCanvas(40, 40);
    const pen = sheet.getContext('2d');
    pen.drawImage(picture, 0, 0, 40, 40);
    return [...pen.getImageData(0, 4, 40, 17).data].filter((_, i) => i % 4 < 3);
  }, (await page.screenshot()).toString('base64')));
  const apart = (a, b) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;
  const isDark = (all) => Math.max(...all) < 40;
  try {
    await page.addInitScript(() => {
      const wrong = sessionStorage.getItem('wrong');
      if (wrong === 'start') {
        const real = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (kind, how) { return kind === 'webgl2' && how?.xrCompatible === false ? null : real.call(this, kind, how); };
      }
      if (wrong !== 'shader') return;
      let count = 0;
      const { shaderSource } = WebGL2RenderingContext.prototype;
      WebGL2RenderingContext.prototype.shaderSource = function (shader, text) { return shaderSource.call(this, shader, this.canvas.dataset.engine?.startsWith('PlayCanvas') && ++count === 6 ? `${text}\nbroken;` : text); };
    });
    for (const [view, query] of [['the room', 'mode=right&paused=1'], ['3D realism', 'view=real&graphics=lowest&fast=1']]) {
      for (const wrong of ['start', 'shader']) {
        await visit(`${query}&fresh=1&engine=playcanvas`, wrong);
        await fallen(`${view}, ${wrong === 'start' ? 'it does not start' : 'a shader is not taken'}`);
      }
      await page.route(/\/src\/pc\/index\.js/, (route) => route.abort());
      await visit(`${query}&fresh=1&engine=playcanvas`);
      await fallen(`${view}, its file does not come`);
      await page.unrouteAll({ behavior: 'wait' });
    }
    await h.shot('playcanvas-fell');
    await ui('real-graphics-open').tap();
    check((await ui('graphics-engine-three').getAttribute('aria-pressed')) === 'true' && (await ui('real-graphics').textContent()).includes('PlayCanvas cannot draw here'), 'the Graphics screen says it too');
    await Promise.all([page.waitForEvent('load'), ui('graphics-engine-playcanvas').tap()]);
    await settled();
    check(await page.evaluate(() => document.querySelector('canvas[data-engine]').dataset.engine.startsWith('PlayCanvas') && !document.querySelector('[data-ui="notice"]')), 'asked for again, it is tried again');

    // A start that did not come to its picture: as low as it goes, and after a second one by three.js.
    for (const [start, by] of [[1, 'PlayCanvas'], [2, 'three.js']]) {
      await page.evaluate((start) => (localStorage.setItem('ttg:settings', '{"engine":"playcanvas"}'), localStorage.setItem('ttg:real', JSON.stringify({ start }))), start);
      await visit('view=real&fast=1');
      await settled();
      const now = await h.ttg((ttg) => ttg.views[0].picture);
      check(now.level === 'lowest' && now.engine.startsWith(by) && now.place === 'desk', `3D realism after ${start} starts without a picture: ${now.level}, at the ${now.place}, by ${now.engine}`);
    }

    // The game runs; the page goes out of sight, the card is taken, the page is looked at again.
    const see = (isHidden) => page.evaluate((isHidden) => (Object.defineProperty(document, 'hidden', { configurable: true, get: () => isHidden }), document.dispatchEvent(new Event('visibilitychange')), null), isHidden);
    const lose = (isBack) => page.evaluate((isBack) => {
      const canvas = document.querySelector('canvas[data-engine]');
      const way = (window.way ??= canvas.getContext('webgl2').getExtension('WEBGL_lose_context'));
      return new Promise((done) => (canvas.addEventListener(isBack ? 'webglcontextrestored' : 'webglcontextlost', () => setTimeout(done), { once: true }), isBack ? way.restoreContext() : way.loseContext()));
    }, isBack);
    for (const engine of ['three', 'playcanvas']) {
      const last = [];
      await visit(`mode=right&fresh=1&engine=${engine}`);
      await settled();
      const before = await looks();
      await see(true);
      await lose(false);
      await see(false);
      await lose(true);
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))));
      const after = await looks();
      check(!isDark(after) && apart(before, after) < 6 && !(await h.game((game) => game.debug.errors.length)), `the room by ${engine}: the card was taken while the page was away and is back: ${apart(before, after).toFixed(1)} of 255 apart`);
      // It is turned, as a phone is, and back.
      for (const size of [[844, 390], [390, 844]]) {
        await page.setViewportSize({ width: size[0], height: size[1] });
        await page.waitForFunction(([w, h]) => { const { width, height } = document.querySelector('canvas[data-engine]'); return Math.abs(width / height - w / h) < 0.03; }, size);
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        last.push(await looks());
      }
      check(!last.some(isDark) && apart(before, last[1]) < 6, `turned on its side and back: ${apart(before, last[1]).toFixed(1)} apart`);

      await visit(`view=real&fresh=1&graphics=low&off=all&adjusts=0&engine=${engine}`);
      await settled();
      const level = await h.ttg((ttg) => ttg.views[0].picture.key);
      const first = await looks();
      await see(true);
      await page.evaluate(() => { document.querySelector('canvas[data-engine]').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(); });
      await page.waitForFunction(() => !window.__ttg.views[0].picture);
      await see(false);
      await settled();
      const now = await h.ttg((ttg) => ttg.views[0].picture);
      const again = await looks();
      check(now.key === level && now.place === 'desk' && now.engine.toLowerCase().startsWith(engine) && apart(first, again) < 12, `3D realism by ${engine}: made again as fine as it was, by ${now.engine}: ${apart(first, again).toFixed(1)} apart`);
      await page.setViewportSize({ width: 844, height: 390 });
      await settled();
      const wide = await h.ttg((ttg) => ttg.views[0].picture.size);
      check(wide[0] > wide[1] && !isDark(await looks()), `turned on its side: ${wide.join(' x ')}`);
      await page.setViewportSize({ width: 390, height: 844 });
    }
  } finally {
    await h.close().catch((error) => failed.push(error.message));
  }
}

if (parts.includes('files')) {
  // The build, as a player loads it: one engine or the other, never both.
  const site = serveSite();
  const DRAWS = { three: 'WEBGL_multisampled_render_to_texture', playcanvas: 'PlayCanvas: a buffer keeps its size' };
  const h = await launch({ url: site.url, view: 'told', query: 'fresh=1&lang=en', size: [640, 400] });
  try {
    let asked = new Map();
    h.page.on('response', (response) => /\.js$/.test(new URL(response.url()).pathname) && asked.set(new URL(response.url()).pathname, response));
    const pictures = [];
    for (const view of ['3d', 'real']) for (const engine of ['', 'three', 'playcanvas']) {
      if (view === 'real' && engine === 'three') continue; // as without a word
      asked = new Map();
      await h.page.goto(`${site.url}?view=${view}&fresh=1&fast=1&paused=1&lang=en&quality=light&footsteps=0${engine && `&engine=${engine}`}`);
      await h.page.waitForFunction((view) => (view === 'real' ? window.__ttg?.views?.[0]?.picture?.level : window.__game?.ready), view, { timeout: 90000 });
      const name = await h.page.evaluate(async (view) => {
        if (view === '3d') await window.__game.ready;
        return [...document.querySelectorAll('canvas[data-engine]')].map((canvas) => canvas.dataset.engine).join();
      }, view);
      const holds = Object.fromEntries(await Promise.all(Object.entries(DRAWS).map(async ([one, mark]) => {
        const texts = await Promise.all([...asked.keys()].map(async (path) => (await fetch(new URL(path, site.url))).text()));
        return [one, texts.filter((text) => text.includes(mark)).length];
      })));
      const mine = engine || 'three';
      const other = mine === 'three' ? 'playcanvas' : 'three';
      check(name.toLowerCase().startsWith(mine) && holds[mine] === 1 && holds[other] === 0, `built, ${view}${engine ? `, engine=${engine}` : ''}: drawn by ${name}; of ${asked.size} scripts ${holds.three} with the drawing of three.js, ${holds.playcanvas} with PlayCanvas`);
      if (view === '3d') pictures.push(await h.game((game) => { game.time.advance(1); game.pipeline.render(); return [...game.debug.pixels().data].reduce((a, v) => (a * 31 + v) | 0, 7); }));
    }
    check(new Set(pictures).size === 1, `built, the pixel 3D is the same picture by all: ${pictures.join(', ')}`);
  } finally {
    await h.close().catch((error) => failed.push(error.message));
    site.close();
  }
}
if (failed.length) {
  console.log(`\n${failed.length} failed\n${failed.join('\n').slice(0, 4000)}`);
  process.exit(1);
}
console.log('check-playcanvas: ok');
