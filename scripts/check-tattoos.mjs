#!/usr/bin/env bun
/**
 * The water tattoos (docs/TATTOOS.md): which ones one has, in the game alone; their words; then the 24 drawings and the folder in the view `real`, with the mouse
 * and keys at 1280 × 800 and with a finger at 390 × 844.
 */
import assert from 'node:assert/strict';
import { createCore } from '../src/game/core.js';
import { DESIGNS, FIRST, PACK, PAGES } from '../src/game/tattoos.js';
import { TATTOOS } from '../src/tattoos/strings.js';
import { launch } from './lib/harness.mjs';
import { TODAY } from './lib/playthrough.mjs';
import { stories, world } from './lib/texts.mjs';

let count = 0;
async function check(name, fn) {
  const more = await fn();
  count++;
  console.log(`ok   ${name}${more ? `  (${more})` : ''}`);
}
const seeded = (a) => () => (a = (a * 16807) % 2147483647) / 2147483647;
const game = (options = {}) => createCore({ world, stories, today: TODAY, random: seeded(11), ...options });
const total = ({ have }) => Object.values(have).reduce((sum, many) => sum + many, 0);
const copy = (value) => JSON.parse(JSON.stringify(value));

// ─── In the game ───
await check('24 designs, four pages of six; a new game has six different ones, another game others', () => {
  assert.deepEqual([DESIGNS.length, new Set(DESIGNS).size, ...Object.values(PAGES).map((ids) => ids.length)], [24, 24, 6, 6, 6, 6]);
  const { tattoos } = game().state();
  assert.deepEqual([Object.keys(tattoos.have).length, total(tattoos), tattoos.fresh], [FIRST, FIRST, []]);
  assert.notDeepEqual(game({ random: seeded(12) }).state().tattoos, tattoos);
});
await check('a pack of three different ones on every new day, once for each day; doubles count', () => {
  const core = game();
  const turn = (day) => assert(core.do(`Toma turns the Calendar "${day}".`).ok, day);
  core.control('pulse', 15);
  assert.equal(total(core.state().tattoos), FIRST, 'the same day');
  turn('2026-12-25');
  assert.deepEqual([total(core.state().tattoos), new Set(core.state().tattoos.fresh).size], [FIRST + PACK, PACK]);
  turn('2026-12-23');
  turn('2026-12-25');
  assert.equal(total(core.state().tattoos), FIRST + PACK, 'back and forth gives nothing');
  for (let i = 1; i <= 28; i++) turn(`2027-01-${String(i).padStart(2, '0')}`);
  const { have } = core.state().tattoos;
  assert.equal(total({ have }), FIRST + 29 * PACK);
  assert(Object.values(have).some((many) => many > 1) && Object.keys(have).every((id) => DESIGNS.includes(id)));
  assert(core.control('tattoos', 'seen').ok);
  assert.deepEqual(core.state().tattoos.fresh, []);
  assert.equal(core.control('tattoos', 'more').ok, false);
});
await check('saved with the game; a game from before has six; the next day brings a pack; starting over leaves the folder', () => {
  const core = game();
  const saved = copy(core.save());
  assert.deepEqual(copy(game({ saved, random: () => 0.5 }).state().tattoos), copy(core.state().tattoos));
  const { tattoos: _, ...old } = saved;
  assert.equal(total(game({ saved: old }).state().tattoos), FIRST);
  const later = game({ saved, today: new Date(TODAY.getTime() + 24 * 3600000) });
  assert.deepEqual([total(later.state().tattoos), later.state().tattoos.fresh.length], [FIRST + PACK, PACK]);
  for (const what of ['scene', 'room', 'gotchii']) core.control('reset', what);
  assert.deepEqual(copy(core.state().tattoos.have), saved.tattoos.have);
});
await check('its words: a name for each in both languages, and none says what Toma looks like', () => {
  assert.deepEqual(Object.keys(TATTOOS.en), Object.keys(TATTOOS.fr));
  for (const lang of ['en', 'fr']) {
    for (const id of DESIGNS) assert(TATTOOS[lang][`tattoos.${id}`], id);
    assert.equal(new Set(DESIGNS.map((id) => TATTOOS[lang][`tattoos.${id}`])).size, 24);
    for (const text of Object.values(TATTOOS[lang])) assert(text.trim() && !/toma/i.test(text), text);
  }
});

// ─── In the view ───
const now = (h) => h.ttg((ttg) => ttg.views[0].folder);
const ui = (h, name) => h.page.locator(`[data-ui="${name}"]`);
const start = (options) => launch({ view: 'real', ...options, query: `fresh=1&fast=1&quality=light&light=lamp${options.query ?? ''}` });
/** Another day, without a view that has a calendar. */
const tomorrow = (h) => h.ttg((ttg) => ttg.link.control('set', 'Clock has Date "2026-12-24".').then(() => null));
/** Nothing of the folder is off the window, and no name runs out of its pocket. */
const fits = (h) => h.page.evaluate(() => {
  const wrong = [];
  for (const node of document.querySelectorAll('.album, .tabs button, .bar button, .bar p')) {
    const { left, top, right, bottom } = node.getBoundingClientRect();
    if (left < 0 || top < 0 || right > innerWidth || bottom > innerHeight) wrong.push(`${node.className || node.dataset.ui || node.tagName}: ${[left, top, right, bottom].map(Math.round)}`);
  }
  for (const words of document.querySelectorAll('.pocket p')) if (words.scrollHeight > words.clientHeight + 1 || words.scrollWidth > words.clientWidth + 1) wrong.push(words.textContent);
  return wrong;
});

{
  const h = await start({});
  const { page } = h;
  try {
    await check('every design is drawn, fills its square and is like no other', async () => {
      const shares = await page.evaluate(async (ids) => {
        const { tattoo } = await import('/src/tattoos/index.js');
        return ids.map((id) => {
          const { data } = tattoo(id, 120).print.getContext('2d').getImageData(0, 0, 120, 120);
          let full = 0;
          const inks = new Set();
          for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 128) (full++, inks.add((data[i] >> 5) * 64 + (data[i + 1] >> 5) * 8 + (data[i + 2] >> 5)));
          return [id, full / 14400, inks.size, data.reduce((sum, v, i) => (sum * 31 + v * (i % 7)) % 1000003, 0)];
        });
      }, DESIGNS);
      for (const [id, full, inks] of shares) assert(full > 0.25 && full < 0.95 && inks > 12, `${id}: ${full}, ${inks} colours`);
      assert.equal(new Set(shares.map(([, , , sum]) => sum)).size, 24);
    });
    await check('its button opens it: a page of six, what one has printed and the rest grey', async () => {
      assert.equal(await now(h), null);
      await ui(h, 'real-tattoos').click();
      const have = await h.ttg((ttg) => ttg.link.state.tattoos.have);
      const shown = await now(h);
      assert.deepEqual(shown.have, Object.fromEntries(PAGES.beasts.map((id) => [id, have[id] ?? 0])));
      assert.equal(await page.evaluate(() => document.activeElement === document.body), true);
      assert.deepEqual(await fits(h), []);
    });
    await check('the pages turn by the buttons, the tabs, the arrow keys and a swipe, and he stays as he was behind it', async () => {
      await page.waitForFunction(() => window.__ttg.views[0].picture, null, { timeout: 60000 });
      const him = await h.ttg((ttg) => ttg.views[0].picture.turn);
      const at = async (number) => assert.equal((await now(h)).page, number);
      await ui(h, 'folder-next').click();
      await at(2);
      await page.keyboard.press('ArrowRight');
      await at(3);
      await ui(h, 'folder-page-4').click();
      await at(4);
      await page.keyboard.press('ArrowRight');
      await at(4);
      await page.keyboard.press('ArrowLeft');
      await at(3);
      const { x, y, width, height } = await page.locator('.stack').boundingBox();
      const swipe = async (from, to) => {
        await page.mouse.move(x + width * from, y + height / 2);
        await page.mouse.down();
        await page.mouse.move(x + width * to, y + height / 2, { steps: 5 });
        await page.mouse.up();
      };
      await swipe(0.3, 0.8);
      await at(2);
      await swipe(0.8, 0.3);
      await at(3);
      assert.equal(await h.ttg((ttg) => ttg.views[0].picture.turn), him);
    });
    await check('a pack that comes is told on the button, and its three are marked new until the folder is shut', async () => {
      await page.keyboard.press('Escape');
      assert.equal(await now(h), null);
      await tomorrow(h);
      assert.equal(await page.locator('[data-ui="real-tattoos"] b').textContent(), '3');
      await page.keyboard.press('t');
      const { fresh, page: up } = await now(h);
      assert.equal(fresh.length, 3);
      assert(fresh.some((id) => Object.values(PAGES)[up - 1].includes(id)), 'open where one of them is');
      assert.equal(await page.locator('.pocket .fresh').count(), 3);
      assert.match(await ui(h, 'folder-words').textContent(), /^A new pack/);
      assert.deepEqual(await fits(h), []);
      await h.shot('tattoos-folder');
      await ui(h, 'folder-close').click();
      assert.equal(await page.locator('[data-ui="real-tattoos"] b').count(), 0);
    });
    await check('the same folder after a reload, on the page where one left it, or that the address asks for', async () => {
      const have = await h.ttg((ttg) => ttg.link.state.tattoos.have);
      await page.keyboard.press('t');
      await page.keyboard.press('4');
      await h.ttg((ttg) => ttg.own.store.save().then(() => null));
      const url = new URL(page.url());
      url.searchParams.delete('fresh');
      const load = async (folder) => {
        if (folder) url.searchParams.set('folder', folder);
        await page.goto(url.href);
        await page.waitForFunction(() => window.__ttg?.views[0]);
      };
      await load();
      assert.deepEqual(await h.ttg((ttg) => ttg.link.state.tattoos.have), have);
      await page.keyboard.press('t');
      assert.equal((await now(h)).page, 4);
      await load('2');
      assert.equal((await now(h)).page, 2);
    });
  } finally {
    await h.close();
  }
}
{
  const h = await start({ size: [390, 844], phone: true, query: '&lang=fr' });
  const { page } = h;
  try {
    await check('on a phone, in French: the button is in reach, the pockets stand two by two, a finger turns the page', async () => {
      const set = await page.locator('[data-ui="real-set"]').boundingBox();
      assert(set.x >= 0 && set.x + set.width <= 390, JSON.stringify(set));
      await h.shot('tattoos-button-390x844');
      await tomorrow(h);
      await ui(h, 'real-tattoos').tap();
      assert.deepEqual(await fits(h), []);
      for (const name of ['folder-next', 'folder-back', 'folder-close', 'folder-page-1']) {
        const { width, height } = await ui(h, name).boundingBox();
        assert(width >= 44 && height >= 34, name);
      }
      await h.shot('tattoos-folder-390x844');
      await ui(h, 'folder-page-1').tap();
      const touch = await page.context().newCDPSession(page);
      const send = (type, x) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: 420 }] });
      await send('touchStart', 320);
      for (const x of [260, 200, 140]) await send('touchMove', x);
      await send('touchEnd');
      assert.equal((await now(h)).page, 2);
    });
  } finally {
    await h.close();
  }
}
console.log(`tattoos: ${count} checks passed`);
