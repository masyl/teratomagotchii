#!/usr/bin/env bun
/**
 * The water tattoos (docs/TATTOOS.md): which ones one has, in the game alone; their words; then the 24 drawings and the folder in the view `real`, with the mouse
 * and keys at 1280 × 800 and with a finger at 390 × 844, and one put on him with each; then those on him in the pixel 3D, and the folder and one put on him there.
 *   --part game,real,3d,on   these parts only
 */
import assert from 'node:assert/strict';
import { createCore } from '../src/game/core.js';
import { DESIGNS, FIRST, MOST, PACK, PAGES } from '../src/game/tattoos.js';
import { COLOURS, GRID, pixelsOf } from '../src/tattoos/pixels.js';
import { TATTOOS } from '../src/tattoos/strings.js';
import { launch } from './lib/harness.mjs';
import { TODAY } from './lib/playthrough.mjs';
import { stories, world } from './lib/texts.mjs';

const asked = process.argv.includes('--part') ? process.argv[process.argv.indexOf('--part') + 1].split(',') : ['game', 'real', '3d', 'on'];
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
await check('put on him: out of the folder and in the save; soaked it only gets dull, and three or four washings take it off in flakes, where he is rubbed if that is known', () => {
  const core = game();
  const [id] = Object.keys(core.state().tattoos.have);
  const put = (more) => core.control('tattoos', { put: { design: id, at: [20, 10], turn: -30, ...more } });
  assert.deepEqual([put({ design: 'none' }).ok, put({ at: null }).ok, core.state().tattoos.on.length], [false, false, 0]);
  assert(put().ok);
  const { have, on } = core.state().tattoos;
  assert.deepEqual([have[id], on.length, on[0].design, on[0].at, on[0].turn, on[0].wear], [undefined, 1, id, [20, 10], 330, 0]);
  assert.equal(put().ok, false, 'it was the only one');
  assert.deepEqual(game({ saved: copy(core.save()) }).state().tattoos.on, on);
  core.control('set', 'Gotchii gains Wetness 0.4.');
  assert(core.state().tattoos.on[0].wear > 0 && core.state().tattoos.on[0].left === on[0].left);
  core.control('reset', 'gotchii');
  for (const said of ['Toma takes Sponge.', 'Toma dips Sponge in Basin.', 'Toma washes Gotchii.']) assert(core.do(said).ok, said);
  const [one] = core.state().tattoos.on;
  assert(one && one.left !== on[0].left && !/f/.test(one.left));
  for (let i = 0; i < 3; i++) core.do('Toma washes Gotchii.');
  assert.deepEqual(core.state().tattoos.on, []);
  // Where the view knows the place, there alone: half of it can stay.
  assert(core.do('Toma dips Sponge in Basin.').ok);
  const [other] = Object.keys(core.state().tattoos.have);
  assert(core.control('tattoos', { put: { design: other, at: [0, 0], turn: 0 } }).ok);
  assert(core.control('tattoos', { rubbed: [[-19, 0], [-24, 8], [-24, -8]] }).ok);
  assert(core.do('Toma washes Gotchii.').ok);
  const rows = core.state().tattoos.on[0].left.match(/.{16}/g);
  const sum = (from, to) => rows.reduce((all, row) => all + [...row.slice(from, to)].reduce((part, spot) => part + parseInt(spot, 16), 0), 0);
  assert(sum(0, 4) < 0.75 * 15 * 64 && sum(12, 16) === 15 * 64, `${sum(0, 4)} ${sum(12, 16)}`);
});
await check('its words: a name for each in both languages, and none says what Toma looks like', () => {
  assert.deepEqual(Object.keys(TATTOOS.en), Object.keys(TATTOOS.fr));
  for (const lang of ['en', 'fr']) {
    for (const id of DESIGNS) assert(TATTOOS[lang][`tattoos.${id}`], id);
    assert.equal(new Set(DESIGNS.map((id) => TATTOOS[lang][`tattoos.${id}`])).size, 24);
    for (const text of Object.values(TATTOOS[lang])) assert(text.trim() && !/toma/i.test(text), text);
  }
});

await check('every design as pixel art: a square of its own, a dark outline, few colours, none like another', () => {
  for (const id of DESIGNS) {
    const rows = pixelsOf(id);
    const text = rows.join('');
    assert(rows.length === GRID && rows.every((row) => row.length === GRID && [...row].every((letter) => letter === '.' || COLOURS[letter])), id);
    const inks = new Set(text.replaceAll('.', ''));
    assert(inks.has('k') && inks.size >= 3 && inks.size <= 11 && text.replaceAll('.', '').length > 90, `${id}: ${[...inks]}`);
  }
  assert.equal(new Set(DESIGNS.map((id) => pixelsOf(id).join(''))).size, 24);
});

// ─── In the view ───
const now = (h) => h.ttg((ttg) => ttg.views[0].folder);
const ui = (h, name) => h.page.locator(`[data-ui="${name}"]`);
const start = (options) => launch({ view: 'real', ...options, query: `fresh=1&fast=1&light=lamp${options.query ?? ''}` });
/** Another day, without a view that has a calendar. */
/** How far the one is that is put on him; a hand, which is the mouse or a finger. */
const laying = (h) => h.ttg((ttg) => ttg.views[0].laying);
const settled = (h) => h.ttg((ttg) => ttg.views[0].settled());
async function handOf({ page }, isFinger) {
  if (!isFinger) return { down: async (at) => (await page.mouse.move(...at), page.mouse.down()), move: (at) => page.mouse.move(...at), up: () => page.mouse.up() };
  const touch = await page.context().newCDPSession(page);
  const send = (type, at) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at[0], y: at[1] }] : [] });
  return { down: (at) => send('touchStart', at), move: (at) => send('touchMove', at), up: () => send('touchEnd') };
}
/** All the way with a hand, from the paper on him to the tattoo. [w, h]: of the window. */
async function putOn(h, hand, [w, high], shots) {
  assert.equal((await laying(h)).step, 'lay');
  await settled(h);
  await hand.down([w * 0.5, high * 0.42]);
  await hand.move([w * 0.52, high * 0.45]);
  await hand.up();
  await settled(h);
  const { step, corners } = await laying(h);
  assert.equal(step, 'wet');
  const [a, b, , d] = corners.map(([x, y]) => [x * w, y * high]);
  const at = (u, v) => [0, 1].map((k) => a[k] + (b[k] - a[k]) * u + (d[k] - a[k]) * v);
  await hand.down(at(0.15, 0.15));
  for (const [u, v] of [[0.5, 0.15], [0.85, 0.15], [0.85, 0.5], [0.5, 0.5]]) await hand.move(at(u, v));
  const { wet } = await laying(h);
  assert(wet > 0.2 && wet < 0.9, `${wet} of it is wet`);
  if (shots) await h.shot(shots[0]);
  for (let i = 0; i < 3; i++) for (const [u, v] of [[0.15, 0.5], [0.15, 0.85], [0.5, 0.85], [0.85, 0.85], [0.5, 0.15]]) if ((await laying(h)).step === 'wet') await hand.move(at(u, v));
  await hand.up();
  assert.equal((await laying(h)).step, 'peel');
  await hand.down(at(0.9, 0.9));
  for (const k of [0.7, 0.5]) await hand.move(at(k, k));
  await settled(h);
  if (shots) await h.shot(shots[1]);
  for (const k of [0.3, 0.05, -0.1]) await hand.move(at(k, k));
  await hand.up();
  await h.page.waitForFunction(() => window.__ttg.views[0].laying?.step === 'there', null, { timeout: 10000 });
}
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

if (asked.includes('real')) {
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
    await check('four have ink that shines, and it is known where; no other has', async () => {
      const shares = await page.evaluate(async () => {
        const { tattoo } = await import('/src/tattoos/index.js');
        const { DESIGNS } = await import('/src/game/tattoos.js');
        return Object.fromEntries(DESIGNS.map((id) => {
          const { data } = tattoo(id, 128).shine.getContext('2d').getImageData(0, 0, 128, 128);
          return [id, data.filter((v, i) => i % 4 === 3 && v > 128).length / 128 ** 2];
        }));
      });
      assert.deepEqual(Object.keys(shares).filter((id) => shares[id] > 0.03).sort(), ['beetle', 'comet', 'ghost', 'moon'], JSON.stringify(shares));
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
    await check('one is taken out of its pocket and put on him with the mouse: laid, rubbed wet, peeled; then it is in the game, and he looks another', async () => {
      await page.waitForFunction(() => window.__ttg.views[0].picture, null, { timeout: 60000 });
      await settled(h);
      const have = await h.ttg((ttg) => ttg.link.state.tattoos.have);
      const at = Object.values(PAGES).findIndex((ids) => ids.some((id) => have[id]));
      const id = Object.values(PAGES)[at].find((one) => have[one]);
      await ui(h, `folder-page-${at + 1}`).click();
      await page.locator(`.pocket[data-design="${id}"]`).click();
      assert.equal(await now(h), null, 'the folder is shut');
      assert.equal((await laying(h)).design, id);
      // The paper goes under the mouse, turns by its button, and stays where he is not.
      await page.mouse.move(700, 380);
      await settled(h);
      const first = await laying(h);
      await ui(h, 'laying-turn').click();
      assert.equal(await page.evaluate(() => document.activeElement === document.body), true, 'the button keeps the keys');
      await settled(h);
      assert.equal((((await laying(h)).turn - first.turn + 540) % 360) - 180, -15);
      await putOn(h, await handOf(h), [1280, 800], ['tattoos-wet', 'tattoos-peel']);
      const { on, have: left } = await h.ttg((ttg) => ttg.link.state.tattoos);
      assert.deepEqual([on.length, on[0].design, left[id] ?? 0], [1, id, have[id] - 1]);
      await ui(h, 'laying-done').click();
      await settled(h);
      assert.deepEqual([await laying(h), await h.ttg((ttg) => ttg.views[0].picture.away)], [null, 1]);
      assert.equal(await page.evaluate(() => document.activeElement === document.body), true);
      await h.shot('tattoos-on');
    });
    await check('pulled off before it is wet all over, the dry part stays on the paper; pulled fast, the print tears; it goes on him once', async () => {
      const one = async (isDry) => {
        const id = await h.ttg((ttg) => Object.keys(ttg.link.state.tattoos.have)[0]);
        const many = await h.ttg((ttg) => ttg.link.state.tattoos.on.length);
        await h.ttg((ttg, design) => ttg.views[0].lay(design), id);
        await settled(h);
        await page.keyboard.press('Enter');
        await settled(h);
        for (let i = 0; i < (isDry ? 2 : 3); i++) await page.keyboard.press('Enter');
        if (isDry) await ui(h, 'laying-peel').click();
        await settled(h);
        const { corners } = await laying(h);
        const at = (u) => corners[0].map((v, k) => (v + (corners[2][k] - v) * u) * [1280, 800][k]);
        await page.mouse.move(...at(0.9));
        await page.mouse.down();
        for (const u of isDry ? [0.7, 0.5, 0.3, 0.1, -0.1, -0.2] : [0.2, -0.2, -0.3]) await page.mouse.move(...at(u));
        await page.mouse.up();
        await page.waitForFunction(() => window.__ttg.views[0].laying?.step === 'there', null, { timeout: 10000 });
        const on = await h.ttg((ttg) => ttg.link.state.tattoos.on);
        assert.equal(on.length, many + 1);
        const { torn } = await laying(h);
        await ui(h, 'laying-done').click();
        return { torn, gone: [...on.at(-1).left].filter((spot) => spot === '0').length };
      };
      const [dry, torn] = [await one(true), await one(false)];
      assert(dry.torn === 0 && dry.gone > 20 && dry.gone < 200, JSON.stringify(dry));
      assert(torn.torn > 0 && torn.gone > 10 && torn.gone < 200, JSON.stringify(torn));
    });
    await check('with the keys alone, and Esc puts the paper back', async () => {
      const id = await h.ttg((ttg) => Object.keys(ttg.link.state.tattoos.have)[0]);
      const lay = async () => {
        assert(await h.ttg((ttg, one) => ttg.views[0].lay(one), id));
        await settled(h);
      };
      await lay();
      await page.keyboard.press('Escape');
      assert.deepEqual([await laying(h), await h.ttg((ttg) => ttg.link.state.tattoos.on.length)], [null, 3]);
      await lay();
      for (let i = 0; i < 12 && (await laying(h)).step !== 'there'; i++) {
        await page.keyboard.press('Enter');
        await settled(h);
      }
      assert.equal(await h.ttg((ttg) => ttg.link.state.tattoos.on.length), 4);
      await page.keyboard.press('Enter');
      assert.equal(await laying(h), null);
    });
    await check('with 24 on him the folder says so, with a picture, and none leaves its pocket', async () => {
      const id = await h.ttg((ttg) => Object.keys(ttg.link.state.tattoos.have)[0]);
      await h.ttg((ttg, most) => ttg.own.store.save().then(() => new Promise((done) => {
        const opening = indexedDB.open('ttg', 1);
        opening.onsuccess = () => {
          const table = opening.result.transaction('state', 'readwrite').objectStore('state');
          const asks = table.get('game');
          asks.onsuccess = () => {
            const { result } = asks;
            const { tattoos } = result.data.core ?? result.data;
            tattoos.on = Array.from({ length: most }, (_, i) => ({ ...tattoos.on[0], id: `t${i + 1}`, at: [i * 15, 0] }));
            table.put(result).onsuccess = () => done(null);
          };
        };
      })), MOST);
      const url = new URL(page.url());
      url.searchParams.delete('fresh');
      url.searchParams.set('tattoo', id);
      await page.goto(url.href);
      await page.waitForFunction(() => window.__ttg?.views[0]);
      assert.equal(await h.ttg((ttg) => ttg.link.state.tattoos.on.length), MOST);
      assert.match(await ui(h, 'folder-words').textContent(), /^No room left on him/);
      assert(await page.locator('[data-ui="folder-words"] svg').isVisible());
      await ui(h, `folder-page-${Object.values(PAGES).findIndex((ids) => ids.includes(id)) + 1}`).click();
      await page.locator(`.pocket[data-design="${id}"]`).click();
      assert.deepEqual([await laying(h), (await now(h)) !== null, await h.ttg((ttg, one) => ttg.views[0].lay(one), id)], [null, true, false]);
      await h.shot('tattoos-full');
    });
  } finally {
    await h.close();
  }
}
if (asked.includes('real')) {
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
    await check('a finger puts one on him: every step is on the window, its paper large enough', async () => {
      await page.waitForFunction(() => window.__ttg.views[0].picture, null, { timeout: 60000 });
      const have = await h.ttg((ttg) => ttg.link.state.tattoos.have);
      const at = Object.values(PAGES).findIndex((ids) => ids.some((id) => have[id]));
      await ui(h, `folder-page-${at + 1}`).tap();
      await page.locator('.sheet[data-at="open"] .take').first().tap();
      await settled(h);
      const { corners } = await laying(h);
      assert((corners[1][0] - corners[0][0]) * 390 > 110, JSON.stringify(corners));
      const bar = await ui(h, 'laying-bar').boundingBox();
      assert(bar.x >= 0 && bar.x + bar.width <= 390 && bar.y + bar.height <= 844, JSON.stringify(bar));
      await h.shot('tattoos-lay-390x844');
      await putOn(h, await handOf(h, true), [390, 844]);
      assert.equal(await h.ttg((ttg) => ttg.link.state.tattoos.on.length), 1);
    });
  } finally {
    await h.close();
  }
}
if (asked.includes('real')) {
  // In the room, where the paper comes to lie over his small eye.
  const h = await launch({ view: 'real', size: [390, 844], phone: true, query: 'fresh=1&fast=1&quality=light&first=round' });
  const { page } = h;
  try {
    await check('a corner over an eye of the round one is pulled like any other: the paper comes, he is not turned', async () => {
      await page.waitForFunction(() => window.__ttg.views[0].picture, null, { timeout: 60000 });
      const have = await h.ttg((ttg) => ttg.link.state.tattoos.have);
      const isMidway = () => h.ttg((ttg) => Boolean(ttg.views[0].midway));
      assert.equal(await isMidway(), false);
      await ui(h, 'real-tattoos').tap();
      await ui(h, `folder-page-${Object.values(PAGES).findIndex((ids) => ids.some((id) => have[id])) + 1}`).tap();
      await page.locator('.sheet[data-at="open"] .take').first().tap();
      await settled(h);
      assert.equal(await isMidway(), true, 'an update waits');
      const hand = await handOf(h, true);
      await hand.down([195, 354]);
      await hand.move([195, 228]);
      await hand.up();
      await settled(h);
      for (let i = 0; i < 12 && (await laying(h)).step === 'wet'; i++) {
        await page.keyboard.press('Enter');
        await settled(h);
      }
      const { step, corners } = await laying(h);
      assert.equal(step, 'peel');
      const [a, b, , d] = corners.map(([x, y]) => [x * 390, y * 844]);
      const at = (k) => [0, 1].map((i) => a[i] + (b[i] - a[i]) * k + (d[i] - a[i]) * k);
      await hand.down(at(0.95));
      for (const k of [0.7, 0.5, 0.3, 0.05, -0.1]) await hand.move(at(k));
      await hand.up();
      await page.waitForFunction(() => window.__ttg.views[0].laying?.step === 'there', null, { timeout: 10000 });
      await h.shot('tattoos-round-390x844');
      await page.keyboard.press('Enter');
      assert.equal(await isMidway(), false);
    });
  } finally {
    await h.close();
  }
}
if (asked.includes('3d')) {
  const h = await launch({ query: 'fresh=1&fast=1', near: true });
  try {
    await check('in the pixel 3D he has the ones that the game has on him, there, turned so, and rubbed off where the sponge was', async () => {
      const on = await h.game(async (game) => {
        const { link } = game;
        const [one, two] = Object.keys(link.state.tattoos.have);
        await link.control('tattoos', { put: { design: one, at: [-28, 2], turn: 20, size: 1.8 } });
        await link.control('tattoos', { put: { design: two, at: [170, 12], turn: 0, size: 1.8 } });
        game.time.advance(0.5);
        return [link.state.tattoos.on.map(({ design }) => design), game.gotchii.state().tattoos];
      });
      assert.equal(on[0].length, 2);
      assert.equal(on[1], 2);
      // The picture of him with it and without: it differs at its place, and nowhere else.
      const seen = await h.game(async (game) => {
        const { gotchii, link, pipeline, time } = game;
        const picture = () => {
          pipeline.render();
          const canvas = Object.assign(document.createElement('canvas'), { width: innerWidth, height: innerHeight });
          const g = canvas.getContext('2d', { willReadFrequently: true });
          g.drawImage(pipeline.canvas, 0, 0, innerWidth, innerHeight);
          return g.getImageData(0, 0, innerWidth, innerHeight).data;
        };
        const { x, y, z } = gotchii.center();
        const [a, e] = [(-28 * Math.PI) / 180, (2 * Math.PI) / 180];
        const at = game.debug.screenOf([x + 7 * Math.sin(a) * Math.cos(e), y + 7 * Math.sin(e), z + 7 * Math.cos(a) * Math.cos(e)]);
        const changed = (one, two) => {
          let [near, far, right] = [0, 0, 0];
          for (let i = 0; i < one.length; i += 4) if (one[i] !== two[i] || one[i + 1] !== two[i + 1]) (Math.hypot((i / 4) % innerWidth - at.x, Math.floor(i / 4 / innerWidth) - at.y) < 60 ? (near++, (right += (i / 4) % innerWidth > at.x ? 1 : 0)) : far++);
          return [near, far, right / near];
        };
        const out = {};
        for (const renderer of ['stable', 'classic']) {
          pipeline.setRenderer(renderer);
          const on = link.state.tattoos.on;
          gotchii.tattoo(on);
          gotchii.update(0);
          const has = picture();
          gotchii.tattoo([]);
          gotchii.update(0);
          out[renderer] = changed(has, picture());
          // Turned by a quarter against the clock, and its upper half gone: what is left lies more to the right than the whole did (mirrored, or turned the other way, it would lie more to the left).
          gotchii.tattoo([{ ...on[0], turn: 90, left: '0'.repeat(128) + 'f'.repeat(128) }]);
          gotchii.update(0);
          const half = picture();
          gotchii.tattoo([]);
          gotchii.update(0);
          out[renderer].push(changed(half, picture())[2]);
          gotchii.tattoo(on);
        }
        pipeline.setRenderer('stable');
        time.advance(0.1);
        return out;
      });
      for (const [near, far, whole, right] of Object.values(seen)) assert(near > 900 && far < near * 0.02 && right > whole + 0.25, JSON.stringify(seen));
      const left = await h.game(async (game) => {
        for (const said of ['Toma takes Sponge.', 'Toma dips Sponge in Basin.']) await game.link.do(said, { hand: 'right' });
        for (let i = 0; i < 4; i++) {
          await game.link.control('tattoos', { rubbed: [[-28, 2]] });
          await game.link.do('Toma washes Gotchii.');
        }
        game.time.advance(0.5);
        return [game.link.state.tattoos.on.map(({ at }) => at[0]), game.gotchii.state().tattoos];
      });
      assert.deepEqual(left, [[170], 1]);
      return JSON.stringify(seen);
    });
  } finally {
    await h.close();
  }
}
// ─── Put on him in the pixel 3D ───
for (const phone of asked.includes('on') ? [false, true] : []) {
  const size = phone ? [390, 844] : [1280, 800];
  const h = await launch({ query: `fresh=1${phone ? '&lang=fr' : ''}`, near: true, phone, size });
  const { page } = h;
  const press = async (name, seconds = 0.2) => {
    await (phone ? ui(h, name).tap() : ui(h, name).click());
    await go(seconds);
  };
  /** Time stands still in a check: a moment for what the page does by itself, then so much of the game's. */
  const go = (seconds) => h.game(async (game, t) => {
    await new Promise((done) => setTimeout(done));
    game.time.advance(t);
    await new Promise((done) => setTimeout(done));
    game.time.advance(0.05);
    return null;
  }, seconds);
  const own = () => h.game((game) => game.tattooing.now);
  const on = () => h.game((game) => game.link.state.tattoos.on);
  const holds = () => h.game((game) => game.controls.state().holding.right);
  const isDeskSponge = () => h.game((game) => game.interactables.get('sponge').object3D.visible);
  /** Where the hand is to point for a place of the paper, -1 to 1 to the right and up. */
  const place = async (u, v) => {
    const { x, y } = await h.game((game, [u, v]) => {
      const { at, turn } = game.tattooing.now;
      const [a, t] = [((v * 1.8) / 7) * (180 / Math.PI), (turn * Math.PI) / 180];
      const b = ((u * 1.8) / 7) * (180 / Math.PI);
      return game.debug.screenOf(game.gotchii.skinAt([at[0] + (b * Math.cos(t) - a * Math.sin(t)) / Math.cos((at[1] * Math.PI) / 180), at[1] + b * Math.sin(t) + a * Math.cos(t)]));
    }, [u, v]);
    // What a finger holds is a little above it.
    return [x, y + (phone ? 46 : 0)];
  };
  const cdp = phone ? await page.context().newCDPSession(page) : null;
  const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at[0], y: at[1] }] : [] });
  const hand = {
    down: async (at) => (phone ? touch('touchStart', at) : (await page.mouse.move(...at), await go(0.6), await page.mouse.down())),
    move: (at) => (phone ? touch('touchMove', at) : page.mouse.move(...at)),
    up: () => (phone ? touch('touchEnd') : page.mouse.up()),
  };
  const middle = () => h.game((game) => {
    const { x, y } = game.debug.screenOf('gotchii');
    return [x, y];
  });
  const isIn = async (name) => {
    const { x, y, width, height } = await ui(h, name).boundingBox();
    assert(x >= 0 && y >= 0 && x + width <= size[0] && y + height <= size[1] && height >= (phone ? 42 : 24), `${name}: ${[x, y, width, height]}`);
  };
  try {
    await check(`in the pixel 3D, ${phone ? 'with a finger, in French' : 'with the mouse'}: the menu opens the folder, one is laid on him where one points, turned as he is, rubbed wet and peeled, and it is on him`, async () => {
      if (phone) await press('tools');
      await press('hair');
      await press('hair-tattoos');
      const have = await h.game((game) => game.link.state.tattoos.have);
      const id = DESIGNS.find((one) => have[one]);
      for (const name of ['folder-next', 'folder-back', 'folder-close', 'folder-page-4']) await isIn(name);
      await press(`folder-page-${Object.values(PAGES).findIndex((ids) => ids.includes(id)) + 1}`);
      await isIn(`folder-take-${id}`);
      await h.shot(`tattoos-3d-folder${phone ? '-390x844' : ''}`);
      await press(`folder-take-${id}`, 1.5);
      assert.equal(await page.evaluate(() => document.activeElement === document.body), true, 'the keys are the hands\u2019');
      assert.equal(await h.game((game) => game.near.on && game.views?.[0]?.midway !== false), true);
      for (const name of ['tattoo-card', 'tattoo-back', 'tattoo-on', 'tattoo-stop']) await isIn(name);
      // A quarter round: what is before one now is his side.
      await h.game((game) => {
        for (let i = 0; i < 9 && Math.abs(game.near.turned) < 60; i++) (game.near.around(1), game.time.advance(1));
        return null;
      });
      const turned = await h.game((game) => game.near.turned);
      const [x, y] = await middle();
      if (phone) {
        // The paper is a little above the finger.
        await page.touchscreen.tap(x, y + 60);
        await go(0.3);
      } else {
        await page.mouse.move(x, y);
        await go(0.6);
        const { turn } = await own();
        await press('tattoo-on');
        await page.mouse.move(x, y);
        await go(0.4);
        assert.equal((((await own()).turn - turn + 540) % 360) - 180, -15);
        await h.shot('tattoos-3d-lay');
        await page.mouse.down();
        await go(0.1);
        await page.mouse.up();
        await go(0.3);
      }
      // Rubbed wet with the sponge, then pulled off by the corner that is up.
      assert.deepEqual([(await own()).step, await holds(), (await on()).length, await isDeskSponge()], ['wet', 'tattoosponge', 0, false]);
      await ui(h, 'tattoo-again').waitFor();
      assert.equal(await ui(h, 'tattoo-peel').isVisible(), false);
      // But that the paper is in his hand.
      const factsNow = () => h.game((game) => game.link.state.facts.filter((fact) => !/Water Tattoo|Free Hands/.test(fact)));
      const facts = await factsNow();
      const dab = async (u, v) => hand.move(await place(u, v));
      await hand.down(await place(-0.8, 0.8));
      for (let v = 0.8; v > -1 && (await own()).step === 'wet'; v -= 0.25) {
        for (const u of [-0.8, -0.3, 0.3, 0.8]) (await dab(u, v), await go(0.25));
        if (Math.abs(v) < 0.1) await h.shot(`tattoos-3d-wet${phone ? '-390x844' : ''}`);
      }
      await hand.up();
      await go(0.8);
      assert.deepEqual([(await own()).step, await holds(), (await on()).length], ['peel', 'tattoopull', 0], JSON.stringify(await own()));
      const [from, to] = [await place(-0.9, 0.9), await place(0.9, -0.9)];
      await hand.down(from);
      for (let k = 0.1; k < 3 && (await own()).step === 'peel'; k += 0.1) {
        await hand.move(from.map((v, i) => v + (to[i] - v) * k));
        await go(0.1);
        if (Math.abs(k - 0.7) < 0.01) await h.shot(`tattoos-3d-peel${phone ? '-390x844' : ''}`);
      }
      await hand.up();
      await go(1.5);
      assert.deepEqual([await holds(), await isDeskSponge(), await h.game((game) => game.world.getObjectByName('tattooflap') ?? null)], [null, true, null]);
      assert.deepEqual(await factsNow(), facts, 'to the text nothing was done');
      const [one, ...more] = await on();
      assert([...one.left].filter((spot) => spot === 'f').length > 240, one.left);
      assert.deepEqual([one.design, more.length, (await own()).step], [id, 0, 'there']);
      const off = Math.abs(((one.at[0] + turned + 540) % 360) - 180);
      assert(off < 25 && Math.abs(one.at[1]) < 60, `${one.at} with him turned ${turned}`);
      assert.equal((await h.game((game) => game.link.state.tattoos.have))[id] ?? 0, have[id] - 1);
      await go(0.8);
      await h.shot(`tattoos-3d-there${phone ? '-390x844' : ''}`);
      await press('tattoo-done', 1);
      assert.deepEqual([await own(), await h.game((game) => game.near.on), await h.game((game) => game.controls.holding('right') ?? null)], [null, false, null]);
    });
    if (phone) continue;
    await check('with the keys: 6 in the menu, a page by its number, R turns, Esc puts it back, Enter does it all; peeled half dry, a part of it stays on the paper, and the one before is as it was', async () => {
      const have = await h.game((game) => game.link.state.tattoos.have);
      for (const key of ['c', '6']) (await page.keyboard.press(key), await go(0.1));
      await page.keyboard.press('ArrowRight');
      await go(0.1);
      const id = DESIGNS.find((one) => have[one]);
      await page.keyboard.press(String(Object.values(PAGES).findIndex((ids) => ids.includes(id)) + 1));
      await go(0.1);
      await press(`folder-take-${id}`, 1.5);
      await page.keyboard.press('Escape');
      await go(1);
      assert.deepEqual([await own(), (await on()).length, await h.game((game) => game.near.on)], [null, 1, false]);
      assert.deepEqual(await h.game((game) => game.link.state.tattoos.have), have);
      const [before] = await on();
      for (const dry of [false, true]) {
        const next = Object.keys(await h.game((game) => game.link.state.tattoos.have))[0];
        await h.game((game, one) => (game.tattooing.folder.open(one), null), Object.values(PAGES).findIndex((ids) => ids.includes(next)) + 1);
        await go(0.1);
        await press(`folder-take-${next}`, 1.5);
        let wets = 0;
        for (let i = 0; i < 12 && (await own()).step !== 'there'; i++) {
          if (dry && (await own()).step === 'wet' && wets++ === 2) await press('tattoo-peel');
          else await page.keyboard.press('Enter');
          await go(0.4);
        }
        const all = await on();
        assert.deepEqual(all[0], before);
        const whole = [...all.at(-1).left].filter((spot) => spot === 'f').length;
        assert(dry ? whole > 90 && whole < 220 : whole === 256, `${dry}: ${whole}`);
        await page.keyboard.press('Enter');
        await go(1);
        assert.equal(await own(), null);
      }
    });
  } finally {
    await h.close();
  }
}
console.log(`tattoos: ${count} checks passed`);
