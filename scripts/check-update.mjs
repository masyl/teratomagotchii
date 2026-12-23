#!/usr/bin/env bun
/**
 * Auto-update (ARCHITECTURE §4) on real builds, served as the live site serves them (lib/site.mjs):
 * a new release reloads an open game once and brings the player back to the same desk; no answer, a
 * broken one, the switch and a site that never gets there do nothing. Shots: shots/update-*.png.
 */
import assert from 'node:assert/strict';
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

  await check('the file is asked for past every cache', async () => {
    const asked = h.page.waitForRequest('**/version.json');
    await g((game) => game.updater.check());
    assert.equal((await (await asked).allHeaders())['cache-control'], 'no-cache');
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
