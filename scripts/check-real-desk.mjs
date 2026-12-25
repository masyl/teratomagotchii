#!/usr/bin/env bun
/**
 * The realistic desk (docs/REALROOM.md part 8, "desk"): every thing of it is there by the 3D's definition, lies where the shared state says, can be held, put back and taken
 * away, and shows what it is told (soaked, empty, loaded, the radio on, another day). No shader fails, the size of each level is kept, and all is given back at the end.
 *   --list: what has how many triangles     --only light: one level
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';

const list = process.argv.includes('--list');
const sizes = ['full', 'middle', 'light'].filter((size) => (process.argv.includes('--only') ? process.argv.includes(size) : size !== 'middle'));
const THINGS = ['sponge', 'basin', 'towel', 'brush', 'spoon', 'bowl', 'jar'];
/** What this place may add to the simple room at most (REALROOM part 5): triangles, draws, MB of tiles. */
const MOST = { full: [200e3, 60, 40], middle: [120e3, 60, 10], light: [60e3, 40, 3] };

const game = await launch({ view: 'told', withEngine: true, size: [900, 600] });
try {
  for (const size of sizes) {
    const one = await game.page.evaluate(async ({ size, THINGS }) => {
      const { createWorld, placeOf } = await import('/src/views/real/world/index.js');
      const { BARE } = await import('/src/views/real/world/bare.js');
      const { LEVELS } = await import('/src/views/real/common.js');
      const live = {};
      const proto = WebGL2RenderingContext.prototype;
      for (const kind of ['Texture', 'Buffer', 'Framebuffer', 'Renderbuffer', 'Program']) {
        live[kind] = 0;
        const [make, free] = [proto[`create${kind}`], proto[`delete${kind}`]];
        proto[`create${kind}`] = function (...a) { live[kind]++; return make.apply(this, a); };
        proto[`delete${kind}`] = function (it) { if (it) live[kind]--; return free.call(this, it); };
      }
      const small = document.createElement('canvas');
      [small.width, small.height] = [96, 60];
      const paper = small.getContext('2d', { willReadFrequently: true });
      const see = (world) => {
        world.frame(0);
        paper.drawImage(world.renderer.domElement, 0, 0, 96, 60);
        const { data } = paper.getImageData(0, 0, 96, 60);
        return Array.from({ length: 96 * 60 }, (_, i) => 0.3 * data[i * 4] + 0.6 * data[i * 4 + 1] + 0.1 * data[i * 4 + 2]);
      };
      const apart = (p, q) => p.reduce((sum, v, i) => sum + Math.abs(v - q[i]), 0) / p.length;
      const look = { tone: '#e2c4a0', dirt: 0, wet: 0, tangle: 0, flush: 0, gaze: [0, 0], asleep: false };
      const run = async (place, more) => {
        const wrong = [];
        const world = createWorld({ place, size, level: LEVELS[size], look, state: { hour: 9.5, lamp: true, date: '2026-12-10T12:00:00' } });
        world.renderer.debug.onShaderError = (gl, program, vertex, fragment) => wrong.push([vertex, fragment].map((s) => gl.getShaderInfoLog(s)).join('\n').slice(0, 500));
        world.size(480, 300, 1);
        const parts = await world.load({ pause: () => new Promise((r) => setTimeout(r)) });
        const out = { wrong, triangles: world.triangles().all, tiles: world.bytes().tiles / 1e6, parts, ...(wrong.length ? {} : await more?.(world)) };
        world.dispose();
        return out;
      };
      const place = await placeOf('desk');
      const every = (world) => {
        const meshes = [];
        world.root.traverse((mesh) => {
          if (!mesh.isMesh) return;
          const n = ((mesh.geometry.index ?? mesh.geometry.attributes.position).count / 3) * (mesh.count ?? 1);
          let up = mesh;
          while (up.parent && up.parent !== world.root) up = up.parent;
          meshes.push([`${up.name || '-'}/${mesh.name || mesh.material.name}`, Math.round(n)]);
        });
        return meshes;
      };
      const bare = await run(BARE.desk, async (world) => ({ meshes: every(world) }));
      const mine = await run(place, async (world) => {
        const out = { things: {}, meshes: every(world) };
        const plain = see(world);
        out.lit = plain.reduce((a, b) => a + b, 0) / plain.length;
        const round = (v) => Math.round(v * 100) / 100;
        for (const id of THINGS) {
          const thing = world.things.get(id);
          if (!thing) continue;
          const where = () => thing.object.position.toArray().map(round);
          const it = (out.things[id] = { spawn: place.def.spawns[id], rest: thing.rest, footprint: Boolean(thing.footprint), start: where(), yaw: round((thing.object.rotation.y * 180) / Math.PI), own: thing.definition.yaw ?? 0 });
          world.set({ marks: { [id]: { at: [10, 14], yaw: 30 } } });
          it.laid = where();
          world.move(id, [1, 20, 3]);
          it.held = where();
          world.move(id, null);
          it.back = where();
          world.set({ marks: { [id]: { away: true } } });
          it.away = !thing.object.visible;
          world.set({ marks: { [id]: { away: false, at: [it.spawn[0], it.spawn[2]], yaw: thing.definition.yaw ?? 0 } } });
        }
        // What each tells: pictures before and after.
        out.told = {};
        for (const [name, change, back] of [
          ['soaked sponge', { flags: { sponge: { wet: 1 } } }, { flags: { sponge: { wet: 0 } } }], ['wet towel', { flags: { towel: { wet: 1 } } }, { flags: { towel: { wet: 0 } } }],
          ['loaded spoon', { flags: { spoon: { loaded: 1 } } }, { flags: { spoon: { loaded: 0 } } }], ['empty bowl', { flags: { bowl: { full: 0 } } }, { flags: { bowl: { full: 1 } } }],
          ['empty basin', { flags: { basin: { full: 0 } } }, { flags: { basin: { full: 1 } } }], ['radio on', { radio: true }, { radio: false }], ['another day', { date: '2026-12-28T12:00:00' }, { date: '2026-12-10T12:00:00' }],
        ]) {
          for (let i = 0; i < 3; i++) world.frame(1);
          const before = see(world);
          world.set(change, { fast: true });
          await world.settle();
          for (let i = 0; i < 3; i++) world.frame(1);
          out.told[name] = apart(before, see(world));
          world.set(back, { fast: true });
          await world.settle();
        }
        const { gl } = world.gpu;
        out.samplers = Math.max(...world.renderer.info.programs.map(({ program }) => {
          let n = 0;
          for (let i = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
            const { type, size: many } = gl.getActiveUniform(program, i);
            if ([gl.SAMPLER_2D, gl.SAMPLER_3D, gl.SAMPLER_CUBE, gl.SAMPLER_2D_ARRAY].includes(type)) n += many;
          }
          return n;
        }));
        return out;
      });
      return { bare, mine, left: { ...live } };
    }, { size, THINGS });
    const { bare, mine, left } = one;
    // The sheet of what is printed is a picture of its own beside the tiles.
    assert.deepEqual([...bare.wrong, ...mine.wrong], [], `${size}: a shader failed`);
    const [more, draws, tiles] = [mine.triangles - bare.triangles, mine.meshes.length - bare.meshes.length, mine.tiles - bare.tiles + { full: 11.2, middle: 2.8, light: 0.7 }[size]];
    if (list) for (const [name, n] of mine.meshes.sort((a, b) => b[1] - a[1])) console.log(String(n).padStart(7), name);
    console.log(`${size}: ${more} triangles more than the simple room, ${draws} draws, ${tiles.toFixed(1)} MB of tiles more, ${mine.samplers} pictures in one shader; told ${Object.entries(mine.told).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', ')}; left ${Object.values(left)}`);
    for (const [id, it] of Object.entries(mine.things)) {
      const y = it.rest;
      assert.deepEqual(it.start, [it.spawn[0], Math.round((it.spawn[1] + y) * 100) / 100, it.spawn[2]], `${id} does not start on its place`);
      assert.equal(it.yaw, it.own, `${id} is turned another way than in the 3D`);
      assert.deepEqual(it.laid, [10, Math.round(y * 100) / 100, 14], `${id} does not lie where it was laid`);
      assert.deepEqual(it.held, [1, 20, 3], `${id} cannot be held`);
      assert.deepEqual(it.back, it.laid, `${id} does not go back`);
      assert(it.away && it.footprint, `${id}: away or its footprint`);
    }
    assert.deepEqual(Object.keys(mine.things), THINGS, 'a thing is missing');
    for (const [name, much] of Object.entries(mine.told)) assert(much > 0.004, `${size}: nothing shows the ${name} (${much})`);
    assert(mine.lit > 8, `${size}: black`);
    assert(mine.samplers <= 16, `${size}: ${mine.samplers} pictures in one shader`);
    // A renderer of three.js keeps four pictures and three frames of its own; there were two.
    assert.deepEqual(Object.values(left), [8, 0, 6, 0, 0], `${size}: left on the card`);
    assert(more < MOST[size][0], `${size}: ${more} triangles`);
    assert(draws <= MOST[size][1], `${size}: ${draws} draws`);
    assert(tiles < MOST[size][2], `${size}: ${tiles} MB of tiles`);
  }
  assert.deepEqual(game.errors ?? [], []);
  console.log('real desk: ok');
} finally {
  await game.close();
}
