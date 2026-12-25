#!/usr/bin/env bun
/**
 * The view `real` on a bench (docs/BODY.md part 8): the stage with skin, hair and parts, each the real one when it is there and asked for, or its stand-in.
 *
 *   bun scripts/real-bench.mjs [slumps rises spreads]          one version or more; without a name: slumps
 *     --with skin,hair,parts     which are the real ones (src/views/real/<name>/index.js); without it: all stand-ins
 *     --level full|middle|light  --tone "#4a2c1e"  --turn 40  --rise 15  --away 0.4  --look '{"wet":0.6}'  --inside  --size 1200x900  --after 6 (seconds of his life first)
 *     --at eye       the part that is looked at when `away` is under 1
 *     --from front,right,back,left  several sides    --light lamp|day|behind    --time    what a frame costs here, ms    --name <word>  in the name of the picture
 *
 * → shots/real-bench-<version>-<level>[-<name>][-<side>].png
 */
import assert from 'node:assert/strict';
import { existsSync, writeFileSync } from 'node:fs';
import { launch } from './lib/harness.mjs';

const flags = {};
const names = [];
const args = process.argv.slice(2);
while (args.length) {
  const one = args.shift();
  if (!one.startsWith('--')) names.push(one);
  else flags[one.slice(2)] = ['inside', 'time'].includes(one.slice(2)) ? true : args.shift();
}
const real = (flags.with ?? '').split(',').filter(Boolean);
for (const name of real) assert(existsSync(new URL(`../src/views/real/${name}/index.js`, import.meta.url)), `src/views/real/${name}/index.js is not there`);
const SIDES = { front: 0, right: 90, back: 180, left: -90 };
const sides = flags.from ? flags.from.split(',') : [null];
const [w, h] = (flags.size ?? '1200x900').split('x').map(Number);

const game = await launch({ view: 'told', withEngine: true, size: [w, h] });
try {
  for (const name of names.length ? names : ['slumps']) for (const side of sides) {
    const told = await game.page.evaluate(async ({ name, real, flags, turn, w, h }) => {
      const { createBody } = await import('/src/body/index.js');
      const { SHAPES: FIRST } = await import('/src/body/first/index.js');
      const { LEVELS } = await import('/src/views/real/common.js');
      const { createStage } = await import('/src/views/real/stage.js');
      const standins = await import('/src/views/real/standins.js');
      const makers = [];
      for (const [key, word] of [['skin', 'createSkin'], ['parts', 'createParts'], ['hair', 'createHair']]) makers.push((real.includes(key) ? await import(`/src/views/real/${key}/index.js`) : standins)[word]);
      if (real.length === 3) makers.splice(0, 3, ...(await import('/src/views/real/him.js')).MAKERS);
      const start = performance.now();
      const body = createBody(FIRST[name], { inside: Boolean(flags.inside) });
      const stage = createStage({ body, level: LEVELS[flags.level ?? 'full'], light: flags.light ?? 'lamp', makers, look: { tone: flags.tone ?? '#e2c4a0', dirt: 0, wet: 0, tangle: 0, flush: 0, gaze: [0, 0], asleep: false, ...JSON.parse(flags.look ?? '{}') } });
      const made = performance.now() - start;
      stage.size(w, h, 2);
      Object.assign(stage.camera, { turn, rise: Number(flags.rise ?? 12), away: Number(flags.away ?? 1) });
      if (flags.at) {
        const { surface, out } = stage.kinds.length && body.part(flags.at);
        stage.camera.spot = surface;
        if (!flags.turn && !flags.from) stage.camera.turn = (Math.atan2(out[0], out[2]) * 180) / Math.PI;
      }
      stage.frame(0);
      for (let i = 0; i < Number(flags.after ?? 0) * 30; i++) stage.frame(1 / 30);
      stage.frame(0);
      const gl = stage.renderer.getContext();
      const error = gl.getError();
      const picture = stage.renderer.domElement.toDataURL('image/png');
      const pixel = new Uint8Array(4);
      const times = [];
      if (flags.time) for (let i = 0; i < 40; i++) {
        const from = performance.now();
        stage.pose({ breath: (i % 10) / 10 });
        stage.frame(1 / 60);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        times.push(performance.now() - from);
      }
      const told = { picture, error, made, spots: stage.mesh.count, frame: times.sort((a, b) => a - b)[20] };
      stage.dispose();
      return told;
    }, { name, real, flags, turn: SIDES[side] ?? Number(flags.turn ?? 0), w, h });
    assert.equal(told.error, 0, 'a WebGL error');
    const file = `shots/real-bench-${[name, flags.level ?? 'full', flags.name, side].filter(Boolean).join('-')}.png`;
    writeFileSync(file, Buffer.from(told.picture.split(',')[1], 'base64'));
    console.log(`${file}: made in ${told.made.toFixed(0)} ms, ${told.spots} spots${told.frame ? `, ${told.frame.toFixed(1)} ms a frame at ${w} × ${h} CSS px` : ''}`);
  }
} finally {
  await game.close();
}
