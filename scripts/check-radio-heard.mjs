#!/usr/bin/env bun
/**
 * The music of the desk radio in the views that have no sound package of their own (docs/VIEWS.md part 8), at 1280 × 800 and 390 × 844: it is loaded when
 * it is first to be heard and without three.js, it follows the radio, its station and the settings, waits for a gesture, and beside the 3D only one of the two
 * plays. Measured on the output: nobody listens here.
 */
import assert from 'node:assert/strict';
import { VIEWS } from '../src/views/index.js';
import { act, frameOf } from './lib/drive.mjs';
import { launch } from './lib/harness.mjs';

let count = 0;
async function check(name, fn) {
  const note = await fn();
  count += 1;
  console.log(`ok  ${name}${note ? `  ${note}` : ''}`);
}
const LOUD = 0.002;
const radio = (h) => h.ttg((ttg) => ttg.radio.state());
/** Until the output is as loud as `isLoud` says, for 0.4 s on end. */
async function heard(h, isLoud, station = null) {
  await h.page.waitForFunction(
    ({ isLoud, station, LOUD }) => {
      const { peak, last } = window.__ttg.radio.state();
      const isSo = peak > LOUD === isLoud && (!station || last === station);
      if (!isSo) window.since = null;
      return isSo && performance.now() - (window.since ??= performance.now()) > 400;
    },
    { isLoud, station, LOUD },
    { timeout: 12000, polling: 50 },
  );
  await h.page.evaluate(() => (window.since = null));
}
const set = (h, key, to) => h.ttg((ttg, given) => ttg.page.set(...given), [key, to]);
const FLAT = Object.keys(VIEWS).filter((id) => !VIEWS[id].owns && !VIEWS[id].stub && !VIEWS[id].looks);

for (const [size, phone] of [[[1280, 800], false], [[390, 844], true]]) {
  const where = size.join('x');
  for (const id of FLAT) {
    const h = await launch({ view: id, query: 'fast=1&fresh=1', size, phone });
    const asked = [];
    h.page.on('request', (request) => asked.push(request.url()));
    try {
      await check(`${id} at ${where}: nothing is loaded before the radio is on; then it plays, the station that is tuned, as loud as it is set`, async () => {
        await act(h, id, 'Toma pokes Gotchii.', { touch: phone });
        assert.deepEqual([(await radio(h)).isLoaded, asked.filter((url) => /sound\/(engine|radio\/alone)/.test(url))], [false, []]);
        await act(h, id, 'Toma pokes the Radio.', { touch: phone });
        await heard(h, true, 'jazz');
        await act(h, id, 'Toma tunes the Radio.', { touch: phone });
        await heard(h, true, 'rock');
        assert.deepEqual(asked.filter((url) => /three/.test(url)), [], 'no three.js with it');
        const { level } = await radio(h);
        await set(h, 'mute', true);
        await heard(h, false);
        await set(h, 'mute', false);
        await heard(h, true);
        await set(h, 'radiovolume', 0);
        await heard(h, false);
        await set(h, 'radiovolume', 0.6);
        await heard(h, true);
        await act(h, id, 'Toma pokes the Radio.', { touch: phone });
        await heard(h, false);
        return `level ${level.toFixed(3)}`;
      });
      await check(`${id} at ${where}: found on after a reload, it waits for the first gesture`, async () => {
        await act(h, id, 'Toma pokes the Radio.', { touch: phone });
        await h.page.waitForTimeout(300);
        await h.page.goto(h.page.url().replace('&fresh=1', ''));
        await h.page.waitForFunction(() => window.__ttg?.views[0]);
        await h.page.waitForTimeout(500);
        assert.deepEqual([(await radio(h)).isLoaded, await h.ttg((ttg) => ttg.link.state.facts.includes('Radio is On.'))], [false, true]);
        await act(h, id, 'Toma pokes Gotchii.', { touch: phone });
        await heard(h, true, 'rock');
      });
      assert.deepEqual(h.errors ?? [], []);
    } finally {
      await h.close();
    }
  }

  const h = await launch({ view: '3d,told', query: 'fast=1&fresh=1&radio=1&footsteps=0', size, phone });
  try {
    await check(`3d,told at ${where}: the pane in use plays it, one of them at a time`, async () => {
      const room = await frameOf(h, 0);
      const inRoom = () => room.evaluate(() => window.__game.sound.peak());
      const until = async (fn) => {
        const end = Date.now() + 12000;
        while (!(await fn())) {
          assert(Date.now() < end, String(fn));
          await h.page.waitForTimeout(100);
        }
      };
      const press = async (at) => {
        const box = await h.page.locator('.panes iframe').nth(at).boundingBox();
        const point = [box.x + box.width / 2, box.y + box.height - 12];
        await (phone ? h.page.touchscreen.tap(...point) : h.page.mouse.click(...point));
      };
      await press(1);
      await heard(h, true, 'jazz');
      assert((await inRoom()) < LOUD, 'the room is silent');
      await press(0);
      await heard(h, false);
      await until(async () => (await inRoom()) > LOUD);
      await press(1);
      await heard(h, true);
      await until(async () => (await inRoom()) < LOUD);
      await h.ttg((ttg) => ttg.link.control('set', 'Radio is Off.').then(() => null));
      await heard(h, false);
    });
  } finally {
    await h.close();
  }
}
console.log(`radio heard: ${count} checks passed`);
