#!/usr/bin/env bun
/**
 * The furniture in the way of the daylight (ARCHITECTURE §10.1), every package real, at 1280x800 and 390x844: no sun and no light of the sky under the
 * desk, under the bed and behind the wardrobe, as much as ever on everything that is open to the window; every way a thing is drawn has it; the room's own
 * lights and the night are as they were; and what it costs. → shots/shade-*.png
 *   --cost   only the cost
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { installProbe } from './lib/probe.mjs';

const passed = (what, note) => console.log(`ok  ${what}${note ? `  ${JSON.stringify(note)}` : ''}`);
const SIZES = [[1280, 800], [390, 844]];
const HOURS = [6.5, 9, 12, 15.5, 17.5];
/** In the plan: the point, and the way its surface looks. */
const HIDDEN = {
  'under the desk': [[-10, -71, -5]], 'under the desk, at the back': [[10, -71, -30]], 'under the bed': [[-70, -71, 160]],
  'in the wardrobe': [[45, 20, 245], [-1, 0, 0]], 'under the trunk': [[10, -71, 178]],
};
const OPEN = {
  'the table': [[0, 0.5, 0]], 'the table by the lamp': [[-30, 0.5, -20]], 'the floor before the desk': [[0, -71, 60]], 'the duvet': [[-80, -19, 170]], 'the sill': [[-120, 12, 10]],
  'the lid of the trunk': [[1, -45, 175]], 'the side of the desk': [[-60.5, -30, -10], [-1, 0, 0]], 'the top of the nightstand': [[-28, -19, 230]], 'the wardrobe': [[70, 40, 203], [0, 0, -1]],
};

if (!process.argv.includes('--cost')) for (const size of SIZES) {
  const tag = size[0] < 500 ? '-390x844' : '';
  const say = (what) => `${size.join('x')} ${what}`;
  const h = await launch({ size, query: 'mode=right&footsteps=0&nightstand=0' });
  const { game: g } = h;
  try {
    await g(installProbe);
    // Only what comes from the window: the same place with and without it.
    const read = () => g((game, [hours, places]) => {
      const { room, clock } = game;
      return hours.map((hour) => {
        clock.setTime(Math.floor(hour), (hour % 1) * 60);
        const from = (names) => {
          const lights = ['sun', 'sky-light'].map((name) => room.group.getObjectByName(name));
          const kept = lights.map((l) => l.intensity);
          lights.forEach((l, i) => (l.intensity = names ? kept[i] : 0));
          const out = Object.fromEntries(Object.entries(places).map(([name, at]) => [name, probe.light(...at)]));
          lights.forEach((l, i) => (l.intensity = kept[i]));
          return out;
        };
        const none = from(false);
        const pair = (on) => ((room.shade.on = on), from(true));
        const [free, stopped] = [pair(false), pair(true)];
        return Object.fromEntries(Object.keys(places).map((name) => [name, [free[name] - none[name], stopped[name] - none[name]]]));
      });
    }, [HOURS, { ...HIDDEN, ...OPEN }]);
    const seen = await read();
    seen.forEach((of, i) => {
      for (const name of Object.keys(HIDDEN)) assert(of[name][1] < 0.02, `${HOURS[i]} h, ${name}: ${of[name]}`);
      for (const name of Object.keys(OPEN)) assert(Math.abs(of[name][0] - of[name][1]) < 0.002, `${HOURS[i]} h, ${name}: ${of[name]}`);
    });
    for (const name of [...Object.keys(HIDDEN), ...Object.keys(OPEN)].filter((name) => name !== 'in the wardrobe')) assert(seen.some((of) => of[name][0] > 0.05), `${name}: no light to stop`);
    passed(say('no daylight behind the furniture, all of it where the window shows'), Object.fromEntries(Object.keys(HIDDEN).map((name) => [name, seen.map((of) => of[name].map((v) => +v.toFixed(2)))])));

    // From another place, whose room is turned, it is the same light.
    for (const id of ['window', 'mirror', 'floor']) {
      await g((game, id) => game.scenes.goTo(id, { fade: 0 }), id);
      const there = await read();
      there.forEach((of, i) => Object.entries(of).forEach(([name, [, v]]) => assert(Math.abs(v - seen[i][name][1]) < 0.01, `${id}, ${HOURS[i]} h, ${name}: ${v}, from the desk ${seen[i][name][1]}`)));
    }
    passed(say('the same from every place'));

    // At night nothing changes, and by day nothing on the desk does; a thing under the desk is dark in every way it can be drawn.
    const same = await g(async (game) => {
      /** On the desk and over it: on an upright screen the floor under it shows below its front edge. */
      const differ = () => {
        const V = game.camera.position.constructor;
        game.room.shade.on = false;
        const { w, h, data } = game.debug.pixels();
        const a = data.slice();
        game.room.shade.on = true;
        const b = game.debug.pixels().data;
        const edge = Math.max(0, Math.ceil((1 - game.debug.screenOf(new V(0, 0, 21).toArray()).y / innerHeight) * h));
        let n = 0;
        for (let i = edge * w * 4; i < a.length; i++) n += a[i] !== b[i];
        return n;
      };
      await game.scenes.goTo('desk', { fade: 0 });
      const out = {};
      for (const [name, hour] of [['night', 23], ['noon', 12]]) for (const renderer of ['stable', 'classic']) {
        game.pipeline.setRenderer(renderer);
        game.clock.setTime(hour);
        game.time.advance(0.2);
        out[`${name} ${renderer}`] = differ();
      }
      game.pipeline.setRenderer('stable');
      const things = ['sponge', 'gotchii'].map((id) => game.interactables.get(id).object3D);
      const homes = things.map((o) => o.position.clone());
      const lit = (own) => {
        game.pipeline.stable.setTexels(own);
        const { data } = game.debug.pixels();
        return data.reduce((a, b) => a + b, 0) / data.length;
      };
      for (const own of [false, true]) {
        // The room is moved, not they: they stand where the floor under the desk was.
        const { group, shade } = game.room;
        group.position.set(10, 70, 10);
        group.updateMatrixWorld(true);
        shade.place(group);
        shade.on = false;
        const free = lit(own);
        shade.on = true;
        out[own ? 'texels' : 'pixels'] = free - lit(own);
        game.room.seat();
      }
      game.pipeline.stable.setTexels(false);
      things.forEach((o, i) => o.position.copy(homes[i]));
      return out;
    });
    assert.deepEqual([same['night stable'], same['night classic']], [0, 0], JSON.stringify(same));
    assert(same['noon stable'] < 200 && same['noon classic'] < 200, JSON.stringify(same));
    assert(same.pixels > 0.5 && same.texels > 0.5, JSON.stringify(same));
    passed(say('the night and the desk are as they were'), same);

    for (const [scene, look] of [['desk', 'front'], ['bed', 'front'], ['bed', 'right'], ['floor', 'front'], ['mirror', 'front']]) for (const [name, hour] of [['dawn', 6.3], ['noon', 12], ['dusk', 17.5]]) {
      await g(async (game, [scene, look, hour]) => {
        if (game.scenes.current.id !== scene) await game.scenes.goTo(scene, { fade: 0 });
        await game.scenes.look(look, { duration: 0 });
        game.clock.setTime(Math.floor(hour), (hour % 1) * 60);
        game.time.advance(0.4);
      }, [scene, look, hour]);
      await h.shot(`shade-${scene}-${look}-${name}${tag}`);
    }
  } finally {
    await h.close();
  }
}

// The time of a frame at noon, the graphics card waited for, with and without it, turn about.
for (const size of SIZES) {
  const h = await launch({ size, query: 'mode=both&footsteps=0&clock=2026-12-23T12:00' });
  try {
    const s = await h.game(async (game) => {
      const { pipeline, room } = game;
      const gl = pipeline.renderer.getContext();
      const byte = new Uint8Array(4);
      const frame = () => {
        const t = performance.now();
        pipeline.render();
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, byte);
        return performance.now() - t;
      };
      const out = {};
      for (const scene of ['desk', 'bed']) {
        await game.scenes.goTo(scene, { fade: 0 });
        for (const renderer of ['stable', 'classic']) {
          pipeline.setRenderer(renderer);
          const times = { with: [], without: [] };
          for (let i = 0; i < 400; i++) {
            room.shade.on = i % 2 === 0;
            const t = frame();
            if (i > 40) times[i % 2 ? 'without' : 'with'].push(t);
          }
          room.shade.on = true;
          out[`${scene} ${renderer}`] = Object.fromEntries(Object.entries(times).map(([k, all]) => [k, +all.sort((a, b) => a - b)[all.length >> 1].toFixed(2)]));
        }
      }
      return out;
    });
    console.log(`cost ${size.join('x')}, ms`, JSON.stringify(s));
    for (const [where, { with: a, without: b }] of Object.entries(s)) assert(a < b + 1, `${where}: ${a} ms, ${b} without`);
  } finally {
    await h.close();
  }
}
console.log('shade ok');
