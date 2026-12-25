#!/usr/bin/env bun
/**
 * The realistic bed (docs/REALROOM.md part 8): its six things lie where the 3D has them, wide and upright; what lies on the duvet presses it, he too; the blanket
 * folded, over him, tucked and all over him; the pillow sat on and stood up; the music box turning; the flashlight on the cloth; wet; within its budget at each level.
 *   --bench: what a frame costs against the bare bed, ms, by turns, twice; the least of 40 of each
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';

const bench = process.argv.includes('--bench');
/** What a scene may add to the bare room (REALROOM part 4): triangles, draws, MB of tiles. */
const MOST = { full: [200e3, 60, 40], middle: [120e3, 60, 10], light: [60e3, 40, 3] };
const game = await launch({ view: 'told', withEngine: true, size: [900, 600] });
try {
  const told = await game.page.evaluate(async ({ bench, levels }) => {
    const { createWorld, placeOf } = await import('/src/views/real/world/index.js');
    const { BARE } = await import('/src/views/real/world/bare.js');
    const { LEVELS } = await import('/src/views/real/common.js');
    const { createBody } = await import('/src/body/index.js');
    const { FIRST } = await import('/src/body/first/index.js');
    const { BED_DEFS } = await import('/src/objects/bed.js');
    const { createHair, createParts, createSkin } = await import('/src/views/real/standins.js');
    const place = await placeOf('bed');
    const wrong = [];
    const make = async (which, size, [w, h, ratio] = [450, 280, 1], state = {}, skin = createSkin) => {
      const world = createWorld({
        place: which, size, level: LEVELS[size], body: createBody(FIRST.slumps), makers: [skin, createParts, createHair],
        look: { tone: '#e2c4a0', dirt: 0, wet: 0, tangle: 0, flush: 0, gaze: [0, 0], asleep: false }, state: { hour: 22.5, lamp: false, bulb: true, nightstand: true, ...state },
      });
      world.renderer.debug.onShaderError = (gl, program, vertex, fragment) => wrong.push([vertex, fragment].map((s) => gl.getShaderInfoLog(s)).join('\n').slice(0, 500));
      world.size(w, h, ratio);
      world.parts = await world.load();
      return world;
    };
    const small = document.createElement('canvas');
    [small.width, small.height] = [96, 60];
    const paper = small.getContext('2d', { willReadFrequently: true });
    const see = (world) => { world.frame(0); paper.drawImage(world.renderer.domElement, 0, 0, 96, 60); return paper.getImageData(0, 0, 96, 60).data; };
    const apart = (p, q) => { let n = 0; for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 24) n++; return n; };
    if (bench) {
      const [bare, mine] = [await make(BARE.bed, 'full', [1280, 800, 2]), await make(place, 'full', [1280, 800, 2])];
      const pixel = new Uint8Array(4);
      const least = (world) => {
        const { gl } = world.gpu, times = [];
        for (let i = 0; i < 40; i++) {
          const from = performance.now();
          world.pose({ breath: (i % 10) / 10 });
          world.frame(1 / 60, { labours: 0 });
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
          times.push(performance.now() - from);
        }
        times.sort((a, b) => a - b);
        return [times[1], times[20]].map((v) => Math.round(v * 10) / 10);
      };
      const out = [];
      for (let i = 0; i < 3; i++) out.push({ bare: least(bare), mine: least(mine) });
      bare.dispose(); mine.dispose();
      return { wrong, bench: out };
    }
    const out = { sizes: {}, rests: {}, states: {} };
    const count = (world) => { let draws = 0; world.root.traverse((one) => { if (one.isMesh && one.visible) draws++; }); return { triangles: world.triangles().all, draws, still: world.parts.triangles, tiles: world.bytes().tiles / 1e6 }; };
    for (const size of levels) {
      const [a, b] = [await make(BARE.bed, size), await make(place, size)];
      out.sizes[size] = { bare: count(a), mine: count(b), build: b.parts.place };
      a.dispose();
      b.dispose();
      out.sizes[size].left = { ...b.renderer.info.memory };
    }
    // Where each lies, wide and upright.
    for (const [form, size] of [['wide', [480, 300, 1]], ['narrow', [195, 422, 1]]]) {
      const world = await make(place, 'light', size);
      const { spawns } = form === 'wide' ? place.def : { spawns: { ...place.def.spawns, ...place.def.narrow.spawns } };
      out.rests[form] = BED_DEFS.map(({ id, rest = 0 }) => { const one = world.things.get(id); return { id, is: one?.object.position.toArray(), should: spawns[id] && [spawns[id][0], spawns[id][1] + rest, spawns[id][2]], footprint: Boolean(one?.footprint) }; });
      world.dispose();
    }
    const world = await make(place, 'light');
    const duvet = () => { let found; world.root.traverse((one) => { if (one.name === 'duvet') found = one; }); return found.geometry.attributes.position; };
    /** The highest of the cloth within r cm of a spot. */
    const high = (x, z, r) => { const p = duvet(); let most = -99; for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i) - x, p.getZ(i) - z) < r) most = Math.max(most, p.getY(i)); return most; };
    const him = world.root.position.clone().negate();
    const bottle = world.things.get('bottle').object.position.clone();
    out.press = { him: high(him.x, him.z, 3), round: high(him.x, him.z + 13, 4), bottle: high(bottle.x, bottle.z, 2.4) };
    const first = see(world);
    const seen = (name, change) => { world.set(change, { fast: true }); out.states[name] = apart(first, see(world)); };
    const flags = (id, own) => ({ flags: { [id]: own } });
    seen('moved', { marks: { bottle: { at: [24, 9], yaw: 40 } } });
    out.press.left = high(bottle.x, bottle.z, 2.4);
    out.press.there = high(24, 9, 2.4);
    seen('back', { marks: { bottle: null } });
    seen('worn', flags('blanket', { slot: 'gotchii.top' }));
    seen('tucked', flags('blanket', { slot: 'gotchii.top', tucked: [true, true] }));
    seen('covered', flags('blanket', { slot: 'gotchii.cover' }));
    seen('folded', flags('blanket', { slot: null }));
    seen('pillow up', flags('pillow', { up: true }));
    seen('pillow down', flags('pillow', { up: false }));
    seen('sits on it', { marks: { gotchii: { at: [22.8, -13.4, 1.4] } } });
    out.press.gone = high(him.x, him.z, 3);
    seen('sits again', { marks: { gotchii: { at: [him.x, him.z] } } });
    for (const id of ['blanket', 'pillow', 'rabbit', 'bottle']) {
      seen(`${id} wet`, flags(id, { wet: 1 }));
      seen(`${id} dry`, flags(id, { wet: 0 }));
    }
    world.set(flags('musicbox', { playing: true }));
    let drum;
    world.things.get('musicbox').object.traverse((one) => { if (one.name === 'drum') drum = one.parent; });
    const from = drum.rotation.x;
    world.frame(0.5);
    out.turns = drum.rotation.x - from;
    world.set(flags('musicbox', { playing: false }));
    world.set({ bulb: false, nightstand: false }, { fast: true });
    await world.settle();
    const dark = see(world);
    world.set(flags('flashlight', { on: true }));
    out.states.flashlight = apart(dark, see(world));
    world.dispose();
    // In the evening the sun stands behind him and the wall keeps it off the bed: his own skin does not glow through with it.
    const evening = await make(place, 'light', undefined, { hour: 18, lamp: true, bulb: false, nightstand: false }, (await import('/src/views/real/skin/index.js')).createSkin);
    await evening.settle();
    const at = see(evening);
    out.glows = 0;
    for (let i = 0; i < at.length; i += 4) if (at[i] > 190 && at[i] - at[i + 1] > 90) out.glows++;
    evening.dispose();
    return { ...out, wrong };
  }, { bench, levels: ['full', 'light'] });
  assert.deepEqual(told.wrong, [], 'a shader does not compile');
  if (bench) for (const { bare, mine } of told.bench) console.log(`least and middle of 40, ms: bare ${bare.join(' / ')}, the bed ${mine.join(' / ')}, more ${(mine[0] - bare[0]).toFixed(1)} / ${(mine[1] - bare[1]).toFixed(1)}`);
  else {
    for (const [size, { bare, mine, build, left }] of Object.entries(told.sizes)) {
      console.log(`${size}: ${mine.triangles} triangles (${mine.triangles - bare.triangles} more), ${mine.draws} draws (${mine.draws - bare.draws} more), tiles ${mine.tiles.toFixed(1)} MB (${(mine.tiles - bare.tiles).toFixed(1)} more), light goes by ${mine.still}, built in ${build} ms`);
      const [triangles, draws, tiles] = MOST[size];
      assert(mine.triangles - bare.triangles <= triangles, `${size}: too many triangles`);
      assert(mine.draws - bare.draws <= draws, `${size}: too many draws`);
      assert(mine.tiles - bare.tiles <= tiles, `${size}: tiles too large`);
      assert(mine.still - bare.still <= 300, `${size}: the rays have too much to go through`);
      assert.deepEqual([left.geometries, left.textures], [0, 0], `${size}: something is left on the card`);
    }
    for (const [form, list] of Object.entries(told.rests)) for (const { id, is, should, footprint } of list) {
      assert(is && footprint, `${form}: no ${id}`);
      if (should) is.forEach((v, i) => assert(Math.abs(v - should[i]) < 0.01, `${form}: ${id} at ${is}, not ${should}`));
    }
    const { press, states } = told;
    console.log('the cloth, cm:', press, 'spots of 5760 that changed:', states, 'the drum turned', told.turns);
    assert(press.him < 0.05 && press.bottle < 0.05 && press.there < 0.05, 'what lies on the duvet does not press it');
    assert(press.round > 0.8 && press.left > 0.6 && press.gone > 0.6, 'the duvet does not come up again');
    for (const name of ['moved', 'worn', 'tucked', 'covered', 'pillow up', 'sits on it', 'flashlight']) assert(states[name] > 25, `"${name}" cannot be seen`);
    for (const name of ['back', 'folded', 'pillow down', 'sits again']) assert(states[name] <= 25, `"${name}" is not as before: ${states[name]}`);
    for (const id of ['blanket', 'pillow', 'rabbit', 'bottle']) assert(states[`${id} wet`] > 3 && states[`${id} dry`] === 0, `the ${id}: wet cannot be seen, or stays`);
    assert(told.turns > 0.1, 'the drum stands still');
    assert(told.glows < 3, `he glows with a sun that does not reach him: ${told.glows} spots`);
  }
  console.log('ok');
} finally {
  await game.close();
}
