#!/usr/bin/env bun
/**
 * The markers and the paper (ARCHITECTURE §9.6), every package real, at both sizes: a line on the paper, four colours, a new sheet;
 * a line on Gotchii, which is dirt, and which only the wet sponge takes off, where it rubs; saved and reset.
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { installOverlap } from './lib/overlap.mjs';

const passed = (what, note) => console.log(`ok  ${what}${note ? `  ${JSON.stringify(note)}` : ''}`);
const install = (game) => {
  const { debug, time } = game;
  const it = (id) => game.interactables.get(id);
  const log = [];
  for (const name of ['care', 'draw', 'act', 'release']) game.events.on(name, (e) => log.push({ name, ...e }));
  window.play = {
    log,
    it,
    fresh(care = {}) {
      game.controls.drop('all', { force: true });
      game.controls.setMode('right');
      game.gotchii.reset();
      game.objects.spawn('markers');
      game.objects.spawn('paper');
      game.objects.reset();
      // The paper where the brush was: on an upright screen there is no other place in clear view.
      const [brush, paper, markers] = [it('brush'), it('paper'), it('markers')];
      const near = { ...brush.spot };
      const other = { ...paper.spot };
      it('spoon').onRelease({ spot: { slot: 'bowl.mush' } });
      it('towel').onRelease({ spot: { slot: 'basin.edge' } });
      brush.spot = paper.spot = markers.spot = null;
      paper.onRelease({ spot: game.placement.find(paper, { x: near.x - 4, z: near.z, yaw: 0 }) });
      brush.onRelease({ spot: game.placement.find(brush, other) });
      markers.onRelease({ spot: game.placement.find(markers, { x: 0, z: 9, yaw: 0 }) });
      debug.moveTo([4, 0, 13]);
      time.advance(2);
      // A clean sheet and the first colour, which the game is told.
      it('paper').set('.'.repeat(22 * 21));
      it('markers').set(0);
      game.gotchii.setCare({ hunger: 0, dirt: 0, tangle: 0, fatigue: 0, wet: 0, ...care });
      log.length = 0;
    },
    tap(target, settle = 0.8) {
      debug.moveTo(target);
      time.advance(0.35);
      const { x, y } = debug.screenOf(target);
      debug.pointer('down', x, y);
      time.advance(0.12);
      debug.pointer('up', x, y);
      time.advance(settle);
    },
    /** Pressed from point to point; still down at the end. */
    line(points, seconds = 0.35) {
      const at = points.map((p) => debug.screenOf(p));
      debug.pointer('move', at[0].x, at[0].y);
      time.advance(0.6);
      debug.pointer('down', at[0].x, at[0].y);
      time.advance(0.25);
      at.slice(1).forEach((b, i) => {
        const a = at[i];
        const n = Math.round(seconds * 60);
        for (let k = 1; k <= n; k++) {
          debug.pointer('move', a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n);
          time.advance(1 / 60);
        }
        time.advance(0.12);
      });
    },
    up() {
      debug.pointer('up', 0, 0);
      time.advance(0.2);
    },
    holding: () => game.state().controls.holding.right,
    marks: () => it('paper').setting(),
    /** How many texels each colour has. */
    colours: () => [0, 1, 2, 3].map((i) => [...play.marks()].filter((c) => c === String(i)).length),
    on(dx, dz) {
      const { x, z } = it('paper').spot;
      return [x + dx, 0.5, z + dz];
    },
    ink: () => +game.gotchii.ink.toFixed(1),
    dirt: () => +game.gotchii.care.dirt.toFixed(3),
  };
};

async function suite(size) {
  const tag = size[0] < 500 ? '-390x844' : '';
  const h = await launch({ query: 'footsteps=0&mode=right', size, places: ['desk'] });
  const g = h.game;
  const park = () => g((game) => (game.debug.moveTo([0, 0, 17]), game.time.advance(1), null));
  try {
    await g(installOverlap);
    await g(install);

    // --- On paper ---
    let s = await g(() => {
      play.fresh();
      const out = { faults: solid.faults() };
      play.tap('markers');
      out.held = play.holding();
      out.button = document.querySelector('[data-ui=action]').textContent;
      play.line([play.on(-4, -3), play.on(3, -3)]);
      return out;
    });
    await h.shot(`markers-paper${tag}`);
    assert.deepEqual([s.faults, s.held, s.button], [[], 'markers', 'Next colour'], JSON.stringify(s));
    s = await g((game) => {
      play.up();
      const out = { first: play.colours() };
      for (const [i, z] of [[1, -1], [2, 1], [3, 3]]) {
        game.controls.action();
        play.line([play.on(-4, z), play.on(3, z)]);
        play.up();
        out[i] = play.colours()[i];
      }
      out.first2 = play.colours()[0];
      out.events = play.log.filter((e) => e.name === 'draw' && e.on === 'paper').length;
      out.caps = play.log.filter((e) => e.name === 'act').length;
      out.held = play.holding();
      out.ink = play.ink();
      game.controls.action(); // round again
      return out;
    });
    await park();
    await h.shot(`markers-colours${tag}`);
    assert(s.first[0] >= 9 && s.first[0] <= 30 && s.first.slice(1).every((n) => n === 0), JSON.stringify(s));
    assert([s[1], s[2], s[3]].every((n) => n >= 9), JSON.stringify(s));
    assert(s.events > 20 && s.caps === 3 && s.held === 'markers' && s.ink === 0, JSON.stringify(s));
    passed(`four colours on the paper${tag}`, s);

    // A short click is a dot; a click beside the paper puts the markers down.
    s = await g(() => {
      play.fresh();
      play.tap('markers');
      play.tap(play.on(0, 0));
      const dot = play.colours()[0];
      const held = play.holding();
      const { x, z } = play.it('markers').spot ?? { x: 0, z: 0 };
      play.tap([-1, 0, 7.5], 1.2);
      return { dot, held, after: play.holding(), x, z, faults: solid.faults() };
    });
    assert(s.dot >= 1 && s.dot <= 6 && s.held === 'markers' && s.after === null && !s.faults.length, JSON.stringify(s));
    passed(`a dot; put down beside it${tag}`);

    // --- The paper in the hand: flat, with its drawing; a new sheet ---
    s = await g((game) => {
      const before = play.colours()[0];
      play.tap('paper');
      const { up } = game.interactables.get('paper').object3D;
      const q = play.it('paper').body.getWorldQuaternion(play.it('paper').object3D.quaternion.clone());
      return { before, held: play.holding(), level: up.clone().applyQuaternion(q).y, button: document.querySelector('[data-ui=action]').textContent };
    });
    await h.shot(`paper-held${tag}`);
    assert(s.before >= 1 && s.held === 'paper' && s.level > 0.999, JSON.stringify(s));
    s = await g((game) => {
      game.controls.action();
      game.time.advance(0.1);
      const blank = play.colours();
      const back = [innerWidth < 500 ? 6 : 20, 0, 12];
      play.tap(back, 1.5);
      return { blank, held: play.holding(), faults: solid.faults(), sheet: play.log.some((e) => e.name === 'act' && e.id === 'paper') };
    });
    assert.deepEqual(s, { blank: [0, 0, 0, 0], held: null, faults: [], sheet: true });
    passed(`the paper in the hand, a new sheet${tag}`);

    // --- On him: funny, and dirt ---
    s = await g(() => {
      play.fresh();
      play.tap('markers');
      const at = [0, 0, 0];
      const him = play.it('gotchii').object3D.position;
      const p = (x, y, z) => [him.x + x, him.y + y, him.z + z];
      play.line([p(-4.5, 3.4, 4), p(-1, 4.6, 5), p(3.5, 3.6, 4)], 0.5);
      at[0] = play.ink();
      return { ink: at[0], dirt: play.dirt() };
    });
    await h.shot(`markers-on-him${tag}`);
    assert(s.ink > 15 && s.dirt > 0.02, JSON.stringify(s));
    s = await g((game) => {
      play.up();
      const him = play.it('gotchii').object3D.position;
      const p = (x, y, z) => [him.x + x, him.y + y, him.z + z];
      game.controls.action();
      play.line([p(-3, -1.2, 6), p(-1, -0.4, 7), p(1.4, -0.5, 7), p(3.4, -1.2, 6)], 0.3);
      play.up();
      return { ink: play.ink(), dirt: play.dirt(), care: play.log.filter((e) => e.name === 'care' && e.kind === 'draw' && e.tool === 'markers').length };
    });
    await park();
    await h.shot(`markers-on-him-after${tag}`);
    assert(s.care > 20 && s.ink > 25 && Math.abs(s.dirt - s.ink * 0.0016) < 0.02, JSON.stringify(s));
    passed(`drawn on him${tag}`, s);

    // Saved; also his ink.
    const before = await g(async (game) => {
      game.controls.drop('all');
      game.time.advance(1.5);
      await game.store.save();
      return [play.ink(), play.it('markers').setting(), play.marks()];
    });
    await h.page.reload();
    await h.page.waitForFunction(() => window.__game?.ready);
    await g((game) => game.ready.then(() => null));
    await g(installOverlap);
    await g(install);
    const after = await g(() => [play.ink(), play.it('markers').setting(), play.marks()]);
    assert(Math.abs(after[0] - before[0]) < 0.01 && before[1] === 1, JSON.stringify([before, after]));
    assert.deepEqual(after.slice(1), before.slice(1));
    passed(`saved${tag}`, after[0]);

    // --- Washing: a dry sponge does nothing, neither does the towel; washing elsewhere leaves it, and its dirt ---
    s = await g(async (game) => {
      const out = { ink: [play.ink()] };
      const { gotchii } = game;
      const c = gotchii.center();
      const V = c.constructor;
      const behind = new V(c.x, c.y, c.z - 7);
      const wash = (point, n) => {
        for (let i = 0; i < n; i++) gotchii.applyCare({ kind: 'wash', amount: 0.25 / 60, point, tool: 'sponge', speed: 30 });
      };
      gotchii.setCare({ dirt: 0.6 });
      wash(behind, 400);
      out.ink.push(play.ink());
      // The game washes all of it off; the ink that is still on him, where the sponge was not, keeps its own.
      game.link.control('set', 'Toma holds Sponge. Sponge is Wet, has Water 4.');
      for (let i = 0; i < 3; i++) {
        wash(behind, 30);
        game.time.advance(1.1);
        await game.link.do('Toma washes Gotchii.');
      }
      game.link.control('set', 'Toma does not hold Sponge. Sponge is not Wet, has Water 0.');
      game.time.advance(1);
      out.left = play.dirt();
      gotchii.applyCare({ kind: 'dry', amount: 1, point: new V(c.x, c.y, c.z + 7), tool: 'towel', speed: 30 });
      gotchii.applyCare({ kind: 'brush', amount: 1, point: new V(c.x, c.y, c.z + 7), tool: 'brush', speed: 30 });
      out.ink.push(play.ink());
      return out;
    });
    assert(s.ink[1] === s.ink[0] && s.ink[2] === s.ink[0] && Math.abs(s.left - s.ink[0] * 0.0016) < 0.005, JSON.stringify(s));
    passed(`washing elsewhere leaves it, and its dirt${tag}`, s);

    s = await g((game) => {
      const rub = (seconds) => {
        const { x, y } = game.debug.screenOf('gotchii');
        const r = innerWidth < 500 ? 46 : 85;
        game.debug.pointer('move', x, y);
        game.time.advance(0.5);
        game.debug.pointer('down', x, y);
        for (let t = 0; t < seconds; t += 1 / 60) {
          game.debug.pointer('move', x + Math.sin(t * 7) * r, y - r * 0.15 + Math.cos(t * 4.3) * r * 0.7);
          game.time.advance(1 / 60);
        }
        play.up();
      };
      const out = { start: play.ink() };
      play.tap('sponge');
      rub(2);
      out.dry = play.ink();
      play.tap('basin');
      rub(1.5);
      out.half = play.ink();
      return out;
    });
    await park();
    await h.shot(`markers-half-washed${tag}`);
    assert(s.dry === s.start && s.half < s.start, JSON.stringify(s));
    const washed = await g((game) => {
      for (let k = 0; k < 9 && play.ink() > 0; k++) {
        play.tap('basin');
        const { x, y } = game.debug.screenOf('gotchii');
        const r = innerWidth < 500 ? 46 : 85;
        game.debug.pointer('move', x, y);
        game.time.advance(0.5);
        game.debug.pointer('down', x, y);
        for (let t = k * 4; t < k * 4 + 4; t += 1 / 60) {
          game.debug.pointer('move', x + Math.sin(t * 7) * r, y - r * 0.15 + Math.cos(t * 4.3) * r * 0.7);
          game.time.advance(1 / 60);
        }
        play.up();
      }
      return { ink: play.ink(), dirt: play.dirt() };
    });
    assert(washed.ink === 0 && washed.dirt < 0.05, JSON.stringify(washed));
    passed(`the wet sponge takes it off${tag}`, { ...s, ...washed });

    // --- Inside-out nothing can be drawn, and what was drawn comes back out; the resets ---
    s = await g((game) => {
      play.fresh();
      const { gotchii } = game;
      const front = () => { const c = gotchii.center(); c.z += 7; return c; };
      const draw = () => gotchii.applyCare({ kind: 'draw', amount: 0, colour: 2, from: null, point: front(), tool: 'markers', speed: 10 });
      draw();
      const drawn = play.ink();
      gotchii.flip(true);
      game.time.advance(3);
      const applied = draw();
      gotchii.applyCare({ kind: 'wash', amount: 0.5, point: front(), tool: 'sponge', speed: 30 });
      const inside = play.ink();
      gotchii.flip(false);
      game.time.advance(3);
      const out = { same: drawn > 0 && drawn === inside && inside === play.ink(), applied };
      play.tap('markers');
      play.line([play.on(-3, 0), play.on(3, 0)]);
      play.up();
      game.controls.action();
      out.drew = play.colours()[0] > 5;
      game.reset.scene();
      game.time.advance(0.5);
      out.scene = [play.colours()[0], play.it('markers').setting(), play.ink() > 0, play.holding(), solid.faults().length];
      game.reset.gotchii();
      out.gotchii = play.ink();
      return out;
    });
    assert.deepEqual(s, { same: true, applied: 0, drew: true, scene: [0, 0, true, null, 0], gotchii: 0 });
    passed(`inside-out, and the resets${tag}`);
  } finally {
    await h.close();
  }
}

await suite([1280, 800]);
await suite([390, 844]);
console.log('check-markers ok');
