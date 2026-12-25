#!/usr/bin/env bun
/**
 * The realistic rug by the door (docs/REALROOM.md part 8, floor): it comes up without an error at every level and stays within its size; each thing of the 3D's floor is
 * there on its mark, can be laid elsewhere, held and taken away, and shows its state; the TV lights the rug; legs behind the door break the light; notes are there only
 * when they came; everything is given back.
 *   --list: what is heavy, triangles of each mesh
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';

/** What the scene may have beside the simple room, by level: draws, tiles in MB, triangles that stop rays, triangles in all of the place (scripts/check-real-room.mjs). */
const MOST = { full: [60, 40, 300, 260e3], middle: [60, 10, 300, 240e3], light: [40, 3, 300, 220e3] };
const list = process.argv.includes('--list');
const game = await launch({ view: 'told', withEngine: true, size: [900, 600] });
try {
  const told = await game.page.evaluate(async (list) => {
    const { createWorld, placeOf, BARE } = await import('/src/views/real/world/index.js');
    const { LEVELS } = await import('/src/views/real/common.js');
    const { FLOOR_DEFS } = await import('/src/objects/floor.js');
    const small = document.createElement('canvas');
    [small.width, small.height] = [48, 30];
    const paper = small.getContext('2d', { willReadFrequently: true });
    const out = {};
    for (const size of ['full', 'light']) {
      const one = (out[size] = { wrong: [] });
      const make = async (place) => {
        const world = createWorld({ place, size, level: LEVELS[size], state: { hour: 22.5, lamp: true } });
        world.renderer.debug.onShaderError = (gl, program, vertex, fragment) => one.wrong.push([vertex, fragment].map((s) => gl.getShaderInfoLog(s)).join('\n').slice(0, 700));
        world.size(480, 300, 1);
        const start = performance.now();
        one.parts = await world.load();
        one.loaded = performance.now() - start;
        return world;
      };
      const bare = await make(BARE.floor);
      const was = { tiles: bare.bytes().tiles, triangles: bare.triangles().all, solid: one.parts.triangles };
      const barely = one.loaded;
      bare.dispose();
      const world = await make(await placeOf('floor'));
      one.slower = one.loaded - barely;
      let draws = 0;
      const meshes = [];
      world.root.traverse((mesh) => {
        if (!mesh.isMesh || mesh.parent === world.roomRoot) return;
        for (let up = mesh; up; up = up.parent) if (!up.visible || up === world.roomRoot) return;
        draws++;
        meshes.push([mesh.name, Math.round(((mesh.geometry.index ?? mesh.geometry.attributes.position).count / 3) * (mesh.count ?? 1))]);
      });
      Object.assign(one, { draws, tiles: (world.bytes().tiles - was.tiles) / 1e6, solid: one.parts.triangles, triangles: world.triangles().all, added: world.triangles().all - was.triangles, error: world.renderer.getContext().getError() });
      if (list) one.list = meshes.sort((a, b) => b[1] - a[1]).slice(0, 80).map((m) => m.join(' ')).join(', ');
      if (size === 'light') {
        const see = () => {
          world.frame(0);
          paper.drawImage(world.renderer.domElement, 0, 0, 48, 30);
          const { data } = paper.getImageData(0, 0, 48, 30);
          return Array.from({ length: 48 * 30 }, (_, i) => 0.3 * data[i * 4] + 0.6 * data[i * 4 + 1] + 0.1 * data[i * 4 + 2]);
        };
        const apart = (a, b, [x0, x1, y0, y1] = [0, 48, 0, 30]) => { let [sum, n] = [0, 0]; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { sum += b[y * 48 + x] - a[y * 48 + x]; n++; } return sum / n; };
        const same = (now) => { world.eye.exposure = world.eye.goal = now; };
        const eye = world.eye.exposure;
        const first = see();
        const where = (id) => world.things.get(id).object.position.toArray().map((v) => Math.round(v * 100) / 100);
        const things = FLOOR_DEFS.map(({ id }) => id);
        one.missing = things.filter((id) => !world.things.has(id));
        one.spawns = Object.fromEntries(['ball', 'markers', 'paper', 'controller', 'controller-2'].map((id) => [id, [where(id), world.things.get(id).rest]]));
        one.noNote = !world.things.get('note-1').object.visible;
        // Each of the five: laid elsewhere, held, back, gone.
        world.set({ marks: { ball: { at: [-6, 12], yaw: 0 }, 'note-1': { at: [4, 14], yaw: 10 }, markers: { away: true } }, flags: { 'note-1': { text: 'Is he ok?' }, ball: { turn: [0, 0, 0, 1] }, paper: { marks: '1'.repeat(462) }, controller: { down: [0, 0, 0, 1, 1] } } });
        one.laid = where('ball');
        one.note = world.things.get('note-1').object.visible;
        one.gone = !world.things.get('markers').object.visible;
        one.drawn = apart(first, (same(eye), see()), [7, 17, 20, 26]);
        world.move('ball', [1, 20, 3]);
        one.held = where('ball');
        const top = () => { let y = 0; world.things.get('controller').object.traverse((mesh) => { if (mesh.name === 'controller-top') y = mesh.geometry.attributes.position.array.reduce((sum, v, i) => sum + (i % 3 === 1 ? v : 0), 0); }); return y; };
        const pressed = top();
        world.move('ball', null);
        one.back = where('ball');
        world.set({ marks: {}, flags: {} });
        one.press = top() - pressed;
        await world.settle();
        same(eye);
        const dark = see();
        // The TV: its light on the rug before it.
        world.set({ flags: { telly: { on: true } } });
        world.frame(1);
        for (let i = 0; i < 30; i++) world.frame(0.1);
        await world.settle();
        same(eye);
        one.telly = [apart(dark, see(), [28, 34, 8, 12]), apart(dark, see(), [24, 40, 19, 24])];
        world.set({ flags: {} });
        for (let i = 0; i < 30; i++) world.frame(0.1);
        await world.settle();
        same(eye);
        one.off = Math.abs(apart(dark, see()));
        // Somebody stands behind the door: far off the rug gets a little less too, as two legs hide a quarter of the gap from it.
        world.set({ flags: { door: { feet: [-6, 7] } } });
        world.frame(1);
        same(eye);
        one.legs = [apart(dark, see(), [4, 25, 13, 15]), Math.abs(apart(dark, see(), [28, 40, 18, 30]))];
      }
      await world.settle();
      const { sources } = world;
      one.tube = Boolean(sources.all.telly);
      world.dispose();
      one.undone = !sources.all.telly && !('telly' in sources.level);
      one.left = { ...world.renderer.info.memory };
    }
    return out;
  }, list);
  for (const [size, one] of Object.entries(told)) {
    assert.deepEqual(one.wrong, [], `${size}: a shader does not compile`);
    assert.equal(one.error, 0, `${size}: a WebGL error`);
    console.log(`${size}: ${one.draws} draws, ${one.tiles.toFixed(1)} MB of tiles, ${one.triangles} triangles (${one.added} more than the simple room), ${one.solid} for the rays; made in ${one.loaded.toFixed(0)} ms, ${one.slower.toFixed(0)} more than the simple room; left ${JSON.stringify(one.left)}`);
    if (one.list) console.log(`  ${one.list}`);
  }
  if (!list) {
    for (const [size, one] of Object.entries(told)) {
      const [draws, tiles, , triangles] = MOST[size];
      assert(one.draws <= draws, `${size}: ${one.draws} draws`);
      assert(one.tiles <= tiles, `${size}: ${one.tiles} MB of tiles`);
      assert(one.triangles <= triangles, `${size}: ${one.triangles} triangles`);
      assert.deepEqual([one.left.geometries, one.left.textures], [0, 0], `${size}: left on the card`);
      assert(one.tube && one.undone, `${size}: the light of the tube is not taken back`);
    }
    const { light: one } = told;
    const { floor } = await import('../src/scene/defs/floor.js');
    const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 0.02);
    assert.deepEqual(one.missing, [], 'things of the 3D that are not here');
    for (const [id, [at, rest]] of Object.entries(one.spawns)) assert(near(at, [floor.spawns[id][0], rest, floor.spawns[id][2]]), `${id} begins at ${at}`);
    assert(near(one.laid, [-6, 3, 12]) && near(one.held, [1, 20, 3]) && near(one.back, one.laid), `the ball: laid ${one.laid}, held ${one.held}, back ${one.back}`);
    assert(one.noNote && one.note && one.gone, `a note that did not come is there, or one that came is not, or what was taken away stays: ${[one.noNote, one.note, one.gone]}`);
    assert(one.press > 1, `pressed buttons do not come up again: ${one.press}`);
    assert(one.drawn < -1.5, `a drawing does not show: ${one.drawn}`);
    assert(one.telly[0] > 15 && one.telly[1] > 1.5, `the TV: its screen ${one.telly[0]}, the rug before it ${one.telly[1]}`);
    assert(one.off < 1, `the TV leaves light behind when it is off: ${one.off}`);
    assert(one.legs[0] < -8 && one.legs[1] < -one.legs[0] / 5, `legs behind the door: in the gap ${one.legs[0]}, elsewhere ${one.legs[1]}`);
    console.log(`  TV ${one.telly.map((v) => v.toFixed(1))}, legs ${one.legs.map((v) => v.toFixed(1))}, a drawing ${one.drawn.toFixed(1)}`);
  }
} finally {
  await game.close();
}
if (!list) console.log('check-real-floor: ok');
