#!/usr/bin/env bun
/**
 * The game state in the browser's database (ARCHITECTURE §4), every package real: a reload brings
 * everything back, held things lie on the table, time away does nothing, and no record, however broken,
 * and no missing database, disturbs the start. Shots: shots/store-*.png.
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';

const h = await launch({ query: 'mode=right' });
const g = h.game;
const TOOLS = ['sponge', 'basin', 'towel', 'brush', 'spoon', 'bowl', 'jar'];

async function check(name, fn) {
  const note = await fn();
  console.log(`ok  ${name}${note ? `  ${JSON.stringify(note)}` : ''}`);
}

/** What a player would find again. */
const desk = () =>
  g((game) => ({
    care: { ...game.gotchii.care },
    wet: game.gotchii.wet,
    grossness: game.gotchii.grossness,
    flipped: game.gotchii.flipped,
    asleep: game.gotchii.asleep,
    at: game.gotchii.state().position,
    lamp: game.scenes.lampOn,
    radio: game.state().radio,
    scene: game.scenes.current.id,
    things: Object.fromEntries(game.objects.list.map((it) => [it.id, { at: it.object3D.position.toArray(), turn: it.object3D.quaternion.toArray(), flags: { ...it.flags }, charge: it.charge }])),
  }));
/** The same, numbers within 0.001; his grossness, which trails the states by some seconds, starts caught up. */
function same(a, b, path = '') {
  const slack = path === '.grossness' ? 0.02 : 1e-3;
  if (typeof a === 'number') return assert(Math.abs(a - b) <= slack, `${path}: ${a} then ${b}`);
  if (a === null || typeof a !== 'object') return assert.equal(b, a, path);
  assert.deepEqual(Object.keys(b), Object.keys(a), path);
  for (const key of Object.keys(a)) same(a[key], b[key], `${path}.${key}`);
}
async function open(url = h.page.url()) {
  await h.page.goto(url);
  await h.page.waitForFunction(() => window.__game?.ready);
  await g((game) => game.ready.then(() => null));
}
const reload = async () => {
  await h.page.reload();
  await h.page.waitForFunction(() => window.__game?.ready);
  await g((game) => game.ready.then(() => null));
};
/** Read, or with `change` rewrite, the records behind the game's back. */
const records = (change = null) =>
  g(async (_, change) => {
    const wait = (r) => new Promise((yes, no) => ((r.onsuccess = () => yes(r.result)), (r.onerror = () => no(r.error))));
    const db = await wait(indexedDB.open('ttg'));
    const table = db.transaction('state', 'readwrite').objectStore('state');
    const list = await wait(table.getAll());
    if (change) for (const record of list) await wait(table.put({ ...record, ...change[record.key] }));
    db.close();
    return Object.fromEntries(list.map((r) => [r.key, r]));
  }, change);
/** Put records in place of the game's, with the game unable to write over them on its way out. */
const plant = async (change) => {
  await g((game) => game.store.save().then(() => (IDBDatabase.prototype.transaction = new Proxy(IDBDatabase.prototype.transaction, { apply: (f, self, args) => (args[2] ? (() => { throw new Error('planted'); })() : f.apply(self, args)) }), null)));
  return records(change);
};

const start = await desk();

try {
  await check('starting stores the game state only, no setting', async () => {
    await g((game) => game.store.save().then(() => null));
    assert.deepEqual(Object.keys(await records()).sort(), ['game', 'gotchii', 'objects', 'pane', 'plant', 'tufts']);
    assert.equal(await g(() => localStorage.getItem('ttg:settings')), null);
  });

  let changed;
  await check('everything changed comes back after a reload', async () => {
    await g((game) => {
      const { objects, gotchii, scenes, time } = game;
      gotchii.setCare({ hunger: 0.31, dirt: 0.62, tangle: 0.43, fatigue: 0.74, wet: 0.55 });
      const spots = { sponge: [20, 9, 3], basin: [18, 12, -12], towel: [-25, 9, 8], brush: [-12, 9, -18], spoon: [-30, 9, -4], bowl: [-14, 9, 4], jar: [4, 9, 12] };
      for (const [i, [id, at]] of Object.entries(spots).entries()) {
        const it = objects.get(id);
        it.object3D.position.fromArray(at);
        it.object3D.quaternion.setFromAxisAngle({ x: 0, y: 1, z: 0 }, 0.4 + i * 0.7);
        it.onRelease({ sides: ['right'] });
      }
      game.link.control('set', 'Sponge is Wet, has Water 2. Spoon is Loaded.');
      gotchii.flip(true);
      scenes.setLamp(false);
      game.sound.radio.set(true);
      game.sound.radio.setDial(0.5);
      game.sound.radio.setVolume(0.8);
      const him = game.interactables.get('gotchii');
      him.onRelease({ spot: game.placement.find(him, { x: 8, z: -20 }) });
      time.advance(4);
    });
    changed = await desk();
    assert(changed.flipped && changed.asleep && !changed.lamp && changed.things.sponge.flags.wet && changed.things.spoon.flags.loaded, JSON.stringify(changed));
    for (const id of TOOLS) assert(Math.hypot(...changed.things[id].at.map((v, i) => v - start.things[id].at[i])) > 3, `${id} moved`);
    await h.shot('store-before');
    // Straight away: what the page writes on its way out is enough.
    await reload();
    same(changed, await desk());
    await h.shot('store-after');
  });

  await check('time away does not pass for him', async () => {
    await records();
    await new Promise((r) => setTimeout(r, 1500));
    await reload();
    same(changed, await desk());
    // (A setting: no start anew brings it back.)
    await g((game) => (game.sound.radio.setVolume(0.6), null));
  });

  await check('saved by itself within a second or so, without leaving the page', async () => {
    await g((game) => game.gotchii.setCare({ hunger: 0.11 }));
    await new Promise((r) => setTimeout(r, 1600));
    assert(JSON.stringify((await records()).game.data).includes('Gotchii has Hunger 0.11.'), 'in the game; his own record has none of his numbers');
    assert(!('care' in (await records()).gotchii.data));
  });

  await check('a held thing is found lying on the table, and saving does not take it out of the hand', async () => {
    const held = await g(async (game) => {
      game.objects.reset();
      game.gotchii.reset();
      game.time.advance(3);
      game.debug.click('basin');
      game.time.advance(0.6);
      game.debug.moveTo([12, 0, 4]);
      game.time.advance(0.8);
      await game.store.save();
      game.time.advance(0.1);
      const basin = game.objects.get('basin');
      return { holding: game.state().controls.holding, at: basin.object3D.position.toArray(), place: game.placement.find(basin, basin.object3D.position) };
    });
    assert.deepEqual(held.holding, { left: 'basin', right: 'basin' });
    await reload();
    const s = await desk();
    assert.deepEqual(await g((game) => [game.state().controls.holding, game.controls.forced]), [{ left: null, right: null }, null]);
    assert(held.at[1] > 5 && Math.abs(s.things.basin.at[1] - 3.5) < 1e-6, JSON.stringify([held.at, s.things.basin.at]));
    // On the free place nearest to the hands.
    assert(Math.hypot(s.things.basin.at[0] - held.place.x, s.things.basin.at[2] - held.place.z) < 1e-3, JSON.stringify([held.at, s.things.basin.at]));

    // Gotchii, turned inside-out in the hands, saved in the middle of the turn.
    await g((game) => {
      game.objects.reset();
      game.controls.setMode('both');
      game.debug.click('gotchii');
      game.time.advance(0.6);
      game.controls.action();
      game.time.advance(0.7);
    });
    await reload();
    const he = await g((game) => (game.time.advance(1.5), game.gotchii.state()));
    assert(he.flipped && he.asleep && he.heldBy.length === 0 && Math.abs(he.position[1] - 6) < 0.05, JSON.stringify(he));
    await g((game) => (game.controls.setMode('right'), null));
    await h.shot('store-held');
  });

  await check('what Toma holds is in his hand again, as wet as it was; a record from before, with the flags in it, is read for the places alone', async () => {
    await g((game) => {
      game.objects.reset();
      game.gotchii.reset();
      game.time.advance(3);
      game.debug.click('sponge');
      game.time.advance(0.8);
      game.link.control('set', 'Sponge is Wet, has Water 3.');
      game.time.advance(0.2);
    });
    const found = () => g((game) => [game.state().controls.holding, game.objects.get('sponge').flags.wet, game.objects.get('sponge').charge, game.objects.get('spoon').flags.loaded, game.objects.get('spoon').spot?.x]);
    await reload();
    assert.deepEqual((await found()).slice(0, 4), [{ left: null, right: 'sponge' }, true, 0.75, false]);
    assert.doesNotMatch(JSON.stringify((await records()).objects.data), /flags|charge/);
    const { data } = (await records()).objects;
    await plant({ objects: { data: { ...data, spoon: { spot: [20, 8, 0], flags: { loaded: true }, charge: 1 } } } });
    await reload();
    const [holding, wet, water, full, x] = await found();
    assert.deepEqual([holding, wet, water, full], [{ left: null, right: 'sponge' }, true, 0.75, false]);
    assert(Math.abs(x - 20) < 1, `${x}`);
  });

  const broken = {
    'no data': { gotchii: { data: null }, objects: { data: undefined }, scene: { data: 7 }, game: { data: 7 } },
    'wrong numbers': { gotchii: { data: { care: { hunger: 'x' }, wet: NaN } }, objects: { data: { bowl: { spot: ['a', 1, 2], flags: {}, charge: 0 } } }, scene: { data: { id: 'attic' } }, game: { data: { format: 9 } } },
    'another version': { gotchii: { version: 0 }, objects: { version: 99 }, scene: { version: 'x' }, game: { version: 0 } },
  };
  for (const [name, change] of Object.entries(broken)) {
    await check(`broken records (${name}): a clean start`, async () => {
      await g((game) => {
        game.gotchii.setCare({ dirt: 0.9 });
        game.objects.get('bowl').object3D.position.set(0, 2.6, 10);
        game.scenes.setLamp(true);
        game.sound.radio.set(true);
      });
      await plant(change);
      await reload();
      same({ ...start, lamp: true }, await desk());
      assert.deepEqual([await g((game) => [game.debug.errors, Object.values(game.loaded)]), h.errors], [[[], Array(8).fill('real')], []]);
    });
  }

  await check('fresh=1 starts anew, once', async () => {
    await g((game) => (game.gotchii.setCare({ dirt: 0.9 }), null));
    const url = new URL(h.page.url());
    url.searchParams.set('fresh', '1');
    await open(url.href);
    same(start, await desk());
    assert(!h.page.url().includes('fresh') && h.page.url().includes('paused=1'), h.page.url());
    await g((game) => (game.gotchii.setCare({ dirt: 0.4 }), null));
    await reload();
    assert.equal((await desk()).care.dirt, 0.4);
  });

  // Saves as the 3D wrote them while it still had a game of its own (lib/old-saves.json, taken from that release): hungry, dirty, the lamp out by its
  // setting, the radio on; the one at twenty past nine in the morning, the other with the bedtime story under way.
  const before = JSON.parse(await Bun.file(new URL('./lib/old-saves.json', import.meta.url)).text());
  /** The page as such a save left it, opened with this release: in the room, or in the told view first, which then makes the game of it. */
  const openOld = async ({ settings, records: left }, isTold = false) => {
    await g((game) => game.store.save().then(() => (IDBDatabase.prototype.transaction = new Proxy(IDBDatabase.prototype.transaction, { apply: (f, self, args) => (args[2] ? (() => { throw new Error('planted'); })() : f.apply(self, args)) }), null)));
    await g(async (_, { settings, left }) => {
      const wait = (r) => new Promise((yes, no) => ((r.onsuccess = () => yes(r.result)), (r.onerror = () => no(r.error))));
      const db = await wait(indexedDB.open('ttg'));
      const table = db.transaction('state', 'readwrite').objectStore('state');
      await wait(table.clear());
      for (const record of left) await wait(table.put(record));
      db.close();
      localStorage.setItem('ttg:settings', settings);
    }, { settings, left });
    const { origin } = new URL(h.page.url());
    if (isTold) {
      await h.page.goto(`${origin}/?paused=1&view=told`);
      await h.page.waitForFunction(() => window.__ttg?.ready);
      const facts = await h.page.evaluate(() => window.__ttg.ready.then(() => [...window.__ttg.link.state.facts]));
      assert.deepEqual(['Gotchii has Hunger 0.8.', 'Clock has Hour 9.', 'Radio is On.', 'Lamp is On.'].map((fact) => facts.includes(fact)), [true, true, true, false]);
    }
    await open(`${origin}/?paused=1`);
  };
  const found = () => g((game) => {
    const { care } = game.gotchii;
    return { him: [care.hunger, care.dirt, care.tangle, care.fatigue].map((x) => Math.round(x * 100) / 100), lamp: game.scenes.lampOn, radio: game.sound.radio.on, facts: [...game.link.state.facts], errors: game.debug.errors, settings: localStorage.getItem('ttg:settings') };
  });
  for (const [name, isTold] of [['the room', false], ['the told view, then the room', true]]) {
    await check(`a save from before the views were one game, opened in ${name}: he, the time, the lamp and the radio are as they were`, async () => {
      await openOld(before.plain, isTold);
      for (const again of [false, true]) {
        if (again) await reload();
        const s = await found();
        assert.deepEqual([s.him, s.lamp, s.radio, s.errors], [[0.8, 0.62, 0.43, 0.34], false, true, []]);
        assert.deepEqual(['Gotchii has Hunger 0.8.', 'Gotchii has Dirt 0.62.', 'Clock has Hour 9.', 'Radio is On.', 'Lamp is On.'].map((fact) => s.facts.includes(fact)), [true, true, true, true, false]);
        assert.equal(await g((game) => game.clock.period()), 'morning');
        assert.equal(JSON.parse(s.settings ?? '{}').lamp, undefined, 'the lamp is no setting any more');
      }
    });
  }
  await check('the radio of such a save: its dial is a station of the game, how loud it was a setting, once', async () => {
    const records = before.plain.records.map((record) => (record.key === 'radio' ? { ...record, data: { on: true, dial: 0.47, volume: 0.8 } } : record));
    const radio = () => g((game) => [game.state().radio, game.link.state.facts.filter((fact) => fact.startsWith('Radio has')), game.debug.errors]);
    for (const isTold of [false, true]) {
      await openOld({ ...before.plain, records }, isTold);
      assert.deepEqual(await radio(), [{ on: true, station: 'bossa', dial: 0.5, volume: 0.8 }, ['Radio has Station "bossa".'], []]);
      await g((game) => (game.sound.radio.setVolume(0.3), game.sound.radio.tune('funk'), null));
      await reload();
      assert.deepEqual((await radio())[0], { on: true, station: 'funk', dial: 0.7, volume: 0.3 });
      await g((game) => (game.sound.radio.setVolume(0.6), null));
    }
  });
  await check('of a save that had the game already, and the dial still beside it: the same, once', async () => {
    const radio = () => g((game) => [game.state().radio, game.debug.errors]);
    await g((game) => (game.sound.radio.reset(), game.store.save().then(() => null)));
    const { settings, records } = await g(async () => {
      const wait = (r) => new Promise((yes, no) => ((r.onsuccess = () => yes(r.result)), (r.onerror = () => no(r.error))));
      const db = await wait(indexedDB.open('ttg'));
      const records = await wait(db.transaction('state').objectStore('state').getAll());
      db.close();
      const { radiovolume, ...others } = JSON.parse(localStorage.getItem('ttg:settings') ?? '{}');
      return { settings: JSON.stringify(others), records };
    });
    assert(records.some(({ key }) => key === 'game'));
    await openOld({ settings, records: [...records.filter(({ key }) => key !== 'radio'), { ...before.plain.records.find(({ key }) => key === 'radio'), data: { on: false, dial: 0.72, volume: 0.4 } }] });
    assert.deepEqual(await radio(), [{ on: false, station: 'funk', dial: 0.7, volume: 0.4 }, []]);
    await g((game) => (game.sound.radio.tune('rock'), null));
    await reload();
    assert.deepEqual((await radio())[0], { on: false, station: 'rock', dial: 0.3, volume: 0.4 });
    await g((game) => (game.sound.radio.setVolume(0.6), null));
  });
  await check('a save from when only the room in 3D knew what he wore, his ink and his warmth: he has all of it, once, over two reloads', async () => {
    const all = await g(async (game) => {
      await game.store.save();
      const wait = (r) => new Promise((yes, no) => ((r.onsuccess = () => yes(r.result)), (r.onerror = () => no(r.error))));
      const db = await wait(indexedDB.open('ttg'));
      const records = await wait(db.transaction('state').objectStore('state').getAll());
      db.close();
      return records;
    });
    const of = (id) => structuredClone(all.find(({ key }) => key === id));
    const [game, gotchii, objects] = ['game', 'gotchii', 'objects'].map(of);
    for (const part of ['ink', 'owns']) delete game.data[part];
    const marks = [52529, 28280052329, 61048053229];
    Object.assign(gotchii.data, { heat: 0.7, ink: marks });
    objects.data.hat = { spot: [2, 3, 0], slot: 'gotchii.eyes', own: { holed: true }, carried: true };
    objects.data.elsewhere = { ...objects.data.elsewhere, mirror: { ...objects.data.elsewhere?.mirror, sock: { spot: [16, 6, 0] } } };
    await openOld({ settings: '{}', records: [...all.filter(({ key }) => !['game', 'gotchii', 'objects'].includes(key)), game, gotchii, objects] });
    const seen = () => g((game) => ({ hat: game.objects.get('hat')?.slot, cut: game.objects.get('hat')?.cutOpen, blind: game.gotchii.blind, ink: game.gotchii.ink > 1, marks: game.link.state.ink, heat: game.gotchii.heat > 0.4, facts: ['Hat is on Gotchii.', 'Hat is Pulled Down.', 'Hat is Cut.', 'Sock is on Mirror.', 'Gotchii is Drawn On.'].filter((fact) => game.link.state.facts.includes(fact)).length, errors: game.debug.errors }));
    const first = await seen();
    assert.deepEqual(first, { hat: 'gotchii.eyes', cut: true, blind: false, ink: true, marks, heat: true, facts: 5, errors: [] });
    await reload();
    assert.deepEqual(await seen(), first);
    await g((game) => (game.reset.gotchii(), null));
    await g((game) => game.link.do('Toma takes Hat.').then(() => null));
    await reload();
    const last = await seen();
    assert.deepEqual([last.hat, last.cut, last.ink, last.heat, last.errors], [null, true, false, false, []]);
    await g((game) => (game.controls.drop('all'), game.reset.scene(), null));
  });
  await check('a save from before with a story under way: the story is there and its act begins anew, at the time it stood still at', async () => {
    await openOld(before.story);
    const s = await found();
    assert.deepEqual([s.him, s.lamp, s.radio, s.errors], [[0.8, 0.62, 0.43, 0.34], false, true, []]);
    // Of the act itself nothing is taken over (docs/VIEWS.md part 4.6).
    assert.deepEqual(await g((game) => [game.story.act().phase, game.link.state.lines.map(({ name }) => name)]), ['open', ['Good Night']]);
    assert.deepEqual(await g((game) => [game.clock.now().getHours(), game.clock.now().getMinutes(), game.link.state.time.hour, game.link.state.time.minute]), [22, 30, 22, 30]);
  });

  // Where he was: a record of the 3D's own (`scene`) before release W1, and in what the 3D had said to the game.
  const isAt = async (id, place) => {
    const [heading, him, facts, errors] = await g((game) => [[game.scenes.heading, game.scenes.current.id], (({ x, z }, [left, , front]) => Math.round(Math.hypot(x - left, z - front)))(game.interactables.get('gotchii').object3D.position, game.scenes.current.spawns.gotchii), game.link.state.facts.filter((fact) => /^(Toma is|Gotchii is on)/.test(fact)), game.debug.errors]);
    assert(him < 6, `he is ${him} from his spot of the place`);
    assert.deepEqual([heading, facts, errors, h.errors], [[id, id], [`Gotchii is on ${place}.`, `Toma is at ${place}.`], [], []]);
  };
  await check('a save from before the views were one game, left at the window: there again, and in the told view first as well', async () => {
    const records = before.plain.records.map((record) => (record.key === 'scene' ? { ...record, data: { id: 'window' } } : record));
    for (const isTold of [false, true]) {
      await openOld({ ...before.plain, records }, isTold);
      await isAt('window', 'Window');
      await reload();
      await isAt('window', 'Window');
    }
  });
  await check('a save from before places were the game\'s, left at the bed: there again, and nothing of it is refused', async () => {
    await openOld(before.plain);
    await g((game) => (game.scenes.goTo('bed'), game.time.advance(1.5), game.store.save()).then(() => null));
    const records = await g(async () => {
      const wait = (r) => new Promise((yes, no) => ((r.onsuccess = () => yes(r.result)), (r.onerror = () => no(r.error))));
      const db = await wait(indexedDB.open('ttg'));
      const all = await wait(db.transaction('state').objectStore('state').getAll());
      db.close();
      return all;
    });
    const the = (key) => records.find((record) => record.key === key).data;
    delete the('gotchii').at;
    records.push({ key: 'scene', version: 1, data: { id: 'bed' } }, { key: 'three', version: 1, data: { said: ['Toma is at Bed.', 'Gotchii is on Bed.'] } });
    const warnings = [];
    h.page.on('console', (message) => message.type() === 'warning' && warnings.push(message.text()));
    await openOld({ settings: '{}', records });
    await isAt('bed', 'Bed');
    await g((game) => (game.time.advance(2), null));
    await isAt('bed', 'Bed');
    assert.deepEqual(warnings.filter((text) => text.startsWith('[ttg]')), []);
    await reload();
    await isAt('bed', 'Bed');
  });

  await check('without a database the game starts and plays', async () => {
    await h.page.addInitScript(() => {
      if (sessionStorage.getItem('nodb')) IDBFactory.prototype.open = () => { throw new DOMException('no', 'SecurityError'); };
    });
    await g(() => sessionStorage.setItem('nodb', '1'));
    await reload();
    same(start, await desk());
    await g((game) => (game.time.advance(0.5), game.store.save()).then(() => null));
    assert.deepEqual([await g((game) => game.debug.errors), h.errors], [[], []]);
  });
} finally {
  await h.close();
}
console.log('check-store ok');
