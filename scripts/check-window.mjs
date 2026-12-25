#!/usr/bin/env bun
/**
 * The objects of the windowsill, tried on the desk (ARCHITECTURE §9.9), with the player's pointer: what each does on Gotchii and with the other
 * things, what is saved, the resets, the pictures of both renderers. Every package real, at both sizes.
 * bun scripts/check-window.mjs [mister|handfan|magnifier|globe]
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
    /** The globe, the pointer to and fro around the middle of the desk, `n` times, `wide` of the picture's width each way. */
    shake(n, wide = 0.1) {
      const { x, y } = debug.screenOf([0, 6, 10]);
      for (let i = 0; i < n; i++) {
        debug.pointer('move', x + (i % 2 ? 1 : -1) * wide * Math.min(900, innerWidth * 1.6), y);
        time.advance(0.14);
      }
      return objects.get('globe').snows();
    },
    /** His number `what` as the game has it. */
    fact: (what) => Number(game.link.state.facts.find((fact) => fact.startsWith(`Gotchii has ${what} `)).match(/[\d.]+(?=\.$)/)[0]),
    /** His hair, all in knots, brushed until the rubbing is worth 0.5; `wet`: how wet he is, or as he is. → how wet the game has him, and how much came undone there */
    async brushed(wet) {
      const { CARE } = await import('/src/gotchii/careConfig.js');
      // The game answers between two frames.
      const frame = (s = 1 / 60) => (time.advance(s), new Promise((done) => setTimeout(done)));
      controls.drop('all');
      await frame(0.5);
      sill.tap('brush');
      await frame();
      gotchii.setCare({ tangle: 0.9, ...(wet === undefined ? {} : { wet }) });
      await frame();
      const out = { eases: CARE.wet.eases, wet: sill.fact('Wetness'), rubbed: 0 };
      const was = sill.fact('Tangle');
      const off = game.events.on('care', ({ kind, amount }) => kind === 'brush' && (out.rubbed += amount));
      const c = gotchii.center();
      const { x, y } = debug.screenOf([c.x - 2.1, c.y + 6.4, c.z + 1.8]);
      debug.pointer('move', x, y);
      await frame(0.5);
      debug.pointer('down', x, y);
      const wide = innerWidth < 500 ? 11 : 18;
      for (let i = 1; i < 400 && out.rubbed < 0.5; i++) {
        debug.pointer('move', x + Math.sin((i / 60) * 14) * wide, y + Math.cos((i / 60) * 9) * 3);
        await frame();
      }
      debug.pointer('up', x, y);
      debug.moveTo([0, 0, 24]);
      await frame(1);
      await frame();
      off();
      out.fell = +(was - sill.fact('Tangle')).toFixed(3);
      return out;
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
  const h = await launch({ query: 'footsteps=0', size, places: ['desk'] });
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
      await open('fresh=1&spawn=mister');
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
        // What comes undone is the game's (`Brushed Damp`, §9.9): the brush under the pointer, for two deeds of rubbing each time.
        await g((game) => (game.debug.pointer('up', ...Object.values(game.debug.screenOf('gotchii'))), game.time.advance(0.2), null));
        const combed = { damp: await g(() => sill.brushed()), dry: await g(() => sill.brushed(0)), soaked: await g(() => sill.brushed(0.9)) };
        assert(s.one > 0.03 && s.one <= 0.12 && s.felt.includes('mist'), JSON.stringify(s));
        assert(s.kept > s.one * 2 && s.most <= 0.551 && s.most > 0.4 && s.dirt >= 0.5, JSON.stringify(s));
        const { from, to } = combed.damp.eases;
        assert(combed.damp.wet > from && combed.damp.wet < to && combed.dry.wet === 0 && combed.soaked.wet > to, JSON.stringify(combed));
        for (const [how, by] of [['damp', 0.75], ['dry', 0.5], ['soaked', 0.5]]) assert(Math.abs(combed[how].fell - by) < 0.011, `${how}: ${JSON.stringify(combed)}`);
        return { ...s, combed };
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
          const [atX, atZ] = innerWidth < 500 ? [15.2, 0] : [6, 12];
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
    if (!only || only === 'handfan') {
      await open('fresh=1&spawn=handfan,paper,ball');
      await check('handfan: on its squares, taken with one hand, switched on: it blows to the middle, on its own grid', async () => {
        const s = await g((game) => {
          sill.fresh('right');
          const out = { faults: solid.faults(), before: sill.of('handfan').windAt(game.gotchii.center(), game.camera.position.clone()).length() };
          sill.tap('handfan');
          game.debug.moveTo([12, 0, 13]);
          game.time.advance(1);
          sill.act(1.5);
          const it = sill.of('handfan');
          const V = game.camera.position.constructor;
          const way = new V(1, 0, 0).transformDirection(it.body.matrixWorld);
          Object.assign(out, { held: sill.held().right, way: way.toArray().map((v) => +v.toFixed(2)), own: game.pipeline.stable.state().on.handfan, on: it.setting(), focus: document.activeElement === document.body });
          return out;
        });
        await h.shot(`handfan-held${suffix}`);
        assert.deepEqual([s.faults, s.before, s.held, s.on, s.focus], [[], 0, 'handfan', true, true], JSON.stringify(s));
        assert(s.way[0] < -0.5 && s.way[2] < 0 && s.own !== 'screen', JSON.stringify(s));
        return s.way;
      });
      await check('handfan: on him it dries him and cools him, faster while damp; his hair streams; under a blanket nothing', async () => {
        const s = await g((game) => {
          const out = {};
          sill.fresh('right', { wet: 0.8 });
          sill.tap('handfan');
          sill.act(0.2);
          game.debug.moveTo('gotchii');
          game.time.advance(1);
          const before = game.gotchii.wet;
          game.time.advance(3);
          out.dries = before - game.gotchii.wet;
          out.blown = game.gotchii.blown;
          out.felt = sill.felt.includes('blow');
          const V = game.camera.position.constructor;
          const cool = (wet) => {
            game.controls.drop('all');
            game.gotchii.reset();
            for (let i = 0; i < 120; i++) game.gotchii.warm({ amount: 0.8, dt: 1 / 60, point: game.camera.position }), game.time.advance(1 / 60);
            game.gotchii.setCare({ wet });
            const from = game.gotchii.heat;
            for (let i = 0; i < 4; i++) game.gotchii.blow({ way: new V(-1, 0, 0), amount: 1, dt: 0.25, by: 'handfan' });
            return +(from - game.gotchii.heat).toFixed(3);
          };
          out.cools = [cool(0), cool(0.3)];
          for (const id of ['ball', 'paper']) game.objects.unspawn(id);
          sill.fresh('both', { wet: 0.5 });
          const { guest } = game.slots; // the blanket is at the bed
          game.slots.guest = (slot) => (slot === 'gotchii.cover' ? { id: 'blanket', def: {} } : guest(slot));
          const wet = game.gotchii.wet;
          game.gotchii.blow({ way: new V(-1, 0, 0), amount: 1, dt: 1, by: 'handfan' });
          out.covered = [game.gotchii.hidden, game.gotchii.wet - wet];
          game.slots.guest = guest;
          for (const id of ['paper', 'ball']) game.objects.spawn(id);
          sill.fresh('right', { wet: 0 });
          sill.tap('handfan');
          sill.act(0.2);
          game.debug.moveTo('gotchii');
          game.time.advance(2);
          return out;
        });
        await h.shot(`handfan-him${suffix}`);
        // (All of it is the fan's: by the frames alone he does not dry.)
        assert(s.dries > 0.17 && s.blown > 0.5 && s.felt, JSON.stringify(s));
        assert(s.cools[1] > 2 * s.cools[0] && s.cools[0] > 0.05, JSON.stringify(s));
        assert.deepEqual(s.covered, [true, 0]);
        return s;
      });
      await check('handfan: paper sails away before it, the ball rolls, both to free places; heavy things stay', async () => {
        const s = await g((game) => {
          sill.fresh('right');
          const out = {};
          const what = [];
          const off = game.events.on('act', (e) => what.push(`${e.id}.${e.what}`));
          const at = (id) => { const { x, z } = sill.of(id).spot; return { x, z }; };
          const heavy = () => ['brush', 'bowl', 'basin', 'sponge'].map((id) => at(id));
          const before = heavy();
          for (const id of ['paper', 'ball']) {
            // One at a time: on a phone there is no room for both.
            for (const other of ['paper', 'ball']) game.objects[other === id ? 'spawn' : 'unspawn'](other);
            game.reset.scene();
            // Room to go to, on a phone too.
            sill.of('towel').onRelease({ spot: { slot: 'basin.edge' } });
            game.time.advance(1.5);
            sill.put(id, innerWidth < 500 ? -5.7 : 0, 11);
            const from = at(id);
            sill.tap('handfan');
            sill.act(0.1);
            game.debug.moveTo(id);
            for (let i = 0; i < 40 && sill.of(id).lying && sill.of(id).spot && sill.of(id).spot.x === from.x && sill.of(id).spot.z === from.z; i++) game.time.advance(0.1);
            game.debug.moveTo([4, 0, 24]);
            sill.act(3.5);
            const to = at(id);
            out[id] = [+(to.x - from.x).toFixed(1), +(to.z - from.z).toFixed(1)];
            sill.fresh('right');
          }
          out.what = what.filter((w) => w === 'paper.flutter').length;
          out.same = JSON.stringify(heavy()) === JSON.stringify(before);
          out.faults = solid.faults();
          off?.();
          return out;
        });
        assert(Math.hypot(...s.paper) > 3 && Math.hypot(...s.ball) > 3 && s.what > 0 && s.same, JSON.stringify(s));
        assert.deepEqual(s.faults, []);
        return s;
      });
      await check('handfan: put down near him it stands blowing at him and goes on; the mister sprayed into its wind reaches him', async () => {
        const s = await g((game) => {
          const out = {};
          game.objects.unspawn('ball');
          game.objects.unspawn('paper');
          game.objects.spawn('mister');
          sill.fresh('right', { wet: 0 });
          const fan = sill.of('handfan');
          const him = game.interactables.get('gotchii').spot;
          // Beside him, blowing at him.
          const brush = sill.of('brush');
          brush.spot = null;
          brush.onRelease({ spot: game.placement.find(brush, { x: 16, z: 16 }) });
          fan.spot = null;
          const place = game.placement.find(fan, { x: him.x + 11, z: him.z + 9 });
          fan.onRelease({ spot: { x: place.x, z: place.z, yaw: Math.atan2(place.z - him.z, him.x - place.x) } });
          fan.onAction('primary', { sides: [] });
          game.time.advance(2);
          out.blown = game.gotchii.blown;
          const V = game.camera.position.constructor;
          const near = fan.object3D.position.clone().lerp(game.gotchii.center(), 0.3).setY(8);
          out.carries = fan.carries(near);
          out.away = fan.carries(new V(-20, 5, 20));
          return out;
        });
        await h.shot(`handfan-desk${suffix}`);
        assert(s.blown > 0.4 && s.carries > 0.2 && s.away === 0, JSON.stringify(s));
        return s;
      });
      await check('handfan: classic; a reload keeps it running, ?handfan=0 wins; Reset › Scene switches it off', async () => {
        await g((game) => game.store.save());
        await open('renderer=classic');
        const back = await g((game) => (game.time.advance(1), [sill.of('handfan').setting(), game.gotchii.blown > 0.4]));
        await h.shot(`handfan-classic${suffix}`);
        await open('handfan=0');
        const asked = await g(() => sill.of('handfan').setting());
        await open('handfan=1');
        const after = await g((game) => {
          game.time.advance(1);
          const on = sill.of('handfan').setting();
          // (The window is not built here: the game has it there, and the desk is what starts over.)
          game.link.control('set', 'Handfan is on Desk.');
          game.reset.scene();
          game.time.advance(1);
          return [on, sill.of('handfan').setting(), game.gotchii.blown < 0.05, solid.faults(), game.debug.errors];
        });
        assert.deepEqual([back, asked, after], [[true, true], false, [true, false, true, [], []]]);
      });
      await sounds(['handfan.grab', 'handfan.land', 'handfan.on', 'handfan.off', 'handfan.hum', 'paper.flutter', 'photo.flutter']);
    }
    if (!only || only === 'magnifier') {
      await open('fresh=1&spawn=magnifier,paper&clock=2026-12-23T15:30');
      /** Moves the glass over the picture until the hot spot is on `id`. → where the pointer is, or null */
      await g((game) => {
        sill.aim = (id, least = 0.55, fine = 1) => {
          // (A reset goes back to the device's time, at night.)
          game.clock.setTime(15, 30);
          for (let y = innerHeight * 0.38; y < innerHeight * 0.86; y += innerHeight * 0.03 * fine) {
            for (let x = innerWidth * 0.02; x < innerWidth * 0.8; x += innerWidth * 0.035 * fine) {
              game.debug.pointer('move', x, y);
              game.time.advance(0.3);
              const { heat, on } = sill.of('magnifier').shows();
              if (heat > least && on === id) return [Math.round(x), Math.round(y)];
            }
          }
          return null;
        };
        return null;
      });
      await check('magnifier: on its squares, taken by the handle, its glass to the eye, the hand puts it down flat', async () => {
        const s = await g((game) => {
          if (innerWidth < 500) game.objects.unspawn('paper'); // on a phone there is no room in view for both (check-spare)
          sill.fresh('right');
          const out = { faults: solid.faults() };
          sill.tap('magnifier');
          game.debug.moveTo('gotchii');
          game.time.advance(1);
          const it = sill.of('magnifier');
          const V = game.camera.position.constructor;
          const up = new V(0, 1, 0).transformDirection(it.body.matrixWorld);
          out.faces = +up.dot(game.camera.position.clone().sub(it.object3D.position).normalize()).toFixed(2);
          Object.assign(out, { held: sill.held().right, own: game.pipeline.stable.state().on.magnifier, view: it.shows().view });
          return out;
        });
        await h.shot(`magnifier-him${suffix}`);
        const down = await g(() => (sill.tap([12, 0, 12]), [sill.held().right, !!sill.of('magnifier').spot, sill.of('magnifier').body.position.length(), solid.faults()]));
        assert.deepEqual([s.faults, s.held, down], [[], 'magnifier', [null, true, 0, []]], JSON.stringify([s, down]));
        assert(s.faces > 0.95 && s.own !== 'screen' && ['skin', 'hair', 'mouth'].includes(s.view), JSON.stringify(s));
        return s;
      });
      await check('magnifier: every thing has its picture; the second face on him is found once, and blinks; inside-out it is the lining', async () => {
        const s = await g((game) => {
          game.objects.unspawn('paper');
          sill.fresh('right', { dirt: 0.7 });
          sill.tap('magnifier');
          const it = sill.of('magnifier');
          const out = { views: {} };
          for (const id of ['sponge', 'towel', 'bowl', 'basin', 'brush']) {
            game.debug.moveTo(id);
            game.time.advance(1);
            out.views[id] = [it.shows().view, it.shows().id];
          }
          const found = [];
          const off = game.events.on('act', (e) => found.push(e.what));
          const him = game.debug.screenOf('gotchii');
          for (let dy = 0; dy < 170 && it.shows().view !== 'face'; dy += 12) {
            for (let dx = -40; dx < 130 && it.shows().view !== 'face'; dx += 10) {
              game.debug.pointer('move', him.x + dx, him.y + dy);
              // The hand gets there, and stays.
              game.time.advance(0.5);
            }
          }
          game.time.advance(1);
          off?.();
          out.face = it.shows().view;
          out.found = found.filter((what) => what === 'found').length;
          return out;
        });
        await h.shot(`magnifier-face${suffix}`);
        const inside = await g((game) => {
          sill.inside();
          game.debug.moveTo('gotchii');
          game.time.advance(1);
          const { view } = sill.of('magnifier').shows();
          game.gotchii.flip(false);
          game.time.advance(3);
          game.objects.spawn('paper');
          return view;
        });
        assert.deepEqual(s.views, { sponge: ['sponge', 'sponge'], towel: ['cloth', 'towel'], bowl: ['mush', 'bowl'], basin: ['water', 'basin'], brush: ['thing', 'brush'] });
        assert(s.face === 'face' && s.found >= 1 && inside === 'lining', JSON.stringify([s, inside]));
        return s.found;
      });
      await check('magnifier: in the sun a hot spot on him: he warms up and flinches, again and again, and under a blanket not', async () => {
        const s = await g((game) => {
          if (innerWidth < 500) game.objects.unspawn('paper');
          sill.fresh('right');
          sill.tap('magnifier');
          const at = sill.aim('gotchii');
          sill.felt.length = 0;
          const from = game.gotchii.heat;
          game.time.advance(6);
          const burns = sill.felt.filter((how) => how === 'burn').length;
          return { at, from, to: game.gotchii.heat, burns, heat: sill.of('magnifier').shows().heat };
        });
        await h.shot(`magnifier-burn${suffix}`);
        assert(s.at && s.to > s.from + 0.3 && s.burns >= 2 && s.burns <= 5, JSON.stringify(s));
        const covered = await g((game) => {
          const before = game.gotchii.heat;
          const { guest } = game.slots; // the blanket is at the bed
          game.slots.guest = (slot) => (slot === 'gotchii.cover' ? { id: 'blanket', def: {} } : guest(slot));
          sill.felt.length = 0;
          game.gotchii.burn({ point: game.camera.position, amount: 1, dt: 2, by: 'magnifier' });
          const out = [game.gotchii.hidden, sill.felt.includes('burn'), before > 0];
          game.slots.guest = guest;
          return out;
        });
        assert.deepEqual(covered, [true, false, true]);
        return s;
      });
      await check('magnifier: held still over the paper the spot scorches it, with smoke; at night and with the daylight out nothing', async () => {
        const s = await g((game) => {
          // The glass in the hand first: on a phone they do not both lie in view.
          game.objects.unspawn('paper');
          sill.fresh('right');
          sill.tap('magnifier');
          game.objects.spawn('paper');
          sill.put('paper', -4, 11);
          const out = { at: sill.aim('paper', 0.5) };
          const marks = () => sill.of('paper').setting().replaceAll('.', '').length;
          out.before = marks();
          game.time.advance(4);
          out.after = marks();
          out.smoke = sill.of('magnifier').shows().smoke;
          return out;
        });
        await h.shot(`magnifier-scorch${suffix}`);
        const dark = await g((game) => {
          game.room.lights.set('daylight', false);
          game.time.advance(0.5);
          const out = [sill.of('magnifier').shows().heat];
          game.room.lights.set('daylight', true);
          game.clock.setTime(23, 0);
          game.time.advance(0.5);
          out.push(sill.of('magnifier').shows().heat);
          return out;
        });
        assert(s.at && s.after > s.before && s.smoke > 0, JSON.stringify(s));
        assert.deepEqual(dark, [0, 0]);
        return s;
      });
      await check('magnifier: a photo is scorched too, and the mark is kept with it', async () => {
        const s = await g((game) => {
          game.objects.unspawn('paper');
          sill.fresh('right');
          // As the camera makes one, developed.
          const photo = game.objects.produce('photo', { slot: null, own: { seen: 1 } });
          sill.tap('magnifier');
          sill.put(photo.id, 8, 10);
          const marks = () => (photo.own.save().marks ?? '').replaceAll('.', '').length;
          const out = { before: marks(), at: sill.aim(photo.id, 0.47, 0.5) };
          game.time.advance(4);
          out.after = marks();
          return out;
        });
        await h.shot(`magnifier-photo${suffix}`);
        await g((game) => {
          game.controls.drop('all');
          game.time.advance(1);
          game.objects.discard('photo-1');
          game.objects.spawn('paper');
          return null;
        });
        assert(s.at && s.before === 0 && s.after > 0, JSON.stringify(s));
        return s;
      });
      await check('magnifier: classic; a reload keeps its place, Reset › Scene takes it home', async () => {
        await g(async (game) => {
          game.controls.drop('all');
          game.time.advance(1);
          await game.store.save();
        });
        const left = await g(() => ({ ...sill.of('magnifier').spot }));
        await open('renderer=classic&clock=2026-12-23T15:30');
        const back = await g((game) => {
          const spot = { ...sill.of('magnifier').spot };
          sill.tap('magnifier');
          game.debug.moveTo('sponge');
          game.time.advance(1);
          return spot;
        });
        await h.shot(`magnifier-classic${suffix}`);
        const after = await g((game) => {
          game.reset.scene();
          game.time.advance(1);
          return [sill.held().right, !!sill.of('magnifier').spot, solid.faults(), game.debug.errors];
        });
        assert.deepEqual([back.x, back.z, after], [left.x, left.z, [null, true, [], []]]);
      });
      await sounds(['magnifier.grab', 'magnifier.land', 'magnifier.found', 'magnifier.sizzle', 'gotchii.burn']);
    }
    if (!only || only === 'globe') {
      await open('fresh=1&spawn=globe');
      await check('globe: on its squares, the snow lies; taken with one hand and carried calmly it stays there; put down again', async () => {
        const s = await g((game) => {
          sill.fresh('right');
          const out = { faults: solid.faults(), start: sill.of('globe').snows().falling, own: game.pipeline.stable.state().on.globe };
          sill.tap('globe');
          for (let i = 0; i < 20; i++) {
            game.debug.moveTo([-6 + i * 0.6, 4, 12]);
            game.time.advance(0.12);
          }
          out.held = sill.held();
          out.carried = sill.of('globe').snows().falling;
          return out;
        });
        await h.shot(`globe-held${suffix}`);
        const down = await g(() => (sill.tap([-9, 0, 13]), [sill.held().right, !!sill.of('globe').spot, solid.faults()]));
        assert.deepEqual([s.faults, s.start, s.held.right, s.held.left, down], [[], 0, 'globe', null, [null, true, []]], JSON.stringify(s));
        assert(s.carried < 0.35, `carried: ${s.carried}`);
        return { carried: s.carried };
      });
      await check('globe: shaken with one hand it snows, inside the glass, for a while; then all of it lies again', async () => {
        const s = await g((game) => {
          sill.fresh('right');
          sill.tap('globe');
          const acts = [];
          const heard = ({ id, what }) => id === 'globe' && acts.push(what);
          game.events.on('act', heard);
          const out = { shaken: sill.shake(10), shakes: acts.length };
          sill.tap([-9, 0, 13]);
          sill.away(0.5);
          const from = sill.of('globe').snows();
          out.on = from.falling;
          let far = 0;
          let low = 9;
          out.lasts = 0;
          for (; out.lasts < 40 && sill.of('globe').snows().falling > 0; out.lasts++) {
            game.time.advance(1);
            const now = sill.of('globe').snows();
            far = Math.max(far, now.far);
            low = Math.min(low, now.low);
          }
          Object.assign(out, { far, low, chimes: acts.filter((what) => what === 'chime').length });
          return out;
        });
        assert(s.shaken.falling > 0.8 && s.shakes >= 3 && s.on > 0.5, JSON.stringify(s));
        assert(s.lasts >= 4 && s.lasts <= 20 && s.far < 3.9 && s.low > -1.75 && s.chimes >= 2, JSON.stringify(s));
        return s;
      });
      await check('globe: with both hands it is a storm', async () => {
        const s = await g(() => {
          sill.fresh('both');
          sill.tap('globe');
          return [sill.held(), sill.shake(10)];
        });
        await h.shot(`globe-both${suffix}`);
        assert.deepEqual(s[0], { left: 'globe', right: 'globe' });
        assert(s[1].falling > 0.9 && s[1].stir > 0.7, JSON.stringify(s));
        return s[1].stir;
      });
      await check('globe: he watches the snow and calms down, a little less tired; not when it lies, not inside-out, not under a blanket', async () => {
        const s = await g((game) => {
          const { gotchii } = game;
          const seconds = (mode, before = () => {}) => {
            sill.fresh('right', { fatigue: 0.6 });
            before();
            if (mode) {
              sill.tap('globe');
              sill.shake(10);
              sill.tap([-9, 0, 13]);
              sill.away(0.2);
            }
            // The same time without it.
            else game.time.advance(4.8);
            const from = gotchii.care.fatigue;
            let most = 0;
            for (let i = 0; i < 6; i++) {
              game.time.advance(0.5);
              most = Math.max(most, gotchii.snow);
            }
            return { change: gotchii.care.fatigue - from, most };
          };
          return { still: seconds(false), snow: seconds(true) };
        });
        await h.shot(`globe-him${suffix}`);
        const not = await g((game) => {
          const { gotchii } = game;
          const tell = () => {
            gotchii.marvel({ point: game.camera.position, amount: 1, dt: 0.1, by: 'globe' });
            game.time.advance(0.5);
            return gotchii.snow;
          };
          sill.fresh('right');
          game.time.advance(6);
          const out = [];
          sill.inside();
          out.push(tell() < 0.05);
          gotchii.flip(false);
          game.time.advance(3);
          const { guest } = game.slots; // the blanket is at the bed
          game.slots.guest = (slot) => (slot === 'gotchii.cover' ? { id: 'blanket', def: {} } : guest(slot));
          out.push(tell() < 0.05);
          game.slots.guest = guest;
          return out;
        });
        assert(s.snow.most > 0.7 && s.still.most < 0.05 && s.snow.change < s.still.change - 0.004, JSON.stringify(s));
        assert.deepEqual(not, [true, true]);
        return s;
      });
      await check('globe: the wind of the fan stirs it a little, and it stays where it is; through the magnifying glass somebody waves', async () => {
        const s = await g((game) => {
          sill.fresh('right');
          sill.tap([0, 0, 24]);
          // Room for one more at a time on a small desk.
          const out = { fan: game.objects.spawn('handfan') };
          const it = sill.of('globe');
          const { x, z } = it.spot;
          sill.tap('handfan');
          sill.act();
          game.debug.moveTo('globe');
          game.time.advance(3);
          out.wind = it.snows();
          out.stays = it.spot.x === x && it.spot.z === z;
          game.controls.drop('all');
          game.time.advance(1);
          game.objects.unspawn('handfan');
          // On the narrow desk the only free place would be behind him.
          sill.of('towel').onRelease({ spot: { slot: 'basin.edge' } });
          game.time.advance(1.5);
          out.lens = game.objects.spawn('magnifier');
          sill.tap('magnifier');
          out.taken = sill.held().right;
          const at = game.debug.screenOf('globe');
          // The glass stands above the hand, to one side of it: look for the place.
          for (const [dx, dy] of [0, 40, 80, 120].flatMap((y) => [0, 30, -30, 60, -60].map((x) => [x, y]))) {
            game.debug.pointer('move', at.x + dx, at.y + dy);
            game.time.advance(0.8);
            out.view = sill.of('magnifier').shows().view;
            if (out.view === 'globe') break;
          }
          return out;
        });
        await h.shot(`globe-lens${suffix}`);
        await g((game) => (game.controls.drop('all'), game.time.advance(1), game.objects.unspawn('magnifier'), null));
        assert(s.fan && s.lens && s.taken === 'magnifier' && s.stays && s.wind.falling > 0.1 && s.wind.stir <= 0.45 && s.view === 'globe', JSON.stringify(s));
        return s;
      });
      await check('globe: classic; a reload keeps its place, Reset › Scene takes it home and the snow lies', async () => {
        const left = await g(async (game) => {
          sill.fresh('right');
          sill.put('globe', 0, 15);
          await game.store.save();
          return { ...sill.of('globe').spot };
        });
        await open('renderer=classic');
        const back = await g(() => {
          const spot = { ...sill.of('globe').spot };
          sill.tap('globe');
          sill.shake(10);
          return spot;
        });
        await h.shot(`globe-classic${suffix}`);
        const after = await g((game) => {
          game.reset.scene();
          game.time.advance(1);
          return [sill.held().right, sill.of('globe').snows().falling, sill.of('globe').spot.z !== 15, solid.faults(), game.debug.errors];
        });
        assert.deepEqual([back.x, back.z, after], [left.x, left.z, [null, 0, true, [], []]]);
      });
      await sounds(['globe.grab', 'globe.spread', 'globe.land', 'globe.shake', 'globe.chime']);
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
