#!/usr/bin/env bun
/**
 * The wall calendar and its close-up (docs/ROOM.md part 4, ARCHITECTURE §10.2): what the page of a month holds, touched on the
 * wall in every mode and both renderers, days tapped with the mouse, a finger and the keys, the X's that follow, the neighbours'
 * days that turn the page, both languages, a reload, a reset and midnight; then read in the views without the 3D, by their own
 * keys and fingers (check-view-lcd.mjs has the device); chosen in the room beside the text and the other way round; at 1280x800 and 390x844. Shots: shots/calendar-*.png.
 */
import assert from 'node:assert/strict';
import { CIRCLED, dateOf, monthPage } from '../src/closeups/month.js';
import { turnTo } from '../src/core/month.js';
import { act, agrees } from './lib/drive.mjs';
import { launch } from './lib/harness.mjs';

let count = 0;
async function check(name, fn) {
  const note = await fn();
  count++;
  console.log(`ok  ${name}${note ? `  ${JSON.stringify(note)}` : ''}`);
}

await check('the page: every month of eight years whole, in its weeks, with days of both neighbours, and the X exactly before the date', () => {
  for (let m = 0; m < 96; m++) {
    const last = new Date(2024, m + 1, 0).getDate();
    for (const day of [1, 15, last]) {
      const date = new Date(2024, m, day, 23, 59);
      const { cells } = monthPage(date);
      const own = cells.filter((cell) => cell.own);
      assert.deepEqual(own.map((cell) => cell.day), Array.from({ length: last }, (_, i) => i + 1));
      cells.forEach(({ id }, i) => assert.equal(dateOf(id).getDay(), i % 7, id));
      assert(!cells[0].own && !cells.at(-1).own);
      assert.equal(own.filter((cell) => cell.past).length, day - 1);
      assert.deepEqual(cells.filter((cell) => cell.today).map((cell) => cell.day), [day]);
      assert.deepEqual(Object.fromEntries(cells.filter((cell) => cell.circled).map((cell) => [cell.day, cell.circled])), CIRCLED);
    }
  }
});

/**
 * What is drawn on a day, read off the sheet itself: the pen of the X on a diagonal clear of the figures, and the circle. By the
 * colours of defs/calendar.js.
 */
const DRAWN = (game) => {
  const { parts } = game.closeups.current;
  const { image } = parts[0].object3D.material.map;
  const { data, width } = image.getContext('2d').getImageData(0, 0, image.width, image.height);
  const is = (hex) => { const v = parseInt(hex, 16); return (i) => data[i] === v >> 16 && data[i + 1] === ((v >> 8) & 255) && data[i + 2] === (v & 255); };
  const [pen, pale, ink, today] = ['a5483c', 'c79a86', '27447c', 'f2c94c'].map(is);
  return parts.map(({ id, object3D }) => {
    const { uv } = object3D.geometry.attributes;
    const us = [0, 1, 2, 3].map((k) => uv.getX(k) * image.width);
    const vs = [0, 1, 2, 3].map((k) => (1 - uv.getY(k)) * image.height);
    const n = { pen: 0, pale: 0, ink: 0, today: 0 };
    for (let y = Math.round(Math.min(...vs)) + 1; y < Math.max(...vs) - 1.5; y++) for (let x = Math.round(Math.min(...us)) + 1; x < Math.max(...us) - 1.5; x++) {
      const i = (y * width + x) * 4;
      if (pen(i)) n.pen++;
      else if (pale(i)) n.pale++;
      else if (ink(i)) n.ink++;
      else if (today(i)) n.today++;
    }
    return { id, ...n };
  });
};

for (const size of [[1280, 800], [390, 844]]) {
  const narrow = size[0] < size[1];
  const tag = narrow ? '-390x844' : '';
  const say = (name) => `${name} (${size.join('x')})`;
  const START = '2026-12-16T12:20';
  const h = await launch({ size, query: `mode=right&lang=en&footsteps=0&clock=${START}` });
  const { page, game: g } = h;
  const wait = (s) => g((game, s) => void game.time.advance(s), s);
  const current = () => g((game) => game.state().closeup);
  const line = () => page.locator('[data-ui="closeup-says"]').textContent();
  const now = () => g((game) => { const d = game.clock.now(); return [d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours()]; });
  const place = (id) => g((game, id) => { const { x, y } = game.debug.screenOf(game.closeups.current ? game.closeups.at(id) : id); return [x, y]; }, id);
  const set = (...at) => g((game, at) => { game.clock.set(new Date(...at)); game.time.advance(0.1); }, at);
  const ids = () => g((game) => game.closeups.current.parts.map(({ id }) => id));
  const click = async (id) => {
    await page.mouse.move(...(await place(id)));
    await wait(0.4);
    await page.mouse.down();
    await wait(0.1);
    await page.mouse.up();
    await wait(0.4);
  };
  const open = async () => {
    await g((game) => { game.closeups.close({ now: true }); game.closeups.open('calendar'); game.time.advance(0.5); });
    assert.equal(await current(), 'calendar');
  };
  const away = async () => { await page.mouse.move(size[0] / 2, size[1] - 3); await wait(0.5); };
  const drawn = () => g(DRAWN);
  const crossed = async () => (await drawn()).filter(({ pen }) => pen > 8).map(({ id }) => id);
  const days = (month, from, to) => Array.from({ length: to - from + 1 }, (_, i) => `${month}-${String(from + i).padStart(2, '0')}`);

  try {
    await check(say('on the wall in front of the desk: a touch opens it, in every mode and both renderers, and moves nothing'), async () => {
      for (const renderer of ['classic', 'stable']) {
        for (const mode of ['left', 'right', 'both']) {
          await g((game, [renderer, mode]) => { game.pipeline.setRenderer(renderer); game.controls.setMode(mode); game.time.advance(0.3); }, [renderer, mode]);
          await page.mouse.move(...(await place('calendar')));
          await wait(0.5);
          const { left, right } = await g((game) => game.state().controls.targets);
          assert.deepEqual([left, right].filter(Boolean), ['calendar'], `${renderer} ${mode}`);
          if (mode === 'right') await h.shot(`calendar-wall-${renderer}${tag}`);
          await click('calendar');
          await wait(0.3);
          assert.equal(await current(), 'calendar', `${renderer} ${mode}`);
          assert.deepEqual(await now(), [2026, 12, 16, 12], 'the touch itself changes nothing');
          await page.mouse.move(...(await place('2026-12-24')));
          await wait(0.6);
          await h.shot(`calendar-${renderer}-${mode}${tag}`);
          await page.keyboard.press('Escape');
          await wait(0.5);
          assert.equal(await current(), null);
        }
      }
      await g((game) => { game.controls.setMode('right'); game.time.advance(0.2); });
    });

    await check(say('its pick sphere takes nothing from what is beside it: only the sheet is touched'), async () => {
      const s = await g((game) => {
        const { group, size: [w, h] } = game.room.spot('calendar');
        const V = game.camera.position.constructor;
        const at = (x, y) => {
          const p = game.debug.screenOf(group.localToWorld(new V(x, y, 0.5)));
          return game.interactables.pick(game.pointer.ray((p.x / innerWidth) * 2 - 1, 1 - (p.y / innerHeight) * 2))?.it.id ?? null;
        };
        return { on: [at(0, 0), at(-w * 0.4, h * 0.35), at(w * 0.4, h * 0.35)], beside: [at(-w / 2 - 2, 0), at(0, h / 2 + 2), at(w / 2 + 2, h / 2)], radio: (() => { const p = game.debug.screenOf('radio'); return game.interactables.pick(game.pointer.ray((p.x / innerWidth) * 2 - 1, 1 - (p.y / innerHeight) * 2)).it.id; })() };
      });
      assert.deepEqual(s, { on: ['calendar', 'calendar', 'calendar'], beside: [null, null, null], radio: 'radio' });
    });

    await check(say('a tap on a later day and on an earlier one: that is the date, at the same time of day; the X’s are the days before it'), async () => {
      await open();
      await away();
      assert.equal(await line(), 'Wednesday, December 16');
      assert.deepEqual(await crossed(), days('2026-12', 1, 15));
      for (const [day, name] of [[24, 'December 24'], [9, 'December 9'], [10, 'December 10'], [1, 'December 1'], [31, 'December 31']]) {
        const id = `2026-12-${String(day).padStart(2, '0')}`;
        await click(id);
        assert.deepEqual(await page.evaluate(() => (({ time, texts }) => [time.date, texts.Today.text.replace(/^\w+, /, '')])(window.__ttg.link.state)), [id, name], 'the text tells the same day');
        assert.deepEqual(await now(), [2026, 12, day, 12]);
        assert.equal(await line(), name);
        assert.deepEqual(await crossed(), day > 1 ? days('2026-12', 1, day - 1) : []);
        assert.deepEqual((await drawn()).filter(({ today }) => today > 20).map(({ id }) => id), [id]);
        assert.equal(await g((game) => game.sound.played.at(-1)), 'calendar.day');
        assert.equal(await current(), 'calendar', 'it stays open');
      }
      await away();
      await h.shot(`calendar-later${tag}`);
    });

    await check(say('a few days are circled with a word or two, which the line says whole, in both languages'), async () => {
      const said = {};
      const circled = (await drawn()).filter(({ ink }) => ink > 30).map(({ id }) => +id.slice(-2));
      for (const day of Object.keys(CIRCLED)) assert(circled.includes(+day), `${day}: ${circled}`);
      for (const lang of ['en', 'fr']) {
        await g((game, lang) => { game.i18n.setLang(lang); game.time.advance(0.1); }, lang);
        for (const day of Object.keys(CIRCLED)) {
          await page.mouse.move(...(await place(`2026-12-${day.padStart(2, '0')}`)));
          await wait(0.3);
          (said[lang] ??= []).push(await line());
        }
        const { box, button } = await page.evaluate(() => Object.fromEntries([['box', 'closeup-says'], ['button', 'closeup-close']].map(([k, id]) => [k, document.querySelector(`[data-ui="${id}"]`).getBoundingClientRect().toJSON()])));
        assert(box.right <= button.left, JSON.stringify([box, button]));
        // Every month's title inside the sheet is a matter for the eyes: the longest with an accent, and the longest.
        await away();
        assert.equal(await line(), lang === 'en' ? 'Thursday, December 31' : 'Jeudi 31 décembre');
        await h.shot(`calendar-${lang}${tag}`);
      }
      assert.deepEqual(said, {
        en: ['December 2 · Rent', 'December 6 · Pills', 'December 11 · Mom: nights', 'December 16 · Checkup', 'December 20 · Parcel', 'December 25 · His bath'],
        fr: ['2 décembre · Loyer', '6 décembre · Pilules', '11 décembre · Maman\u00a0: nuit', '16 décembre · Suivi', '20 décembre · Colis', '25 décembre · Son bain'],
      });
      await set(2026, 1, 28, 12);
      await h.shot(`calendar-fr-february${tag}`);
      await set(2026, 8, 30, 12);
      assert.equal(await line(), 'Mercredi 30 septembre');
      await h.shot(`calendar-fr-september${tag}`);
      const box = await page.locator('[data-ui="closeup-says"]').boundingBox();
      assert(box.x + box.width <= (await page.locator('[data-ui="closeup-close"]').boundingBox()).x);
      await set(2026, 9, 1, 12);
      await page.mouse.move(...(await place('2026-10-01')));
      await wait(0.3);
      assert.equal(await line(), '1er octobre');
      await g((game) => { game.i18n.setLang('en'); game.time.advance(0.1); });
    });

    await check(say('a day of the month before or after turns the page, over the end of a year too, and back'), async () => {
      await set(2026, 11, 30, 12, 20);
      await click('2027-01-02');
      assert.deepEqual(await now(), [2027, 1, 2, 12]);
      assert.equal(await g((game) => game.sound.played.at(-1)), 'calendar.page');
      assert((await ids()).includes('2027-01-31'));
      assert.deepEqual(await crossed(), ['2027-01-01']);
      await away();
      await h.shot(`calendar-january${tag}`);
      await click('2026-12-29');
      assert.deepEqual(await now(), [2026, 12, 29, 12]);
      assert.deepEqual(await crossed(), days('2026-12', 1, 28));
      // Six weeks, and a February of four.
      await set(2027, 4, 31, 12);
      assert.deepEqual(await crossed(), days('2027-05', 1, 30));
      await away();
      await h.shot(`calendar-may${tag}`);
      await set(2026, 1, 14, 12);
      assert.deepEqual([(await ids())[0], (await ids()).at(-1)], ['2026-01-25', '2026-03-07']);
    });

    await check(say('with the keys: from the date by day and by week, Space sets it, Escape closes'), async () => {
      await set(2026, 11, 16, 12, 20);
      await open();
      const seen = [];
      for (const key of ['ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'ArrowUp', 'ArrowLeft']) {
        await page.keyboard.press(key);
        await wait(0.4);
        seen.push((await g((game) => game.state().controls.targets)).right);
      }
      assert.deepEqual(seen, [16, 17, 24, 17, 10, '09'].map((d) => `2026-12-${d}`));
      assert.deepEqual(await now(), [2026, 12, 16, 12], 'looking changes nothing');
      await page.keyboard.press('Space');
      await wait(0.5);
      assert.deepEqual(await now(), [2026, 12, 9, 12]);
      await page.keyboard.press('Escape');
      await wait(0.5);
      assert.equal(await current(), null);
    });

    await check(say('under a story the day is the story’s: a tap is refused in words, in both languages, without the pen; and none of his numbers moves with a day'), async () => {
      await set(2026, 11, 16, 12, 20);
      await open();
      const care = () => g((game) => Object.values(game.link.state.facts.filter((fact) => /^Gotchii has (Hunger|Dirt|Tangle|Fatigue|Wetness) /.test(fact))).map((fact) => Math.round(Number(/([\d.]+)\.$/.exec(fact)[1]) * 100) / 100));
      const was = await care();
      await click('2026-12-28');
      await click('2026-12-16');
      const next = await care();
      next.forEach((value, i) => assert(Math.abs(value - was[i]) < 0.02, JSON.stringify([was, next])));
      await g(async (game) => { await game.link.control('open', 'visitor'); game.time.advance(0.3); });
      assert.equal(await current(), 'calendar');
      const played = () => g((game) => game.sound.played.filter((id) => id.startsWith('calendar.')).length);
      const before = await played();
      for (const [lang, words] of [['en', "Not now. While there is a story, the day is the story's."], ['fr', "Pas maintenant. Tant qu'il y a une histoire, le jour est le sien."]]) {
        await g((game, lang) => { game.i18n.setLang(lang); game.time.advance(0.1); }, lang);
        await click('2026-12-30');
        assert.equal(await line(), words);
        const [box, button] = await Promise.all(['closeup-says', 'closeup-close'].map((ui) => page.locator(`[data-ui="${ui}"]`).boundingBox()));
        assert(box.x + box.width <= button.x && box.x >= 0, JSON.stringify([box, button]));
        await h.shot(`calendar-refused-${lang}${tag}`);
      }
      assert.deepEqual([await now(), await played()], [[2026, 12, 16, 12], before]);
      await page.mouse.move(...(await place('2026-12-29')));
      await wait(0.3);
      assert.equal(await line(), '29 décembre');
      await g(async (game) => { game.i18n.setLang('en'); await game.link.control('close'); game.time.advance(0.3); });
      await click('2026-12-30');
      assert.deepEqual(await now(), [2026, 12, 30, 12]);
      await page.keyboard.press('Escape');
      await wait(0.5);
    });

    await check(say('two fingers in both hands: each hand its day'), async () => {
      const s = await g((game) => {
        game.controls.setMode('both');
        game.closeups.open('calendar');
        game.time.advance(0.5);
        const at = (id) => game.debug.screenOf(game.closeups.at(id));
        const touch = (type, p, pointerId) => game.debug.pointer(type, p.x, p.y, { pointerType: 'touch', pointerId });
        const [a, b] = [at('2026-12-13'), at('2026-12-18')];
        const log = [];
        const off = game.events.on('closeup:use', ({ part }) => log.push(part));
        touch('down', a, 11);
        touch('down', b, 12);
        game.time.advance(0.05);
        touch('up', a, 11);
        touch('up', b, 12);
        game.time.advance(0.6);
        off();
        game.closeups.close({ now: true });
        game.controls.setMode('right');
        game.time.advance(0.2);
        return log.sort();
      });
      assert.deepEqual(s, ['2026-12-13', '2026-12-18']);
    });

    await check(say('midnight behind it and in the room; the calendar on the wall is the same page; the thing is there once after a cut'), async () => {
      const s = await g(async (game) => {
        const wall = () => {
          let map = null;
          game.interactables.get('calendar').object3D.traverse((node) => (map ??= node.material?.map));
          return map.image.toDataURL();
        };
        game.closeups.open('calendar');
        game.clock.set(new Date(2026, 11, 31, 23, 59));
        game.time.advance(0.5);
        const before = [game.closeups.current.parts[2].id, wall()];
        await game.link.control('pulse', 60);
        game.time.advance(0.1);
        const after = [game.closeups.current.parts.map(({ id }) => id).includes('2027-01-31'), wall()];
        const cut = game.scenes.goTo('desk');
        game.time.advance(1.2);
        await cut;
        game.time.advance(0.1);
        return { turned: after[0], repainted: before[1] !== after[1], day: game.clock.now().getDate(), things: game.interactables.list().filter(({ id }) => id === 'calendar').length, sheets: game.room.spot('calendar').group.children.length, closeup: game.state().closeup };
      });
      assert.deepEqual(s, { turned: true, repainted: true, day: 1, things: 1, sheets: 1, closeup: null });
    });

    await check(say('another shape of window meanwhile; a reload keeps the day; Reset › Scene goes back to the device’s'), async () => {
      await set(2026, 11, 16, 12, 20);
      await open();
      await page.setViewportSize({ width: size[1], height: size[0] });
      await page.waitForFunction((w) => window.__game.pipeline.sizes.css[0] === w, size[1]);
      await wait(0.4);
      await click('2026-12-18');
      assert.deepEqual(await now(), [2026, 12, 18, 12]);
      await page.setViewportSize({ width: size[0], height: size[1] });
      await page.waitForFunction((w) => window.__game.pipeline.sizes.css[0] === w, size[0]);
      await wait(0.4);
      await click('2026-12-28');
      await g((game) => game.store.save());
      await page.goto(`${new URL(page.url()).origin}/?paused=1&mode=right&lang=en&footsteps=0&closeup=calendar`);
      await page.waitForFunction(() => window.__game?.ready);
      await g((game) => game.ready.then(() => null));
      await wait(0.5);
      assert.deepEqual(await now(), [2026, 12, 28, 12]);
      assert.deepEqual(await crossed(), days('2026-12', 1, 27));
      await g((game) => { game.reset.scene(); game.time.advance(0.1); });
      assert.equal(await current(), null);
      await open();
      assert.deepEqual([(await now()).slice(0, 3), await crossed()], [[2026, 12, 23], days('2026-12', 1, 22)]);
    });

    await check(say('in the smallest and the largest pixels, with every texel group on: no error'), async () => {
      await g((game) => { game.pipeline.stable.setTexels(true); game.debug.moveTo(game.closeups.at('2026-12-29')); game.time.advance(0.4); });
      for (const step of [0, 4]) {
        await g((game, step) => { game.pipeline.setDensity(step); game.time.advance(0.1); }, step);
        await h.shot(`calendar-density-${step}${tag}`);
      }
      assert.deepEqual(await g((game) => [game.debug.errors, game.pipeline.rendererId]), [[], 'stable']);
    });
  } finally {
    await h.close();
  }
}

// The room beside the text: one date (docs/VIEWS.md part 10.2).
for (const [size, phone] of [[[1280, 800], false], [[390, 844], true]]) {
  const h = await launch({ view: '3d,told', query: 'fast=1&fresh=1', size, phone });
  try {
    await check(`3d,told: a day chosen in one shows in the other (${size.join('x')})`, async () => {
      const pane = (id) => h.page.locator(`.panes iframe[data-view="${id}"]`);
      const told = h.page.frameLocator('.panes iframe[data-view="told"]');
      const room = async (fn, arg) => (await (await pane('3d').elementHandle()).contentFrame()).evaluate(({ source, given }) => (0, eval)(`(${source})`)(window.__game, given), { source: String(fn), given: arg });
      const settle = () => room((game) => game.time.advance(0.5));
      /** A real press in the room's own pane, on a part of the close-up or on a thing of the room. */
      const press = async (id) => {
        const at = await room((game, one) => { const { x, y } = game.debug.screenOf(game.closeups.current ? game.closeups.at(one) : one); return [x, y]; }, id);
        const { x, y } = await pane('3d').boundingBox();
        const point = [at[0] + x + 2, at[1] + y + 2];
        if (phone) await h.page.touchscreen.tap(...point);
        else {
          await h.page.mouse.move(...point);
          await settle();
          await h.page.mouse.down();
          await settle();
          await h.page.mouse.up();
        }
        await settle();
        await h.page.waitForTimeout(200);
        await settle();
      };
      const line = () => h.page.frameLocator('.panes iframe[data-view="3d"]').locator('[data-ui="closeup-says"]').textContent();
      /** The day in yellow on the sheet in the room (a circle's words reach over the days beside it). */
      const sheet = async () => (await room(DRAWN)).reduce((best, one) => (one.today > best.today ? one : best)).id;
      const chosen = () => told.locator('.page [aria-current="date"]').getAttribute('data-do');
      await room((game) => (game.closeups.open('calendar'), game.time.advance(0.6)));
      await told.locator('[data-page="open"]').click();
      assert.equal(await chosen(), turnTo('2026-12-23'));

      await press('2026-12-30');
      assert.equal(await chosen(), turnTo('2026-12-30'), 'pressed in the room, told in the text');
      assert.match(await told.locator('[role="log"]').textContent(), /You turn the calendar\. It is Wednesday, December 30 now\./);
      await told.locator('[data-page="after"]').click();
      await told.locator(`[data-do='${turnTo('2027-01-11')}']`).click();
      await h.page.waitForTimeout(200);
      await settle();
      assert.equal(await sheet(), '2027-01-11', 'pressed in the text, on the sheet in the room');
      await h.shot(`calendar-split-${size[0]}`);
      await agrees(h, 'told');
      await agrees(h, '3d');
      // Under a story neither has it.
      await h.ttg((ttg) => void ttg.link.control('open', 'visitor'));
      await settle();
      await press('2027-01-20');
      assert.match(await line(), /^Not now\. While there is a story/);
      assert.equal(await told.locator('[data-page="open"]').count(), 0);
      assert.match(await told.locator('[role="log"]').textContent(), /Not now\. While there is a story/);
      assert.equal(await h.ttg((ttg) => ttg.link.state.time.date), '2027-01-11');
      assert.deepEqual(await room((game) => game.debug.errors), []);
    });
  } finally {
    await h.close();
  }
}

// The room beside the view from above: the sheet in the hand and the sheet in the room are one (docs/VIEWS.md part 11.6).
for (const [size, phone] of [[[1280, 800], false], [[390, 844], true]]) {
  const h = await launch({ view: '3d,top', query: 'fast=1&fresh=1', size, phone });
  try {
    await check(`3d,top: a day chosen in one shows in the other (${size.join('x')})`, async () => {
      const pane = (id) => h.page.locator(`.panes iframe[data-view="${id}"]`);
      const top = h.page.frameLocator('.panes iframe[data-view="top"]');
      const inside = async (id) => (await pane(id).elementHandle()).contentFrame();
      const room = async (fn, arg) => (await inside('3d')).evaluate(({ source, given }) => (0, eval)(`(${source})`)(window.__game, given), { source: String(fn), given: arg });
      const settle = async () => {
        await room((game) => game.time.advance(0.5));
        await (await inside('top')).evaluate(() => window.__ttg.views[0].settled());
      };
      const pressRoom = async (id) => {
        const at = await room((game, one) => (({ x, y }) => [x, y])(game.debug.screenOf(game.closeups.at(one))), id);
        const { x, y } = await pane('3d').boundingBox();
        const point = [at[0] + x + 2, at[1] + y + 2];
        if (phone) await h.page.touchscreen.tap(...point);
        else {
          await h.page.mouse.move(...point);
          await settle();
          await h.page.mouse.down();
          await settle();
          await h.page.mouse.up();
        }
        await settle();
        await h.page.waitForTimeout(200);
        await settle();
      };
      const pressTop = async (selector) => {
        await top.locator(selector)[phone ? 'tap' : 'click']();
        await h.page.waitForTimeout(200);
        await settle();
      };
      const chosen = () => top.locator('.sheet [aria-current="date"]').getAttribute('data-day');
      const drawn = async () => (await room(DRAWN)).reduce((best, one) => (one.today > best.today ? one : best)).id;
      const said = () => top.locator('[role="log"]').textContent();
      await room((game) => (game.closeups.open('calendar'), game.time.advance(0.6)));
      // It is taken off the wall by a press on it.
      await act(h, 'top', turnTo('2026-12-30'), { touch: phone, some: (steps) => steps.slice(0, steps.findIndex(({ click, press }) => click || press)) });
      await settle();
      assert.equal(await chosen(), '2026-12-23');

      await pressRoom('2026-12-30');
      assert.equal(await chosen(), '2026-12-30', 'pressed in the room, on the sheet from above');
      await pressTop('[data-page="after"]');
      await pressTop('[data-day="2027-01-11"]');
      assert.equal(await drawn(), '2027-01-11', 'pressed from above, on the sheet in the room');
      assert.equal(await chosen(), '2027-01-11');
      await h.shot(`calendar-split-top-${size[0]}`);
      await agrees(h, 'top');
      await agrees(h, '3d');
      // Under a story neither has it, and the one that is asked says why.
      await h.ttg((ttg) => void ttg.link.control('open', 'visitor'));
      await settle();
      await pressTop('[data-day="2027-01-20"]');
      assert.match(await said(), /Not now\. While there is a story/);
      assert.equal(await h.ttg((ttg) => ttg.link.state.time.date), '2027-01-11');
      assert.equal(await chosen(), '2027-01-11');
      await h.shot(`calendar-split-top-story-${size[0]}`);
      assert.deepEqual(await room((game) => game.debug.errors), []);
    });
  } finally {
    await h.close();
  }
}

// In the text and from above (docs/VIEWS.md part 16, walls).
for (const [size, lang, words] of [
  [[1280, 800], 'en', [/Today is Wednesday, December 23\./, /The next day with a circle is Friday, December 25\./, /“His bath”/, /planet with a ring/]],
  [[390, 844], 'fr', [/Aujourd'hui, c'est le mercredi 23 décembre\./, /encerclé est le vendredi 25 décembre\./, /«\s?Son bain\s?»/, /planète à anneau/]],
]) {
  for (const view of ['told', 'top']) {
    const phone = size[0] < size[1];
    const h = await launch({ view, size, phone, query: `fast=1&fresh=1&lang=${lang}` });
    try {
      await check(`read in the view "${view}", and the posters looked at (${size.join('x')})`, async () => {
        const log = async () => (await h.page.locator('[role="log"]').first().textContent()).replace(/\s+/g, ' ');
        await act(h, view, 'Toma looks at the Calendar.', { touch: phone });
        for (const said of words.slice(0, 3)) assert.match(await log(), said);
        await agrees(h, view);
        await h.shot(`calendar-${view}-${size[0]}`);
        await act(h, view, 'Toma looks at the Pictures.', { touch: phone });
        assert.match(await log(), words[3]);
        for (const id of ['2026-12-25', '2027-02-03']) {
          await act(h, view, turnTo(id), { touch: phone });
          assert.equal(await h.ttg((ttg) => ttg.link.state.time.date), id, `turned in the view "${view}"`);
          await agrees(h, view);
        }
      });
    } finally {
      await h.close();
    }
  }
}
console.log(`calendar ok, ${count} checks`);
