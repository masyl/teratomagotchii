#!/usr/bin/env bun
/**
 * A realistic place on a bench (docs/REALROOM.md part 6): one command, a large picture and what a frame costs.
 *
 *   bun scripts/real-place.mjs <desk|bed|window|floor|mirror|proof> [more places]
 *     --hour 22.5            or  --period morning|noon|evening|night (8.5, 13, 18, 22.5)     --weather fair|rain|storm
 *     --lamps lamp,bulb      which are lit: lamp, bulb, nightstand; "none"
 *     --level full|middle|light     --size 1280x800 (CSS px; twice that on the screen)     --ratio 2
 *     --turn 20 --rise 10 --away 0.6    the camera round him, degrees, and nearer
 *     --camera "x,y,z x,y,z fov"    a camera of one's own, in the place's frame
 *     --body slumps|rises|spreads|none     --with skin,hair,parts    the real ones of track body; else its stand-ins
 *     --state '{"flags":{"towel":{"wet":1}}}'     what the shared game would tell
 *     --time                 what a frame costs, ms, and of what: the middle of 40; --least: the least, while others use the machine
 *     --name <word>    in the name of the picture
 *     --exposure 1.4         times the eye's own
 *
 * → shots/real-<place>-<period or hour>-<lamps>[-<name>].png
 */
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch } from './lib/harness.mjs';

const PERIODS = { morning: 8.5, noon: 13, evening: 18, night: 22.5 };
const flags = {};
const places = [];
const args = process.argv.slice(2);
while (args.length) {
  const one = args.shift();
  if (!one.startsWith('--')) places.push(one);
  else flags[one.slice(2)] = ['time', 'least'].includes(one.slice(2)) ? true : args.shift();
}
const hour = Number(flags.hour ?? PERIODS[flags.period ?? 'night']);
const lamps = (flags.lamps ?? 'lamp').split(',');
const [w, h] = (flags.size ?? '1280x800').split('x').map(Number);
mkdirSync('shots', { recursive: true });
const game = await launch({ view: 'told', withEngine: true, size: [w, h] });
let failed = false;
try {
  for (const id of places.length ? places : ['desk']) {
    const told = await game.page.evaluate(async ({ id, hour, lamps, flags, w, h }) => {
      const { createWorld, placeOf } = await import('/src/views/real/world/index.js');
      const { LEVELS } = await import('/src/views/real/common.js');
      const { createBody } = await import('/src/body/index.js');
      const { FIRST } = await import('/src/body/first/index.js');
      const standins = await import('/src/views/real/standins.js');
      const real = (flags.with ?? '').split(',').filter(Boolean);
      const makers = [];
      for (const [key, word] of [['skin', 'createSkin'], ['parts', 'createParts'], ['hair', 'createHair']]) makers.push((real.includes(key) ? await import(/* @vite-ignore */ `/src/views/real/${key}/index.js`) : standins)[word]);
      const body = flags.body === 'none' ? null : createBody(FIRST[flags.body ?? 'slumps']);
      const size = flags.level ?? 'full';
      const world = createWorld({
        place: await placeOf(id), size, level: LEVELS[size], body, makers, look: { tone: '#e2c4a0', dirt: 0, wet: 0, tangle: 0, flush: 0, gaze: [0, 0], asleep: false },
        state: { hour, weather: flags.weather ?? 'fair', lamp: lamps.includes('lamp'), bulb: lamps.includes('bulb'), nightstand: lamps.includes('nightstand'), ...JSON.parse(flags.state ?? '{}') },
      });
      const wrong = [];
      world.renderer.debug.onShaderError = (gl, program, vertex, fragment) => wrong.push([vertex, fragment].map((s) => gl.getShaderInfoLog(s)).join('\n').slice(0, 900));
      world.size(w, h, Number(flags.ratio ?? 2));
      const start = performance.now();
      const parts = await world.load();
      const loaded = performance.now() - start;
      if (wrong.length) return { wrong };
      const number = (key, or) => Number(flags[key] ?? or);
      Object.assign(world.camera, { turn: number('turn', 0), rise: number('rise', 0), away: number('away', 1) });
      if (flags.camera) {
        const [position, target, fov] = flags.camera.split(' ').map((v) => v.split(',').map(Number));
        world.camera.free = { position, target, fov: fov?.[0] };
      }
      if (flags.exposure) world.eye.exposure = world.eye.goal *= Number(flags.exposure);
      if (body) world.pose({ breath: 0 });
      world.frame(0);
      const { gl } = world.gpu;
      const picture = world.renderer.domElement.toDataURL('image/png');
      const { calls, triangles } = world.renderer.info.render;
      const median = (run, target = null) => {
        // A spot of what was drawn is read, so that the card has to be done with it.
        const pixel = target ? new (target.texture.type === 1015 ? Float32Array : target.texture.type === 1016 ? Uint16Array : Uint8Array)(4) : new Uint8Array(4);
        const times = [];
        for (let i = 0; i < 40; i++) {
          const from = performance.now();
          run(i);
          if (target && !target.isWebGLArrayRenderTarget && !target.isWebGL3DRenderTarget) world.renderer.readRenderTargetPixels(target, 0, 0, 1, 1, pixel);
          else {
            // A layer of a volume or of the shadows: read from what was drawn last, or the card need not have finished it.
            const last = world.renderer.getRenderTarget();
            const [format, type] = last ? [last.texture.format === 1028 ? gl.RED : gl.RGBA, last.texture.type] : [gl.RGBA, 1009];
            gl.readPixels(0, 0, 1, 1, format, { 1016: gl.HALF_FLOAT, 1015: gl.FLOAT }[type] ?? gl.UNSIGNED_BYTE, new ({ 1016: Uint16Array, 1015: Float32Array }[type] ?? Uint8Array)(4));
          }
          times.push(performance.now() - from);
        }
        return times.sort((a, b) => a - b)[flags.least ? 1 : 20];
      };
      const cost = {};
      if (flags.time) {
        cost.all = median((i) => {
          if (body) world.pose({ breath: (i % 10) / 10 });
          world.frame(1 / 60, { labours: 0 });
        });
        cost.empty = median(() => {});
        Object.assign(cost, world.costs(median));
      }
      const out = { picture, wrong, error: gl.getError(), parts, loaded, cost, bytes: world.bytes(), triangles: world.triangles().all, eye: { ...world.eye }, calls };
      world.dispose();
      out.left = { ...world.renderer.info.memory };
      return out;
    }, { id, hour, lamps, flags, w, h });
    if (told.wrong.length) {
      console.log(told.wrong.slice(0, 2).join('\n———\n'));
      failed = true;
      continue;
    }
    const file = `shots/real-${[id, flags.period ?? (flags.hour ? `${hour}h` : 'night'), lamps.join('+'), flags.level, flags.name].filter(Boolean).join('-')}.png`;
    writeFileSync(file, Buffer.from(told.picture.split(',')[1], 'base64'));
    const mb = Object.entries(told.bytes).map(([key, n]) => `${key} ${(n / 1e6).toFixed(0)}`).join(', ');
    console.log(`${file}\n  made in ${told.loaded.toFixed(0)} ms: ${Object.entries(told.parts).map(([key, v]) => `${key} ${[v].flat().join('/')}`).join(', ')}`);
    console.log(`  MB: ${mb}; triangles ${told.triangles}; light at his spot ${told.eye.from?.map((v) => v.toFixed(2))}, exposure ${told.eye.exposure.toFixed(2)}; left on the card ${JSON.stringify(told.left)}`);
    if (flags.time) console.log(`  ms a frame at ${w} × ${h}: ${Object.entries(told.cost).map(([key, v]) => `${key} ${v.toFixed(1)}`).join(', ')}`);
    assert.equal(told.error, 0, 'a WebGL error');
  }
} finally {
  await game.close();
}
if (failed) process.exit(1);
