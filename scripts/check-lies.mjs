#!/usr/bin/env bun
/**
 * One list of where things lie (docs/VIEWS.md part 6.5), with real hands: what is put down in the pixel 3D lies on the same squares in the view from above, and the other way round, loaded anew and
 * side by side; what lies in the basin is in it for both; and a save of before, with a full desk, is taken over: everything is there, on squares of its own. (The list itself: check-core; the squares: check-view-top pure.)
 * → shots/lies-*.png. One size: bun scripts/check-lies.mjs [wide | upright]
 */
import assert from 'node:assert/strict';
import { act } from './lib/drive.mjs';
import { launch } from './lib/harness.mjs';
import { installOverlap } from './lib/overlap.mjs';

const asked = process.argv[2];
const ok = (what, note) => console.log(`ok  ${what}${note ? `  ${JSON.stringify(note)}` : ''}`);
/** A thing in the 3D, lying where the hand that holds it lets go over a point of the table. */
const install = (game) => {
  const { debug, time } = game;
  window.tap = (target, settle = 1.4) => {
    debug.moveTo(target);
    time.advance(0.35);
    const { x, y } = debug.screenOf(target);
    debug.pointer('down', x, y);
    time.advance(0.1);
    debug.pointer('up', x, y);
    time.advance(settle);
  };
};
const CM = 3.8;

for (const [form, size] of [['wide', [1280, 800]], ['upright', [390, 844]]]) {
  if (asked && asked !== form) continue;
  const tag = size.join('x');
  const h = await launch({ query: 'fresh=1&mode=right&footsteps=0&fast=1', size });
  const { origin } = new URL(h.page.url());
  const open = async (view) => {
    await h.page.goto(`${origin}/?view=${view}&mode=right&footsteps=0&fast=1&paused=1`);
    await h.page.waitForFunction((id) => window.__ttg?.ready && window.__ttg.ids?.join() === id, view);
    await h.ttg((ttg) => ttg.ready.then(() => null));
    if (view === '3d') {
      await h.game((game) => game.ready.then(() => null));
      await h.game(installOverlap);
      await h.game(install);
    }
  };
  const room = () => h.game((game) => (game.time.advance(0.1), {
    faults: solid.faults(),
    slots: Object.fromEntries(game.objects.list.filter((it) => it.slot).map((it) => [it.id, it.slot])),
    at: Object.fromEntries(game.objects.list.filter((it) => it.spot).map((it) => [it.id, [it.spot.x, it.spot.z].map((n) => Math.round(n * 100) / 100 + 0)])),
    lies: game.link.state.lies, isIn: game.link.state.facts.includes('Sponge is in Basin.'), errors: game.debug.errors,
  }));
  /** The middle of what lies on squares of its own in the view from above, cm, as the 3D counts them. */
  const above = async () => {
    const { spots, sizes, lies, here } = await h.ttg(async (ttg) => {
      const { squaresOf, homeOf } = await import('/src/views/top/grid.js');
      const now = ttg.views[0].now();
      return { spots: now.spots, sizes: Object.fromEntries(Object.entries(now.spots).map(([thing, { quarter = 0 }]) => [thing, squaresOf(thing, quarter)])), lies: ttg.link.state.lies, here: homeOf(now.layout.form, 'Desk', 'Gotchii') };
    });
    const his = form === 'wide' ? -2 : -5.8;
    return { spots, lies, at: Object.fromEntries(Object.entries(spots).filter(([, { c }]) => c !== undefined).map(([thing, { c, r }]) => [thing, [(c + sizes[thing][0] / 2 - here[0] - 2) * CM, (r + sizes[thing][1] / 2 - here[1] - 2) * CM + his].map((n) => Math.round(n * 100) / 100 + 0)])) };
  };
  try {
    await open('3d');
    // The brush to another place, the sponge into the water; the towel stays where it is.
    const put = await h.game((game, at) => {
      tap('brush');
      tap(at);
      tap('sponge');
      tap('basin');
      tap('basin');
      return game.state().controls.holding;
    }, form === 'wide' ? [22, 0, 3] : [-9, 0, 12]);
    assert.deepEqual(put, { left: null, right: null });
    const first = await room();
    assert.deepEqual([first.faults, first.errors, first.slots.sponge, Object.keys(first.lies).sort()], [[], [], 'basin.water', ['Brush', 'Sponge']], JSON.stringify(first));
    assert(first.isIn);
    assert.deepEqual(first.lies.Brush.at.slice(0, 2), first.at.brush);
    await h.game((game) => game.store.save());
    await h.shot(`lies-3d-${size[0]}`);

    await open('top');
    const second = await above();
    assert.deepEqual([second.at.Brush, second.spots.Sponge], [first.at.brush, { slot: 'basin.water' }], JSON.stringify(second.spots));
    assert.deepEqual(second.lies, first.lies, 'looking changes nothing');
    await h.shot(`lies-top-${size[0]}`);
    // The towel is put elsewhere from above, and the sponge onto the table.
    for (const sentence of ['Toma takes Towel.', 'Toma puts Towel on Desk.', 'Toma takes Sponge.', 'Toma puts Sponge on Desk.']) await act(h, 'top', sentence);
    const third = await above();
    assert.deepEqual(third.at.Brush, first.at.brush);
    assert(!(await h.ttg((ttg) => ttg.link.state.facts.includes('Sponge is in Basin.'))) && third.lies.Towel && third.lies.Sponge);
    await h.ttg((ttg) => ttg.own.store.save());

    await open('3d');
    const fourth = await room();
    await h.shot(`lies-3d-after-${size[0]}`);
    assert.deepEqual([fourth.faults, fourth.errors, fourth.slots.sponge], [[], [], undefined], JSON.stringify(fourth));
    // The basin belongs elsewhere there, and on a phone the picture ends sooner: then it is next to it.
    for (const thing of ['Towel', 'Brush', 'Sponge']) {
      const [here, there] = [fourth.at[thing.toLowerCase()], third.at[thing]];
      assert(Math.hypot(here[0] - there[0], here[1] - there[1]) < (form === 'wide' || thing === 'Brush' ? 0.1 : 24), `${thing} lies elsewhere: ${JSON.stringify([fourth.at, fourth.lies])}`);
    }
    assert.deepEqual(fourth.lies, third.lies);
    ok(`${tag}: put down in one view it lies on the same squares in the other; what is in the basin is in it`, third.lies);

    // From before: a full desk, some of it from elsewhere, the sponge in the water, and no list; and one of the view from above.
    await h.game(async (game) => {
      await game.link.control('set', 'Pillow is on Desk. Hat is on Desk. Ball is on Desk.');
      game.time.advance(1);
      await game.store.save();
      IDBDatabase.prototype.transaction = new Proxy(IDBDatabase.prototype.transaction, { apply: (f, self, args) => (args[2] ? (() => { throw new Error('planted'); })() : f.apply(self, args)) });
      return null;
    });
    const spots = form === 'wide'
      ? { basin: [20.9, -0.1, 0], sponge: [20.9, -0.1, 0, 'basin.water'], bowl: [-19, -13.4, 0], towel: [-26.6, 7.5, 0], brush: [-1.9, 13.2, 0], spoon: [-22.8, 13.2, 0], pillow: [19, -17.2, 0], hat: [-13.3, 1.8, 0], ball: [26.6, 13.2, 0] }
      : { basin: [9.5, -19.1, 0], sponge: [9.5, -19.1, 0, 'basin.water'], bowl: [-7.6, 9.4, 0], towel: [-9.5, -18, 0], brush: [30, 13.2, 0], spoon: [-28, 13.2, 0], pillow: [22, -4, 0], hat: [-25, 1.8, 0], ball: [30, -15, 0] };
    await h.page.evaluate(async (spots) => {
      const wait = (r) => new Promise((yes, no) => ((r.onsuccess = () => yes(r.result)), (r.onerror = () => no(r.error))));
      const db = await wait(indexedDB.open('ttg'));
      const table = db.transaction('state', 'readwrite').objectStore('state');
      const game = await wait(table.get('game'));
      delete game.data.lies;
      await wait(table.put(game));
      const data = Object.fromEntries(Object.entries(spots).map(([id, [x, z, yaw, slot]]) => [id, { spot: [x, z, yaw], ...(slot && { slot }), ...(['pillow', 'hat', 'ball'].includes(id) && { carried: true }) }]));
      await wait(table.put({ key: 'objects', version: 1, data: { ...data, at: 'desk' } }));
      db.close();
    }, spots);
    const all = ['ball', 'basin', 'bowl', 'brush', 'hat', 'jar', 'pillow', 'spoon', 'sponge', 'towel'];
    await open('top');
    const old = await above();
    assert.deepEqual(Object.keys(old.spots).map((thing) => thing.toLowerCase()).filter((id) => all.includes(id)).sort(), [...all].sort(), 'something is lost');
    assert.deepEqual(old.spots.Sponge, { slot: 'basin.water' });
    assert(!Object.values(old.spots).some(({ band }) => band !== undefined), 'no room');
    await h.shot(`lies-old-top-${size[0]}`);
    await h.ttg((ttg) => ttg.own.store.save());
    await open('3d');
    const room3 = await room();
    assert.deepEqual([room3.faults, room3.errors, room3.slots.sponge], [[], [], 'basin.water'], JSON.stringify(room3));
    assert.deepEqual([...Object.keys(room3.at), ...Object.keys(room3.slots)].sort(), [...all].sort(), 'something is lost');
    if (form === 'wide') for (const id of ['basin', 'bowl', 'brush', 'pillow']) assert.deepEqual(room3.at[id], spots[id].slice(0, 2), `${id} was elsewhere`);
    assert.deepEqual(room3.lies, old.lies);
    await h.shot(`lies-old-3d-${size[0]}`);
    ok(`${tag}: a full desk of before is found in both, nothing on another thing`, room3.at);

    // Side by side: what is put down in the one goes there in the other at once.
    if (form === 'wide') {
      await open('top,3d');
      await h.ttg((ttg) => ttg.link.control('reset', 'scene').then(() => null));
      await act(h, 'top', 'Toma takes Towel.');
      await act(h, 'top', 'Toma puts Towel on Desk.');
      const pane = h.page.frames().find((frame) => /view=3d/.test(frame.url()) && frame !== h.page.mainFrame());
      const both = await pane.evaluate(() => {
        window.__game.time.advance(2);
        const { spot } = window.__game.objects.get('towel');
        return [[spot.x, spot.z], window.__game.link.state.lies.Towel.at.slice(0, 2)];
      });
      // The narrow picture of a pane ends one square before it: next to it is as near as it can be.
      assert(Math.hypot(both[0][0] - both[1][0], both[0][1] - both[1][1]) < 4, JSON.stringify(both));
      ok(`${tag}: beside the 3D`, both[0]);
    }
  } finally {
    await h.close();
  }
}
console.log('lies ok');
