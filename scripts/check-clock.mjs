#!/usr/bin/env bun
/**
 * The game's clock as the close-ups and the debug panel use it (ARCHITECTURE §4, §11): another day at the same time, the clock behind
 * an open close-up, and its section in the panel, in both languages at 1280x800 and 390x844. Its periods, what is saved and the
 * light are in check-daylight.mjs. Shots: shots/clock-panel-*.png.
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';

let count = 0;
async function check(name, fn) {
  await fn();
  count++;
  console.log(`ok  ${name}`);
}

for (const size of [[1280, 800], [390, 844]]) {
  const say = (name) => `${name} (${size.join('x')})`;
  const h = await launch({ size, query: 'mode=right&lang=en&footsteps=0&hud=1&closeup=radio&clock=2026-12-31T12:20' });
  const { page, game: g } = h;
  const ui = (name) => page.locator(`[data-ui="${name}"]`);
  const local = () => g((game) => { const d = game.clock.now(); return [d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes()]; });

  try {
    await check(say('clock= and closeup= together: the time asked for, with the radio open'), async () => {
      assert.deepEqual(await local(), [2026, 12, 31, 12, 20]);
      assert.equal(await g((game) => game.state().closeup), 'radio');
    });

    await check(say('behind an open close-up: a new minute is told; another day keeps the time of day and is told as set'), async () => {
      const s = await g(async (game) => {
        const log = [];
        const off = game.events.on('clock', (e) => log.push([e.now.getDate(), e.now.getHours(), e.now.getMinutes(), e.period, e.set]));
        game.clock.set(new Date(2026, 11, 31, 12, 20, 59, 800));
        await new Promise((done) => setTimeout(done, 400));
        game.time.advance(0.1);
        const day = game.clock.now();
        day.setDate(9);
        game.clock.set(day);
        off();
        return { log, closeup: game.state().closeup };
      });
      assert.deepEqual(s, { log: [[31, 12, 20, 'noon', true], [31, 12, 21, 'noon', false], [9, 12, 21, 'noon', true]], closeup: 'radio' });
    });

    await check(say('Reset › Scene closes the close-up and goes back to the device’s date and time'), async () => {
      const s = await g((game) => { game.reset.scene(); game.time.advance(0.5); return [game.state().closeup, game.clock.isDevice]; });
      assert.deepEqual([s[0] ?? null, s[1]], [null, true]);
      assert.deepEqual((await local()).slice(0, 4), [2026, 12, 23, 22]);
    });

    await check(say('the debug panel says date, period, time and whose time it is, in both languages, inside the panel'), async () => {
      const read = async (lang) => {
        await g((game, lang) => { game.i18n.setLang(lang); game.time.advance(0.1); }, lang);
        await ui('clock').scrollIntoViewIfNeeded();
        await h.shot(`clock-panel-${lang}${size[0] < size[1] ? '-390x844' : ''}`);
        const [box, panel] = [await ui('clock').boundingBox(), await ui('debug').boundingBox()];
        assert(box.x >= panel.x && box.x + box.width <= panel.x + panel.width, JSON.stringify([box, panel]));
        return (await ui('clock').locator('span').allTextContents()).map((s) => s.replace(/\s/g, ' '));
      };
      const device = await read('en');
      assert.equal(device[0], 'Wednesday, December 23, 2026');
      assert.match(device[1], /^Night · 10:3\d PM$/);
      assert.equal(device[2], 'This device’s time');
      await g((game) => game.clock.set(new Date(2027, 1, 3, 6, 10)));
      assert.deepEqual(await read('en'), ['Wednesday, February 3, 2027', 'Dawn · 6:10 AM', 'Set to another time']);
      assert.deepEqual(await read('fr'), ['mercredi 3 février 2027', 'Aube · 6 h 10', 'Réglée à une autre heure']);
    });
  } finally {
    await h.close();
  }
}
console.log(`${count} checks passed`);
