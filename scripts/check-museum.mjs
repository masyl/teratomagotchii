#!/usr/bin/env bun
/**
 * The museum (docs/VIEWS.md part 16, museum): every definition of src/objects is in it and draws; the row goes round; the states change what is seen; a thing can be turned, taken, used and put back; and the
 * saved game, which was played before, is the same afterwards. With a real mouse at 1280 × 800 and a finger at 390 × 844. → shots/museum-*.png
 *   --time: also how long a picture takes
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { STRINGS } from '../src/views/museum/strings.js';
import { launch } from './lib/harness.mjs';

async function check(name, fn) {
  const note = await fn();
  console.log(`ok  ${name}${note ? `  ${note}` : ''}`);
}

await check('its words are there in both languages', () => assert.deepEqual(Object.keys(STRINGS.en), Object.keys(STRINGS.fr)));

/** Every record of the saved game and the settings, as text. Read by a connection of its own. */
const saved = (p) =>
  p.page.evaluate(async () => {
    const done = (request) => new Promise((yes, no) => ((request.onsuccess = () => yes(request.result)), (request.onerror = () => no(request.error))));
    const db = await done(indexedDB.open('ttg'));
    const all = await done(db.transaction('state').objectStore('state').getAll());
    db.close();
    return Object.fromEntries([...all.map((record) => [record.key, JSON.stringify(record)]), ['settings', localStorage.getItem('ttg:settings')]]);
  });

for (const size of [[1280, 800], [390, 844]]) {
  const phone = size[0] < size[1];
  const tag = phone ? ' (390x844)' : '';
  const p = await launch({ size, phone, query: 'fresh=1&lang=en' });
  const view = (fn, arg) => p.page.evaluate(({ source, arg }) => (0, eval)(`(${source})`)(window.__ttg.views[0], arg), { source: String(fn), arg });
  const settled = () => view((v) => v.settled().then(() => v.row.middle.exhibit.id));
  const press = (ui) => p.page.locator(`[data-ui="${ui}"]`).click();
  /** What is in the middle of the window, as numbers: the picture of the game there. */
  const picture = async () => Buffer.from(await p.page.screenshot({ clip: phone ? { x: 45, y: 200, width: 300, height: 260 } : { x: 420, y: 90, width: 440, height: 440 } }));
  /** The share of bytes of the picture that are others. */
  const differ = (a, b) => view(async (v, [a, b]) => {
    const [one, two] = await Promise.all([a, b].map(async (png) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
      const pen = new OffscreenCanvas(image.width, image.height).getContext('2d');
      pen.drawImage(image, 0, 0);
      return pen.getImageData(0, 0, image.width, image.height).data;
    }));
    let n = 0;
    for (let i = 0; i < one.length; i += 4) n += Math.abs(one[i] - two[i]) + Math.abs(one[i + 1] - two[i + 1]) + Math.abs(one[i + 2] - two[i + 2]) > 30;
    return n / (one.length / 4);
  }, [a.toString('base64'), b.toString('base64')]);
  try {
    // A game that somebody played: he is wet and hungry, and the sponge is somewhere else.
    let before;
    await check(`a game was played and is kept${tag}`, async () => {
      await p.game((game) => {
        game.link.control('set', 'Sponge is Wet, has Water 3. Jar has Candies 7.');
        const sponge = game.objects.get('sponge');
        game.controls.give(sponge, 'right');
        game.time.advance(0.5);
        game.controls.drop('right', { force: true });
        game.time.advance(2);
      });
      await p.ttg((ttg) => ttg.own.store.save().then(() => null));
      // Opened once more without the museum: a load writes the list of tattoos in its own order. From here on not a letter is another.
      await p.page.goto(`${new URL(p.page.url()).origin}/?view=told&paused=1&lang=en`);
      await p.page.waitForFunction(() => window.__ttg?.ready);
      await p.ttg((ttg) => ttg.ready.then(() => null));
      await p.ttg((ttg) => ttg.own.store.save().then(() => null));
      before = await saved(p);
      assert.match(before.game, /Sponge has Water 3.*Jar has Candies 7/);
      assert(Object.keys(before).length > 3, Object.keys(before).join());
      return Object.keys(before).join(', ');
    });
    const same = async (when) => assert.deepEqual(await saved(p), before, when);

    await p.page.goto(`${new URL(p.page.url()).origin}/?view=museum&paused=1&lang=en`);
    await p.ready();
    await settled();

    if (!phone) {
      await check('every definition in src/objects is in the row, or is named with the reason it is not', async () => {
        const { ids, defined, left, all } = await view((v) => ({ ids: v.exhibits.map(({ id }) => id), defined: [...v.defined.keys()], left: Object.keys(v.leftOut), all: v.game.objects.all.map(({ id }) => id) }));
        // Counted once more without the museum: every `id:` next to a `nameKey:` in the files.
        const written = readdirSync('src/objects').flatMap((file) => [...readFileSync(`src/objects/${file}`, 'utf8').matchAll(/\bid: '([\w-]+)',\s*(?:\/\/.*\s*)?nameKey:/g)].map(([, id]) => id));
        assert(written.length > 20, `${written.length} found in the files`);
        const missing = [...new Set([...defined, ...written, ...all])].filter((id) => !ids.includes(id) && !left.includes(id) && !(id === 'tattoopaper' && ids.includes('tattoo-bat')));
        assert.deepEqual(missing, [], `not in the museum: ${missing.join(', ')}`);
        assert.equal(new Set(ids).size, ids.length);
        return `${ids.length} exhibits`;
      });
      await check('each of them draws, has a size, a file and a place, and none makes an error', async () => {
        const bad = await view(async (v) => {
          const { row, game, exhibits } = v;
          const bad = [];
          for (const { id, name, file, where, object3D } of exhibits) {
            row.go(id, { isAtOnce: true });
            game.time.advance(0.05);
            if (row.middle.exhibit.id !== id) { bad.push(`${id}: ${row.middle.exhibit.id} is there`); continue; }
            const { box, triangles } = row.measure();
            const { a, b } = { a: game.debug.pixels(), b: (object3D.visible = false, game.time.advance(0), game.debug.pixels()) };
            object3D.visible = true;
            const [one, two] = [a, b].map((its) => its.data ?? its);
            let n = 0;
            for (let i = 0; i < one.length; i++) n += one[i] !== two[i];
            if (n < 40) bad.push(`${id}: draws ${n}`);
            if (!triangles || !(box.max.x - box.min.x > 0.5)) bad.push(`${id}: ${triangles} triangles`);
            if (!file || !where.length || name.en.startsWith('object.') || name.fr.startsWith('object.')) bad.push(`${id}: ${file} ${where} ${name.en}`);
          }
          return bad;
        });
        assert.deepEqual(bad, []);
      });
      await check('the row goes round by the keys: before the first is the last, and after it the first', async () => {
        const { first, last } = await view((v) => ({ first: v.exhibits[0].id, last: v.exhibits.at(-1).id }));
        await view((v, id) => void v.row.go(id, { isAtOnce: true }), first);
        await settled();
        await p.page.keyboard.press('ArrowLeft');
        assert.equal(await settled(), last);
        await p.page.keyboard.press('ArrowRight');
        assert.equal(await settled(), first);
        await p.page.keyboard.press('PageDown');
        const next = await settled();
        assert.notEqual(next, first);
        assert.equal(new URL(p.page.url()).searchParams.get('item'), next);
      });
      await check('the wheel goes one on for a notch; the list of themes and the search go where they say', async () => {
        await view((v) => void v.row.go('jar', { isAtOnce: true }));
        await settled();
        await p.page.mouse.move(640, 480);
        await p.page.mouse.wheel(0, 100);
        assert.equal(await settled(), 'candy-1');
        await p.page.locator('[data-ui="museum-search"]').fill('oreiller');
        await press('museum-find-pillow');
        assert.equal(await settled(), 'pillow');
        await p.page.locator('[data-ui="museum-themes"]').selectOption({ label: 'Water tattoos' });
        assert.match(await settled(), /^tattoo-/);
      });
      await check('every state changes what is seen, but for those that are named', async () => {
        // A button of a few hundredths, and what is told by the sound.
        const SMALL = ['controller', 'controller-2', 'mister', 'handfan', 'musicbox', 'flashlight', 'rabbit'];
        const all = await view((v) => v.exhibits.filter(({ states }) => states.length > 1).map(({ id, states }) => [id, states.length]));
        const still = [];
        for (const [id] of all.filter(([id]) => !/-([2-9]|\d\d)$/.test(id))) {
          const n = await view(async (v, id) => {
            const { row, game } = v;
            row.go(id, { isAtOnce: true });
            row.near = 1;
            game.time.advance(1.5);
            const seen = [];
            for (const state of row.middle.exhibit.states.slice(0, 4)) {
              row.be(row.middle, state);
              game.time.advance(0.3);
              const pixels = game.debug.pixels();
              seen.push([...(pixels.data ?? pixels)]);
            }
            return seen.slice(1).map((one, i) => one.reduce((sum, c, at) => sum + (c !== seen[i][at]), 0));
          }, id);
          if (Math.min(...n) < 30 && !SMALL.includes(id)) still.push(`${id}: ${n}`);
        }
        assert.deepEqual(still, []);
        return `${all.length} with states`;
      });
      await same('after looking');
    }

    await check(`a drag on the table slides it, on the thing in the middle it turns that${tag}`, async () => {
      await view((v) => void v.row.go('globe', { isAtOnce: true }));
      await settled();
      const cdp = phone ? await p.page.context().newCDPSession(p.page) : null;
      const drag = async (from, to) => {
        const steps = 8;
        for (let i = 0; i <= steps; i++) {
          const [x, y] = [0, 1].map((k) => from[k] + ((to[k] - from[k]) * i) / steps);
          if (phone) await cdp.send('Input.dispatchTouchEvent', { type: i ? 'touchMove' : 'touchStart', touchPoints: [{ x, y }] });
          else if (i) await p.page.mouse.move(x, y);
          else await (p.page.mouse.move(x, y), p.page.mouse.down());
        }
        await (phone ? cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) : p.page.mouse.up());
      };
      const spot = await view((v) => {
        const at = v.row.middle.exhibit.object3D.position.clone().project(v.game.camera);
        return [((at.x + 1) / 2) * innerWidth, ((1 - at.y) / 2) * innerHeight];
      });
      const [w, h] = size;
      await drag(spot, [spot[0] + 60, spot[1] + 20]);
      assert.deepEqual(await view((v) => [v.row.middle.exhibit.id, v.row.isTurned]), ['globe', true]);
      await settled();
      await p.shot(`museum-turned${phone ? '-phone' : ''}`);
      const table = [w * 0.8, h * (phone ? 0.52 : 0.68)];
      await drag(table, [table[0] - w * 0.45, table[1]]);
      assert.notEqual(await settled(), 'globe');
      assert.equal(await view((v) => v.row.isStill), true);
    });

    await check(`the sponge is taken, dipped in the basin, and is dry again in its place${tag}`, async () => {
      await view((v) => void v.row.go('sponge', { isAtOnce: true }));
      await settled();
      await press('museum-take');
      const held = await view((v) => { v.game.time.advance(1); return v.game.objects.get('sponge').heldBy; });
      assert.equal(held.length, 1);
      await p.shot(`museum-hand${phone ? '-phone' : ''}`);
      const at = await view((v) => {
        const spot = v.game.objects.get('basin').object3D.position.clone().setY(6).project(v.game.camera);
        return [((spot.x + 1) / 2) * innerWidth, ((1 - spot.y) / 2) * innerHeight];
      });
      if (!phone) {
        await p.page.mouse.move(...at, { steps: 6 });
        await view((v) => v.game.time.advance(1.5));
        await p.page.mouse.down();
        await view((v) => v.game.time.advance(1.5));
        assert.equal(await view((v) => Boolean(v.game.objects.get('sponge').flags.wet)), true, 'dipped');
        await p.page.mouse.up();
      }
      await press('museum-take');
      await view((v) => v.game.time.advance(2));
      const now = await view((v) => { const it = v.game.objects.get('sponge'); return { held: it.heldBy.length, x: it.object3D.position.x, hands: v.game.hands.right.mirror.visible }; });
      assert.deepEqual([now.held, now.hands, Math.abs(now.x) < 0.1], [0, false, true], JSON.stringify(now));
    });

    if (!phone) {
      await check('every one that can be taken is in a hand, and goes back', async () => {
        const bad = await view(async (v) => {
          const bad = [];
          for (const { id, canTake } of v.exhibits) {
            if (!canTake || /-(?:[3-9]|\d\d)$/.test(id)) continue;
            v.row.go(id, { isAtOnce: true });
            v.game.time.advance(0.1);
            v.hands(true);
            v.game.time.advance(0.6);
            if (!v.game.objects.list.some((it) => it.heldBy.length) && !v.game.objects.hairTools.current && !v.game.objects.tattooTools.current) bad.push(`${id} not taken`);
            v.hands(false);
            v.game.time.advance(0.8);
            if (!v.row.middle.exhibit.isHere || v.row.isLoose) bad.push(`${id} not back`);
          }
          return bad;
        });
        assert.deepEqual(bad, []);
      });
      await check('lamp and dark are darker than the day', async () => {
        await view((v) => void v.row.go('jar', { isAtOnce: true }));
        await settled();
        const all = {};
        for (const light of ['day', 'lamp', 'dark']) {
          await press(`museum-light-${light}`);
          all[light] = await view((v) => { v.game.time.advance(0.5); const its = v.game.debug.pixels(); const d = its.data ?? its; let n = 0; for (let i = 0; i < d.length; i += 4) n += d[i] + d[i + 1] + d[i + 2]; return Math.round(n / d.length); });
          await p.shot(`museum-${light}`);
        }
        assert(all.day > all.lamp && all.lamp > all.dark, JSON.stringify(all));
        // `light` is a word of the view `real`: left in the address, it would open that one on its bare table.
        const { searchParams } = new URL(p.page.url());
        assert.deepEqual([searchParams.get('lit'), searchParams.has('light')], ['dark', false]);
        await press('museum-light-day');
        return JSON.stringify(all);
      });
    }

    await check(`the same row in 3D realism: what it has draws, what it does not have says so${tag}`, async () => {
      await view((v) => void v.row.go('sponge', { isAtOnce: true }));
      await settled();
      await p.page.evaluate(() => history.replaceState(null, '', `${location.href}&graphics=lowest`));
      await press('museum-real');
      await view((v) => v.realism(true).then(() => null));
      await settled();
      assert.equal(await p.page.locator('[data-ui="museum-real-picture"]').isVisible(), true);
      await p.shot(`museum-real${phone ? '-phone' : ''}`);
      const { bad, missing, n } = await view((v) => {
        const { row, game, real } = v;
        const pen = new OffscreenCanvas(320, 200).getContext('2d', { willReadFrequently: true });
        const seen = () => {
          real.frame();
          pen.drawImage(real.canvas, 0, 0, 320, 200);
          return pen.getImageData(0, 0, 320, 200).data;
        };
        const bad = [];
        const all = v.exhibits.map(({ id }) => id);
        const has = all.filter((id) => real.has(id));
        for (const id of has.filter((id) => !/-([2-9]|\d\d)$/.test(id))) {
          row.go(id, { isAtOnce: true });
          row.near = 1;
          game.time.advance(1.2);
          const { object } = real.world.things.get(id);
          const one = seen();
          object.visible = false;
          const two = seen();
          object.visible = true;
          let n = 0;
          for (let i = 0; i < one.length; i += 4) n += Math.abs(one[i] - two[i]) + Math.abs(one[i + 1] - two[i + 1]) + Math.abs(one[i + 2] - two[i + 2]) > 24;
          if (n < 100) bad.push(`${id}: ${n}`);
        }
        return { bad, missing: all.filter((id) => !real.has(id)), n: has.length };
      });
      assert.deepEqual(bad, []);
      assert(n >= 45, `${n}`);
      await view((v) => void v.row.go('desk-lamp', { isAtOnce: true }));
      await settled();
      assert.match(await p.page.locator('.museum .note').innerText(), /not in 3D realism yet/);
      await press('museum-real');
      assert.equal(await p.page.locator('[data-ui="museum-real-picture"]').isVisible(), false);
      return `${n} have it; not yet: ${missing.map((id) => id.replace(/^tattoo-.*/, 'tattoo-*').replace(/^candy-.*/, 'candy-*')).filter((id, i, all) => all.indexOf(id) === i).join(', ')}`;
    });

    await check(`the saved game is as it was, in the museum and after it${tag}`, async () => {
      await same('in the museum');
      assert.deepEqual(await view((v) => v.game.debug.errors), []);
      await p.page.goto(`${new URL(p.page.url()).origin}/?view=3d&paused=1&lang=en`);
      await p.ready();
      await same('after it');
      assert.equal(await p.ttg((ttg) => JSON.stringify([...ttg.link.state.facts]).includes('museum')), false);
    });

    if (phone) {
      await check('nothing of the panel is out of the window or covers another', async () => {
        await p.page.goto(`${new URL(p.page.url()).origin}/?view=museum&paused=1&lang=fr&item=camera`);
        await p.ready();
        await settled();
        const out = await p.page.evaluate(() => [...document.querySelectorAll('.museum button, .museum select, .museum input')].filter((node) => node.checkVisibility() && !node.closest('.states')).map((node) => [node.dataset.ui, node.getBoundingClientRect()]).filter(([, r]) => r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || r.height < 36).map(([ui]) => ui));
        assert.deepEqual(out, []);
        await p.shot('museum-phone');
      });
    }
    if (process.argv.includes('--time') && !phone) {
      await p.page.goto(`${new URL(p.page.url()).origin}/?view=museum&paused=1`);
      await p.ready();
      await check('how long a picture takes', () => view((v) => {
        const gl = v.game.pipeline.renderer.getContext();
        const all = [];
        for (let i = 0; i < v.exhibits.length; i++) {
          v.row.go(v.exhibits[i].id, { isAtOnce: true });
          v.game.time.advance(0.1);
          const t = performance.now();
          for (let k = 0; k < 5; k++) { v.game.time.advance(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }
          all.push([(performance.now() - t) / 5, v.exhibits[i].id]);
        }
        const by = [...all].sort(([a], [b]) => a - b);
        const f = ([ms, id]) => `${ms.toFixed(1)} ms (${id})`;
        return `median ${f(by[by.length >> 1])}, most ${f(by.at(-1))}`;
      }));
    }
  } finally {
    await p.close();
  }
}
