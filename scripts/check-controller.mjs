#!/usr/bin/env bun
/**
 * The game controllers (ARCHITECTURE §9.6), every package real, at both sizes: both hands and no other way, the buttons, his put in
 * front of him with a hint, how he mashes it, when he does not, saved and reset.
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { installOverlap } from './lib/overlap.mjs';
import { withoutJar } from './lib/withoutJar.mjs';

const passed = (what, note) => console.log(`ok  ${what}${note ? `  ${JSON.stringify(note)}` : ''}`);
const install = (game) => {
  const { debug, time, placement } = game;
  const it = (id) => game.interactables.get(id);
  const log = [];
  for (const name of ['care', 'act', 'refuse']) game.events.on(name, (e) => log.push({ name, ...e }));
  const lay = (id, spot) => it(id).onRelease({ spot: spot.slot ? spot : placement.find(it(id), spot) });
  window.play = {
    log,
    it,
    lay,
    fresh(care = {}, mode = 'right') {
      game.controls.drop('all', { force: true });
      game.controls.setMode(mode);
      game.gotchii.reset();
      for (const id of ['controller', 'controller-2']) game.objects.spawn(id);
      game.objects.reset();
      if (innerWidth < 500) {
        // On an upright screen the towel and the brush are where his goes.
        lay('spoon', { slot: 'bowl.mush' });
        lay('towel', { slot: 'basin.edge' });
        for (const id of ['brush', 'controller', 'controller-2']) it(id).spot = null;
        lay('brush', { x: 14, z: -2 });
        lay('controller-2', { x: -10, z: 13 });
        lay('controller', { x: 10, z: 14 });
      }
      debug.moveTo([4, 0, 17]);
      time.advance(2);
      game.gotchii.setCare({ hunger: 0, dirt: 0, tangle: 0, fatigue: 0, wet: 0, ...care });
      log.length = 0;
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
    /** His, in front of him. */
    give() {
      play.tap('controller-2');
      play.tap('gotchii');
      debug.moveTo([20, 0, 12]);
      log.length = 0;
    },
    his: () => log.filter((e) => e.name === 'act' && e.by === 'gotchii').length,
    hands: () => game.state().controls.holding,
  };
};

async function suite(size) {
  const tag = size[0] < 500 ? '-390x844' : '';
  const h = await launch({ query: 'footsteps=0&mode=right', size, places: ['desk'] });
  const g = h.game;
  try {
    await g(withoutJar);
    await g(installOverlap);
    await g(install);

    // --- Two hands, always ---
    let s = await g((game) => {
      play.fresh();
      const out = { faults: solid.faults(), quiet: play.his() };
      play.tap('controller');
      const { forced, holding } = game.state().controls;
      Object.assign(out, { forced: forced?.mode, holding, button: document.querySelector('[data-ui=action]').textContent });
      game.controls.action();
      return out;
    });
    await h.shot(`controller-held${tag}`);
    assert.deepEqual(s, { faults: [], quiet: 0, forced: 'both', holding: { left: 'controller', right: 'controller' }, button: 'Press the buttons' });
    s = await g((game) => {
      for (let i = 0; i < 9; i++) {
        game.time.advance(0.2);
        game.controls.action();
      }
      const pressed = play.log.filter((e) => e.name === 'act' && e.id === 'controller' && e.by === 'player').length;
      const down = play.it('controller').own.view().down.filter((t) => t > 0).length;
      game.time.advance(0.3);
      const up = play.it('controller').own.view().down.every((t) => t === 0);
      play.tap([innerWidth < 500 ? 8 : 24, 0, 14], 1.5);
      return { pressed, down, up, hands: play.hands(), forced: game.state().controls.forced, faults: solid.faults(), his: play.his() };
    });
    assert.deepEqual(s, { pressed: 10, down: 1, up: true, hands: { left: null, right: null }, forced: null, faults: [], his: 0 });
    passed(`both hands, the buttons, put down${tag}`);

    // --- His goes in front of him ---
    s = await g((game) => {
      play.fresh();
      play.tap('controller-2');
      game.debug.moveTo('gotchii');
      game.time.advance(0.8);
      const { x, z, beside } = game.controls.landing('right') ?? {};
      return { x, z, beside, him: play.it('gotchii').spot };
    });
    await h.shot(`controller-hint${tag}`);
    assert(s.beside === 'gotchii' && Math.abs(s.x - s.him.x) < 5 && s.z > s.him.z + 9, JSON.stringify(s));
    s = await g((game) => {
      play.tap('gotchii');
      game.debug.moveTo([20, 0, 12]);
      const out = { holding: play.hands(), faults: solid.faults() };
      game.time.advance(1);
      const [from, tired] = [play.his(), game.gotchii.care.fatigue];
      // Until a stub of him is out.
      const rest = [...game.gotchii.center().toArray()];
      for (let i = 0; i < 600; i++) {
        game.time.advance(1 / 60);
        if (play.it('controller-2').own.view().down.some((t) => t > 0.02 && t < 0.05)) break;
      }
      return { ...out, from, tired, rest };
    });
    await h.shot(`controller-mash${tag}`);
    assert.deepEqual([s.holding, s.faults], [{ left: null, right: null }, []], JSON.stringify(s));
    s = await g((game) => {
      play.log.length = 0;
      const before = game.gotchii.care.fatigue;
      const each = [];
      for (let i = 0; i < 30; i++) {
        const n = play.his();
        game.time.advance(1);
        each.push(play.his() - n);
      }
      return { hits: play.his(), busy: each.filter((n) => n > 0).length, most: Math.max(...each), tired: game.gotchii.care.fatigue - before, faults: solid.faults(), at: play.it('gotchii').spot };
    });
    assert(s.hits > 30 && s.busy >= 8 && s.busy < 30 && s.most < 11 && s.tired > 30 / 480 + 0.03 && s.tired < 0.35 && !s.faults.length, JSON.stringify(s));
    passed(`put in front of him, he mashes it in bouts${tag}`, s);

    // --- Together: he lets go of it less when the player plays too ---
    const more = await g((game) => {
      const count = (both) => {
        play.fresh();
        play.give();
        play.tap('controller');
        play.log.length = 0;
        for (let i = 0; i < 100; i++) {
          if (both) game.controls.action();
          game.time.advance(0.3);
        }
        return play.his();
      };
      return [count(false), count(true)];
    });
    assert(more[1] > more[0] * 1.2, JSON.stringify(more));
    passed(`he plays more when the player plays${tag}`, more);

    // --- When he does not ---
    s = await g((game) => {
      const quiet = (how, care = {}) => {
        play.fresh(care);
        play.give();
        how();
        play.log.length = 0;
        game.time.advance(8);
        return play.his();
      };
      const nothing = () => {};
      return {
        tired: quiet(nothing, { fatigue: 0.95 }),
        flipped: quiet(() => (game.gotchii.flip(true), game.time.advance(3))),
        aside: quiet(() => {
          play.it('controller-2').spot = null;
          play.lay('controller-2', { x: play.it('gotchii').spot.x + 16, z: 13 });
          game.time.advance(1.5);
        }),
        lifted: quiet(() => {
          game.controls.setMode('both');
          play.tap('gotchii');
          if (!game.controls.holding('left')) throw new Error('he is not lifted');
        }),
        taken: quiet(() => play.tap('controller-2')),
        covered: quiet(() => {
          // As under the blanket, which is at the bed.
          const { guest } = game.slots;
          game.slots.guest = (slot) => (slot === 'gotchii.cover' ? { id: 'blanket', def: {} } : guest(slot));
          window.bare = () => void (game.slots.guest = guest);
          if (!game.gotchii.hidden) throw new Error('he is not covered');
          game.time.advance(2);
        }),
      };
    });
    assert.deepEqual(s, { tired: 0, flipped: 0, aside: 0, lifted: 0, taken: 0, covered: 0 });
    await g(() => window.bare());
    passed(`not when tired, inside-out, lifted, covered, nor when it is elsewhere${tag}`);

    // --- Saved, and reset ---
    const before = await g(async (game) => {
      play.fresh();
      play.give();
      await game.store.save();
      return [play.it('controller-2').spot, play.it('controller').spot];
    });
    await h.page.reload();
    await h.page.waitForFunction(() => window.__game?.ready);
    await g((game) => game.ready.then(() => null));
    await g(withoutJar);
    await g(installOverlap);
    await g(install);
    s = await g((game) => {
      const out = { at: [play.it('controller-2').spot, play.it('controller').spot] };
      game.time.advance(6);
      out.plays = play.his() > 0;
      game.reset.scene();
      const [me, him] = [play.it('controller-2').spot, play.it('gotchii').spot];
      out.away = Math.hypot(me.x - him.x, me.z - him.z) > 12;
      out.faults = solid.faults();
      play.log.length = 0;
      game.time.advance(6);
      out.after = play.his();
      return out;
    });
    assert.deepEqual([s.at.map(({ x, z }) => [x, z].map((v) => +v.toFixed(2))), s.plays, s.away, s.faults, s.after], [before.map(({ x, z }) => [x, z].map((v) => +v.toFixed(2))), true, true, [], 0], JSON.stringify(s));
    passed(`saved and reset${tag}`);
  } finally {
    await h.close();
  }
}

await suite([1280, 800]);
await suite([390, 844]);
console.log('check-controller ok');
