#!/usr/bin/env bun
/**
 * The glass of the window (ARCHITECTURE §10.6, docs/SCENES.md 5.2: mister and window glass), every package real, at both sizes: sprayed it
 * fogs, by a press and by the button; a finger draws in it; drops run and Gotchii watches; it dries, and is kept over a trip and a reload;
 * nothing before the glass loses the pointer to it; both renderers. → shots/pane-*.png
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';

const passed = (what, note) => console.log(`ok  ${what}${note ? `  ${JSON.stringify(note)}` : ''}`);
const install = (game) => {
  const { debug, time, controls } = game;
  const log = [];
  for (const name of ['act', 'draw', 'touch', 'refuse']) game.events.on(name, (e) => log.push({ name, ...e }));
  const narrow = innerWidth < 500;
  window.play = {
    log,
    narrow,
    pane: () => game.interactables.get('pane'),
    /** World point of the glass, cm from its lower left. The part before him and to his right is in view at both sizes. */
    on: (x, y) => play.pane().point(x, y),
    fresh(mode = 'right') {
      controls.drop('all', { force: true });
      controls.setMode(mode);
      game.gotchii.reset();
      game.reset.scene();
      game.clock.setTime(11);
      debug.moveTo([8, 0, 12]);
      time.advance(1.2);
      log.length = 0;
    },
    picked(target) {
      const { x, y } = debug.screenOf(target);
      return game.interactables.pick(game.pointer.ray((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), (t) => !t.heldBy.length)?.it.id ?? null;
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
    /** The button held along these points. */
    line(points, seconds = 0.8) {
      const at = points.map((p) => debug.screenOf(p));
      debug.pointer('move', at[0].x, at[0].y);
      time.advance(0.7);
      debug.pointer('down', at[0].x, at[0].y);
      for (let i = 1; i < at.length; i++) {
        const n = Math.round((seconds * 60) / (at.length - 1));
        for (let k = 1; k <= n; k++) {
          debug.pointer('move', at[i - 1].x + ((at[i].x - at[i - 1].x) * k) / n, at[i - 1].y + ((at[i].y - at[i - 1].y) * k) / n);
          time.advance(1 / 60);
        }
      }
      time.advance(0.4);
      debug.pointer('up', at.at(-1).x, at.at(-1).y);
    },
    /** Sprays by holding the button down while the pointer goes over the glass. */
    fog() {
      if (play.held() !== 'mister') play.tap('mister');
      play.line([[80, 7], [46, 7], [46, 19], [80, 19], [80, 13], [46, 13]].map(([x, y]) => play.on(x, y)), 9);
    },
    held: () => controls.holding('right')?.id ?? null,
  };
  return null;
};

async function suite(size) {
  const tag = size[0] < 500 ? '-390x844' : '';
  const h = await launch({ query: 'footsteps=0&mode=right&scene=window&vision=full&clock=2026-12-23T10:00', size });
  const g = h.game;
  const reload = async () => {
    await g((game) => (game.store.save(), null));
    await h.page.goto(`${new URL(h.page.url()).origin}/?paused=1&footsteps=0&vision=full&mode=right`);
    await h.page.waitForFunction(() => window.__game?.ready);
    await g((game) => game.ready.then(() => null));
    await g(install);
  };
  try {
    await g(install);

    // --- What stands before the glass keeps the pointer; a dry glass takes a finger and shows nothing ---
    let s = await g((game) => {
      play.fresh();
      const out = { picked: ['gotchii', ...game.objects.list.map(({ id }) => id)].map((id) => [id, play.picked(id)]), glass: play.picked(play.on(62, 16)), dry: play.pane().state() };
      play.line([play.on(55, 16), play.on(70, 16)]);
      Object.assign(out, { still: play.pane().state(), draws: play.log.filter((e) => e.name === 'draw').length, touch: play.log.filter((e) => e.name === 'touch').map((e) => e.verb), held: play.held() });
      // With something else in the hand the glass is not there, and a press puts that down.
      play.tap('globe');
      out.globe = [play.held(), play.picked(play.on(62, 16))];
      play.tap(play.on(62, 16), 1.5);
      out.down = [play.held(), !!game.objects.get('globe').spot];
      return out;
    });
    for (const [id, found] of s.picked) assert.equal(found, id, JSON.stringify(s.picked));
    assert.deepEqual([s.glass, s.dry, s.still.fogged, s.draws, s.touch, s.held, s.globe, s.down], ['pane', { fogged: 0, drops: 0, running: 0 }, 0, 0, ['trace'], null, ['globe', null], [null, true]], JSON.stringify(s));
    passed(`the glass is behind everything, and dry${tag}`);

    // --- One puff by the button, then a press that goes on ---
    s = await g((game) => {
      play.fresh();
      if (play.held() !== 'mister') play.tap('mister');
      game.debug.moveTo(play.on(62, 16));
      game.time.advance(1);
      game.controls.action();
      game.time.advance(0.3);
      const out = { held: play.held(), one: play.pane().state().fogged, where: play.pane().foggedAt(play.on(62, 16)) };
      play.fog();
      Object.assign(out, { all: play.pane().state(), puffs: play.log.filter((e) => e.what === 'spray').length, still: play.held() });
      return out;
    });
    await h.shot(`pane-spray${tag}`);
    assert.deepEqual([s.held, s.where, s.still], ['mister', true, 'mister'], JSON.stringify(s));
    assert(s.one > 0.005 && s.one < 0.08 && s.all.fogged > 0.15 && s.puffs > 10, JSON.stringify(s));
    passed(`sprayed, it fogs${tag}`, s);

    // --- A finger draws: a face ---
    s = await g((game) => {
      play.tap([play.narrow ? 6 : 10, 0, 8], 1.5);
      const out = { held: play.held(), before: play.pane().state().fogged };
      play.log.length = 0;
      const seen = [];
      const { watch } = game.gotchii;
      game.gotchii.watch = (p) => (seen.push(p.toArray()), watch.call(game.gotchii, p));
      for (const x of [58, 68]) play.line([play.on(x, 20), play.on(x, 17)]);
      play.line([[54, 14.5], [57, 12], [63, 11], [69, 12], [72, 14.5]].map(([x, y]) => play.on(x, y)), 1.4);
      out.on = [[58, 18.5], [63, 11], [63, 15]].map(([x, y]) => play.pane().foggedAt(play.on(x, y)));
      out.draws = play.log.filter((e) => e.name === 'draw').length;
      out.verbs = [...new Set(play.log.filter((e) => e.name === 'touch').map((e) => e.verb))];
      const tip = game.hands.right.markerWorld('index_tip', game.camera.position.clone());
      out.tip = play.pane().point(0, 0)[2] - tip.z;
      window.seen = seen;
      return out;
    });
    await h.shot(`pane-finger${tag}`);
    assert.deepEqual([s.held, s.on, s.verbs], [null, [false, false, true], ['trace']], JSON.stringify(s));
    assert(s.draws > 60 && Math.abs(s.tip) < 3, JSON.stringify(s));
    await g((game) => (game.debug.moveTo([play.narrow ? 9 : 16, 0, 14]), game.time.advance(0.7), null));
    for (const renderer of ['classic', 'stable']) {
      await g((game, renderer) => (game.pipeline.setRenderer(renderer), game.time.advance(0.05)), renderer);
      await h.shot(`pane-face-${renderer}${tag}`);
    }
    passed(`a finger draws in it${tag}`, s);

    // --- Drops run down, he watches them ---
    s = await g((game) => {
      // Whether one gathers is chance: a few more strokes beside the face, until one does.
      for (let i = 0; i < 10 && !play.pane().state().drops; i++) play.line([play.on(74 + (i % 5), 19), play.on(74 + (i % 5), 11)]);
      let most = 0;
      for (let i = 0; i < 40; i++) {
        game.time.advance(0.1);
        most = Math.max(most, play.pane().state().running);
      }
      return { most, watched: window.seen.length, behind: window.seen.every((p) => p[2] < -15) };
    });
    await h.shot(`pane-drops${tag}`);
    Object.assign(s, await g((game) => (game.time.advance(25), { left: play.pane().state(), heard: play.log.filter((e) => e.id === 'pane' && e.what === 'drop').length })));
    assert(s.most > 0 && s.watched > 5 && s.behind && s.left.drops === 0 && s.heard > 0 && s.left.fogged > 0.1, JSON.stringify(s));
    passed(`drops run, and he watches${tag}`, s);

    // --- At night, elsewhere and back, over a reload; then dry; then a reset ---
    await g((game) => (game.clock.setTime(22), game.time.advance(0.3), null));
    await h.shot(`pane-night${tag}`);
    s = await g(async (game) => {
      const go = async (id) => {
        const there = game.scenes.goTo(id, { fade: 0 });
        game.time.advance(0.1);
        await there;
        game.time.advance(0.5);
      };
      const before = play.pane().state().fogged;
      await go('desk');
      const away = !game.interactables.get('pane');
      game.time.advance(20);
      await go('window');
      return { before, away, back: play.pane().state().fogged };
    });
    assert(s.away && Math.abs(s.back - s.before) < 0.02, JSON.stringify(s));
    await reload();
    s.reloaded = await g(() => play.pane().state().fogged);
    assert(Math.abs(s.reloaded - s.back) < 0.03, JSON.stringify(s));
    Object.assign(s, await g((game) => {
      game.time.advance(280);
      const dry = play.pane().state().fogged;
      play.fog();
      const wet = play.pane().state().fogged;
      game.reset.scene();
      return { dry, wet, reset: play.pane().state(), errors: game.debug.errors };
    }));
    assert(s.wet > 0.1, JSON.stringify(s));
    assert.deepEqual([s.dry, s.reset, s.errors], [0, { fogged: 0, drops: 0, running: 0 }, []], JSON.stringify(s));
    passed(`kept over a trip and a reload; it dries by itself; a reset wipes it${tag}`, s);
  } finally {
    await h.close();
  }
}

await suite([1280, 800]);
await suite([390, 844]);
console.log('pane ok');
