#!/usr/bin/env bun
/**
 * The rubber ball (ARCHITECTURE §9.6), every package real, at both sizes: taken, put down, thrown, rolled to Gotchii, bounced on
 * him, floating in the basin, saved and reset. It always comes to rest on the grid, whatever is in its way.
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { installOverlap } from './lib/overlap.mjs';

const passed = (what, note) => console.log(`ok  ${what}${note ? `  ${JSON.stringify(note)}` : ''}`);
const install = (game) => {
  const { debug, time } = game;
  const it = (id) => game.interactables.get(id);
  const log = [];
  for (const name of ['land', 'bounce', 'roll', 'felt', 'care', 'dip']) game.events.on(name, (e) => log.push({ name, ...e }));
  window.play = {
    log,
    it,
    fresh(care = {}, mode = 'right') {
      game.controls.drop('all', { force: true });
      game.controls.setMode(mode);
      game.gotchii.reset();
      game.objects.spawn('ball');
      game.objects.reset();
      debug.moveTo([4, 0, 13]);
      time.advance(1);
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
    holding: () => game.state().controls.holding.right,
    at: (id = 'ball') => it(id).object3D.position.toArray().map((v) => +v.toFixed(2)),
    /** Until it lies still, or 12 s. */
    settle() {
      let t = 0;
      let high = 0;
      for (; t < 12 && (!it('ball').lying || it('ball').heldBy.length); t += 1 / 60) {
        time.advance(1 / 60);
        high = Math.max(high, it('ball').object3D.position.y);
      }
      return { t: +t.toFixed(2), high: +high.toFixed(1) };
    },
    seen: (name, how) => log.filter((e) => e.name === name && (!how || e.how === how || e.on === how)).length,
  };
};

async function suite(size) {
  const tag = size[0] < 500 ? '-390x844' : '';
  const h = await launch({ query: 'footsteps=0&mode=right', size, places: ['desk'] });
  const g = h.game;
  try {
    await g(installOverlap);
    await g(install);

    // --- Taken and put down ---
    let s = await g(() => {
      play.fresh();
      const out = { start: play.at(), faults: solid.faults() };
      play.tap('ball');
      out.held = play.holding();
      out.button = document.querySelector('[data-ui=action]').textContent;
      return out;
    });
    assert.deepEqual([s.faults, s.held, s.button], [[], 'ball', 'Roll it to him'], JSON.stringify(s));
    await h.shot(`ball-held${tag}`);
    s = await g((game) => {
      play.tap([4, 0, 12], 0.05);
      const out = { settle: play.settle(), held: play.holding(), at: play.at(), faults: solid.faults(), land: play.seen('land') };
      const again = game.placement.find(play.it('ball'), play.it('ball').spot);
      out.onGrid = Math.hypot(again.x - out.at[0], again.z - out.at[2]);
      return out;
    });
    await h.shot(`ball-table${tag}`);
    assert.deepEqual([s.held, s.faults, s.land], [null, [], 1], JSON.stringify(s));
    assert(s.onGrid < 0.05 && s.at[1] === 3 && s.settle.t < 2, JSON.stringify(s));
    passed(`taken, put down${tag}`, s.settle);

    // --- Thrown: the hand moves as it lets go ---
    s = await g((game) => {
      const out = [];
      for (const [from, to] of [[[-6, 0, 14], [14, 0, 8]], [[10, 0, 14], [-12, 0, 10]], [[8, 0, 0], [12, 0, -22]]]) {
        play.fresh();
        play.tap('ball');
        const [a, b] = [from, to].map((p) => game.debug.screenOf(p));
        game.debug.pointer('move', a.x, a.y);
        game.time.advance(0.6);
        for (let k = 0; k <= 10; k++) {
          game.debug.pointer('move', a.x + ((b.x - a.x) * k) / 10, a.y + ((b.y - a.y) * k) / 10);
          game.time.advance(1 / 60);
        }
        const left = play.at();
        game.debug.pointer('down', b.x, b.y);
        game.time.advance(1 / 60);
        const free = play.holding() === null;
        game.debug.pointer('up', b.x, b.y);
        const { t } = play.settle();
        game.time.advance(2);
        out.push({ free, t, far: +Math.hypot(play.at()[0] - left[0], play.at()[2] - left[2]).toFixed(1), at: play.at(), faults: solid.faults(), rolled: play.seen('roll') > 5 });
      }
      return out;
    });
    for (const one of s) assert(one.free && one.t < 9 && !one.faults.length, JSON.stringify(s));
    assert(s.some(({ far, rolled }) => rolled && far > 6), JSON.stringify(s));
    passed(`thrown${tag}`, s.map(({ t, far }) => [t, far]));

    // --- Rolled to him: he sends it back, or rolls after it ---
    s = await g((game) => {
      const out = { back: 0, chase: 0, rolls: 0, moved: [], times: [], faults: [], fatigue: [], high: 0 };
      for (let i = 0; i < 12; i++) {
        play.fresh();
        const was = play.at('gotchii');
        play.tap('ball');
        game.debug.moveTo([i % 2 ? 8 : -8, 0, 14]);
        game.time.advance(0.6);
        game.controls.action();
        game.time.advance(0.05);
        if (play.holding() !== null) throw new Error('still held');
        const { t, high } = play.settle();
        game.time.advance(2);
        const now = play.at('gotchii');
        const far = Math.hypot(now[0] - was[0], now[2] - was[2]);
        const played = play.log.filter((e) => e.name === 'care' && e.kind === 'play');
        if (played.length) out[far > 1 ? 'chase' : 'back']++;
        if (far > 1) out.moved.push([+far.toFixed(1), play.at(), now]);
        out.times.push(t);
        out.rolls += play.seen('roll') > 0;
        out.high = Math.max(out.high, high);
        out.faults.push(...solid.faults());
        out.fatigue.push(played.reduce((sum, { amount }) => sum + amount, 0) > 0.01);
        out.bumps = (out.bumps ?? 0) + play.seen('felt', 'bump');
      }
      return out;
    });
    assert.deepEqual(s.faults, [], JSON.stringify(s));
    // On an upright screen the desk's own six things leave him no free way to it: he sends it back, or strains toward it and stays.
    assert(s.rolls >= 6, `it rolls over the table, not only from thing to thing: ${JSON.stringify(s)}`);
    assert(s.back >= 2 && (tag || s.chase >= 2) && s.bumps >= 10, `both answers: ${JSON.stringify(s)}`);
    assert(Math.max(...s.times) < 9 && s.fatigue.filter(Boolean).length >= 10, JSON.stringify(s));
    passed(`rolled to him${tag}`, { back: s.back, chase: s.chase, rolls: s.rolls, moved: s.moved, longest: Math.max(...s.times) });

    // He on the way, for the picture.
    // (On an upright screen the desk has hardly any room for him to go.)
    const rolling = tag ? 0 : await g((game) => {
      for (let i = 0; i < 30; i++) {
        play.fresh();
        play.tap('ball');
        game.debug.moveTo([i % 2 ? 8 : -8, 0, 14]);
        game.time.advance(0.6);
        game.controls.action();
        play.settle();
        // Upside down, about half-way.
        for (let k = 0; k < 90; k++) {
          game.time.advance(1 / 60);
          const { w } = game.interactables.get('gotchii').object3D.quaternion;
          if (w < 0.6) return w;
        }
      }
      return null;
    });
    assert(rolling !== null, `he rolls: ${rolling}`);
    if (!tag) await h.shot('ball-he-rolls');

    // --- He does not play: tired, inside-out, in the hands ---
    s = await g((game) => {
      const out = {};
      for (const how of ['tired', 'flipped']) {
        play.fresh({ fatigue: how === 'tired' ? 0.95 : 0 });
        if (how === 'flipped') (game.gotchii.flip(true), game.time.advance(3));
        play.tap('ball');
        game.debug.moveTo([8, 0, 14]);
        game.time.advance(0.6);
        const was = play.at('gotchii');
        game.controls.action();
        play.settle();
        game.time.advance(2);
        out[how] = [play.log.some((e) => e.name === 'care' && e.kind === 'play'), play.at('gotchii')[0] === was[0], play.seen('felt', 'bump') > 0, solid.faults().length];
      }
      return out;
    });
    assert.deepEqual(s, { tired: [false, true, true, 0], flipped: [false, true, true, 0] });
    passed(`he does not play when tired or inside-out${tag}`);

    // --- Bounced on him ---
    s = await g((game) => {
      const out = {};
      play.fresh();
      play.tap('ball');
      game.debug.moveTo('gotchii');
      game.time.advance(1);
      out.hovering = [play.holding(), play.seen('felt', 'bounce')];
      const { x, y } = game.debug.screenOf('gotchii');
      game.debug.pointer('down', x, y);
      for (let i = 0; i < 40 && !play.seen('felt', 'bounce'); i++) game.time.advance(1 / 60);
      game.time.advance(0.08);
      out.free = play.holding() === null;
      out.squeaks = play.seen('felt', 'bounce');
      return out;
    });
    await h.shot(`ball-bounced-on-him${tag}`);
    assert.deepEqual([s.hovering, s.free, s.squeaks], [['ball', 0], true, 1], JSON.stringify(s));
    s = await g((game) => {
      const { x, y } = game.debug.screenOf('gotchii');
      game.debug.pointer('up', x, y);
      const settle = play.settle();
      game.time.advance(1.5);
      return { settle, faults: solid.faults(), holding: play.holding() };
    });
    assert(s.settle.high > 14 && s.settle.t < 9 && !s.faults.length && s.holding === null, JSON.stringify(s));
    passed(`bounced on him${tag}`, s.settle);

    // --- In the basin: put there, and dropped in from above ---
    s = await g((game) => {
      const out = {};
      play.fresh();
      play.tap('ball');
      game.debug.moveTo('basin');
      game.time.advance(0.6);
      out.hint = game.controls.landing('right')?.slot;
      play.tap('basin');
      out.put = [play.it('ball').slot, play.holding(), play.seen('dip'), solid.faults()];
      return out;
    });
    await g((game) => (game.debug.moveTo([4, 0, 13]), game.time.advance(1), null));
    await h.shot(`ball-basin${tag}`);
    assert.deepEqual([s.hint, s.put], ['basin.water', ['basin.water', null, 1, []]], JSON.stringify(s));
    s = await g((game) => {
      play.fresh();
      const ball = play.it('ball');
      const { x, z } = play.it('basin').object3D.position;
      ball.object3D.position.set(x + 1, 24, z);
      ball.onRelease({ velocity: null, spot: game.placement.find(ball, { x, z }), thrown: true });
      game.time.advance(2);
      return [ball.slot, play.seen('dip'), solid.faults()];
    });
    assert.deepEqual(s, ['basin.water', 1, []]);
    passed(`in the basin${tag}`);

    // --- Dropped on everything ---
    s = await g((game) => {
      const out = [];
      for (const id of ['gotchii', 'sponge', 'basin', 'towel', 'brush', 'spoon', 'bowl']) for (const [vx, vz] of [[0, 0], [90, 20], [-120, -60], [10, 140]]) {
        play.fresh();
        const ball = play.it('ball');
        const at = play.it(id).object3D.position;
        const V = game.camera.position.constructor;
        ball.object3D.position.set(at.x, 20, at.z);
        ball.onRelease({ velocity: new V(vx, 0, vz), spot: game.placement.find(ball, at), thrown: true });
        const { t } = play.settle();
        game.time.advance(2);
        const faults = solid.faults();
        if (faults.length || t > 9) out.push({ id, vx, vz, t, faults });
      }
      return out;
    });
    assert.deepEqual(s, []);
    passed(`dropped on every thing${tag}`);

    // Wedged between two things that stand close: it does not hang there.
    s = await g((game) => {
      const out = [];
      for (const [x, z] of [[-1, 0], [0, 0], [1, 1], [0, -1]]) {
        play.fresh();
        const [ball, brush] = [play.it('ball'), play.it('brush')];
        const from = play.it('spoon').spot;
        brush.onRelease({ spot: game.placement.find(brush, { x: from.x - 9, z: from.z, yaw: 0 }) });
        game.time.advance(1.5);
        const b = brush.spot;
        ball.object3D.position.set((from.x + b.x) / 2 + x, 14, (from.z + b.z) / 2 + z);
        ball.onRelease({ velocity: null, spot: game.placement.find(ball, from), thrown: true });
        const { t } = play.settle();
        game.time.advance(1); // Gotchii may still wobble from a knock
        out.push(t, solid.faults().length);
      }
      return out;
    });
    assert(s.every((v, i) => (i % 2 ? v === 0 : v < 3)), JSON.stringify(s));
    passed(`wedged between two things${tag}`, s);

    // --- Saved, also in the middle of a roll; then the reset ---
    s = await g(async (game) => {
      play.fresh();
      play.tap('ball');
      play.tap([-2, 0, 12], 2);
      await game.store.save();
      return play.at();
    });
    const reload = async () => {
      await h.page.reload();
      await h.page.waitForFunction(() => window.__game?.ready);
      await g((game) => game.ready.then(() => null));
      await g(installOverlap);
      await g(install);
    };
    await reload();
    assert.deepEqual(await g(() => play.at()), s, 'where it lay');
    await g(async (game) => {
      play.tap('ball');
      game.debug.moveTo([8, 0, 14]);
      game.time.advance(0.6);
      game.controls.action();
      game.time.advance(0.3);
      await game.store.save();
    });
    await reload();
    assert.deepEqual(await g(() => [play.it('ball').lying, solid.faults()]), [true, []]);
    s = await g((game) => {
      play.tap('ball');
      game.debug.moveTo([8, 0, 14]);
      game.time.advance(0.6);
      game.controls.action();
      game.time.advance(0.2);
      game.reset.scene();
      game.reset.gotchii();
      const out = [play.it('ball')?.lying ?? null, solid.faults(), play.holding()];
      game.time.advance(3);
      return [...out, solid.faults()];
    });
    assert.deepEqual(s, [true, [], null, []]);
    passed(`saved and reset${tag}`);
  } finally {
    await h.close();
  }
}

/** On the rug lie flat things. Over one of them the ball rolls as it does over the rug, and says so; it does not rattle on it. */
async function overPaper(size) {
  const tag = size[0] < 500 ? '-390x844' : '';
  const h = await launch({ query: 'footsteps=0&mode=right&scene=floor', size });
  try {
    await h.game(installOverlap);
    await h.game(install);
    const s = await h.game((game) => {
      const out = [];
      const V = game.camera.position.constructor;
      for (const id of ['paper', 'markers']) for (const [vx, vz] of [[0, 0], [30, 0], [-30, 0], [0, 30], [20, 20]]) {
        play.fresh();
        const ball = play.it('ball');
        const { x, z } = play.it(id).spot;
        ball.object3D.position.set(x, 12, z);
        ball.onRelease({ velocity: new V(vx, 0, vz), spot: null, thrown: true });
        const { t } = play.settle();
        out.push({ id, vx, vz, t, rolls: play.seen('roll'), knocks: play.log.filter((e) => e.name === 'bounce' && e.on === id && e.id === 'ball').length, faults: solid.faults() });
      }
      return out;
    });
    for (const one of s) assert(one.rolls > 5 && one.knocks <= 6 && one.t < 9 && !one.faults.length, JSON.stringify(s));
    await h.game((game) => {
      play.fresh();
      const { x, z } = play.it('paper').spot;
      play.it('ball').object3D.position.set(x, 6, z);
      play.it('ball').onRelease({ velocity: null, spot: null, thrown: true });
      game.time.advance(0.5);
    });
    await h.shot(`ball-over-paper${tag}`);
    passed(`over a flat thing${tag}`, s.map(({ rolls, knocks }) => [rolls, knocks]));
  } finally {
    await h.close();
  }
}

/** On the bed he sits on the pillow: the ball, brought there, goes through neither of them, and he sends it back. */
async function onThePillow(size) {
  const tag = size[0] < 500 ? '-390x844' : '';
  const h = await launch({ query: 'footsteps=0&mode=right&scene=floor', size });
  try {
    await h.game(installOverlap);
    await h.game(install);
    const s = await h.game(async (game) => {
      const V = game.camera.position.constructor;
      play.tap('ball');
      const there = game.scenes.goTo('bed', { fade: 0 });
      game.time.advance(0.2);
      await there;
      const brought = play.holding();
      const [him, pillow, ball] = ['gotchii', 'pillow', 'ball'].map(play.it);
      game.controls.drop('all', { force: true });
      him.sitOn('pillow.seat');
      game.time.advance(1);
      const out = { brought, sat: him.slot, thrown: [] };
      const middle = new V();
      for (const [x, y, z, speed] of [[-24, 3, -4, 120], [24, 6, 4, 130], [4, 9, 15, 120], [-14, 16, 8, 90], [0, 26, 0, 0]]) {
        him.pickCenter(middle);
        const { spot } = pillow;
        game.gotchii.setCare({ fatigue: 0 });
        play.log.length = 0;
        ball.slot = null;
        ball.object3D.position.set(spot.x + x, y, spot.z + z);
        const way = new V(-x, 0, -z).setLength(speed || 1);
        ball.onRelease({ velocity: speed ? way : null, spot: null, thrown: true });
        let near = Infinity;
        let t = 0;
        for (; t < 9 && !ball.lying; t += 1 / 60) {
          game.time.advance(1 / 60);
          if (ball.falling || t < 3) near = Math.min(near, ball.object3D.position.distanceTo(him.pickCenter(middle)));
        }
        game.time.advance(1);
        out.thrown.push({ t: +t.toFixed(1), near: +near.toFixed(1), felt: play.seen('felt', 'bump') + play.seen('felt', 'bounce'), still: him.slot, faults: solid.faults() });
      }
      return out;
    });
    assert.deepEqual([s.brought, s.sat], ['ball', 'pillow.seat'], JSON.stringify(s));
    for (const one of s.thrown) assert(one.near > 9 && one.t < 9 && one.still === 'pillow.seat' && !one.faults.length, JSON.stringify(s));
    // On a phone other things may stand in the way of one of them.
    assert(s.thrown.filter(({ felt }) => felt > 0).length >= (tag ? 4 : 5), JSON.stringify(s));
    await h.game((game) => {
      const [him, ball] = ['gotchii', 'ball'].map(play.it);
      const { x, y, z } = him.object3D.position;
      ball.object3D.position.set(x + 13, y + 3, z + 6);
      ball.onRelease({ velocity: ball.object3D.position.clone().set(-90, 0, -40), spot: null, thrown: true });
      game.time.advance(0.12);
    });
    await h.shot(`ball-on-the-pillow${tag}`);
    // The pillow stood up behind him: the ball from there comes back off it.
    const wall = await h.game((game) => {
      game.reset.gotchii();
      game.time.advance(2);
      const [him, pillow, ball] = ['gotchii', 'pillow', 'ball'].map(play.it);
      pillow.own.prepare({ up: true });
      const spot = game.placement.find(pillow, { x: him.spot.x, z: him.spot.z - 11.4, yaw: 0 });
      pillow.own.lay({ up: true });
      pillow.object3D.position.set(spot.x, 2.5, spot.z);
      Object.assign(pillow, { spot, yaw: 0, slot: null, lying: true, falling: false });
      game.time.advance(0.5);
      play.log.length = 0;
      ball.slot = null;
      ball.object3D.position.set(spot.x, 4, spot.z - 9);
      ball.onRelease({ velocity: ball.object3D.position.clone().set(0, 0, 110), spot: null, thrown: true });
      game.time.advance(0.8);
      return { wall: game.gotchii.wall, felt: play.seen('felt', 'bump') + play.seen('felt', 'bounce'), kept: ball.object3D.position.z < spot.z };
    });
    assert.deepEqual(wall, { wall: 'behind', felt: 0, kept: true }, JSON.stringify(wall));
    passed(`he sits on the pillow${tag}`, s.thrown);
  } finally {
    await h.close();
  }
}

if (process.argv[2] === 'pillow') {
  await onThePillow([1280, 800]);
  await onThePillow([390, 844]);
  process.exit(0);
}
await suite([1280, 800]);
await suite([390, 844]);
await overPaper([1280, 800]);
await overPaper([390, 844]);
await onThePillow([1280, 800]);
await onThePillow([390, 844]);
console.log('check-ball ok');
