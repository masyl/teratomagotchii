#!/usr/bin/env bun
/**
 * The objects of the bed, tried on the desk (ARCHITECTURE §9.6), with the player's pointer: what each does on Gotchii and with the other
 * things, what is saved, the resets, the pictures of both renderers. Every package real, at both sizes.
 * bun scripts/check-bed.mjs [blanket]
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
    of: (id) => objects.get(id),
    /** What fatigue does in `seconds`. */
    rests(seconds = 5) {
      gotchii.setCare({ fatigue: 0.8 });
      const before = gotchii.care.fatigue;
      time.advance(seconds);
      return gotchii.care.fatigue - before;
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
    await h.page.goto(`${new URL(h.page.url()).origin}/?paused=1&footsteps=0&vision=full&${query}`);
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
  try {
    if (!only || only === 'blanket') {
      await open('spawn=blanket');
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
          game.gotchii.applyCare({ kind: 'feed', amount: 1 });
          out.fed = game.gotchii.care.hunger - before;
          return out;
        });
        await h.shot(`blanket-cape${suffix}`);
        assert.deepEqual([s.slot, s.hidden], ['gotchii.top', false], JSON.stringify(s));
        assert(s.fed < 0, JSON.stringify(s));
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
          return { fast: off(4, 0.12), slow: off(20, 1.6) };
        });
        assert.deepEqual(s, { fast: ['blanket', 1], slow: ['blanket', 0] });
      });
      await check('blanket: it goes along with him, falls off when he turns, and is not shared with the towel', async () => {
        const s = await g((game) => {
          bed.fresh('right');
          bed.tap('blanket');
          bed.tap('gotchii');
          const out = {};
          bed.tap('towel');
          bed.tap('gotchii');
          out.towel = bed.of('towel').slot ?? null;
          bed.fresh('right');
          bed.tap('blanket');
          bed.tap('gotchii');
          bed.away();
          bed.inside();
          out.turned = [bed.of('blanket').slot ?? null, !!bed.of('blanket').spot, solid.faults()];
          return out;
        });
        assert.deepEqual(s, { towel: null, turned: [null, true, []] });
      });
      await check('blanket: a reload keeps it on him; Reset › Scene folds it again on the desk', async () => {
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
