#!/usr/bin/env bun
/**
 * Going from place to place (ARCHITECTURE §10), with the two places of lib/places.js: the control in the bar and the key, the cut, what comes along,
 * the objects of each place, a reload, the address. Then the game's own five places as one sentence (docs/VIEWS.md part 10.2): the cut comes of the
 * fact, a story asks and shuts a way, and every view goes round with its own keys, clicks and fingers beside another. Every package real, at 1280x800
 * and 390x844. → shots/places-*.png
 */
import assert from 'node:assert/strict';
import { VIEWS } from '../src/views/index.js';
import { agrees, drive } from './lib/drive.mjs';
import { launch } from './lib/harness.mjs';
import { installOverlap } from './lib/overlap.mjs';
import { PLACES } from './lib/playthrough.mjs';
import { showDrawer } from './lib/bar.mjs';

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
        if (tag) await showDrawer(page); // on a phone the others are in there, and the hands are one button
        const box = async (name) => page.locator(ui(name)).boundingBox();
        const mine = await box('place');
        assert(mine.x >= 9 && mine.x + mine.width <= size[0] - 9, JSON.stringify(mine));
        for (const other of ['mode-left', 'mode-right', 'mode-both', 'time', 'vision', 'lang', 'density', 'forearms', 'sound', 'skin', 'render', 'reset']) {
          const b = await box(other);
          if (tag && !b && ['mode-left', 'mode-both'].includes(other)) continue;
          assert(mine.x >= b.x + b.width || b.x >= mine.x + mine.width || mine.y >= b.y + b.height || b.y >= mine.y + mine.height, `${lang} place over ${other}`);
        }
      }
    }
    await h.shot(`places-bar${tag}`);
    await showDrawer(page, false);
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
    assert.equal(await g((game) => game.state().controls.holding.right), 'sponge', 'the hand keeps it');
    // A press during the fade: what it was about to do is off, and the hand goes on holding what it held (check-carry.mjs has the rest).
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
    assert.deepEqual(at.holding, { left: null, right: 'sponge' });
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

    // He is taken out of the hands and comes along. (The sponge is put down first.)
    await g((game) => (game.controls.drop('all'), game.time.advance(0.6)));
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
      const [hand, place, tools] = await Promise.all(['mode-right', 'place', 'tools'].map((name) => page.locator(ui(name)).boundingBox()));
      assert(hand.x >= 9 && place.x >= hand.x + hand.width && tools.x + tools.width <= 311, JSON.stringify([hand, place, tools]));
    }
    console.log(`places ok at ${size.join('x')}`);
  } finally {
    await h.close();
  }
}

// The objects: each place has its own, and they wait there as they were left.
const DESK = ['sponge', 'basin', 'towel', 'brush', 'spoon', 'bowl', 'jar'];
/** The game with these places only, from the next load on. */
const only = (h, ids) => h.page.route('**/src/scene/defs/index.js*', (route) => route.fulfill({ contentType: 'text/javascript', body: `import { DEFS as all } from '/scripts/lib/places.js'; export const DEFS = all.filter(({ id }) => ${JSON.stringify(ids)}.includes(id));` }));
for (const size of [[1280, 800], [390, 844]]) {
  const tag = size[0] < 720 ? '-390x844' : '';
  const h = await launch({ size, places: true, query: 'mode=right&footsteps=0' });
  const { game: g } = h;
  const go = async (id) => {
    await h.page.click(ui('place'));
    await h.page.click(ui(`place-${id}`));
    await advance(h, 1.5);
  };
  const open = async (query) => (await reload(h, `&footsteps=0${query}`), await g(installOverlap));
  const read = () => g((game) => ({
    here: game.objects.list.map((it) => it.id),
    known: game.interactables.list().filter((it) => it.kind === 'object').length,
    shown: game.world.children.filter((node) => game.objects.list.some((it) => it.object3D === node)).length,
    at: Object.fromEntries(game.objects.list.map((it) => [it.id, { spot: it.spot && [it.spot.x, it.spot.z, it.spot.yaw].map((v) => +v.toFixed(2)), slot: it.slot, flags: { ...it.flags }, charge: +it.charge.toFixed(2) }])),
    unseen: game.objects.list.filter((it) => { const { x, y } = game.debug.screenOf(it.id); return !(x > 0 && x < innerWidth && y > 0 && y < innerHeight); }).map((it) => it.id),
    faults: solid.faults(),
  }));
  try {
    await g(installOverlap);
    const homes = await g(async (game) => {
      const { BED_DEFS } = await import('/src/objects/bed.js');
      const { FLOOR_DEFS } = await import('/src/objects/floor.js');
      return { bed: BED_DEFS.map((def) => def.id), floor: FLOOR_DEFS.filter((def) => !def.made).map((def) => def.id), window: (await import('/src/objects/window.js')).WINDOW_DEFS.map((def) => def.id) };
    });
    // The desk is changed: the brush elsewhere, a wet sponge, the towel over him.
    await g((game) => {
      const put = (id, spot) => game.interactables.get(id).onRelease({ sides: ['right'], spot });
      const brush = game.objects.get('brush');
      put('towel', { slot: 'gotchii.top' }); // which leaves room
      const also = [{ it: brush, spot: brush.spot }]; // anywhere but there
      brush.spot = null;
      put('brush', game.placement.find(brush, { x: 12, z: -14 }, { also }));
      Object.assign(game.objects.get('sponge'), { charge: 0.6 }).flags.wet = true;
      game.time.advance(2);
    });
    const desk = await read();
    assert.deepEqual([desk.here, desk.at.towel.slot], [DESK, 'gotchii.top']);
    const brush = desk.at.brush.spot;

    const first = {};
    for (const id of ['bed', 'floor']) {
      await go(id);
      const s = (first[id] = await read());
      assert.deepEqual([...s.here].sort(), [...homes[id]].sort(), `at the ${id}`);
      assert.deepEqual([s.known, s.shown], [homes[id].length, homes[id].length]);
      assert.deepEqual([s.faults, s.unseen], [[], []], `at the ${id}`);
      await h.shot(`places-objects-${id}${tag}`);
    }
    // One is taken there, and left somewhere else.
    await go('bed');
    const moved = await g((game) => {
      const it = game.objects.get('bottle');
      const from = { ...it.spot };
      it.spot = null;
      const spot = game.placement.find(it, { x: -14, z: -16 });
      it.onRelease({ sides: ['right'], spot });
      game.time.advance(1.5);
      return [from.x, from.z, it.spot.x, it.spot.z];
    });
    assert(Math.hypot(moved[0] - moved[2], moved[1] - moved[3]) > 3, JSON.stringify(moved));
    const bed = await read();

    // A reload while the desk is out of sight, and back.
    await g((game) => game.store.save());
    await open('');
    assert.deepEqual(await heading(h), ['bed', 'bed']);
    let s = await read();
    assert.deepEqual([s.at, s.faults], [bed.at, []]);
    await go('desk');
    s = await read();
    assert.deepEqual([s.here, s.faults, s.unseen], [DESK, [], []]);
    assert.deepEqual([s.at.brush, s.at.sponge], [desk.at.brush, desk.at.sponge], 'as it was left');
    assert.deepEqual([s.at.towel.slot, s.at.towel.spot?.length], [null, 3], 'the towel did not come along, and lies on the desk');
    await h.shot(`places-objects-back${tag}`);

    // The reset is for the place one is at.
    await go('bed');
    await g((game) => (game.reset.scene(), game.time.advance(1)));
    s = await read();
    assert.deepEqual([s.here, s.faults], [bed.here, []]);
    assert.notDeepEqual(s.at.bottle, bed.at.bottle, 'the bottle is back');
    await go('desk');
    assert.deepEqual((await read()).at.brush.spot, brush, 'the desk was not reset');
    await g((game) => (game.reset.scene(), game.time.advance(1)));
    assert.notDeepEqual((await read()).at.brush.spot, brush);

    // The address chooses another place than the saved one: neither is lost.
    await go('bed');
    await g((game) => { const it = game.objects.get('blanket'); it.spot = null; it.onRelease({ sides: ['right'], spot: game.placement.find(it, { x: 14, z: -16 }) }); game.time.advance(1); });
    const blanket = (await read()).at.blanket;
    await g((game) => game.store.save());
    await open('&scene=desk');
    assert.deepEqual((await read()).here, DESK);
    await go('bed');
    assert.deepEqual((await read()).at.blanket, blanket);

    // An object that was tried on the desk goes to its own place once that is built; one that still has none can be tried from anywhere.
    await only(h, ['desk']);
    await open('&fresh=1&spawn=blanket,ball');
    s = await read();
    assert.deepEqual(s.here, [...DESK, 'blanket', 'ball']);
    await g((game) => game.store.save());
    await only(h, ['desk', 'bed']);
    await open('');
    s = await read(); // (the camera waits for the mirror, the others for the window)
    assert.deepEqual([s.here, await g((game) => game.objects.toTry.map(({ id }) => id))], [[...DESK, 'ball'], [...homes.floor, 'camera', 'hat', 'sock', 'comb', 'scissors', ...homes.window]]);
    await go('bed');
    s = await read();
    assert.deepEqual([[...s.here].sort(), s.faults], [[...homes.bed].sort(), []]);
    assert.deepEqual(s.at.blanket, first.bed.at.blanket, 'not where it was on the desk');
    await h.page.keyboard.press('h');
    const pressed = (id) => h.page.getAttribute(ui(`spawn-${id}`), 'aria-pressed');
    await advance(h, 0.1);
    assert.deepEqual([await pressed('ball'), await pressed('paper')], ['true', 'false']);
    await h.page.click(ui('spawn-ball'));
    await h.page.click(ui('spawn-paper'));
    await advance(h, 0.1);
    assert.deepEqual([await pressed('ball'), await pressed('paper')], ['false', 'true']);
    await h.page.keyboard.press('h');
    await go('desk');
    assert.deepEqual((await read()).here, [...DESK, 'paper']);
    await go('bed');
    await g((game) => game.store.save());
    await open('&spawn=markers');
    assert.deepEqual(await heading(h), ['bed', 'bed']);
    await go('desk');
    assert.deepEqual((await read()).here, [...DESK, 'markers', 'paper'], 'what the address tries waits on the desk');
    console.log(`objects of the places ok at ${size.join('x')}`);
  } finally {
    await h.close();
  }
}

// ─── One sentence, in every view (docs/VIEWS.md part 10.2) ───

let count = 0;
async function check(name, fn) {
  await fn();
  count += 1;
  console.log(`ok  ${name}`);
}
for (const [size, phone] of [[[1280, 800], false], [[390, 844], true]]) {
  const where = size.join('x');
  const h = await launch({ size, phone, query: 'mode=right&footsteps=0&fresh=1&lang=en' });
  const { page, game: g } = h;
  const press = (name) => (phone ? page.locator(ui(name)).tap() : page.locator(ui(name)).click());
  const facts = (fits) => g((game, fits) => game.link.state.facts.filter((fact) => new RegExp(fits).test(fact)), fits);
  const HERE = '^(Toma is at|Gotchii is on|Toma is asked)';
  const listen = () => g((game) => {
    const isHeard = Boolean(window.turns);
    window.turns = [];
    if (!isHeard) game.link.on(({ kind, by, sentence, ok }) => window.turns.push({ kind, by, sentence, ok }));
  });
  const goes = () => g(() => window.turns.filter(({ sentence }) => /goes to|Toma is at|Gotchii is on/.test(sentence)));
  try {
    await check(`the bar at ${where}: said as a sentence, the picture follows, and nothing of it is reported`, async () => {
      await listen();
      await press('place');
      await press('place-window');
      assert.deepEqual(await facts(HERE), ['Gotchii is on Window.', 'Toma is at Window.'], 'so at once');
      assert.deepEqual(await heading(h), ['window', 'desk'], 'the picture is on its way');
      await advance(h, 0.2);
      assert.deepEqual(await heading(h), ['window', 'desk']);
      await advance(h, 1);
      assert.deepEqual(await heading(h), ['window', 'window']);
      assert.deepEqual(await goes(), [{ kind: 'do', by: '3d', sentence: 'Toma goes to Window.', ok: true }]);
      await agrees(h, '3d');
      await h.shot(`places-window-${where}`);
    });
    await check(`the key twice at ${where}: two places on, each a sentence`, async () => {
      await listen();
      await page.keyboard.press('g');
      await page.keyboard.press('g');
      await advance(h, 1.2);
      assert.deepEqual([await heading(h), await facts(HERE)], [['floor', 'floor'], ['Gotchii is on Floor.', 'Toma is at Floor.']]);
      assert.deepEqual((await goes()).map(({ sentence }) => sentence), ['Toma goes to Mirror.', 'Toma goes to Floor.']);
    });
    await check(`another view goes elsewhere while the picture is on its way (${where})`, async () => {
      await g((game) => (game.link.do('Toma goes to the Bed.', { by: 'told' }), game.time.advance(0.2), game.link.do('Toma goes to the Desk.', { by: 'told' }), null));
      await advance(h, 1.2);
      assert.deepEqual([await heading(h), await facts(HERE)], [['desk', 'desk'], ['Gotchii is on Desk.', 'Toma is at Desk.']]);
      await agrees(h, '3d');
    });
    await check(`a story asks: "Go to" says the sentence, "Stay" the other (${where})`, async () => {
      const asks = 'Come is a Line, has Text "Come." when { Toma is at the Desk. } then { Toma is at the Bed. }';
      assert.equal(await g((game, text) => game.story.load(text).ok, asks), true);
      await g((game) => (game.story.say('Come'), game.time.advance(0.1), null));
      assert.deepEqual(await facts(HERE), ['Gotchii is on Desk.', 'Toma is asked to Bed.', 'Toma is at Desk.']);
      await press('story-stay');
      await advance(h, 0.2);
      assert.deepEqual([await facts(HERE), await page.locator(ui('story-go')).isVisible()], [['Gotchii is on Desk.', 'Toma is at Desk.'], false]);
      await g((game) => (game.story.say('Come'), game.time.advance(0.1), null));
      await h.shot(`places-asked-${where}`);
      await listen();
      await press('story-go');
      assert.deepEqual([await facts(HERE), await page.locator(ui('story-go')).isVisible()], [['Gotchii is on Bed.', 'Toma is at Bed.'], false]);
      await advance(h, 1.2);
      assert.deepEqual(await heading(h), ['bed', 'bed']);
      assert.deepEqual((await goes()).map(({ sentence, by }) => [sentence, by]), [['Toma goes to Bed.', '3d']]);
    });
    await check(`a story shuts a way: the picture stays, and says why (${where})`, async () => {
      assert.equal(await g((game) => game.story.load('Going To The Floor is Off, has Refusal "Not while they are at the door."').ok), true);
      await press('place');
      await press('place-floor');
      await advance(h, 0.6);
      assert.deepEqual([await heading(h), await facts('^Toma is at')], [['bed', 'bed'], ['Toma is at Bed.']]);
      assert.equal(await page.locator(ui('story-caption')).textContent(), 'Not while they are at the door.');
      await h.shot(`places-shut-${where}`);
      await g((game) => (game.story.load(''), null));
    });
    await check(`Reset › Scene without a story is of the place he is at; a story starts over where it began (${where})`, async () => {
      await g((game) => (game.reset.scene(), game.time.advance(1.2), null));
      assert.deepEqual([await heading(h), await facts(HERE)], [['bed', 'bed'], ['Gotchii is on Bed.', 'Toma is at Bed.']]);
      await g((game) => (game.story.load(game.story.texts.bedtime), game.time.advance(0.1), null));
      // Something of the bed out of its place: the reset is of the place he was at, before it goes where the story begins.
      const rabbit = () => g((game) => (({ x, z }) => [x, z].map((v) => +v.toFixed(1)))(game.interactables.get('rabbit').object3D.position));
      const home = await rabbit();
      await g((game) => {
        const it = game.interactables.get('rabbit');
        const { position: { x, z } } = it.object3D;
        const spots = [[12, 8], [-12, 8], [16, -8], [-16, -8]].map(([dx, dz]) => game.placement.find(it, { x: x + dx, z: z + dz })).filter(Boolean);
        it.onRelease({ spot: spots.sort((a, b) => Math.hypot(b.x - x, b.z - z) - Math.hypot(a.x - x, a.z - z))[0] });
        game.time.advance(1);
      });
      assert.notDeepEqual(await rabbit(), home);
      await g((game) => (game.reset.scene(), null));
      await advance(h, 1.2);
      assert.deepEqual([await heading(h), await facts(HERE)], [['desk', 'desk'], ['Gotchii is on Desk.', 'Toma is at Desk.']]);
      assert.deepEqual(await g((game) => game.link.state.lines.map(({ name }) => name)), ['Good Night']);
      await g((game) => (game.story.load(''), null));
      await press('place');
      await press('place-bed');
      await advance(h, 1.2);
      assert.deepEqual(await rabbit(), home, 'the rabbit is back at its own place of the bed');
      await agrees(h, '3d');
    });
    await check(`left at the window, moved in the text, opened again: the room is where the text has him (${where})`, async () => {
      await g(async (game) => {
        const there = game.scenes.goTo('window');
        game.time.advance(1.2);
        await there;
        const him = game.interactables.get('gotchii');
        him.onRelease({ spot: game.placement.find(him, { x: 8, z: -4 }) });
        game.time.advance(1);
        await game.store.save();
      });
      await reload(h, '&footsteps=0');
      assert.deepEqual([await heading(h), await facts(HERE)], [['window', 'window'], ['Gotchii is on Window.', 'Toma is at Window.']]);
      const things = () => g((game) => game.objects.list.map(({ id }) => id).sort());
      const window = await things();
      await page.goto(`${new URL(page.url()).origin}/?view=told&paused=1`);
      await page.waitForFunction(() => window.__ttg?.ready);
      await h.ttg((ttg) => ttg.ready.then(() => null));
      await (phone ? page.locator('[data-do="Toma goes to Bed."]').tap() : page.locator('[data-do="Toma goes to Bed."]').click());
      await h.ttg(async (ttg) => (await ttg.views[0].settled(), await ttg.own.store.save()));
      await reload(h, '&footsteps=0');
      assert.deepEqual([await heading(h), await facts(HERE)], [['bed', 'bed'], ['Gotchii is on Bed.', 'Toma is at Bed.']]);
      assert(!(await things()).some((id) => window.includes(id)), 'the things of the bed are there, and those of the window are not');
      const [him, home] = await g((game) => [game.interactables.get('gotchii').object3D.position.toArray(), game.scenes.current.spawns.gotchii]);
      assert(Math.hypot(him[0] - home[0], him[2] - home[2]) < 6, `he sits at his own spot of the bed, not where he was at the window: ${him}`);
      await agrees(h, '3d');
    });
  } finally {
    await h.close();
  }
}

// The cut of another view's going, as it is seen: beside the told view, with the fade.
{
  const h = await launch({ view: '3d,told', query: 'fresh=1&lang=en&footsteps=0' });
  const room = (fn) => h.page.evaluate((source) => (0, eval)(`(${source})`)(window.__ttg.panes[0].__game), String(fn));
  try {
    await check('a button of the told view: the room beside it fades out, and in at the bed', async () => {
      await h.page.frameLocator('.panes iframe[data-view="told"]').locator('[data-do="Toma goes to Bed."]').click();
      assert.deepEqual(await room((game) => [game.scenes.heading, game.scenes.current.id]), ['bed', 'desk']);
      await room((game) => (game.time.advance(0.3), null));
      await h.shot('places-told-fading');
      await room((game) => (game.time.advance(1), null));
      assert.deepEqual(await room((game) => [game.scenes.heading, game.scenes.current.id]), ['bed', 'bed']);
      await agrees(h, '3d');
      await agrees(h, 'told');
      await h.shot('places-told-bed');
    });
  } finally {
    await h.close();
  }
}

// Every view that is built goes round the room by its own inputs, beside the 3D; the 3D beside the told view.
for (const id of Object.keys(VIEWS).filter((each) => !VIEWS[each].stub && !VIEWS[each].looks)) {
  const other = id === '3d' ? 'told' : '3d';
  for (const [size, phone] of [[[1280, 800], false], [[390, 844], true]]) {
    const h = await launch({ view: `${id},${other}`, query: 'fast=1&fresh=1', size, phone });
    try {
      await check(`${id} at ${size.join('x')}: round the five places${id === '3d' ? '' : ', the brush carried to the bed and back'}, and ${other} shows the same`, async () => {
        await drive(h, id, PLACES, { to: id === '3d' ? PLACES.going : 9, others: [other], touch: phone });
        await h.shot(`places-${id}-${size[0]}`);
        if (id !== '3d') await drive(h, id, PLACES, { from: 9, others: [other], touch: phone });
      });
    } finally {
      await h.close();
    }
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
console.log(`check-places ok, ${count} checks of the sentence`);
