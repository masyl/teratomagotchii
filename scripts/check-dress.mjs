#!/usr/bin/env bun
/**
 * What Gotchii wears and is groomed with, at home before the wardrobe mirror (ARCHITECTURE §9.11), with the player's pointer: what each does on
 * him and with the other things, what is saved, the resets, the pictures of both renderers. Every package real, at both sizes.
 * bun scripts/check-dress.mjs [hat|sock|puppet|comb|scissors]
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
  const narrow = innerWidth < 500;
  window.dress = {
    log: [],
    /** Everything at its start, the hands empty, he is well. */
    fresh(mode, care = {}) {
      controls.drop('all');
      game.reset.scene();
      gotchii.reset();
      controls.setMode(mode);
      dress.away(2);
      gotchii.setCare({ hunger: 0, dirt: 0, tangle: 0, fatigue: 0, wet: 0, ...care });
      dress.log.length = 0;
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
    /** A press on him where nothing he wears is before him. */
    him: (settle = 1.2) => dress.tap(dress.belly(), settle),
    belly: () => gotchii.center().add({ x: 0, y: -0.6, z: 5 }).toArray(),
    /** Rubs the held tool over a blotch of his hair (0: his head, 1: his right side) for `seconds`. */
    rub(seconds, blotch = 0) {
      const [ax, ay, az] = blotch ? [5.7, 4, 2.4] : [-2, 6.6, 2];
      const { x: cx, y: cy, z: cz } = gotchii.center();
      const at = (s) => debug.screenOf([cx + ax + 1.3 * Math.sin(s * 14), cy + ay + 0.3 * Math.cos(s * 9), cz + az]);
      debug.moveTo([cx + ax, cy + ay, cz + az]);
      time.advance(0.6);
      const from = at(0);
      debug.pointer('down', from.x, from.y);
      for (let s = 0; s < seconds; s += 1 / 60) {
        const { x, y } = at(s);
        debug.pointer('move', x, y);
        time.advance(1 / 60);
      }
      const end = at(seconds);
      debug.pointer('up', end.x, end.y);
      time.advance(0.1);
    },
    away: (seconds = 1.5) => (debug.moveTo([narrow ? 9 : 20, 0, 15]), time.advance(seconds)),
    of: (id) => objects.get(id),
    act: (settle = 0.7) => (document.querySelector('[data-ui="action"]').click(), time.advance(settle)),
    put(id, x, z) {
      const it = objects.get(id);
      it.spot = null;
      it.onRelease({ spot: game.placement.find(it, { x, z }) });
      time.advance(0.8);
    },
    /** Worn without the hands. */
    wear(id, slot) {
      const it = objects.get(id);
      it.onRelease({ sides: ['right'], spot: { slot } });
      time.advance(1);
      return it.slot;
    },
  };
  for (const name of ['felt', 'act']) game.events.on(name, ({ how, what, id }) => dress.log.push(how ?? `${id}.${what}`));
  return null;
}

async function suite(size) {
  const tag = size.join('x');
  const suffix = size[0] < 500 ? `-${tag}` : '';
  const h = await launch({ query: 'footsteps=0&scene=mirror', size });
  const g = h.game;
  const open = async (query = '') => {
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
      console.log(`FAIL  ${tag} ${what}\n      ${String(err.message).slice(0, 900)}`);
    }
  };
  /** The effects by these names, computed offline: loud enough, not too loud, and over in time. What they sound like, no check can say. */
  const sounds = (names) => check(`sounds of ${names.join(', ')}`, async () => {
    const peaks = await g(async (_, names) => {
      const [{ EFFECTS }, { playShot }, { createMaster }] = await Promise.all(['effects', 'voice', 'engine'].map((file) => import(`/src/sound/${file}.js`)));
      const out = {};
      for (const name of names) {
        const tops = [];
        for (const [strength, pitch] of [[1, 1], [0, 0.94], [0.5, 1.06]]) {
          const ctx = new OfflineAudioContext(1, 3 * 48000, 48000);
          const master = createMaster(ctx);
          master.volume.value = 1;
          master.output.connect(ctx.destination);
          playShot(ctx, EFFECTS[name], { strength, pitch }, master.input, () => {});
          const data = (await ctx.startRendering()).getChannelData(0);
          const top = (part) => part.reduce((max, x) => Math.max(max, Math.abs(x)), 0);
          tops.push(top(data));
          if (top(data.subarray(2.8 * 48000)) > 1e-4) tops.push(Infinity);
        }
        out[name] = [Math.min(...tops), Math.max(...tops)];
      }
      return out;
    }, names);
    for (const [name, [low, high]] of Object.entries(peaks)) assert(low > 0.045 && high < 0.75, `${name}: ${low}, ${high}`);
    return Object.fromEntries(Object.entries(peaks).map(([name, [low, high]]) => [name, [+low.toFixed(2), +high.toFixed(2)]]));
  });
  /** Every thing of the place has room, in both layouts, and none stands in another. */
  const home = (ids) => check('everything of the place is there, in view, on squares of its own', async () => {
    await open('fresh=1&scene=mirror');
    const s = await g((game) => {
      dress.fresh('right');
      const off = ({ x, y }) => x < 8 || x > innerWidth - 8 || y < 60 || y > innerHeight - 60;
      return { here: game.objects.list.map(({ id }) => id), faults: solid.faults(), off: game.objects.list.filter((it) => off(game.debug.screenOf(it.id))).map(({ id }) => id), free: game.placement.state().free, spots: game.objects.list.map(({ spot }) => [spot.x, spot.z].map((v) => +v.toFixed(1))) };
    });
    await h.shot(`dress-home${suffix}`);
    assert.deepEqual([s.here, s.faults, s.off], [ids, [], []], JSON.stringify(s));
    return s;
  });
  /** The same moment in the classic renderer, and with the eyes of Toma. */
  const others = async (name) => {
    await g((game) => (game.pipeline.setRenderer('classic'), game.time.advance(0.02)));
    await h.shot(`${name}-classic${suffix}`);
    await g((game) => (game.pipeline.setRenderer('stable'), game.vision.set('toma'), game.time.advance(0.02)));
    await h.shot(`${name}-toma${suffix}`);
    await g((game) => (game.vision.set('full'), game.time.advance(0.02)));
  };
  const reload = async () => {
    await g((game) => game.store.save());
    await open('');
  };

  try {
    await home(['camera', 'hat', 'sock', 'comb', 'scissors']);
    if (!only || only === 'hat') {
      await check('hat: in two hands it goes on right: he settles, sees, eats; in one hand it was hanging', async () => {
        await g(() => (dress.fresh('right'), dress.tap('hat'), null));
        await h.shot(`hat-one${suffix}`);
        const one = await g((game) => game.controls.state().holding);
        assert.deepEqual(one, { left: null, right: 'hat' });
        await g(() => (dress.fresh('both'), dress.tap('hat'), dress.belly(), null));
        await g((game) => (game.debug.moveTo(dress.belly()), game.time.advance(0.6), null));
        await h.shot(`hat-two${suffix}`);
        const s = await g((game) => {
          const out = { held: game.controls.state().holding, landing: game.controls.landing('left')?.slot };
          dress.him(1.5);
          dress.away(3);
          const { gotchii } = game;
          Object.assign(out, { slot: dress.of('hat').slot, log: [...dress.log], blind: gotchii.blind, dozing: gotchii.dozing, faults: solid.faults() });
          gotchii.setCare({ hunger: 0.6 });
          out.eats = gotchii.applyCare({ kind: 'treat', amount: 0.2, point: gotchii.mouthWorld(), tool: 'candy-1' }) > 0;
          return out;
        });
        await h.shot(`hat-on${suffix}`);
        await others('hat-on');
        assert.deepEqual(s, { held: { left: 'hat', right: 'hat' }, landing: 'gotchii.hat', slot: 'gotchii.hat', log: ['hat.on'], blind: false, dozing: false, faults: [], eats: true });
      });

      await check('hat: he goes to another place in it, a reload keeps it on him, a reset sends it home', async () => {
        const s = await g(async (game) => {
          const go = async (id) => {
            const there = game.scenes.goTo(id, { fade: 0 });
            game.time.advance(0.1);
            await there;
            game.time.advance(1);
          };
          await go('desk');
          const out = { desk: dress.of('hat')?.slot, faults: solid.faults() };
          return out;
        });
        await h.shot(`hat-desk${suffix}`);
        assert.deepEqual(s, { desk: 'gotchii.hat', faults: [] });
        await reload();
        const again = await g(async (game) => {
          game.time.advance(0.5);
          const out = { at: game.scenes.current.id, slot: dress.of('hat')?.slot };
          game.reset.scene();
          game.time.advance(1);
          out.reset = !!dress.of('hat');
          const there = game.scenes.goTo('mirror', { fade: 0 });
          game.time.advance(0.1);
          await there;
          game.time.advance(0.5);
          out.home = [dress.of('hat')?.slot, !!dress.of('hat')?.spot];
          return out;
        });
        assert.deepEqual(again, { at: 'desk', slot: 'gotchii.hat', reset: false, home: [null, true] });
      });

      await check('hat: in one hand it comes down over his eyes: he freezes, then sleeps and rests; a poke wakes him; off, he sees', async () => {
        const s = await g((game) => {
          const { gotchii } = game;
          dress.fresh('right', { fatigue: 0.8 });
          dress.tap('hat');
          game.debug.moveTo(dress.belly());
          game.time.advance(0.5);
          const out = { landing: game.controls.landing('right')?.slot };
          dress.him(1.2);
          dress.away(1);
          Object.assign(out, { slot: dress.of('hat').slot, frozen: [gotchii.blind, gotchii.dozing], dazzled: gotchii.dazzle(), mash: gotchii.mash(1) });
          return out;
        });
        await h.shot(`hat-down${suffix}`);
        const t = await g((game) => {
          const { gotchii } = game;
          const out = {};
          game.time.advance(4);
          const before = gotchii.care.fatigue;
          game.time.advance(10);
          out.dozing = gotchii.dozing;
          out.rests = before - gotchii.care.fatigue;
          out.faults = solid.faults();
          return out;
        });
        await h.shot(`hat-doze${suffix}`);
        await others('hat-down');
        const u = await g((game) => {
          const { gotchii } = game;
          const out = { log: dress.log.filter((what) => what !== 'stroke') };
          dress.him(0.5);
          out.poked = [dress.log.includes('poke'), gotchii.dozing, gotchii.blind];
          game.time.advance(4);
          out.again = gotchii.dozing;
          dress.log.length = 0;
          dress.tap('hat', 0.6); // taken with a click, and carried away at once
          out.held = game.controls.state().holding.right;
          game.time.advance(0.5);
          out.off = [gotchii.blind, gotchii.dozing, dress.log.includes('hat.off')];
          return out;
        });
        assert.deepEqual(s, { landing: 'gotchii.eyes', slot: 'gotchii.eyes', frozen: [true, false], dazzled: false, mash: false });
        assert(t.dozing && t.rests > 0.05 && !t.faults.length, JSON.stringify(t));
        assert.deepEqual(u, { log: ['hat.down', 'freeze', 'doze'], poked: [true, false, true], again: true, held: 'hat', off: [false, false, true] });
        return { rests: +t.rests.toFixed(3) };
      });

      await check('hat: whisked off he starts; turning inside-out throws it off; no towel, rabbit or blanket on it', async () => {
        const s = await g((game) => {
          const { gotchii, slots } = game;
          const out = {};
          dress.fresh('right');
          dress.wear('hat', 'gotchii.eyes');
          dress.tap('hat', 0);
          const { x, y } = game.debug.screenOf([innerWidth < 500 ? 10 : 24, 4, 8]);
          for (let i = 0; i < 20; i++) (game.debug.pointer('move', x, y), game.time.advance(1 / 60));
          game.time.advance(0.3);
          out.startle = dress.log.includes('startle');
          dress.fresh('right');
          dress.wear('hat', 'gotchii.hat');
          const guest = (id, slot) => slots.open({ id, fits: [{ slot }] }, slot);
          out.closed = ['top', 'cover', 'eyes'].map((name) => guest('towel', `gotchii.${name}`));
          gotchii.flip(true);
          game.time.advance(3);
          out.flipped = [gotchii.flipped, dress.of('hat').slot, !!dress.of('hat').spot, solid.faults()];
          out.shut = ['hat', 'eyes'].map((name) => guest('hat', `gotchii.${name}`));
          return out;
        });
        assert.deepEqual(s, { startle: true, closed: [false, false, false], flipped: [true, null, true, []], shut: [false, false] });
      });

      await check('hat and sock: they follow him, lifted, squeezed, pressed and shaken, and his skin never comes through', async () => {
        const s = await g(async (game) => {
          const { Raycaster, Vector3 } = await import('/node_modules/three/build/three.module.js').catch(() => import('three'));
          const { gotchii } = game;
          const out = {};
          for (const slot of ['gotchii.hat', 'gotchii.eyes', 'gotchii.sock', 'gotchii.bag']) {
            dress.fresh('both', { hunger: 1, dirt: 1, tangle: 1, fatigue: 1 });
            const id = slot === 'gotchii.hat' || slot === 'gotchii.eyes' ? 'hat' : 'sock';
            if (slot === 'gotchii.bag') (gotchii.flip(true), game.time.advance(3));
            dress.wear(id, slot);
            const it = dress.of(id);
            let worst = -9;
            let hits = 0;
            const shown = (o) => !o || (o.visible && shown(o.parent));
            const look = () => {
              // From outside to his middle: the wool comes before the skin, wherever there is wool.
              const { object3D } = game.interactables.get('gotchii');
              object3D.updateMatrixWorld(true);
              const middle = gotchii.center();
              const caster = new Raycaster();
              const bag = [];
              object3D.children[0].traverse((o) => o.isMesh && o.visible && bag.push(o));
              for (const mesh of [...bag]) mesh.geometry.computeBoundingSphere();
              it.object3D.traverse((o) => o.isMesh && o.geometry.computeBoundingSphere());
              for (let i = 0; i < 60; i++) {
                const a = i * 2.4;
                const up = 0.35 + 0.65 * ((i % 12) / 11);
                const way = new Vector3(Math.sin(a) * Math.sqrt(1 - up * up), up, Math.cos(a) * Math.sqrt(1 - up * up));
                caster.set(middle.clone().addScaledVector(way, 30), way.clone().negate());
                const [wool] = caster.intersectObject(it.object3D, true).filter(({ object }) => shown(object));
                const [skin] = caster.intersectObjects(bag, false);
                // Through an opening of it the ray meets the wool behind him: that is no wool over this spot.
                if (wool && skin && wool.distance < 30) (hits++, (worst = Math.max(worst, wool.distance - skin.distance)));
              }
            };
            look();
            dress.him(0.6);
            look();
            out[`${slot} held`] = gotchii.state().heldBy.length;
            game.debug.pointer('wheel', 0, 0, { deltaY: 300 });
            for (let i = 0; i < 12; i++) {
              const { x, y } = game.debug.screenOf([i % 2 ? 6 : -6, 8, 4]);
              game.debug.pointer('move', x, y);
              game.time.advance(0.12);
              look();
            }
            game.controls.drop('all');
            for (let i = 0; i < 8; i++) (game.time.advance(0.08), look());
            out[slot] = +worst.toFixed(2);
            out[`${slot} hits`] = hits;
          }
          return out;
        });
        assert(s['gotchii.hat held'] === 2 && s['gotchii.hat'] < 0.35 && s['gotchii.eyes'] < 0.35 && s['gotchii.sock'] < 0.35 && s['gotchii.bag'] < 0.35 && s['gotchii.bag held'] === 2 && s['gotchii.hat hits'] > 300 && s['gotchii.sock hits'] > 300 && s['gotchii.bag hits'] > 100 && s['gotchii.eyes hits'] > 300, JSON.stringify(s));
        return s;
      });
      await sounds(['hat.grab', 'hat.spread', 'hat.land', 'hat.on', 'hat.down', 'hat.off', 'gotchii.freeze', 'gotchii.doze']);
    }
    if (!only || only === 'sock') {
      await check('sock: a costume, right side out: his eyes come out of the hole and see; no care, no food reaches him; his hair and mouth are under it', async () => {
        await g(() => (dress.fresh('right', { dirt: 0.5, hunger: 0.7 }), dress.tap('sock'), null));
        await h.shot(`sock-one${suffix}`);
        const s = await g((game) => {
          const { gotchii } = game;
          game.debug.moveTo(dress.belly());
          game.time.advance(0.5);
          const out = { held: game.controls.state().holding, landing: game.controls.landing('right')?.slot };
          dress.him(1.5);
          dress.away(2);
          Object.assign(out, { slot: dress.of('sock').slot, log: [...dress.log], blind: gotchii.blind, wrapped: gotchii.wrapped, faults: solid.faults() });
          const point = gotchii.mouthWorld();
          out.care = ['treat', 'wash', 'brush'].map((kind) => gotchii.applyCare({ kind, amount: 0.2, point, tool: 'spoon' }));
          const stop = game.events.on('offer', () => out.care.push('fed'));
          gotchii.applyCare({ kind: 'feed', amount: 0.2, point, tool: 'spoon' });
          stop();
          out.dazzled = dress.log.length;
          gotchii.dazzle();
          out.dazzled = dress.log.includes('dazzle');
          return out;
        });
        await h.shot(`sock-on${suffix}`);
        await g((game) => (game.time.advance(3), dress.wear('hat', 'gotchii.hat')));
        await h.shot(`sock-outfit${suffix}`);
        await others('sock-outfit');
        const t = await g((game) => ({ slots: ['hat', 'sock'].map((id) => dress.of(id).slot), faults: solid.faults() }));
        assert.deepEqual(s, { held: { left: null, right: 'sock' }, landing: 'gotchii.sock', slot: 'gotchii.sock', log: ['sock.on'], blind: false, wrapped: true, faults: [], care: [0, 0, 0], dazzled: true });
        assert.deepEqual(t, { slots: ['gotchii.hat', 'gotchii.sock'], faults: [] });
      });

      await check('sock: the outfit goes along, is kept over a reload; he is lifted in it; taken by its cuff it comes off', async () => {
        await reload();
        const s = await g((game) => {
          game.time.advance(1);
          const out = { slots: ['hat', 'sock'].map((id) => dress.of(id).slot) };
          game.controls.setMode('both');
          dress.him(0.6);
          out.lifted = game.gotchii.state().heldBy.length;
          return out;
        });
        await h.shot(`sock-lifted${suffix}`);
        const t = await g((game) => {
          game.controls.drop('all');
          game.time.advance(1.5);
          game.controls.setMode('right');
          dress.away(1);
          dress.tap('sock', 0.8);
          return { held: game.controls.state().holding.right, hat: dress.of('hat').slot, wrapped: game.gotchii.wrapped, off: dress.log.includes('sock.off') };
        });
        assert.deepEqual([s, t], [{ slots: ['gotchii.hat', 'gotchii.sock'], lifted: 2 }, { held: 'sock', hat: 'gotchii.hat', wrapped: false, off: true }]);
      });

      await check('sock: a sleeping bag, inside-out: he rests one and a half times as fast; the bottle goes in with him and he stays warm; turned back, all of it is off', async () => {
        const s = await g((game) => {
          const { gotchii } = game;
          const out = {};
          const rests = () => {
            gotchii.setCare({ fatigue: 0.9 });
            game.link.control('pulse', 15);
            game.time.advance(15);
            return 0.9 - gotchii.care.fatigue;
          };
          dress.fresh('right');
          gotchii.flip(true);
          game.time.advance(4);
          const bare = rests();
          dress.tap('sock');
          game.debug.moveTo(dress.belly());
          game.time.advance(0.5);
          out.landing = game.controls.landing('right')?.slot;
          dress.him(1.5);
          dress.away(1);
          out.slot = dress.of('sock').slot;
          out.times = +(rests() / bare).toFixed(2);
          out.faults = solid.faults();
          return out;
        });
        await h.shot(`sock-bag${suffix}`);
        const t = await g(async (game) => {
          const { gotchii } = game;
          const go = async (id) => {
            const there = game.scenes.goTo(id, { fade: 0 });
            game.time.advance(0.1);
            await there;
            game.time.advance(1);
          };
          const out = {};
          await go('bed');
          dress.tap('bottle', 0.8);
          await go('mirror');
          out.held = game.controls.state().holding.right;
          out.sock = dress.of('sock')?.slot;
          game.debug.moveTo(dress.belly());
          game.time.advance(0.5);
          out.landing = game.controls.landing('right')?.slot;
          dress.him(1.5);
          dress.away(12);
          out.slot = dress.of('bottle').slot;
          const warm = gotchii.heat;
          out.warm = warm > 0.6;
          out.faults = solid.faults();
          if (out.faults.length) out.where = game.objects.list.map((it) => [it.id, it.slot ?? [it.spot.x, it.spot.z]]);
          return out;
        });
        await h.shot(`sock-bottle${suffix}`);
        await others('sock-bottle');
        await reload();
        const u = await g((game) => {
          const { gotchii } = game;
          game.time.advance(1);
          const out = { kept: ['sock', 'bottle'].map((id) => dress.of(id)?.slot) };
          const bottle = dress.of('bottle');
          bottle.onRelease({ spot: game.placement.find(bottle, { x: 15, z: 5 }) });
          const warm = gotchii.heat;
          game.time.advance(10);
          out.cools = +(warm - gotchii.heat).toFixed(2);
          bottle.onRelease({ sides: ['right'], spot: { slot: 'gotchii.pocket' } });
          game.time.advance(1);
          gotchii.flip(false);
          game.time.advance(3);
          Object.assign(out, { after: ['sock', 'bottle'].map((id) => [dress.of(id).slot, !!dress.of(id).spot]), faults: solid.faults() });
          return out;
        });
        assert.deepEqual([s.landing, s.slot, s.faults], ['gotchii.bag', 'gotchii.bag', []], JSON.stringify(s));
        assert(s.times > 1.4 && s.times < 1.6, JSON.stringify(s));
        assert.deepEqual(t, { held: 'bottle', sock: 'gotchii.bag', landing: 'gotchii.pocket', slot: 'gotchii.pocket', warm: true, faults: [] });
        assert(u.cools < 0.1, JSON.stringify(u));
        assert.deepEqual([u.kept, u.after, u.faults], [['gotchii.bag', 'gotchii.pocket'], [[null, true], [null, true]], []]);
        return { times: s.times, cools: u.cools };
      });

      await check('sock: no blanket, towel or rabbit with it; a reset takes it home', async () => {
        const s = await g((game) => {
          dress.fresh('right');
          dress.wear('sock', 'gotchii.sock');
          const out = { closed: ['top', 'cover', 'bag', 'pocket'].map((name) => game.slots.open({ id: 'towel', fits: [{ slot: `gotchii.${name}` }] }, `gotchii.${name}`)) };
          game.reset.scene();
          game.time.advance(1);
          return { ...out, slot: dress.of('sock').slot, spot: !!dress.of('sock').spot, faults: solid.faults() };
        });
        assert.deepEqual(s, { closed: [false, false, false, false], slot: null, spot: true, faults: [] });
      });
      await sounds(['sock.grab', 'sock.land', 'sock.on', 'sock.tuck', 'sock.off']);
    }
    if (!only || only === 'puppet') {
      await open('fresh=1&scene=mirror');
      await sounds(['sock.puppet', 'sock.bare', 'sock.say', 'sock.nibble']);
      for (const side of ['right', 'left']) await check(`puppet on the ${side} hand: it has its own mind, talks, listens, teases him; the player has the other hand`, async () => {
        const s = await g((game, side) => {
          dress.fresh(side);
          dress.tap('sock');
          const button = document.querySelector('[data-ui="action"]');
          const out = { label: button.innerText };
          dress.act(1);
          const { controls } = game;
          const { sources, effectiveMode, holding } = controls.state();
          Object.assign(out, { sources, mode: effectiveMode, holding: holding[side], then: button.innerText });
          const sock = dress.of('sock');
          const did = new Set();
          // The player's hand on its own side.
          game.debug.moveTo([side === 'right' ? -14 : 14, 0, 14]);
          game.time.advance(1);
          dress.log.length = 0;
          let near = Infinity;
          let moved = 0;
          let last = null;
          const V = game.camera.position.constructor;
          const v = new V();
          for (let t = 0; t < 50; t += 1 / 30) {
            game.time.advance(1 / 30);
            did.add(sock.puppet().does);
            const at = game.hands[side].at.clone();
            moved = Math.max(moved, last ? at.distanceTo(last) * 30 : 0);
            last = at;
            if (Math.round(t * 30) % 6) continue;
            const middle = game.gotchii.center();
            sock.object3D.updateMatrixWorld(true);
            sock.object3D.traverseVisible((o) => {
              const p = o.geometry?.attributes.position;
              for (let i = 0; p && i < p.count; i++) near = Math.min(near, v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).distanceTo(middle));
            });
          }
          Object.assign(out, { did: [...did].sort(), says: dress.log.filter((it) => it === 'sock.say').length, nibbles: dress.log.filter((it) => it === 'sock.nibble').length, laughs: dress.log.includes('play'), near: +near.toFixed(1), pace: Math.round(moved), errors: game.debug.errors });
          return out;
        }, side);
        const other = side === 'left' ? 'right' : 'left';
        assert.deepEqual([s.label, s.then, s.sources[side], s.sources[other], s.mode, s.holding, s.errors], ['Put it on your hand', 'Take the puppet off', 'script', 'player', other, 'sock', []], JSON.stringify(s));
        assert.deepEqual(s.did, ['listen', 'look', 'player', 'talk', 'tease'], JSON.stringify(s));
        assert(s.says > 20 && s.says < 200 && s.nibbles > 1 && s.laughs, JSON.stringify(s));
        // It nibbles at him, and is never in him; nor does it jump about.
        assert(s.near > 5.5 && s.near < 11 && s.pace < 120, JSON.stringify(s));
        for (const does of ['talk', 'player']) {
          await g((game, does) => {
            for (let k = 0; k < 900 && dress.of('sock').puppet().does !== does; k++) game.time.advance(1 / 30);
            game.time.advance(0.5);
          }, does);
          await h.shot(`puppet-${side}-${does}${suffix}`);
        }
        return { says: s.says, nibbles: s.nibbles, near: s.near };
      });
      await check('puppet: the other hand combs him meanwhile, and it looks; the button is the comb\'s, then the puppet\'s; nothing that takes two hands', async () => {
        const s = await g((game) => {
          dress.fresh('right', { tangle: 0.6 });
          dress.tap('sock');
          dress.act(1);
          const { controls } = game;
          dress.tap('comb');
          const button = document.querySelector('[data-ui="action"]');
          const out = { both: { ...controls.state().holding }, button: button.innerText };
          const did = new Set();
          const before = game.gotchii.care.tangle;
          const off1 = game.events.on('care', () => did.add(dress.of('sock').puppet().does));
          for (let i = 0; i < 4; i++) dress.rub(3);
          off1();
          out.looks = did.has('work');
          out.combed = game.gotchii.care.tangle < before;
          dress.act(0.3);
          out.styled = button.innerText !== out.button;
          out.still = !!dress.of('sock').puppet();
          controls.drop('left', { force: true });
          game.time.advance(1);
          out.after = button.innerText;
          const why = [];
          const off = game.events.on('refuse', ({ id, why: what }) => why.push(id, what));
          dress.tap('camera');
          out.two = [why.slice(0, 2), controls.state().holding.left];
          controls.setMode('both');
          out.locked = controls.effectiveMode;
          dress.act(1); // off
          off();
          out.bare = { puppet: dress.of('sock').puppet(), holding: controls.state().holding.right, mode: controls.effectiveMode, forced: controls.forced, source: controls.sourceOf('right'), button: button.innerText };
          dress.act(1);
          controls.drop('all', { force: true });
          game.time.advance(1);
          out.dropped = [dress.of('sock').puppet(), controls.sourceOf('right'), controls.forced, !!dress.of('sock').spot, solid.faults()];
          return out;
        });
        assert.deepEqual([s.both, s.styled, s.still, s.after, s.locked], [{ left: 'comb', right: 'sock' }, true, true, 'Take the puppet off', 'left'], JSON.stringify(s));
        assert.deepEqual([s.looks, s.combed, s.two], [true, true, [['camera', 'busy'], null]], JSON.stringify(s));
        assert(s.button !== 'Take the puppet off', JSON.stringify(s));
        assert.deepEqual(s.bare, { puppet: null, holding: 'sock', mode: 'right', forced: null, source: 'player', button: 'Put it on your hand' }, JSON.stringify(s));
        assert.deepEqual(s.dropped, [null, 'player', null, true, []], JSON.stringify(s));
      });
      await check('puppet: it goes along to another place; he does not hear it under the blanket; a reset takes it off, and he can wear the sock', async () => {
        const s = await g(async (game) => {
          dress.fresh('right');
          dress.tap('sock');
          dress.act(1);
          const there = game.scenes.goTo('bed', { fade: 0 });
          game.time.advance(0.1);
          await there;
          game.time.advance(1);
          const out = { there: [dress.of('sock').puppet()?.side, game.controls.effectiveMode] };
          const blanket = dress.of('blanket');
          blanket.spot = null;
          blanket.onRelease({ sides: ['left'], spot: { slot: 'gotchii.cover' } });
          game.time.advance(6);
          dress.log.length = 0;
          game.time.advance(12);
          out.quiet = [game.gotchii.hidden, dress.log.filter((it) => it === 'sock.say').length];
          game.reset.scene();
          game.time.advance(1);
          const kept = dress.of('sock')?.puppet?.() ?? null;
          game.controls.drop('all', { force: true });
          out.reset = [kept, game.controls.sourceOf('right'), game.controls.forced];
          return out;
        });
        await h.shot(`puppet-reset${suffix}`);
        await open('fresh=1&scene=mirror');
        const worn = await g((game) => {
          dress.fresh('right');
          dress.tap('sock');
          dress.act(1);
          dress.act(1);
          game.debug.moveTo(dress.belly());
          game.time.advance(0.5);
          dress.him(1.5);
          return [dress.of('sock').slot, game.controls.forced, solid.faults()];
        });
        assert.deepEqual([s.there, s.quiet, s.reset], [['right', 'left'], [true, 0], [null, 'player', null]], JSON.stringify(s));
        assert.deepEqual(worn, ['gotchii.sock', null, []]);
      });
      await check('puppet: after a reload it is a sock again, on the trunk, and both hands are the player\'s', async () => {
        await open('fresh=1&scene=mirror');
        const on = await g(async (game) => {
          dress.fresh('right');
          dress.tap('sock');
          game.controls.action();
          game.time.advance(1);
          const out = !!dress.of('sock').puppet();
          await game.store.save();
          return out;
        });
        await open('');
        const s = await g((game) => {
          game.time.advance(1);
          const { forced, holding } = game.controls.state();
          return [dress.of('sock').puppet(), forced, holding, !!dress.of('sock').spot, solid.faults(), game.debug.errors];
        });
        assert.deepEqual([on, ...s], [true, null, null, { left: null, right: null }, true, [], []]);
      });
      await check('puppet: the classic renderer', async () => {
        await open('fresh=1&scene=mirror&renderer=classic');
        await g((game) => {
          dress.fresh('right');
          dress.tap('sock');
          dress.act(1);
          for (let k = 0; k < 900 && dress.of('sock').puppet().does !== 'talk'; k++) game.time.advance(1 / 30);
          game.time.advance(0.4);
        });
        await h.shot(`puppet-classic${suffix}`);
        await open('fresh=1&scene=mirror');
      });
    }

    if (!only || only === 'comb') {
      await check('comb: before the brush it snags, he jerks, no style; the button goes through the styles, in both languages', async () => {
        const s = await g((game) => {
          const { gotchii, controls, time } = game;
          dress.fresh('right', { tangle: 0.9 });
          dress.tap('comb');
          const button = () => document.querySelector('[data-ui="action"]').textContent.trim();
          const names = [button()];
          for (let i = 0; i < 3; i++) (dress.act(0.2), names.push(button()));
          game.i18n.setLang('fr');
          time.advance(0.1);
          names.push(button());
          game.i18n.setLang('en');
          time.advance(0.1);
          dress.log.length = 0;
          dress.rub(3);
          return { held: controls.state().holding.right, names, snags: dress.log.filter((how) => how === 'snag').length, tangle: gotchii.care.tangle, hair: gotchii.hair.map(({ style }) => style) };
        });
        await h.shot(`comb-snag${suffix}`);
        assert.deepEqual([s.held, s.names, s.hair], ['comb', ['Comb: parting', 'Comb: spikes', 'Comb: flat', 'Comb: parting', 'Peigne : raie'], [null, null, null]], JSON.stringify(s));
        assert(s.snags >= 3 && s.snags <= 6 && s.tangle < 0.9 && s.tangle > 0.8, JSON.stringify(s));
        const box = await h.page.locator('[data-ui="action"]').boundingBox();
        assert(box.x >= 0 && box.x + box.width <= size[0], JSON.stringify(box));
        return { snags: s.snags };
      });

      await check('comb: after it, parted, spiked, flat, in the glass too; a blotch at a time', async () => {
        const sets = [];
        for (const [i, style] of ['part', 'spike', 'flat'].entries()) {
          sets.push(await g((game, i) => {
            if (!i) {
              dress.fresh('right', { tangle: 0.1 });
              dress.tap('comb');
            } else dress.act(0.2);
            game.gotchii.setCare({ tangle: 0.1 });
            dress.rub(3.5);
            const one = game.gotchii.hair.map(({ style, set }) => [style, +set.toFixed(2)]);
            dress.rub(3.5, 1);
            dress.away(1);
            return [one, game.gotchii.hair.map(({ style, set }) => [style, +set.toFixed(2)])];
          }, i));
          await h.shot(`comb-${style}${suffix}`);
        }
        await others('comb-flat');
        for (const [i, style] of ['part', 'spike', 'flat'].entries()) {
          const [one, both] = sets[i];
          assert(one[0][0] === style && one[0][1] > 0.8 && one[1][0] !== style, JSON.stringify(sets));
          assert(both[1][0] === style && both[1][1] > 0.8, JSON.stringify(sets));
        }
        return sets.map(([, both]) => both);
      });

      await check('comb: damp hair takes it faster and holds it longer; soaked, brushed, tangled or under a hat it goes; kept over a reload; gone with a reset', async () => {
        const s = await g((game) => {
          const { gotchii } = game;
          const point = gotchii.center().add({ x: -2, y: 6.6, z: 1.6 });
          const comb = (seconds, wet = 0) => {
            gotchii.reset();
            gotchii.setCare({ wet });
            for (let i = 0; i < seconds * 10; i++) gotchii.applyCare({ kind: 'comb', amount: 0.1, point, tool: 'comb', style: 'spike' });
            return gotchii.hair[0].set;
          };
          dress.fresh('right');
          const out = { dry: comb(0.5), damp: comb(0.5, 0.3) };
          const left = (change, wet = 0) => {
            comb(3, wet);
            change();
            return +gotchii.hair[0].set.toFixed(2);
          };
          out.minutes = [left(() => gotchii.neglect(100)), left(() => (gotchii.setCare({ wet: 0.3 }), gotchii.neglect(100)), 0.3)];
          out.soaked = left(() => (gotchii.setCare({ wet: 1 }), gotchii.live(3, { ...gotchii.care, wet: gotchii.wet }), game.time.advance(3)));
          out.brushed = left(() => { for (let i = 0; i < 20; i++) gotchii.applyCare({ kind: 'brush', amount: 0.025, point, tool: 'brush' }); });
          out.tangled = left(() => (gotchii.setCare({ tangle: 0.8 }), gotchii.live(30, { ...gotchii.care, wet: gotchii.wet }), game.time.advance(30)));
          comb(3);
          dress.wear('hat', 'gotchii.hat');
          game.time.advance(12);
          out.hat = gotchii.hair[0].style;
          game.reset.scene();
          comb(3);
          return out;
        });
        assert(s.damp > s.dry * 1.4 && s.minutes[1] > s.minutes[0] + 0.1, JSON.stringify(s));
        assert(s.soaked < 0.6 && s.brushed === 0 && s.tangled < 0.6 && s.hat === 'flat', JSON.stringify(s));
        await g(() => (dress.tap('comb'), dress.act(0.2), null));
        await reload();
        const t = await g((game) => {
          const out = [game.gotchii.hair[0].style, game.gotchii.hair[0].set > 0.9, dress.of('comb').own.save()?.style, dress.of('comb').actionKey];
          game.controls.drop('all');
          game.reset.scene();
          out.push(dress.of('comb').actionKey, game.gotchii.hair[0].style);
          game.gotchii.reset();
          return [...out, game.gotchii.hair[0].style];
        });
        assert.deepEqual(t, ['spike', true, 'spike', 'action.comb.spike', 'action.comb.part', 'spike', null]);
        return s;
      });
      await check('comb: the address says the style, until the player does', async () => {
        await open('fresh=1&scene=mirror&comb=flat');
        const s = await g((game) => {
          const out = [dress.of('comb').own.how().style];
          dress.tap('comb');
          dress.act(0.2);
          out.push(dress.of('comb').own.how().style);
          game.controls.drop('all');
          game.reset.scene();
          return [...out, dress.of('comb').own.how().style];
        });
        assert.deepEqual(s, ['flat', 'part', 'part']);
      });
      await sounds(['comb.grab', 'comb.land', 'comb.style', 'gotchii.comb', 'gotchii.snag']);
    }
    if (!only || only === 'scissors') {
      await check('scissors: pressed on his hair they snip on, it gets short, tangle goes, dirt comes, tufts lie around him; on his face and in the air they cut nothing', async () => {
        const s = await g((game) => {
          const { gotchii, objects } = game;
          dress.fresh('right', { tangle: 0.6 });
          dress.tap('scissors');
          const out = { held: game.controls.state().holding.right, button: document.querySelector('[data-ui="action"]').textContent.trim() };
          dress.act();
          dress.him(1);
          out.nothing = [dress.log.filter((what) => what === 'scissors.snip').length > 0, gotchii.hairLong, objects.tufts.count];
          dress.rub(4);
          Object.assign(out, { long: gotchii.hairLong, tangle: gotchii.care.tangle, dirt: gotchii.care.dirt });
          game.time.advance(1);
          out.tufts = objects.tufts.count;
          return out;
        });
        await h.shot(`scissors-cut${suffix}`);
        await g(() => (dress.rub(4, 1), dress.away(2), null));
        await h.shot(`scissors-short${suffix}`);
        await others('scissors-short');
        assert.deepEqual([s.held, s.button, s.nothing], ['scissors', 'Snip', [true, 1, 0]], JSON.stringify(s));
        assert(s.long < 0.7 && s.tangle < 0.45 && s.dirt > 0.04 && s.dirt < 0.4 && s.tufts >= 4, JSON.stringify(s));
        return { long: +s.long.toFixed(2), tangle: +s.tangle.toFixed(2), dirt: +s.dirt.toFixed(2), tufts: s.tufts };
      });

      await check('scissors: kept over a reload; it grows back in ten minutes, some of it elsewhere; gone with the resets', async () => {
        const read = () => g((game) => ({ long: +game.gotchii.hairLong.toFixed(2), tufts: game.objects.tufts.state() }));
        const before = await read();
        await reload();
        const after = await read();
        assert(Math.abs(before.long - after.long) < 0.02 && after.long < 0.7, JSON.stringify([before.long, after.long]));
        assert.deepEqual(after.tufts, before.tufts);
        const s = await g((game) => {
          const { gotchii, objects } = game;
          game.controls.drop('all');
          const out = {};
          gotchii.neglect(300);
          out.half = gotchii.hairLong;
          gotchii.neglect(310);
          out.whole = gotchii.hairLong;
          out.elsewhere = gotchii.hairStrays;
          game.store.save();
          game.reset.scene();
          out.clean = objects.tufts.count;
          return out;
        });
        assert(s.half > after.long + 0.1 && s.half < 1 && s.whole === 1 && s.elsewhere > 0 && s.clean === 0, JSON.stringify(s));
        await h.shot(`scissors-grown${suffix}`);
        return s;
      });

      await check('scissors: tufts are wiped off by a hand pressed on the table and by the brush over them; the fan blows them away; they stay at their place', async () => {
        const s = await g(async (game) => {
          const { objects, gotchii, debug, time, controls } = game;
          const { tufts } = objects;
          const go = async (id) => {
            const there = game.scenes.goTo(id, { fade: 0 });
            time.advance(0.1);
            await there;
            time.advance(0.5);
          };
          const out = {};
          dress.fresh('right');
          const fill = () => {
            tufts.reset();
            for (let i = 0; i < 6; i++) tufts.drop(gotchii.center().add({ x: i % 2 ? 3 : -3, y: 5, z: 4 }));
            time.advance(1.5);
            return tufts.count;
          };
          out.full = fill();
          const dirt = gotchii.care.dirt;
          time.advance(10);
          out.dirties = gotchii.care.dirt - dirt > 0.005;
          // One pass of the bare hand over each of them that shows.
          const wipe = () => {
            for (const [x, z] of tufts.state()) {
              const from = debug.screenOf([x - 1, 0, z]);
              debug.moveTo([x - 1, 0, z]);
              time.advance(0.2);
              debug.pointer('down', from.x, from.y);
              time.advance(0.1);
              const to = debug.screenOf([x + 1, 0, z]);
              debug.pointer('move', to.x, to.y);
              time.advance(0.1);
              debug.pointer('up', to.x, to.y);
              time.advance(0.1);
            }
          };
          out.hovered = (debug.moveTo([tufts.state()[0][0], 0, tufts.state()[0][1]]), time.advance(0.5), tufts.count);
          wipe();
          out.wiped = [tufts.count < 3, dress.log.includes('tufts.sweep')];
          controls.drop('all');
          time.advance(1);
          out.again = fill() > 0;
          await go('desk');
          out.there = tufts.count;
          await go('mirror');
          out.back = tufts.count > 0;
          return out;
        });
        await h.shot(`scissors-wiped${suffix}`);
        const t = await g(async (game) => {
          const { tufts } = game.objects;
          const go = async (id) => {
            const there = game.scenes.goTo(id, { fade: 0 });
            game.time.advance(0.1);
            await there;
            game.time.advance(0.5);
          };
          const drop = () => { for (let i = 0; i < 6; i++) tufts.drop(game.gotchii.center().add({ x: 0, y: 5, z: 4 })); game.time.advance(1.5); };
          const out = {};
          // The brush over them, at the desk.
          await go('desk');
          drop();
          out.before = tufts.count;
          dress.tap('brush', 0.8);
          for (const [x, z] of tufts.state()) (game.debug.moveTo([x, 0, z]), game.time.advance(0.5));
          out.brushed = tufts.count;
          game.reset.scene();
          game.time.advance(1);
          tufts.reset();
          // The fan, brought in the hand from the windowsill, a tuft right in its wind.
          await go('window');
          dress.tap('handfan', 0.8);
          await go('desk');
          const fan = dress.of('handfan');
          if (fan) {
            for (let i = 0; i < 4; i++) drop();
            fan.onAction('primary', { sides: [] });
            // Pointed at one of them, as the player does.
            out.fan = game.controls.state().holding.right;
            const one = tufts.state()[0];
            out.windy = tufts.count;
            game.debug.moveTo([one[0], 0, one[1]]);
            const lay = tufts.count;
            game.time.advance(10);
            out.blown = [out.fan === 'handfan', tufts.count < lay || Math.hypot(tufts.state()[0][0] - one[0], tufts.state()[0][1] - one[1]) > 3];
            game.controls.drop('all');
            game.time.advance(1);
          }
          game.reset.scene();
          await go('mirror');
          return out;
        });
        assert.deepEqual([s.full >= 5, s.dirties, s.hovered === s.full, s.wiped, s.again, s.there, s.back], [true, true, true, [true, true], true, 0, true], JSON.stringify(s));
        assert(t.brushed < t.before / 2 && t.blown?.every(Boolean), JSON.stringify(t));
        return { ...t };
      });

      await check('scissors on the hat: two holes; then, pulled down, he looks out of them; kept; only the reset of the scene mends it', async () => {
        const s = await g((game) => {
          dress.fresh('right');
          dress.tap('scissors');
          game.debug.moveTo('hat');
          game.time.advance(0.6);
          const { x, y } = game.debug.screenOf('hat');
          game.debug.pointer('down', x, y);
          game.time.advance(1);
          game.debug.pointer('up', x, y);
          game.time.advance(1);
          return { holed: dress.of('hat').cutOpen, held: game.controls.state().holding.right, log: dress.log.filter((what) => what === 'hat.cut').length, wool: game.objects.tufts.count };
        });
        await h.shot(`scissors-hat${suffix}`);
        assert.deepEqual(s, { holed: true, held: 'scissors', log: 1, wool: 2 });
        const t = await g((game) => {
          game.controls.drop('all');
          game.time.advance(1);
          const slot = dress.wear('hat', 'gotchii.eyes');
          dress.away(5);
          return { slot, blind: game.gotchii.blind, dozing: game.gotchii.dozing };
        });
        await h.shot(`scissors-mask${suffix}`);
        assert.deepEqual(t, { slot: 'gotchii.eyes', blind: false, dozing: false });
        await reload();
        const u = await g((game) => {
          const out = [dress.of('hat').cutOpen];
          game.reset.scene();
          game.time.advance(1);
          return [...out, dress.of('hat').cutOpen];
        });
        assert.deepEqual(u, [true, false]);
      });

      await check('scissors: Reset › Gotchii gives him all his hair', async () => {
        assert.deepEqual(await g((game) => {
          dress.fresh('right');
          const { gotchii } = game;
          const point = gotchii.center().add({ x: -2, y: 6.6, z: 1.6 });
          for (let i = 0; i < 6; i++) gotchii.trim({ point, by: 'scissors' });
          const short = gotchii.hairLong < 0.8;
          gotchii.reset();
          return [short, gotchii.hairLong, gotchii.hairStrays];
        }), [true, 1, 0]);
      });
      await sounds(['scissors.grab', 'scissors.land', 'scissors.snip', 'hat.cut', 'tufts.sweep']);
    }
    const errors = await g((game) => game.debug.errors);
    assert.deepEqual(errors, []);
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
console.log('dress ok');
