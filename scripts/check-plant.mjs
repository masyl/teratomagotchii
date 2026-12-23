#!/usr/bin/env bun
/**
 * The geranium on the windowsill (ARCHITECTURE §10.6, docs/SCENES.md 5.2: mister and plant), every package real, at both sizes: the mister
 * waters it, by a press and by the button, in one-hand and two-hand mode; with water it grows over the days, without it hangs and waits, and
 * stands up again; set-back clocks, a trip, a reload and a reset; both renderers. → shots/plant-*.png
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';

const passed = (what, note) => console.log(`ok  ${what}${note ? `  ${JSON.stringify(note)}` : ''}`);
const install = (game) => {
  const { debug, time, controls, clock } = game;
  const log = [];
  for (const name of ['act', 'touch', 'refuse']) game.events.on(name, (e) => log.push({ name, ...e }));
  const narrow = innerWidth < 500;
  window.play = {
    log,
    plant: () => game.interactables.get('plant'),
    state: () => play.plant().state(),
    leaves: () => play.plant().leaves(game.camera.position.clone()).center.toArray(),
    aside: () => debug.moveTo([narrow ? 9 : 16, 0, 14]),
    said: (what) => log.filter((e) => e.id === 'plant' && e.what === what).length,
    fresh(mode = 'right') {
      controls.drop('all', { force: true });
      controls.setMode(mode);
      game.gotchii.reset();
      game.reset.scene();
      clock.setTime(11);
      play.aside();
      time.advance(1.2);
      log.length = 0;
    },
    /** The game's clock goes on by so many days. */
    days(n) {
      clock.set(new Date(clock.now().getTime() + n * 864e5));
      time.advance(0.1);
    },
    press(target, hold = 0.12, settle = 1) {
      debug.moveTo(target);
      time.advance(0.7);
      const { x, y } = debug.screenOf(target);
      debug.pointer('down', x, y);
      time.advance(hold);
      debug.pointer('up', x, y);
      time.advance(settle);
    },
    picked(target) {
      const { x, y } = debug.screenOf(target);
      return game.interactables.pick(game.pointer.ray((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), (t) => !t.heldBy.length)?.it.id ?? null;
    },
    held: () => controls.holding('right')?.id ?? null,
  };
  return null;
};

async function suite(size) {
  const tag = size[0] < 500 ? '-390x844' : '';
  const h = await launch({ query: 'footsteps=0&mode=right&scene=window&vision=full', size });
  const g = h.game;
  const both = async (name) => {
    for (const renderer of ['classic', 'stable']) {
      await g((game, renderer) => (game.pipeline.setRenderer(renderer), game.time.advance(0.05)), renderer);
      await h.shot(`plant-${name}-${renderer}${tag}`);
    }
  };
  try {
    await g(install);

    // --- Nobody points at it but with the mister; the things around it keep the pointer ---
    let s = await g((game) => {
      play.fresh();
      const out = { first: play.state(), bare: play.picked(play.leaves()) };
      play.press('mister');
      out.held = play.held();
      out.with = play.picked(play.leaves());
      out.others = ['gotchii', ...game.objects.list.map(({ id }) => id).filter((id) => id !== 'mister')].map((id) => [id, play.picked(id)]);
      return out;
    });
    assert.deepEqual([s.first, s.bare, s.held, s.with], [{ water: 0.6, grown: 0, hangs: 0 }, 'pane', 'mister', 'plant'], JSON.stringify(s));
    for (const [id, found] of s.others) assert.equal(found, id, JSON.stringify(s.others));
    await g(() => (play.aside(), null));
    await both('first');
    passed(`it is there as ever, for the mister only${tag}`);

    // --- Two days and a half without water: it hangs. A press waters it, and it stands up ---
    s = await g((game) => {
      play.days(2.5);
      game.clock.setTime(11);
      play.aside();
      game.time.advance(0.7);
      return play.state();
    });
    await both('dry');
    assert(s.hangs === 1 && s.water === 0 && Math.abs(s.grown - 1.8 / 7) < 0.01, JSON.stringify(s));
    const dry = s;
    s = await g((game) => {
      play.log.length = 0;
      play.press(play.leaves(), 0.12, 0.2);
      const out = { one: play.said('mist'), after: play.state() };
      const { x, y } = game.debug.screenOf(play.leaves());
      game.debug.moveTo(play.leaves());
      game.time.advance(0.5);
      game.debug.pointer('down', x, y);
      game.time.advance(3.5);
      out.drops = game.objects.get('mister').drops().left;
      return out;
    });
    await h.shot(`plant-spray${tag}`);
    Object.assign(s, await g((game) => {
      const { x, y } = game.debug.screenOf(play.leaves());
      game.debug.pointer('up', x, y);
      game.time.advance(4);
      return { full: play.state(), puffs: play.said('mist'), perks: play.said('perk'), held: play.held(), wet: game.gotchii.wet };
    }));
    assert(s.one >= 1 && s.after.water > 0.05 && s.after.water < 0.45 && s.drops > 0, JSON.stringify(s));
    assert(s.full.water > 0.8 && s.full.hangs === 0 && s.puffs >= 5 && s.perks === 1 && s.held === 'mister', JSON.stringify(s));
    passed(`dry it hangs, sprayed it stands up${tag}`, { dry, ...s });

    // --- The button does it too, from where the mister points at it; and in two-hand mode a press does ---
    s = await g((game) => {
      play.fresh();
      play.press('mister');
      game.debug.moveTo(play.leaves());
      game.time.advance(1);
      const out = { before: play.state().water };
      game.controls.action();
      game.time.advance(0.3);
      out.button = play.state().water;
      game.controls.setMode('both');
      play.press(play.leaves(), 0.12, 0.6);
      Object.assign(out, { both: play.state().water, held: [game.controls.holding('left')?.id ?? null, play.held()], touch: play.log.filter((e) => e.name === 'touch' && e.id === 'plant').length });
      return out;
    });
    assert(s.button > s.before + 0.05 && s.both > s.button + 0.05, JSON.stringify(s));
    assert.deepEqual([s.held, s.touch], [[null, 'mister'], 0], JSON.stringify(s));
    passed(`by the button, and with both hands out${tag}`, s);

    // --- Watered every other day it grows, to an end; a clock set back changes nothing ---
    s = await g((game) => {
      play.fresh();
      const out = { days: [] };
      for (let i = 0; i < 5; i++) {
        for (let k = 0; k < 6; k++) play.plant().mist(1);
        play.days(2);
        out.days.push(+play.state().grown.toFixed(2));
        if (i === 1) game.time.advance(1);
      }
      play.plant().mist(1);
      const before = play.state();
      play.days(-6);
      out.back = [before.water - play.state().water, before.grown - play.state().grown];
      for (let k = 0; k < 6; k++) play.plant().mist(1);
      game.clock.setTime(11);
      play.aside();
      game.time.advance(3);
      return out;
    });
    await both('grown');
    assert.deepEqual(s.days, [0.29, 0.57, 0.86, 1, 1], JSON.stringify(s));
    assert(s.back.every((d) => Math.abs(d) < 1e-3), JSON.stringify(s));
    passed(`with water it grows over the days${tag}`, s);

    // --- From the desk, after a day away; over a reload; never dead; a reset ---
    s = await g(async (game) => {
      const go = async (id) => {
        const there = game.scenes.goTo(id, { fade: 0 });
        game.time.advance(0.1);
        await there;
        game.time.advance(0.5);
      };
      const it = play.plant();
      const out = { before: it.state() };
      await go('desk');
      out.gone = !game.interactables.get('plant');
      play.days(2.6);
      out.away = it.state();
      await go('window');
      out.back = play.state();
      await game.store.save();
      return out;
    });
    assert(s.before.water === 1 && s.gone && Math.abs(s.away.water - 0.4 / 3) < 0.01 && s.away.hangs > 0.3, JSON.stringify(s));
    assert.deepEqual(s.back, s.away);
    await h.page.goto(`${new URL(h.page.url()).origin}/?paused=1&footsteps=0&vision=full&mode=right`);
    await h.page.waitForFunction(() => window.__game?.ready);
    await g((game) => game.ready.then(() => null));
    await g(install);
    Object.assign(s, await g((game) => {
      const out = { reloaded: play.state() };
      play.days(400);
      out.years = play.state();
      for (let k = 0; k < 3; k++) play.plant().mist(1);
      game.time.advance(5);
      out.again = play.state();
      game.reset.scene();
      game.time.advance(0.5);
      out.reset = play.state();
      game.clock.set(new Date(game.clock.now().getTime() + 864e5 * 0.3));
      out.later = play.state();
      game.clock.reset();
      return { ...out, errors: game.debug.errors };
    }));
    assert(Math.abs(s.reloaded.water - s.back.water) < 0.01 && s.reloaded.grown === 1, JSON.stringify(s));
    assert(s.years.water === 0 && s.years.grown === 1 && s.again.hangs === 0, JSON.stringify(s));
    assert(Math.abs(s.later.water - 0.5) < 0.01 && Math.abs(s.later.grown - 0.3 / 7) < 0.01, JSON.stringify(s));
    assert.deepEqual([s.reset, s.errors], [{ water: 0.6, grown: 0, hangs: 0 }, []], JSON.stringify(s));
    passed(`seen from away, kept over a reload, never dead; a reset is the start${tag}`, s);
  } finally {
    await h.close();
  }
}

await suite([1280, 800]);
await suite([390, 844]);
console.log('plant ok');
