#!/usr/bin/env bun
/**
 * The objects of the windowsill, tried on the desk (ARCHITECTURE §9.9), with the player's pointer: what each does on Gotchii and with the other
 * things, what is saved, the resets, the pictures of both renderers. Every package real, at both sizes.
 * bun scripts/check-window.mjs [mister]
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { installOverlap } from './lib/overlap.mjs';

const only = process.argv[2];
let failed = 0;

/** In the page. Page time stands still between calls. */
function install() {
  const game = window.__game;
  const { debug, time, controls, objects, gotchii } = game;
  window.sill = {
    felt: [],
    /** Everything at its start, the hands empty, he is well. */
    fresh(mode, care = {}) {
      controls.drop('all');
      game.reset.scene();
      gotchii.reset();
      controls.setMode(mode);
      debug.moveTo([0, 0, 24]);
      time.advance(2);
      gotchii.setCare({ hunger: 0, dirt: 0, tangle: 0, fatigue: 0, wet: 0, ...care });
      sill.felt.length = 0;
    },
    tap(target, settle = 1) {
      debug.moveTo(target);
      time.advance(0.5);
      const { x, y } = debug.screenOf(target);
      debug.pointer('down', x, y);
      time.advance(0.12);
      debug.pointer('up', x, y);
      time.advance(settle);
    },
    away: (seconds = 1.5) => (debug.moveTo([0, 0, 24]), time.advance(seconds)),
    held: () => controls.state().holding,
    of: (id) => objects.get(id),
    /** The action button. */
    act: (settle = 0.7) => (document.querySelector('[data-ui="action"]').click(), time.advance(settle)),
    /** `id` down at the place of the grid nearest to (x, z). */
    put(id, x, z) {
      const it = objects.get(id);
      it.spot = null;
      it.onRelease({ spot: game.placement.find(it, { x, z }) });
      time.advance(0.8);
    },
    inside() {
      gotchii.flip(true);
      time.advance(3);
    },
  };
  game.events.on('felt', ({ how }) => sill.felt.push(how));
  return null;
}

async function suite(size) {
  const tag = size.join('x');
  const suffix = size[0] < 500 ? `-${tag}` : '';
  const h = await launch({ query: 'footsteps=0', size });
  const g = h.game;
  const open = async (query) => {
    await h.page.goto(`${new URL(h.page.url()).origin}/?paused=1&footsteps=0${query.includes('vision=') ? '' : '&vision=full'}&${query}`);
    await h.page.waitForFunction(() => window.__game?.ready);
    await g((game) => game.ready.then(() => null));
    await g(installOverlap);
    await g(install);
  };
  const check = async (what, run) => {
    try {
      const note = await run();
      console.log(`ok  ${tag} ${what}${note === undefined ? '' : `  ${JSON.stringify(note)}`}`);
    } catch (err) {
      failed++;
      console.log(`FAIL  ${tag} ${what}\n      ${String(err.message).slice(0, 700)}`);
    }
  };
  /** The effects by these names, computed offline: loud enough, not too loud, and over in time. What they sound like, no check can say. */
  const sounds = (names) => check(`sounds of ${names.join(', ')}`, async () => {
    const peaks = await g(async (_, names) => {
      const [{ EFFECTS }, { playShot }, { createMaster }] = await Promise.all(['effects', 'voice', 'engine'].map((file) => import(`/src/sound/${file}.js`)));
      const out = {};
      for (const name of names) {
        const ctx = new OfflineAudioContext(1, 3 * 48000, 48000);
        const master = createMaster(ctx);
        master.volume.value = 1;
        master.output.connect(ctx.destination);
        playShot(ctx, EFFECTS[name], { strength: 1, pitch: 1 }, master.input, () => {});
        const data = (await ctx.startRendering()).getChannelData(0);
        const top = (part) => part.reduce((max, x) => Math.max(max, Math.abs(x)), 0);
        out[name] = [top(data), top(data.subarray(2.8 * 48000))];
      }
      return out;
    }, names);
    for (const [name, [peak, last]] of Object.entries(peaks)) assert(peak > 0.04 && peak < 0.75 && last < 1e-4, `${name}: ${peak}, ${last}`);
    return Object.fromEntries(Object.entries(peaks).map(([name, [peak]]) => [name, +peak.toFixed(2)]));
  });
  try {
    if (!only || only === 'mister') {
      await open('spawn=mister');
      await check('mister: on its squares, taken with one hand, its nozzle to the middle, put down again', async () => {
        await g(() => (sill.fresh('right'), null));
        await h.shot(`mister-home${suffix}`);
        const s = await g((game) => {
          sill.fresh('right');
          const out = { faults: solid.faults(), home: { ...sill.of('mister').spot } };
          sill.tap('mister');
          out.held = sill.held().right;
          game.debug.moveTo([10, 0, 12]);
          game.time.advance(1);
          const it = sill.of('mister');
          const V = game.camera.position.constructor;
          const way = new V(-1, 0, 0).transformDirection(it.body.matrixWorld);
          out.way = way.toArray().map((v) => +v.toFixed(2));
          out.own = game.pipeline.stable.state().on.mister;
          return out;
        });
        await h.shot(`mister-held${suffix}`);
        const down = await g(() => (sill.tap([12, 0, 10]), [sill.held().right, !!sill.of('mister').spot, solid.faults()]));
        assert.deepEqual([s.faults, s.held, down], [[], 'mister', [null, true, []]], JSON.stringify([s, down]));
        assert(s.way[0] < -0.5 && s.way[1] < 0 && s.own !== 'screen', JSON.stringify(s));
        return s;
      });
      await check('mister: the button sprays, on the table: drops stay and dry', async () => {
        const s = await g((game) => {
          sill.fresh('right');
          sill.tap('mister');
          game.debug.moveTo([16, 0, 13]);
          game.time.advance(1);
          sill.act(0.15);
          const out = { first: sill.of('mister').drops(), focus: document.activeElement === document.body };
          sill.act(0.05);
          out.fast = sill.of('mister').drops().air;
          return out;
        });
        await h.shot(`mister-spray${suffix}`);
        const later = await g((game) => [(game.time.advance(1.5), sill.of('mister').drops()), (game.time.advance(12), sill.of('mister').drops())]);
        assert(s.first.air > 5 && s.first.left > 0 && s.focus, JSON.stringify(s));
        assert(later[0].air === 0 && later[0].left > 0 && later[1].left === 0, JSON.stringify(later));
        return { ...s, later };
      });
      await check('mister: pressed on him it sprays by itself: damp, never soaked; he blinks; his hair combs easier', async () => {
        const s = await g((game) => {
          const out = {};
          sill.fresh('right', { dirt: 0.5 });
          sill.tap('mister');
          sill.tap('gotchii', 0.25);
          out.one = game.gotchii.wet;
          out.felt = [...sill.felt];
          game.gotchii.setCare({ wet: 0 });
          const { x, y } = game.debug.screenOf('gotchii');
          game.debug.pointer('down', x, y);
          game.time.advance(2.2);
          out.kept = game.gotchii.wet;
          game.time.advance(6);
          out.most = game.gotchii.wet;
          out.dirt = game.gotchii.care.dirt;
          return out;
        });
        await h.shot(`mister-him${suffix}`);
        const combed = await g((game) => {
          game.debug.pointer('up', ...Object.values(game.debug.screenOf('gotchii')));
          game.controls.drop('all');
          const by = (wet) => {
            game.gotchii.setCare({ tangle: 0.9, wet });
            return game.gotchii.applyCare({ kind: 'brush', amount: 0.1 });
          };
          return [by(0), by(0.3), by(0.9)].map((v) => +v.toFixed(3));
        });
        assert(s.one > 0.03 && s.one <= 0.12 && s.felt.includes('mist'), JSON.stringify(s));
        assert(s.kept > s.one * 2 && s.most <= 0.551 && s.most > 0.4 && s.dirt >= 0.5, JSON.stringify(s));
        assert.deepEqual(combed, [0.1, 0.15, 0.1]);
        return s;
      });
      await check('mister: it takes his heat, wets a sponge, and not him under a blanket', async () => {
        const s = await g((game) => {
          const out = {};
          sill.fresh('right');
          for (let i = 0; i < 40; i++) game.gotchii.warm({ amount: 0.8, dt: 0.05, point: game.camera.position }), game.time.advance(0.05);
          out.heat = [game.gotchii.heat];
          game.gotchii.mist({ from: game.camera.position.clone(), amount: 1, by: 'mister' });
          out.heat.push(game.gotchii.heat);
          sill.fresh('right');
          sill.put('sponge', 8, 10);
          sill.tap('mister');
          for (let i = 0; i < 6; i++) {
            game.debug.moveTo('sponge');
            game.time.advance(0.5);
            sill.act(0.4);
          }
          const sponge = sill.of('sponge');
          out.sponge = [sponge.flags.wet, sponge.charge];
          // As under the blanket, which is at the bed.
          sill.fresh('both');
          const { guest } = game.slots;
          game.slots.guest = (slot) => (slot === 'gotchii.cover' ? { id: 'blanket', def: {} } : guest(slot));
          game.gotchii.mist({ from: game.camera.position.clone(), amount: 1, by: 'mister' });
          out.covered = [game.gotchii.hidden, game.gotchii.wet];
          game.slots.guest = guest;
          return out;
        });
        assert(s.heat[1] < s.heat[0], JSON.stringify(s));
        assert(s.sponge[0] && s.sponge[1] > 0.1, JSON.stringify(s));
        assert.deepEqual(s.covered, [true, 0]);
        return s;
      });
      await check('mister: classic; a reload keeps its place; Reset › Scene takes it home and dries the drops', async () => {
        const home = await g(async (game) => {
          sill.fresh('right');
          const { x, z } = sill.of('mister').spot;
          // On a full desk there is a place only where the spoon was.
          const { x: atX, z: atZ } = sill.of('spoon').spot;
          sill.of('spoon').onRelease({ spot: { slot: 'bowl.mush' } });
          game.time.advance(1);
          sill.put('mister', atX, atZ);
          await game.store.save();
          return [{ x, z }, { x: sill.of('mister').spot.x, z: sill.of('mister').spot.z }];
        });
        await open('renderer=classic');
        const back = await g(() => ({ x: sill.of('mister').spot.x, z: sill.of('mister').spot.z }));
        await g((game) => {
          sill.tap('mister');
          game.debug.moveTo([13, 0, 9]);
          game.time.advance(1);
          sill.act(0.12);
        });
        await h.shot(`mister-classic${suffix}`);
        const after = await g((game) => {
          game.time.advance(1);
          game.reset.scene();
          game.time.advance(0.1);
          const it = sill.of('mister');
          return [{ x: it.spot.x, z: it.spot.z }, it.drops(), game.debug.errors];
        });
        assert.deepEqual(back, home[1]);
        assert.notDeepEqual(back, home[0]);
        assert.deepEqual(after, [home[0], { air: 0, left: 0 }, []]);
      });
      await sounds(['mister.grab', 'mister.land', 'mister.spray', 'gotchii.mist']);
    }
  } finally {
    await h.close();
  }
}

await suite([1280, 800]);
await suite([390, 844]);
if (failed) {
  console.log(`${failed} failed`);
  process.exit(1);
}
console.log('window ok');
