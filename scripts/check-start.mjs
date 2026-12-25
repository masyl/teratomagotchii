#!/usr/bin/env bun
/**
 * The 3D starts from every saved game (ARCHITECTURE §4 and §9.4): a tool taken in the text and carried to another place is in the hand there, though it was
 * never in that room since the page was loaded; and one that cannot be shown goes to its own place, with a warning. → shots/start-carried.png
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';

const h = await launch({ view: 'told', query: 'fresh=1&fast=1' });
const warnings = [];
h.page.on('console', (message) => message.type() === 'warning' && warnings.push(message.text()));
const { origin } = new URL(h.page.url());
const open = async (query) => {
  await h.page.goto(`${origin}/?paused=1&${query}`);
  await h.ready();
};
/** In the text view: this is done, and saved. */
const played = async (sentences, query = '') => {
  await open(`view=told&fast=1&fresh=1${query}`);
  await h.ttg(async (ttg, all) => {
    for (const sentence of all) {
      const { ok, refusal, why } = await ttg.link.do(sentence);
      if (!ok) throw new Error(`${sentence} ${refusal ?? why}`);
    }
  }, sentences);
};
const room = () =>
  h.game((game) => {
    game.time.advance(1.5);
    return [game.scenes.current.id, game.controls.holding('right')?.id ?? null, game.link.state.hands.right, game.debug.errors];
  });

try {
  for (const [id, name, place] of [['brush', 'Brush', 'mirror'], ['spoon', 'Spoon', 'window'], ['towel', 'Towel', 'floor']]) {
    const there = { mirror: 'Mirror', window: 'Window', floor: 'Floor' }[place];
    await played([`Toma takes ${name}.`, `Toma goes to ${there}.`]);
    await open('view=3d');
    assert.deepEqual(await room(), [place, id, name, []], `${name}, carried to the ${there} in the text`);
    if (id === 'brush') await h.shot('start-carried');
    // Put down there, and at home again by a reset.
    await h.game((game) => (game.controls.drop('right'), game.time.advance(1.5), null));
    assert.deepEqual((await room()).slice(1), [null, null, []], `${name} laid down there`);
  }
  console.log('ok  a tool taken in the text and carried to another place: the 3D starts, and it is in the hand');

  await played(['Toma takes Sponge.']);
  await open('view=3d&scene=mirror');
  assert.deepEqual(await room(), ['mirror', 'sponge', 'Sponge', []]);
  console.log('ok  the address opens another place than the one of the save');

  // The same, taken by a hand of the room, which leaves records of its own.
  await open('view=3d&scene=desk&fresh=1');
  await h.game(async (game) => {
    game.controls.entrust(game.objects.get('spoon'), 'right');
    game.time.advance(0.5);
    await new Promise((done) => setTimeout(done));
    game.time.advance(0.5);
    await game.store.save();
  });
  await open('view=3d&scene=mirror');
  assert.deepEqual(await room(), ['mirror', 'spoon', 'Spoon', []]);
  console.log('ok  the same, saved by the room');

  // Something of it is broken: it cannot come into the hand.
  await played(['Toma takes Brush.', 'Toma goes to Mirror.']);
  await h.page.route('**/src/input/index.js*', async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    const line = 'entrust: (it, side) => grabs.entrust(it, side)';
    assert(body.includes(line));
    await route.fulfill({ response, body: body.replace(line, "entrust: () => { throw new Error('planted'); }") });
  });
  warnings.length = 0;
  await open('view=3d');
  assert.deepEqual(await room(), ['mirror', null, null, []]);
  await h.game(async (game) => void (await game.scenes.goTo('desk', { fade: 0 })));
  assert.deepEqual(await h.game((game) => [game.objects.get('brush')?.heldBy, game.link.state.facts.includes('Brush is on Desk.')]), [[], true]);
  assert(warnings.some((text) => text.includes('"brush"') && text.includes('its own place')), warnings.join('\n'));
  console.log('ok  what cannot be shown goes to its own place, with a warning, and the game starts');
} finally {
  await h.close();
}
console.log('start ok');
