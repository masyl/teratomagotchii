#!/usr/bin/env bun
/**
 * Gotchii's hair in the view `real` (docs/BODY.md part 8, src/views/real/hair/), on the stage, with stand-ins for skin and parts.
 *   bun scripts/check-real-hair.mjs                     the checks
 *   bun scripts/check-real-hair.mjs --stills [words]    pictures to be looked at: shots/real-hair-<name>.png; words: only the names with one of them in it
 *   bun scripts/check-real-hair.mjs --time              what the hair costs, ms a frame
 */
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dot } from '../src/body/globe.js';
import { createBody } from '../src/body/index.js';
import { FIRST } from '../src/body/first/index.js';
import { KIND, bareOf, growHair } from '../src/views/real/hair/grow.js';
import { LEVELS } from '../src/views/real/common.js';
import { mostOf } from '../src/views/real/hair/most.js';
import { launch } from './lib/harness.mjs';
import { SHAPES } from '../src/body/first/index.js';
import { RADIUS, angle, dirOf } from '../src/body/globe.js';
import { createHair as createGameHair } from '../src/game/hair.js';
import { withHair } from '../src/views/real/hair/his.js';

const args = process.argv.slice(2);
const has = (word) => args.includes(word);

/** Lights that the stage does not have yet: the same uniforms, other numbers. */
const LIGHTS = {
  lamp: {},
  day: { uLampAt: [14, 30, 22], uLampColour: [0.75, 0.8, 0.85], uLampWide: 14, uWindowTo: [0.75, 0.55, 0.36], uWindowColour: [0.75, 0.9, 1.1] },
  behind: { uLampAt: [-9, 19, -24], uLampColour: [2.6, 2.1, 1.5], uLampWide: 4 },
};
/** What the hair may take of a frame with all of him in the picture, ms (docs/BODY.md part 8). */
const BUDGET = { full: 4, middle: 2, light: 1 };
const TONES = { porcelain: '#f3dccb', ebony: '#4a2c1e', pink: '#e58f98' };
const LOOK = { tone: '#e2c4a0', dirt: 0, wet: 0, tangle: 0, flush: 0, gaze: [0, 0], asleep: false };
/** dent: pressed into the part so deep, cm (under 0: drawn out). at: the camera looks at that part from so many cm, `aside` cm across and up from it, `from`: across, up and out of him; or turn, rise, away of the stage. */
const STILLS = [
  { name: 'slumps-lamp', body: 'slumps', turn: -35, rise: 22 },
  { name: 'slumps-behind', body: 'slumps', turn: -35, rise: 22, light: 'behind' },
  { name: 'slumps-day', body: 'slumps', turn: -35, rise: 22, light: 'day' },
  { name: 'slumps-top-close', body: 'slumps', at: 'hair-top', cm: 17 },
  { name: 'slumps-top-near', body: 'slumps', at: 'hair-top', cm: 6, aside: [1.6, 0.4] },
  { name: 'slumps-top-tangled', body: 'slumps', at: 'hair-top', cm: 17, look: { tangle: 1, dirt: 0.7 } },
  { name: 'slumps-top-wet', body: 'slumps', at: 'hair-top', cm: 17, look: { wet: 1 } },
  { name: 'slumps-eye', body: 'slumps', at: 'eye', cm: 11 },
  { name: 'rises-lamp', body: 'rises', turn: -40, rise: 20 },
  { name: 'rises-behind', body: 'rises', turn: 150, rise: 14, light: 'behind' },
  { name: 'rises-ebony', body: 'rises', turn: -40, rise: 20, look: { tone: TONES.ebony } },
  { name: 'slumps-top-ebony', body: 'slumps', at: 'hair-top', cm: 14, look: { tone: TONES.ebony } },
  { name: 'rises-neck', body: 'rises', at: 'hair-neck', cm: 17, light: 'day' },
  { name: 'spreads-lamp', body: 'spreads', turn: 20, rise: 28 },
  { name: 'spreads-side', body: 'spreads', at: 'hair-side', cm: 18, light: 'day' },
  { name: 'slumps-top-behind', body: 'slumps', at: 'hair-top', cm: 15, light: 'behind' },
  { name: 'rises-top-low', body: 'rises', at: 'hair-top', cm: 13, from: [0.9, 0.12, 0.35], light: 'behind' },
  { name: 'rises-skin-low', body: 'rises', at: 'tooth', cm: 8, from: [1, 0.1, 0.25], light: 'behind' },
  { name: 'slumps-stray', body: 'slumps', at: 'bulge', cm: 9 },
  { name: 'slumps-inside', body: 'slumps', inside: true },
  { name: 'slumps-middle', body: 'slumps', at: 'hair-top', cm: 17, level: 'middle' },
  { name: 'slumps-light', body: 'slumps', turn: -35, rise: 22, level: 'light', size: [390, 844] },
  { name: 'slumps-light-close', body: 'slumps', at: 'hair-top', cm: 17, level: 'light', size: [390, 844] },
  { name: 'spreads-pink', body: 'spreads', at: 'hair-side', cm: 18, look: { tone: TONES.pink } },
  { name: 'spreads-porcelain-day', body: 'spreads', turn: -60, rise: 25, light: 'day', look: { tone: TONES.porcelain } },
  { name: 'slumps-top-day', body: 'slumps', at: 'hair-top', cm: 17, light: 'day' },
  { name: 'rises-day', body: 'rises', turn: 150, rise: 20, light: 'day' },
  { name: 'rises-top-close', body: 'rises', at: 'hair-top', cm: 17 },
  { name: 'spreads-behind', body: 'spreads', turn: -60, rise: 25, light: 'behind' },
  { name: 'spreads-side-behind', body: 'spreads', at: 'hair-side', cm: 16, light: 'behind' },
  { name: 'spreads-side-lamp', body: 'spreads', at: 'hair-side', cm: 17 },
  { name: 'slumps-top-in', body: 'slumps', at: 'hair-top', cm: 17, from: [0.75, 0.1, 0.5], dent: 0.9 },
  { name: 'slumps-top-out', body: 'slumps', at: 'hair-top', cm: 17, from: [0.75, 0.1, 0.5], dent: -0.8 },
  { name: 'rises-squashed', body: 'rises', at: 'hair-top', cm: 19, pose: { tall: 0.75, wide: 1.15, leanX: 0.3 } },
  { name: 'spreads-brow', body: 'spreads', at: 'hair-brow', cm: 14 },
];

// ─── His hair as the game has it (docs/VIEWS.md part 6.4): the first patch long and in spikes, the second shaved, the third half bald ───
const HIS = createGameHair();
{
  const [top, side, cheek] = HIS.look().patches;
  const cut = (patch, long) => patch.locks.map(([az, el, , name]) => [az, el, long, name]);
  HIS.set({ patches: [{ ...top, style: 'spike', set: 1, locks: cut(top, 1.75) }, { ...side, locks: cut(side, 0.03) }, { ...cheek, locks: cheek.locks.slice(0, 5) }], bald: [{ at: [-46, -8], size: 0.9 }] });
}
for (const body of Object.keys(SHAPES)) STILLS.push({ name: `his-${body}`, body, turn: -20, rise: 28, his: HIS.look() }, { name: `his-shaved-${body}`, body, turn: 75, rise: 28, his: HIS.look() });

const checks = !has('--stills') && !has('--time');

// ─── What is grown, without a picture ───
if (checks) for (const version of Object.keys(FIRST)) for (const inside of [false, true]) {
  const body = createBody(FIRST[version], { inside });
  const [nodes, most] = [LEVELS.full.segments + 1, mostOf(LEVELS.full.hairs)];
  const [one, two] = [growHair({ body, nodes, most }), growHair({ body, nodes, most })];
  assert.deepEqual(one, two, `${version}: grown twice, the same hair`);
  const patches = body.parts.filter(({ kind, seen }) => kind === 'hair' && !['under', 'deep'].includes(seen));
  if (inside) { if (!patches.length) assert.equal(one.count, 0, `${version} inside out: no patch is seen there, so no hair`); continue; }
  assert.ok(one.count > 2000 && one.count <= most, `${version}: ${one.count} hairs`);
  assert.ok(![one.lines, one.about].some((list) => list.some((v) => !Number.isFinite(v))), `${version}: a number that is none`);
  // Patches that differ, single coarse ones, lashes: all are there.
  for (const kind of Object.values(KIND)) assert.ok(Array.from({ length: one.count }, (_, i) => one.about[i * 16 + 14]).includes(kind), `${version}: no hair of kind ${kind}`);
  // How high over the skin the points are, each measured against the skin under it. By a lid or a hole `where` says too little: not there.
  const [clear, high] = [(d) => body.caps.every((cap) => cap.type === 'collar' || dot(d, cap.dir) < Math.cos(cap.angle * 1.25)), []];
  let [deepest, farthest, thick, thin] = [0, 0, 0, 1];
  for (let state = 0; state < 3; state++) for (let i = 0; i < one.count; i++) {
    if (i % 7) continue;
    for (let k = 1; k < nodes; k += 2) {
      const o = ((state * one.count + i) * nodes + k) * 4;
      const point = Array.from(one.lines.subarray(o, o + 3));
      const { dir } = body.where(point);
      if (!clear(dir)) continue;
      const skin = body.at(dir);
      high.push(dot(skin.position.map((v, a) => point[a] - v), skin.normal));
    }
    if (state) continue;
    thick = Math.max(thick, one.about[i * 16 + 3]);
    thin = Math.min(thin, one.about[i * 16 + 3]);
  }
  deepest = high.reduce((a, b) => Math.min(a, b), 0);
  assert.ok(high.length > 5000 && deepest > -0.03, `${version}: a hair ${deepest} cm under the skin`);
  // Every root is on the skin. Straight from the ball first; where that says little (beside a lid), against every point of the skin's mesh, 0.12 cm apart.
  const web = body.mesh({ edge: 0.12 }).position;
  for (let i = 0; i < one.count; i++) {
    if (one.about[i * 16 + 14] === KIND.lash) continue;
    const root = one.lines.subarray(i * nodes * 4, i * nodes * 4 + 3);
    const away = (p, o = 0) => Math.hypot(p[o] - root[0], p[o + 1] - root[1], p[o + 2] - root[2]);
    let near = away(body.at(body.where(root).dir).position);
    if (near > 0.03) for (let o = 0; o < web.length; o += 3) near = Math.min(near, away(web, o));
    farthest = Math.max(farthest, near);
  }
  assert.ok(farthest < 0.09, `${version}: a root ${farthest} cm from the skin`);
  assert.ok(thick < 0.01 && thin > 0.0005, `${version}: ${thin} … ${thick} cm thick`);
  const bare = bareOf(body);
  const wrong = Array.from({ length: one.count }, (_, i) => i).filter((i) => one.about[i * 16 + 14] !== KIND.lash && bare(body.where(Array.from(one.lines.subarray(i * nodes * 4, i * nodes * 4 + 3))).dir));
  assert.ok(wrong.length <= one.count * 0.002, `${version}: ${wrong.length} hairs out of a hole or a hard thing`);
  console.log(`${version}: ${one.count} hairs, ${one.locks.length} locks, ${high.length} points measured, the deepest ${(-deepest).toFixed(3)} cm in the skin, roots within ${farthest.toFixed(3)} cm, ${thin.toFixed(4)} … ${thick.toFixed(4)} cm thick`);
}

if (checks) for (const [name, recipe] of Object.entries(SHAPES)) {
  const own = createGameHair();
  assert.equal(withHair(recipe, own.look()).recipe, recipe, `${name}: as it is until something was done to it`);
  const [nodes, most] = [LEVELS.light.segments + 1, mostOf(LEVELS.light.hairs)];
  const grow = (one) => {
    const body = createBody(one);
    const { count, lines, about } = growHair({ body, nodes, most });
    return { body, hairs: Array.from({ length: count }, (_, i) => ({ dir: body.where(Array.from(lines.subarray(i * nodes * 4, i * nodes * 4 + 3))).dir, long: about[i * 16 + 7], kind: about[i * 16 + 14] })).filter(({ kind }) => kind === KIND.fine) };
  };
  const { patches, bald } = HIS.look();
  const { hairs } = grow(withHair(recipe, HIS.look()).recipe);
  const by = ({ at, size }, share = 0.9) => hairs.filter(({ dir }) => angle(dir, dirOf(at)) * RADIUS < size * share);
  const longest = (list) => list.reduce((most_, { long }) => Math.max(most_, long), 0);
  assert(by(patches[1]).length > 60 && longest(by(patches[1])) < 0.25, `${name}: shaved: ${by(patches[1]).length} hairs, up to ${longest(by(patches[1]))} cm`);
  assert(longest(by(patches[0])) > 3, `${name}: grown: ${longest(by(patches[0]))} cm`);
  assert.equal(by(bald[0], 0.85).length, 0, `${name}: bald`);
  assert(by(patches[2]).length > 20, `${name}: beside the bald spot`);
  const none = createGameHair();
  none.set({ patches: [], bald: patches.map(({ at, size }) => ({ at, size })) });
  assert(!createBody(withHair(recipe, none.look()).recipe).parts.some(({ kind }) => kind === 'hair'), `${name}: no hair, none told`);
  console.log(`${name}: his hair as the game has it: ${hairs.length} hairs, shaved ${by(patches[1]).length}, the longest ${longest(by(patches[0])).toFixed(1)} cm`);
}

mkdirSync('shots', { recursive: true });
const game = await launch({ view: 'told', withEngine: true, size: [1280, 800] });
try {
  const { page } = game;
  await page.evaluate(async ({ LIGHTS, LOOK }) => {
    const [{ createBody, poseNumbers }, { FIRST }, { LEVELS }, { createStage }, standins, { createHair }, { SHAPES }, { withHair }] = await Promise.all(['/src/body/index.js', '/src/body/first/index.js', '/src/views/real/common.js', '/src/views/real/stage.js', '/src/views/real/standins.js', '/src/views/real/hair/index.js', '/src/body/first/index.js', '/src/views/real/hair/his.js'].map((path) => import(path)));
    const kept = {};
    const told = window.__hair = {
      createBody, poseNumbers, FIRST, LEVELS, LOOK, LIGHTS, standins, createHair, createStage,
      drop() {
        for (const [name, one] of Object.entries(kept)) {
          one.dispose();
          one.renderer.forceContextLoss();
          delete kept[name];
        }
      },
      /** A stage of that body and level, kept: making one takes a second. */
      stage({ body = 'slumps', level = 'full', inside = false, hair = true, size = [1280, 800], ratio = 2, his = null }) {
        const key = [body, level, inside, hair, size, ratio, Boolean(his)].join();
        if (!kept[key]) {
          told.drop();
          const flesh = createBody(his ? withHair(SHAPES[body], his).recipe : FIRST[body], { inside });
          const one = createStage({ body: flesh, level: LEVELS[level], look: LOOK, makers: [standins.createSkin, standins.createParts, ...(hair ? [createHair] : [])] });
          one.flesh = flesh;
          one.home = Object.fromEntries(['uLampAt', 'uLampColour', 'uLampWide', 'uWindowTo', 'uWindowColour'].map((name) => [name, one.shared[name].value]));
          one.size(...size, ratio);
          kept[key] = one;
        }
        return kept[key];
      },
      /** The camera of the stage goes round his middle; this one looks at a part. */
      aim(stage, { at, cm, aside = [0, 0], from = [0.35, -0.12, 0.86] }) {
        const { renderer } = stage;
        renderer.plain ??= renderer.render;
        renderer.render = renderer.plain;
        if (!at) return;
        const part = stage.flesh.part(at);
        const middle = part.surface.map((v, a) => v + part.across[a] * aside[0] + part.up[a] * aside[1]);
        renderer.render = (scene, camera) => {
          if (camera.isPerspectiveCamera && camera.fov === 26) {
            camera.position.set(...middle.map((v, a) => v + (part.across[a] * from[0] + part.up[a] * from[1] + part.out[a] * from[2] + (a === 1 ? 0.25 : 0)) * cm));
            camera.lookAt(...middle);
            camera.near = 0.5;
            camera.updateProjectionMatrix();
            camera.updateMatrixWorld();
          }
          renderer.plain.call(renderer, scene, camera);
        };
      },
      draw({ turn = 0, rise = 12, away = 1, light = 'lamp', look = {}, pose = {}, dent = 0, ...how }) {
        const stage = told.stage(how);
        if (dent) {
          const { surface, out } = stage.flesh.part(how.at);
          pose = { dents: [{ at: surface, normal: out, deep: dent, wide: 1.8 }] };
        }
        for (const [name, value] of Object.entries({ ...stage.home, ...LIGHTS[light] })) stage.shared[name].value = value;
        told.aim(stage, how);
        Object.assign(stage.camera, { turn, rise, away });
        stage.look({ ...LOOK, ...look });
        stage.pose(pose);
        // Twice: how fine the hair is drawn goes by the frame before.
        stage.frame(0);
        stage.frame(0);
        return stage;
      },
    };
  }, { LIGHTS, LOOK });

  if (has('--stills')) {
    const words = args.filter((word, i) => !word.startsWith('--'));
    for (const still of STILLS.filter(({ name }) => !words.length || words.some((word) => name.includes(word)))) {
      const { picture, error, told } = await page.evaluate((still) => {
        const stage = window.__hair.draw(still);
        return { picture: stage.renderer.domElement.toDataURL('image/png'), error: stage.renderer.getContext().getError(), told: stage.kinds.at(-1).told };
      }, still);
      assert.equal(error, 0, 'a WebGL error');
      const file = `shots/real-hair-${still.name}.png`;
      writeFileSync(file, Buffer.from(picture.split(',')[1], 'base64'));
      console.log(file, JSON.stringify(told));
    }
  }

  if (checks) {
    await page.evaluate(() => {
      const told = window.__hair;
      /** The picture as it is now, and what the hair does to it. */
      told.read = (stage) => {
        const gl = stage.renderer.getContext();
        const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
        const data = new Uint8Array(w * h * 4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
        return data;
      };
      told.effect = (how, without = 'object') => {
        const stage = told.draw(how);
        const hair = stage.kinds.at(-1);
        const what = without === 'object' ? hair.object : hair.layers[without];
        const own = told.read(stage);
        const visible = what.visible;
        what.visible = false;
        // The map of the shadows is made anew with a pose.
        stage.pose(how.pose ?? {});
        stage.frame(0);
        const bare = told.read(stage);
        what.visible = visible;
        let [changed, darker, sum] = [0, 0, 0];
        for (let i = 0; i < own.length; i += 4) {
          const d = own[i] + own[i + 1] + own[i + 2] - bare[i] - bare[i + 1] - bare[i + 2];
          if (Math.abs(d) > 6) { changed++; darker += d < 0; }
          sum += d;
        }
        return { share: changed / (own.length / 4), darker: darker / Math.max(1, changed), sum, error: stage.renderer.getContext().getError(), told: hair.told };
      };
    });
    const effect = (how, without) => page.evaluate(([how, without]) => window.__hair.effect(how, without), [how, without]);
    const PATCH = { slumps: 'hair-top', rises: 'hair-top', spreads: 'hair-side' };

    // All three, both sides of the skin; one of them at the finest level too.
    for (const [body, at] of Object.entries(PATCH)) for (const inside of [false, true]) for (const level of body === 'slumps' ? ['full', 'light'] : ['light']) {
      const got = await effect({ body, inside, level, size: [640, 400], ratio: 1, ...(inside ? {} : { at, cm: 17 }) });
      assert.equal(got.error, 0, `${body} ${level}: a WebGL error`);
      if (got.told.hairs) assert.ok(got.share > 0.02, `${body} ${level}${inside ? ' inside out' : ''}: the hair changes ${got.share} of the picture`);
      else assert.equal(got.share, 0, `${body} ${level} inside out: no hair, and yet the picture changes`);
      console.log(`${body}${inside ? ' inside out' : ''} ${level}: ${got.told.hairs} hairs, ${got.told.down} of down, ${(got.share * 100).toFixed(1)} % of the picture`);
    }

    // On every tone it is seen, darker than the skin under it.
    for (const [id, tone] of Object.entries(TONES)) {
      const got = await effect({ at: 'hair-top', cm: 14, size: [640, 400], ratio: 1, look: { tone } }, 'strands');
      assert.ok(got.share > 0.05 && got.darker > 0.7, `${id}: ${JSON.stringify(got)}`);
      console.log(`${id}: hair on ${(got.share * 100).toFixed(1)} % of the picture, darker than the skin on ${(got.darker * 100).toFixed(0)} % of that`);
    }

    // A dent in the patch: the hair goes in with the skin and stays on it.
    const dent = await page.evaluate(() => {
      const told = window.__hair;
      const how = { at: 'hair-top', cm: 17, size: [640, 400], ratio: 1 };
      const part = told.draw(how).flesh.part('hair-top');
      const pose = { dents: [{ at: part.surface, normal: part.out, deep: 0.9, wide: 1.8 }] };
      return { flat: told.effect(how).share, in: told.effect({ ...how, pose }).share, out: told.effect({ ...how, pose: { dents: [{ ...pose.dents[0], deep: -0.7 }] } }).share };
    });
    assert.ok(Math.min(dent.in, dent.out) > dent.flat * 0.75, `pressed in or drawn out, hair is lost in the skin: ${JSON.stringify(dent)}`);
    console.log(`hair on ${Object.entries(dent).map(([name, share]) => `${name} ${(share * 100).toFixed(1)} %`).join(', ')} of the picture`);

    // Wet, tangled, dirty: the same strands, another picture; and back again to the first one.
    const states = await page.evaluate(() => {
      const told = window.__hair;
      const how = { at: 'hair-top', cm: 14, size: [640, 400], ratio: 1 };
      const stage = told.draw(how);
      const strands = stage.kinds.at(-1).layers.strands;
      const first = told.read(stage);
      const far = (look) => {
        const now = told.read(told.draw({ ...how, look }));
        return now.reduce((sum, v, i) => sum + Math.abs(v - first[i]), 0) / now.length;
      };
      return { wet: far({ wet: 1 }), tangled: far({ tangle: 1 }), greasy: far({ dirt: 1 }), dry: far({}), same: stage.kinds.at(-1).layers.strands === strands };
    });
    assert.ok(states.wet > 1 && states.tangled > 1 && states.greasy > 0.3 && states.dry < 0.05 && states.same, JSON.stringify(states));
    console.log(`apart from combed and dry: ${JSON.stringify(states)}`);

    // It lags when he is pushed or turned, settles, and stays out of the skin (what the springs give is held by swayed() in the shader).
    const sway = await page.evaluate(() => {
      const told = window.__hair;
      const stage = told.draw({ size: [640, 400], ratio: 1 });
      const hair = stage.kinds.at(-1);
      const run = (seconds, each) => {
        let most = 0;
        for (let i = 0; i < seconds * 60; i++) {
          each?.(i / 60);
          stage.frame(1 / 60);
          most = Math.max(most, hair.swayed);
        }
        return most;
      };
      run(3);
      const still = run(1);
      const breath = run(4, (t) => stage.pose({ breath: 0.5 - 0.5 * Math.cos(t * 1.6) }));
      stage.pose({});
      run(3);
      const pushed = run(0.6, (t) => stage.pose({ leanX: 0.25 * Math.sin(Math.min(1, t * 4) * Math.PI) }));
      run(3);
      const turned = run(0.5, (t) => { stage.camera.turn = t * 160; });
      run(3);
      const settled = run(1);
      return { still, breath, pushed, turned, settled };
    });
    assert.ok(sway.still < 0.03 && sway.settled < 0.03, `it does not come to rest: ${JSON.stringify(sway)}`);
    assert.ok(sway.breath > sway.still * 1.2, `a breath does not move it: ${JSON.stringify(sway)}`);
    assert.ok(sway.pushed > 0.05 && sway.turned > 0.05 && Math.max(sway.pushed, sway.turned) <= 0.46, `how far it lags: ${JSON.stringify(sway)}`);
    console.log(`the farthest tip from its place, cm: ${Object.entries(sway).map(([name, v]) => `${name} ${v.toFixed(3)}`).join(', ')}`);

    // Turned by less than a pixel at a time, hairs under a pixel do not flicker: what they take from the picture stays the same.
    const steady = await page.evaluate(() => {
      const told = window.__hair;
      const sums = Array.from({ length: 8 }, (_, i) => told.effect({ size: [640, 400], ratio: 1, turn: -35 + i * 0.05, rise: 22 }, 'strands').sum);
      return (Math.max(...sums) - Math.min(...sums)) / Math.abs(sums.reduce((a, b) => a + b) / sums.length);
    });
    assert.ok(steady < 0.03, `the hair flickers by ${steady}`);
    console.log(`turned a little at a time, the hair as a whole changes by ${(steady * 100).toFixed(2)} %`);

    // Made twice and thrown away twice, beside the first: nothing is left on the card.
    const left = await page.evaluate(() => {
      const told = window.__hair;
      const stage = told.draw({ size: [640, 400], ratio: 1 });
      const { memory } = stage.renderer.info;
      const count = () => [memory.geometries, memory.textures, stage.renderer.info.programs.length].join();
      const scene = stage.kinds.at(-1).object.parent;
      const counts = [count()];
      for (const version of ['rises', 'spreads']) {
        const body = told.createBody(told.FIRST[version]);
        const other = told.createHair({ body, mesh: body.mesh({ edge: told.LEVELS.full.edge }), shared: stage.shared, level: told.LEVELS.full, look: told.LOOK });
        scene.add(other.object);
        stage.pose({});
        stage.frame(0);
        stage.frame(0);
        counts.push(count());
        scene.remove(other.object);
        other.dispose();
        stage.frame(0);
        counts.push(count());
      }
      return { counts, error: stage.renderer.getContext().getError() };
    });
    assert.equal(left.error, 0);
    assert.ok(left.counts[1] !== left.counts[0] && left.counts[2] === left.counts[0] && left.counts[4] === left.counts[0], `left on the card (geometries, textures, programs): ${left.counts.join(' | ')}`);
    console.log(`made and thrown away twice (geometries, textures, programs): ${left.counts.join(' | ')}`);
  }

  if (has('--time') || checks) {
    // What one frame takes with him breathing and the camera going round, the card waited for; with the hair, and without it.
    for (const [level, size, ratio] of [['full', [1280, 800], 1], ['full', [1280, 800], 2], ['full', [1512, 945], 2], ['middle', [1512, 945], 1.34], ['light', [390, 844], 2]]) for (const view of [{ away: 1, turn: -35, rise: 22 }, { at: 'hair-top', cm: 9 }]) {
      // The frames take turns, so that whatever else the machine does falls on all of them alike: all of the hair, all but one layer, none.
      const cost = await page.evaluate(({ level, size, ratio, view }) => {
        const stage = window.__hair.draw({ level, size, ratio, ...view });
        const { layers, object } = stage.kinds.at(-1);
        const gl = stage.renderer.getContext();
        const pixel = new Uint8Array(4);
        const times = { all: [], cast: [], roots: [], down: [], strands: [], none: [] };
        const turns = Object.keys(times);
        for (let i = 0; i < 80 * turns.length; i++) {
          const turn = turns[i % turns.length];
          object.visible = turn !== 'none';
          for (const [name, layer] of Object.entries(layers)) layer.visible = name !== turn;
          stage.camera.turn = -35 + i * 0.08;
          stage.pose({ breath: (i % 240) / 240 });
          const from = performance.now();
          stage.frame(1 / 60);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
          if (i >= 20 * turns.length) times[turn].push(performance.now() - from);
        }
        object.visible = true;
        for (const layer of Object.values(layers)) layer.visible = true;
        return Object.fromEntries(turns.map((turn) => [turn, times[turn].sort((a, b) => a - b)[times[turn].length >> 1]]));
      }, { level, size, ratio, view });
      if (checks && !view.at && ratio !== 1 && size[0] !== 1280) assert.ok(cost.all - cost.none <= BUDGET[level], `${level}: the hair takes ${(cost.all - cost.none).toFixed(1)} ms a frame, and has ${BUDGET[level]}`);
      console.log(`${level} ${size.join('x')} at ${ratio}x, ${view.at ? 'close' : 'all of him'}: ${cost.all.toFixed(1)} ms a frame, ${(cost.all - cost.none).toFixed(1)} of it the hair (${['cast', 'roots', 'down', 'strands'].map((name) => `${name} ${(cost.all - cost[name]).toFixed(1)}`).join(', ')})`);
    }
  }
} finally {
  await game.close();
}
