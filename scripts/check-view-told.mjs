#!/usr/bin/env bun
/**
 * The told view in a page, and the host that shows it (docs/VIEWS.md parts 7, 8 and 13): a story to its end by its own buttons in both sizes, saved and
 * found again, by the keys alone, in the order that a screen reader has it, the page menu and its stories, two views side by side, and, from a real build, that no three.js is asked for and that a release reloads it.
 * Shots: shots/told-*.png, shots/views-*.png.
 */
import assert from 'node:assert/strict';
import { STRINGS as TOLD_VIEW } from '../src/views/told/strings.js';
import { createCore } from '../src/game/core.js';
import { plain } from '../src/game/read.js';
import { groupsOf } from '../src/views/told/groups.js';
import { DESIGNS } from '../src/game/tattoos.js';
import { changed, PICTURES, wearing, whereOf, WORDS } from '../src/tattoos/told.js';
import { SHARED } from '../src/views/shared/strings.js';
import { act, agrees, drive } from './lib/drive.mjs';
import { launch } from './lib/harness.mjs';
import { BEDTIME, reference, VISITOR } from './lib/playthrough.mjs';
import { serveSite } from './lib/site.mjs';
import { stories, world } from './lib/texts.mjs';

async function check(name, fn) {
  const note = await fn();
  console.log(`ok  ${name}${note ? `  ${note}` : ''}`);
}
const text = (h, selector = '.told [role="log"]') => h.page.locator(selector).innerText();
const press = (h, sentence) => h.page.locator(`[data-do="${sentence}"]`).click();
const menu = (h, id) => h.page.locator(`[data-menu="${id}"]`);
const openMenu = (h) => h.page.locator('[data-ui="page-menu-open"]').click();
const facts = (h) => h.ttg((ttg) => ttg.link.state.facts);
/** Nothing is cut off at the sides, and every button can be hit with a finger. */
const fits = (h) =>
  h.page.evaluate(() => {
    const wide = [...document.querySelectorAll('body *')].filter((node) => node.getClientRects().length && node.getBoundingClientRect().right > innerWidth + 0.5).map((node) => node.outerHTML.slice(0, 80));
    const small = [...document.querySelectorAll('button')].filter((node) => node.getClientRects().length && node.getBoundingClientRect().height < 32).map((node) => node.textContent);
    return { wide, small };
  });

await check('the strings: the same keys in both languages', () => {
  for (const strings of [TOLD_VIEW, SHARED]) {
    assert.deepEqual(Object.keys(strings.en).sort(), Object.keys(strings.fr).sort());
    for (const lang of ['en', 'fr']) for (const [key, value] of Object.entries(strings[lang])) assert(value, `${lang} ${key}`);
  }
});

await check('his tattoos in words: each design, each place, one to all of them, in both languages', () => {
  const one = (design, i, at = [0, 0]) => ({ id: `t${i + 1}`, design, at, left: 'f'.repeat(256) });
  const all = DESIGNS.map((design, i) => one(design, i, [i * 15 - 170, (i % 7) * 25 - 75]));
  assert.deepEqual(Object.keys(WORDS.en), Object.keys(WORDS.fr));
  const places = { top: [10, 80], under: [0, -80], back: [-185, 0], left: [-90, 0], right: [90, 0], forehead: [0, 40], cheekLeft: [-40, 0], cheekRight: [400, 0], nose: [0, 0], belly: [0, -45] };
  for (const [where, at] of Object.entries(places)) assert.equal(whereOf(at), where);
  for (const lang of ['en', 'fr']) {
    assert.deepEqual(Object.keys(PICTURES[lang]), DESIGNS);
    for (const many of [1, 2, 3, 4, 11, 12, 24]) {
      const on = all.slice(0, many);
      for (const line of [wearing(on, lang), wearing(on, lang, true), ...changed([], on, lang), ...changed(on, [], lang)]) assert(line && !/[{}]|undefined|toma/i.test(line), line);
    }
    assert.equal(wearing([], lang), '');
    assert.deepEqual(changed(all, all, lang), []);
  }
});

await check('the groups: everything that can be done stands in one place, what the hands hold first', () => {
  const core = createCore({ world, stories });
  core.control('open', 'visitor');
  const all = () => {
    const { asked, end, groups } = groupsOf(core.state());
    return [...asked, ...end, ...groups.flatMap(({ entries, more = [] }) => [...entries, ...more])].map(({ sentence }) => sentence);
  };
  for (const step of [...VISITOR.steps.slice(0, -1), null]) {
    const listed = all();
    const { actions, hands } = core.state();
    const held = Object.values(hands).filter(Boolean).map((thing) => `Toma takes ${thing}.`);
    assert.deepEqual([...listed].sort(), actions.map(({ sentence }) => sentence).filter((each) => !held.includes(each)).sort(), step ?? 'the end');
    if (step) core.do(step);
  }
  core.do('Toma takes the Sponge.');
  core.do('Toma takes the Spoon.', { hand: 'left' });
  const { end, groups } = groupsOf(core.state());
  assert.deepEqual(end.map(({ sentence }) => sentence), ['Toma ends Act.']);
  assert.deepEqual(groups.slice(0, 2).map(({ id, thing, entries }) => [id, thing, entries.map(({ sentence }) => sentence)]), [
    ['held-right', 'Sponge', ['Toma dips Sponge in Basin.', 'Toma washes Gotchii.', 'Toma puts Sponge on Desk.']],
    ['held-left', 'Spoon', ['Toma dips Spoon in Bowl.', 'Toma puts Spoon on Desk.']],
  ]);
});

// ─── The keys, and what a screen reader is given ───
const focused = (h) => h.page.evaluate(() => document.activeElement.dataset.do ?? document.activeElement.dataset.menu ?? document.activeElement.dataset.ui ?? (document.activeElement.hasAttribute('data-more') ? 'more' : document.activeElement.tagName.toLowerCase()));
const settled = (h) => h.ttg((ttg) => ttg.views[0].settled());
/** What the browser gives a screen reader of the page, in its order: [{ role, name, live, expanded, focused }]. */
async function heard(h) {
  const client = await h.page.context().newCDPSession(h.page);
  const { nodes } = await client.send('Accessibility.getFullAXTree');
  await client.detach();
  const byId = new Map(nodes.map((node) => [node.nodeId, node]));
  const all = [];
  const walk = (node) => {
    const property = (name) => node.properties?.find((each) => each.name === name)?.value.value;
    if (!node.ignored) all.push({ role: node.role?.value, name: node.name?.value ?? '', live: property('live'), expanded: property('expanded'), focused: property('focused') });
    for (const id of node.childIds ?? []) if (byId.has(id)) walk(byId.get(id));
  };
  walk(nodes.find(({ parentId }) => !parentId));
  return all;
}
for (const [lang, size, phone] of [['en', [1280, 800], false], ['fr', [390, 844], true]]) {
  const h = await launch({ view: 'told', query: `fast=1&fresh=1&lang=${lang}`, size, phone });
  try {
    if (!phone) {
      await check('the whole story with the keys alone, begun from the menu', async () => {
        const { keyboard } = h.page;
        await h.page.evaluate(() => {
          window.__pointed = 0;
          for (const type of ['pointerdown', 'mousedown', 'touchstart']) addEventListener(type, () => (window.__pointed += 1), true);
        });
        let pressed = 0;
        const reach = async (wanted, key = 'Tab') => {
          for (let i = 0; i < 60 && (await focused(h)) !== wanted; i++, pressed++) await keyboard.press(key);
          assert.equal(await focused(h), wanted);
        };
        await reach('page-menu-open');
        await keyboard.press('Enter');
        await reach('story-visitor');
        await keyboard.press('Enter');
        assert.equal(await focused(h), 'page-menu-open', 'the keys are back where they were');
        const states = reference(VISITOR);
        for (const [i, step] of VISITOR.steps.entries()) {
          const wanted = plain(step);
          // Forward, or from the top when it lies before.
          const place = await h.page.evaluate((sentence) => {
            const all = [...document.querySelectorAll('.told button')];
            return all.findIndex((each) => each.dataset.do === sentence) >= all.indexOf(document.activeElement);
          }, wanted);
          await reach(wanted, place ? 'Tab' : 'Shift+Tab');
          await keyboard.press(i % 2 ? 'Space' : 'Enter');
          await settled(h);
          assert.deepEqual((await facts(h)).filter((fact) => !fact.startsWith('Clock has Minute')), states[i + 1].facts.filter((fact) => !fact.startsWith('Clock has Minute')), step);
          const after = { 'Toma takes Sponge.': 'Toma dips Sponge in Basin.', 'Toma puts Sponge on Desk.': 'Toma takes Sponge.', 'Toma feeds Gotchii.': 'Toma dips Spoon in Bowl.', 'Toma washes Gotchii.': wanted }[wanted];
          if (after) assert.equal(await focused(h), after, `the keys follow the thing, after ${step}`);
          assert.notEqual(await focused(h), 'body', step);
          const { beats } = states[i + 1].act;
          assert.deepEqual(await h.page.locator('[data-beat][data-done]').evaluateAll((nodes) => nodes.map((node) => node.dataset.beat)), beats.filter(({ done }) => done).map(({ name }) => name), 'the boxes');
          if (beats.length) assert.match(await text(h, '#told-story'), new RegExp(`\\(${beats.filter(({ done }) => done).length} of 3\\)`));
        }
        assert.equal(await h.page.evaluate(() => window.__pointed), 0);
        return `${pressed} times Tab`;
      });

      await check('the arrows, a key held down, the things to look at', async () => {
        const { keyboard } = h.page;
        await h.page.evaluate(() => document.activeElement.blur());
        await keyboard.press('ArrowDown');
        assert.equal(await focused(h), await h.page.evaluate(() => document.querySelector('.side button').dataset.do));
        await keyboard.press('End');
        assert.equal(await focused(h), 'more');
        await keyboard.press('ArrowLeft');
        assert.equal(await focused(h), 'Toma looks at Gotchii.');
        await keyboard.press('ArrowRight');
        assert.equal(await h.page.locator('[data-do="Toma looks at Basin."]').isVisible(), false);
        await keyboard.press('Enter');
        assert.equal(await focused(h), 'more', 'the keys stay on it');
        await keyboard.press('ArrowDown');
        assert.match(await focused(h), /^Toma looks at /);
        await h.page.locator('[data-do="Toma looks at Basin."]').press('Enter');
        await settled(h);
        assert.match(await text(h), /> Look at the basin\n+An enamel basin/);
        assert.equal(await focused(h), 'Toma looks at Basin.');
        await h.shot('told-look');
        await keyboard.press('Home');
        await keyboard.press('ArrowUp');
        assert.match(await focused(h), /^Toma/, 'it stays in the list');
        const lit = async () => (await facts(h)).includes('Lamp is On.');
        const was = await lit();
        await h.page.locator('[data-do="Toma pokes Lamp."]').focus();
        for (let i = 0; i < 4; i++) await keyboard.down('Enter');
        await keyboard.up('Enter');
        await settled(h);
        assert.equal(await lit(), !was, 'once');
      });
    }

    await check(`what a screen reader is given, and its order (${lang}, ${size.join('x')})`, async () => {
      if (phone) {
        await openMenu(h);
        await menu(h, 'story-visitor').tap();
        await h.page.locator('[data-do="Toma says You Smell."]').tap();
        await h.page.locator('[data-do="Toma takes Sponge."]').tap();
      } else {
        await h.page.keyboard.press('o');
        await menu(h, 'story-visitor').press('Enter');
        await menu(h, 'story-visitor').press('Enter');
        await h.page.locator('[data-do="Toma says You Smell."]').press('Enter');
        assert.equal(await h.page.locator('[data-more]').getAttribute('aria-expanded'), 'true', 'still laid out, from the check before');
        await h.page.locator('[data-do="Toma takes Sponge."]').press('Enter');
      }
      await settled(h);
      const all = await heard(h);
      const words = TOLD_VIEW[lang];
      const headings = all.filter(({ role }) => role === 'heading').map(({ name }) => name);
      const story = { en: 'The story: Make him presentable (0 of 3)', fr: 'L’histoire : Le rendre présentable (0 sur 3)' }[lang];
      const held = { en: 'The sponge, in your right hand', fr: "L'éponge, dans ta main droite" }[lang];
      const place = { en: 'On the desk', fr: 'Sur le bureau' }[lang];
      assert.deepEqual(headings, [words.title, words.log, words.lines, story, words.do, held, 'Gotchii', place, words.go, words.self, words.look, words.now]);
      const at = (test) => all.findIndex(test);
      const log = at(({ role }) => role === 'log');
      assert.deepEqual([all[log].name, all[log].live], [words.log, 'polite']);
      assert(at(({ role, name }) => role === 'button' && name.includes(SHARED[lang]['menu.open'])) < log && log < at(({ name }) => name === words.lines), 'the page, what happens, what can be done');
      const buttons = all.filter(({ role }) => role === 'button').map(({ name }) => name);
      assert.equal(new Set(buttons).size, buttons.length, 'no two buttons are called the same');
      assert(buttons.every((name) => name.trim() && !/[▸▾>☐]/.test(name)), 'no mark is read out');
      const items = all.filter(({ role }) => role === 'listitem').length;
      assert(items >= 3 + 5, 'the beats and the things are lists');
      const more = all.find(({ role, name }) => role === 'button' && name === words.more);
      assert.equal(more.expanded, !phone);
      const basin = { en: 'Look at the basin', fr: 'Regarder la bassine' }[lang];
      assert.equal(buttons.includes(basin), !phone, 'what is folded away is not read');
      assert(all.some(({ name }) => name === ` (${SHARED[lang]['beat.todo']})` || name.includes(`(${SHARED[lang]['beat.todo']})`)), 'a beat says how it stands');
      assert.equal(all.some(({ name }) => /[☐☑]|^> /.test(name)), false);
      if (!phone) assert.equal(all.find(({ role, focused: has }) => role === 'button' && has)?.name, 'Dip the sponge in the basin');
      // What is new is added to the log, one turn at a time, and nothing in it is made again.
      const lines = await h.page.evaluate(async () => {
        const node = document.querySelector('.told [role="log"]');
        const seen = [];
        const watch = new MutationObserver((records) => seen.push(...records.map((each) => [each.type, each.addedNodes.length, each.removedNodes.length])));
        watch.observe(node, { childList: true, subtree: true, characterData: true });
        document.querySelector('[data-do="Toma says Hold Still."]').click();
        await window.__ttg.views[0].settled();
        watch.disconnect();
        return { seen, last: [...node.lastElementChild.children].map((each) => each.textContent) };
      });
      assert.deepEqual(lines.seen, [['childList', 1, 0]]);
      assert.equal(lines.last.length, 2, lines.last.join(' | '));
    });

    if (phone) {
      await check('a short list on a phone', async () => {
        const measure = () => h.page.evaluate(() => {
          const side = document.querySelector('.side');
          const all = [...side.querySelectorAll('button')].filter((node) => node.getClientRects().length);
          const [first, last] = [all[0].getBoundingClientRect().top, all.at(-1).getBoundingClientRect().bottom];
          return { count: all.length, screens: (last - first) / side.clientHeight, least: Math.min(...all.map((node) => node.getBoundingClientRect().height)) };
        });
        const folded = await measure();
        assert(folded.screens < 1.6 && folded.least >= 40, JSON.stringify(folded));
        assert.deepEqual(await fits(h), { wide: [], small: [] });
        await h.page.evaluate(() => (document.querySelector('.side').scrollTop = 0));
        await h.shot('told-phone-list');
        await h.page.locator('[data-more]').tap();
        const open = await measure();
        assert(open.count > folded.count + 10);
        assert.deepEqual(await fits(h), { wide: [], small: [] });
        await h.shot('told-phone-look');
        return `${folded.count} buttons in ${folded.screens.toFixed(2)} of its height, ${open.count} unfolded in ${open.screens.toFixed(2)}`;
      });
    }
  } finally {
    await h.close();
  }
}

// ─── The page of the calendar ───
for (const [size, phone, lang] of [[[1280, 800], false, 'en'], [[390, 844], true, 'fr']]) {
  const h = await launch({ view: 'told', query: `fast=1&fresh=1&lang=${lang}`, size, phone });
  try {
    await check(`the page of the calendar: laid out, a day, the months beside it, folded away, none under a story (${lang}, ${size.join('x')})`, async () => {
      const page = h.page.locator('.side .page');
      const turnTo = (id) => `Toma turns Calendar "${id}".`;
      const date = () => h.ttg((ttg) => ttg.link.state.time.date);
      const hit = async (selector) => {
        await (phone ? h.page.locator(selector).tap() : h.page.locator(selector).click());
        await settled(h);
      };
      const title = () => h.page.locator('#told-page-title').textContent();
      const open = '.side [data-page="open"]';
      assert.equal(await page.count(), 0);
      assert.equal(await h.page.locator('.side [data-do^="Toma turns Calendar"]').count(), 0, 'one button until it is asked for');
      assert.equal(await h.page.locator(open).textContent(), { en: 'Turn the calendar to …', fr: 'Mettre le calendrier au …' }[lang]);
      await hit(open);
      assert.equal(await h.page.locator(open).getAttribute('aria-expanded'), 'true');
      assert.equal(await title(), { en: 'December 2026', fr: 'décembre 2026' }[lang]);
      assert.equal(await page.locator('[data-do]').count(), 31);
      assert.match(await page.locator('p').textContent(), { en: /^Circled: 2\sRent, .*25\sHis bath$/, fr: /^Encerclés : 2\sLoyer, .*25\sSon bain$/ }[lang]);
      const all = await heard(h);
      const names = all.filter(({ role }) => role === 'button').map(({ name }) => name);
      assert.equal(new Set(names).size, names.length, 'no two buttons are called the same');
      assert(names.includes({ en: 'Friday, December 25, circled: His bath', fr: 'vendredi 25 décembre, encerclé : Son bain' }[lang]), names.join(' | '));
      assert(names.includes({ en: 'Wednesday, December 23', fr: 'mercredi 23 décembre' }[lang]));
      assert(names.every((name) => name.trim() && !/[▸▾◂]/.test(name)), 'no mark is read out');
      const current = () => page.locator('[aria-current="date"]').evaluateAll((nodes) => nodes.map((node) => node.textContent));
      assert.deepEqual([await current(), await page.locator('[data-past]').count()], [['23'], 22]);
      const box = await page.locator('[data-do]').first().boundingBox();
      assert(box.width >= 36 && box.height >= (phone ? 40 : 32), JSON.stringify(box));
      assert.deepEqual(await fits(h), { wide: [], small: [] });
      await page.scrollIntoViewIfNeeded();
      await h.shot(`told-calendar-${size[0]}`);

      await hit(`.side [data-do='${turnTo('2026-12-25')}']`);
      assert.equal(await date(), '2026-12-25');
      assert.match(await text(h), { en: /> Turn the calendar to Friday, December 25\n+You turn the calendar\. It is Friday, December 25 now\.\s+The day is circled\. Beside it, in pen: “His bath”\./, fr: /> Mettre le calendrier au vendredi 25 décembre\n+Tu tournes le calendrier\. C'est maintenant le vendredi 25 décembre\./ }[lang]);
      assert.deepEqual([await current(), await focused(h)], [['25'], turnTo('2026-12-25')], 'the page stays, and the keys on it');
      await agrees(h, 'told');
      // A page that is turned is no other day; a day of it is.
      await hit('.side [data-page="after"]');
      await hit('.side [data-page="after"]');
      assert.deepEqual([await title(), await date(), await current()], [{ en: 'February 2027', fr: 'février 2027' }[lang], '2026-12-25', []]);
      await hit('.side [data-page="before"]');
      if (phone) await hit(`.side [data-do='${turnTo('2027-01-31')}']`);
      else {
        await h.page.locator(`.side [data-do='${turnTo('2027-01-30')}']`).focus();
        await h.page.keyboard.press('ArrowRight');
        await h.page.keyboard.press('Enter');
        await settled(h);
      }
      assert.deepEqual([await date(), await title(), await current()], ['2027-01-31', { en: 'January 2027', fr: 'janvier 2027' }[lang], ['31']]);
      // By its own plan, from a page that is folded away.
      await hit(open);
      assert.equal(await page.count(), 0);
      await act(h, 'told', turnTo('2026-11-02'), { touch: phone });
      assert.equal(await date(), '2026-11-02');
      assert.equal(await title(), { en: 'November 2026', fr: 'novembre 2026' }[lang]);
      // Under a story the day is the story's.
      await h.ttg((ttg) => void ttg.link.control('open', 'visitor'));
      await settled(h);
      assert.deepEqual([await page.count(), await h.page.locator(open).count()], [0, 0]);
    });
  } finally {
    await h.close();
  }
}

// ─── Where a story wants him ───
{
  const h = await launch({ view: 'told', query: 'fast=1&fresh=1' });
  try {
    await check('he is put to bed, by the buttons, from the line to the end of the act', async () => {
      await h.page.goto(h.page.url().replace(/\?.*/, '?view=told&fast=1&fresh=1&paused=1&story=bedtime'));
      await h.ready();
      await drive(h, 'told', BEDTIME, { to: BEDTIME.steps.length - 1 });
      assert.match(await text(h), /Only his face looks out[\s\S]*He is warm and tucked in/);
      await h.shot('told-bedtime');
      const end = await drive(h, 'told', BEDTIME, { from: BEDTIME.steps.length - 1 });
      assert.equal(end.act.phase, 'open');
    });

    await check('a story asks him to come: to go or to stay, side by side, before all the rest', async () => {
      await h.page.goto(h.page.url().replace(/\?.*/, '?view=told&fast=1&fresh=1&paused=1&story=bedtime'));
      await h.ready();
      const until = async (sentence) => {
        await press(h, sentence);
        await settled(h);
      };
      await until('Toma says Good Night.');
      await until('Toma pokes Lamp.');
      const asked = () => h.page.locator('[data-group="asked"] button').evaluateAll((nodes) => nodes.map((node) => node.dataset.do));
      assert.deepEqual((await asked()).sort(), ['Toma goes to Bed.', 'Toma stays.']);
      assert.match(await text(h), /The story asks you to come here: the bed/);
      assert.equal(await h.page.evaluate(() => document.querySelector('.side button').closest('[data-group]').dataset.group), 'asked', 'first of all');
      await h.shot('told-asked');
      await until('Toma goes to Bed.');
      assert.equal(await h.ttg((ttg) => ttg.link.state.here), 'Bed');
      assert.deepEqual(await asked(), []);
      await agrees(h, 'told');
      // And from there anywhere: the page says where he is, and what is there.
      assert.match(await text(h), /You go to the bed, Gotchii with you\.[\s\S]*On the bed: .*Gotchii.*\./);
      await until('Toma goes to Window.');
      assert.match(await h.page.locator('.side').textContent(), /On the windowsill/);
      await agrees(h, 'told');
      await h.shot('told-window');
    });
  } finally {
    await h.close();
  }
}

// ─── Wide, in English ───
{
  const h = await launch({ view: 'told', query: 'fast=1&fresh=1' });
  try {
    await check('the desk alone: the place, the buttons, a refusal, waiting', async () => {
      assert.match(await text(h), /Toma's desk, against the wall[\s\S]*On the desk: .*Gotchii/);
      await agrees(h, 'told');
      assert.equal(await h.page.evaluate(() => window.__game), undefined);
      await press(h, 'Toma takes Sponge.');
      assert.match(await text(h), /> Take the sponge\n+You take the sponge\./);
      assert.equal(await h.page.evaluate(() => document.activeElement.dataset.do !== undefined), true, 'the keys stay on a button');
      await agrees(h, 'told');
      // Only what can be done is a button here: a refusal is always somebody else's, in another view.
      await h.ttg((ttg) => ttg.link.core.do('Toma washes Gotchii.', { by: 'top' }));
      assert.match(await text(h), /The sponge is dry/);
      await press(h, 'Toma waits.');
      assert.match(await text(h), /You let the time go by\.\n+The window turns grey\. It is dawn\./);
      await h.shot('told-desk');
      assert.deepEqual(await fits(h), { wide: [], small: [] });
    });

    await check('what goes by itself is not told', async () => {
      const before = await text(h);
      const button = await h.page.locator('[data-do="Toma strokes Gotchii."]').elementHandle();
      const { ok, telling } = await h.ttg((ttg) => ttg.link.control('pulse', 15));
      assert.deepEqual([ok, telling], [true, []]);
      assert.equal(await text(h), before);
      assert.equal(await button.evaluate((node) => node.isConnected), true, 'the buttons are left as they are');
      await agrees(h, 'told');
    });

    await check('his tattoos are told: which one and where, and when it is washed off; no fact of it, and the buttons stay', async () => {
      const before = await facts(h);
      const button = await h.page.locator('[data-do="Toma strokes Gotchii."]').elementHandle();
      const now = h.page.locator('[data-ui="told-tattoos"]');
      assert.equal(await now.count(), 0);
      await h.ttg((ttg) => ttg.link.control('tattoos', { put: { design: Object.keys(ttg.link.state.tattoos.have)[0], at: [0, 40], turn: 0, size: 1.8, left: '3'.repeat(256) } }));
      assert.match(await text(h), /“.+” is on his forehead now: .+\.$/);
      assert.match(await now.innerText(), /^His tattoo: on his forehead, .+ \(hardly there any more\)\.$/);
      assert.deepEqual(await facts(h), before);
      await h.shot('told-tattoos');
      for (const sentence of ['Toma dips Sponge in Basin.', 'Toma washes Gotchii.', 'Toma washes Gotchii.']) if (await now.count()) await press(h, sentence);
      await settled(h);
      assert.match(await text(h), /Washed off: “.+”\. \S/);
      assert.equal(await now.count(), 0);
      assert.equal(await button.evaluate((node) => node.isConnected), true);
      await agrees(h, 'told');
    });

    await check('by the keyboard alone', async () => {
      await h.page.locator('[data-do="Toma pokes Lamp."]').focus();
      await h.page.keyboard.press('Enter');
      await h.ttg((ttg) => ttg.views[0].settled());
      assert((await facts(h)).includes('Lamp is Off.') || !(await facts(h)).includes('Lamp is On.'));
      await h.page.keyboard.press('Space');
      await h.ttg((ttg) => ttg.views[0].settled());
      assert((await facts(h)).includes('Lamp is On.'), 'the same button puts it on again');
    });

    await check('the page menu: by key, the language, the vision, the sound, starting over', async () => {
      await h.page.keyboard.press('o');
      assert.equal(await menu(h, 'show-told').isVisible(), true);
      assert.equal(await menu(h, 'show-told').getAttribute('aria-pressed'), 'true');
      assert.equal(await menu(h, 'beside-3d').isVisible(), true, 'the 3D stands beside it like any other');
      assert.doesNotMatch(await text(h, '[data-ui="page-menu-list"]'), /game of its own/);
      await h.shot('told-menu');
      const ink = () => h.page.evaluate(() => getComputedStyle(document.querySelector('.told')).getPropertyValue('--accent'));
      const was = await ink();
      await menu(h, 'vision-full').click();
      assert.notEqual(await ink(), was);
      await menu(h, 'lang-fr').click();
      assert.equal(await h.ttg((ttg) => ttg.link.state.lang), 'fr');
      assert.match(await text(h), /Le bureau de Toma/);
      assert.equal(await h.page.evaluate(() => document.documentElement.lang), 'fr');
      await menu(h, 'mute').click();
      await menu(h, 'louder').click();
      assert.deepEqual(await h.page.evaluate(() => ((all) => [all.mute, all.volume, all.lang, all.vision])(JSON.parse(localStorage.getItem('ttg:settings')))), [true, 0.7, 'fr', 'full']);
      await menu(h, 'lang-en').click();
      await h.ttg((ttg) => ttg.link.control('tattoos', { put: { design: Object.keys(ttg.link.state.tattoos.have)[0], at: [0, 40], turn: 0, size: 1.8 } }));
      await menu(h, 'reset').click();
      assert.equal((await h.ttg((ttg) => ttg.link.state.hands)).right, 'Sponge', 'not at the first press');
      await menu(h, 'reset').click();
      assert.deepEqual(await h.ttg((ttg) => [ttg.link.state.hands.right, ttg.link.state.time.hour]), [null, 22]);
      assert.equal(await menu(h, 'reset').isVisible(), false);
      // Starting over is no washing.
      assert.doesNotMatch(await text(h), /Washed off/);
      assert.equal(await h.page.locator('[data-ui="told-tattoos"]').count(), await h.ttg((ttg) => ttg.link.state.tattoos.on.length));
      await h.page.keyboard.press('v');
      await h.page.keyboard.press('v');
      await h.page.keyboard.press('l');
      assert.equal(await h.ttg((ttg) => ttg.page.get('lang')), 'fr');
      await h.page.keyboard.press('l');
      await agrees(h, 'told');
    });

    await check('the stories of the menu: begun, asked twice while one is under way, taken away', async () => {
      const loaded = () => h.page.locator('[data-menu^="story-"][aria-pressed="true"]').evaluateAll((nodes) => nodes.map((node) => node.dataset.menu));
      const choose = async (id, ...more) => {
        await h.page.keyboard.press('o');
        for (const each of [id, ...more]) await menu(h, each).press('Enter');
      };
      await h.page.keyboard.press('o');
      assert.deepEqual(await h.page.locator('[data-menu^="story-"]').evaluateAll((nodes) => nodes.map((node) => [node.textContent, node.disabled])), [
        ['Tuck him in', false],
        ["Oh, you don't look so good…", false],
        ['Make him presentable', false],
        ['No story', false],
      ]);
      assert.deepEqual(await loaded(), ['story-none']);
      await menu(h, 'story-visitor').press('Enter');
      assert.equal(await menu(h, 'story-visitor').isVisible(), false, 'the menu has done its work');
      await press(h, 'Toma says You Smell.');
      assert.equal(await h.ttg((ttg) => ttg.link.state.act.phase), 'stage');
      await choose('story-example');
      assert.equal(await h.ttg((ttg) => ttg.link.state.act.phase), 'stage', 'not at the first press');
      assert.equal(await menu(h, 'story-example').innerText(), "Leave the story under way for “Oh, you don't look so good…”: press again");
      assert.equal(await h.page.evaluate(() => document.activeElement.dataset.menu), 'story-example', 'the keys stay on it');
      await h.shot('told-menu-stories');
      assert.deepEqual(await loaded(), ['story-visitor']);
      await menu(h, 'story-example').press('Enter');
      assert.deepEqual(await h.ttg((ttg) => [ttg.link.state.act.phase, ttg.link.state.lines.map(({ name }) => name)]), ['open', ['Not Looking Good']]);
      await choose('story-none');
      assert.deepEqual(await h.ttg((ttg) => ttg.link.state.lines), []);
      await choose('story-visitor');
      // The one that is loaded starts over, asked twice.
      await h.page.locator('[data-do="Toma takes Brush."]').press('Enter');
      await h.page.locator('[data-do="Toma pokes Lamp."]').press('Enter');
      await settled(h);
      const played = await facts(h);
      assert(!played.includes('Lamp is On.'));
      await choose('story-visitor');
      assert.deepEqual([await facts(h), await menu(h, 'story-visitor').innerText()], [played, 'Start over: press again'], 'not at the first press');
      await menu(h, 'story-visitor').press('Enter');
      assert.deepEqual(await h.ttg((ttg) => [ttg.link.state.hands, ttg.link.state.lines.length, ttg.link.state.facts.includes('Lamp is On.')]), [{ left: null, right: null }, 2, true]);
      await h.page.keyboard.press('o');
      assert.deepEqual(await loaded(), ['story-visitor']);
      // From the room as a new game finds it, for the next check.
      await menu(h, 'reset').press('Enter');
      await menu(h, 'reset').press('Enter');
      await agrees(h, 'told');
    });

    await check('a story to its half, a reload, taken away and put back, and to its end', async () => {
      const half = 11;
      await drive(h, 'told', VISITOR, { to: half });
      await h.shot('told-story');
      const was = await facts(h);
      await h.page.reload();
      await h.ready();
      assert.deepEqual(await facts(h), was, 'found again');
      assert.match(await text(h), /Story: Make him presentable/);
      await h.ttg(async (ttg) => {
        const root = document.querySelector('#root');
        ttg.views[0].unmount();
        if (root.childElementCount) throw new Error('something is left');
        const { mount } = await import('/src/views/told/index.js');
        ttg.views[0] = await mount({ root, link: ttg.link, page: ttg.page });
      });
      const end = await drive(h, 'told', VISITOR, { from: half });
      assert.deepEqual([end.act.phase, end.time.period], ['open', 'dawn']);
      await h.page.reload();
      await h.ready();
      assert.equal(await h.ttg((ttg) => ttg.link.state.lines.length), 0, 'the story is played, after a reload too');
      await agrees(h, 'told');
    });

    await check('the voice and the other sounds make no mistake', async () => {
      await h.page.locator('.told h1').click();
      const heard = await h.page.evaluate(async () => {
        const { createSynth } = await import('/src/views/shared/synth.js');
        window.__ttg.page.set('mute', false);
        const synth = createSynth(window.__ttg.page);
        const all = [synth.tone({ freq: 440, ms: 40, slide: 880 }), synth.noise({ ms: 30, band: 900 }), synth.noise({ ms: 30 }), synth.speak('Come on.', { pitch: 200 })];
        window.__ttg.page.set('mute', true);
        all.push(synth.tone({ freq: 440, ms: 40 }));
        synth.close();
        return all;
      });
      assert.deepEqual(heard, [40, 30, 30, 220, 40]);
    });

    await check('pixels: a picture from characters, whole sizes, and colours as Toma sees them', async () => {
      const found = await h.page.evaluate(async () => {
        const { sprite, scaleFor } = await import('/src/views/shared/pixels.js');
        const { seen } = await import('/src/views/shared/vision.js');
        const canvas = sprite(['#.', '.o'], { '#': '#ff0000', o: '#00ff00' });
        return [[...canvas.getContext('2d').getImageData(0, 0, 2, 2).data], [scaleFor(1280, 800), scaleFor(390, 844), scaleFor(1000, 700, { fit: [100, 100] })], [seen('#ff0000', 'full'), seen('#808080', 'toma'), seen('#ff0000', 'mono')]];
      });
      assert.deepEqual(found, [[255, 0, 0, 255, 0, 0, 0, 0, 0, 0, 0, 0, 0, 255, 0, 255], [3, 2, 7], ['#ff0000', '#808080', '#363636']]);
    });
  } finally {
    await h.close();
  }
}

// ─── A phone, with fingers, in French ───
{
  const h = await launch({ view: 'told', query: 'fast=1&fresh=1&lang=fr&story=visitor', size: [390, 844], phone: true });
  try {
    await check('a phone, in French: the whole story with a finger', async () => {
      assert.deepEqual(await fits(h), { wide: [], small: [] });
      await h.shot('told-phone');
      await drive(h, 'told', VISITOR, { touch: true });
      assert.match(await text(h), /L’acte est fini\./);
      assert.equal(await h.ttg((ttg) => ttg.page.touch), true);
      await h.shot('told-phone-end');
      await openMenu(h);
      assert.deepEqual(await fits(h), { wide: [], small: [] });
      await h.shot('told-phone-menu');
    });
  } finally {
    await h.close();
  }
}

// ─── Two views of one game ───
for (const [size, phone] of [[[1280, 800], false], [[390, 844], true]]) {
  const h = await launch({ view: 'told,top', query: 'fast=1&fresh=1&story=visitor', size, phone });
  try {
    await check(`two panes at ${size.join('x')}: one game`, async () => {
      const boxes = await Promise.all([0, 1].map((n) => h.page.locator('.panes iframe').nth(n).boundingBox()));
      if (phone) assert(boxes[1].y >= boxes[0].y + boxes[0].height && boxes[0].width === size[0], 'one over the other');
      else assert(boxes[1].x >= boxes[0].x + boxes[0].width && boxes[0].height === size[1], 'side by side');
      assert.equal(await h.page.evaluate(() => window.__ttg.panes.length === 2 && window.__ttg.panes.every((pane) => pane.__ttg.link.kind === 'parent' && !pane.__ttg.link.core)), true);
      await drive(h, 'told', VISITOR, { touch: phone, others: ['top'], to: phone ? 5 : undefined });
      await h.shot(`views-told-top-${size[0]}`);
      if (phone) return;
      const active = () => h.page.evaluate(() => [...document.querySelectorAll('.panes iframe')].findIndex((frame) => frame.hasAttribute('data-active')));
      const audible = () => h.page.evaluate(() => window.__ttg.panes.map((pane) => pane.__ttg.page.audible));
      assert.deepEqual([await active(), await audible()], [0, [true, false]]);
      await h.page.keyboard.press('Shift+O');
      assert.deepEqual([await active(), await audible()], [1, [false, true]]);
      await h.page.keyboard.press('l');
      assert.equal(await h.ttg((ttg) => ttg.link.state.lang), 'fr', 'a key goes to the pane that has them');
      await agrees(h, 'told');
      await agrees(h, 'top');
      await h.page.mouse.click(100, 500);
      assert.equal(await active(), 0);
    });
    if (!phone) {
      await check('panes are opened and closed from the menu, and the next visit shows the same', async () => {
        const frame = (n) => h.page.frameLocator('.panes iframe').nth(n);
        const said = await facts(h);
        await frame(1).locator('[data-ui="page-menu-open"]').click();
        await Promise.all([h.page.waitForNavigation(), frame(1).locator('[data-menu="show-lcd"]').click()]);
        await h.ready();
        assert.deepEqual(await h.ttg((ttg) => ttg.ids), ['told', 'lcd']);
        assert.equal(new URL(h.page.url()).searchParams.has('view'), false);
        assert.deepEqual(await facts(h), said, 'the same game');
        await frame(1).locator('[data-ui="page-menu-open"]').click();
        await Promise.all([h.page.waitForNavigation(), frame(1).locator('[data-menu="close-pane"]').click()]);
        await h.ready();
        assert.deepEqual(await h.ttg((ttg) => [ttg.ids, ttg.panes.length]), [['told'], 0]);
        await openMenu(h);
        await Promise.all([h.page.waitForNavigation(), menu(h, 'beside-top').click()]);
        await h.ready();
        assert.deepEqual(await h.ttg((ttg) => ttg.ids), ['told', 'top']);
      });
    }
  } finally {
    await h.close();
  }
}

{
  const h = await launch({ view: 'told,told', query: 'fast=1&fresh=1' });
  try {
    await check('the keys stay in the pane that has them', async () => {
      const frame = (n) => h.page.frameLocator('.panes iframe').nth(n);
      const active = () => h.page.evaluate(() => [document.activeElement.src.at(-1), ...window.__ttg.panes.map((pane) => pane.document.activeElement.dataset.do ?? null)]);
      const button = (n, sentence) => frame(n).locator(`[data-do="${sentence}"]`);
      await button(1, 'Toma takes Sponge.').click();
      await button(0, 'Toma takes Brush.').click();
      await button(0, 'Toma puts Sponge on Desk.').click();
      await button(0, 'Toma pokes Lamp.').press('Enter');
      const [at, own] = await active();
      assert.deepEqual([at, own], ['0', 'Toma pokes Lamp.']);
      assert.equal(await button(1, 'Toma takes Sponge.').isVisible(), true, 'the other one shows the same');
    });
  } finally {
    await h.close();
  }
}

// ─── Behind the page: time by itself, another tab of the link, what is not there yet ───
{
  const h = await launch({ view: 'told,3d,3d,lcd', query: 'fast=1&fresh=1' });
  try {
    await check('a split has the 3D once, and a page with link=1 says that there is none yet', async () => {
      assert.deepEqual(await h.ttg((ttg) => ttg.ids), ['told', '3d', 'lcd']);
      await h.page.goto(h.page.url().replace(/\?.*/, '?view=told&link=1'));
      await h.ready();
      assert.match(await h.page.locator('body').innerText(), /cannot be reached/);
    });
    await check('time goes on by itself in sight of the page, never under a story', async () => {
      await h.page.addInitScript(() => {
        const real = window.setInterval;
        window.setInterval = (fn, ms, ...rest) => real(fn, ms === 15000 ? 60 : ms, ...rest);
      });
      const address = h.page.url().replace(/\?.*/, '?view=told&fast=1&update=0');
      const aged = () => h.ttg(async (ttg) => {
        const heard = [];
        ttg.link.on(({ sentence, moments }) => heard.push([sentence, ...moments].join()));
        await new Promise((resolve) => setTimeout(resolve, 400));
        return heard;
      });
      await h.page.goto(`${address}&fresh=1`);
      await h.ready();
      const heard = await aged();
      // (A pulse each 60 ms here, so none of them has the fifteen seconds of a moment: check-time.mjs has those.)
      assert(heard.length > 1 && heard.every((each) => each === 'pulse'), heard.join('; '));
      await h.page.goto(`${address}&fresh=1&story=visitor`);
      await h.ready();
      assert.deepEqual(await aged(), []);
    });
    await check('a saved game that cannot be read is a new game', async () => {
      await h.page.evaluate(async () => {
        const db = await new Promise((resolve) => (indexedDB.open('ttg', 1).onsuccess = ({ target }) => resolve(target.result)));
        const work = db.transaction('state', 'readwrite');
        work.objectStore('state').put({ key: 'game', version: 1, data: { format: 9 } });
        await new Promise((resolve) => (work.oncomplete = resolve));
        db.close();
      });
      await h.page.goto(h.page.url().replace(/\?.*/, '?view=told&paused=1'));
      await h.ready();
      assert.equal(await h.ttg((ttg) => ttg.link.state.act.phase), 'open');
      await agrees(h, 'told');
    });
  } finally {
    await h.close();
  }
}

// ─── A build, as the site serves it ───
const site = serveSite();
try {
  const h = await launch({ view: 'told', query: 'fast=1&fresh=1&story=visitor', url: site.url });
  try {
    await check('a build: neither three.js nor WebGL, and the 3D is one press away', async () => {
      const asked = [];
      h.page.on('response', (response) => asked.push(response));
      await h.page.addInitScript(() => {
        window.__contexts = [];
        for (const Canvas of [HTMLCanvasElement, window.OffscreenCanvas].filter(Boolean)) {
          const get = Canvas.prototype.getContext;
          Canvas.prototype.getContext = function getContext(kind, ...rest) {
            window.__contexts.push(kind);
            return get.call(this, kind, ...rest);
          };
        }
      });
      await h.page.reload({ waitUntil: 'networkidle' });
      await h.ready();
      await drive(h, 'told', VISITOR, { to: 3 });
      const scripts = await Promise.all(asked.filter((response) => /\.js(\?|$)/.test(response.url()) && response.status() === 200).map(async (response) => ({ url: new URL(response.url()).pathname, body: await response.text() })));
      assert(scripts.length > 0);
      const isThree = ({ body }) => /WebGLRenderer|THREE\.|webgl2/.test(body);
      assert.deepEqual(scripts.filter(isThree).map(({ url }) => url), []);
      assert.deepEqual((await h.page.evaluate(() => window.__contexts)).filter((kind) => /webgl|webgpu/.test(kind)), []);
      const size = scripts.reduce((sum, { body }) => sum + body.length, 0);
      // The test itself: the 3D does ask for it.
      asked.length = 0;
      await openMenu(h);
      await Promise.all([h.page.waitForNavigation(), menu(h, 'show-3d').click()]);
      await h.page.waitForFunction(() => window.__game?.ready);
      await h.page.evaluate(() => window.__game.ready.then(() => {}));
      const others = await Promise.all(asked.filter((response) => /\.js(\?|$)/.test(response.url()) && response.status() === 200).map((response) => response.text()));
      assert(others.some((body) => isThree({ body })));
      assert.equal(await h.game((game) => [game.link.kind, typeof game.page.get('lang')].join()), 'local,string');
      return `${scripts.length} scripts, ${Math.round(size / 1024)} kB`;
    });

    await check('a new release reloads the told view, and the game is found again', async () => {
      await h.page.goto(`${site.url}?view=told&paused=1&fast=1`);
      await h.ready();
      const was = await facts(h);
      const from = site.version;
      const to = site.release();
      assert.notEqual(from, to);
      await Promise.all([h.page.waitForNavigation({ timeout: 90000 }), h.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))]);
      await h.ready();
      assert.equal(await h.ttg((ttg) => ttg.page.shared.version), to);
      assert.deepEqual(await facts(h), was);
    });
  } finally {
    await h.close();
  }
} finally {
  site.close();
}
console.log('view told ok');
