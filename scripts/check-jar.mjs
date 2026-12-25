#!/usr/bin/env bun
/**
 * The jar of candies and the staged physics (ARCHITECTURE §8.3, §9.10), every package real, at both sizes: taken with one hand and with two, put down,
 * carried, saved, reset; let fall, thrown, and put down without spilling; every candy on a free place of its own, nothing else moved, nothing lost
 * over a reload or a reset, also in the middle; back in the jar, and eaten.
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { installOverlap } from './lib/overlap.mjs';

const passed = (what, note) => console.log(`ok  ${what}${note ? `  ${JSON.stringify(note)}` : ''}`);
const install = (game) => {
  const { debug, time } = game;
  const it = (id = 'jar') => game.interactables.get(id);
  window.play = {
    it,
    fresh(mode = 'right') {
      game.controls.drop('all', { force: true });
      game.controls.setMode(mode);
      game.gotchii.reset();
      game.objects.reset();
      game.link.control('set', 'Jar has Candies 12.');
      debug.moveTo([4, 0, 13]);
      time.advance(1);
      game.gotchii.setCare({ hunger: 0.6, dirt: 0.3, tangle: 0.3, fatigue: 0.3, wet: 0 });
    },
    tap(target, settle = 1) {
      debug.moveTo(target);
      time.advance(0.4);
      const { x, y } = debug.screenOf(target);
      debug.pointer('down', x, y);
      time.advance(0.12);
      debug.pointer('up', x, y);
      time.advance(settle);
    },
    holding: () => game.state().controls.holding,
    at: (id) => it(id).object3D.position.toArray().map((v) => +v.toFixed(2)),
    /** Every candy is somewhere: in the jar, on the table, in a hand, eaten. */
    count: () => { const { inside, eaten } = it().own.state(); return inside + eaten + play.out().length; },
    out: () => game.objects.list.filter((o) => o.def.of === 'jar'),
    /** Hold it over the front of the desk. */
    hold(at = innerWidth < 500 ? [0, 0, 5] : [-6, 0, 9]) { play.tap('jar'); debug.moveTo(at); time.advance(0.8); },
    /** Until all of it lies still → seconds. */
    settle() {
      let t = 0;
      while (game.objects.list.some((o) => !o.lying && !o.slot && !o.heldBy.length) && t < 20) { time.advance(1 / 60); t += 1 / 60; }
      return +t.toFixed(2);
    },
    fall(at) { play.hold(at); game.controls.action(); const t = play.settle(); time.advance(0.5); return t; },
    /** Where the others are. */
    others: () => game.objects.list.filter((o) => o.id !== 'jar' && !o.def.of).map((o) => [o.id, ...o.object3D.position.toArray().map((v) => +v.toFixed(2))].join()).join(' '),
    /** He sways where he sits, by up to 0.35 cm toward the jar on the squares next to him: read over one sway. What overlaps all the time is a fault. */
    faults() {
      let faults = solid.faults();
      for (let i = 0; i < 12 && faults.length && faults.every((fault) => fault.startsWith('gotchii and jar ')); i++) { time.advance(0.25); faults = solid.faults(); }
      return faults;
    },
    /** What is wrong with the candies: each lies on squares of its own, round about where its ball is. */
    wrong() {
      const list = play.out().filter((o) => !o.heldBy.length);
      const seen = new Set();
      return [...play.faults(), ...list.flatMap((o) => {
        const key = o.spot && `${o.spot.x.toFixed(1)},${o.spot.z.toFixed(1)}`;
        const bad = !o.lying || !o.spot || seen.has(key) || Math.abs(o.object3D.position.y - o.def.rest) > 0.05;
        seen.add(key);
        return bad ? [`${o.id} at ${key}`] : [];
      })];
    },
    home: (id = 'jar') => { const [x, , z] = game.scenes.current.spawns[id]; const p = it(id).object3D.position; return Math.hypot(p.x - x, p.z - z) < 0.01; },
  };
};

async function suite(size) {
  const tag = size[0] < 500 ? '-390x844' : '';
  const h = await launch({ query: 'footsteps=0&mode=right', size });
  const g = h.game;
  const reload = async () => {
    await h.page.reload();
    await h.page.waitForFunction(() => window.__game?.ready);
    await g((game) => game.ready.then(() => null));
    await g(installOverlap);
    await g(install);
  };
  try {
    await g(installOverlap);
    await g(install);

    // --- A thing like the others ---
    let s = await g((game) => {
      play.fresh();
      const out = { home: play.home(), faults: solid.faults(), hands: {} };
      for (const mode of ['right', 'left', 'both']) {
        play.fresh(mode);
        play.tap('jar');
        out.hands[mode] = play.holding();
        play.tap([4, 0, 12]);
        out.faults.push(...solid.faults());
        if (play.holding().left || play.holding().right || !play.it().lying) out.faults.push(`${mode}: not put down`);
      }
      return out;
    });
    assert.deepEqual([s.home, s.faults, s.hands], [true, [], { right: { left: null, right: 'jar' }, left: { left: 'jar', right: null }, both: { left: 'jar', right: 'jar' } }], JSON.stringify(s));
    passed(`${size}: taken with one hand or two, put down on free squares`);

    s = await g((game) => {
      play.fresh();
      play.tap('jar');
      game.debug.moveTo([4, 0, 12]);
      game.time.advance(0.8);
      const up = play.it().object3D.localToWorld(play.it().body.position.clone().set(0, 1, 0).applyQuaternion(play.it().body.quaternion)).sub(play.it().object3D.position);
      return up.toArray();
    });
    assert(s[1] > 0.99, `upright in the hand: ${s}`);
    await h.shot(`jar-held${tag}`);
    passed(`${size}: it stays upright in the hand`);

    // --- Saved, reset ---
    s = await g(async (game) => {
      play.tap([4, 0, 12]);
      await game.store.save();
      return play.at();
    });
    await reload();
    assert.deepEqual(await g(() => play.at()), s);
    assert.deepEqual(await g((game) => (game.reset.scene(), [play.home(), solid.faults()])), [true, []]);
    passed(`${size}: kept over a reload; Reset › Scene puts it back`);

    // --- Put down it does not spill ---
    s = await g((game) => {
      const out = {};
      play.fresh();
      play.hold();
      play.tap([4, 0, 12]);
      out.click = [play.out().length, play.it().own.state().over, play.it().lying];
      play.hold();
      game.controls.drop('right');
      play.settle();
      out.drop = [play.out().length, play.it().own.state().over, play.it().lying];
      return out;
    });
    assert.deepEqual(s, { click: [0, false, true], drop: [0, false, true] });
    passed(`${size}: put down with a click or let go of with Q it stands, and nothing falls out`);

    // Nor when the hand moves fast and the player does not throw it: Q, another mode, a reset of the hands, another place.
    s = await g(async (game) => {
      const out = {};
      const sweep = () => {
        play.fresh();
        play.hold();
        const { x, y } = game.debug.screenOf(innerWidth < 500 ? [0, 0, 5] : [-6, 0, 9]);
        for (let i = 1; i <= 6; i++) { game.debug.pointer('move', x + i * innerWidth / 18, y); game.time.advance(1 / 60); }
        return Math.hypot(game.hands.right.velocity.x, game.hands.right.velocity.z) > 60;
      };
      const state = () => (play.settle(), [play.out().length, play.it().own.state().over]);
      out.fast = [sweep()];
      game.controls.drop('right');
      out.q = state();
      out.fast.push(sweep());
      game.controls.drop('all', { force: true });
      out.forced = state();
      out.fast.push(sweep());
      const there = game.scenes.goTo('bed');
      game.time.advance(1.5);
      await there;
      const back = game.scenes.goTo('desk');
      game.time.advance(1.5);
      await back;
      out.place = state();
      return out;
    });
    assert.deepEqual(s, { fast: [true, true, true], q: [0, false], forced: [0, false], place: [0, false] });
    passed(`${size}: nor from a hand that moves fast, with Q, or when the game takes it out of the hand`);

    // --- Let fall ---
    s = await g((game) => {
      play.fresh();
      play.hold();
      const log = (window.log = []);
      for (const name of ['spill', 'care', 'land', 'refuse']) game.events.on(name, (e) => log.push({ name, ...e }));
      return { button: document.querySelector('[data-ui=action]').textContent, others: (window.were = play.others()), rolling: play.it().own.state().rolling };
    });
    assert.deepEqual([s.button, s.rolling], ['Let it fall', 0]);
    await g((game) => { game.controls.action(); game.debug.moveTo([20, 0, 16]); game.time.advance(0.75); });
    await h.shot(`jar-spills${tag}`);
    s = await g((game) => {
      const out = { rolling: play.it().own.state().rolling, count: play.count(), t: play.settle() };
      game.time.advance(0.5);
      const { over, inside, rolling } = play.it().own.state();
      return { ...out, over, inside, idle: rolling, out: play.out().length, wrong: play.wrong(), same: play.others() === window.were, care: log.filter((e) => e.name === 'care').length, spill: log.filter((e) => e.name === 'spill').map((e) => e.count) };
    });
    await h.shot(`jar-spilled${tag}`);
    assert(s.rolling > 2 && s.t < 6, JSON.stringify(s));
    assert.deepEqual([s.count, s.over, s.inside + s.out, s.idle, s.wrong, s.same, s.care, s.spill], [12, true, 12, 0, [], true, 0, [s.out]], JSON.stringify(s));
    assert(s.out >= 4, JSON.stringify(s));
    passed(`${size}: let fall it tips over and candies roll out; each ends on squares of its own, nothing else has moved, and the physics is over`, { seconds: s.t, out: s.out });

    s = await g((game) => ['left', 'both'].map((mode) => {
      play.fresh(mode);
      play.hold();
      game.controls.action();
      play.settle();
      return [play.it().own.state().over, play.out().length > 3, play.count(), play.holding(), play.faults()];
    }));
    assert.deepEqual(s, ['left', 'both'].map(() => [true, true, 12, { left: null, right: null }, []]));
    passed(`${size}: from the left hand and from both`);

    // --- A hand passes over the jar that lies there, not through it ---
    s = await g((game) => {
      play.fresh();
      play.fall();
      const out = [];
      const { x, z } = play.it().object3D.position;
      for (let i = -14; i <= 14; i += 2) {
        game.debug.moveTo([x + i, 0, z]);
        game.time.advance(0.25);
        if (i === 0) window.over = game.hands.right.markerWorld('palm_center').y;
        out.push(+game.hands.right.markerWorld('palm_center').y.toFixed(1));
      }
      game.debug.moveTo([x, 0, z]);
      game.time.advance(0.6);
      return out;
    });
    await h.shot(`jar-under-hand${tag}`);
    passed(`${size}: a hand over the jar that lies there`, s);

    // --- The same from many places, and a throw ---
    s = await g((game) => {
      const out = [];
      const spots = innerWidth < 500 ? [[-8, 0, 8], [8, 0, 6], [0, 0, 12], [-14, 0, -4]] : [[-24, 0, 12], [24, 0, 10], [0, 0, 14], [14, 0, -16], [-20, 0, -4], [30, 0, -4]];
      for (const at of spots) {
        play.fresh();
        const t = play.fall(at);
        out.push([t, play.count(), play.out().length, play.wrong()]);
      }
      return out;
    });
    assert(s.every(([t, n, , wrong]) => t < 7 && n === 12 && !wrong.length) && s.some(([, , out]) => out >= 6), JSON.stringify(s));
    passed(`${size}: from every part of the desk`, s.map(([t, , out]) => [t, out]));

    s = await g((game) => {
      play.fresh();
      play.hold(innerWidth < 500 ? [-6, 0, 10] : [-14, 0, 12]);
      const to = innerWidth < 500 ? 8 : 16;
      const from = game.debug.screenOf(innerWidth < 500 ? [-6, 0, 10] : [-14, 0, 12]);
      const end = game.debug.screenOf([to, 0, 10]);
      for (let i = 1; i <= 8; i++) {
        game.debug.pointer('move', from.x + ((end.x - from.x) * i) / 8, from.y);
        game.time.advance(1 / 60);
      }
      const { x, y } = end;
      game.debug.pointer('down', x, from.y);
      game.time.advance(1 / 60);
      game.debug.pointer('up', x, from.y);
      return [play.settle(), play.count(), play.out().length, play.it().own.state().over, play.wrong()];
    });
    assert(s[0] < 7 && s[1] === 12 && s[2] > 0 && s[3] && !s[4].length, JSON.stringify(s));
    passed(`${size}: thrown it spills too`, s.slice(0, 3));

    // --- Again and again until it is empty ---
    s = await g((game) => {
      play.fresh();
      log.length = 0;
      const out = [];
      for (let i = 0; i < 5; i++) {
        play.fall();
        out.push([play.it().own.state().inside, play.count(), play.wrong(), play.holding().right]);
      }
      return { out, full: log.filter((e) => e.name === 'refuse').length };
    });
    assert(s.out.every(([, n, wrong, held]) => n === 12 && !wrong.length && !held) && s.full === 0, JSON.stringify(s));
    passed(`${size}: five times in a row, never stuck in the hand`, s.out.map(([inside]) => inside));

    // --- Taken up it stands again; candies go back in, and he eats them ---
    s = await g((game) => {
      const out = {};
      play.fresh();
      play.fall(innerWidth < 500 ? [9, 0, 6] : undefined);
      const was = play.it().own.state().inside;
      const seen = (list) => list.find((o) => { const p = game.debug.screenOf(o.id); return game.interactables.pick(game.pointer.ray((p.x / innerWidth) * 2 - 1, 1 - (p.y / innerHeight) * 2))?.it === o; });
      play.tap('jar');
      play.tap(innerWidth < 500 ? [11, 0, 11] : [-20, 0, 13]); // not before his mouth, wherever the candies lie
      out.stands = [play.it().own.state().over, play.it().own.state().inside - was, play.wrong()];
      const first = seen(play.out());
      play.tap(first.id);
      out.held = [play.holding().right === first.id, document.querySelector('[data-ui=status]')?.textContent ?? null];
      play.tap('jar');
      out.back = [play.holding().right, game.objects.get(first.id) ?? null, play.it().own.state().inside - was, play.count()];
      const next = seen(play.out());
      game.gotchii.setCare({ hunger: 0.6 });
      play.tap(next.id);
      const turns = [];
      const off = game.link.on(({ kind, ok, sentence }) => kind === 'do' && turns.push(`${ok ? '' : '(no) '}${sentence}`));
      game.debug.moveTo(game.gotchii.mouthWorld());
      game.time.advance(1.2);
      if (game.objects.get(next.id)) play.tap(game.gotchii.mouthWorld());
      out.eaten = [game.objects.get(next.id) ?? null, play.it().own.state().eaten, play.count(), play.holding().right, game.gotchii.care.hunger < 0.6];
      off();
      out.said = [turns, game.link.state.facts.filter((fact) => /^(Jar has|Jar is on|Gotchii is Fed|Toma holds)/.test(fact))];
      return game.store.save().then(() => out);
    });
    assert.deepEqual([s.stands, s.held[0], s.back, s.eaten], [[false, 0, []], true, [null, null, 1, 12], [null, 1, 12, null, true]], JSON.stringify(s));
    assert.deepEqual(s.said, [['Toma feeds Gotchii at Jar.'], ['Gotchii is Fed.', 'Jar has Candies 11.', 'Jar is on Desk.']], 'one deed of the game, once');
    passed(`${size}: taken up it stands again; a candy goes back in; he eats one`);
    const kept = await g(() => [play.it().own.state(), play.out().map((o) => [o.id, ...play.at(o.id)].join())]);
    await reload();
    assert.deepEqual(await g(() => [play.it().own.state(), play.out().map((o) => [o.id, ...play.at(o.id)].join())]), kept);
    passed(`${size}: all of that is kept over a reload`);

    // --- What another view takes out of it ---
    s = await g(async (game) => {
      const out = {};
      const { link, time } = game;
      const left = () => { time.advance(0.1); return [play.it().own.state().inside, play.it().own.state().eaten, play.count()]; };
      play.fresh();
      const chewed = [];
      const off = game.events.on('care', ({ kind, tool }) => chewed.push(`${kind} ${tool}`));
      await link.do('Toma feeds Gotchii at the Jar.');
      out.one = [...left(), ...chewed];
      off();
      // Those that lie about go last; the one in the hand is his who holds it.
      play.fall(innerWidth < 500 ? [9, 0, 6] : undefined);
      const about = play.out().length;
      link.control('set', `Jar has Candies ${about - 1}.`);
      out.about = [play.it().own.state().inside, (left(), play.it().own.state().inside), about - play.out().length];
      link.control('set', 'Jar has Candies 12.');
      out.back = left();
      // Inside out: he does not take it, it stays in the hand, and Toma says why.
      play.fresh();
      play.fall(innerWidth < 500 ? [9, 0, 6] : undefined);
      play.tap('jar');
      play.tap(innerWidth < 500 ? [11, 0, 11] : [-20, 0, 13]);
      const { id } = play.out().find((o) => { const p = game.debug.screenOf(o.id); return game.interactables.pick(game.pointer.ray((p.x / innerWidth) * 2 - 1, 1 - (p.y / innerHeight) * 2))?.it === o; });
      play.tap(id);
      game.gotchii.flip(true);
      time.advance(3);
      const said = [];
      const stop = game.events.on('story:say', ({ text }) => said.push(text));
      game.debug.moveTo(game.gotchii.mouthWorld());
      time.advance(1.2);
      stop();
      out.inside = [play.holding().right === id, play.it().own.state().eaten, said.every((text) => text.startsWith('He is inside out')), said.length <= 1, game.debug.errors];
      play.fresh();
      return out;
    });
    assert.deepEqual([s.one, s.back.slice(1), s.inside], [[11, 1, 12, 'feed candy'], [0, 12], [true, 0, true, true, []]], JSON.stringify(s));
    assert.deepEqual(s.about.slice(1), [0, 1], JSON.stringify(s));
    passed(`${size}: a candy given in another view is gone here, he chews; all are back when the game has them; inside out he takes none`);

    // --- To another place: a candy stays, the jar takes along what lay about ---
    s = await g(async (game) => {
      const go = async (id) => { const there = game.scenes.goTo(id); game.time.advance(1.5); await there; game.time.advance(0.5); };
      const out = {};
      play.fresh();
      play.fall();
      const n = play.out().length;
      const { id } = play.out().find((o) => { const p = game.debug.screenOf(o.id); return game.interactables.pick(game.pointer.ray((p.x / innerWidth) * 2 - 1, 1 - (p.y / innerHeight) * 2))?.it === o; });
      play.tap(id);
      out.held = play.holding().right === id;
      await go('bed');
      out.bed = [play.holding().right, play.out().length];
      await go('desk');
      out.desk = [play.out().length === n, play.count(), play.it().own.state().over, play.wrong()];
      play.tap('jar');
      await go('bed');
      out.jar = [play.holding().right, play.out().length, play.it().own.state().inside];
      game.controls.action();
      play.settle();
      out.there = [play.count(), play.out().length > 0, solid.faults()];
      await go('desk');
      out.away = [play.out().length, !!play.it()];
      game.reset.scene();
      out.reset = [play.home(), play.out().length, play.it().own.state().inside, play.it().own.state().over];
      await go('bed');
      out.after = [play.out().length, !!play.it()];
      await go('desk');
      return out;
    });
    assert.deepEqual(s, { held: true, bed: [null, 0], desk: [true, 12, true, []], jar: ['jar', 0, 12], there: [12, true, []], away: [0, false], reset: [true, 0, 12, false], after: [0, false] }, JSON.stringify(s));
    passed(`${size}: candies stay when the player goes; the jar takes along what lay about, spills there too, and a reset brings it all home`);

    // --- A reload and a reset in the middle of it, and Gotchii put back where candies lie ---
    for (const after of [0.2, 0.5, 1.2]) {
      await g((game, after) => {
        play.fresh();
        play.hold();
        game.controls.action();
        game.time.advance(after);
        return game.store.save();
      }, after);
      await reload();
      s = await g(() => [play.settle() < 7, play.count(), play.wrong()]);
      assert.deepEqual(s, [true, 12, []], `reload ${after} s after it was let go: ${JSON.stringify(s)}`);
    }
    s = await g((game) => {
      const out = [];
      for (const after of [0.1, 0.3, 0.6, 1.2, 4]) {
        play.fresh();
        play.hold();
        game.controls.action();
        game.time.advance(after);
        game.reset.scene();
        out.push(play.home(), play.out().length, play.it().own.state().inside, play.it().own.state().over);
        game.time.advance(2);
        out.push(play.out().length, solid.faults().length);
      }
      return out;
    });
    assert.deepEqual(s, [0, 1, 2, 3, 4].flatMap(() => [true, 0, 12, false, 0, 0]), JSON.stringify(s));
    s = await g((game) => {
      play.fresh();
      play.tap('gotchii');
      play.tap(innerWidth < 500 ? [0, 0, 6] : [-14, 0, 8]);
      play.fall(innerWidth < 500 ? [4, 0, -8] : [0, 0, -2]);
      game.gotchii.reset();
      game.objects.makeRoom();
      const t = play.settle();
      game.time.advance(1);
      return [t < 7, play.count(), play.wrong()];
    });
    assert.deepEqual(s, [true, 12, []], JSON.stringify(s));
    passed(`${size}: a reload or a reset in the middle loses no candy and leaves nothing in the air`);
  } catch (err) {
    h.errors.push(err.stack);
  } finally {
    await h.close();
  }
}

await suite([1280, 800]);
await suite([390, 844]);
console.log('jar ok');
