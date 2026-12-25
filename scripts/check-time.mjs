#!/usr/bin/env bun
/**
 * Time is the game's (docs/VIEWS.md part 5.1), in every view the same: without a story the clock runs with the device and Gotchii's numbers go as fast as
 * careConfig.js says, inside out, under a blanket and with short hair too; nothing goes by twice, and the room says nothing back; under a story all of it
 * stands still; "Let time pass" in the bar. By pulses that the check gives, then, asked for, for a minute and a half as a player has it, room and text side by side.
 * → shots/time-*.png
 *   --whole   with the minute and a half, which takes that long (the sweep after a release does it, ARCHITECTURE §2)
 */
import assert from 'node:assert/strict';
import { CARE } from '../src/gotchii/careConfig.js';
import { launch } from './lib/harness.mjs';
import { pressBar } from './lib/bar.mjs';

let count = 0;
async function check(name, fn) {
  const note = await fn();
  count += 1;
  console.log(`ok  ${name}${note ? `  ${JSON.stringify(note)}` : ''}`);
}
const near = (a, b, slack) => Math.abs(a - b) <= slack;
/** What one second does to him. */
const { rise, insideOut, wet, comfort, scissors } = CARE;
const OUT = { ...rise, wet: -wet.drying };
const INSIDE = { hunger: rise.hunger * insideOut.riseFactor, dirt: rise.dirt * insideOut.riseFactor, tangle: rise.tangle * insideOut.riseFactor, fatigue: -insideOut.recovery, wet: -wet.drying };

/** In the page of the 3D, as window.t. */
const install = (game) => {
  const NAMES = { Hunger: 'hunger', Dirt: 'dirt', Tangle: 'tangle', Fatigue: 'fatigue', Wetness: 'wet' };
  const reports = [];
  game.link.on(({ kind, sentence }) => kind === 'report' && reports.push(sentence));
  window.t = {
    reports,
    /** In the picture, and in the game. */
    shown: () => ({ ...game.gotchii.care, wet: game.gotchii.wet }),
    facts: () => Object.fromEntries(Object.entries(NAMES).map(([what, key]) => [key, Number(game.link.state.facts.find((fact) => fact.startsWith(`Gotchii has ${what} `)).split(' ').at(-1).slice(0, -1))])),
    set(care) {
      game.gotchii.setCare(care);
      game.time.advance(1 / 60);
      game.say.flush();
      reports.length = 0;
    },
    /** So many seconds as a page has them: a pulse, then the fifteen seconds until the next. */
    live(seconds, step = 1 / 30) {
      for (let i = 0; i < seconds / 15; i++) {
        game.link.control('pulse', 15);
        game.time.advance(15, step);
      }
    },
  };
  return null;
};
const START = { hunger: 0.2, dirt: 0.2, tangle: 0.2, fatigue: 0.2, wet: 0.9 };

/** Whether he went, in the picture and in the game, by so much a second. */
function went(from, { shown, facts }, rates, seconds) {
  for (const [key, rate] of Object.entries(rates)) {
    const to = Math.min(1, Math.max(0, from[key] + rate * seconds));
    assert(near(facts[key], to, 0.0101), `the game, ${key}: ${facts[key]}, not ${to}`);
    assert(near(shown[key], to, 0.0101), `the picture, ${key}: ${shown[key]}, not ${to}`);
  }
}

for (const size of [[1280, 800], [390, 844]]) {
  const phone = size[0] < 500;
  const where = size.join('x');
  const h = await launch({ size, phone, query: 'footsteps=0&mode=right&lang=en&fresh=1' });
  const g = h.game;
  const ui = (name) => h.page.locator(`[data-ui="${name}"]`);
  const press = (it) => (phone ? it.tap() : it.click());
  try {
    await g(install);

    if (!phone) {
      const live = (seconds) => g((game, s) => (t.live(s), { shown: t.shown(), facts: t.facts(), reports: t.reports.length }), seconds);

      await check('right side out: 45 s and 2 min 15 s of time do to him what they did when the room aged him by itself; the room says nothing back', async () => {
        await g((game, start) => t.set(start), START);
        const short = await live(45);
        went(START, short, OUT, 45);
        const long = await live(90);
        went(START, long, OUT, 135);
        assert.deepEqual([short.reports, long.reports], [0, 0]);
        return long.facts;
      });

      await check('it shows all along and not by steps, and never goes back', async () => {
        const seen = await g((game, start) => {
          t.set(start);
          const all = [];
          for (let i = 0; i < 3; i++) {
            game.link.control('pulse', 15);
            for (let j = 0; j < 30; j++) all.push((game.time.advance(0.5), t.shown()));
          }
          return all;
        }, START);
        for (let i = 1; i < seen.length; i++) {
          for (const [key, rate] of Object.entries(OUT)) assert(near(seen[i][key] - seen[i - 1][key], rate * 0.5, 0.0012), `${key} at ${i / 2} s: ${seen[i][key] - seen[i - 1][key]}, not ${rate * 0.5}`);
        }
      });

      await check('what is done to him meanwhile is not lost, nor what time did', async () => {
        const s = await g((game) => {
          t.set({ hunger: 0.5, dirt: 0.5, tangle: 0.5, fatigue: 0.5, wet: 0 });
          game.link.control('pulse', 15);
          game.time.advance(5);
          game.gotchii.applyCare({ kind: 'treat', amount: 0.3, point: game.gotchii.center().clone(), tool: 'check' });
          game.time.advance(10);
          game.say.flush();
          return { shown: t.shown(), facts: t.facts() };
        });
        for (const each of [s.shown.hunger, s.facts.hunger]) assert(near(each, 0.25, 0.006), JSON.stringify(s));
      });

      await check('inside out: he rests as fast as before, the rest rises a quarter as fast; under the blanket his rest is faster by as much as before', async () => {
        const start = { ...START, fatigue: 0.95 };
        await g((game) => (game.gotchii.flip(true), game.time.advance(3)));
        await g((game, care) => t.set(care), start);
        const bare = await live(30);
        went(start, bare, INSIDE, 30);
        assert.equal(await g((game) => game.gotchii.asleep), true);
        // Something over him: what comfort.js makes of it.
        const covered = await g((game, start) => {
          const hidden = Object.getOwnPropertyDescriptor(game.slots, 'guest') ?? null;
          const { guest } = game.slots;
          t.set(start);
          game.slots.guest = (slot) => (slot === 'gotchii.cover' ? { falling: false } : guest.call(game.slots, slot));
          game.link.control('pulse', 15);
          game.time.advance(15, 1 / 30);
          if (hidden) Object.defineProperty(game.slots, 'guest', hidden);
          else delete game.slots.guest;
          return { shown: t.shown(), facts: t.facts() };
        }, start);
        went(start, covered, { ...INSIDE, fatigue: -insideOut.recovery * comfort.rest.covered }, 15);
        await g((game) => (game.gotchii.flip(false), game.time.advance(3)));
        return { bare: bare.facts.fatigue, covered: covered.facts.fatigue };
      });

      await check('hair that is cut short gets tangled more slowly, and grows with the time that goes by', async () => {
        const s = await g((game, start) => {
          const { gotchii } = game;
          const { x, y, z } = gotchii.center();
          for (let turn = 0; turn < 24; turn++) for (const high of [0.3, 0.7, 1]) for (let i = 0; i < 3; i++) {
            const flat = Math.sqrt(1 - Math.min(0.98, high) ** 2) * 6;
            gotchii.trim({ point: gotchii.center().clone().set(x + Math.cos(turn) * flat, y + high * 6, z + Math.sin(turn) * flat), by: 'check' });
          }
          t.set(start);
          const long = gotchii.hairLong;
          t.live(60);
          return { long, grown: gotchii.hairLong, shown: t.shown(), facts: t.facts() };
        }, START);
        assert(s.long < 0.6 && s.grown > s.long + 0.02, JSON.stringify(s));
        // (It grows meanwhile: between how it was and how it is.)
        const [least, most] = [s.long, s.grown].map((long) => START.tangle + rise.tangle * Math.max(scissors.slowest, long) * 60);
        for (const it of [s.shown, s.facts]) assert(it.tangle > least - 0.0101 && it.tangle < most + 0.0101, `${it.tangle}, not from ${least} to ${most}`);
        await g((game) => game.reset.gotchii());
        return { long: +s.long.toFixed(2), tangle: s.facts.tangle };
      });

      await check('left in the middle of it, he is found with all that time did', async () => {
        await g((game, start) => (t.set(start), game.link.control('pulse', 15), game.time.advance(1), game.store.save().then(() => null)), START);
        await h.page.goto(h.page.url().replace('&fresh=1', ''));
        await h.ready();
        await g(install);
        const s = await g((game) => (game.time.advance(0.5), { shown: t.shown(), facts: t.facts() }));
        went(START, s, OUT, 15);
      });

      await check('a story holds all of it; without it time goes on from there', async () => {
        const s = await g((game, start) => {
          const minute = () => game.clock.now().getTime() / 60000;
          game.story.load(game.story.texts.bedtime);
          t.set(start);
          const out = { from: minute() };
          game.link.control('pulse', 15).then(({ ok }) => (out.refused = !ok));
          game.time.advance(20);
          Object.assign(out, { to: minute(), device: game.clock.isDevice, shown: t.shown(), facts: t.facts() });
          game.story.load('');
          t.set(start);
          t.live(60);
          out.after = minute();
          out.then = { shown: t.shown(), facts: t.facts() };
          return Promise.resolve().then(() => out);
        }, START);
        assert.deepEqual([s.refused, s.to - s.from, s.device, s.after - s.from], [true, 0, false, 1]);
        went(START, s, { hunger: 0, dirt: 0, tangle: 0, fatigue: 0, wet: 0 }, 20);
        went(START, s.then, OUT, 60);
      });
    }

    await check(`"Let time pass" (${where}): the next period and what it does to him, in both languages; under a story it says why not`, async () => {
      await g((game) => (game.reset.scene(), game.clock.setTime(18), t.set({ hunger: 0.1, dirt: 0.1, tangle: 0.1, fatigue: 0.1, wet: 0.5 })));
      const text = async () => (await g((game) => game.hud.refresh()), (await ui('time-pass').textContent()).replace(/\s+/g, ' '));
      await pressBar(h.page, 'time', press);
      assert.match(await text(), /Let time pass/);
      assert.match(await text(), /Evening/);
      await h.shot(`time-menu-en-${size[0]}`);
      await press(ui('time-pass'));
      const s = await g((game) => (game.time.advance(0.1), { period: game.clock.period(), hour: game.clock.now().getHours(), minute: game.clock.now().getMinutes(), facts: t.facts(), device: game.clock.isDevice, free: document.activeElement === document.body, bar: document.querySelector('[data-ui="time"] .label').textContent }));
      assert.deepEqual([s.period, s.hour, s.minute, s.device, s.free], ['evening', 20, 30, false, true]);
      assert.match(s.bar, /^Evening · 8:30/);
      assert.deepEqual(s.facts, { hunger: 0.25, dirt: 0.2, tangle: 0.2, fatigue: 0.25, wet: 0 }, 'once, by the text');
      // A jump is a tool: the clock alone.
      await press(ui('time-morning'));
      assert.deepEqual(await g((game) => (game.time.advance(0.1), [game.clock.period(), t.facts().hunger])), ['morning', 0.25]);
      await g((game) => (game.story.load(game.story.texts.visitor), game.story.say('Steps On The Stairs'), game.i18n.setLang('fr'), null));
      assert.match(await text(), /Laisser passer le temps/);
      assert.match(await text(), /l’histoire le retient/);
      assert.equal(await ui('time-pass').isDisabled(), true);
      // In a compact window the tasks of the story that began took the place of the menu.
      if (size[0] < 720) await pressBar(h.page, 'time', press);
      const [menu, button] = [await ui('time-menu').boundingBox(), await ui('time-pass').boundingBox()];
      assert(menu.x >= 0 && menu.x + menu.width <= size[0] && menu.y + menu.height <= size[1] && button.x >= menu.x && button.x + button.width <= menu.x + menu.width, JSON.stringify([menu, button]));
      assert(await ui('time-pass').evaluate((node) => ((words) => (words.selectNodeContents(node), ((r, box) => r.left >= box.left && r.right <= box.right && r.bottom <= box.bottom)(words.getBoundingClientRect(), node.getBoundingClientRect())))(document.createRange())), 'why time does not pass fits in the button');
      const wide = await g(() => [...document.querySelectorAll('[data-ui="time-menu"] button')].filter((node) => node.scrollWidth > node.clientWidth + 1).map((node) => node.textContent));
      assert.deepEqual(wide, []);
      await h.shot(`time-menu-fr-${size[0]}`);
    });
    assert.deepEqual(await g((game) => game.debug.errors), []);
  } finally {
    await h.close();
  }
}

// ─── The room and the text side by side ───

for (const [size, phone] of [[[1280, 800], false], [[390, 844], true]]) {
  const h = await launch({ view: '3d,told', query: 'fresh=1&footsteps=0&lang=en', size, phone });
  const { page } = h;
  /** What each of them says of the hour and of him. */
  const read = () => page.evaluate(() => {
    const { link, panes } = window.__ttg;
    const game = panes[0].__game;
    const { hour, minute, device } = link.state.time;
    const of = (what) => Number(link.state.facts.find((fact) => fact.startsWith(`Gotchii has ${what} `)).split(' ').at(-1).slice(0, -1));
    const { care, wet } = game.gotchii;
    return {
      at: performance.now() / 1000,
      minutes: [hour * 60 + minute, game.clock.now().getHours() * 60 + game.clock.now().getMinutes(), new Date().getHours() * 60 + new Date().getMinutes()],
      device,
      bar: panes[0].document.querySelector('[data-ui="time"] .label').textContent.match(/(\d+):(\d+)/).slice(1).map(Number),
      told: panes[1].document.body.textContent.match(/, (\d+):(\d\d)/).slice(1).map(Number),
      facts: { hunger: of('Hunger'), dirt: of('Dirt'), tangle: of('Tangle'), fatigue: of('Fatigue'), wet: of('Wetness') },
      shown: { ...care, wet },
    };
  });
  const same = ({ minutes: [core, room], bar, told }) => {
    assert.equal(room, core);
    assert.deepEqual([told, [bar[0] % 12, bar[1]]], [[Math.floor(core / 60), core % 60], [Math.floor(core / 60) % 12, core % 60]]);
  };
  try {
    await check(`one hour in the room, in its bar and in the text (${size.join('x')})`, async () => {
      same(await read());
      const told = page.frameLocator('.panes iframe[data-view="told"]');
      for (let i = 0; i < 3; i++) {
        await page.evaluate(() => window.__ttg.panes[1].__ttg.link.do('Toma waits.').then(() => new Promise((done) => setTimeout(done, 100))));
        same(await read());
      }
      await page.evaluate(() => (window.__ttg.panes[0].__game.clock.setTime(9, 5), new Promise((done) => setTimeout(done, 100))));
      const s = await read();
      same(s);
      assert.equal(s.minutes[0], 9 * 60 + 5);
      for (let i = 0; i < 4; i++) await page.evaluate(() => window.__ttg.link.control('pulse', 15).then(() => null));
      await page.evaluate(() => new Promise((done) => setTimeout(done, 100)));
      const later = await read();
      same(later);
      assert.equal(later.minutes[0], 9 * 60 + 6);
      assert(await told.locator('body').isVisible());
      await h.shot(`time-beside-${size[0]}`);
    });

    if (phone || !process.argv.includes('--whole')) continue;
    await check('for a minute and a half as a player has it: the clock with the device, he as fast as ever, once, in both', async () => {
      await page.goto(`${new URL(page.url()).origin}/?view=3d,told&fresh=1&footsteps=0&lang=en`);
      await h.ready();
      await page.evaluate(() => window.__ttg.link.control('set', 'Gotchii has Hunger 0.1, has Dirt 0.1, has Tangle 0.1, has Fatigue 0.1, has Wetness 1.').then(() => null));
      const before = await read();
      await page.waitForTimeout(91000);
      const after = await read();
      // Six pulses; the picture is still on its way to the last of them.
      for (const [key, rate] of Object.entries(OUT)) {
        const to = Math.max(0, before.facts[key] + rate * 90);
        assert(near(after.facts[key], to, 0.0101), `${key}: ${after.facts[key]}, not ${to}`);
        assert(near(after.shown[key], Math.max(0, before.facts[key] + rate * 76), 0.02), `the picture, ${key}: ${after.shown[key]}`);
      }
      assert.equal(after.device, true);
      assert(near(after.minutes[0], after.minutes[2], 1) && after.minutes[0] >= before.minutes[0] + 1, JSON.stringify(after.minutes));
      same(after);
      return after.facts;
    });

    await check('a page that was out of sight for an hour: the clock is right as soon as it is seen, and he is no older', async () => {
      const before = await read();
      await page.evaluate(() => {
        const show = (hidden) => {
          Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
          document.dispatchEvent(new Event('visibilitychange'));
        };
        show(true);
        const { now } = Date;
        Date.now = () => now() + 3600000;
        show(false);
      });
      await page.waitForTimeout(100);
      const after = await read();
      const gone = after.minutes[0] - before.minutes[0];
      assert(gone === 60 || gone === 61 || gone === 60 - 24 * 60 || gone === 61 - 24 * 60, String(gone));
      same(after);
      for (const [key, value] of Object.entries(after.facts)) assert(near(value, before.facts[key], key === 'wet' ? 0.251 : 0.06), `${key}: ${before.facts[key]} → ${value}`);
    });
  } finally {
    await h.close();
  }
}
console.log(`time ok, ${count} checks`);
