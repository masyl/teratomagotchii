#!/usr/bin/env bun
/**
 * The selector of Gotchii's condition in the menus (docs/DESIGN.md part 81): beside the time in the 3D, in the page menu of the told view, the view from above and
 * the device; by hand, by a finger and by keys; `condition=` in the address; the same in every view at once. What it says to the game: check-core.mjs.
 * → shots/condition-*.png
 */
import assert from 'node:assert/strict';
import { pressBar } from './lib/bar.mjs';
import { launch } from './lib/harness.mjs';

let count = 0;
async function check(name, fn) {
  const note = await fn();
  count += 1;
  console.log(`ok  ${name}${note ? `  ${JSON.stringify(note)}` : ''}`);
}
const FOUR = ['Hunger', 'Dirt', 'Tangle', 'Fatigue'];

for (const [size, phone] of [[[1280, 800], false], [[390, 844], true]]) {
  const where = size.join('x');
  let h = await launch({ query: 'fresh=1&footsteps=0&lang=en&condition=bad,dirt:none', size, phone });
  const ui = (name) => h.page.locator(`[data-ui="${name}"]`);
  const press = (button) => (phone ? button.tap() : button.click());
  /** His numbers in the game, on him, and what is lit in the menu. */
  const now = () =>
    h.game((game, four) => {
      game.time.advance(0.6);
      const { care } = game.gotchii;
      const facts = four.map((what) => Number(game.link.state.facts.find((fact) => fact.startsWith(`Gotchii has ${what} `)).split(' ').at(-1).slice(0, -1)));
      const lit = [...document.querySelectorAll('[data-ui="condition-menu"] [aria-pressed="true"]')].map((node) => node.dataset.ui.slice(10));
      return { facts, shown: [care.hunger, care.dirt, care.tangle, care.fatigue].map((one) => Math.round(one * 100) / 100), lit };
    }, FOUR);
  const is = async (facts, lit) => assert.deepEqual(await now(), { facts, shown: facts, lit });
  try {
    await check(`3D ${where}: the address, the steps, his states one by one; he looks as the game has him`, async () => {
      await is([1, 0, 1, 1], ['hunger-lot', 'dirt-none', 'tangle-lot', 'fatigue-lot']);
      await pressBar(h.page, 'condition', press);
      await h.page.mouse.move(5, 400);
      await press(ui('condition-neglected'));
      await is([0.6, 0.75, 0.75, 0.6], ['neglected', 'hunger-some', 'dirt-lot', 'tangle-lot', 'fatigue-some']);
      await h.shot(`condition-${size[0]}`);
      await press(ui('condition-hunger-none'));
      await is([0, 0.75, 0.75, 0.6], ['hunger-none', 'dirt-lot', 'tangle-lot', 'fatigue-some']);
      assert.equal(await h.page.evaluate(() => document.activeElement === document.body), true, 'the keys stay the hands’');
    });
    await check(`3D ${where}: it is all in the window, no word is cut, in both languages`, async () => {
      for (const lang of ['fr', 'en']) {
        await h.game((game, to) => (game.i18n.setLang(to), game.time.advance(0.1), null), lang);
        const box = await ui('condition-menu').boundingBox();
        assert(box.x >= 0 && box.x + box.width <= size[0] && box.y + box.height <= size[1], JSON.stringify(box));
        assert.deepEqual(await h.page.evaluate(() => [...document.querySelectorAll('[data-ui="condition-menu"] :is(button, .state span)')].filter((node) => node.scrollWidth > node.clientWidth + 1 && node.clientWidth).map((node) => node.textContent)), []);
        if (lang === 'fr') await h.shot(`condition-fr-${size[0]}`);
      }
    });
    await check(`3D ${where}: E opens and shuts it, 1 to 4 the steps, 5 to 8 the next level of each; bald, nothing tangles; under a story too`, async () => {
      const hand = await h.game((game) => game.controls.mode);
      await ui('condition-close').click();
      await h.page.keyboard.press('e');
      assert(await ui('condition-menu').isVisible());
      await h.page.keyboard.press('1');
      await is([0, 0, 0, 0], ['well', 'hunger-none', 'dirt-none', 'tangle-none', 'fatigue-none']);
      for (const key of '66788') await h.page.keyboard.press(key);
      await is([0, 1, 0.5, 1], ['hunger-none', 'dirt-lot', 'tangle-some', 'fatigue-lot']);
      assert.equal(await h.game((game) => game.controls.mode), hand, 'the hands had none of it');
      await h.game((game) => (game.link.control('open', 'visitor'), game.link.control('set', 'Gotchii is Bald.'), null));
      if (!(await ui('condition-menu').isVisible())) await h.page.keyboard.press('e');
      await h.page.keyboard.press('4');
      await is([1, 1, 0, 1], ['bad', 'hunger-lot', 'dirt-lot', 'tangle-none', 'fatigue-lot']);
      await h.page.keyboard.press('7');
      assert.equal((await now()).facts[2], 0);
      assert.match(await ui('condition-menu').textContent(), /bald/);
      await h.page.keyboard.press('e');
      assert(!(await ui('condition-menu').isVisible()));
      assert.deepEqual(await h.game((game) => game.debug.errors), []);
    });
  } finally {
    await h.close();
  }

  for (const view of ['told', 'top', 'lcd']) {
    h = await launch({ view, query: 'fresh=1&fast=1&lang=en&condition=well', size, phone });
    try {
      await check(`${view} ${where}: in the page menu, by a press and by keys; the view says what is so`, async () => {
        const at = (id) => h.page.locator(`[data-menu="condition-${id}"]`);
        const lit = () => h.page.evaluate(() => [...document.querySelectorAll('[data-menu^="condition-"][aria-pressed="true"]')].map((node) => node.dataset.menu.slice(10)));
        const shown = () => h.ttg(({ views }) => views[0].shown().filter((each) => /has (Hunger|Dirt|Tangle|Fatigue)/.test(each)));
        const all = (word) => ['Dirt', 'Fatigue', 'Hunger', 'Tangle'].map((what) => `Gotchii has ${what} "${word}".`);
        assert.deepEqual(await shown(), all('low'));
        await press(ui('page-menu-open').first());
        await press(at('bad'));
        await h.page.waitForFunction(() => document.querySelector('[data-menu="condition-bad"]').getAttribute('aria-pressed') === 'true');
        assert.deepEqual([await lit(), await shown()], [['bad', 'hunger-lot', 'dirt-lot', 'tangle-lot', 'fatigue-lot'], all('high')]);
        const box = await at('fatigue-lot').boundingBox();
        assert(box.x + box.width <= size[0], JSON.stringify(box));
        if (view === 'told') await at('well').scrollIntoViewIfNeeded().then(() => h.shot(`condition-told-${size[0]}`));
        await at('dirt-none').focus();
        await h.page.keyboard.press('Enter');
        await h.page.waitForFunction(() => document.querySelector('[data-menu="condition-dirt-none"]').getAttribute('aria-pressed') === 'true');
        assert.deepEqual([await lit(), await h.page.evaluate(() => document.activeElement.dataset.menu)], [['hunger-lot', 'dirt-none', 'tangle-lot', 'fatigue-lot'], 'condition-dirt-none']);
        await h.page.keyboard.press('Escape');
        assert.equal((await shown())[0], 'Gotchii has Dirt "low".');
      });
    } finally {
      await h.close();
    }
  }
}
console.log(`condition ok, ${count} checks`);
