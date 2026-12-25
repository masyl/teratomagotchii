#!/usr/bin/env bun
/**
 * Guided placement (ARCHITECTURE §8.1), every package real, at both sizes: every thing dropped on every other one ends
 * beside it, whatever is let go wherever; without room the hand refuses. Overlaps are measured on the meshes.
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { installOverlap } from './lib/overlap.mjs';

const passed = (what, note) => console.log(`ok  ${what}${note ? `  ${JSON.stringify(note)}` : ''}`);
const install = (game) => {
  const { debug, time } = game;
  window.put = {
    fresh(mode = 'right') {
      game.controls.drop('all', { force: true });
      game.controls.setMode(mode);
      game.gotchii.reset();
      game.objects.reset();
      debug.moveTo([4, 0, 10]);
      time.advance(0.8);
    },
    tap(target, settle = 0.9) {
      debug.moveTo(target);
      time.advance(0.35);
      const { x, y } = debug.screenOf(target);
      debug.pointer('down', x, y);
      time.advance(0.1);
      debug.pointer('up', x, y);
      time.advance(settle);
    },
    /** A point of `id` that the pointer finds, and still does 4 px beside it: its middle, unless something before it covers that. */
    seen(id) {
      const it = game.interactables.get(id);
      const middle = debug.screenOf(id);
      for (let r = 0; r < 60; r += 3) for (let a = 0; a < 12; a++) {
        const [x, y] = [middle.x + r * Math.cos(a / 2), middle.y + r * Math.sin(a / 2)];
        const at = (dx, dy) => game.interactables.pick(game.pointer.ray(((x + dx) / innerWidth) * 2 - 1, 1 - ((y + dy) / innerHeight) * 2));
        const hit = at(0, 0);
        if ([hit, at(4, 0), at(-4, 0), at(0, 4), at(0, -4)].every((h) => h?.it === it)) return hit.point.toArray();
      }
      return id;
    },
    holding: () => game.state().controls.holding,
  };
};

async function suite(size) {
  const tag = size.join('x');
  const suffix = size[0] < 500 ? `-${tag}` : '';
  const h = await launch({ query: 'footsteps=0', size });
  try {
    await h.game(installOverlap);
    await h.game(install);
    const layout = await h.game((game) => {
      put.fresh();
      const home = Object.entries(game.scenes.current.spawns).filter(([id]) => !game.scenes.current.seats[id]).map(([id, [x, , z]]) => { const p = game.interactables.get(id).object3D.position; return [id, Math.hypot(p.x - x, p.z - z)]; });
      const bare = game.interactables.list().filter((it) => it.kind !== 'fixture' && !it.footprint).map((it) => it.id);
      return { faults: solid.faults(), home, bare, squares: game.placement.state(), spoon: game.objects.get('spoon').slot };
    });
    assert.deepEqual([layout.faults, layout.bare], [[], []]);
    assert(layout.home.every(([, d]) => d < 0.01), JSON.stringify(layout.home));
    for (const id of ['lamp', 'radio', 'books', 'gotchii', 'sponge', 'basin', 'towel', 'brush', 'spoon', 'bowl', 'jar']) assert(suffix && id === 'spoon' ? !layout.squares.taken[id] && layout.spoon === 'bowl.rim' : layout.squares.taken[id] > 0, `${id} has squares`);
    passed(`${tag}: the first layout: each thing at its place, on its own squares`, layout.squares);

    // Every thing on every other one, with a click, and on the free table.
    const drops = await h.game((game) => {
      const out = { faults: [], drops: 0, kept: [] };
      const works = { sponge: ['basin', 'gotchii'], spoon: ['bowl', 'gotchii'], towel: ['gotchii'], brush: ['gotchii'] };
      for (const id of solid.ids()) for (const on of solid.ids()) {
        if (on === id) continue;
        put.fresh(id === 'gotchii' ? 'both' : 'right');
        put.tap(id);
        if (put.holding().right !== id) { out.faults.push(`${id} was not taken`); continue; }
        // The spoon that lies across the bowl is in the hand with it.
        if (game.interactables.get(on).slot?.startsWith(`${id}.`)) continue;
        put.tap(on);
        if (works[id]?.includes(on)) { out.kept.push(`${id}/${on}`); if (put.holding().right) game.controls.drop('all'); game.time.advance(1); }
        if (put.holding().right) out.faults.push(`${id} on ${on}: still in the hand`);
        out.drops++;
        out.faults.push(...solid.faults().map((f) => `${id} on ${on}: ${f}`));
      }
      return out;
    });
    assert.deepEqual(drops.faults, []);
    assert.equal(drops.drops, suffix ? 55 : 56);
    passed(`${tag}: every thing dropped on every other one ends beside it`, { drops: drops.drops });

    // One after the other, wherever, without putting anything back.
    const crowd = await h.game((game) => {
      const out = { faults: [], drops: 0, far: 0 };
      let seed = 7;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      put.fresh();
      for (let i = 0; i < 70; i++) {
        const ids = solid.ids();
        const id = ids[Math.floor(rnd() * ids.length)];
        game.controls.setMode(id === 'gotchii' ? 'both' : rnd() < 0.5 ? 'left' : 'right');
        const it = game.interactables.get(id);
        put.tap(put.seen(id));
        if (!it.heldBy.length) { out.faults.push(`${i}: ${id} was not taken (${JSON.stringify(put.holding())})`); game.controls.drop('all'); game.time.advance(1); continue; }
        const x = innerWidth * (0.08 + 0.84 * rnd());
        const y = innerHeight * (0.3 + 0.62 * rnd());
        game.debug.pointer('move', x, y);
        game.time.advance(0.3);
        if (rnd() < 0.6) { game.debug.pointer('down', x, y); game.time.advance(0.1); game.debug.pointer('up', x, y); game.time.advance(0.9); }
        game.controls.drop('all');
        game.time.advance(0.9);
        if (it.heldBy.length) out.faults.push(`${i}: ${id} was not let go`);
        out.drops++;
        out.faults.push(...solid.faults().map((f) => `${i} ${id}: ${f}`));
      }
      return out;
    });
    await h.shot(`placement-crowd${suffix}`);
    assert.deepEqual(crowd.faults, []);
    passed(`${tag}: 70 drops in a row, anywhere`, { drops: crowd.drops });

    // No room: the hand keeps it and shakes.
    const full = await h.game((game) => {
      const V = game.camera.position.constructor;
      const refusals = [];
      game.events.on('refuse', (e) => refusals.push(e));
      put.fresh();
      put.tap('sponge');
      game.interactables.add({ id: 'block', kind: 'fixture', footprint: { half: [60, 60] }, object3D: game.scenes.current.group, pickRadius: 0, pickCenter: (t) => t.set(0, -500, 0), grab: null, touch: null });
      game.debug.moveTo([4, 0, 10]);
      game.time.advance(0.6);
      const { x, y } = game.debug.screenOf([4, 0, 10]);
      const still = game.hands.right.markerWorld('palm_center', new V());
      game.debug.pointer('down', x, y);
      let moved = 0;
      for (let i = 0; i < 20; i++) { game.time.advance(1 / 60); moved = Math.max(moved, game.hands.right.markerWorld('palm_center', new V()).distanceTo(still)); }
      game.debug.pointer('up', x, y);
      game.time.advance(0.6);
      const click = [put.holding().right, refusals.length, refusals[0]];
      game.controls.drop('all');
      game.time.advance(0.6);
      const key = [put.holding().right, refusals.length];
      const landing = game.controls.landing('right');
      game.interactables.remove('block');
      put.tap([4, 0, 10]);
      return { click, key, moved, landing, after: put.holding().right, faults: solid.faults() };
    });
    assert.deepEqual([full.click, full.key, full.landing], [['sponge', 1, { id: 'sponge', side: 'right', why: 'full' }], ['sponge', 2], null]);
    assert(full.moved > 0.7, `the hand shakes: ${full.moved}`);
    assert.deepEqual([full.after, full.faults], [null, []]);
    passed(`${tag}: without room the hand keeps it and shakes`, { moved: +full.moved.toFixed(2) });

    // Resets: Gotchii on somebody's place, and somebody on his.
    const resets = await h.game((game) => {
      const home = () => Object.entries(game.scenes.current.spawns).filter(([id, [x, , z]]) => { const seat = game.scenes.current.seats[id]; if (seat) return game.interactables.get(id).slot !== seat; const p = game.interactables.get(id).object3D.position; return Math.hypot(p.x - x, p.z - z) > 0.01; }).map(([id]) => id);
      const out = {};
      put.fresh();
      const [x, , z] = game.scenes.current.spawns.sponge;
      put.tap('sponge');
      put.tap([0, 0, 5]);
      const him = game.interactables.get('gotchii');
      him.onRelease({ spot: { x, z, yaw: 0 } }); // where a click would not put him: on their places
      game.time.advance(1);
      out.away = home();
      game.reset.scene();
      out.scene = home();
      put.fresh('both');
      put.tap('gotchii');
      put.tap([0, 0, 13]);
      out.stays = home().includes('gotchii');
      game.controls.setMode('right');
      put.tap('bowl');
      put.tap(game.scenes.current.spawns.gotchii);
      out.taken = home();
      game.reset.gotchii();
      out.gotchii = home();
      game.time.advance(0.5);
      out.faults = solid.faults();
      return out;
    });
    assert(resets.away.includes('gotchii') && resets.away.includes('sponge') && resets.stays && resets.taken.includes('bowl'), JSON.stringify(resets));
    assert.deepEqual([resets.scene, resets.gotchii.includes('gotchii'), resets.faults], [[], false, []], JSON.stringify(resets));
    passed(`${tag}: both resets make room`);

    // An old save in which things lie on each other, and one that holds something.
    await h.game(async (game) => {
      put.fresh();
      await game.store.save();
      const db = await new Promise((ok) => { const r = indexedDB.open('ttg', 1); r.onsuccess = () => ok(r.result); });
      const { data: played } = await new Promise((ok) => { const q = db.transaction('state').objectStore('state').get('game'); q.onsuccess = () => ok(q.result); });
      const w = db.transaction('state', 'readwrite');
      delete played.lies; // from before the game had one list
      w.objectStore('state').put({ key: 'game', version: 1, data: played });
      const at = (x, z, yaw = 0.7) => ({ spot: [x, z, yaw] });
      game.store.save = () => Promise.resolve(); // the page keeps what is written here
      w.objectStore('state').put({ key: 'objects', version: 1, data: { sponge: at(3, 4), basin: at(2, -3), towel: at(5, 2), brush: at(-4, 3), spoon: at(60, 60), bowl: at(1, 1) } });
      await new Promise((ok) => (w.oncomplete = ok));
      db.close();
      document.dispatchEvent = () => {};
    });
    await h.page.evaluate(() => { window.addEventListener('pagehide', (e) => e.stopImmediatePropagation(), true); });
    await h.page.reload();
    await h.page.waitForFunction(() => window.__game?.ready);
    await h.game((game) => game.ready.then(() => null));
    await h.game(installOverlap);
    await h.game(install);
    const old = await h.game((game) => ({ faults: solid.faults(), basin: game.interactables.get('basin').object3D.position.toArray() }));
    assert.deepEqual(old.faults, []);
    passed(`${tag}: an old save with things on each other is sorted out`, old.basin);

    // The grid, for debugging.
    const lit = () => h.game((game) => (game.time.advance(0.05), [game.grid.on, game.world.getObjectByName('debug-grid').visible]));
    assert.deepEqual(await lit(), [false, false]);
    await h.game((game) => (put.fresh(), put.tap('spoon'), game.debug.moveTo([4, 0, 10]), game.time.advance(0.5)));
    await h.page.keyboard.press('h');
    await h.page.click('[data-ui="grid"]');
    assert.deepEqual(await lit(), [true, true]);
    assert.equal(await h.game(() => document.activeElement === document.body), true, 'no focus left');
    await h.page.keyboard.press('h');
    await h.shot(`placement-grid${suffix}`);
    await h.page.reload();
    await h.page.waitForFunction(() => window.__game?.ready);
    assert.deepEqual(await lit(), [true, true], 'the choice is kept');
    await h.game((game) => game.grid.set(false));
    passed(`${tag}: the debug grid`);

    if (!suffix) {
      // Between the two layouts everything still has a place in view.
      await h.game(installOverlap);
      for (const width of [560, 720, 760, 900, 1050]) {
        await h.page.setViewportSize({ width, height: 800 });
        const faults = await h.game(async (game) => {
          await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
          game.time.advance(0.05);
          game.gotchii.reset();
          game.objects.reset();
          return solid.faults();
        });
        assert.deepEqual(faults, [], `${width}`);
      }
      passed('windows between the two layouts');
    }
  } catch (err) {
    h.errors.push(err.stack);
  } finally {
    await h.close();
  }
}

await suite([1280, 800]);
await suite([390, 844]);
console.log('placement ok');
