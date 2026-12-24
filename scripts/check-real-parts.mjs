#!/usr/bin/env bun
/**
 * The parts of the view `real` (docs/BODY.md part 8): eyes, teeth, nails, bones, things, what lies in the slit.
 *   bun scripts/check-real-parts.mjs                 the checks
 *   bun scripts/check-real-parts.mjs --time          what a frame of them costs here, ms
 *   bun scripts/check-real-parts.mjs --see <view> …  pictures, to be looked at: <body>:<part or all>:<cm across>:<aside,up>:<light>[:<seconds>[:<name>]]
 *     body: slumps rises spreads, or one of BODIES below; aside,up: degrees off straight in front of the part; light: lamp soft (the lamp, less of it) day back dark; +ebony after the light is another tone (porcelain, pink)
 *     --still  on a skin that was not wrapped
 *     --size 1200x900  --level full  --look '{"asleep":true}'  --skin plain, or the address of a module that has createSkin
 * → shots/parts-<name>.png
 */
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch } from './lib/harness.mjs';

const args = process.argv.slice(2);
const flag = (name, other) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : other);
const TONES = { porcelain: '#f3dccb', plain: '#e2c4a0', ebony: '#4a2c1e', pink: '#e58f98' };
/** The stage has one light, the desk at night; these are for the parts to be seen in others. */
const LIGHTS = {
  lamp: {},
  soft: { uLampColour: [1.0, 0.82, 0.6] },
  day: { uLampAt: [26, 24, 20], uLampColour: [0.95, 1.0, 1.05], uLampWide: 11, uWindowTo: [-0.6, 0.35, 0.72], uWindowColour: [0.42, 0.5, 0.6] },
  back: { uLampAt: [6, 15, -27], uLampColour: [2.6, 2.2, 1.7], uWindowColour: [0.12, 0.16, 0.24] },
  dark: { uLampColour: [0.12, 0.1, 0.08], uWindowColour: [0.16, 0.22, 0.34] },
};
/** Bodies made only for this: every part at every stage and depth. Each is the plain slumps with other parts. */
const eyeAt = (id, at, more) => ({ id, kind: 'eye', at, depth: 20, turn: 0, size: 1.1, grown: 1, open: 0.7, lid: 0.12, iris: 'blue', cloud: 0, aimX: 0, aimY: 0, ...more });
const BODIES = {
  mouths: { parts: [
    { id: 'wide', kind: 'mouth', at: [-20, 20], turn: 0, size: 1.7, open: 0.85, gape: 1.9, deep: 2.6, lip: 0.2, curve: 0.1, grown: 0.9 },
    { id: 'slit', kind: 'mouth', at: [60, 10], turn: 20, size: 1.3, open: 0.4, gape: 1, deep: 2, lip: 0.14, curve: -0.1, grown: 0.4 },
    { id: 'pore', kind: 'orifice', at: [24, 48], turn: 0, size: 0.4, open: 0.7, gape: 0.6, deep: 1, lip: 0.1, grown: 0.6 },
    { id: 'sealed', kind: 'orifice', at: [20, -16], turn: 0, size: 0.8, open: 0, gape: 0.6, deep: 1, lip: 0.1, grown: 0.6 },
  ] },
  eyes: { parts: [
    eyeAt('finished', [-45, 30]), eyeAt('bud', [5, 40], { depth: 14, grown: 0.05, open: 0.25, cloud: 0.7, iris: 'milk', lid: 0.2, size: 0.9 }),
    eyeAt('bare', [50, 30], { depth: 6, iris: 'green', grown: 0.7 }), eyeAt('outside', [95, 30], { depth: 0, iris: 'brown', size: 0.8 }), eyeAt('wide', [0, -8], { open: 1, iris: 'brown', aimX: 25, aimY: -15 }),
  ] },
  teeth: { parts: [
    { id: 'peg', kind: 'tooth', at: [-60, 25], depth: 3, size: 0.7, grown: 1, shape: 'peg' }, { id: 'molar', kind: 'tooth', at: [-20, 25], depth: 3, size: 0.8, grown: 1, shape: 'molar' },
    { id: 'shard', kind: 'tooth', at: [20, 25], depth: 3, size: 0.7, grown: 1, shape: 'shard' }, { id: 'bud', kind: 'tooth', at: [0, 0], depth: 6, size: 0.5, grown: 0.1, shape: 'molar' },
    { id: 'flat', kind: 'nail', at: [60, 25], depth: 1, size: 0.6, grown: 1, shape: 'flat' }, { id: 'young', kind: 'nail', at: [45, -5], depth: 2, size: 0.35, grown: 0.1, shape: 'flat' },
    { id: 'knob', kind: 'bone', at: [-50, -10], depth: 2, size: 0.9, grown: 1, shape: 'knob' }, { id: 'splinter', kind: 'bone', at: [95, 30], depth: 2, size: 1, grown: 0.8, shape: 'splinter' }, { id: 'rib', kind: 'bone', at: [-10, 60], depth: 3, size: 1.2, grown: 0.8, shape: 'rib' },
  ] },
  things: { parts: ['button', 'bead', 'coin', 'pea', 'marble', 'screw', 'ear', 'hat', 'nose'].map((what, i) => ({ id: what, kind: 'thing', at: [(i % 5) * 32 - 60, i < 5 ? 40 : 8], depth: what === 'hat' ? 0 : 4, size: 0.6, what, how: 'plugged' })) },
};

/** What lies near his middle: for him inside out. There is room for one. */
BODIES.innerTooth = { parts: [{ id: 'tooth', kind: 'tooth', at: [20, 25], depth: 97, size: 0.7, grown: 1, shape: 'molar' }] };
BODIES.innerEye = { parts: [eyeAt('eye', [-30, 25], { depth: 92 })] };

/** Runs in the page: makes window.bench, which draws one picture after the other. */
async function bench({ BODIES, LIGHTS, TONES, skinAt }) {
  const { createBody, REST } = await import('/src/body/index.js');
  const { FIRST } = await import('/src/body/first/index.js');
  const { LEVELS, createShared } = await import('/src/views/real/common.js');
  const { createStage } = await import('/src/views/real/stage.js');
  const standins = await import('/src/views/real/standins.js');
  const { createParts, withLiving } = await import('/src/views/real/parts/index.js');
  const { createEyeLife, createSlitLife } = await import('/src/views/real/parts/life.js');
  const THREE = await import('/@id/three');
  const { createProofSkin } = await import('/src/views/real/parts/proof.js');
  const real = skinAt ? await import(skinAt) : null;
  const LOOK = { tone: TONES.plain, dirt: 0, wet: 0, tangle: 0, flush: 0, gaze: [0, 0], asleep: false };
  window.bench = {
    open({ body: name, level = 'full', look = {}, w = 1200, h = 900, inside = false, skin = 'proof', light = 'lamp', hair = false, parts = true, wrapped = true }) {
      const body = createBody(FIRST[name] ?? { ...FIRST.slumps, ...BODIES[name] }, { inside });
      const plain = real?.createSkin ?? (skin === 'proof' ? createProofSkin : standins.createSkin);
      const makers = [wrapped ? withLiving(plain) : plain, ...(parts ? [createParts] : []), ...(hair ? [withLiving(standins.createHair)] : [])];
      const stage = createStage({ body, level: LEVELS[level], look: { ...LOOK, ...look }, makers });
      const shared = createShared();
      for (const [key, value] of Object.entries(LIGHTS[light])) stage.shared[key].value = value;
      stage.size(w, h, 2);
      stage.pose(REST);
      // Close to one part, and not only to his middle: the stage's own camera is put elsewhere just before it draws.
      const draw = stage.renderer.render.bind(stage.renderer);
      let aim = null;
      stage.renderer.render = (scene, camera) => {
        if (aim && camera.fov === 26) {
          camera.position.fromArray(aim.from);
          camera.near = Math.max(0.5, aim.away * 0.3);
          camera.lookAt(...aim.to);
          camera.updateProjectionMatrix();
          camera.updateMatrixWorld();
        }
        draw(scene, camera);
      };
      window.now = {
        stage, body, shared,
        look(id, cm, [aside, up]) {
          if (id === 'all') return void (aim = null, Object.assign(stage.camera, { turn: aside, rise: up, away: 1 }));
          const part = body.part(id);
          const [a, b] = [aside, up].map((v) => (v * Math.PI) / 180);
          const d = [0, 1, 2].map((k) => part.across[k] * Math.sin(a) * Math.cos(b) + part.up[k] * Math.sin(b) + part.out[k] * Math.cos(a) * Math.cos(b));
          const surface = part.surface ?? part.position;
          const to = part.kind === 'eye' ? part.position.map((v, k) => v + part.out[k] * part.size * 0.9) : surface;
          const away = cm / 2 / Math.tan((13 * Math.PI) / 180) / Math.max(1, w / h);
          aim = { to, away, from: to.map((v, k) => v + d[k] * away) };
        },
        pose: (pose) => void stage.pose({ ...REST, ...pose }),
        /** A dent right beside every part. */
        dents: () => body.parts.filter(({ seen }) => seen !== 'deep').slice(0, 4).map(({ surface, position, out, across }) => ({ at: (surface ?? position).map((v, a) => v + across[a] * 0.8), normal: out, deep: 0.7, wide: 1.4 })),
        /** How many spots of the picture the parts change, of a thousand. */
        changes() {
          const gl = stage.renderer.getContext();
          const read = (on) => {
            stage.kinds.at(-1).object.visible = on;
            stage.pose(REST);
            stage.frame(0);
            const all = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
            gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, all);
            return all;
          };
          const [on, off] = [read(true), read(false)];
          let many = 0;
          for (let i = 0; i < on.length; i += 4) if (Math.abs(on[i] - off[i]) + Math.abs(on[i + 1] - off[i + 1]) + Math.abs(on[i + 2] - off[i + 2]) > 24) many++;
          return { many: (many / on.length) * 4000, error: gl.getError() };
        },
        /** How many spots of a thousand of what the camera sees change in so many seconds. */
        moves(seconds, look) {
          const gl = stage.renderer.getContext();
          const read = () => {
            stage.pose(REST);
            stage.frame(0);
            const all = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
            gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, all);
            return all;
          };
          read();
          const before = read();
          for (let t = 0; t < seconds; t += 1 / 30) for (const kind of stage.kinds) kind.update(1 / 30, { ...LOOK, ...look });
          // The stage's own frame(0) says to every kind how he looks: asleep or not.
          stage.look({ ...LOOK, ...look });
          const after = read();
          let many = 0;
          for (let i = 0; i < before.length; i += 4) if (Math.abs(before[i] - after[i]) + Math.abs(before[i + 1] - after[i + 1]) + Math.abs(before[i + 2] - after[i + 2]) > 12) many++;
          return (many / before.length) * 4000;
        },
        run(seconds) { for (let t = 0; t < seconds; t += 1 / 30) for (const kind of stage.kinds) kind.update(1 / 30, { ...LOOK, ...look }); },
        picture() {
          stage.pose(REST);
          stage.frame(0);
          const error = stage.renderer.getContext().getError();
          return { error, picture: stage.renderer.domElement.toDataURL('image/png') };
        },
      };
      return stage.kinds.length;
    },
    close() {
      window.now.stage.dispose();
      const { geometries, textures } = window.now.stage.renderer.info.memory;
      window.now = null;
      return { geometries, textures };
    },
    /** What the parts themselves draw, without a stage: two bodies at once, one forgotten before the other; nothing by chance; nothing moved. */
    alone() {
      const { random } = Math;
      const scene = new THREE.Scene();
      const renderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas') });
      const camera = new THREE.PerspectiveCamera(26, 1, 1, 200);
      camera.position.set(0, 6, 40);
      const shared = createShared();
      const kinds = [];
      const told = {};
      const make = (recipe) => {
        const body = createBody(recipe);
        const parts = createParts({ body, mesh: body.mesh({ edge: 0.2 }), shared, level: LEVELS.middle, look: LOOK, seeds: {} });
        scene.add(parts.object);
        kinds.push(parts);
      };
      try {
        // three.js names its objects by chance; nobody else may.
        Math.random = () => {
          if (!new Error().stack.split('\n')[2].includes('/three/')) throw new Error('by chance');
          return random();
        };
        make(FIRST.slumps);
        make({ ...FIRST.slumps, ...BODIES.teeth });
        for (const one of kinds) one.update(0.1, LOOK);
        renderer.render(scene, camera);
        told.both = renderer.info.memory.geometries;
        scene.remove(kinds[0].object);
        kinds[0].dispose();
        kinds[1].update(0.1, { ...LOOK, tone: TONES.ebony, wet: 1, asleep: true });
        renderer.render(scene, camera);
        told.one = renderer.info.memory.geometries;
        told.moved = kinds.some(({ object }) => object.position.length() || object.quaternion.w !== 1 || object.scale.x !== 1);
        told.unculled = kinds.every(({ object }) => { let all = true; object.traverse((mesh) => { if (mesh.isMesh && mesh.frustumCulled) all = false; }); return all; });
        kinds[1].dispose();
        told.error = renderer.getContext().getError();
        told.left = { ...renderer.info.memory };
      } finally {
        Math.random = random;
        renderer.dispose();
        renderer.forceContextLoss();
      }
      return told;
    },
    /** How far the eyes, lids and slits went in so many seconds. */
    life(seconds, look) {
      const of = (name) => {
        const { seed, parts } = createBody(FIRST[name]).recipe;
        return parts.filter(({ kind }) => ['eye', 'mouth'].includes(kind)).map((part) => {
          const steps = [];
          const one = part.kind === 'eye' ? createEyeLife(part, seed) : createSlitLife(part, seed);
          for (let t = 0; t < seconds; t += 1 / 30) {
            const step = part.kind === 'eye' ? one.step(1 / 30, look, 0.6) : { part: one(1 / 30, look) };
            steps.push({ ...step, ...(step.gaze && { gaze: [...step.gaze] }) });
          }
          return { id: part.id, sealed: part.kind === 'eye' && !(part.open > 0), steps };
        });
      };
      return Object.keys(FIRST).map((name) => [name, of(name), JSON.stringify(of(name)) === JSON.stringify(of(name))]);
    },
    /** ms that the parts add to a frame, their shadow with it: the same stage with and without them, by turns, several frames at a time. */
    time({ w, h, ratio, close, rounds = 30, many = 6 }) {
      const { stage } = window.now;
      const gl = stage.renderer.getContext();
      const pixel = new Uint8Array(4);
      const parts = stage.kinds.at(-1);
      stage.size(w, h, ratio);
      window.now.look(close ? 'eye' : 'all', 4, [0, close ? 0 : 12]);
      const frames = (on) => {
        parts.object.visible = on;
        const from = performance.now();
        for (let i = 0; i < many; i++) {
          stage.pose({ ...REST, breath: i / many });
          stage.frame(1 / 60);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        }
        return (performance.now() - from) / many;
      };
      for (let i = 0; i < 3; i++) frames(true);
      const [withIt, more] = [[], []];
      for (let i = 0; i < rounds; i++) {
        const [on, off] = i % 2 ? [frames(true), frames(false)] : [frames(false), frames(true)].reverse();
        withIt.push(on);
        more.push(on - off);
      }
      const middle = (list) => list.sort((a, b) => a - b)[Math.floor(list.length / 2)];
      return { all: middle(withIt), parts: middle(more) };
    },
    close() {
      window.now.stage.dispose();
      const { geometries, textures } = window.now.stage.renderer.info.memory;
      window.now = null;
      return { geometries, textures };
    },
    /** What the parts themselves draw, without a stage: two bodies at once, one forgotten before the other; nothing by chance; nothing moved. */
    alone() {
      const { random } = Math;
      const scene = new THREE.Scene();
      const renderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas') });
      const camera = new THREE.PerspectiveCamera(26, 1, 1, 200);
      camera.position.set(0, 6, 40);
      const shared = createShared();
      const kinds = [];
      const told = {};
      const make = (recipe) => {
        const body = createBody(recipe);
        const parts = createParts({ body, mesh: body.mesh({ edge: 0.2 }), shared, level: LEVELS.middle, look: LOOK, seeds: {} });
        scene.add(parts.object);
        kinds.push(parts);
      };
      try {
        // three.js names its objects by chance; nobody else may.
        Math.random = () => {
          if (!new Error().stack.split('\n')[2].includes('/three/')) throw new Error('by chance');
          return random();
        };
        make(FIRST.slumps);
        make({ ...FIRST.slumps, ...BODIES.teeth });
        for (const one of kinds) one.update(0.1, LOOK);
        renderer.render(scene, camera);
        told.both = renderer.info.memory.geometries;
        scene.remove(kinds[0].object);
        kinds[0].dispose();
        kinds[1].update(0.1, { ...LOOK, tone: TONES.ebony, wet: 1, asleep: true });
        renderer.render(scene, camera);
        told.one = renderer.info.memory.geometries;
        told.moved = kinds.some(({ object }) => object.position.length() || object.quaternion.w !== 1 || object.scale.x !== 1);
        told.unculled = kinds.every(({ object }) => { let all = true; object.traverse((mesh) => { if (mesh.isMesh && mesh.frustumCulled) all = false; }); return all; });
        kinds[1].dispose();
        told.error = renderer.getContext().getError();
        told.left = { ...renderer.info.memory };
      } finally {
        Math.random = random;
        renderer.dispose();
        renderer.forceContextLoss();
      }
      return told;
    },
    /** How far the eyes, lids and slits went in so many seconds. */
    life(seconds, look) {
      const of = (name) => {
        const { seed, parts } = createBody(FIRST[name]).recipe;
        return parts.filter(({ kind }) => ['eye', 'mouth'].includes(kind)).map((part) => {
          const steps = [];
          const one = part.kind === 'eye' ? createEyeLife(part, seed) : createSlitLife(part, seed);
          for (let t = 0; t < seconds; t += 1 / 30) {
            const step = part.kind === 'eye' ? one.step(1 / 30, look, 0.6) : { part: one(1 / 30, look) };
            steps.push({ ...step, ...(step.gaze && { gaze: [...step.gaze] }) });
          }
          return { id: part.id, sealed: part.kind === 'eye' && !(part.open > 0), steps };
        });
      };
      return Object.keys(FIRST).map((name) => [name, of(name), JSON.stringify(of(name)) === JSON.stringify(of(name))]);
    },
    /** ms that the parts add to a frame: the same stage with and without them, by turns. */
    time({ w, h, ratio, away, rounds = 60 }) {
      const { stage } = window.now;
      const gl = stage.renderer.getContext();
      const pixel = new Uint8Array(4);
      const parts = stage.kinds.at(-1);
      stage.size(w, h, ratio);
      Object.assign(stage.camera, { turn: 0, rise: 12, away });
      const frame = (on) => {
        parts.object.visible = on;
        const from = performance.now();
        stage.frame(1 / 60);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        return performance.now() - from;
      };
      for (let i = 0; i < 10; i++) frame(true);
      const [withIt, without] = [[], []];
      for (let i = 0; i < rounds; i++) {
        withIt.push(frame(true));
        without.push(frame(false));
      }
      const middle = (list) => list.sort((a, b) => a - b)[Math.floor(list.length / 2)];
      const from = performance.now();
      for (let i = 0; i < 600; i++) parts.update(1 / 60, LOOK);
      return { all: middle(withIt), parts: middle(withIt) - middle(without), update: (performance.now() - from) / 600 };
    },
  };
}

const [w, h] = flag('size', '1200x900').split('x').map(Number);
mkdirSync(new URL('../shots/', import.meta.url), { recursive: true });
const game = await launch({ view: 'told', size: [1200, 900] });
const { page } = game;
try {
  await page.evaluate(bench, { BODIES, LIGHTS, TONES, skinAt: flag('skin', '').startsWith('/') ? flag('skin') : null });
  if (args.includes('--see')) {
    const views = args.slice(args.indexOf('--see') + 1).filter((one) => /^[\w-]+:/.test(one));
    let open = null;
    for (const view of views) {
      const [body, part = 'all', cm = '5', off = '0,0', lit = 'lamp', seconds = '0', name] = view.split(':');
      const [light, tone = 'plain'] = lit.split('+');
      const setup = { body, light, w, h, level: flag('level', 'full'), skin: flag('skin', 'proof'), inside: args.includes('--inside'), wrapped: !args.includes('--still'), hair: args.includes('--hair'), look: { tone: TONES[tone], ...JSON.parse(flag('look', '{}')) } };
      const key = JSON.stringify([setup, seconds]);
      if (open !== key) {
        if (open) await page.evaluate(() => window.bench.close());
        await page.evaluate((setup) => window.bench.open(setup), setup);
        if (Number(seconds)) await page.evaluate((s) => window.now.run(s), Number(seconds));
        open = key;
      }
      const { error, picture } = await page.evaluate(([part, cm, off]) => (window.now.look(part, cm, off), window.now.picture()), [part, Number(cm), off.split(',').map(Number)]);
      assert.equal(error, 0, 'a WebGL error');
      const file = `shots/parts-${name ?? [body, part, light, tone === 'plain' ? '' : tone].filter(Boolean).join('-')}.png`;
      writeFileSync(new URL(`../${file}`, import.meta.url), Buffer.from(picture.split(',')[1], 'base64'));
      console.log(file);
    }
  } else if (args.includes('--time')) {
    const sizes = [['full', 1280, 800, 1], ['full', 1280, 800, 2], ['middle', 1280, 800, 2], ['light', 1280, 800, 2]];
    for (const body of ['slumps', 'rises', 'spreads']) for (const [level, w, h, ratio] of sizes) for (const close of [false, true]) {
      await page.evaluate((setup) => window.bench.open(setup), { body, level, w, h });
      const { all, parts } = await page.evaluate((how) => window.bench.time(how), { w, h, ratio, close });
      await page.evaluate(() => window.bench.close());
      console.log(`${body}, ${level}, ${w} × ${h} at ${ratio}×, ${close ? 'his eye across the picture' : 'all of him'}: the parts ${parts.toFixed(2)} ms of ${all.toFixed(1)} ms`);
    }
  } else {
    const open = (setup) => page.evaluate((setup) => void window.bench.open(setup), { w: 600, h: 450, ...setup });
    const close = async (what) => assert.deepEqual(await page.evaluate(() => window.bench.close()), { geometries: 0, textures: 0 }, `${what}: something stays on the card`);

    // Every body, both sides out, every level, tones of skin, wet, asleep: no fault, and the parts are seen.
    const FIRST = ['slumps', 'rises', 'spreads'];
    const cases = [
      ...[...FIRST, ...Object.keys(BODIES).filter((name) => !name.startsWith('inner'))].map((body) => ({ body })), ...[...FIRST, 'innerTooth', 'innerEye'].map((body) => ({ body, inside: true })),
      ...['middle', 'light'].flatMap((level) => FIRST.map((body) => ({ body, level }))), { body: 'teeth', level: 'light' }, { body: 'eyes', level: 'light' },
      ...['porcelain', 'ebony', 'pink'].map((tone) => ({ body: 'spreads', look: { tone: TONES[tone], wet: 1, flush: 1, dirt: 1 } })), { body: 'rises', look: { asleep: true } },
    ];
    for (const one of cases) {
      const what = JSON.stringify(one);
      await open(one);
      const { many, error } = await page.evaluate(() => window.now.changes());
      assert.equal(error, 0, `${what}: a WebGL error`);
      // Inside out, what is under the skin of the three is out of sight.
      if (!one.inside || one.body.startsWith('inner')) assert(many > 0.4, `${what}: the parts change ${many.toFixed(2)} of a thousand spots of the picture`);
      const after = await page.evaluate(() => {
        window.now.run(1);
        window.now.pose({ breath: 1, tall: 0.86, wide: 1.07, leanX: 0.1, dents: window.now.dents() });
        window.now.stage.frame(1 / 60);
        return window.now.stage.renderer.getContext().getError();
      });
      assert.equal(after, 0, `${what}: a WebGL error in a pose`);
      await close(what);
    }
    console.log(`ok   ${cases.length} bodies, sides, levels and looks: drawn, posed and forgotten`);

    // On the picture: lids shut, the sealed ball rolls under the skin; on a skin that does not live, the lids and the eye behind them stay.
    for (const body of FIRST) {
      const seen = async (part, seconds, look, wrapped = true) => {
        await open({ body, light: 'day', wrapped });
        await page.evaluate((part) => window.now.look(part, 5, [0, 0]), part);
        const many = await page.evaluate(([seconds, look]) => window.now.moves(seconds, look), [seconds, look]);
        await close(`${body}/${part}`);
        return many;
      };
      const [lids, still] = [await seen('eye', 8, { asleep: true }), await seen('eye', 8, { asleep: true }, false)];
      const rolls = [];
      for (const seconds of [3, 6, 9, 12]) rolls.push(await seen('bulge', seconds, {}));
      assert(lids > 60, `${body}: shut lids change ${lids.toFixed(1)} of a thousand spots`);
      assert(still < lids / 3, `${body}: on a skin that does not live, sleep changes ${still.toFixed(1)}`);
      const ball = Math.max(...rolls);
      assert(ball > 3, `${body}: the sealed eye changes ${ball.toFixed(1)}`);
      console.log(`ok   ${body}: lids ${lids.toFixed(0)}, on a skin that does not live ${still.toFixed(0)}, the sealed eye ${rolls.map((v) => v.toFixed(0)).join(', ')} of a thousand spots`);
    }

    const alone = await page.evaluate(() => window.bench.alone());
    assert(alone.both > alone.one && alone.one > 0, 'the second body does not outlive the first');
    assert.equal(alone.error, 0, 'a WebGL error with two at once');
    assert.equal(alone.left.geometries + alone.left.textures, 0, `after both: ${JSON.stringify(alone.left)}`);
    assert(!alone.moved && alone.unculled, 'the object is moved, or a mesh is culled');
    console.log('ok   two at once, one forgotten before the other; nothing by chance');

    for (const [name, parts, same] of await page.evaluate(() => window.bench.life(90, { asleep: false, gaze: [0, 0] }))) {
      assert(same, `${name}: the same seed does something else`);
      for (const { id, sealed, steps } of parts) {
        if (steps[0].part !== undefined) {
          const all = steps.map(({ part }) => part);
          assert(Math.min(...all) >= -0.6 && Math.max(...all) <= 0.8 && Math.max(...all) - Math.min(...all) > 0.2, `${name}/${id}: the slit goes from ${Math.min(...all)} to ${Math.max(...all)}`);
          continue;
        }
        const shut = steps.map(({ shut }) => shut);
        const blinks = shut.filter((v, i) => v > 0.4 && shut[i - 1] <= 0.4).length;
        assert(sealed ? Math.max(...shut) === 0 : blinks >= 6 && blinks <= 30, `${name}/${id}: ${blinks} blinks in 90 s`);
        assert(steps.every(({ gaze }) => gaze.every((v) => Math.abs(v) <= 42)), `${name}/${id}: it looks too far aside`);
        const far = Math.max(...steps.map(({ gaze }) => gaze[0])) - Math.min(...steps.map(({ gaze }) => gaze[0]));
        assert(far > (sealed ? 8 : 2), `${name}/${id}: it moves ${far.toFixed(1)} degrees`);
      }
    }
    for (const [name, parts] of await page.evaluate(() => window.bench.life(12, { asleep: true, gaze: [0, 0] }))) for (const { id, sealed, steps } of parts) if (steps[0].shut !== undefined && !sealed) assert(steps.at(-1).shut > 0.98, `${name}/${id}: open in his sleep`);
    console.log('ok   blinks, looks, the bulge and the slit: small, uneven, and the same for the same seed');
    assert.deepEqual(game.errors ?? [], [], 'an error of the page');
  }
} finally {
  await game.close();
}
