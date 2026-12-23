#!/usr/bin/env bun
/**
 * Places in relation to other things (ARCHITECTURE §8.2), every package real, at both sizes: each slot is hinted, filled by a
 * click, goes where its host goes, gives its thing back, and survives a reload. Overlaps are measured on the meshes.
 * `--query renderer=…` adds URL parameters.
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { installOverlap } from './lib/overlap.mjs';

const extra = process.argv.includes('--query') ? `&${process.argv[process.argv.indexOf('--query') + 1]}` : '';
const passed = (what, note) => console.log(`ok  ${what}${note ? `  ${JSON.stringify(note)}` : ''}`);
const install = (game) => {
  const { debug, time, pipeline } = game;
  const it = (id) => game.interactables.get(id);
  window.play = {
    it,
    fresh(mode = 'right') {
      game.controls.drop('all', { force: true });
      game.controls.setMode(mode);
      game.gotchii.reset();
      game.gotchii.setCare({ wet: 0 });
      game.objects.reset();
      debug.moveTo([4, 0, 10]);
      time.advance(0.8);
    },
    over(target) {
      debug.moveTo(target);
      time.advance(0.6);
      const l = game.controls.landing('right') ?? game.controls.landing('left');
      return l && { it: l.it.id, slot: l.slot ?? null, beside: l.beside ?? null, x: l.x, z: l.z };
    },
    tap(target, settle = 1) {
      debug.moveTo(target);
      time.advance(0.35);
      const { x, y } = debug.screenOf(target);
      debug.pointer('down', x, y);
      time.advance(0.12);
      debug.pointer('up', x, y);
      time.advance(settle);
    },
    /** A point of the free table near `id`, in the picture and with nothing before it: from the front edge around. */
    beside(id, out) {
      const { x, z } = it(id).object3D.position;
      const r = it(id).footprint.half[0] + out;
      for (const a of [0, 15, -15, 30, -30, 45, -45, 60, -60, 75, -75, 90, -90]) {
        const p = [x + r * Math.sin(a / 57.3), 0, z + r * Math.cos(a / 57.3)];
        const s = debug.screenOf(p);
        if (s.x < 5 || s.x > innerWidth - 5 || s.y > innerHeight - 90) continue;
        if (!game.interactables.pick(game.pointer.ray((s.x / innerWidth) * 2 - 1, 1 - (s.y / innerHeight) * 2), (t) => !t.heldBy.length)) return p;
      }
      return null;
    },
    /** A point of `id` that the pointer finds. */
    seen(id) {
      const middle = debug.screenOf(id);
      for (let r = 0; r < 70; r += 3) for (let a = 0; a < 12; a++) {
        const [x, y] = [middle.x + r * Math.cos(a / 2), middle.y + r * Math.sin(a / 2)];
        const hit = game.interactables.pick(game.pointer.ray((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2));
        if (hit?.it.id === id) return hit.point.toArray();
      }
      return null;
    },
    holding: () => game.state().controls.holding,
    off: (id) => { const V = game.camera.position.constructor; return new V().setFromMatrixPosition(game.slots.matrix(it(id), it(id).slot)).distanceTo(it(id).object3D.position); },
    /** Pixels that the outline changes. */
    line() {
      const read = () => { pipeline.render(); const gl = pipeline.renderer.getContext(); const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight]; const d = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, d); return d; };
      const a = read();
      const { marked } = pipeline;
      pipeline.marked = [];
      const b = read();
      pipeline.marked = marked;
      let n = 0;
      for (let i = 0; i < a.length; i += 4) n += a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2];
      return { n, names: marked.map((o) => o.name) };
    },
  };
};

/** [thing, host, slot, where the pointer goes: near it on the table, or on it once there is nothing more to do]. */
const CASES = [
  ['spoon', 'bowl', 'bowl.mush', 'near'], ['spoon', 'bowl', 'bowl.mush', 'on'],
  ['sponge', 'basin', 'basin.rim', 'near'], ['sponge', 'basin', 'basin.water', 'on'],
  ['towel', 'basin', 'basin.edge', 'near'], ['towel', 'basin', 'basin.edge', 'on'],
  ['towel', 'gotchii', 'gotchii.top', 'on'],
];

async function suite(size) {
  const tag = size.join('x');
  const suffix = size[0] < 500 ? `-${tag}` : '';
  const h = await launch({ query: `footsteps=0${extra}`, size });
  try {
    await h.game(installOverlap);
    await h.game(install);

    for (const [id, host, slot, where] of CASES) {
      const r = await h.game((game, [id, host, where]) => {
        const out = {};
        play.fresh();
        const to = where === 'near' ? play.beside(host, 1.2) : host;
        if (!to) throw new Error(`no free table near ${host}`);
        play.tap(id);
        // A dry sponge or an empty spoon is used first (on a phone the spoon comes out of the bowl full).
        if (where === 'on' && play.it(id).def.takes && !Object.values(play.it(id).flags)[0]) { play.tap(host); out.used = play.holding().right === id && Object.values(play.it(id).flags)[0]; }
        out.free = (play.over([0, 0, 15]), play.line());
        out.landing = play.over(to);
        out.line = play.line();
        return out;
      }, [id, host, where]);
      await h.shot(`slot-hint-${slot.replace('.', '-')}-${where}${suffix}`);
      assert.equal(r.used ?? true, true, `${id} works on ${host} first`);
      assert.deepEqual([r.landing.it, r.landing.slot], [id, slot], JSON.stringify(r.landing));
      assert.equal(r.free.n, 0, 'no hint over the free table');
      assert.deepEqual(r.line.names, [`ghost-${id}`]);
      assert(r.line.n > 12, `the hint shows: ${JSON.stringify(r.line)}`);
      const s = await h.game((game, [id, host, where]) => {
        const it = play.it(id);
        play.tap(where === 'near' ? play.beside(host, 1.2) : host);
        const out = { slot: it.slot, held: play.holding().right, spot: it.spot, off: play.off(id), flags: { ...it.flags }, faults: solid.faults(), squares: game.placement.state().taken[id] ?? 0 };
        game.debug.moveTo([0, 0, 15]);
        game.time.advance(0.5);
        return out;
      }, [id, host, where]);
      await h.shot(`slot-${slot.replace('.', '-')}${suffix}`);
      assert.deepEqual([s.slot, s.held, s.spot, s.squares, s.faults], [slot, null, null, 0, []], JSON.stringify(s));
      assert(s.off < 0.05, `at its slot: ${s.off}`);
      if (slot === 'basin.water') assert(s.flags.wet);
      if (slot === 'bowl.mush') assert(s.flags.loaded);
      // The host is taken with it, and set down elsewhere; then the thing is taken out.
      const t = await h.game((game, [id, host]) => {
        const it = play.it(id);
        const out = {};
        const at = play.seen(host);
        if (!at) throw new Error(`${host} cannot be pointed at`);
        game.controls.setMode('both');
        play.tap(at);
        out.host = play.holding();
        game.debug.moveTo([0, 0, 8]);
        out.carried = 0;
        for (let i = 0; i < 40; i++) { game.time.advance(1 / 60); out.carried = Math.max(out.carried, play.off(id)); }
        out.high = it.object3D.position.y;
        play.tap([0, 0, 8]);
        out.down = play.holding();
        out.after = [it.slot, play.off(id)];
        out.faults = solid.faults();
        game.controls.setMode('right');
        const mine = play.seen(id);
        if (!mine) throw new Error(`${id} cannot be pointed at`);
        play.tap(mine);
        out.out = [play.holding().right, it.slot];
        play.tap([0, 0, 16]);
        out.end = [play.holding().right, it.slot, solid.faults()];
        return out;
      }, [id, host]);
      assert.deepEqual([t.host, t.down], [{ left: host, right: host }, { left: null, right: null }], JSON.stringify(t));
      assert(t.carried < 0.8 && t.high > 6 && t.after[0] === slot && t.after[1] < 0.05, JSON.stringify(t));
      assert.deepEqual([t.faults, t.out, t.end], [[], [id, null], [null, null, []]], JSON.stringify(t));
      passed(`${tag}: ${id} → ${slot}, from ${where}: hinted, filled, carried along, given back`, { line: r.line.n });
    }

    const brush = await h.game((game) => {
      const out = [];
      for (const side of [-1, 1]) {
        play.fresh();
        play.tap('brush');
        const { x, z } = play.it('gotchii').object3D.position;
        const to = [x + side * 9, 0, z + 5];
        const landing = play.over(to);
        const line = play.line();
        play.tap(to);
        const p = play.it('brush').object3D.position;
        out.push({ side, landing, line, at: [p.x - x, p.z - z], slot: play.it('brush').slot, squares: game.placement.state().taken.brush, faults: solid.faults() });
      }
      return out;
    });
    for (const b of brush) {
      if (!b.landing.beside) continue;
      assert.deepEqual([b.landing.beside, b.line.names, b.slot, b.faults], ['gotchii', ['ghost-brush'], null, []], JSON.stringify(b));
      assert(b.line.n > 12 && b.at[0] * b.side > 7 && Math.abs(b.at[0]) < 18 && Math.abs(b.at[1]) < 6.5 && b.squares === 10, JSON.stringify(b));
    }
    assert(brush.some((b) => b.landing.beside), JSON.stringify(brush));
    passed(`${tag}: the brush beside Gotchii, on squares of its own`, brush.map((b) => b.landing.beside));

    const life = await h.game((game) => {
      const out = {};
      const near = (host) => play.beside(host, 1.2);
      // Two guests of one basin; Q puts down where the hint is.
      play.fresh();
      play.tap('towel');
      play.tap(near('basin'));
      play.tap('sponge');
      play.tap('basin');
      play.tap('basin');
      out.two = ['towel', 'sponge'].map((id) => play.it(id).slot);
      out.twoFaults = solid.faults();
      play.tap('spoon');
      play.over('bowl');
      dispatchEvent(new KeyboardEvent('keydown', { key: 'q', code: 'KeyQ' }));
      game.time.advance(1);
      out.key = play.it('spoon').slot;
      // Wet, he is dried; dry, the towel stays on him.
      play.tap(play.seen('towel'));
      game.gotchii.setCare({ wet: 0.5 });
      out.wet = play.over('gotchii');
      play.tap('gotchii');
      out.dries = play.holding().right;
      game.gotchii.setCare({ wet: 0 });
      play.tap('gotchii');
      out.top = play.it('towel').slot;
      // Turning him inside-out throws it off; nothing can be laid over him then.
      game.gotchii.flip(true);
      game.time.advance(1.2);
      out.flipped = [play.it('towel').slot, solid.faults()];
      game.time.advance(1.5);
      play.tap('towel');
      out.shut = play.over('gotchii');
      game.reset.gotchii();
      game.time.advance(2);
      play.tap('gotchii');
      out.again = play.it('towel').slot;
      game.reset.gotchii();
      game.time.advance(0.5);
      out.stays = [play.it('towel').slot, play.off('towel') < 0.3];
      game.reset.scene();
      out.reset = [game.objects.list.filter((it) => (it.slot ?? undefined) !== game.scenes.current.seats[it.id]).length, game.objects.list.filter((it) => { if (it.slot) return false; const [x, , z] = game.scenes.current.spawns[it.id]; return Math.hypot(it.object3D.position.x - x, it.object3D.position.z - z) > 0.01; }).length, solid.faults()];
      return out;
    });
    assert.deepEqual(life, {
      two: ['basin.edge', 'basin.water'], twoFaults: [], key: 'bowl.mush', wet: null, dries: 'towel', top: 'gotchii.top', flipped: [null, []], shut: null,
      again: 'gotchii.top', stays: ['gotchii.top', true], reset: [0, 0, []],
    });
    passed(`${tag}: two guests, the put-down key, a wet Gotchii, the turn inside-out, both resets`);

    // A bowl in one hand, the spoon in the other: it can be left there, and is looked through while the bowl is carried.
    const other = await h.game((game) => {
      play.fresh('left');
      play.tap('bowl');
      play.over([-6, 0, 12]);
      game.controls.setMode('right');
      play.tap('spoon');
      if (!play.it('spoon').flags.loaded) play.tap('bowl'); // on a phone it comes out of the bowl full
      const loaded = play.it('spoon').flags.loaded;
      play.tap('bowl');
      const out = { loaded, slot: play.it('spoon').slot, holding: play.holding(), off: play.off('spoon') };
      game.controls.setMode('left');
      let drift = 0;
      game.debug.moveTo([0, 0, 10]);
      game.time.advance(0.6);
      const from = play.it('bowl').object3D.position.clone();
      for (let i = 0; i < 60; i++) { game.time.advance(1 / 60); drift = Math.max(drift, play.it('bowl').object3D.position.distanceTo(from)); }
      out.drift = drift;
      out.target = game.state().controls.targets.left;
      return out;
    });
    assert(other.loaded && other.slot === 'bowl.mush' && other.off < 0.1 && other.drift < 0.3, JSON.stringify(other));
    assert.deepEqual([other.holding, other.target], [{ left: 'bowl', right: null }, null], JSON.stringify(other));
    passed(`${tag}: the spoon is left in a bowl that the other hand holds`, { drift: +other.drift.toFixed(2) });

    // A reload; then a record with a slot that does not exist.
    const reload = async () => {
      await h.page.reload();
      await h.page.waitForFunction(() => window.__game?.ready);
      await h.game((game) => game.ready.then(() => null));
      await h.game(installOverlap);
      await h.game(install);
      return h.game((game) => ({ slots: game.objects.list.map((it) => it.slot), wet: play.it('sponge').flags.wet, off: game.objects.list.filter((it) => it.slot).map((it) => play.off(it.id)), faults: solid.faults() }));
    };
    await h.game(async (game) => {
      play.fresh();
      play.tap('towel');
      play.tap('gotchii');
      play.tap('spoon');
      play.tap(play.beside('bowl', 1.2));
      play.tap('sponge');
      play.tap('basin');
      play.tap('basin');
      await game.store.save();
    });
    const back = await reload();
    assert.deepEqual([back.slots, back.wet, back.faults], [['basin.water', null, 'gotchii.top', null, 'bowl.mush', null, null], true, []], JSON.stringify(back));
    assert(back.off.every((d) => d < 0.3), JSON.stringify(back));
    await h.game(async (game) => {
      await game.store.save(); // from now on it writes nothing, as nothing changes
      const data = await new Promise((ok) => { const r = indexedDB.open('ttg', 1); r.onsuccess = () => { const q = r.result.transaction('state').objectStore('state').get('objects'); q.onsuccess = () => { r.result.close(); ok(q.result.data); }; }; });
      data.spoon.slot = 'cup.nowhere';
      data.towel.slot = 'basin.water';
      const w = (await new Promise((ok) => { const r = indexedDB.open('ttg', 1); r.onsuccess = () => ok(r.result); }));
      const t = w.transaction('state', 'readwrite');
      t.objectStore('state').put({ key: 'objects', version: 1, data });
      await new Promise((ok) => (t.oncomplete = ok));
      w.close();
    });
    await h.page.evaluate(() => window.addEventListener('pagehide', (e) => e.stopImmediatePropagation(), true));
    const odd = await reload();
    assert.deepEqual([odd.slots, odd.faults], [['basin.water', null, null, null, null, null, null], []], JSON.stringify(odd));
    passed(`${tag}: a reload keeps them; a slot that is not there means the nearest free place`);
  } catch (err) {
    h.errors.push(err.stack);
  } finally {
    await h.close();
  }
}

await suite([1280, 800]);
await suite([390, 844]);
console.log('slots ok');
