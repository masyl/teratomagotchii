#!/usr/bin/env bun
/**
 * The room from above (docs/VIEWS.md part 11): its map, its letters and its colours without a page; then, with real keys, clicks and fingers, a story to
 * its end in both sizes, walking, the lists, the light, and the same game after it was taken away and put back.
 * Shots: shots/top-*.png; shots/top-sheet.png has every sprite at 5 px.
 */
import assert from 'node:assert/strict';
import { createCore } from '../src/game/core.js';
import { marksOf } from '../src/game/read.js';
import { TOLD } from '../src/story/teller.js';
import { SHARED } from '../src/views/shared/strings.js';
import { missing, wrap, widthOf } from '../src/views/top/font.js';
import { lying } from '../src/views/top/marks.js';
import { palettes } from '../src/views/top/palette.js';
import { isFree, MARKS, next, pathTo, reaching, sameTile, STANDS, standsAt } from '../src/views/top/plan.js';
import { createScreen } from '../src/views/top/screen.js';
import { drawGotchii } from '../src/views/top/gotchii.js';
import { drawToma, PROPS, SIGNS } from '../src/views/top/sprites.js';
import { STRINGS } from '../src/views/top/strings.js';
import { agrees, drive } from './lib/drive.mjs';
import { launch } from './lib/harness.mjs';
import { VISITOR } from './lib/playthrough.mjs';
import { stories, world } from './lib/texts.mjs';

async function check(name, fn) {
  const note = await fn();
  console.log(`ok  ${name}${note ? `  ${note}` : ''}`);
}

// ─── Without a page ───

const fresh = createCore({ world, stories }).state();
await check('the strings: the same keys in both languages', () => {
  assert.deepEqual(Object.keys(STRINGS.en).sort(), Object.keys(STRINGS.fr).sort());
  for (const lang of ['en', 'fr']) for (const [key, value] of Object.entries(STRINGS[lang])) assert(value, `${lang} ${key}`);
});
await check('every letter of the world, of the stories and of what is told can be written', () => {
  const said = [...world, ...Object.values(stories)].flatMap((text) => [...text.matchAll(/"([^"]*)"/g)].map(([, words]) => words));
  const all = [...said, JSON.stringify([STRINGS, SHARED].map(Object.values)).replace(/[{}[\]\\]/g, ''), Object.values(TOLD).flatMap((words) => Object.values(words).flat()).filter((words) => typeof words === 'string').join(' ').replace(/[{}`]/g, '')];
  assert.deepEqual(missing(all.join(' ').replaceAll('☰', '')), []);
  for (const text of said) for (const line of wrap(text, 170)) assert(widthOf(line) <= 170, line);
});
await check('the map: every place can be walked to, every mark has a place in the picture and can be reached', () => {
  const start = STANDS.Desk.first;
  for (const [place, { tiles, first }] of Object.entries(STANDS)) {
    assert(isFree(first) && standsAt(first) === place, `${place}: where he stands first`);
    for (const tile of tiles) assert(isFree(tile) && pathTo(start, (one) => sameTile(one, tile)), `${place} ${tile}`);
    const marks = marksOf(fresh, place);
    assert(marks.length >= 4, place);
    for (const mark of marks) {
      assert(MARKS[mark], `there is no picture for ${mark}`);
      assert(reaching(MARKS[mark].tile, place).some(({ tile, way }) => sameTile(next(tile, way), MARKS[mark].tile) && standsAt(tile) === place), `${mark} cannot be reached from its place`);
    }
  }
  const home = lying(fresh);
  assert.equal(home.length, 10);
  // What lies at home lies before a tile of its own: what he faces is never in doubt. The calendar hangs behind one of them.
  const tiles = home.filter(({ thing }) => thing !== 'Calendar').flatMap((one) => one.tiles.map(String));
  assert.equal(new Set(tiles).size, tiles.length);
});
await check('the colours: sixteen, and sixteen after dusk, for every skin and every vision', () => {
  for (const skin of ['beige', 'ebony', '#336699', 'none']) for (const vision of ['toma', 'full', 'mono']) for (const set of Object.values(palettes({ skin, vision }))) {
    assert.equal(set.length, 16);
    for (const hex of set) assert.match(hex, /^#[0-9a-f]{6}$/);
  }
  for (const [name, { width, height }] of Object.entries({ ...PROPS, ...SIGNS })) assert(width >= 3 && width <= 20 && height <= 21, name);
});

await check('they move: Toma has four ways and his steps, Gotchii breathes, blinks and shows what he lacks', () => {
  const drawn = (fn) => {
    const s = createScreen(48, 40);
    s.clear(2);
    fn(s);
    return Array.from({ length: 48 * 40 }, (_, i) => s.get(i % 48, Math.floor(i / 48))).join();
  };
  const allDiffer = (all, what) => assert.equal(new Set(all).size, all.length, what);
  allDiffer(['up', 'down', 'left', 'right'].flatMap((way) => [0, 1, 3].map((step) => drawn((s) => drawToma(s, 24, 36, { way, step })))), 'the ways and steps');
  const low = { Hunger: 'low', Dirt: 'low', Tangle: 'low', Fatigue: 'low' };
  const him = (bands, more = {}, options = {}) => drawn((s) => drawGotchii(s, 24, 36, { bands: { ...low, ...bands }, ...more }, options));
  allDiffer([him({}), him({}, {}, { beat: 1 }), him({}, {}, { isBlinking: true })], 'breathing and blinking');
  allDiffer([him({}), ...Object.keys(low).flatMap((name) => ['middle', 'high'].map((band) => him({ [name]: band }))), ...['wet', 'insideOut', 'tucked', 'asleep'].map((name) => him({}, { [name]: true }))], 'his state');
});

// ─── In the page ───

const now = (h) => h.ttg((ttg) => ttg.views[0].now());
const settled = (h) => h.ttg((ttg) => ttg.views[0].settled());
const facts = (h) => h.ttg((ttg) => ttg.link.state.facts);
const press = async (h, ...keys) => {
  for (const key of keys) await h.page.keyboard.press(key);
  await settled(h);
};
/** What the player presses for a sentence, pressed. */
async function act(h, sentence) {
  const steps = await h.ttg((ttg, said) => ttg.views[0].plan(said), sentence);
  for (const step of steps) if (step.press) await h.page.keyboard.press(step.press);
  await settled(h);
}
/** Closes whatever the box says. */
async function hush(h) {
  for (let i = 0; i < 40 && (await now(h)).open; i++) await press(h, (await now(h)).open === 'list' ? 'KeyX' : 'KeyZ');
  assert.equal((await now(h)).open, null);
}
/** The colours of the room as they are on the canvas, and whether each pixel is a whole number of px. */
const colours = (h) =>
  h.page.evaluate(() => {
    const canvas = document.querySelector('.top .room');
    const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    return { count: new Set(new Uint32Array(data.buffer)).size, sizes: [...document.querySelectorAll('.top canvas')].filter((one) => one.getClientRects().length).map((one) => [one.getBoundingClientRect().width / one.width, one.getBoundingClientRect().height / one.height]).flat() };
  });

{
  const h = await launch({ view: 'top', query: 'fast=1&fresh=1' });
  try {
    await check('it opens on the room, in whole pixels and few colours', async () => {
      await agrees(h, 'top');
      assert.equal(await h.page.evaluate(() => window.__game), undefined);
      assert.deepEqual([(await now(h)).open, (await now(h)).scale, (await now(h)).seen], ['tell', 3, [320, 240]]);
      const { count, sizes } = await colours(h);
      assert(count > 16 && count <= 32, `${count} colours after dusk`);
      assert(sizes.length >= 3 && sizes.every((size) => size === 3), `one size of pixel: ${sizes}`);
      await h.shot('top-open');
      assert.equal(await h.page.locator('[data-pad]').count(), 0, 'no buttons without a finger');
    });

    await check('he walks a tile for each press, turns to what is in the way, and stops there', async () => {
      await hush(h);
      assert.deepEqual((await now(h)).tile, STANDS.Desk.first);
      await press(h, 'ArrowDown', 'ArrowRight', 'KeyS', 'KeyD');
      assert.deepEqual([(await now(h)).tile, (await now(h)).way], [[10, 8], 'right']);
      await press(h, 'KeyA', 'KeyW', 'KeyW', 'KeyW', 'ArrowUp');
      assert.deepEqual([(await now(h)).tile, (await now(h)).way], [[9, 6], 'up']);
      await h.shot('top-room');
      await agrees(h, 'top');
    });

    await check('A: a list of what can be done to what he faces; up, down, B, and one of them done', async () => {
      await press(h, 'KeyZ');
      const { entries, open } = await now(h);
      assert.deepEqual([open, entries.at(-1), entries.includes('Toma strokes Gotchii.')], ['list', 'Toma looks at Gotchii.', true]);
      await h.shot('top-list');
      await press(h, 'ArrowUp');
      assert.equal((await now(h)).index, entries.length - 1);
      await press(h, 'KeyX');
      assert.equal((await now(h)).open, null);
      await press(h, 'Space', 'ArrowDown', 'Space');
      assert.match((await now(h)).box.join(' '), /Your finger sinks in/);
      assert.match(await h.page.locator('.top [role="log"]').textContent(), /Your finger sinks in/);
      await hush(h);
      // The middle of the room: nothing is there.
      await press(h, 'ArrowDown', 'ArrowDown', 'KeyZ');
      assert.match((await now(h)).box.join(' '), /Toma's desk/);
      await hush(h);
    });

    await check('two things in two hands; B puts down the last one first, from across the room too', async () => {
      await act(h, 'Toma takes the Sponge.');
      await act(h, 'Toma takes the Brush.');
      assert.deepEqual(await h.ttg((ttg) => ttg.link.state.hands), { left: 'Brush', right: 'Sponge' });
      await agrees(h, 'top');
      await h.shot('top-both-hands');
      await hush(h);
      await press(h, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'KeyX');
      assert.deepEqual([await h.ttg((ttg) => ttg.link.state.hands), standsAt((await now(h)).tile)], [{ left: null, right: 'Sponge' }, 'Desk']);
      await hush(h);
      await press(h, 'KeyX');
      assert.deepEqual(await h.ttg((ttg) => ttg.link.state.hands), { left: null, right: null });
      await agrees(h, 'top');
      await hush(h);
    });

    await check('everything that can be done now can be done here', async () => {
      await act(h, 'Toma takes the Spoon.');
      const lost = await h.ttg((ttg) => ttg.link.state.actions.map(({ sentence }) => sentence).filter((sentence) => !ttg.views[0].plan(sentence)));
      // The text lets him take what he holds already, which changes nothing; there is nothing to walk up to for it.
      assert.deepEqual(lost.filter((sentence) => sentence !== 'Toma takes Spoon.'), []);
      await hush(h);
      await press(h, 'KeyX');
      assert.deepEqual(await h.ttg((ttg) => ttg.link.state.hands), { left: null, right: null });
      await hush(h);
    });

    await check('the mouse: a click on the floor walks there, on a thing goes to it, on a line of the list does it', async () => {
      const at = (x, y) => h.page.evaluate(([px, py]) => (({ left, top }) => [left + px * 3 + 1, top + py * 3 + 1])(document.querySelector('.top .view').getBoundingClientRect()), [x, y]);
      await h.page.mouse.click(...(await at(11 * 16 + 8, 11 * 16 + 8)));
      await settled(h);
      assert.deepEqual((await now(h)).tile, [11, 11]);
      await h.page.mouse.click(...(await at(73, 60)));
      await settled(h);
      assert.deepEqual((await now(h)).entries, ['Toma pokes Lamp.', 'Toma looks at Lamp.']);
      await h.page.locator('[data-do="Toma pokes Lamp."]').click();
      await settled(h);
      assert.equal((await facts(h)).includes('Lamp is On.'), false);
      await agrees(h, 'top');
      await hush(h);
      // The keys are still his: Space is no press of the button that was clicked.
      await press(h, 'Space', 'Space');
      assert.equal((await facts(h)).includes('Lamp is On.'), true);
      await hush(h);
      // The bed, from its side.
      await h.page.mouse.click(...(await at(60, 160)));
      await settled(h);
      assert.match((await now(h)).box.join(' '), /Toma's bed/);
      assert.equal(standsAt((await now(h)).tile), 'Bed');
      assert.equal(await h.ttg((ttg) => ttg.link.state.here), 'Bed', 'where he stands is where he is');
      await hush(h);
      // Back before the desk, by its floor.
      await h.page.mouse.click(...(await at(8 * 16 + 8, 6 * 16 + 8)));
      await settled(h);
      assert.equal(await h.ttg((ttg) => ttg.link.state.here), 'Desk');
      await agrees(h, 'top');
      await hush(h);
    });

    await check('Tab and Enter alone', async () => {
      await h.page.locator('.top [data-thing="Radio"]').focus();
      await h.page.keyboard.press('Enter');
      await settled(h);
      assert.equal(await h.page.evaluate(() => document.activeElement.dataset.do), 'Toma pokes Radio.');
      await h.page.keyboard.press('Tab');
      assert.equal((await now(h)).index, 1);
      await h.page.keyboard.press('Shift+Tab');
      await h.page.keyboard.press('Enter');
      await settled(h);
      assert.equal((await facts(h)).includes('Radio is On.'), true);
      assert.equal(await h.page.evaluate(() => document.activeElement.dataset.ui), 'box-next');
      await h.shot('top-radio');
      await h.page.keyboard.press('Enter');
      assert.equal((await now(h)).open, null);
      await agrees(h, 'top');
    });

    await check('time that goes by itself disturbs nothing; what another view did is told, what it was refused is not', async () => {
      await press(h, 'Enter');
      const before = await now(h);
      assert.equal(before.open, 'list');
      await h.ttg((ttg) => ttg.link.control('pulse', 15));
      assert.deepEqual(await now(h), before);
      await agrees(h, 'top');
      await h.ttg((ttg) => ttg.link.do('Toma washes Gotchii.', { by: 'told' }));
      assert.deepEqual(await now(h), before);
      await h.ttg((ttg) => ttg.link.do('Toma strokes Gotchii.', { by: 'told' }));
      assert.match((await now(h)).box.join(' '), /You run your hand/);
      await hush(h);
    });

    await check('the light: by day everywhere, after dusk where a lamp is', async () => {
      const lit = async (said, shot) => {
        await h.ttg((ttg, text) => ttg.link.control('tell', text), said);
        if (shot) await h.shot(shot);
        return (await colours(h)).count;
      };
      const day = await lit('Clock has Hour 9.', 'top-day');
      assert(day <= 16, `${day} colours by day`);
      const lamp = await lit('Clock has Hour 21. Bulb is Off. Lamp is On.', 'top-lamp');
      await lit('Lamp is Off.', 'top-dark');
      assert(lamp > 16 && lamp <= 32);
      await agrees(h, 'top');
      await lit('Bulb is On. Lamp is On.');
    });

    await check('the page menu, the language and the vision', async () => {
      await press(h, 'KeyL');
      assert.equal(await h.ttg((ttg) => ttg.link.state.lang), 'fr');
      assert.match((await now(h)).box.join(' '), /Le bureau de Toma/);
      const pixel = () => h.page.evaluate(() => [...document.querySelector('.top .room').getContext('2d').getImageData(160, 30, 1, 1).data].join());
      const was = await pixel();
      await press(h, 'KeyV');
      assert.notEqual(await pixel(), was);
      await press(h, 'KeyV', 'KeyV', 'KeyV', 'KeyV', 'KeyV', 'KeyV', 'KeyV');
      await h.ttg((ttg) => ttg.page.set('vision', 'toma'));
      assert.equal(await pixel(), was);
      await h.page.keyboard.press('o');
      assert.equal(await h.page.locator('[data-menu="show-top"]').getAttribute('aria-pressed'), 'true');
      await h.shot('top-page-menu');
      await h.page.keyboard.press('o');
      await h.page.locator('[data-ui="page-menu-open"]').click();
      await h.page.locator('[data-menu="lang-en"]').click();
      await h.page.locator('[data-menu="done"]').click();
      await hush(h);
      await h.page.waitForFunction(() => document.activeElement === document.body);
    });

    await check('a story to its half, a reload, taken away and put back, and to its end', async () => {
      await h.ttg(async (ttg) => {
        await ttg.link.control('reset', 'scene');
        await ttg.link.control('open', 'visitor');
      });
      const half = 11;
      await drive(h, 'top', VISITOR, { to: half });
      await h.shot('top-story');
      const was = await facts(h);
      await h.page.reload();
      await h.ready();
      assert.deepEqual(await facts(h), was, 'found again');
      await agrees(h, 'top');
      await h.ttg(async (ttg) => {
        const root = document.querySelector('#root');
        ttg.views[0].unmount();
        if (root.childElementCount) throw new Error('something is left');
        const { mount } = await import('/src/views/top/index.js');
        ttg.views[0] = await mount({ root, link: ttg.link, page: ttg.page });
      });
      const end = await drive(h, 'top', VISITOR, { from: half });
      assert.deepEqual([end.act.phase, end.time.period], ['open', 'dawn']);
      await h.shot('top-end');
    });

    await check('the sheet: every sprite, and all that is to be seen of Gotchii', async () => {
      await h.page.evaluate(async () => {
        const [{ createScreen }, { palettes }, { drawToma, PROPS, SIGNS }, { drawGotchii }] = await Promise.all(['screen', 'palette', 'sprites', 'gotchii'].map((name) => import(`/src/views/top/${name}.js`)));
        const s = createScreen(250, 156);
        s.clear(2);
        ['up', 'down', 'right', 'left'].forEach((way, i) => [0, 1, 2, 3].forEach((step) => drawToma(s, 12 + i * 60 + step * 15, 30, { way, step })));
        const bands = (Hunger, Dirt, Tangle, Fatigue) => ({ Hunger, Dirt, Tangle, Fatigue });
        const [l, m, g] = ['low', 'middle', 'high'];
        const all = [[bands(l, l, l, l)], [bands(m, m, m, m)], [bands(g, g, g, g)], [bands(l, l, l, l), { wet: true }], [bands(l, l, l, l), { insideOut: true }], [bands(l, l, l, l), { tucked: true }], [bands(l, l, l, l), {}, { squash: 6 }], [bands(g, l, l, l)], [bands(l, g, l, l)], [bands(l, l, g, l)], [bands(l, l, l, g)], [bands(l, l, l, l), { asleep: true }], [bands(m, l, l, l), {}, { chew: true, beat: 1 }], [bands(l, l, l, l), {}, { look: 1 }]];
        all.forEach(([one, him, options], i) => drawGotchii(s, 18 + (i % 7) * 34, 62 + Math.floor(i / 7) * 28, { bands: one, ...him }, options));
        let [x, y] = [6, 100];
        for (const sprite of [...Object.values(PROPS), ...Object.values(SIGNS)]) {
          if (x + sprite.width > 246) [x, y] = [6, y + 26];
          s.draw(sprite, x, y);
          x += sprite.width + 4;
        }
        const { day } = palettes({ skin: 'beige', vision: 'full' });
        const canvas = document.createElement('canvas');
        [canvas.width, canvas.height] = [1250, 780];
        const context = canvas.getContext('2d');
        for (let j = 0; j < 156; j++) for (let i = 0; i < 250; i++) (context.fillStyle = day[s.get(i, j)]), context.fillRect(i * 5, j * 5, 5, 5);
        canvas.style.cssText = 'position: fixed; left: 0; top: 0; z-index: 99;';
        canvas.id = 'sheet';
        document.body.append(canvas);
      });
      await h.shot('top-sheet');
      await h.page.evaluate(() => document.querySelector('#sheet').remove());
    });
  } finally {
    await h.close();
  }
}

// ─── As it moves ───
{
  const h = await launch({ view: 'top', query: 'fresh=1' });
  try {
    await check('letters come one by one, A shows them all; a key held down walks on; a deed is seen', async () => {
      assert.equal((await now(h)).open, 'tell');
      await h.page.keyboard.press('KeyZ');
      await h.page.keyboard.press('KeyZ');
      await hush(h);
      await h.page.keyboard.down('ArrowDown');
      await h.page.waitForFunction(() => window.__ttg.views[0].now().tile[1] >= 9);
      await h.shot('top-walking');
      await h.page.keyboard.up('ArrowDown');
      await settled(h);
      const { tile } = await now(h);
      await h.page.waitForTimeout(500);
      assert.deepEqual((await now(h)).tile, tile, 'he stops when it is let go');
      // Asked for while he walks: done when he is there.
      for (const step of await h.ttg((ttg) => ttg.views[0].plan('Toma takes the Sponge.'))) await (step.press ? h.page.keyboard.press(step.press) : settled(h));
      assert.equal((await h.ttg((ttg) => ttg.link.state.hands)).right, 'Sponge');
      await agrees(h, 'top');
      await hush(h);
      await h.page.keyboard.press('KeyX');
      await h.page.waitForTimeout(150);
      await h.shot('top-putting');
      await settled(h);
      await agrees(h, 'top');
    });
    await check('with a way held he goes by a place; where he stops, he is', async () => {
      await hush(h);
      await h.ttg(async (ttg) => {
        await ttg.link.do('Toma goes to the Window.', { by: 'told' });
        await ttg.views[0].settled();
        window.__heard = [];
        ttg.link.on(({ sentence, by }) => window.__heard.push(`${by} ${sentence}`));
      });
      await hush(h);
      // Along the desk to its end, on without a stop, and up to the mirror.
      await press(h, 'ArrowDown');
      assert.deepEqual((await now(h)).tile, [2, 6]);
      await h.page.keyboard.down('ArrowRight');
      await h.page.waitForFunction(() => window.__ttg.views[0].now().tile[0] >= 15);
      await h.page.keyboard.up('ArrowRight');
      await settled(h);
      assert.deepEqual((await h.page.evaluate(() => window.__heard)).filter((each) => /goes to/.test(each)), ['top Toma goes to Mirror.']);
      await hush(h);
      await h.ttg(async (ttg) => (await ttg.link.do('Toma goes to the Desk.', { by: 'told' }), await ttg.views[0].settled()));
      await hush(h);
    });
    await check('standing before another place says that he goes there, once', async () => {
      await hush(h);
      await h.page.evaluate(() => void (window.__heard = []));
      for (let i = 0; i < 2; i++) await press(h, 'ArrowDown');
      for (let i = 0; i < 6; i++) await press(h, 'ArrowLeft');
      await settled(h);
      assert.deepEqual((await h.page.evaluate(() => window.__heard)).filter((each) => /goes to/.test(each)), ['top Toma goes to Bed.']);
      assert.equal(await h.ttg((ttg) => ttg.link.state.here), 'Bed');
      await agrees(h, 'top');
      await h.shot('top-bed');
    });
  } finally {
    await h.close();
  }
}

// ─── A phone, with fingers, in French ───
{
  const h = await launch({ view: 'top', query: 'fast=1&fresh=1&lang=fr&story=visitor', size: [390, 844], phone: true });
  try {
    await check('a phone, in French: nothing over anything else, all of it for a finger', async () => {
      const boxes = await h.page.evaluate(() => Object.fromEntries([['view', '.view'], ['strip', '.strip'], ['box', '[data-ui="box"]'], ...['up', 'down', 'left', 'right', 'a', 'b', 'menu'].map((id) => [id, `[data-pad="${id}"]`])].map(([id, selector]) => [id, (({ left, top, right, bottom }) => ({ left, top, right, bottom }))(document.querySelector(`.top ${selector}`).getBoundingClientRect())])));
      const all = Object.entries(boxes);
      for (const [id, box] of all) {
        assert(box.left >= 0 && box.top >= 0 && box.right <= 390 && box.bottom <= 844, `${id} is not all in the page`);
        if (id.length < 6 && !['view', 'strip', 'box'].includes(id)) assert(box.right - box.left >= 44 && box.bottom - box.top >= 44, `${id} is too small`);
        for (const [other, one] of all) if (other !== id) assert(box.right <= one.left || one.right <= box.left || box.bottom <= one.top || one.bottom <= box.top, `${id} is over ${other}`);
      }
      assert.deepEqual([(await now(h)).scale, (await now(h)).seen], [2, [195, 240]]);
      await h.shot('top-phone');
    });
    await check('the cross, a long list and its arrows', async () => {
      const tap = (selector) => h.page.locator(selector).tap();
      for (let i = 0; i < 30 && (await now(h)).open; i++) await tap('[data-ui="box-next"]');
      await tap('[data-pad="down"]');
      await tap('[data-pad="right"]');
      assert.deepEqual((await now(h)).tile, [9, 7]);
      await tap('[data-pad="menu"]');
      await h.shot('top-phone-menu');
      await tap('[data-ui="list-more"]');
      assert((await now(h)).index > 0);
      await tap('[data-ui="list-less"]');
      assert.equal((await now(h)).index, 0);
      await tap('[data-pad="b"]');
      await tap('[data-pad="up"]');
      await tap('[data-pad="a"]');
      const { tile, open, entries } = await now(h);
      assert.deepEqual([tile, open, entries.at(-1)], [[9, 6], 'list', 'Toma looks at Gotchii.']);
      // The same list closed and opened again is as good as new.
      await tap('[data-pad="b"]');
      await tap('[data-pad="a"]');
      await tap('[data-do="Toma looks at Gotchii."]');
      assert.equal((await now(h)).open, 'tell');
    });
  } catch (err) {
    await h.shot('top-phone-failed');
    throw err;
  } finally {
    await h.close();
  }
}
{
  const h = await launch({ view: 'top', query: 'fast=1&fresh=1&lang=fr&story=visitor', size: [390, 844], phone: true });
  try {
    await check('a phone, in French: the whole story with a finger', async () => {
      await drive(h, 'top', VISITOR, { touch: true });
      assert.equal(await h.ttg((ttg) => ttg.page.touch), true);
      await h.shot('top-phone-end');
    });
  } finally {
    await h.close();
  }
}

// ─── Beside another view ───
for (const [size, phone] of [[[1280, 800], false], [[390, 844], true]]) {
  const h = await launch({ view: 'top,told', query: 'fast=1&fresh=1&story=visitor', size, phone });
  try {
    await check(`beside the told view at ${size.join('x')}, driven through this one`, async () => {
      await drive(h, 'top', VISITOR, { touch: phone, others: ['told'], to: phone ? 4 : 8 });
      await h.shot(`top-beside-${size[0]}`);
    });
  } finally {
    await h.close();
  }
}
console.log('view top ok');
