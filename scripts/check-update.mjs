#!/usr/bin/env bun
/**
 * Auto-update (ARCHITECTURE §4) on real builds, served as the live site serves them (lib/site.mjs):
 * a new release reloads an open game once, past every cache, and brings the player back to the same desk; a stroke is never
 * broken off by it; no answer, a broken one, the switch and a site that never gets there do nothing. Shots: shots/update-*.png.
 *   --whole   with what is held in a pane, which takes ten seconds (the sweep after a release does it, ARCHITECTURE §2)
 */
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config.js';
import { launch } from './lib/harness.mjs';
import { serveSite } from './lib/site.mjs';

const site = serveSite();
let h;
let loads = 0;
async function check(name, fn) {
  const note = await fn();
  console.log(`ok  ${name}${note ? `  ${JSON.stringify(note)}` : ''}`);
}
const g = (fn, arg) => h.game(fn, arg);
const ready = async () => {
  await h.page.waitForFunction(() => window.__game?.ready);
  await g((game) => game.ready.then(() => null));
};
const running = () => g((game) => game.updater.version);
const notice = () => h.page.locator('[data-ui="updating"]');
/** Wait for the page to load again after `act`, then for the game. */
async function reloadAfter(act) {
  const loaded = h.page.waitForEvent('load', { timeout: 10000 });
  await act();
  await loaded;
  await ready();
}
/** Ask now; nothing may come of it. (The notice shows at once, the reload follows it.) */
async function stays(why) {
  const before = loads;
  await g((game) => game.updater.check());
  assert.equal(await notice().textContent(), '', why);
  assert.equal(loads, before, why);
}
const desk = () =>
  g((game) => {
    const { gotchii, objects, lamp, sound } = game.state();
    const round = (list) => list.map((v) => +v.toFixed(2));
    return { care: round(Object.values(gotchii.care)), wet: +gotchii.wet.toFixed(2), at: round(gotchii.position), flipped: gotchii.flipped, lamp, volume: sound.volume, things: objects.map(({ id, position, flags }) => ({ id, at: round(position), flags })) };
  });

try {
  h = await launch({ url: site.url, query: 'mode=right' });
  h.page.on('load', () => loads++);

  await check('the bundle carries the version of the file next to it', async () => {
    assert.equal(await running(), site.version);
    assert.match(site.version, /^[0-9a-f]{7,}-\d{4}-\d\d-\d\dT[\d:.]+Z$/);
    await stays('the same version');
    return site.version;
  });

  // What came to the site, not what the browser says of it: that leaves headers out while a page is listened in on.
  await check('the file is asked for past every cache', async () => {
    site.asked.length = 0;
    await g((game) => game.updater.check());
    assert.deepEqual(site.asked.map((headers) => headers['cache-control']), ['no-cache']);
  });

  await check('the browser and a cache on the way keep the old file: the open game finds the new one, and reloads once', async () => {
    const old = await running();
    site.isKept = true;
    const kept = () => h.page.evaluate(async () => (await (await fetch('version.json')).json()).version);
    const onTheWay = async () => (await (await fetch(`${site.url}version.json`)).json()).version;
    // (The browser asks once whether the file it has from before is still good.)
    await h.page.evaluate(() => fetch('version.json', { cache: 'reload' }).then((r) => r.text()));
    const next = site.release();
    assert.deepEqual([await kept(), await onTheWay()], [old, old], 'both have the old one still');
    const count = loads;
    await reloadAfter(() => g((game) => void game.updater.check()));
    assert.equal(await running(), next);
    assert.equal(await kept(), old, 'the browser still has the old one');
    await stays('up to date, past the old file');
    await stays('up to date, past the old file');
    assert.equal(loads, count + 1);
    site.isKept = false;
  });

  await check('no answer, or not a version, changes nothing', async () => {
    const text = JSON.stringify({ version: site.version });
    for (const broken of [null, '', '{"version":', '{}', 'null', '{"version":7}', '{"version":""}']) {
      site.setVersionFile(broken);
      await stays(String(broken));
    }
    site.setVersionFile('{"version":"other"}');
    await h.page.route('**/version.json', (route) => route.abort());
    await stays('no network');
    await h.page.unroute('**/version.json');
    site.setVersionFile(text);
    // Chrome itself reports the failed request; the game adds nothing.
    assert(h.errors.every((e) => e.includes('ERR_FAILED')), h.errors.join('\n'));
    assert.deepEqual(await g((game) => game.debug.errors), []);
    h.errors.length = 0;
  });

  await check('a new release: a notice, one reload, the same desk on the new version', async () => {
    await g((game) => {
      game.gotchii.setCare({ hunger: 0.4, dirt: 0.6, tangle: 0.2, fatigue: 0.7, wet: 0.3 });
      game.interactables.get('gotchii').object3D.position.set(3, 6, 1);
      game.gotchii.flip(true);
      for (const [target, tap] of [['sponge', true], ['basin', true], [[-9, 0, 3], false]]) {
        game.debug.moveTo(target);
        game.time.advance(0.5);
        if (tap) game.debug.click(target);
        game.time.advance(0.6);
      }
      game.controls.drop('all');
      game.time.advance(3);
      game.scenes.setLamp(false);
      game.sound.setVolume(0.3);
    });
    const [before, old] = [await desk(), await running()];
    assert(before.flipped && !before.lamp && before.things[0].flags.wet, JSON.stringify(before));
    const next = site.release();
    assert.notEqual(next, old);
    const count = loads;
    await reloadAfter(async () => {
      await g((game) => void game.updater.check());
      await h.page.waitForFunction(() => document.querySelector('[data-ui="updating"]').textContent);
      assert.equal(await notice().textContent(), 'Updating…');
      await h.shot('update-notice');
    });
    assert.equal(await running(), next, 'the new bundle runs');
    assert.deepEqual(await desk(), before);
    await stays('up to date');
    await h.shot('update-after');
    assert.equal(loads, count + 1);
  });

  await check('a stroke is never broken off, nor one that begins under the notice: then one reload, and all of it is kept', async () => {
    await h.page.goto(`${site.url}?paused=1&mode=right&fresh=1`);
    await ready();
    await g((game) => {
      game.gotchii.setCare({ hunger: 0.4, dirt: 1, tangle: 0.2, fatigue: 0.2, wet: 0 });
      for (const target of ['sponge', 'basin']) {
        game.debug.moveTo(target);
        game.time.advance(0.5);
        game.debug.click(target);
        game.time.advance(1);
      }
    });
    const him = () => g((game) => ({ care: Object.values(game.gotchii.care).map((v) => +v.toFixed(3)), held: game.controls.state().holding, wet: game.objects.get('sponge').flags.wet, flipped: game.gotchii.flipped }));
    const { x, y } = await g((game) => game.debug.screenOf('gotchii'));
    /** Rubs him with the mouse, down already, for longer than a hand at rest and the notice take together. */
    const rub = async () => {
      const { rest, notice: shown } = await g((game) => game.config.update);
      const until = performance.now() + rest + shown + 500;
      for (let i = 0; performance.now() < until; i++) {
        await h.page.mouse.move(x + Math.sin(i) * 40, y + Math.cos(i) * 12);
        // Little of it in the game, so that he is not clean before the end.
        if (i < 12) await g((game) => void game.time.advance(1 / 30));
      }
    };
    /** Lifts the hand → how he is once what it did has come to its end. */
    const lift = async () => {
      await h.page.mouse.up();
      await g((game) => void game.time.advance(1.5));
      return him();
    };
    const start = await him();
    assert(Object.values(start.held).includes('sponge') && start.wet, JSON.stringify(start));
    const old = await running();
    const count = loads;
    await h.page.mouse.move(x, y);
    await h.page.mouse.down();
    const next = site.release();
    await g((game) => void game.updater.check());
    await rub();
    assert.deepEqual([await notice().textContent(), loads, await running()], ['', count, old], 'the stroke goes on');
    const first = await lift();
    await h.page.waitForFunction(() => document.querySelector('[data-ui="updating"]').textContent);
    await h.page.mouse.move(x, y);
    await h.page.mouse.down();
    await rub();
    assert.deepEqual([loads, await running()], [count, old], 'the second stroke goes on under the notice');
    let end;
    await reloadAfter(async () => (end = await lift()));
    const dirt = [start, first, end].map(({ care }) => care[1]);
    assert(dirt[0] > dirt[1] && dirt[1] > dirt[2] && dirt[2] > 0, `each stroke washed him: ${dirt}`);
    assert.equal(await running(), next);
    const { care, ...rest } = await him();
    // The game counts in hundredths: what of a stroke is less than one is nowhere yet.
    assert(care.every((v, i) => Math.abs(v - end.care[i]) < 0.01), JSON.stringify([care, end.care]));
    assert.deepEqual({ ...rest, care: end.care }, end);
    await stays('up to date');
    assert.equal(loads, count + 1);
    return { dirt, held: end.held };
  });

  await check('the same while the game runs by itself: what the hand did shows after the reload', async () => {
    // The harness's address has the clock stopped; a player's has not.
    await h.page.goto(`${site.url}?mode=right`);
    await ready();
    await g((game) => game.gotchii.setCare({ dirt: 1, wet: 0 }));
    const { x, y } = await g((game) => game.debug.screenOf('gotchii'));
    if ((await g((game) => game.controls.state().holding.right)) !== 'sponge' || !(await g((game) => game.objects.get('sponge').flags.wet))) throw new Error('no wet sponge in the hand');
    const next = site.release();
    await h.page.mouse.move(x, y);
    await h.page.mouse.down();
    await g((game) => void game.updater.check());
    let dirt = 1;
    for (let i = 0; dirt > 0.6; i++) {
      assert(i < 2000, `he does not get clean: ${dirt}`);
      await h.page.mouse.move(x + Math.sin(i / 3) * 40, y);
      dirt = await g((game) => game.gotchii.care.dirt);
    }
    await reloadAfter(() => h.page.mouse.up());
    const after = await g((game) => [game.updater.version, game.gotchii.care.dirt]);
    // A last bit of a wash, 15 % of one, is not counted (src/views/three/desk.js); he gets a little dirtier by himself.
    assert(after[0] === next && after[1] < dirt + 0.05, JSON.stringify([dirt, after]));
    return { dirt, after: after[1] };
  });

  if (process.argv.includes('--whole')) await check('a press or a key that is held in a pane is waited for too', async () => {
    await h.page.goto(`${site.url}?paused=1&view=told,top`);
    await h.ttg((ttg) => ttg.ready.then(() => null));
    const ask = () => h.ttg((ttg) => void ttg.own.updater.check());
    const holds = async (down, up) => {
      await down();
      const count = loads;
      const next = site.release();
      const asked = site.asked.length;
      await ask();
      // Longer than a hand at rest and the notice take together.
      await h.page.evaluate(({ rest, notice }) => new Promise((done) => setTimeout(done, rest + notice + 500)), CONFIG.update);
      assert.deepEqual([site.asked.length > asked, loads], [true, count]);
      const loaded = h.page.waitForEvent('load', { timeout: 10000 });
      await up();
      await loaded;
      await h.page.waitForFunction(() => window.__ttg?.ready);
      await h.ttg((ttg) => ttg.ready.then(() => null));
      assert.equal(await h.ttg((ttg) => ttg.own.updater.version), next);
    };
    await h.page.mouse.move(960, 400);
    await holds(() => h.page.mouse.down(), () => h.page.mouse.up());
    await h.page.frames()[2].evaluate(() => window.focus());
    await holds(() => h.page.keyboard.down('Shift'), () => h.page.keyboard.up('Shift'));
    await h.page.goto(`${site.url}?paused=1&mode=right&view=3d`);
    await ready();
  });

  await check('it asks by itself: every 30 s, and when the tab shows again', async () => {
    await h.page.addInitScript(() => {
      const real = window.setInterval;
      window.timers = [];
      window.setInterval = (fn, ms) => (window.timers.push({ fn, ms }), real(fn, ms));
    });
    await h.page.reload();
    await ready();
    let next = site.release();
    await reloadAfter(() => g(() => void window.timers.find(({ ms }) => ms === 30000).fn()));
    assert.equal(await running(), next);
    next = site.release();
    await reloadAfter(() => g(() => void document.dispatchEvent(new Event('visibilitychange'))));
    assert.equal(await running(), next);
  });

  await check('a site that says another version than it serves: one reload, no more', async () => {
    const now = site.version;
    site.setVersionFile('{"version":"never-there"}');
    await reloadAfter(() => g((game) => void game.updater.check()));
    assert.equal(await running(), now);
    await stays('tried already');
    await stays('tried already');
    // The next one is tried again.
    const next = site.release();
    await reloadAfter(() => g((game) => void game.updater.check()));
    assert.equal(await running(), next);
  });

  await check('off by the switch, which is remembered, or by update=0', async () => {
    const button = h.page.locator('[data-ui="auto-update"]');
    await h.page.keyboard.press('h');
    await button.click();
    await h.page.waitForSelector('[data-ui="auto-update"][aria-pressed="false"]');
    await button.scrollIntoViewIfNeeded();
    await h.shot('update-panel');
    assert(await g(() => document.activeElement === document.body), 'no focus is left on it');
    const old = await running();
    const next = site.release();
    await stays('off');
    await h.page.reload(); // by hand: the new version, and still off
    await ready();
    assert.deepEqual(await g((game) => [game.updater.version, game.updater.on]), [next, false]);
    assert.notEqual(next, old);
    const last = site.release();
    await stays('off');
    await h.page.keyboard.press('h');
    await reloadAfter(() => button.click()); // on again: it asks at once
    assert.deepEqual(await g((game) => [game.updater.version, game.updater.on]), [last, true]);
    // Something is half done, a tattoo that is on its way onto him: the hand at rest is not enough.
    const own = await g((game) => Object.keys(game.link.state.tattoos.have)[0]);
    await h.page.goto(`${site.url}?paused=1&mode=right&tattoo=${own}`);
    await ready();
    assert.deepEqual([await h.ttg((ttg) => ttg.views[0].midway), await g((game) => game.tattooing.now?.step)], [true, 'lay']);
    await h.page.keyboard.press('h'); // (nobody has played on this page yet, and then nothing is waited for)
    site.release();
    const { rest, notice: shown } = await g((game) => game.config.update);
    const before = loads;
    await g((game) => void game.updater.check());
    await h.page.waitForTimeout(rest + shown + 500);
    assert.deepEqual([loads, await notice().textContent()], [before, ''], 'it waits');
    // It goes back into its pocket.
    await reloadAfter(() => g((game) => (game.controls.drop('all', { force: true }), game.time.advance(0.5), null)));
    await h.page.goto(`${site.url}?paused=1&update=0`);
    await ready();
    site.release();
    await stays('update=0');
    await h.page.goto(`${site.url}?paused=1`);
    await ready();
    assert.equal(await g((game) => game.updater.on), true, 'the address is not stored');
  });
} finally {
  site.close();
  await h?.close();
}
console.log('check-update ok');
