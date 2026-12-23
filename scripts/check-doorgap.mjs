#!/usr/bin/env bun
/**
 * The ball and the gap under the door (ARCHITECTURE §9.6, docs/SCENES.md 5.2), every package real, at both sizes: thrown hard enough it goes
 * under the door and is gone; too weak, beside the door or too high it comes back or stays; footsteps, and it rolls back in by itself; it is
 * out there after a trip and a reload; both resets of the place bring it home. → shots/doorgap-*.png
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { installOverlap } from './lib/overlap.mjs';

const passed = (what, note) => console.log(`ok  ${what}${note ? `  ${JSON.stringify(note)}` : ''}`);
const install = (game) => {
  const { debug, time, controls } = game;
  const log = [];
  for (const name of ['act', 'bounce', 'land', 'felt']) game.events.on(name, (e) => log.push({ name, ...e }));
  const ball = () => game.objects.get('ball');
  window.play = {
    log,
    ball,
    did: (what) => log.filter((e) => e.name === 'act' && e.id === 'ball' && e.what === what).length,
    at: () => ball().object3D.position.toArray().map((v) => +v.toFixed(2)),
    out: () => ball().slot === 'hall.ball',
    fresh() {
      controls.drop('all', { force: true });
      controls.setMode('right');
      game.gotchii.reset();
      game.reset.scene();
      debug.moveTo([10, 0, 12]);
      time.advance(1);
      log.length = 0;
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
    /** Thrown by the hand: from one point over the rug to another, let go on the way. */
    toss(from, to, frames = 9) {
      play.tap('ball');
      const [a, b] = [from, to].map((p) => debug.screenOf(p));
      debug.pointer('move', a.x, a.y);
      time.advance(0.7);
      for (let k = 0; k <= frames; k++) {
        debug.pointer('move', a.x + ((b.x - a.x) * k) / frames, a.y + ((b.y - a.y) * k) / frames);
        time.advance(1 / 60);
      }
      debug.pointer('down', b.x, b.y);
      time.advance(1 / 60);
      debug.pointer('up', b.x, b.y);
      return controls.holding('right') === null;
    },
    /** Until it lies still or is gone; → the least z it had on the way. */
    settle(most = 12) {
      let least = 99;
      let t = 0;
      for (; t < most && !ball().lying; t += 1 / 60) {
        time.advance(1 / 60);
        least = Math.min(least, ball().object3D.position.z);
      }
      return { t: +t.toFixed(2), least: +least.toFixed(1) };
    },
    /** Sent off by itself from a point of the rug, for a way that a hand would hit only by luck. */
    send(at, velocity) {
      controls.drop('all', { force: true });
      ball().object3D.position.set(...at);
      Object.assign(ball(), { lying: false, slot: null, spot: null, falling: true });
      ball().own.release({ velocity: ball().object3D.position.clone().set(...velocity), thrown: true });
    },
  };
  return null;
};

async function suite(size) {
  const tag = size[0] < 500 ? '-390x844' : '';
  const h = await launch({ query: 'mode=right&scene=floor&vision=full', size });
  const g = h.game;
  const reload = async () => {
    await g((game) => (game.store.save(), null));
    await h.page.goto(`${new URL(h.page.url()).origin}/?paused=1&vision=full&mode=right`);
    await h.page.waitForFunction(() => window.__game?.ready);
    await g((game) => game.ready.then(() => null));
    await g(installOverlap);
    await g(install);
  };
  try {
    await g(installOverlap);
    await g(install);

    // --- By a hand: over the rug past Gotchii, toward the door ---
    let s = await g((game) => {
      play.fresh();
      const out = { free: play.toss(...(innerWidth < 500 ? [[-4, 0, 6], [-13, 0, -22]] : [[-20, 0, 12], [-22, 0, -20]])) };
      for (let i = 0; i < 240 && play.at()[2] > -36 && !play.ball().lying; i++) game.time.advance(1 / 60);
      out.on = play.at();
      return out;
    });
    await h.shot(`doorgap-goes${tag}`);
    Object.assign(s, await g((game) => ({ end: play.settle(), out: play.out(), under: play.did('under'), spot: play.ball().spot, inSight: (() => {
      const { x, y } = game.debug.screenOf('ball');
      return game.interactables.pick(game.pointer.ray((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2))?.it.id ?? null;
    })(), faults: solid.faults() })));
    await g((game) => (game.debug.moveTo([12, 0, 14]), game.time.advance(1.2), null));
    await h.shot(`doorgap-gone${tag}`);
    assert.deepEqual([s.free, s.out, s.under, s.spot, s.faults], [true, true, 1, null, []], JSON.stringify(s));
    assert(s.on[2] < -30 && s.inSight !== 'ball', JSON.stringify(s));
    passed(`thrown at the gap, it is gone${tag}`, s);

    // --- Too weak, beside the door, too high ---
    s = await g(() => {
      const go = (at, velocity) => {
        play.fresh();
        play.send(at, velocity);
        const { t, least } = play.settle();
        return { t, least, out: play.out(), door: play.log.filter((e) => e.on === 'door').length, z: play.at()[2] };
      };
      return { weak: go([-12, 3, -20], [0, 0, -40]), beside: go([12, 3, -20], [0, 0, -130]), high: go([-12, 9, -20], [0, 60, -150]), straight: go([-12, 3, -21], [0, 0, -100]) };
    });
    assert(!s.weak.out && s.weak.least > -25 && !s.beside.out && s.beside.least > -25, JSON.stringify(s));
    assert(!s.high.out && s.high.door > 0 && s.high.least > -46 && s.high.z > -25 && s.straight.out, JSON.stringify(s));
    passed(`too weak, beside the door or too high it stays in the room${tag}`, s);

    // --- Later: somebody comes, and it rolls back ---
    await h.page.mouse.click(size[0] / 2, size[1] - 30); // the browser lets sound start in a gesture
    s = await g(async (game) => {
      play.fresh();
      play.send([-12, 3, -21], [0, 0, -100]);
      play.settle();
      const out = { gone: play.out(), waited: 0, walked: null };
      const { walk } = game.sound.footsteps;
      game.sound.footsteps.walk = (how) => ((out.walked = { at: Math.round(out.waited), how, kind: walk(how)?.kind ?? null }), null);
      for (; play.out() && out.waited < 120; out.waited += 0.1) game.time.advance(0.1);
      game.sound.footsteps.walk = walk;
      out.back = play.did('back');
      for (let i = 0; i < 100 && play.at()[2] < -32; i++) game.time.advance(1 / 60);
      out.on = play.at();
      return out;
    });
    await h.shot(`doorgap-back${tag}`);
    Object.assign(s, await g((game) => {
      const end = play.settle();
      game.time.advance(3);
      const out = { end, z: play.at()[2], out: play.out(), faults: solid.faults(), met: play.log.filter((e) => e.name === 'felt').length };
      play.tap('ball');
      out.held = game.controls.holding('right')?.id ?? null;
      return out;
    }));
    assert(s.gone && s.waited >= 40 && s.waited < 85 && s.walked && s.walked.how.stops && s.walked.kind !== 'by', JSON.stringify(s));
    assert.deepEqual([s.back, s.out, s.faults, s.held], [1, false, [], 'ball'], JSON.stringify(s));
    assert(s.z > -25, JSON.stringify(s));
    passed(`footsteps, and it rolls back${tag}`, s);

    // --- It waits until they stand at the door; when they are not heard, they come all the same ---
    s = await g((game) => {
      const run = (walk) => {
        play.fresh();
        play.send([-12, 3, -21], [0, 0, -100]);
        play.settle();
        const before = game.sound.footsteps.walk;
        let called = null;
        let t = 0;
        game.sound.footsteps.walk = () => ((called = t), walk && game.events.emit('footsteps', { walk }), walk);
        for (; play.out() && t < 120; t += 0.1) game.time.advance(0.1);
        game.sound.footsteps.walk = before;
        return +(t - called).toFixed(1);
      };
      return { heard: run({ seconds: 14, stands: [7.2, 11], steps: [{ t: 1, gain: 0.2, aside: 6 }, { t: 6, gain: 0.8, aside: 0.4 }, { t: 8, gain: 0.8, aside: 0 }, { t: 12, gain: 0.1, aside: 5 }] }), silent: run(null) };
    });
    assert(Math.abs(s.heard - 8.5) < 0.4 && s.silent > 5 && s.silent < 20, JSON.stringify(s));
    passed(`it comes when somebody stands at the door${tag}`, s);

    // --- Sent back in, it hits him from behind: he never knocks it out again, however he plays ---
    s = await g((game) => {
      const out = [];
      for (let i = 0; i < 8; i++) {
        play.fresh();
        play.send([-12, 3, -21], [0, 0, -100]);
        play.settle();
        const { walk } = game.sound.footsteps;
        game.sound.footsteps.walk = () => null;
        for (let t = 0; play.out() && t < 100; t += 0.1) game.time.advance(0.1);
        game.sound.footsteps.walk = walk;
        play.settle();
        game.time.advance(3);
        out.push([play.out(), play.log.filter((e) => e.name === 'felt').length > 0, play.at()[2] > -25]);
      }
      return out;
    });
    assert(s.every(([out, , inside]) => !out && inside) && s.filter(([, met]) => met).length >= 3, JSON.stringify(s));
    passed(`he never knocks it out again${tag}`, s.length);

    // --- Out there over a trip and a reload; the reset brings it home ---
    s = await g(async (game) => {
      const go = async (id) => {
        const there = game.scenes.goTo(id, { fade: 0 });
        game.time.advance(0.1);
        await there;
        game.time.advance(0.3);
      };
      play.fresh();
      play.send([-12, 3, -21], [0, 0, -100]);
      play.settle();
      await go('desk');
      const away = !play.ball();
      game.time.advance(5);
      await go('floor');
      return { away, still: play.out() };
    });
    await reload();
    Object.assign(s, await g((game) => {
      const out = { reloaded: play.out() };
      let t = 0;
      for (; play.out() && t < 60; t += 0.1) game.time.advance(0.1);
      out.soon = +t.toFixed(1);
      play.settle();
      play.fresh();
      play.send([-12, 3, -21], [0, 0, -100]);
      play.settle();
      const gone = play.out();
      game.reset.scene();
      game.time.advance(0.5);
      const [x, , z] = game.scenes.current.spawns.ball;
      Object.assign(out, { gone, home: Math.hypot(play.at()[0] - x, play.at()[2] - z) < 0.1, out: play.out(), errors: game.debug.errors });
      return out;
    }));
    assert.deepEqual([s.away, s.still, s.reloaded, s.gone, s.home, s.out, s.errors], [true, true, true, true, true, false, []], JSON.stringify(s));
    assert(s.soon < 40, JSON.stringify(s));
    passed(`out there after a trip and a reload; the reset brings it home${tag}`, s);
    for (const renderer of ['classic']) {
      await g((game, renderer) => {
        game.pipeline.setRenderer(renderer);
        play.send([-12, 3, -21], [0, 0, -100]);
        for (let i = 0; i < 100 && play.at()[2] > -38; i++) game.time.advance(1 / 60);
        return null;
      }, renderer);
      await h.shot(`doorgap-${renderer}${tag}`);
    }
  } finally {
    await h.close();
  }
}

await suite([1280, 800]);
await suite([390, 844]);
console.log('doorgap ok');
