#!/usr/bin/env bun
/**
 * Checks package `gotchii` alone (every other package is its stub) and saves shots/gotchii-*.png.
 *   bun scripts/check-gotchii.mjs [--logic]      --logic: no portraits
 */
import { CARE } from '../src/gotchii/careConfig.js';
import { launch } from './lib/harness.mjs';

const portraits = !process.argv.includes('--logic');
const h = await launch({ only: ['gotchii'] });
let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail === '' ? '' : ` (${JSON.stringify(detail)})`}`);
};
const near = (a, b, e = 1e-3) => Math.abs(a - b) <= e;
const FINE = { hunger: 0, dirt: 0, tangle: 0, fatigue: 0, wet: 0 };

/** Back to a clean, right-side-out, resting Gotchii with the hands away from him. */
const fresh = (states = {}, seconds = 1.5) =>
  h.game((game, { states, seconds }) => {
    const g = game.gotchii;
    game.debug.pointer('move', innerWidth - 40, innerHeight - 40);
    if (g.flipped) g.flip(false);
    g.setCare({ hunger: 0, dirt: 0, tangle: 0, fatigue: 0, wet: 0 });
    game.time.advance(3);
    g.setCare(states);
    game.time.advance(seconds);
    return g.state();
  }, { states: { ...FINE, ...states }, seconds });

/** Plays the grab system's part: a two-hand hold at `at` for `seconds`, narrowing to `spread`. */
await h.game((game) => {
  const it = game.interactables.get('gotchii');
  const sides = ['left', 'right'];
  window.__hold = {
    take() {
      it.heldBy.push(...sides);
      it.onGrab({ sides });
    },
    keep(seconds, { at = [0, 14, 0], spread = 1 } = {}) {
      for (let t = 0; t < seconds; t += 1 / 60) {
        it.object3D.position.lerp({ x: at[0], y: at[1], z: at[2] }, 0.2);
        it.onHeld({ dt: 1 / 60, sides, squeeze: Math.min(1, Math.max(0, (1 - spread) * 2)), spread });
        game.time.advance(1 / 60);
      }
    },
    drop() {
      it.heldBy.length = 0;
      it.onRelease({ sides, velocity: { x: 0, y: 0, z: 0 } });
    },
  };
  window.__events = [];
  for (const name of ['care', 'flip']) game.events.on(name, (payload) => window.__events.push({ name, ...payload }));
});

try {
  // The states rise with the time of the game (check-time.mjs has how fast), and with neglect.
  let s = await h.game((game) => (game.gotchii.setCare({ hunger: 0, dirt: 0, tangle: 0, fatigue: 0 }), game.time.advance(10), game.gotchii.state()));
  check('by the frames alone nothing rises', Object.values(s.care).every((v) => v === 0), s.care);
  s = await h.game((game) => {
    game.gotchii.live(20, { hunger: 0.2, dirt: 0.1, wet: 0.4 });
    game.time.advance(10);
    const half = game.gotchii.state();
    const soon = game.gotchii.soon();
    game.time.advance(15);
    return { half, soon, whole: game.gotchii.state() };
  });
  check('time that went by shows over as long', near(s.half.care.hunger, 0.1) && near(s.half.wet, 0.2) && near(s.soon.hunger, 0.2) && near(s.whole.care.hunger, 0.2) && near(s.whole.care.dirt, 0.1) && near(s.whole.wet, 0.4) && s.whole.care.tangle === 0, s);
  await fresh();
  s = await h.game((game) => (game.gotchii.setCare({ hunger: 0, dirt: 0, tangle: 0, fatigue: 0 }), game.gotchii.neglect(300), game.gotchii.state()));
  check('neglect(300) = 300 s of rise', near(s.care.hunger, 1) && near(s.care.dirt, CARE.rise.dirt * 300), s.care);
  check('grossness follows', s.grossness > 0.6, s.grossness);

  // Care brings each state down, and grossness after it.
  const applied = await h.game((game) => {
    const g = game.gotchii;
    const point = g.center().add({ x: 0, y: 5, z: 4 });
    const out = {};
    for (const [kind, state] of [['wash', 'dirt'], ['feed', 'hunger'], ['brush', 'tangle']]) {
      const before = g.care[state];
      out[kind] = { returned: g.applyCare({ kind, amount: 0.4, point, tool: 'test' }), fell: before - g.care[state] };
    }
    out.wetAfterWash = g.wet;
    out.dry = { returned: g.applyCare({ kind: 'dry', amount: 0.3, point, tool: 'test' }), fell: out.wetAfterWash - g.wet };
    try {
      g.applyCare({ kind: 'nonsense', amount: 1 });
    } catch {
      out.unknownThrows = true;
    }
    return out;
  });
  // The wash left him damp: the brush takes more (§9.9).
  for (const [kind, by] of [['wash', 0.4], ['feed', 0.4], ['brush', 0.4 * CARE.wet.eases.times]]) check(`${kind} lowers its state`, near(applied[kind].returned, by) && near(applied[kind].fell, by), applied[kind]);
  check('wash wets, dry dries', applied.wetAfterWash > 0.3 && near(applied.dry.fell, 0.3), applied);
  check('unknown kind throws', applied.unknownThrows);
  check('care events', (await h.game(() => window.__events.filter((e) => e.name === 'care').map((e) => e.kind).join())) === 'wash,feed,brush,dry');
  const falling = await h.game((game) => {
    const g = game.gotchii;
    g.setCare({ hunger: 1, dirt: 1, tangle: 1, fatigue: 1 });
    const from = g.grossness;
    for (const kind of ['wash', 'feed', 'brush']) g.applyCare({ kind, amount: 1, tool: 'test' });
    const atOnce = g.grossness;
    game.time.advance(1);
    const soon = g.grossness;
    game.time.advance(9);
    return { from, atOnce, soon, later: g.grossness };
  });
  check('grossness is 1 at worst and comes back smoothly', near(falling.from, 1) && near(falling.atOnce, 1) && falling.soon < 0.9 && falling.soon > 0.4 && falling.later < 0.25, falling);

  // Zones.
  await fresh();
  const zones = await h.game((game) => {
    const g = game.gotchii;
    const c = g.center();
    const at = (x, y, z, r = 9) => c.clone().add(c.clone().set(x, y, z).setLength(r));
    const mouth = g.mouthWorld();
    return {
      mouth: g.contact(mouth, 0.5)?.zone, hair: g.contact(at(-0.18, 0.96, 0.2, 7.4), 1.5)?.zone,
      skin: g.contact(at(0.2, -0.2, 1, 7), 1)?.zone, far: g.contact(at(0, 1, 0, 14), 1), mouthAt: mouth.toArray(),
    };
  });
  check('contact zones', zones.mouth === 'mouth' && zones.hair === 'hair' && zones.skin === 'skin' && zones.far === null, zones);

  // Where a hand lands on him, for the real controls: on his surface, on the camera's side.
  const landings = await h.game((game) => {
    const g = game.gotchii;
    const it = game.interactables.get('gotchii');
    const land = () => {
      const c = g.center();
      const ray = game.pointer.ray(0, 0).clone();
      ray.origin.copy(game.camera.position);
      ray.direction.copy(c).sub(ray.origin).normalize();
      const p = it.surfacePoint(ray);
      return { away: p.distanceTo(c), nearer: p.distanceTo(ray.origin) < c.distanceTo(ray.origin), contact: !!g.contact(p, 1) };
    };
    const out = { rest: land() };
    window.__hold.take();
    window.__hold.keep(1, { spread: 0.5 });
    out.squeezed = land();
    window.__hold.drop();
    g.flip();
    game.time.advance(3);
    out.insideOut = land();
    return out;
  });
  check('a hand lands on his surface', Object.values(landings).every((l) => l.away > 5 && l.away < 9.5 && l.nearer && l.contact), landings);
  await fresh();

  // The hand of the stub pokes him through the real pointer path.
  const poked = await h.game((game) => {
    let verb = null;
    const off = game.events.on('touch', (e) => (verb = e.verb));
    game.debug.click('gotchii');
    off();
    return verb;
  });
  check('a click pokes him', poked === 'poke');

  // Two-hand hold, drop, landing.
  await fresh();
  const drop = await h.game((game) => {
    const g = game.gotchii;
    const table = g.state().position[1];
    window.__hold.take();
    window.__hold.keep(1, { at: [60, 20, 0] });
    const up = g.state();
    window.__hold.drop();
    game.time.advance(0.1);
    const mid = g.state().position[1];
    game.time.advance(1.5);
    return { table, up: up.position, heldBy: up.heldBy, mid, down: g.state().position, maxX: game.scenes.current.bounds.maxX };
  });
  check('released, he falls onto the table inside bounds', drop.heldBy.length === 2 && drop.mid < drop.up[1] && near(drop.down[1], drop.table, 0.01) && drop.down[0] <= drop.maxX, drop);
  await h.game((game) => game.scenes.current && game.interactables.get('gotchii').object3D.position.set(0, 6, -2));

  // Inside-out, from the hands.
  await fresh({ hunger: 0.5, dirt: 0.5, tangle: 0.5, fatigue: 0.8 }, 0.1);
  const flip = await h.game((game, total) => {
    const g = game.gotchii;
    const it = game.interactables.get('gotchii');
    window.__events.length = 0;
    it.heldBy.push('left');
    it.onAction('primary', { sides: ['left'] });
    it.heldBy.length = 0;
    const oneHand = g.flipped;
    window.__hold.take();
    window.__hold.keep(0.5);
    it.onAction('primary', { sides: ['left', 'right'] });
    const start = g.state();
    const again = g.flip();
    window.__hold.keep(total);
    window.__hold.drop();
    game.time.advance(1);
    const settled = g.state();
    const refused = [g.applyCare({ kind: 'feed', amount: 0.2 }), g.applyCare({ kind: 'brush', amount: 0.2 })];
    const washed = g.applyCare({ kind: 'wash', amount: 0.1, tool: 'test' });
    const before = { ...g.care };
    game.time.advance(10);
    const after = { ...g.care };
    const zone = g.contact(g.mouthWorld(), 3)?.zone;
    return { oneHand, start, again, settled, refused, washed, before, after, zone, events: window.__events.filter((e) => e.name === 'flip') };
  }, CARE.insideOut.turn + CARE.insideOut.settle);
  check('one hand cannot turn him', flip.oneHand === false);
  check('flips, then sleeps', flip.start.flipped && !flip.start.asleep && flip.again === false && flip.settled.asleep, [flip.start.asleep, flip.settled.asleep]);
  check('flip event', flip.events.length === 1 && flip.events[0].flipped === true, flip.events);
  check('inside-out: feed and brush return 0, wash works', flip.refused.every((v) => v === 0) && near(flip.washed, 0.1), [flip.refused, flip.washed]);
  check('fatigue falls while asleep', near(flip.before.fatigue - flip.after.fatigue, CARE.insideOut.recovery * 10), flip.after.fatigue);
  check('nothing else changes by the second', near(flip.after.hunger, flip.before.hunger), flip.after.hunger - flip.before.hunger);
  check('inside-out there is only skin', flip.zone === 'skin', flip.zone);
  const back = await h.game((game) => {
    const started = game.gotchii.flip();
    game.time.advance(3);
    return { started, ...game.gotchii.state() };
  });
  check('flips back', back.started && !back.flipped && !back.asleep);
  const cost = await h.game((game) => {
    const t = performance.now();
    for (let i = 0; i < 200; i++) game.gotchii.update(1 / 60);
    return (performance.now() - t) / 200;
  });
  check('cheap enough per frame, ms', cost < 4, cost);

  if (portraits) {
    const shot = (name) => h.shot(`gotchii-${name}`);
    await fresh({}, 0.3);
    await shot('fresh');
    const all = (v) => ({ hunger: v, dirt: v, tangle: v, fatigue: v });
    await fresh(all(0.5));
    await shot('half');
    await fresh(all(1));
    await shot('worst');
    for (const state of Object.keys(CARE.rise)) {
      await fresh({ [state]: 1 });
      await shot(state);
    }
    await fresh({ wet: 1 }, 0.5);
    await shot('wet');

    const touch = (name, count) =>
      h.game((game, { name, count }) => {
        const it = game.interactables.get('gotchii');
        const point = game.gotchii.center().add({ x: 4, y: 0.6, z: 5.6 });
        for (let i = 0; i < count; i++) {
          it[name]({ side: 'right', point, dt: 1 / 60, speed: 8, delta: point.clone().set(0.15, 0, 0) });
          game.time.advance(1 / 60);
        }
      }, { name, count });
    await fresh({}, 0.3);
    await touch('onPoke', 1);
    await h.game((game) => game.time.advance(0.08));
    await shot('poked');
    await fresh({}, 0.3);
    await touch('onStroke', 90);
    await shot('stroked');
    await fresh({}, 0.3);
    await touch('onPress', 60);
    await shot('pressed');

    await fresh({}, 0.3);
    await h.game(() => (window.__hold.take(), window.__hold.keep(1)));
    await shot('held');
    await h.game(() => window.__hold.keep(1, { spread: 0.5 }));
    await shot('squeezed');
    await h.game((game) => {
      window.__hold.keep(0.5);
      window.__hold.drop();
      game.time.advance(0.27);
    });
    await shot('landing');

    await fresh({}, 0.3);
    await h.game((game, dt) => {
      window.__hold.take();
      window.__hold.keep(0.6);
      game.interactables.get('gotchii').onAction('primary', { sides: ['left', 'right'] });
      window.__hold.keep(dt);
    }, CARE.insideOut.turn * 0.4);
    await shot('flip-held');
    await h.game((game) => (window.__hold.keep(2), window.__hold.drop(), game.time.advance(1)));

    await fresh({}, 0.3);
    await h.game((game) => game.gotchii.flip());
    let at = 0;
    for (const part of [20, 35, 50, 75]) {
      await h.game((game, dt) => game.time.advance(dt), ((part - at) / 100) * CARE.insideOut.turn);
      at = part;
      await shot(`flip-${part}`);
    }
    await h.game((game) => game.time.advance(3));
    await shot('inside-out');
    await h.game((game, dt) => (game.gotchii.flip(), game.time.advance(dt)), CARE.insideOut.turn / 2);
    await shot('flip-back-50');
  }
} finally {
  await h.close();
}
console.log(failed ? `${failed} check(s) failed` : 'gotchii ok');
process.exitCode = failed ? 1 : 0;
