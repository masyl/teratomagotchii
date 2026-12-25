#!/usr/bin/env bun
/**
 * Gotchii without a hair (ARCHITECTURE §9.12): the room in 3D says that he is bald, the game keeps it, the text, the picture from above and the device show it, brushing him
 * is a deed all the same, and the story that wants him brushed can be finished. → shots/bald-<view>.png
 */
import assert from 'node:assert/strict';
import { createCore } from '../src/game/core.js';
import { act, agrees } from './lib/drive.mjs';
import { launch } from './lib/harness.mjs';
import { TODAY, VISITOR } from './lib/playthrough.mjs';
import { stories, world } from './lib/texts.mjs';

const BALD = 'Gotchii is Bald.';
const HAIRY = /His hair|his hair|Ses cheveux|ses cheveux/;

// ─── The game alone ───

for (const [lang, seen, brushed] of [['en', 'boiled egg', 'nothing to brush'], ['fr', 'œuf dur', 'rien à brosser']]) {
  const core = createCore({ world, stories, lang, today: TODAY });
  const does = (sentence) => {
    const turn = core.do(sentence);
    assert(turn.ok, `${sentence} ${turn.refusal || turn.why}`);
    return turn.telling.filter(({ kind }) => kind === 'told').map(({ text }) => text).join(' ');
  };
  assert(HAIRY.test(does('Toma looks at Gotchii.')));
  assert(core.control('hair', { patches: [] }).ok);
  const looked = does('Toma looks at Gotchii.');
  assert(looked.includes(seen) && !HAIRY.test(looked), looked);
  assert(core.control('open', 'visitor').ok);
  for (const step of VISITOR.steps) {
    const told = does(step);
    if (step.includes('brushes')) assert(told.includes(brushed) && !HAIRY.test(told), told);
  }
  // Neither time nor starting over gives him a hair or a knot; the reset of him does.
  core.control('close');
  core.control('pulse', 600);
  for (const what of ['room', 'scene']) {
    assert(core.control('reset', what).ok);
    assert.deepEqual([core.state().facts.includes(BALD), core.state().facts.includes('Gotchii has Tangle 0.')], [true, true], what);
  }
  const { facts } = createCore({ world, stories, lang, today: TODAY, saved: JSON.parse(JSON.stringify(core.save())) }).state();
  assert(facts.includes(BALD), 'saved');
  core.control('reset', 'gotchii');
  assert(!core.state().facts.includes(BALD) && core.state().hair.own);
}
console.log('ok  the game alone, EN and FR: told, brushed, the story to its end, the resets, the save');

// ─── In the page ───

const h = await launch({ view: '3d', query: 'fresh=1&fast=1&mode=right&hair=bald' });
const { origin } = new URL(h.page.url());
const facts = () => h.ttg((ttg) => [...ttg.link.state.facts]);
const isBald = async () => (await facts()).includes(BALD);
const live = (seconds = 0.5) => h.game(async (game, s) => {
  game.time.advance(s);
  await new Promise((done) => setTimeout(done));
  game.time.advance(0.1);
}, seconds);
try {
  await live();
  assert(await isBald(), 'the 3D says so');
  const said = await h.game((game) => {
    window.__said = [];
    game.events.on('story:say', ({ text }) => window.__said.push(text));
    return window.__ttg.link.control('open', 'visitor').then(({ ok }) => ok);
  });
  assert(said);
  await live();
  for (const step of ['Toma says Steps On The Stairs.', 'Toma takes the Brush.', 'Toma brushes Gotchii.']) await act(h, '3d', step);
  await live();
  assert((await h.ttg((ttg) => ttg.link.state.act.beats.find(({ name }) => name === 'Hair Done').done)), 'the beat of the story');
  await h.game((game) => (game.time.advance(1), null));
  assert.equal((await h.page.evaluate(() => window.__said)).filter((text) => text.includes('nothing to brush')).length, 1, 'he is told once');
  await h.shot('bald-3d');
  await h.ttg((ttg) => ttg.link.control('close').then(() => null));
  for (const [what, left] of [['scene', true], ['gotchii', false]]) {
    await h.game((game, name) => (game.reset[name](), null), what);
    await live();
    assert.deepEqual([await isBald(), await h.game((game) => game.gotchii.groom.isBald)], [left, left], `reset ${what}`);
  }
  await h.game((game) => (game.gotchii.groom.ask(['bald']), null));
  await live();
  assert(await isBald());
  await h.game((game) => (game.gotchii.groom.own(), null));
  await live();
  assert(!(await isBald()), 'his own hair back');
  await h.game((game) => (game.gotchii.groom.ask(['bald']), null));
  await live();
  await h.game((game) => game.store.save().then(() => null));
  console.log('ok  the 3D: it says so, brushing him moves the story on, his own hair and his reset clear it, starting over does not');

  for (const view of ['told', 'top', 'lcd']) {
    for (const [size, name] of [[{ width: 1280, height: 800 }, view], [{ width: 390, height: 844 }, `${view}-390`]]) {
      await h.page.setViewportSize(size);
      await h.page.goto(`${origin}/?view=${view}&fast=1&paused=1`);
      await h.page.waitForFunction((id) => window.__ttg?.ready && window.__ttg.ids?.[0] === id, view);
      await h.ttg((ttg) => ttg.ready.then(() => null));
      assert(await isBald(), view);
      if (name === view) {
        const { hands } = await h.ttg((ttg) => ({ hands: { ...ttg.link.state.hands } }));
        if (!Object.values(hands).includes('Brush')) await act(h, view, 'Toma takes the Brush.');
        await act(h, view, 'Toma brushes Gotchii.');
        assert((await facts()).includes('Gotchii is Brushed.'));
        await act(h, view, 'Toma looks at Gotchii.').catch((err) => view === 'told' && Promise.reject(err));
        await h.ttg((ttg) => ttg.link.control('set', 'Gotchii is not Brushed.').then(() => null));
      }
      await agrees(h, view);
      if (view === 'told') assert.match(await h.page.locator('[data-ui="status"]').innerText(), /bald/);
      await h.shot(`bald-${name}`);
    }
    console.log(`ok  ${view}: bald, brushed, and it shows the game`);
  }
} finally {
  await h.close();
}
console.log('bald ok');
