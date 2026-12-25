#!/usr/bin/env bun
/**
 * Two views side by side are one game (docs/VIEWS.md parts 8 and 13.2), with a mouse at 1280 × 800 and with fingers, one over the other, at 390 × 844:
 * the room in 3D beside the told view, what is done in either shows in the other; then every pair of views that are built, driven through the first that
 * can play the whole story. → shots/split-*.png
 */
import assert from 'node:assert/strict';
import { VIEWS } from '../src/views/index.js';
import { agrees, drive } from './lib/drive.mjs';
import { launch } from './lib/harness.mjs';
import { VISITOR } from './lib/playthrough.mjs';
import { pressBar, showDrawer } from './lib/bar.mjs';

let count = 0;
async function check(name, fn) {
  const note = await fn();
  count += 1;
  console.log(`ok  ${name}${note ? `  ${note}` : ''}`);
}
const facts = (h) => h.ttg((ttg) => [...ttg.link.state.facts]);
const pane = (h, id) => h.page.locator(`.panes iframe[data-view="${id}"]`);
const inside = (h, id) => h.page.frameLocator(`.panes iframe[data-view="${id}"]`);
/** fn(game) in the pane of the 3D. */
const room = async (h, fn, arg) => (await (await pane(h, '3d').elementHandle()).contentFrame()).evaluate(({ source, given }) => (0, eval)(`(${source})`)(window.__game, given), { source: String(fn), given: arg });
/** Has a view do a sentence with its own inputs. */
async function through(h, id, sentence, touch) {
  const at = await h.ttg((ttg, name) => ttg.ids.indexOf(name), id);
  const frame = await (await pane(h, id).elementHandle()).contentFrame();
  const steps = await h.ttg((ttg, { at: n, said }) => ttg.views[n].plan(said), { at, said: sentence });
  assert(steps, `${id} has no way to do "${sentence}"`);
  const box = await pane(h, id).boundingBox();
  // The frame of a pane is 2 px wide.
  const [dx, dy] = [box.x + 2, box.y + 2];
  let last = null;
  for (const step of steps) {
    if (step.x !== undefined) last = [step.x + dx, step.y + dy];
    if (step.click) await (touch ? frame.locator(step.click).tap() : frame.locator(step.click).click());
    else if (step.pointer === 'move') await (touch ? null : h.page.mouse.move(...last));
    else if (step.pointer === 'down') await (touch ? h.page.touchscreen.tap(...last) : h.page.mouse.down());
    else if (step.pointer === 'up') await (touch ? null : h.page.mouse.up());
    else if (step.advance) await frame.evaluate((seconds) => window.__game.time.advance(seconds), step.advance);
    else await h.ttg((ttg, n) => ttg.views[n].settled(), at);
  }
}

for (const [size, phone] of [[[1280, 800], false], [[390, 844], true]]) {
  const where = size.join('x');
  const h = await launch({ view: '3d,told', query: 'fast=1&fresh=1', size, phone });
  const both = async () => {
    await agrees(h, '3d');
    await agrees(h, 'told');
  };
  // In half the height of a phone the bar of the room is over the head of the lamp: there it is put out from the text.
  const first = phone ? 'told' : '3d';
  try {
    await check(`3d,told at ${where}: one game, ${phone ? 'one over the other' : 'side by side'}`, async () => {
      const [a, b] = [await pane(h, '3d').boundingBox(), await pane(h, 'told').boundingBox()];
      if (phone) assert(b.y >= a.y + a.height && a.width === size[0], 'one over the other');
      else assert(b.x >= a.x + a.width && a.height === size[1], 'side by side');
      assert.deepEqual(await room(h, (game) => [game.link.kind, typeof game.link.core, game.debug.errors, Object.values(game.loaded).filter((each) => each !== 'real')]), ['parent', 'undefined', [], []]);
      await both();
      await h.shot(`split-${size[0]}`);
    });
    await check(`the lamp put out in ${phone ? 'the text goes out in the room' : 'the room goes out in the text, and is lit again from there'} (${where})`, async () => {
      await through(h, first, 'Toma pokes the Lamp.', phone);
      assert(!(await facts(h)).includes('Lamp is On.'), `poked in ${first}`);
      assert.equal(await room(h, (game) => game.scenes.lampOn), false);
      await both();
      await h.shot(`split-dark-${size[0]}`);
      await through(h, 'told', 'Toma pokes the Lamp.', phone);
      assert((await facts(h)).includes('Lamp is On.'), 'poked in the text');
      assert.equal(await room(h, (game) => game.scenes.lampOn), true);
      await both();
    });
    await check(`the radio from the bar of the room, and from the text (${where})`, async () => {
      await through(h, '3d', 'Toma pokes the Radio.', phone);
      assert((await facts(h)).includes('Radio is On.'));
      await both();
      await through(h, 'told', 'Toma pokes the Radio.', phone);
      assert.equal(await room(h, (game) => game.sound.radio.on), false);
      await both();
      // The stations: one further from the bar, one further from the text.
      await through(h, '3d', 'Toma tunes the Radio.', phone);
      assert.deepEqual((await facts(h)).filter((fact) => fact.startsWith('Radio has')), ['Radio has Station "rock".']);
      await through(h, 'told', 'Toma tunes the Radio.', phone);
      assert.equal(await room(h, (game) => game.sound.radio.station), 'bossa');
      await both();
    });
    await check(`what is done to him in the room is told, and what is done in the text shows on him (${where})`, async () => {
      await room(h, (game) => (game.gotchii.setCare({ hunger: 0.8, dirt: 0.75 }), game.time.advance(0.5)));
      assert((await facts(h)).includes('Gotchii has Hunger 0.8.'));
      await both();
      const before = await room(h, (game) => game.gotchii.care.dirt);
      for (const each of ['Toma takes the Sponge.', 'Toma dips the Sponge in the Basin.', 'Toma washes Gotchii.']) await through(h, 'told', each, phone);
      const after = await room(h, (game) => game.gotchii.care.dirt);
      assert(after < before - 0.2, `${before} → ${after}`);
      await through(h, 'told', 'Toma flips Gotchii.', phone);
      await room(h, (game) => game.time.advance(3));
      assert.equal(await room(h, (game) => game.gotchii.flipped), (await facts(h)).includes('Gotchii is Inside Out.'));
      await both();
    });
    await check(`another place in the room is another place in the text (${where})`, async () => {
      await room(h, async (game) => {
        const there = game.scenes.goTo('bed');
        game.time.advance(1.5);
        await there;
        game.time.advance(0.2);
      });
      assert((await facts(h)).includes('Toma is at Bed.'));
      await both();
      await room(h, async (game) => {
        const there = game.scenes.goTo('desk');
        game.time.advance(1.5);
        await there;
        game.time.advance(0.2);
      });
      await both();
    });
    await check(`the language, the vision and the volume are one; only the pane in use is heard (${where})`, async () => {
      await h.ttg((ttg) => (ttg.page.set('lang', 'fr'), ttg.page.set('vision', 'full'), ttg.page.set('volume', 0.3)));
      assert.deepEqual(await room(h, (game) => [game.i18n.lang, game.vision.mode, game.sound.volume]), ['fr', 'full', 0.3]);
      await pressBar(inside(h, '3d'), 'lang');
      assert.deepEqual(await h.ttg((ttg) => [ttg.page.get('lang'), ttg.link.state.lang]), ['en', 'en']);
      assert.deepEqual(await h.ttg((ttg) => ttg.panes.map((each) => each.__ttg.page.audible)), [true, false]);
    });
    await check(`the page is loaded again: the same game in both (${where})`, async () => {
      await through(h, first, 'Toma pokes the Lamp.', phone);
      await room(h, (game) => game.say.flush());
      const said = await facts(h);
      assert(said.includes('Right Hand holds Sponge.'), 'taken in the text');
      await h.ttg((ttg) => ttg.own.store.save());
      await h.page.goto(h.page.url().replace('&fresh=1', '').replace('fresh=1', ''));
      await h.ready();
      assert.deepEqual(await facts(h), said);
      assert.equal(await room(h, (game) => game.scenes.lampOn), false);
      await both();
    });
    await check(`"Start over", asked in the told view, starts the room over (${where})`, async () => {
      const menu = (id) => inside(h, 'told').locator(id);
      const press = (it) => (phone ? it.tap() : it.click());
      await press(menu('[data-ui="page-menu-open"]'));
      await press(menu('[data-menu="reset"]'));
      await press(menu('[data-menu="reset"]'));
      await room(h, (game) => game.time.advance(0.5));
      assert.equal(await room(h, (game) => game.scenes.lampOn), true);
      await both();
    });
  } finally {
    await h.close();
  }
}

/** The page menu from the bar of the room, alone in the page as a player has it, and the keys afterwards. */
for (const [size, phone] of [[[1280, 800], false], [[390, 844], true]]) {
  const h = await launch({ query: 'mode=right&fresh=1', size, phone });
  try {
    await check(`the button at the end of the bar opens the views, and gives the keys back to the hands (${size.join('x')})`, async () => {
      const { page, game } = h;
      const press = (it) => (phone ? it.tap() : it.click());
      const list = page.locator('#hud [data-ui="page-menu-list"]');
      const open = () => pressBar(page, 'page-menu-open', press);
      const inHands = async (how) => {
        assert.equal(await list.isVisible(), false, how);
        // The browser tells of a list that closed at its next frame.
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        assert.equal(await page.evaluate(() => document.activeElement?.closest?.('[data-ui="page-menu"]')?.outerHTML.slice(0, 80) ?? null), null, `${how}: the keys are the hands'`);
        // Tab is theirs: it changes the hand.
        const mode = await game((each) => each.controls.mode);
        await page.keyboard.press('Tab');
        assert.notEqual(await game((each) => (each.time.advance(0.1), each.controls.mode)), mode, how);
        await page.keyboard.press('Space');
        await game((each) => (each.time.advance(0.1), null));
        assert.equal(await list.isVisible(), false, `${how}: Space opened it again`);
      };
      await showDrawer(page);
      const box = await page.locator('#hud [data-ui="page-menu-open"]').boundingBox();
      assert(box.width >= 36 && box.height >= 36 && box.x + box.width <= size[0], JSON.stringify(box));
      await showDrawer(page, false);
      await open();
      assert.equal(await list.isVisible(), true);
      for (const id of ['show-told', 'beside-top', 'story-visitor', 'reset']) assert.equal(await page.locator(`[data-menu="${id}"]`).isEnabled(), true, id);
      await h.shot(`split-menu-${size[0]}`);
      await press(page.locator('[data-menu="done"]'));
      await inHands('closed with its button');
      await open();
      await page.keyboard.press('Escape');
      await inHands('closed with Escape');
      await page.keyboard.press('o');
      assert.equal(await list.isVisible(), true, 'O opens it');
      await page.keyboard.press('o');
      await inHands('closed with O');
      await open();
      await press(page.locator('[data-menu="story-visitor"]'));
      assert.equal(await game((each) => (each.time.advance(0.2), each.link.state.lines.length > 0)), true, 'a story begun from it');
      await inHands('after a story');
      await open();
      await Promise.all([page.waitForURL((url) => url.href.includes('paused') || true), press(page.locator('[data-menu="show-told"]'))]);
      await page.waitForFunction(() => window.__ttg?.ids?.[0] === 'told' && document.querySelector('[data-ui="lost"], [role="log"]'));
      assert((await h.ttg((ttg) => ttg.link.state.lines.length)) > 0, 'the same game in the text');
    });
  } finally {
    await h.close();
  }
}

/** The pairs of the views that are built. The whole story is played in one of them, and in the room in 3D too where it has room: in half the height of
 * a phone its bars and the beats of the act lie over Gotchii (alone on the phone it is driven by check-view-3d.mjs). */
const built = Object.keys(VIEWS).filter((id) => !VIEWS[id].stub && !VIEWS[id].looks);
const pairs = built.flatMap((a, i) => built.slice(i + 1).map((b) => [a, b]));
for (const pair of pairs) {
  for (const [size, phone] of [[[1280, 800], false], [[390, 844], true]]) {
    for (const driver of [pair.find((id) => id !== '3d'), ...pair.filter((id) => id === '3d' && !phone)]) {
      const h = await launch({ view: pair.join(','), query: 'fast=1&fresh=1&story=visitor', size, phone });
      try {
        const others = pair.filter((id) => id !== driver);
        await check(`${pair.join(' and ')} at ${size.join('x')}: the whole story, played in ${driver}`, async () => {
          await drive(h, driver, VISITOR, { touch: phone, others });
          await h.shot(`split-${pair.join('-')}-${driver === '3d' ? 'room-' : ''}${size[0]}`);
          return `${VISITOR.steps.length} steps`;
        });
      } finally {
        await h.close();
      }
    }
  }
}

{
  const h = await launch({ view: 'told,3d', query: 'fast=1&fresh=1&story=visitor' });
  try {
    await check('the whole story, one step in the room and the next in the text: what one takes the other dips, uses and puts down', async () => {
      for (let i = 0; i < VISITOR.steps.length; i++) {
        const [driver, other] = i % 2 ? ['told', '3d'] : ['3d', 'told'];
        await drive(h, driver, VISITOR, { from: i, to: i + 1, others: [other] });
        if (VISITOR.steps[i] === 'Toma dips the Spoon in the Bowl.') await h.shot('split-story');
      }
    });
  } finally {
    await h.close();
  }
}
console.log(`views split ok, ${count} checks`);
