#!/usr/bin/env bun
/**
 * The objects of the bed, at their place (ARCHITECTURE §9.7), with the player's pointer: what each does on Gotchii and with the other
 * things, what is saved, the resets, the pictures of both renderers. Every package real, at both sizes.
 * bun scripts/check-bed.mjs [blanket|pillow|bottle|rabbit|musicbox|flashlight]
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
  window.bed = {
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
      bed.felt.length = 0;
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
    /** A place on the screen where the pointer finds it, or null. */
    pointAt(id) {
      const middle = debug.screenOf(id);
      for (let r = 0; r < 90; r += 3) for (let a = 0; a < 12; a++) {
        const [x, y] = [middle.x + r * Math.cos(a / 2), middle.y + r * Math.sin(a / 2)];
        if (game.interactables.pick(game.pointer.ray((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2))?.it.id === id) return [x, y];
      }
      return null;
    },
    of: (id) => objects.get(id),
    /** What fatigue does in `seconds`, with what the game gives him for the time (inside out he rests by it). */
    rests(seconds = 5) {
      gotchii.setCare({ fatigue: 0.8 });
      const before = gotchii.care.fatigue;
      if (gotchii.flipped) game.link.control('pulse', 15);
      time.advance(15);
      return ((gotchii.care.fatigue - before) * seconds) / 15;
    },
    inside() {
      gotchii.flip(true);
      time.advance(3);
    },
  };
  game.events.on('felt', ({ how }) => bed.felt.push(how));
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
    if (!only || only === 'blanket') {
      await open('scene=bed');
      await check('blanket: folded on its squares, one hand bunches it up, two spread it, it goes back folded', async () => {
        const s = await g(() => {
          bed.fresh('right');
          const out = { faults: solid.faults(), home: { ...bed.of('blanket').spot } };
          bed.tap('blanket');
          out.one = bed.held();
          bed.tap([0, 0, 10]);
          out.down = [bed.held().right, !!bed.of('blanket').spot, solid.faults()];
          bed.fresh('both');
          bed.tap('blanket');
          out.two = bed.held();
          bed.tap([0, 0, 10]);
          out.after = [bed.held().right, solid.faults()];
          return out;
        });
        assert.deepEqual(s.faults, []);
        assert.deepEqual([s.one.right, s.down], ['blanket', [null, true, []]], JSON.stringify(s));
        assert.deepEqual([s.two, s.after], [{ left: 'blanket', right: 'blanket' }, [null, []]], JSON.stringify(s));
        return s.home;
      });
      await check('blanket: with one hand around him, his face free: he settles, and can be fed', async () => {
        const s = await g((game) => {
          bed.fresh('right', { hunger: 0.8 });
          bed.tap('blanket');
          game.debug.moveTo('gotchii');
          game.time.advance(0.6);
          const hint = game.outline?.spot ?? null;
          bed.tap('gotchii');
          bed.away(4);
          const out = { hint, slot: bed.of('blanket').slot, hidden: game.gotchii.hidden, spot: bed.of('blanket').spot ?? null };
          const before = game.gotchii.care.hunger;
          game.gotchii.applyCare({ kind: 'treat', amount: 1 });
          out.fed = game.gotchii.care.hunger - before;
          return out;
        });
        await h.shot(`blanket-cape${suffix}`);
        assert.deepEqual([s.slot, s.hidden], ['gotchii.top', false], JSON.stringify(s));
        assert(s.fed < 0, JSON.stringify(s));
      });
      await sounds(['blanket.tuck', 'blanket.loose']);
      await check('blanket: around him, a hand low on each side tucks it in under his chin: he settles and drowses, his mouth is free; lifted, it comes loose', async () => {
        const s = await g((game) => {
          bed.fresh('right');
          bed.tap('blanket');
          bed.tap('gotchii', 1.5);
          const blanket = bed.of('blanket');
          const acts = [];
          const off = game.events.on('act', ({ id, what, side }) => id === 'blanket' && acts.push(side ?? what));
          bed.pat = (side, up = -2) => {
            const { x, y, z } = game.gotchii.center();
            bed.tap([x + side * 5, y + up, z + 4]);
          };
          const out = { start: [game.gotchii.tucked, blanket.own.save().tucked] };
          bed.pat(0); // in the middle: no
          out.middle = blanket.own.save().tucked;
          bed.pat(-1);
          bed.away(1);
          out.one = [game.gotchii.tucked, blanket.own.save().tucked];
          bed.pat(1);
          bed.pat(1); // again: nothing more
          bed.away(4);
          out.both = [game.gotchii.tucked, blanket.own.save().tucked, blanket.slot, solid.faults()];
          out.felt = bed.felt.filter((how) => how === 'tucked').length;
          out.drowsy = game.gotchii.drowsy > 0.3;
          out.rests = bed.rests(10) < 0;
          // The upper edge is under his mouth.
          const [mouth, edge] = [game.gotchii.mouthWorld().y, []];
          blanket.object3D.updateMatrixWorld(true);
          blanket.object3D.traverseVisible((o) => {
            const at = o.geometry?.attributes.position;
            for (let k = 0; at && k < at.count; k++) {
              const v = game.camera.position.clone().fromBufferAttribute(at, k).applyMatrix4(o.matrixWorld);
              if (Math.abs(v.x - game.gotchii.mouthWorld().x) < 2 && v.z > game.gotchii.center().z + 5 && v.y < mouth + 2) edge.push(v.y);
            }
          });
          out.under = +(mouth - Math.max(...edge)).toFixed(1);
          game.gotchii.setCare({ hunger: 0.8 });
          game.gotchii.applyCare({ kind: 'treat', amount: 1 });
          out.fed = game.gotchii.care.hunger < 0.8;
          out.acts = [...acts];
          off();
          return out;
        });
        await h.shot(`blanket-tucked${suffix}`);
        const loose = await g((game) => {
          game.controls.setMode('both');
          game.time.advance(0.5);
          const { x, y, z } = game.gotchii.center();
          const acts = [];
          const off = game.events.on('act', ({ id, what }) => id === 'blanket' && acts.push(what));
          bed.tap([x, y - 4, z + 5]);
          const out = { held: bed.held().right, acts, tucked: game.gotchii.tucked, on: bed.of('blanket').slot };
          game.time.advance(0.5);
          off();
          return out;
        });
        assert.deepEqual([s.start, s.middle, s.one, s.both, s.felt, s.acts], [[false, undefined], undefined, [false, [true, false]], [true, [true, true], 'gotchii.top', []], 1, ['left', 'right']], JSON.stringify(s));
        assert(s.drowsy && s.rests && s.fed && s.under > 0.6 && s.under < 3, JSON.stringify(s));
        assert.deepEqual(loose, { held: 'gotchii', acts: ['loose'], tucked: false, on: 'gotchii.top' }, JSON.stringify(loose));
        return { under: s.under };
      });
      await check('blanket: tucked in on the pillow, kept by a reload, gone when it is taken and with a reset', async () => {
        const s = await g(async (game) => {
          bed.fresh('both');
          bed.tap('gotchii');
          bed.tap('pillow', 2);
          game.controls.setMode('right');
          game.time.advance(0.5);
          bed.tap('blanket');
          bed.tap('gotchii', 1.5);
          bed.pat(-1);
          bed.pat(1);
          bed.away(2);
          await game.store.save();
          return [game.gotchii.tucked, solid.faults()];
        });
        await open('renderer=classic');
        const kept = await g((game) => (game.time.advance(1), [game.gotchii.tucked, game.interactables.get('gotchii').slot, solid.faults()]));
        await h.shot(`blanket-tucked-classic${suffix}`);
        const gone = await g((game) => {
          bed.tap('blanket');
          const out = [bed.held().right ?? bed.held().left, game.gotchii.tucked, bed.of('blanket').own.save().tucked ?? null];
          game.reset.scene();
          game.time.advance(1);
          return [...out, bed.of('blanket').own.save().tucked ?? null, solid.faults()];
        });
        await open('fresh=1&scene=bed&tucked=1');
        const asked = await g((game) => {
          game.time.advance(0.5);
          game.controls.setMode('right');
          bed.tap('blanket');
          bed.tap('gotchii', 1.5);
          return game.gotchii.tucked;
        });
        await open('fresh=1&scene=bed');
        assert.deepEqual([s, kept, gone, asked], [[true, []], [true, 'pillow.seat', []], ['blanket', false, null, null, []], true]);
      });
      await check('blanket: with two hands over all of him; inside-out he rests faster under it', async () => {
        const s = await g((game) => {
          bed.fresh('both');
          bed.tap('blanket');
          bed.tap('gotchii');
          bed.away();
          const out = { slot: bed.of('blanket').slot, hidden: game.gotchii.hidden, dirt: game.gotchii.applyCare({ kind: 'wash', amount: 1 }) };
          bed.fresh('right');
          bed.inside();
          out.bare = bed.rests();
          bed.tap('blanket');
          bed.tap('gotchii');
          bed.away();
          out.inside = [bed.of('blanket').slot, game.gotchii.flipped];
          out.covered = bed.rests();
          return out;
        });
        await h.shot(`blanket-cover${suffix}`);
        assert.deepEqual([s.slot, s.hidden, s.dirt], ['gotchii.cover', true, 0], JSON.stringify(s));
        assert.deepEqual(s.inside, ['gotchii.cover', true], JSON.stringify(s));
        assert(s.bare < 0 && Math.abs(s.covered / s.bare - 1.6) < 0.1, JSON.stringify(s));
        return { bare: +s.bare.toFixed(4), covered: +s.covered.toFixed(4) };
      });
      await check('blanket: whisked off he startles, taken off slowly he does not', async () => {
        const s = await g((game) => {
          const off = (steps, seconds) => {
            bed.fresh('right');
            bed.tap('blanket');
            bed.tap('gotchii');
            bed.away();
            bed.felt.length = 0;
            game.debug.moveTo('blanket');
            game.time.advance(0.5);
            const from = game.debug.screenOf('blanket');
            const to = game.debug.screenOf([26, 0, 14]);
            game.debug.pointer('down', from.x, from.y);
            game.time.advance(0.05);
            game.debug.pointer('up', from.x, from.y);
            for (let i = 1; i <= steps; i++) {
              game.debug.pointer('move', from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps);
              game.time.advance(seconds / steps);
            }
            game.time.advance(0.5);
            return [bed.held().right, bed.felt.filter((how) => how === 'startle').length];
          };
          return { fast: off(4, 0.12), slow: off(30, 2.4) };
        });
        assert.deepEqual(s, { fast: ['blanket', 1], slow: ['blanket', 0] });
      });
      await check('blanket: it goes along with him, falls off when he turns, and is not shared with the rabbit', async () => {
        const s = await g((game) => {
          bed.fresh('right');
          bed.tap('blanket');
          bed.tap('gotchii');
          const out = {};
          bed.tap('rabbit');
          bed.tap('gotchii');
          out.rabbit = bed.of('rabbit').slot ?? null;
          bed.fresh('right');
          bed.tap('blanket');
          bed.tap('gotchii');
          bed.away();
          bed.inside();
          out.turned = [bed.of('blanket').slot ?? null, !!bed.of('blanket').spot, solid.faults()];
          return out;
        });
        assert.deepEqual(s, { rabbit: null, turned: [null, true, []] });
      });
      await check('blanket: a reload keeps it on him; Reset › Scene folds it again on the bed', async () => {
        await g(async (game) => {
          bed.fresh('both');
          bed.tap('blanket');
          bed.tap('gotchii');
          bed.away();
          await game.store.save();
        });
        await open('renderer=classic');
        const s = await g((game) => {
          game.time.advance(1);
          return [bed.of('blanket')?.slot, game.gotchii.hidden];
        });
        await h.shot(`blanket-classic${suffix}`);
        const after = await g((game) => {
          game.reset.scene();
          game.time.advance(1);
          return [bed.of('blanket').slot ?? null, !!bed.of('blanket').spot, game.gotchii.hidden, solid.faults()];
        });
        assert.deepEqual([s, after], [['gotchii.cover', true], [null, true, false, []]]);
      });
    }
    if (!only || only === 'pillow') {
      await open('fresh=1&scene=bed');
      const phone = size[0] < 500;
      if (!phone) await sounds(['pillow.stand', 'pillow.lay']);
      await check('pillow: on its own squares, he on his', async () => {
        const s = await g((game) => {
          bed.fresh('right');
          return [game.interactables.get('gotchii').slot, !!bed.of('pillow')?.spot, solid.faults()];
        });
        await h.shot(`pillow-start${suffix}`);
        assert.deepEqual(s, [null, true, []]);
      });
      if (!phone) await check('pillow: it takes both hands, and goes back to free squares', async () => {
        const s = await g((game) => {
          bed.fresh('right');
          bed.tap('pillow');
          const out = [bed.held(), game.controls.forced?.mode ?? game.controls.mode];
          bed.tap([3, 0, 12]);
          return [...out, bed.held().right, game.controls.mode, solid.faults()];
        });
        assert.deepEqual(s, [{ left: 'pillow', right: 'pillow' }, 'both', null, 'right', []]);
      });
      if (!phone) await check('pillow: pressed on him he flattens, lets go and he springs back; too long is told to the hook', async () => {
        const s = await g((game) => {
          bed.fresh('both');
          const him = game.interactables.get('gotchii');
          const told = [];
          const { soothe } = game.gotchii;
          game.gotchii.soothe = (what) => (told.push(what), soothe(what));
          const rest = him.crown();
          bed.tap('pillow');
          game.debug.moveTo('gotchii');
          game.time.advance(0.4);
          const { x, y } = game.debug.screenOf('gotchii');
          game.debug.pointer('down', x, y);
          game.time.advance(1.6);
          const out = { rest, low: him.crown(), gap: bed.of('pillow').object3D.position.y - 2.5 - him.crown(), gentle: told.some(({ amount }) => amount < 0) };
          game.time.advance(1.6);
          out.hard = told.some(({ state, amount, by }) => state === 'mood' && amount < 0 && by === 'pillow');
          out.harder = him.crown();
          game.debug.pointer('up', x, y);
          let high = 0;
          for (let i = 0; i < 30; i++) {
            game.time.advance(1 / 60);
            high = Math.max(high, him.crown());
          }
          game.time.advance(3);
          game.gotchii.soothe = soothe;
          return { ...out, high, after: him.crown(), felt: [...new Set(bed.felt)], still: bed.held().left };
        });
        assert(s.low < s.rest - 3 && Math.abs(s.gap) < 1.2 && s.harder < s.low - 0.4, JSON.stringify(s));
        assert(s.high > s.rest + 0.4 && Math.abs(s.after - s.rest) < 0.4, JSON.stringify(s));
        assert.deepEqual([s.gentle, s.hard, s.still], [false, true, 'pillow'], JSON.stringify(s));
        assert(s.felt.includes('squash') && s.felt.includes('spring'), JSON.stringify(s));
        return { rest: +s.rest.toFixed(1), low: +s.low.toFixed(1), high: +s.high.toFixed(1) };
      });
      await check('pillow: he sits on it, higher, goes along with it, and is lifted off it', async () => {
        const s = await g((game) => {
          bed.fresh('both');
          const him = game.interactables.get('gotchii');
          const out = {};
          bed.tap('gotchii');
          out.lifted = [bed.held().right, him.slot];
          bed.tap('pillow', 2);
          out.sat = [him.slot, him.spot, solid.faults()];
          out.high = him.object3D.position.y;
          // By a corner that shows under him.
          const { x, z } = bed.of('pillow').spot;
          bed.tap([x - 5, 2.4, z + 4.5]);
          out.held = bed.held().right;
          game.debug.moveTo([-4, 0, 6]);
          let worst = 0;
          for (let i = 0; i < 40; i++) {
            game.time.advance(1 / 60);
            const seat = game.slots.matrix(him, 'pillow.seat').elements;
            const p = him.object3D.position;
            worst = Math.max(worst, Math.hypot(p.x - seat[12], p.y - seat[13], p.z - seat[14]));
          }
          out.lag = worst;
          bed.tap([4, 0, 4], 2);
          out.down = [bed.held().right, him.slot, solid.faults()];
          return out;
        });
        await h.shot(`pillow-sat${suffix}`);
        assert.deepEqual([s.lifted, s.sat, s.held, s.down], [['gotchii', null], ['pillow.seat', null, []], 'pillow', [null, 'pillow.seat', []]], JSON.stringify(s));
        assert(s.high > 8 && s.lag < 0.01, JSON.stringify(s));
      });
      await check('pillow: the blanket over him there is a nest: hidden, and the best rest', async () => {
        const s = await g((game) => {
          bed.fresh('both');
          const him = game.interactables.get('gotchii');
          if (!him.slot) {
            bed.tap('gotchii');
            bed.tap('pillow', 2);
          }
          bed.tap('blanket');
          bed.tap('gotchii', 2);
          bed.away();
          const out = { nested: game.gotchii.nested, faults: solid.faults() };
          return out;
        });
        await h.shot(`pillow-nest${suffix}`);
        const rest = await g((game) => {
          const him = game.interactables.get('gotchii');
          game.gotchii.flip(true);
          game.time.advance(3);
          const fell = bed.of('blanket').slot ?? null;
          const seat = bed.rests();
          bed.tap('blanket');
          bed.tap('gotchii', 2);
          bed.away();
          return { fell, still: him.slot, factor: bed.rests() / seat, nested: game.gotchii.nested };
        });
        assert.deepEqual(s, { nested: true, faults: [] });
        assert(rest.fell === null && rest.still === 'pillow.seat' && rest.nested && Math.abs(rest.factor - 2.2) < 0.1, JSON.stringify(rest));
      });
      await check('pillow: stood up with the button it is a wall: beside him where there is room, behind him when that is pointed at; he leans on it and settles', async () => {
        const out = {};
        for (const where of ['beside', 'behind']) {
          const s = await g((game, where) => {
            bed.fresh('both');
            const him = game.interactables.get('gotchii');
            bed.act = () => document.querySelector('[data-ui="action"]').click();
            const lean = () => new (game.camera.matrixWorld.constructor)().copy(him.seat('cover', new (game.camera.matrixWorld.constructor)())).elements;
            const before = lean();
            bed.tap('pillow');
            const label = document.querySelector('[data-ui="action"]').innerText;
            bed.act();
            game.time.advance(0.5);
            const { x, z } = him.spot;
            // On a phone the free side is his left.
            const at = where === 'behind' ? [x, 0, z - 10] : [x + (innerWidth < 500 ? -9 : 9), 0, z + 1];
            game.debug.moveTo(at);
            game.time.advance(0.6);
            const hint = game.controls.landing('left')?.beside;
            const felt = bed.felt.length;
            bed.tap(at, 1);
            const wall = game.gotchii.wall;
            bed.away(4);
            const after = lean();
            const pillow = bed.of('pillow');
            return {
              label, hint, wall, up: pillow.own.save().up, label2: pillow.actionKey, squashed: bed.felt.slice(felt).includes('squash'), faults: solid.faults(),
              // Which way he leans, his up in the world, along x and z.
              lean: [after[4] - before[4], after[6] - before[6]].map((v) => +v.toFixed(2)), found: !!bed.pointAt('pillow'),
            };
          }, where);
          await h.shot(`pillow-wall-${where}${suffix}`);
          out[where] = s;
        }
        const side = phone ? 'left' : 'right';
        for (const [where, wall] of [['beside', side], ['behind', 'behind']]) {
          const s = out[where];
          assert.deepEqual([s.label, s.hint, s.wall, s.up, s.label2, s.squashed, s.faults, s.found], ['Stand it up', 'gotchii', wall, true, 'action.lay', false, [], true], JSON.stringify(s));
        }
        assert(out.beside.lean[0] * (phone ? -1 : 1) > 0.05 && out.behind.lean[1] < -0.05, JSON.stringify(out));
        return { beside: out.beside.lean, behind: out.behind.lean };
      });
      await check('pillow: the wall keeps spray, wind and light away from him on its side, and only there', async () => {
        const s = await g((game) => {
          bed.fresh('both');
          const him = game.interactables.get('gotchii');
          const pillow = bed.of('pillow');
          const V = game.camera.position.constructor;
          const at = him.object3D.position.clone();
          const from = (x, y, z) => at.clone().add(new V(x, y, z));
          const wall = (yaw, x, z) => {
            pillow.own.prepare({ up: true });
            const spot = game.placement.find(pillow, { x: him.spot.x + x, z: him.spot.z + z, yaw });
            pillow.object3D.position.set(spot.x, 2.5, spot.z);
            pillow.own.lay({ up: true });
            Object.assign(pillow, { spot, yaw: spot.yaw, slot: null, lying: true, falling: false });
            game.time.advance(0.2);
            return game.gotchii.wall;
          };
          const reached = (point) => {
            game.gotchii.setCare({ wet: 0, fatigue: 0 });
            game.gotchii.mist({ from: point, amount: 1, by: 'mister' });
            return game.gotchii.wet > 0;
          };
          const out = { without: reached(from(0, 2, -20)), wall: wall(0, 0, -11.4) };
          out.spray = [reached(from(0, 2, -20)), reached(from(0, 2, 20)), reached(from(20, 2, 0)), reached(from(0, 18, -14))];
          const count = (how) => bed.felt.filter((it) => it === how).length;
          const wind = (way) => {
            const before = count('blow');
            game.gotchii.blow({ way, amount: 1, dt: 1 / 60, by: 'handfan' });
            return count('blow') > before;
          };
          out.wind = [wind(new V(0, 0, 1)), wind(new V(0, 0, -1))];
          game.gotchii.shine({ from: from(0, 2, -20), amount: 1, dark: 1, dt: 1 / 60, by: 'flashlight' });
          game.time.advance(0.1);
          out.glow = game.gotchii.glow;
          return out;
        });
        assert.deepEqual(s, { without: true, wall: 'behind', spray: [false, true, true, true], wind: [false, true], glow: 0 }, JSON.stringify(s));
      });
      await check('pillow: the blanket over him and the wall is a fort: both under it, the best rest, and the pillow cannot be had until it is off', async () => {
        const out = {};
        for (const where of ['beside', 'behind']) {
          const s = await g((game, where) => {
            bed.fresh('both');
            const him = game.interactables.get('gotchii');
            const { x, z } = him.spot;
            bed.tap('pillow');
            bed.act();
            game.time.advance(0.5);
            bed.tap(where === 'behind' ? [x, 0, z - 10] : [x + (innerWidth < 500 ? -9 : 9), 0, z + 1], 1);
            bed.tap('blanket');
            bed.tap('gotchii', 2);
            bed.away();
            const wall = game.gotchii.wall;
            const at = game.gotchii.fort;
            return { wall, at: at && [Math.round(at.x), Math.round(at.z)], slot: bed.of('blanket').slot, faults: solid.faults(), found: bed.pointAt('pillow'), blanket: !!bed.pointAt('blanket') };
          }, where);
          await h.shot(`pillow-fort-${where}${suffix}`);
          out[where] = s;
          const glow = await g((game) => {
            // Lit from within, as the plain cover is.
            const light = (tent) => {
              const body = bed.of('blanket').body;
              body.userData.show({ hold: null, lies: 'gotchii.cover', width: 0, fort: game.gotchii.fort, light: { tent, dark: 1 } });
              const over = [];
              body.traverseVisible((o) => o.geometry?.attributes.color && over.push(o));
              const { array } = over[0].geometry.attributes.color;
              return [over.length, array.reduce((a, b) => a + b, 0) / array.length];
            };
            return [light(1), light(0)];
          });
          assert(glow[0][0] === 1 && glow[0][1] > 1.5 && Math.abs(glow[1][1] - 1) < 1e-6, JSON.stringify(glow));
        }
        const rest = await g((game) => {
          game.gotchii.flip(true);
          game.time.advance(3);
          const thrown = [bed.of('blanket').slot, game.gotchii.fort];
          const free = bed.rests();
          bed.tap('blanket');
          bed.tap('gotchii', 2);
          bed.away();
          const factor = bed.rests() / free;
          game.gotchii.flip(false);
          game.time.advance(3);
          return { thrown, factor, found: !!bed.pointAt('pillow'), faults: solid.faults() };
        });
        const side = phone ? ['left', [-11, 0]] : ['right', [11, 0]];
        for (const [where, [wall, at]] of [['beside', side], ['behind', ['behind', [0, -11]]]]) assert.deepEqual(out[where], { wall, at, slot: 'gotchii.cover', faults: [], found: null, blanket: true });
        assert.deepEqual([rest.thrown, rest.found, rest.faults], [[null, null], true, []], JSON.stringify(rest));
        assert(Math.abs(rest.factor - 2.2) < 0.1, JSON.stringify(rest));
      });
      await check('pillow: standing it takes nobody and nothing under it, and with him on it it is not stood up; a reload keeps it standing, Reset › Scene lays it down', async () => {
        const s = await g(async (game) => {
          bed.fresh('both');
          bed.tap('gotchii');
          bed.tap('pillow', 2);
          const { x, z } = bed.of('pillow').spot;
          bed.tap([x - 5, 2.4, z + 4.5]);
          const why = [];
          const off = game.events.on('refuse', ({ id, why: what }) => why.push(id, what));
          bed.act();
          game.time.advance(0.6);
          const out = { held: bed.held().right, why, up: !!bed.of('pillow').own.save().up };
          bed.fresh('both');
          bed.tap('pillow');
          bed.act();
          game.time.advance(0.5);
          out.slots = ['gotchii', 'musicbox'].map((id) => game.slots.open(game.interactables.get(id), id === 'gotchii' ? 'pillow.seat' : 'pillow.under'));
          const him = game.interactables.get('gotchii').spot;
          bed.tap([him.x, 0, him.z - 10], 2);
          out.at = { ...bed.of('pillow').spot };
          await game.store.save();
          return out;
        });
        assert.deepEqual([s.held, s.why, s.up, s.slots], ['pillow', ['pillow', 'busy'], false, [false, false]], JSON.stringify(s));
        await open('renderer=classic');
        const again = await g((game) => (game.time.advance(1), [bed.of('pillow').spot, game.gotchii.wall, solid.faults()]));
        await h.shot(`pillow-wall-classic${suffix}`);
        assert.deepEqual(again, [s.at, 'behind', []]);
        const fort = await g(async (game) => {
          game.controls.setMode('both');
          game.time.advance(1);
          bed.tap('blanket');
          bed.tap('gotchii', 2);
          bed.away();
          await game.store.save();
          return !!game.gotchii.fort;
        });
        await open('renderer=classic');
        const kept = await g((game) => (game.time.advance(1), [!!game.gotchii.fort, solid.faults()]));
        await h.shot(`pillow-fort-classic${suffix}`);
        assert.deepEqual([fort, ...kept], [true, true, []]);
        const after = await g((game) => (game.reset.scene(), game.time.advance(1), [!!bed.of('pillow').own.save().up, game.gotchii.wall, solid.faults()]));
        assert.deepEqual(after, [false, null, []]);
        await open('fresh=1&scene=bed&pillow=up');
        const asked = await g((game) => {
          game.time.advance(1);
          const up = !!bed.of('pillow').own.save().up;
          game.reset.scene();
          game.time.advance(1);
          return [up, !!bed.of('pillow').own.save().up, solid.faults()];
        });
        assert.deepEqual(asked, [true, false, []]);
        await open('fresh=1&scene=bed');
      });
      await check('pillow: a reload keeps all three together; the resets put him on the duvet', async () => {
        await g((game) => {
          bed.fresh('both');
          bed.tap('gotchii');
          bed.tap('pillow', 2);
          bed.tap('blanket');
          bed.tap('gotchii', 2);
          return game.store.save();
        });
        await open('renderer=classic');
        const s = await g((game) => {
          game.time.advance(1);
          return [game.interactables.get('gotchii').slot, bed.of('blanket').slot, solid.faults()];
        });
        await h.shot(`pillow-classic${suffix}`);
        const after = await g((game) => {
          const him = game.interactables.get('gotchii');
          const out = {};
          bed.fresh('both');
          bed.tap('gotchii');
          bed.tap('pillow', 2);
          out.sat = him.slot;
          game.reset.gotchii();
          game.time.advance(2);
          out.gotchii = [him.slot, solid.faults()];
          game.reset.scene();
          game.time.advance(2);
          out.scene = [him.slot, !!bed.of('pillow')?.spot, solid.faults()];
          return out;
        });
        assert.deepEqual(s, ['pillow.seat', 'gotchii.cover', []]);
        assert.deepEqual(after, { sat: 'pillow.seat', gotchii: [null, []], scene: [null, true, []] });
      });
    }
    if (!only || only === 'bottle') {
      await open('fresh=1&scene=bed');
      await g(() => {
        /** Hold the button down on his side for `seconds`, with what is in the hand. */
        bed.hold = (seconds) => {
          const game = window.__game;
          const { x, y, z } = game.interactables.get('gotchii').object3D.position;
          const at = [x + 3.5, y, z];
          game.debug.moveTo('gotchii');
          game.time.advance(0.4);
          const s = game.debug.screenOf(at);
          game.debug.pointer('down', s.x, s.y);
          game.time.advance(seconds);
          return () => (game.debug.pointer('up', s.x, s.y), game.time.advance(0.2));
        };
      });
      await check('bottle: on free squares, taken with one hand and with two', async () => {
        const s = await g((game) => {
          bed.fresh('right');
          const out = [solid.faults(), game.gotchii.heat];
          bed.tap('bottle');
          out.push(bed.held().right);
          bed.fresh('both');
          bed.tap('bottle');
          out.push(bed.held());
          return out;
        });
        await h.shot(`bottle-two${suffix}`);
        assert.deepEqual(s, [[], 0, 'bottle', { left: 'bottle', right: 'bottle' }]);
      });
      await check('bottle: held against him he leans into it and goes pinker; too long and he sweats, which is dirt; then it passes', async () => {
        const s = await g((game) => {
          bed.fresh('right');
          const told = [];
          const { soothe } = game.gotchii;
          game.gotchii.soothe = (what) => (told.push(what.state), soothe(what));
          /** How far his top is over to his side where the bottle is, per cm of height. */
          const lean = () => {
            const seat = game.interactables.get('gotchii').seat('cover', new (game.camera.matrixWorld.constructor)()).elements;
            return seat[4] / seat[5];
          };
          const upright = lean();
          bed.tap('bottle');
          const stop = bed.hold(3);
          const out = { leans: lean() - upright, heat: game.gotchii.heat, sweat: game.gotchii.sweat, dirt: game.gotchii.care.dirt };
          game.time.advance(8);
          Object.assign(out, { later: lean() - upright, late: game.gotchii.sweat, dirtier: game.gotchii.care.dirt - out.dirt });
          stop();
          game.gotchii.soothe = soothe;
          out.told = told.includes('warmth');
          return out;
        });
        await h.shot(`bottle-sweat${suffix}`);
        const after = await g((game) => (bed.fresh('right'), [game.gotchii.heat, game.gotchii.sweat]));
        assert(s.leans > 0.05 && s.later < -0.03, JSON.stringify(s));
        // (All of this dirt is his sweat: by the frames alone he gets no dirtier.)
        assert(s.heat > 0.9 && s.sweat < 0.05 && s.late > 0.6 && s.dirtier > 0.03 && s.told, JSON.stringify(s));
        assert.deepEqual(after, [0, 0]);
        return s;
      });
      await check('bottle: beside him it warms him a little; under the blanket much more, and it lasts', async () => {
        const s = await g((game) => {
          const out = {};
          const { gotchii } = game;
          bed.fresh('right');
          // Straight beside him, if there is room there.
          const him = game.interactables.get('gotchii').spot;
          const it = bed.of('bottle');
          const spot = game.placement.find(it, { x: him.x + 11.4, z: him.z, yaw: Math.PI / 2 });
          bed.tap('bottle');
          game.controls.drop('right', { force: true });
          it.onRelease({ spot });
          game.time.advance(10);
          out.beside = [Math.hypot(it.spot.x - him.x, it.spot.z - him.z) < 13, gotchii.heat];
          bed.fresh('both');
          bed.tap('blanket');
          bed.tap('gotchii');
          bed.tap('bottle');
          game.debug.moveTo('blanket');
          game.time.advance(0.6);
          out.hint = game.controls.landing('left')?.slot ?? null;
          bed.tap('blanket', 1);
          bed.away(8);
          out.under = [it.slot, gotchii.heat, solid.faults()];
          return out;
        });
        await h.shot(`bottle-under${suffix}`);
        const lasts = await g((game) => {
          const { gotchii } = game;
          const out = {};
          bed.tap('bottle');
          out.out = bed.held().right;
          bed.tap([0, 0, 14]);
          const warm = gotchii.heat;
          game.time.advance(5);
          out.covered = warm - gotchii.heat;
          bed.tap('blanket');
          bed.tap([0, 0, 14]);
          bed.away();
          const bare = gotchii.heat;
          game.time.advance(5);
          out.bare = bare - gotchii.heat;
          return out;
        });
        if (s.beside[0]) assert(s.beside[1] > 0.3 && s.beside[1] <= 0.41, JSON.stringify(s));
        assert.deepEqual([s.hint, s.under[0], s.under[2]], ['gotchii.under', 'gotchii.under', []], JSON.stringify(s));
        assert(s.under[1] > 0.7 && s.under[1] <= 0.81, JSON.stringify(s));
        assert(lasts.out === 'bottle' && lasts.covered >= 0 && lasts.bare > 5 * lasts.covered, JSON.stringify(lasts));
        return { beside: s.beside[0], ...lasts };
      });
      await check('bottle: a reload keeps it under the blanket and him warm; the blanket taken off, it lies on the table', async () => {
        await g(async (game) => {
          bed.fresh('both');
          bed.tap('blanket');
          bed.tap('gotchii');
          bed.tap('bottle');
          bed.tap('blanket', 1);
          bed.away(8);
          await game.store.save();
        });
        await open('renderer=classic');
        const s = await g((game) => (game.time.advance(1), [bed.of('bottle').slot, bed.of('blanket').slot, game.gotchii.heat > 0.6, solid.faults()]));
        await h.shot(`bottle-classic${suffix}`);
        const after = await g((game) => {
          game.controls.setMode('both');
          bed.tap('blanket');
          game.debug.moveTo([0, 0, 14]);
          game.time.advance(1.5);
          const out = [bed.held().left, bed.of('bottle').slot, !!bed.of('bottle').spot, solid.faults()];
          game.reset.scene();
          game.reset.gotchii();
          game.time.advance(1);
          return [...out, solid.faults(), game.gotchii.heat];
        });
        assert.deepEqual([s, after], [['gotchii.under', 'gotchii.cover', true, []], ['blanket', null, true, [], [], 0]]);
      });
    }
    if (!only || only === 'rabbit') {
      await open('fresh=1&scene=bed');
      await g(() => {
        const game = window.__game;
        /** The pointer to and fro near him for `seconds`, nothing pressed; → how far it is from him in the middle of it. */
        bed.wiggle = (seconds, { reach = 60, at = [0, 7, 11] } = {}) => {
          const { x, y } = game.debug.screenOf(at);
          for (let i = 0; i < seconds * 30; i++) {
            game.debug.pointer('move', x + reach * Math.sin(i * 0.75), y);
            game.time.advance(1 / 30);
          }
        };
        /** How far his top is over: [to the right, to the front]. */
        bed.lean = () => {
          const m = game.interactables.get('gotchii').seat('cover', new (game.camera.matrixWorld.constructor)()).elements;
          return [m[4] / m[5], m[6] / m[5]];
        };
        /** Sat beside him, on a side where there is room. */
        bed.beside = () => {
          const it = bed.of('rabbit');
          const him = game.interactables.get('gotchii').object3D.position;
          for (const id of ['bottle', 'musicbox', 'blanket']) if (game.interactables.get('gotchii').spot && Math.abs(bed.of(id).spot?.z - him.z) < 6 && innerWidth < 500) game.objects.get(id).onRelease({ spot: game.placement.find(bed.of(id), { x: 0, z: 14 }) });
          const spots = [-1, 1].map((side) => game.placement.find(it, { x: him.x + side * 12.4, z: him.z })).filter(Boolean);
          return spots.sort((a, b) => Math.hypot(a.x - him.x, a.z - him.z) - Math.hypot(b.x - him.x, b.z - him.z))[0];
        };
      });
      if (size[0] > 500) await sounds(['rabbit.grab', 'rabbit.land', 'rabbit.talk', 'gotchii.play', 'gotchii.sulk']);
      await check('rabbit: on free squares, in its own grid; taken with one hand, upright, and put back', async () => {
        const s = await g((game) => {
          bed.fresh('right');
          const out = [solid.faults()];
          bed.tap('rabbit');
          game.debug.moveTo([12, 0, 10]);
          game.time.advance(0.8);
          out.push(bed.held().right, game.pipeline.stable?.state().on.rabbit !== 'screen');
          return out;
        });
        await h.shot(`rabbit-held${suffix}`);
        const down = await g(() => {
          bed.tap([0, 0, 14]);
          bed.away();
          return [bed.held().right, !!bed.of('rabbit').spot, solid.faults()];
        });
        assert.deepEqual([s, down], [[[], 'rabbit', true], [null, true, []]]);
      });
      await check('rabbit: his eyes follow it; wiggled at him it is play, which tires him; held still, or far away, it is not', async () => {
        const s = await g((game) => {
          bed.fresh('right');
          bed.tap('rabbit');
          const out = {};
          const run = (what) => {
            bed.felt.length = 0;
            const before = game.gotchii.care.fatigue;
            what();
            return [bed.felt.filter((how) => how === 'play').length, +(game.gotchii.care.fatigue - before).toFixed(4)];
          };
          game.debug.moveTo([0, 7, 11]);
          game.time.advance(1.5);
          out.still = run(() => game.time.advance(3));
          out.near = run(() => bed.wiggle(3));
          const [x] = [-26];
          game.debug.moveTo([x, 0, 14]);
          game.time.advance(1);
          out.far = run(() => bed.wiggle(3, { at: [x, 0, 15], reach: 25 }));
          bed.wiggle(1);
          return out;
        });
        await h.shot(`rabbit-play${suffix}`);
        assert(s.still[0] === 0 && s.near[0] > 30 && s.near[1] > s.still[1] + 0.015, JSON.stringify(s));
        if (size[0] > 500) assert.equal(s.far[0], 0, JSON.stringify(s));
        return s;
      });
      await check('rabbit: the button makes it talk, and near him he answers', async () => {
        const s = await g((game) => {
          bed.fresh('right');
          bed.tap('rabbit');
          game.debug.moveTo([5, 7, 11]);
          game.time.advance(1);
          bed.felt.length = 0;
          const said = [];
          const off = game.events.on('act', ({ id, what }) => said.push(`${id}.${what}`));
          document.querySelector('[data-ui="action"]').click();
          game.time.advance(0.3);
          return { said, label: document.querySelector('[data-ui="action"]').innerText, focus: document.activeElement === document.body };
        });
        await h.shot(`rabbit-talk${suffix}`);
        const answer = await g((game) => (game.time.advance(1), bed.felt.filter((how) => how === 'play').length));
        assert.deepEqual([s.said, s.focus, answer], [['rabbit.talk'], true, 1], JSON.stringify(s));
        return s.label;
      });
      await check('rabbit: beside him he leans on it and settles', async () => {
        const s = await g((game) => {
          bed.fresh('right');
          const it = bed.of('rabbit');
          const spot = bed.beside();
          it.onRelease({ spot });
          bed.away(5);
          const him = game.interactables.get('gotchii').object3D.position;
          const [dx, dz] = [spot.x - him.x, spot.z - him.z];
          const [x, z] = bed.lean();
          // Along the way from him to it.
          const leans = (x * dx + z * dz) / Math.hypot(dx, dz);
          return { company: game.gotchii.company, far: Math.hypot(dx, dz), leans, faults: solid.faults() };
        });
        await h.shot(`rabbit-beside${suffix}`);
        const gone = await g((game) => {
          bed.tap('rabbit');
          bed.tap([innerWidth < 500 ? 0 : 26, 0, 14]);
          bed.away(4);
          return game.gotchii.company;
        });
        assert(s.company && s.leans > 0.06, JSON.stringify(s));
        assert.deepEqual(s.faults, []);
        if (size[0] > 500) assert.equal(gone, false);
        return { far: +s.far.toFixed(1), leans: +s.leans.toFixed(2) };
      });
      await check('rabbit: a click on him sets it on his head: he sulks and shrugs; taken off, it passes', async () => {
        const s = await g((game) => {
          bed.fresh('right');
          bed.tap('rabbit');
          game.debug.moveTo('gotchii');
          game.time.advance(0.6);
          const hint = game.controls.landing('right')?.slot;
          bed.tap('gotchii');
          bed.felt.length = 0;
          bed.away(9);
          return { hint, slot: bed.of('rabbit').slot, sulk: game.gotchii.sulk, shrugs: bed.felt.filter((how) => how === 'sulk').length, faults: solid.faults() };
        });
        await h.shot(`rabbit-top${suffix}`);
        const after = await g((game) => {
          bed.tap('rabbit');
          const out = [bed.held().right];
          bed.tap([0, 0, 14]);
          bed.away(3);
          return [...out, game.gotchii.sulk < 0.05];
        });
        assert.deepEqual([s.hint, s.slot, s.faults, after], ['gotchii.top', 'gotchii.top', [], ['rabbit', true]], JSON.stringify(s));
        assert(s.sulk > 0.95 && s.shrugs >= 1 && s.shrugs <= 3, JSON.stringify(s));
      });
      await check('rabbit: not with the blanket on his head; turned inside-out he loses it; a reload keeps it there; Reset › Scene takes it home', async () => {
        const s = await g(async (game) => {
          const out = {};
          bed.fresh('right');
          bed.tap('rabbit');
          bed.tap('gotchii');
          bed.tap('blanket');
          game.debug.moveTo('gotchii');
          game.time.advance(0.5);
          out.both = game.controls.landing('right')?.slot ?? null;
          bed.fresh('right');
          bed.tap('rabbit');
          bed.tap('gotchii');
          bed.away();
          bed.inside();
          out.turned = [bed.of('rabbit').slot, !!bed.of('rabbit').spot, solid.faults()];
          game.gotchii.reset();
          game.time.advance(2.5);
          bed.tap('rabbit');
          bed.tap('gotchii');
          bed.away();
          await game.store.save();
          return out;
        });
        await open('renderer=classic');
        const back = await g((game) => (game.time.advance(4), [bed.of('rabbit')?.slot, game.gotchii.sulk > 0.9]));
        await h.shot(`rabbit-classic${suffix}`);
        const reset = await g((game) => (game.reset.scene(), game.time.advance(1), [bed.of('rabbit').slot, !!bed.of('rabbit').spot, solid.faults()]));
        assert.deepEqual([s, back, reset], [{ both: null, turned: [null, true, []] }, ['gotchii.top', true], [null, true, []]]);
      });
    }
    if (!only || only === 'musicbox') {
      const phone = size[0] < 500;
      if (!phone) {
        await open('fresh=1&scene=bed');
        await sounds(['musicbox.grab', 'musicbox.land', 'musicbox.wind', 'musicbox.note', 'musicbox.stop', 'musicbox.go']);
      }
      await open('fresh=1&scene=bed');
      const setup = () => g(() => {
        const game = window.__game;
        bed.notes = [];
        bed.clicks = 0;
        game.events.on('act', ({ id, what, ...more }) => {
          if (id === 'musicbox' && what === 'note') bed.notes.push(more);
          if (id === 'musicbox' && what === 'wind') bed.clicks++;
        });
        bed.act = () => document.querySelector('[data-ui="action"]').click();
        /** In the right hand, wound by `times` presses. */
        bed.wind = (times) => {
          bed.tap('musicbox');
          game.debug.moveTo([7, 0, 12]);
          game.time.advance(0.6);
          for (let i = 0; i < times; i++) {
            bed.act();
            game.time.advance(1.3);
          }
        };
        bed.wound = () => bed.of('musicbox').own.save().wound;
      });
      await setup();
      await check('music box: the other hand comes and winds it, on its crank, and goes away again; then it plays', async () => {
        const s = await g((game) => {
          bed.fresh('right');
          const out = { faults: solid.faults(), silent: bed.of('musicbox').playing() };
          bed.tap('musicbox');
          game.debug.moveTo([7, 0, 12]);
          game.time.advance(0.6);
          out.label = document.querySelector('[data-ui="action"]').innerText;
          bed.act();
          game.time.advance(0.75);
          const V = game.camera.position.constructor;
          const it = bed.of('musicbox');
          const middle = it.body.localToWorld(new V(-5.2, 0, 0));
          out.off = game.hands.left.markerWorld('pinch', new V()).distanceTo(middle);
          out.script = game.controls.sourceOf('left');
          out.focus = document.activeElement === document.body;
          return out;
        });
        await h.shot(`musicbox-wind${suffix}`);
        const after = await g((game) => {
          game.time.advance(0.6);
          const out = [game.controls.sourceOf('left'), bed.held(), +bed.wound().toFixed(2), bed.clicks];
          bed.notes.length = 0;
          game.time.advance(4);
          return [...out, bed.notes.length, game.pipeline.stable?.state().on.musicbox !== 'screen'];
        });
        assert.deepEqual([s.faults, s.silent, s.script, s.focus], [[], null, 'script', true], JSON.stringify(s));
        assert(s.off < 5, `the hand is on the crank: ${s.off}`);
        assert.deepEqual([after[0], after[1], after[5]], ['idle', { left: null, right: 'musicbox' }, true], JSON.stringify(after));
        assert(after[2] > 0.3 && after[3] >= 12 && after[4] >= 8, JSON.stringify(after));
        return { off: +s.off.toFixed(1), wound: after[2], clicks: after[3], notes: after[4] };
      });
      await check('music box: the other hand is full: it shakes, nothing is wound; dropped while it is wound, the hand lets go of it', async () => {
        const s = await g((game) => {
          bed.fresh('left');
          bed.tap('rabbit');
          game.controls.setMode('right');
          bed.tap('musicbox');
          const why = [];
          const off = game.events.on('refuse', (e) => why.push([e.side, e.why]));
          bed.act();
          game.time.advance(1.5);
          const out = { held: bed.held(), why, wound: bed.wound() };
          bed.fresh('right');
          bed.tap('musicbox');
          game.debug.moveTo([0, 0, 14]);
          game.time.advance(0.5);
          bed.act();
          game.time.advance(0.5);
          game.controls.drop('all');
          game.time.advance(1);
          out.after = [game.controls.sourceOf('left'), bed.held().right, solid.faults()];
          off?.();
          return out;
        });
        assert.deepEqual(s, { held: { left: 'rabbit', right: 'musicbox' }, why: [['left', 'busy']], wound: 0, after: ['idle', null, []] });
      });
      await check('music box: set down it plays one tune, slower and slower, and stops; he sways, his lids sink, he rests', async () => {
        const s = await g((game) => {
          bed.fresh('right', { fatigue: 0.6 });
          bed.wind(3);
          bed.tap([0, 0, 14]);
          const out = { wound: bed.wound(), rates: [], lids: [] };
          const { gotchii } = game;
          let [least, most] = [0, 0];
          let t = 0;
          const before = gotchii.care.fatigue;
          for (; t < 240 && bed.of('musicbox').playing(); t += 5) {
            bed.notes.length = 0;
            for (let i = 0; i < 25; i++) {
              game.time.advance(0.2);
              const m = game.interactables.get('gotchii').seat('cover', new (game.camera.matrixWorld.constructor)()).elements;
              [least, most] = [Math.min(least, m[4] / m[5]), Math.max(most, m[4] / m[5])];
            }
            out.rates.push(bed.notes.length);
            out.lids.push(+gotchii.drowsy.toFixed(2));
          }
          Object.assign(out, { seconds: t, sway: [least, most], fatigue: gotchii.care.fatigue - before, lull: gotchii.lull });
          bed.notes.length = 0;
          game.time.advance(5);
          out.over = [bed.notes.length, bed.of('musicbox').playing()];
          return out;
        });
        assert(s.wound > 0.95 && s.seconds > 50 && s.seconds < 120, JSON.stringify(s));
        assert(s.rates[0] > 2 * s.rates.at(-2) && Math.max(...s.lids) > s.lids[1] + 0.3, JSON.stringify(s));
        assert(s.sway[0] < -0.04 && s.sway[1] > 0.04 && s.fatigue < -0.1, JSON.stringify(s));
        assert.deepEqual(s.over, [0, null]);
        return s;
      });
      await g((game) => {
        bed.fresh('right');
        bed.wind(1);
        bed.tap([0, 0, 14]);
        bed.away(27);
      });
      await h.shot(`musicbox-plays${suffix}`);
      await check('music box: a finger on its crank stops it, and lets it go on; the box itself is still picked up, and the hand that holds it can put it down', async () => {
        const s = await g((game) => {
          bed.fresh('right');
          const did = [];
          const off = game.events.on('act', ({ id, what }) => id === 'musicbox' && ['stop', 'go'].includes(what) && did.push(what));
          const { Vector3 } = { Vector3: game.camera.position.constructor };
          const crank = () => game.interactables.get('crank').pickCenter(new Vector3()).toArray();
          const quiet = game.interactables.pick(game.pointer.ray(0, 0), (it) => it.id === 'crank') === null;
          bed.wind(2);
          bed.tap([0, 0, 14]);
          bed.notes.length = 0;
          bed.tap(crank(), 0.1);
          const out = { quiet, held: bed.held().right, playing: bed.of('musicbox').playing() };
          bed.notes.length = 0;
          const wound = bed.wound();
          game.time.advance(8);
          Object.assign(out, { notes: bed.notes.length, kept: Math.abs(bed.wound() - wound) < 1e-6, calm: game.gotchii.lull < 0.1 });
          game.debug.moveTo(crank());
          game.time.advance(0.6);
          out.target = game.controls.state().targets.right;
          return Object.assign(out, { did });
        });
        await h.shot(`musicbox-stopped${suffix}`);
        const more = await g(async (game) => {
          const V = game.camera.position.constructor;
          const crank = () => game.interactables.get('crank').pickCenter(new V()).toArray();
          bed.tap(crank(), 0.1);
          bed.notes.length = 0;
          game.time.advance(4);
          const out = { on: bed.notes.length > 3 };
          bed.tap(crank());
          // Stopped, taken by the box, wound with the button: it plays.
          bed.tap('musicbox');
          out.taken = bed.held().right;
          game.time.advance(1);
          out.waits = bed.of('musicbox').playing();
          game.debug.moveTo([7, 0, 12]);
          game.time.advance(0.6);
          bed.act();
          game.time.advance(1.5);
          out.winds = !!bed.of('musicbox').playing();
          // In the left hand, while the right one is driven.
          game.controls.drop('all');
          game.time.advance(1);
          game.controls.setMode('left');
          bed.tap('musicbox');
          game.debug.moveTo([-9, 0, 8]);
          game.time.advance(0.6);
          game.controls.setMode('right');
          bed.tap(crank());
          out.other = [bed.held().left, bed.of('musicbox').playing()];
          game.controls.setMode('left');
          bed.tap([0, 0, 14]);
          out.down = [bed.held().left, solid.faults()];
          await game.store.save();
          return out;
        });
        assert.deepEqual(s, { quiet: true, held: null, playing: null, notes: 0, kept: true, calm: true, target: 'crank', did: ['stop'] }, JSON.stringify(s));
        assert.deepEqual(more, { on: true, taken: 'musicbox', waits: null, winds: true, other: ['musicbox', null], down: [null, []] }, JSON.stringify(more));
        await open('');
        await setup();
        const after = await g((game) => {
          game.time.advance(3);
          const out = [bed.notes.length, bed.wound() > 0.3, bed.of('musicbox').playing()];
          game.reset.scene();
          game.time.advance(1);
          return [...out, bed.wound(), !!bed.of('musicbox').own.save().stopped];
        });
        assert.deepEqual(after, [0, true, null, 0, false]);
        await open('fresh=1&scene=bed&musicbox=stopped');
        await setup();
        const asked = await g((game) => {
          game.time.advance(1);
          const now = () => [bed.wound() > 0.3, !!bed.of('musicbox').own.save().stopped, !!bed.of('musicbox').playing()];
          const out = [now()];
          game.reset.scene();
          game.time.advance(1);
          return [...out, now()];
        });
        assert.deepEqual(asked, [[true, true, false], [false, false, false]]);
      });
      await check('music box: the same tune each time, by rule: in F, both voices in their range, the question comes back, home at the end', async () => {
        const tune = await g(async () => (await import('/src/objects/musicbox.js')).makeTune());
        const highs = tune.map(({ high }) => high).filter((n) => n !== null);
        assert.equal(tune.length, 48);
        assert(highs.every((n) => n >= 74 && n <= 91 && [5, 7, 9, 10, 0, 2, 4].includes(n % 12)), highs.join());
        assert.deepEqual(tune.slice(24, 36).map(({ high }) => high), tune.slice(0, 12).map(({ high }) => high));
        assert.equal(highs.at(-1), 77);
        return highs.join(' ');
      });
      await check('music box: under the pillow it is muffled, sleepier, and goes along; it is taken out by its corner', async () => {
        const s = await g((game) => {
          bed.fresh('right');
          bed.wind(3);
          const pillow = bed.of('pillow').object3D.position;
          const at = innerWidth < 500 ? [pillow.x - 4.4, 1.5, pillow.z + 5.2] : 'pillow';
          game.debug.moveTo(at);
          game.time.advance(0.6);
          const out = { hint: game.controls.landing('right')?.slot };
          bed.tap(at, 1.5);
          bed.away(3);
          bed.notes.length = 0;
          game.time.advance(3);
          Object.assign(out, { slot: bed.of('musicbox').slot, muffled: bed.notes.length > 3 && bed.notes.every((n) => n.muffled), lulls: game.gotchii.lull > 0.9, faults: solid.faults() });
          return out;
        });
        await h.shot(`musicbox-pillow${suffix}`);
        const out = await g((game) => {
          const it = bed.of('musicbox');
          game.controls.setMode('both');
          const pillow = bed.of('pillow').object3D.position;
          bed.tap([pillow.x + 5, 2, pillow.z + 5]);
          game.debug.moveTo([-3, 0, 6]);
          game.time.advance(0.6);
          const carried = [bed.held().left, it.slot];
          bed.tap([-5, 0, 10], 2);
          game.controls.setMode('right');
          // Where it can be pointed at: another thing may stand before a part of it.
          const seen = (id) => {
            const middle = game.debug.screenOf(id);
            for (let r = 0; r < 70; r += 3) for (let a = 0; a < 12; a++) {
              const [x, y] = [middle.x + r * Math.cos(a / 2), middle.y + r * Math.sin(a / 2)];
              const hit = game.interactables.pick(game.pointer.ray((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2));
              if (hit?.it.id === id) return hit.point.toArray();
            }
            throw new Error(`${id} cannot be pointed at`);
          };
          bed.tap(seen('musicbox'));
          const mine = bed.held().right;
          bed.tap(innerWidth < 500 ? [14, 0, 5] : [0, 0, 15]);
          return { carried, mine, slot: it.slot, faults: solid.faults() };
        });
        assert.deepEqual(s, { hint: 'pillow.under', slot: 'pillow.under', muffled: true, lulls: true, faults: [] }, JSON.stringify(s));
        assert.deepEqual(out, { carried: ['pillow', 'pillow.under'], mine: 'musicbox', slot: null, faults: [] }, JSON.stringify(out));
      });
      await check('music box: a reload keeps it wound, under the pillow; Reset › Scene lets its spring down', async () => {
        await g(async (game) => {
          bed.fresh('right');
          bed.wind(2);
          const pillow = bed.of('pillow').object3D.position;
          bed.tap(innerWidth < 500 ? [pillow.x - 4.4, 1.5, pillow.z + 5.2] : 'pillow', 1.5);
          await game.store.save();
        });
        await open('renderer=classic');
        await setup();
        const s = await g((game) => (game.time.advance(3), [bed.of('musicbox').slot, bed.wound() > 0.4, bed.notes.length > 3]));
        await h.shot(`musicbox-classic${suffix}`);
        const after = await g((game) => (game.reset.scene(), game.time.advance(1), [bed.of('musicbox').slot, bed.wound(), bed.of('musicbox').playing(), solid.faults()]));
        assert.deepEqual([s, after], [['pillow.under', true, true], [null, 0, null, []]]);
      });
    }
    if (!only || only === 'flashlight') {
      const phone = size[0] < 500;
      const dark = 'bulb=0&lamp=0&nightstand=0&daylight=0';
      const setup = () => g(() => {
        const game = window.__game;
        bed.acts = [];
        game.events.on('act', ({ id, what }) => bed.acts.push(`${id}.${what}`));
        bed.act = () => document.querySelector('[data-ui="action"]').click();
        bed.light = () => {
          const light = game.world.getObjectByName('flashlight-beam');
          return { shines: light.intensity, reach: light.distance };
        };
        /** Taken by what can be seen of it. */
        bed.seen = (id) => {
          const middle = game.debug.screenOf(id);
          for (let r = 0; r < 70; r += 3) for (let a = 0; a < 12; a++) {
            const [x, y] = [middle.x + r * Math.cos(a / 2), middle.y + r * Math.sin(a / 2)];
            const hit = game.interactables.pick(game.pointer.ray((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2));
            if (hit?.it.id === id) return hit.point.toArray();
          }
          throw new Error(`${id} cannot be pointed at`);
        };
        /** At the start, but in the dark (a reset lights the room). */
        bed.night = () => {
          bed.fresh('right');
          for (const name of game.room.lights.names) game.room.lights.set(name, false);
        };
        /** Lit, in the right hand. */
        bed.lit = () => {
          bed.night();
          bed.tap(bed.seen('flashlight'));
          bed.act();
        };
        /** Laid down behind him, to the player's right. */
        bed.behind = () => {
          const { x, z } = game.interactables.get('gotchii').object3D.position;
          bed.tap([x + (innerWidth < 500 ? 9 : 12), 0, z - 8], 1.5);
          bed.away(2);
        };
        /** He is covered, the flashlight is lit in the resting right hand, the left one is before him, at `stage`. */
        bed.stage = innerWidth < 500 ? [2, 0, 14] : [2, 0, 15];
        bed.theatre = () => {
          bed.fresh('both');
          for (const light of game.room.lights.names) game.room.lights.set(light, false);
          bed.tap(bed.seen('blanket'));
          bed.tap('gotchii', 2);
          game.controls.setMode('right');
          bed.tap(bed.seen('flashlight'));
          bed.act();
          game.debug.moveTo(innerWidth < 500 ? [11, 0, 16] : [18, 0, 14]);
          game.time.advance(1);
          game.controls.setMode('left');
          game.debug.moveTo(bed.stage);
          game.time.advance(1);
        };
        bed.figure = () => bed.of('blanket').figures();
        /** The picture of the hand, from the top: how many pieces each row has, and each column (from the hand's own side to the other). */
        bed.pieces = () => {
          const target = bed.of('blanket').figurePicture();
          const n = target.width;
          const px = new Uint8Array(n * n * 4);
          game.pipeline.renderer.readRenderTargetPixels(target, 0, 0, n, n, px);
          const ink = (x, y) => px[((n - 1 - y) * n + x) * 4] > 128;
          const runs = (at) => {
            let count = 0;
            for (let i = 0; i < n; i++) if (at(i) && !at(i - 1) && [1, 2].every((k) => at(i + k))) count++;
            return count;
          };
          const rows = [];
          const columns = [];
          for (let k = 0; k < n; k++) {
            rows.push(runs((x) => x >= 0 && x < n && ink(x, k)));
            columns.push(runs((y) => y >= 0 && y < n && ink(k, y)));
          }
          const used = (list) => list.slice(list.findIndex((c) => c > 0), list.findLastIndex((c) => c > 0) + 1);
          return { rows: used(rows), columns: used(columns) };
        };
      });
      if (!phone) {
        await open('fresh=1&scene=bed');
        await sounds(['flashlight.grab', 'flashlight.land', 'flashlight.on', 'flashlight.off', 'blanket.figure', 'blanket.rabbit', 'blanket.dog', 'blanket.cat']);
      }
      await open(`fresh=1&scene=bed&${dark}`);
      await setup();
      await check('flashlight: dark until it is switched on; in his face he squints and his eyes go to it; off, and it is over', async () => {
        const s = await g((game) => {
          bed.night();
          const out = { faults: solid.faults(), before: bed.light().shines };
          bed.tap(bed.seen('flashlight'));
          game.debug.moveTo([innerWidth < 500 ? -7 : -11, 0, 13]);
          game.time.advance(1);
          out.off = [bed.held().right, bed.light().shines, game.gotchii.glare];
          bed.act();
          game.time.advance(1.2);
          Object.assign(out, { on: bed.light(), glare: game.gotchii.glare, glow: game.gotchii.glow, focus: document.activeElement === document.body, own: game.pipeline.stable.state().on.flashlight });
          return out;
        });
        await h.shot(`flashlight-face${suffix}`);
        const after = await g((game) => (bed.act(), game.time.advance(2.5), [bed.light().shines, game.gotchii.glare < 0.05, bed.acts]));
        assert.deepEqual([s.faults, s.before, s.off, s.focus, s.own], [[], 0, ['flashlight', 0, 0], true, 'right'], JSON.stringify(s));
        assert(s.on.shines > 5 && s.on.reach < 40 && s.glare > 0.7 && s.glow < 0.1, JSON.stringify(s));
        assert.deepEqual(after, [0, true, ['flashlight.on', 'flashlight.off']]);
        return s;
      });
      await check('flashlight: laid down behind him it points at him, and goes through him; it can be taken back; he does not squint', async () => {
        const s = await g((game) => {
          bed.lit();
          bed.behind();
          const it = bed.of('flashlight');
          const him = game.gotchii.center();
          const lens = it.tipWorld();
          const axis = lens.clone().sub(it.object3D.position).setY(0);
          return { spot: it.spot, off: axis.angleTo(him.sub(it.object3D.position).setY(0)), glow: game.gotchii.glow, glare: game.gotchii.glare, faults: solid.faults(), light: bed.light(), own: game.pipeline.stable.state().on.flashlight };
        });
        await h.shot(`flashlight-through${suffix}`);
        const after = await g((game) => {
          bed.tap(bed.seen('flashlight'));
          const mine = bed.held().right;
          bed.act();
          game.time.advance(2);
          return [mine, game.gotchii.glow];
        });
        assert(s.off < 0.1 && s.glow > 0.8 && s.glare < 0.1 && s.light.reach < 30, JSON.stringify(s));
        assert.deepEqual([s.faults, s.own, after], [[], 'flashlight', ['flashlight', 0]], JSON.stringify(s));
        return s;
      });
      await check('flashlight: held close it goes into him from any side; inside-out too', async () => {
        const s = await g((game) => {
          bed.lit();
          game.debug.moveTo('gotchii');
          game.time.advance(1.5);
          const near = game.gotchii.glow;
          bed.behind();
          bed.inside();
          return { near, inside: game.gotchii.glow };
        });
        await h.shot(`flashlight-inside${suffix}`);
        assert(s.near > 0.5 && s.inside > 0.8, JSON.stringify(s));
        return s;
      });
      await check('flashlight: under his blanket, a lit tent; it goes with it, and comes out by its tail', async () => {
        const s = await g((game) => {
          bed.lit();
          bed.tap([innerWidth < 500 ? -7 : -13, 0, 14]);
          game.controls.setMode('both');
          bed.tap(bed.seen('blanket'));
          bed.tap('gotchii', 2);
          game.controls.setMode('right');
          bed.tap(bed.seen('flashlight'));
          game.debug.moveTo('gotchii');
          game.time.advance(0.6);
          const hint = game.controls.landing('right')?.slot;
          bed.tap('gotchii', 1.5);
          bed.away(2);
          const it = bed.of('flashlight');
          return { hint, slot: it.slot, tents: it.tents(), hidden: game.gotchii.hidden, glare: game.gotchii.glare, faults: solid.faults() };
        });
        await h.shot(`flashlight-tent${suffix}`);
        assert.deepEqual([s.hint, s.slot, s.tents, s.hidden, s.faults], ['gotchii.tent', 'gotchii.tent', true, true, []], JSON.stringify(s));
        const out = await g(() => (bed.tap(bed.seen('flashlight')), [bed.held().right, bed.of('flashlight').tents()]));
        assert.deepEqual(out, ['flashlight', false]);
      });
      await check('shadow puppets: a free hand in the beam makes a rabbit, a dog and a cat, one at each click; each is a figure, and its shadow is on the blanket', async () => {
        const out = await g(() => (bed.theatre(), bed.figure()));
        assert.deepEqual([out.figure, out.side, out.shadow], ['rabbit', 'left', 'left'], JSON.stringify(out));
        const seen = {};
        for (const id of ['rabbit', 'dog', 'cat']) {
          await h.shot(`figure-${id}${suffix}`);
          seen[id] = await g((game) => {
            const out = { ...bed.figure(), ...bed.pieces() };
            bed.tap(bed.stage, 1);
            return out;
          });
        }
        const part = (list, from, to) => list.slice(Math.round(list.length * from), Math.round(list.length * to));
        const share = (list, n) => list.filter((c) => c === n).length / list.length;
        const { rabbit, dog, cat } = seen;
        assert.deepEqual([rabbit.figure, dog.figure, cat.figure], ['rabbit', 'dog', 'cat']);
        assert(share(part(rabbit.rows, 0.15, 0.35), 2) > 0.8 && share(part(rabbit.rows, 0.55, 1), 1) > 0.9, `two long ears on one head: ${rabbit.rows.join('')}`);
        assert(share(part(dog.rows, 0, 0.2), 1) > 0.9 && part(dog.columns, 0.5, 1).filter((c) => c > 1).length > 0.12 * dog.columns.length, `one ear up, two jaws: ${dog.rows.join('')} ${dog.columns.join('')}`);
        assert(share(part(cat.rows, 0.03, 0.12), 2) > 0.6 && share(part(cat.rows, 0.4, 1), 1) > 0.9, `two short ears on a wide head: ${cat.rows.join('')}`);
        assert.equal(await g(() => bed.figure().figure), 'rabbit', 'round again');
      });
      await check('shadow puppets: it talks while the button is down and when it moves, and he laughs; beside him or without the light the hand is a hand', async () => {
        const s = await g((game) => {
          const heard = [];
          const off = [game.events.on('act', ({ id, what }) => id === 'blanket' && heard.push(what)), game.events.on('felt', ({ how }) => how === 'play' && heard.push('laughs'))];
          bed.tap(bed.stage, 1); // the dog
          const { x, y } = game.debug.screenOf(bed.stage);
          game.debug.pointer('down', x, y);
          game.time.advance(0.8);
          const out = { open: bed.figure().talk };
          return { ...out, heard };
        });
        await h.shot(`figure-dog-talks${suffix}`);
        assert(s.open > 0.9, JSON.stringify(s));
        assert.deepEqual(s.heard, ['figure', 'dog', 'laughs']);
        const t = await g(async (game) => {
          const { x, y } = game.debug.screenOf(bed.stage);
          game.debug.pointer('up', x, y);
          game.time.advance(0.6);
          const out = { shut: bed.figure().talk < 0.05, still: bed.figure().figure };
          let most = 0;
          for (let i = 0; i < 60; i++) {
            game.debug.pointer('move', x + 80 * Math.sin(i / 5), y);
            game.time.advance(1 / 30);
            most = Math.max(most, bed.figure().talk);
          }
          out.moves = most > 0.4;
          const pose = () => game.hands.left.state().pose;
          out.poses = [pose()];
          game.debug.moveTo('gotchii');
          game.time.advance(0.6);
          out.poses.push(pose());
          out.on = game.controls.state().targets.left;
          game.debug.moveTo(bed.stage);
          game.time.advance(0.6);
          out.poses.push(pose());
          // The hand that holds the light is not driven; the button is still its switch.
          bed.act();
          game.time.advance(0.6);
          out.poses.push(pose());
          out.dark = bed.figure();
          bed.act();
          game.time.advance(0.6);
          out.poses.push(pose());
          await game.store.save();
          return { ...out, faults: solid.faults(), errors: game.debug.errors };
        });
        assert.deepEqual(t, { shut: true, still: 'dog', moves: true, poses: ['figure-dog', 'reach', 'figure-dog', 'idle', 'figure-dog'], on: t.on, dark: { figure: null, side: null, talk: 0, shadow: null }, faults: [], errors: [] }, JSON.stringify(t));
        assert(['gotchii', 'blanket'].includes(t.on), t.on);
      });
      await check('shadow puppets: a reload keeps the figure, the other renderer shows it, the address and Reset › Scene choose it', async () => {
        await open(`${dark}&renderer=classic`);
        await setup();
        const again = await g((game) => {
          for (const light of game.room.lights.names) game.room.lights.set(light, false);
          const saved = bed.of('blanket').own.save().figure;
          bed.theatre();
          return { saved, fresh: bed.figure().figure };
        });
        await h.shot(`figure-classic${suffix}`);
        assert.deepEqual(again, { saved: 'dog', fresh: 'rabbit' }, 'theatre() begins with a reset');
        await open(`fresh=1&scene=bed&${dark}&figure=cat`);
        await setup();
        const s = await g((game) => {
          game.time.advance(0.5);
          const out = [bed.of('blanket').own.save().figure];
          game.reset.scene();
          game.time.advance(1);
          return [...out, bed.of('blanket').own.save().figure];
        });
        assert.deepEqual(s, ['cat', 'rabbit']);
        await open(`fresh=1&scene=bed&${dark}`);
        await setup();
      });
      await check('flashlight: a reload keeps it lit behind him; Reset › Scene puts it out', async () => {
        await g(async (game) => {
          bed.lit();
          bed.behind();
          await game.store.save();
        });
        for (const [query, name] of [['renderer=classic', 'classic'], ['vision=toma', 'toma'], ['bulb=1&lamp=1', 'day']]) {
          await open(name === 'day' ? query : `${dark}&${query}`);
          await setup();
          if (name !== 'day') await g((game) => game.room.lights.names.forEach((light) => game.room.lights.set(light, false)));
          const s = await g((game) => (game.time.advance(3), [bed.of('flashlight').tents(), game.gotchii.glow > 0.8, bed.light().shines > 0]));
          assert.deepEqual(s, [false, true, true], name);
          await h.shot(`flashlight-${name}${suffix}`);
        }
        const after = await g((game) => (game.reset.scene(), game.time.advance(1), [bed.light().shines, bed.of('flashlight').own.save().on, game.gotchii.glow, solid.faults()]));
        assert.deepEqual(after, [0, false, 0, []]);
        await open('fresh=1&scene=bed&flashlight=1');
        await setup();
        assert(await g((game) => (game.time.advance(0.5), bed.light().shines > 0)), 'the address lights it');
        const gone = await g(async (game) => {
          await game.scenes.goTo('desk', { fade: 0 });
          game.time.advance(0.5);
          const out = [bed.light().shines];
          await game.scenes.goTo('bed', { fade: 0 });
          game.reset.scene();
          game.time.advance(0.5);
          return [...out, bed.light().shines];
        });
        assert.deepEqual(gone, [0, 0], 'left at the bed, it does not light the desk; and a reset puts it out');
      });
    }
  } catch (err) {
    h.errors.push(err.stack);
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
console.log('bed ok');
