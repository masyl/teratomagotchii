#!/usr/bin/env bun
/**
 * The realistic wardrobe mirror (docs/REALROOM.md part 8, mirror): the glass shows Gotchii and follows him; something as big as a head where Toma's would be leaves no
 * shape in its fog; what the shared game says of the hat, the sock, the scissors and the photos is to be seen; nothing stays on the card. At `full` and at `light`.
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';

const game = await launch({ view: 'told', withEngine: true, size: [900, 600] });
try {
  const { sizes: told, low } = await game.page.evaluate(async () => {
    const { createWorld, placeOf } = await import('/src/views/real/world/index.js');
    const { LEVELS } = await import('/src/views/real/common.js');
    const { createBody } = await import('/src/body/index.js');
    const { FIRST } = await import('/src/body/first/index.js');
    const { createHair, createParts, createSkin } = await import('/src/views/real/standins.js');
    const live = { Texture: 0, Buffer: 0, Framebuffer: 0, Renderbuffer: 0, Program: 0 };
    const proto = WebGL2RenderingContext.prototype;
    for (const kind of Object.keys(live)) {
      const [make, free] = [proto[`create${kind}`], proto[`delete${kind}`]];
      proto[`create${kind}`] = function (...a) { live[kind]++; return make.apply(this, a); };
      proto[`delete${kind}`] = function (one) { if (one) live[kind]--; return free.call(this, one); };
    }
    const [W, H] = [640, 400];
    const paper = Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d', { willReadFrequently: true });
    const out = {};
    for (const size of ['full', 'light']) {
      const wrong = [];
      const world = createWorld({
        place: await placeOf('mirror'), size, level: LEVELS[size], body: createBody(FIRST.slumps), makers: [createSkin, createParts, createHair],
        look: { tone: '#e2c4a0', dirt: 0, wet: 0, tangle: 0, flush: 0, gaze: [0, 0], asleep: false }, state: { hour: 22.5, lamp: true, bulb: true, nightstand: true },
      });
      world.renderer.debug.onShaderError = (gl, program, vertex, fragment) => wrong.push([vertex, fragment].map((s) => gl.getShaderInfoLog(s)).join('\n').slice(0, 500));
      world.size(W, H, 1);
      await world.load({ pause: () => new Promise((r) => setTimeout(r)) });
      /** The grey of a part of the picture, its corners in shares of it. Two pictures: a small device draws the glass every other time. */
      const see = ([x0, y0, x1, y1]) => {
        world.frame(0);
        world.frame(0);
        paper.drawImage(world.renderer.domElement, 0, 0, W, H);
        const [w, h] = [Math.round((x1 - x0) * W), Math.round((y1 - y0) * H)];
        const { data } = paper.getImageData(Math.round(x0 * W), Math.round(y0 * H), w, h);
        return Object.assign(Array.from({ length: w * h }, (_, i) => 0.3 * data[i * 4] + 0.6 * data[i * 4 + 1] + 0.1 * data[i * 4 + 2]), { w, h });
      };
      const apart = (p, q) => p.reduce((sum, v, i) => sum + Math.abs(v - q[i]), 0) / p.length;
      /** The steepest step of a change from one spot to one four further: what an eye takes for an edge. */
      const edge = (p, q) => {
        let most = 0;
        const d = (x, y) => p[y * p.w + x] - q[y * p.w + x];
        for (let y = 0; y < p.h - 4; y++) for (let x = 0; x < p.w - 4; x++) most = Math.max(most, Math.abs(d(x + 4, y) - d(x, y)), Math.abs(d(x, y + 4) - d(x, y)));
        return most;
      };
      const HIS = [0.45, 0.38, 0.555, 0.5]; // his picture in the glass: he himself lies lower
      const FOG = [0.445, 0.01, 0.565, 0.29];
      const LID = [0.4, 0.5, 0.75, 0.95];
      const one = (out[size] = { wrong });
      world.pose({ breath: 0 });
      const with_ = see(HIS);
      const show = (on) => { for (const { object } of world.kinds) object.visible = on; };
      show(false);
      one.his = apart(with_, see(HIS));
      show(true);
      world.pose({ breath: 1 });
      one.breath = apart(with_, see(HIS));
      world.pose({ breath: 0 });

      // A black and white head and shoulders where Toma's are: behind the eye, so only the glass could show them.
      const plain = see(FOG);
      let any = null;
      world.scene.traverse((m) => (any ??= m.isMesh && m.name === 'body' ? m : null) || (m.name === 'shelf' && (any = m)));
      const Mesh = any.constructor;
      const eye = world.lens.position;
      const shape = any.geometry.clone();
      shape.computeBoundingBox();
      const { min, max } = shape.boundingBox;
      shape.translate(-(min.x + max.x) / 2, -(min.y + max.y) / 2, -(min.z + max.z) / 2);
      shape.scale(18 / (max.x - min.x), 26 / (max.y - min.y), 16 / (max.z - min.z));
      const head = new Mesh(shape, any.material);
      head.frustumCulled = false;
      world.scene.add(head);
      one.fog = [-14, 0, 14].map((x) => {
        head.position.set(x, eye.y + 2, eye.z + 14);
        const now = see(FOG);
        return [edge(now, plain), apart(now, plain)];
      });
      // And with the camera close to the glass, the head still where Toma's is.
      const free = world.camera.free;
      const his = eye.clone();
      head.visible = false;
      world.camera.free = { position: [2, 22, -2], target: [2, 16, -29.7], fov: 50 };
      const CLOSE = [0.36, 0.02, 0.62, 0.22];
      const near = see(CLOSE);
      head.visible = true;
      head.position.set(0, his.y + 2, his.z + 14);
      const there = see(CLOSE);
      one.fog.push([edge(there, near), apart(there, near)]);
      world.camera.free = free;
      see(FOG);
      // The same thing before the bank, over the lid, is seen well: so the head above was really in the scene.
      head.position.set(0, 26, -14);
      one.near = edge(see(FOG), plain);
      head.removeFromParent();
      shape.dispose();

      // What the shared game says.
      const lid = see(LID);
      const told = (state) => { world.set(state); return see(LID); };
      const flags = (own) => ({ flags: own });
      one.hatOn = apart(lid, told(flags({ hat: { on: 'gotchii.hat' } })));
      const eyes = told(flags({ hat: { on: 'gotchii.eyes' } }));
      one.eyes = apart(lid, eyes);
      one.holes = apart(eyes, told(flags({ hat: { on: 'gotchii.eyes', holed: true } })));
      const off = told(flags({ hat: { on: null, holed: false } }));
      one.hatOff = apart(lid, off);
      one.sock = apart(off, told(flags({ sock: { on: 'gotchii.sock' } })));
      told(flags({ sock: { on: null } }));
      const wide = [0, 0, 1, 1];
      const before = see(wide);
      const said = (state) => { world.set(state); return see(wide); };
      one.open = apart(before, said(flags({ scissors: { open: 1 } })));
      said(flags({ scissors: { open: 0 } }));
      one.photo = apart(before, said(flags({ 'photo-1': { on: 'glass-3.photo' } })));
      one.error = world.gpu.gl.getError();
      one.triangles = world.triangles().all;
      await world.settle();
      world.dispose();
      one.left = Object.values(live);
    }
    // At Low the room is drawn once for the glass, without a veil: he is lit there as he is with one. How bright the top of his back is in it.
    const [{ PRESETS, specOf }, { weave }, { MAKERS }, { webOf }] = await Promise.all(['graphics/settings.js', 'weave.js', 'him.js', 'common.js'].map((one) => import(`/src/views/real/${one}`)));
    const { level, own } = specOf(PRESETS.low);
    const [mesh, hair] = ['mesh', 'hair'].map((what) => weave({ what, recipe: FIRST.slumps, inside: false, web: webOf(level), nodes: level.segments + 1, hairs: level.hairs }));
    const low = [];
    for (const soft of [false, true]) {
      const world = createWorld({
        place: await placeOf('mirror'), level, own: { ...own, soft }, body: createBody(FIRST.slumps), mesh, seeds: { hair }, makers: MAKERS,
        look: { tone: '#e2c4a0', dirt: 0, wet: 0, tangle: 0, tired: 0, flush: 0, gaze: [0, 0], asleep: false }, state: { hour: 22.5, lamp: true, bulb: true, nightstand: true },
      });
      world.size(W, H, 1);
      await world.load({ whole: true });
      for (let i = 0; i < 4; i++) world.frame(0);
      paper.drawImage(world.renderer.domElement, 0, 0, W, H);
      const { data } = paper.getImageData(Math.round(0.475 * W), Math.round(0.39 * H), Math.round(0.05 * W), Math.round(0.04 * H));
      low.push(data.reduce((sum, v, i) => sum + (i % 4 < 3 ? v : 0), 0) / (data.length * 0.75));
      world.dispose();
      world.renderer.forceContextLoss();
    }
    return { sizes: out, low };
  });
  console.log(`low: his back in the glass ${low.map((n) => n.toFixed(1)).join(', with soft shadows ')}`);
  assert(Math.abs(low[0] / low[1] - 1) < 0.05, `low: he is not lit in the glass as he is with a veil (${low})`);
  Object.values(told).forEach((one, k) => {
    const size = Object.keys(told)[k];
    const f = (v) => v.toFixed(2);
    console.log(`${size}: he in the glass ${f(one.his)}, his breath ${f(one.breath)}; a head behind the fog: edge ${one.fog.map(([e, a]) => `${f(e)} (all ${f(a)})`).join(', ')}, before it ${f(one.near)}; hat ${f(one.hatOn)}, over the eyes ${f(one.eyes)}, holes ${f(one.holes)}, off again ${f(one.hatOff)}; sock ${f(one.sock)}; scissors ${f(one.open)}; photo ${f(one.photo)}; ${one.triangles} triangles; left ${one.left}`);
    assert.deepEqual(one.wrong, [], `${size}: a shader does not compile`);
    assert.equal(one.error, 0, `${size}: a WebGL error`);
    assert(one.his > 8, `${size}: the glass does not show Gotchii`);
    assert(one.breath > 0.05, `${size}: the glass does not follow him`);
    assert(one.near > 25, `${size}: what stands before the glass is not seen in it`);
    for (const [edge] of one.fog) assert(edge < 8, `${size}: a shape is to be seen in the fog (${edge})`);
    assert(one.hatOn > 1 && one.eyes > 1 && one.holes > 0.2 && one.sock > 1, `${size}: hat or sock on him is not seen`);
    assert(one.hatOff < 0.6, `${size}: the hat does not come off again`);
    assert(one.open > 0.005 && one.photo > 0.05, `${size}: scissors or photo do not show their state`);
    assert.deepEqual(one.left.map((n, i) => n - (k + 1) * (process.env.TTG_ENGINE === 'playcanvas' ? 0 : [4, 0, 3, 0, 0][i])) /* three.js keeps a few of its own; PlayCanvas gives all back */, [0, 0, 0, 0, 0], `${size}: left on the card ${one.left}`);
  });
} finally {
  await game.close();
}
console.log('check-real-mirror: ok');
