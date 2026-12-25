#!/usr/bin/env bun
/**
 * The place on the windowsill and the weather outside (ARCHITECTURE §10.1, §10.4), every package real, at 1280x800 and 390x844: the surface, the layout, the
 * looks, how it reads at night and by day in every way it can be drawn; the rain, the storm and the birds that go with the ambient sounds.
 * → shots/sill-*.png. What the objects do is check-window.mjs.
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { installOverlap } from './lib/overlap.mjs';
import { reads } from './lib/reads.mjs';
import { installSeen } from './lib/seen.mjs';

const passed = (what, note) => console.log(`ok  ${what}${note ? `  ${JSON.stringify(note)}` : ''}`);
const SILL = ['globe', 'handfan', 'magnifier', 'mister'];

for (const size of [[1280, 800], [390, 844]]) {
  const tag = size[0] < 720 ? '-390x844' : '';
  const say = (what) => `${size.join('x')} ${what}`;
  const h = await launch({ size, query: 'scene=window&mode=right&footsteps=0' });
  const { game: g } = h;
  try {
    await g(installOverlap);
    await g(installSeen);
    const ground = await g((game) => {
      const { bounds: b, def } = game.scenes.current;
      const out = { off: 0, other: {}, props: def.surface.props.map(({ at: [x, z] }) => look.below(x, z).names[0]) };
      for (let i = 0; i <= 20; i++) for (let j = 0; j <= 10; j++) {
        const [x, z] = [b.minX + ((b.maxX - b.minX) * i) / 20, b.minZ + ((b.maxZ - b.minZ) * j) / 10];
        if (def.surface.props.some(({ at, half }) => Math.abs(x - at[0]) < half[0] + 3 && Math.abs(z - at[1]) < half[1] + 3)) continue; // (leaves hang over)
        const { y, names } = look.below(x, z);
        out.off = Math.max(out.off, Math.abs(y));
        if (names[0] !== 'sill') out.other[names[0]] = [x, z];
      }
      return out;
    });
    assert(ground.off < 0.01, JSON.stringify(ground));
    assert.deepEqual([ground.other, ground.props], [{}, ['plant', 'avocado']]);
    passed(say('the sill is flat and bare, but for the two that grow'));

    const at = await g((game) => {
      game.debug.moveTo([0, 0, 26]);
      game.time.advance(1);
      return {
        here: game.objects.list.map((it) => it.id).sort(),
        away: game.objects.list.filter((it) => { const [x, , z] = game.scenes.current.spawns[it.id] ?? [99, 0, 99]; return Math.hypot(it.spot.x - x, it.spot.z - z) > 0.01; }).map((it) => it.id),
        faults: solid.faults(),
        hidden: ['gotchii', ...game.objects.list.map((it) => it.id)].filter((id) => {
          const { x, y } = game.debug.screenOf(id);
          return game.interactables.pick(game.pointer.ray((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2))?.it.id !== id;
        }),
      };
    });
    assert.deepEqual(at, { here: SILL, away: [], faults: [], hidden: [] }, JSON.stringify(at));
    passed(say('its objects are at their places, and each can be pointed at'));

    const views = await g(async () => {
      const out = {};
      for (const name of ['front', 'left', 'right']) {
        await look.to(name);
        out[name] = look.seen();
      }
      await look.to('front');
      return out;
    });
    for (const [name, seen] of Object.entries(views)) assert(!seen.nothing, `${name}: ${JSON.stringify(seen)}`);
    assert(views.front.outside > 150 && views.front.sill > 300, JSON.stringify(views.front));
    assert(views.left.bed > 200 && !(views.left.desk > 8), JSON.stringify(views.left));
    assert(views.right.desk > 100 && !(views.right.bed > 8), JSON.stringify(views.right));
    passed(say('the looks'), { outside: views.front.outside, bed: views.left.bed, desk: views.right.desk });

    await reads(h, { shot: 'sill', tag, bare: tag ? { x: [-14, -9], z: [6, 11] } : { x: [1.5, 6.5], z: [7.6, 11] }, least: 9 });
    passed(say('it reads at every pixel size, night and day'));

    // The weather goes with the sounds, at any place and at once; the clock's hour stays under it.
    await g((game, tag) => {
      game.pipeline.setRenderer('stable');
      game.pipeline.setDensity(1);
      game.vision.set('full');
      game.clock.setTime(12);
      window.outside = (names, seconds = 1) => {
        for (const id of ['rain', 'storm', 'birds']) game.sound.set(id, names.includes(id));
        game.time.advance(seconds);
        const { daylight, weather } = game.room;
        const parts = [...game.room.group.getObjectByName('weather').children].filter((o) => o.visible && o.name).map((o) => o.name);
        return { ...weather, sun: daylight.sun.strength, day: daylight.strength, parts, light: game.debug.colorAt([tag ? -1 : 4, 0, 9.5], 3).slice(0, 3).reduce((a, b) => a + b) / 3 };
      };
    }, tag);
    const sky = {};
    for (const [name, sounds] of Object.entries({ fair: [], rain: ['rain'], storm: ['storm'], both: ['rain', 'storm'], birds: ['birds'] })) {
      sky[name] = await g((game, sounds) => outside(sounds), sounds);
      await h.shot(`sill-weather-${name}${tag}`);
    }
    assert.deepEqual(Object.values(sky).map(({ sky, birds, sun, parts }) => [sky, birds, sun > 0, parts.length]), [
      ['fair', false, true, 0], ['rain', false, false, 3], ['storm', false, false, 4], ['storm', false, false, 4], ['fair', true, true, 0],
    ], JSON.stringify(sky));
    assert(sky.fair.light > sky.rain.light + 8 && sky.rain.light > sky.storm.light + 8, JSON.stringify(sky));
    passed(say('rain, storm and birds with their sounds'), Object.fromEntries(Object.entries(sky).map(([name, { light, day }]) => [name, [Math.round(light), +day.toFixed(2)]])));

    // It moves: the rain falls, a bird comes and goes; at night no bird is seen, and rain takes the stars.
    const moves = await g((game) => {
      const view = () => new Uint32Array(game.debug.pixels().data.buffer.slice(0));
      const changed = (seconds) => { const a = view(); game.time.advance(seconds); const b = view(); return a.reduce((n, v, i) => n + (v !== b[i]), 0); };
      game.debug.moveTo([0, 0, 26]);
      outside(['rain']);
      const rain = changed(0.2);
      outside(['birds']);
      const flock = [];
      game.room.group.getObjectByName('weather').traverse((o) => o.name === 'bird' && flock.push(o));
      let flown = 0;
      let sat = 0;
      for (let i = 0; i < 90; i++) {
        const before = flock.map((o) => o.position.x);
        game.time.advance(0.5);
        for (const [k, o] of flock.entries()) if (o.visible) (Math.abs(o.position.x - before[k]) > 2 ? flown++ : sat++);
      }
      game.clock.setTime(23);
      const night = outside(['birds']).birds;
      return { rain, flock: flock.length, flown, sat, night };
    });
    assert(moves.rain > 150 && moves.flown > 5 && moves.sat > 20 && moves.flock === 3 && !moves.night, JSON.stringify(moves));
    passed(say('the rain falls, the birds sit and fly, and sleep at night'), moves);

    // Lightning: a soft light that comes twice and goes, by itself in a storm; not into the room with the daylight kept out. Each brings one thunder.
    const strike = await g((game) => {
      game.clock.setTime(22, 30);
      outside(['storm']);
      const bolts = [];
      game.events.on('lightning', (bolt) => bolts.push(bolt));
      const sky = () => game.debug.colorAt([-14, 16, -34], 12).slice(0, 3).reduce((a, b) => a + b);
      const view = game.room.group.getObjectByName('outside').material.color;
      const dark = sky();
      /** How bright the view is every 1/20 s, and in which of these a lightning came. */
      const trace = (seconds) => {
        const [bright, came] = [[], []];
        for (let i = 0; i < seconds * 20; i++) {
          const before = bolts.length;
          game.time.advance(0.05);
          bright.push(view.r);
          if (bolts.length > before) came.push(i);
        }
        const [least, most] = [Math.min(...bright), Math.max(...bright)];
        const lit = bright.map((v, i) => [v, i]).filter(([v]) => v > least + 0.01).map(([, i]) => i);
        return { least, most, came, dark: came.filter((i) => !lit.includes(i)), alone: lit.filter((i) => !came.some((c) => i >= c && i <= c + 15)) };
      };
      game.room.strike();
      game.time.advance(0.05);
      const lit = sky();
      const first = bolts.length;
      game.time.advance(0.8); // it is over
      return { dark, lit, first, alone: trace(24), bolts };
    });
    assert(strike.first === 1 && strike.bolts.length >= 2 && strike.bolts.length <= 5, JSON.stringify(strike));
    for (const { near, after } of strike.bolts) assert(near >= 0 && near <= 1 && after >= 0.9 && after <= 2.8, JSON.stringify(strike.bolts));
    assert(strike.lit > strike.dark + 25 && strike.alone.most > strike.alone.least && !strike.alone.dark.length && !strike.alone.alone.length, JSON.stringify(strike));
    await g((game) => (game.room.strike(), game.time.advance(0.05)));
    await h.shot(`sill-lightning${tag}`);
    strike.classic = await g((game) => {
      const sky = () => game.debug.colorAt([-14, 16, -34], 12).slice(0, 3).reduce((a, b) => a + b);
      game.pipeline.setRenderer('classic');
      game.time.advance(0.8);
      const dark = sky();
      game.room.strike();
      game.time.advance(0.05);
      return [dark, sky()];
    });
    await h.shot(`sill-lightning-classic${tag}`);
    await g((game) => (game.pipeline.setRenderer('stable'), null));
    assert(strike.classic[1] > strike.classic[0] + 25, JSON.stringify(strike.classic));
    passed(say('lightning in a storm'), strike);

    for (const [name, hour] of [['dawn', 6.2], ['dusk', 18]]) {
      await g((game, hour) => (outside(['birds'], 0.1), game.clock.setTime(Math.floor(hour), (hour % 1) * 60), game.time.advance(0.3)), hour);
      await h.shot(`sill-${name}${tag}`);
    }
    for (const name of ['left', 'right']) {
      await g(async (game, name) => (outside([]), game.clock.setTime(12), await look.to(name)), name);
      await h.shot(`sill-${name}${tag}`);
    }
    // The magnifying glass at its own home: the sun comes from behind everything there, and the hot spot is on him, beside the glass and the hand. Not at night.
    const sun = await g(async (game) => {
      game.reset.scene();
      await look.to('front');
      game.controls.setMode('right');
      const { x, y } = game.debug.screenOf('magnifier');
      game.debug.pointer('move', x, y);
      game.time.advance(0.5);
      game.debug.pointer('down', x, y);
      game.time.advance(0.12);
      game.debug.pointer('up', x, y);
      game.time.advance(1);
      const it = game.objects.get('magnifier');
      const felt = [];
      const off = game.events.on('felt', ({ how }) => felt.push(how));
      const over = game.debug.screenOf('gotchii');
      const out = { held: game.controls.holding('right')?.id, best: [], beside: Infinity };
      for (const hour of [8, 12, 15.5, 22.5]) {
        game.clock.setTime(Math.floor(hour), (hour % 1) * 60);
        let best = 0;
        for (const up of [0.1, 0.05, 0]) {
          game.debug.pointer('move', over.x, over.y - up * innerHeight);
          game.time.advance(0.8);
          const { heat, on } = it.shows();
          if (on !== 'gotchii' || heat < best) continue;
          best = heat;
          // From the middle of the glass to the spot, in radii of the glass as they are seen.
          const [lens, spot] = [it.body.localToWorld(game.camera.position.clone().set(-3.3, 0, 0)), game.world.getObjectByName('sunspot').position];
          const [a, b] = [game.debug.screenOf(lens.toArray()), game.debug.screenOf(spot.toArray())];
          const cm = innerHeight / 2 / Math.tan((game.camera.fov * Math.PI) / 360) / lens.distanceTo(game.camera.position);
          out.beside = Math.min(out.beside, Math.hypot(a.x - b.x, a.y - b.y) / (3.3 * cm));
        }
        out.best.push(+best.toFixed(2));
      }
      off();
      out.burnt = felt.includes('burn');
      game.controls.drop('all', { force: true });
      game.reset.scene();
      return out;
    });
    assert(sun.held === 'magnifier' && sun.burnt && sun.best.slice(0, 3).every((heat) => heat > 0.45) && sun.best[3] === 0 && sun.beside > 1.05, JSON.stringify(sun));
    passed(say('the magnifying glass gathers the sun on him, where it is seen'), sun);

    // From the desk, too, the rain is behind the panes; and it is saved with its sound.
    const kept = await g(async (game) => {
      await game.scenes.goTo('desk', { fade: 0 });
      outside(['rain']);
      await look.to('left');
      await game.store.save();
      return look.seen().drops;
    });
    await h.shot(`sill-rain-from-desk${tag}`);
    await h.page.goto(`${new URL(h.page.url()).origin}/?paused=1&footsteps=0`);
    await h.page.waitForFunction(() => window.__game?.ready);
    const again = await g((game) => game.ready.then(() => (game.time.advance(0.1), game.room.weather.sky)));
    assert.equal(again, 'rain');
    passed(say('seen from the desk, and there again after a reload'), { drops: kept ?? 0 });
    assert.deepEqual(await g((game) => game.debug.errors), []);
  } finally {
    await h.close();
  }
}
console.log('check-sill ok');
