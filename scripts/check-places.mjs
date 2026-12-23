#!/usr/bin/env bun
/**
 * Going from place to place (ARCHITECTURE §10), with the two places of lib/places.js: the control in the bar and the key, the cut, what comes along,
 * a reload, the address. Every package real, at 1280x800 and 390x844. → shots/places-*.png
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';

const ui = (name) => `[data-ui="${name}"]`;
const near = (a, b, eps = 1e-3) => a.every((v, i) => Math.abs(v - b[i]) < eps);
const advance = (h, s) => h.game((game, s) => game.time.advance(s), s);
const reload = async (h, query) => {
  const url = new URL(h.page.url());
  await h.page.goto(`${url.origin}/?paused=1${query}`);
  await h.page.waitForFunction(() => window.__game?.ready);
  await h.game((game) => game.ready.then(() => null));
};
const heading = (h) => h.game((game) => [game.scenes.heading, game.scenes.current.id]);

for (const size of [[1280, 800], [390, 844]]) {
  const tag = size[0] < 720 ? '-390x844' : '';
  const h = await launch({ size, places: true, query: 'mode=right&footsteps=0' });
  const { page, game: g } = h;
  try {
    // The control: in the bar, beside the time, clear of everything else, in both languages.
    for (const lang of ['en', 'fr', 'en']) {
      await g((game, lang) => (game.i18n.setLang(lang), game.clock.setTime(18), game.time.advance(0)), lang);
      for (const id of ['nightstand', 'desk']) {
        await g((game, id) => {
          document.querySelector('[data-ui="place"] .label').textContent = game.i18n.t(`scene.${id}`); // the longest name
        }, id);
        const box = async (name) => page.locator(ui(name)).boundingBox();
        const mine = await box('place');
        assert(mine.x >= 9 && mine.x + mine.width <= size[0] - 9, JSON.stringify(mine));
        for (const other of ['mode-left', 'mode-right', 'mode-both', 'time', 'vision', 'lang', 'density', 'forearms', 'sound', 'skin', 'render', 'reset']) {
          const b = await box(other);
          assert(mine.x >= b.x + b.width || b.x >= mine.x + mine.width || mine.y >= b.y + b.height || b.y >= mine.y + mine.height, `${lang} place over ${other}`);
        }
      }
    }
    await h.shot(`places-bar${tag}`);
    assert.equal((await page.textContent(ui('place'))).trim(), 'Desk');

    // From the menu, with a tool in the hand and a Gotchii in a state.
    const before = await g((game) => {
      window.log = [];
      for (const name of ['scene:leave', 'scene', 'release']) game.events.on(name, (p) => window.log.push({ name, ...p }));
      game.gotchii.setCare({ hunger: 0.4, dirt: 0.7, tangle: 0.2, fatigue: 0.1, wet: 0.5 });
      game.debug.click('sponge');
      game.time.advance(0.6);
      return { held: game.state().controls.holding.right, care: { ...game.gotchii.care }, camera: game.camera.position.toArray(), room: game.room.group.matrixWorld.toArray() };
    });
    assert.equal(before.held, 'sponge');
    await page.click(ui('place'));
    await h.shot(`places-menu${tag}`);
    await page.click(ui('place-bed'));
    assert.deepEqual(await heading(h), ['bed', 'desk'], 'the control says where it goes');
    assert.equal(await page.locator(ui('place-menu')).isVisible(), false);
    assert.equal(await g(() => document.activeElement === document.body), true);
    await advance(h, 0.2);
    assert.equal(await g((game) => game.state().controls.holding.right), null, 'put down before it is dark');
    // A press during the fade takes nothing along.
    await g((game) => {
      game.debug.moveTo('brush');
      const { x, y } = game.debug.screenOf('brush');
      game.time.advance(0.15);
      game.debug.pointer('down', x, y);
      game.time.advance(0.05);
    });
    await advance(h, 0.9);
    await g((game) => (game.debug.pointer('up', 5, 700), game.debug.moveTo([12, 0, 8]), game.time.advance(0.5)));
    const at = await g((game) => ({ heading: game.scenes.heading, id: game.scenes.current.id, holding: game.state().controls.holding, care: game.gotchii.care, him: game.interactables.get('gotchii').object3D.position.toArray(), lamp: !!game.interactables.get('lamp'), radio: !!game.interactables.get('radio'), log: window.log, room: game.room.group.position.toArray() }));
    assert.deepEqual([at.heading, at.id, at.lamp, at.radio], ['bed', 'bed', false, false], 'what is on the desk stays there');
    assert.deepEqual(at.holding, { left: null, right: null });
    assert.deepEqual(at.log.filter(({ name }) => name !== 'release').map(({ name, id, to }) => [name, id, to]), [['scene:leave', 'desk', 'bed'], ['scene', 'bed', undefined]]);
    for (const [k, v] of Object.entries(before.care)) assert(Math.abs(at.care[k] - v) < 0.03, `${k}: ${v} → ${at.care[k]}`);
    assert(near([at.him[0], at.him[2]], [0, -5.8]), `he sits at ${at.him}`);
    assert(near(at.room, [80, 21.4, -165]), `the room is at ${at.room}`);
    for (const renderer of ['stable', 'classic']) {
      await g((game, r) => (game.pipeline.setRenderer(r), game.time.advance(0.1)), renderer);
      await h.shot(`places-bed-${renderer}${tag}`);
    }
    await g((game) => (game.pipeline.setRenderer('stable'), game.clock.setTime(9), game.time.advance(0.2)));
    await h.shot(`places-bed-morning${tag}`);

    // The key goes around, both ways; twice before the dark goes two on.
    await page.keyboard.press('g');
    await advance(h, 1);
    assert.deepEqual(await heading(h), ['floor', 'floor']);
    await h.shot(`places-floor${tag}`);
    await page.keyboard.press('g');
    await advance(h, 1);
    assert.deepEqual(await heading(h), ['desk', 'desk']);
    assert(await g((game) => !!game.interactables.get('lamp') && !!game.interactables.get('radio')));
    const back = await g((game) => ({ camera: game.camera.position.toArray(), room: game.room.group.matrixWorld.toArray() }));
    assert(near(back.camera, before.camera) && near(back.room, before.room), 'the desk is where it was');
    await page.keyboard.press('Shift+G');
    await advance(h, 1);
    assert.deepEqual(await heading(h), ['floor', 'floor']);
    await page.keyboard.press('g');
    await page.keyboard.press('g');
    await advance(h, 1);
    assert.deepEqual(await heading(h), ['bed', 'bed']);

    // He is taken out of the hands and comes along.
    const lifted = await g((game) => {
      game.controls.setMode('both');
      game.debug.moveTo('gotchii');
      game.time.advance(0.3);
      game.debug.click('gotchii');
      game.time.advance(0.6);
      return game.interactables.get('gotchii').heldBy.length;
    });
    assert.equal(lifted, 2);
    await page.keyboard.press('g');
    await advance(h, 1);
    assert.deepEqual(await g((game) => { const { position: p } = game.interactables.get('gotchii').object3D; return [game.interactables.get('gotchii').heldBy.length, Math.round(p.x) + 0, Math.round(p.z), game.controls.forced]; }), [0, 0, -2, null]);
    await g((game) => game.controls.setMode('right'));

    // A close-up keeps the key to itself; the bar still goes elsewhere, and it is closed then.
    await g((game) => game.scenes.goTo('desk', { fade: 0 }));
    await g((game) => (game.closeups.open('radio'), game.time.advance(0.5)));
    await page.keyboard.press('g');
    assert.deepEqual(await heading(h), ['desk', 'desk']);
    await page.click(ui('place'));
    await page.click(ui('place-bed'));
    await advance(h, 1);
    assert.deepEqual(await g((game) => [game.scenes.current.id, game.closeups.current]), ['bed', null]);

    // Kept; the address overrules it, and says so when it knows no such place.
    await g((game) => game.store.save());
    await reload(h, '');
    assert.deepEqual(await heading(h), ['bed', 'bed']);
    await reload(h, '&scene=floor');
    assert.deepEqual(await heading(h), ['floor', 'floor']);
    await reload(h, '&scene=attic&fresh=1');
    assert.deepEqual(await heading(h), ['desk', 'desk']);

    // The smallest screen there is, in French.
    if (tag) {
      await page.setViewportSize({ width: 320, height: 640 });
      await g((game) => (game.i18n.setLang('fr'), game.clock.setTime(18), game.time.advance(0.1)));
      const [place, time] = [await page.locator(ui('place')).boundingBox(), await page.locator(ui('time')).boundingBox()];
      assert(place.x >= 9 && time.x + time.width <= 311, JSON.stringify([place, time]));
    }
    console.log(`places ok at ${size.join('x')}`);
  } finally {
    await h.close();
  }
}

// The game's own list, while it has the desk only: no control, and the key does nothing.
const h = await launch({});
try {
  const s = await h.game((game) => ({ list: game.scenes.list(), control: !!document.querySelector('[data-ui="place"]') }));
  assert.equal(s.control, s.list.length > 1);
  if (s.list.length === 1) {
    await h.page.keyboard.press('g');
    assert.deepEqual(await heading(h), ['desk', 'desk']);
    assert.equal(await h.game((game) => (game.time.advance(1), game.scenes.current.id)), 'desk');
  }
  // Every place has its name.
  const { STRINGS } = await import('../src/i18n/strings.js');
  for (const id of s.list) for (const lang of ['en', 'fr']) assert(STRINGS[lang][`scene.${id}`], `${lang} name of ${id}`);
} finally {
  await h.close();
}
console.log('check-places ok');
