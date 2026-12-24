#!/usr/bin/env bun
/**
 * The parts of the view `real` (docs/BODY.md part 8): eyes, teeth, nails, bones, things, what lies in the slit.
 *   bun scripts/check-real-parts.mjs                 the checks
 *   bun scripts/check-real-parts.mjs --time          what a frame of them costs here, ms
 *   bun scripts/check-real-parts.mjs --see <view> …  pictures, to be looked at: <body>:<part or all>:<cm across>:<aside,up>:<light>[:<seconds>[:<name>]]
 *     body: slumps rises spreads, or one of BODIES below; aside,up: degrees off straight in front of the part; light: lamp soft (the lamp, less of it) day back dark; +ebony after the light is another tone
 *     --size 1200x900  --level full  --look '{"asleep":true}'  --skin plain
 * → shots/parts-<name>.png
 */
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch } from './lib/harness.mjs';

const args = process.argv.slice(2);
const flag = (name, other) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : other);
const TONES = { porcelain: '#f3dccb', plain: '#e2c4a0', ebony: '#4a2c1e', pink: '#ff9ec4' };
/** The stage has one light, the desk at night; these are for the parts to be seen in others. */
const LIGHTS = {
  lamp: {},
  soft: { uLampColour: [1.0, 0.82, 0.6] },
  day: { uLampAt: [26, 24, 20], uLampColour: [0.95, 1.0, 1.05], uLampWide: 11, uWindowTo: [-0.6, 0.35, 0.72], uWindowColour: [0.42, 0.5, 0.6] },
  back: { uLampAt: [6, 15, -27], uLampColour: [2.6, 2.2, 1.7], uWindowColour: [0.12, 0.16, 0.24] },
  dark: { uLampColour: [0.12, 0.1, 0.08], uWindowColour: [0.16, 0.22, 0.34] },
};
/** Bodies made only for this: every part at every stage and depth. Each is the plain slumps with other parts. */
const BODIES = {};

/** Runs in the page: makes window.bench, which draws one picture after the other. */
async function bench({ BODIES, LIGHTS, TONES }) {
  const { createBody, REST } = await import('/src/body/index.js');
  const { FIRST } = await import('/src/body/first/index.js');
  const { LEVELS, createShared } = await import('/src/views/real/common.js');
  const { createStage } = await import('/src/views/real/stage.js');
  const standins = await import('/src/views/real/standins.js');
  const { createParts, withLiving } = await import('/src/views/real/parts/index.js');
  const { createProofSkin } = await import('/src/views/real/parts/proof.js');
  const LOOK = { tone: TONES.plain, dirt: 0, wet: 0, tangle: 0, flush: 0, gaze: [0, 0], asleep: false };
  window.bench = {
    open({ body: name, level = 'full', look = {}, w = 1200, h = 900, inside = false, skin = 'proof', light = 'lamp', hair = false, parts = true }) {
      const body = createBody(FIRST[name] ?? { ...FIRST.slumps, ...BODIES[name] }, { inside });
      const makers = [withLiving(skin === 'proof' ? createProofSkin : standins.createSkin), ...(parts ? [createParts] : []), ...(hair ? [withLiving(standins.createHair)] : [])];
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
  };
}

const [w, h] = flag('size', '1200x900').split('x').map(Number);
mkdirSync(new URL('../shots/', import.meta.url), { recursive: true });
const game = await launch({ view: 'told', size: [1200, 900] });
const { page } = game;
try {
  await page.evaluate(bench, { BODIES, LIGHTS, TONES });
  if (args.includes('--see')) {
    const views = args.slice(args.indexOf('--see') + 1).filter((one) => /^[\w-]+:/.test(one));
    let open = null;
    for (const view of views) {
      const [body, part = 'all', cm = '5', off = '0,0', lit = 'lamp', seconds = '0', name] = view.split(':');
      const [light, tone = 'plain'] = lit.split('+');
      const setup = { body, light, w, h, level: flag('level', 'full'), skin: flag('skin', 'proof'), inside: args.includes('--inside'), hair: args.includes('--hair'), look: { tone: TONES[tone], ...JSON.parse(flag('look', '{}')) } };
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
  }
} finally {
  await game.close();
}
