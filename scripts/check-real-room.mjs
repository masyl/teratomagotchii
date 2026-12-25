#!/usr/bin/env bun
/**
 * The realistic room round Gotchii (docs/REALROOM.md): nothing of it is loaded by the site's other views; each of the five places comes up without an error, lit and
 * not black; lamps, the hour and a moved thing change the picture as they should; everything is given back at the end; each level stays within its size.
 *   --bench: what a frame costs at 1280 × 800 × 2 for each place, ms; the least of 40, so that other work on the machine counts little
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch } from './lib/harness.mjs';

const bench = process.argv.includes('--bench');
const files = (dir) => readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => join(dir, f));

// Only the view `real` may know the room.
for (const file of files('src')) {
  if (file.startsWith('src/views/real/')) continue;
  assert(!/views\/real\/(world|places)/.test(readFileSync(file, 'utf8')), `${file} imports the realistic room`);
}
// The room knows no game, no link and no 3D scene: only the plan, the definitions and the body.
for (const file of [...files('src/views/real/world'), ...files('src/views/real')].filter((f) => /real\/(world|places)\//.test(f))) {
  for (const [, from] of readFileSync(file, 'utf8').matchAll(/from '([^']+)'/g)) {
    assert(!/core\/|scene\/index|scene\/parts|ui\/|room\/index|objects\/index|link/.test(from), `${file} imports ${from}`);
  }
}

/** The five places; `proof` and `samples` have every material and helper in them. */
const PLACES = process.argv.includes('--bench') ? ['desk', 'bed', 'window', 'floor', 'mirror'] : ['desk', 'bed', 'window', 'floor', 'mirror', 'proof', 'samples'];
/** What the simple room and its light may be at most: [MB without the pictures, triangles]. */
const MOST = { full: [330, 260e3], middle: [130, 240e3], light: [45, 220e3] };
const game = await launch({ view: 'told', withEngine: true, size: [900, 600] });
try {
  const told = await game.page.evaluate(async ({ PLACES, bench }) => {
    const { createWorld, placeOf } = await import('/src/views/real/world/index.js');
    const { LEVELS } = await import('/src/views/real/common.js');
    const { createBody } = await import('/src/body/index.js');
    const { FIRST } = await import('/src/body/first/index.js');
    const { createHair, createParts, createSkin } = await import('/src/views/real/standins.js');
    const body = createBody(FIRST.rises);
    const look = { tone: '#e2c4a0', dirt: 0, wet: 0, tangle: 0, flush: 0, gaze: [0, 0], asleep: false };
    // What is on the card: every one that is made and not given back.
    const live = { Texture: 0, Buffer: 0, Framebuffer: 0, Renderbuffer: 0, Program: 0 };
    const proto = WebGL2RenderingContext.prototype;
    for (const kind of Object.keys(live)) {
      const [make, free] = [proto[`create${kind}`], proto[`delete${kind}`]];
      proto[`create${kind}`] = function (...a) { live[kind]++; return make.apply(this, a); };
      proto[`delete${kind}`] = function (one) { if (one) live[kind]--; return free.call(this, one); };
    }
    const out = {};
    const small = document.createElement('canvas');
    [small.width, small.height] = [48, 30];
    const paper = small.getContext('2d', { willReadFrequently: true });
    /** The picture in 48 × 30 spots of grey, 0..255. */
    const see = (world) => {
      world.frame(0);
      paper.drawImage(world.renderer.domElement, 0, 0, 48, 30);
      const { data } = paper.getImageData(0, 0, 48, 30);
      return Array.from({ length: 48 * 30 }, (_, i) => 0.3 * data[i * 4] + 0.6 * data[i * 4 + 1] + 0.1 * data[i * 4 + 2]);
    };
    const mean = (p) => p.reduce((a, b) => a + b, 0) / p.length;
    const apart = (p, q) => p.reduce((sum, v, i) => sum + Math.abs(v - q[i]), 0) / p.length;
    for (const id of PLACES) {
      const wrong = [];
      const size = bench ? 'full' : 'light';
      const seen = [];
      const found = await placeOf(id);
      // One thing by the 3D's own definition: its place, its state, in a hand and gone.
      const { OBJECT_DEFS } = await import('/src/objects/defs.js');
      const { MADE_OF } = await import('/src/views/real/world/materials.js');
      const { flat } = await import('/src/views/real/world/shapes.js');
      const built = found.build;
      const place = id !== 'desk' ? found : { ...found, *build(kit, w) {
        yield* built?.(kit, w) ?? [];
        const own_ = kit.things.get('sponge');
        if (own_) {
          const { show } = own_;
          own_.show = (own, facts) => (seen.push(own.wet ?? 0), show(own, facts));
          return;
        }
        const object = kit.group();
        kit.put(flat([4, 4]), kit.make('foam'), { parent: object, turn: [-90, 0, 0] });
        kit.thing(OBJECT_DEFS.find((one) => one.id === 'sponge'), { object, show: (own) => seen.push(own.wet ?? 0) });
      } };
      const world = createWorld({ place, size, level: LEVELS[size], body, makers: [createSkin, createParts, createHair], look, state: { flags: { samples: { names: Object.keys(MADE_OF).filter((name) => !['water', 'glow', 'wallpaper'].includes(name)) } }, hour: 22.5, lamp: true, bulb: true, nightstand: true } });
      world.renderer.debug.onShaderError = (gl, program, vertex, fragment) => wrong.push([vertex, fragment].map((s) => gl.getShaderInfoLog(s)).join('\n').slice(0, 500));
      world.size(bench ? 1280 : 480, bench ? 800 : 300, bench ? 2 : 1);
      const start = performance.now();
      const parts = await world.load({ pause: () => new Promise((r) => setTimeout(r)) });
      const one = { loaded: performance.now() - start, parts, wrong };
      out[id] = one;
      if (wrong.length) break;
      const lit = see(world);
      one.lit = [mean(lit), Math.max(...lit), Math.min(...lit)];
      const { gl } = world.gpu;
      // No shader may ask for more pictures than every device has.
      one.samplers = Math.max(...world.renderer.info.programs.map(({ program }) => {
        let n = 0;
        for (let i = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
          const { type, size: many } = gl.getActiveUniform(program, i);
          if ([gl.SAMPLER_2D, gl.SAMPLER_3D, gl.SAMPLER_CUBE, gl.SAMPLER_2D_ARRAY].includes(type)) n += many;
        }
        return n;
      }));
      if (bench) {
        const pixel = new Uint8Array(4);
        const times = [];
        for (let i = 0; i < 40; i++) {
          const from = performance.now();
          world.pose({ breath: (i % 10) / 10 });
          world.frame(1 / 60, { labours: 0 });
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
          times.push(performance.now() - from);
        }
        one.frame = times.sort((a, b) => a - b)[1];
      } else {
        // The lamps out: darker by far, with the same eye. Then the morning.
        const eye = world.eye.exposure;
        world.set({ lamp: false, bulb: false, nightstand: false }, { fast: true });
        await world.settle();
        Object.assign(world.eye, { exposure: eye, goal: eye });
        one.dark = mean(see(world));
        world.set({ hour: 9.5 }, { fast: true });
        await world.settle();
        const day = see(world);
        one.day = mean(day);
        one.apart = apart(day, lit);
        // He is put elsewhere: the room moves, he stays, and nothing is worked out anew.
        const traced = world.volumes.near.layers.get('sun');
        const spot = world.root.position.toArray();
        world.set({ marks: { gotchii: { at: [6, 3] } } });
        world.frame(0);
        one.moved = [spot, world.root.position.toArray(), traced === world.volumes.near.layers.get('sun')];
        const thing = world.things.get('sponge');
        if (thing) {
          const where = () => thing.object.position.toArray().map((v) => Math.round(v * 100) / 100);
          one.thing = { rest: thing.rest, spawn: place.def.spawns.sponge, start: where(), footprint: Boolean(thing.footprint) };
          world.set({ marks: { sponge: { at: [10, -5], yaw: 30 } }, flags: { sponge: { wet: 1 } } });
          one.thing.laid = where();
          world.move('sponge', [1, 20, 3]);
          one.thing.held = where();
          world.move('sponge', null);
          one.thing.back = where();
          world.set({ marks: { sponge: { away: true } } });
          one.thing.away = !thing.object.visible;
          one.thing.shown = [seen[0], seen.includes(1)];
        }
        // All sides of the room can be looked at.
        for (const turn of [90, 180, 270]) {
          world.camera.turn = turn;
          one[`turn${turn}`] = mean(see(world));
        }
        world.look({ flush: 0.4 });
        world.swap(createBody(FIRST.slumps));
        one.swapped = mean(see(world));
      }
      one.bytes = world.bytes();
      one.triangles = world.triangles().all;
      one.error = gl.getError();
      await world.settle(); // no read of the eye is under way
      // The sun moves again before its light is worked out, and the place closes before that is done: nothing half made stays.
      one.dropped = [11, 13].map((hour) => {
        world.set({ hour }, { fast: true });
        const before = live.Texture;
        while (world.work.length && live.Texture <= before) if (world.work[0].steps.next().done) world.work.shift();
        return world.work.length;
      });
      world.dispose();
      one.left = { ...live };
    }
    return out;
  }, { PLACES, bench });
  const size = bench ? 'full' : 'light';
  for (const id of PLACES) {
    const one = told[id];
    assert(one, `${id} was not reached`);
    assert.deepEqual(one.wrong, [], `${id}: a shader does not compile`);
    assert.equal(one.error, 0, `${id}: a WebGL error`);
    const mb = Object.entries(one.bytes).filter(([key]) => key !== 'pictures').reduce((sum, [, n]) => sum + n / 1e6, 0);
    console.log(`${id}: made in ${one.loaded.toFixed(0)} ms; ${mb.toFixed(0)} MB, ${one.triangles} triangles, ${one.samplers} pictures in one shader${one.frame ? `; ${one.frame.toFixed(1)} ms a frame` : ''}; grey ${[one.lit[0], one.dark, one.day].filter((v) => v !== undefined).map((v) => v.toFixed(0)).join(' / ')}; left ${Object.values(one.left)}`);
    assert(one.lit[0] > 25 && one.lit[0] < 215, `${id}: ${one.lit[0]} is not a lit picture`);
    assert(one.lit[1] - one.lit[2] > 60, `${id}: nothing is to be seen`);
    assert(one.samplers <= 16, `${id}: ${one.samplers} pictures in one shader; phones have 16`);
    assert(mb < MOST[size][0] * (id === 'samples' ? 1.5 : 1), `${id}: ${mb} MB`);
    assert(id === 'proof' || id === 'samples' || one.triangles < MOST[size][1], `${id}: ${one.triangles} triangles`);
    assert(one.dropped.every((n) => n > 0), `${id}: no light was being worked out when the place closed`);
    if (!bench) {
      assert(one.dark < one.lit[0] * 0.55, `${id}: without lamps it is ${one.dark}, with them ${one.lit[0]}`);
      assert(one.apart > 8, `${id}: the morning looks like the night`);
      assert.notDeepEqual(one.moved[0], one.moved[1], `${id}: the room did not move round him`);
      assert(one.moved[2], `${id}: rays were sent again for a thing that only moved`);
      if (one.thing) {
        const { rest, spawn, start, laid, held, back, away, shown, footprint } = one.thing;
        const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 0.02);
        assert(near(start, [spawn[0], spawn[1] + rest, spawn[2]]), `${id}: a thing begins at ${start}`);
        assert(near(laid, [10, rest, -5]) && near(back, laid) && near(held, [1, 20, 3]), `${id}: a thing lies at ${laid}, in a hand ${held}, then ${back}`);
        assert(away && footprint && (shown[0] || shown[1]), `${id}: a thing does not show its state`);
      }
      for (const turn of ['turn90', 'turn180', 'turn270', 'swapped']) assert(one[turn] > 4, `${id}: ${turn} is black`);
      // Four empty pictures and three frames are three.js' own, for every renderer; they go with the canvas.
      const [textures, ...rest] = Object.values(one.left).map((n, k) => n - (PLACES.indexOf(id) + 1) * [4, 0, 3, 0, 0][k]);
      assert.deepEqual([textures, ...rest], [0, 0, 0, 0, 0], `${id}: left on the card ${JSON.stringify(one.left)}`);
    }
  }
} finally {
  await game.close();
}
console.log('check-real-room: ok');
