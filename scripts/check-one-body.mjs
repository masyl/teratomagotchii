#!/usr/bin/env bun
/**
 * Gotchii of the pixel 3D from the shared body (docs/BODY.md part 7.7). First without a browser, for every recipe there is: the pose of a whole mesh, his shape under the
 * names of shape.js, the way there and back, the mouth, the milliseconds. Then in the game (not with --logic): he is drawn, touched, cared for.
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SHAPES } from '../src/body/first/index.js';
import { applyPose, createBody, poseAll, poseNumbers } from '../src/body/index.js';
import { fitSkin, holdSkin, makeSkin, mouthsOf, normalsOf } from '../src/gotchii/shared/make.js';
import { createHair } from '../src/gotchii/hair.js';
import { createSharedHair } from '../src/gotchii/shared/hair.js';
import { HAIRS } from '../src/gotchii/model.js';
import { createSharedShape } from '../src/gotchii/shared/shape.js';
import { createSharedSkin } from '../src/gotchii/shared/skin.js';
import { createCarrier, createStrands, hold } from '../src/gotchii/shared/strands.js';
import { direction, makeAnchor, naturalRadius } from '../src/gotchii/shape.js';
import { websOf } from '../src/body/web.js';
import { launch } from './lib/harness.mjs';

let count = 0;
async function check(name, fn) {
  try {
    const note = await fn();
    count += 1;
    console.log(`ok  ${name}${note ? `  ${note}` : ''}`);
  } catch (err) {
    process.exitCode = 1;
    console.error(`FAIL  ${name}\n${err.stack}`);
  }
}
const all = (fn) => Object.entries(SHAPES).map(([name, recipe]) => `${name} ${fn(recipe, name)}`).join(', ');
const time = (fn, times = 40) => {
  const each = Array.from({ length: times }, () => {
    const start = performance.now();
    fn();
    return performance.now() - start;
  }).sort((a, b) => a - b);
  return each[times >> 1];
};
const PLACES = [[-50, 60], [0, 85], [90, 20], [-110, 10], [170, 40], [55, -20], [10, -8]].map(([a, e]) => direction(a, e));
const kinds = {
  'at rest': (s) => s.update(1 / 60, true),
  squashed: (s) => { Object.assign(s.goal, { tall: 0.8, wide: 1.1, leanX: 0.12 }); for (let i = 0; i < 90; i++) s.update(1 / 60, true); },
  'pressed by a finger': (s) => { for (let i = 0; i < 20; i++) { s.dent(direction(30, 40), { dent: 2.9, width: 0.17, hold: 0.12 }); s.update(1 / 60, true); } },
  held: (s) => { Object.assign(s.goal, { tall: 1.07, wide: 0.8 }); s.floor = -Infinity; for (let i = 0; i < 90; i++) s.update(1 / 60, false); },
};

await check('the pose of a whole mesh is that of one spot, and its normals are those of the posed skin', () => {
  const body = createBody(SHAPES.round);
  const mesh = body.mesh({ ...websOf(30000, body.caps), thickness: false });
  const spot = body.at([20, 30], 1e-6);
  const numbers = poseNumbers({ tall: 0.86, wide: 1.1, leanX: 0.15, leanZ: -0.1, dents: [{ at: spot.position, normal: spot.normal, deep: 1.3, wide: 2.8 }] }, body.box.most[1]);
  const [to, toNormals, into] = [new Float32Array(mesh.count * 3), new Float32Array(mesh.count * 3), new Float32Array(mesh.count)];
  const normals = normalsOf(mesh.position, mesh.index);
  poseAll({ from: mesh.position, normals, to, toNormals, into, count: mesh.count }, numbers);
  let far = 0;
  for (let i = 0; i < mesh.count; i++) {
    const p = applyPose([...mesh.position.subarray(i * 3, i * 3 + 3)], numbers);
    far = Math.max(far, Math.hypot(...p.map((x, k) => x - to[i * 3 + k])));
  }
  assert.ok(far < 1e-3, `${far} cm`);
  const real = normalsOf(to, mesh.index);
  let [same, seen] = [0, 0];
  // (A spot under a patch is in no triangle, and has no normal.)
  for (let i = 0; i < mesh.count; i++) if (normals[i * 3] || normals[i * 3 + 1] || normals[i * 3 + 2]) seen++, same += real[i * 3] * toNormals[i * 3] + real[i * 3 + 1] * toNormals[i * 3 + 1] + real[i * 3 + 2] * toNormals[i * 3 + 2] > 0.97 ? 1 : 0;
  assert.ok(seen > 0.9 * mesh.count && same / seen > 0.97, `${same / seen} of the normals`);
  assert.ok(Math.max(...into) > 0.9);
});

await check('any recipe, lying, squashed, pressed, held: a spot of him, the way back to its place, a ray to it', () => all((recipe, name) => {
  const body = createBody(recipe);
  let [worst, off] = [0, 0];
  for (const [how, does] of Object.entries(kinds)) {
    const shape = createSharedShape(body);
    shape.floor = -6;
    does(shape);
    for (const dir of PLACES) {
      const { position } = shape.surface(makeAnchor(dir));
      assert.ok([position.x, position.y, position.z].every(Number.isFinite), `${name} ${how}: ${position.toArray()}`);
      if (position.y < -5) continue; // where he lies on the table all places are nearly one
      const back = shape.relax(position.clone());
      const angle = back.clone().normalize().angleTo(dir) * 7;
      worst = Math.max(worst, angle);
      assert.ok(angle < 0.05, `${name} ${how}: ${angle} cm beside its place ${dir.toArray()}`);
      assert.ok(Math.abs(back.length() - naturalRadius(dir)) < 0.05, `${name} ${how}: ${back.length()} from his middle, not ${naturalRadius(dir)}`);
      const again = shape.deform(back);
      assert.ok(again.distanceTo(position) < 0.05, `${name} ${how}: ${again.distanceTo(position)} off after the way back`);
      const eye = position.clone().multiplyScalar(4);
      const met = shape.meet(new THREE.Ray(eye, position.clone().sub(eye).normalize()), new THREE.Vector3());
      const beside = met.clone().sub(eye).cross(position.clone().sub(eye).normalize()).length();
      off = Math.max(off, beside);
      assert.ok(beside < 0.05 && met.distanceTo(eye) < position.distanceTo(eye) + 0.05, `${name} ${how}: a ray meets him ${met.distanceTo(position)} cm from there`);
    }
    // Beside him: some spot of his edge.
    const met = shape.meet(new THREE.Ray(new THREE.Vector3(14, 0, 60), new THREE.Vector3(0, 0, -1)), new THREE.Vector3());
    assert.ok(met.length() < 13 && met.x > 3, `${name} ${how}: ${met.toArray()}`);
  }
  // A hand that goes off him to the side stays at his edge there: no leap to another height of him.
  const shape = createSharedShape(body);
  const eye = new THREE.Vector3(0, 22, 44);
  let last = null;
  for (let x = 4; x < 12; x += 0.4) {
    const met = shape.meet(new THREE.Ray(eye, new THREE.Vector3(x, -2.3, 6).sub(eye).normalize()), new THREE.Vector3());
    assert.ok(!last || met.distanceTo(last) < 3, `${name}: from ${last?.toArray()} to ${met.toArray()}`);
    last = met;
  }
  assert.ok(!shape.met && shape.size.reach >= 7, `${name}: ${shape.size.reach}`);
  return `${(worst * 10).toFixed(2)} mm`;
}));

await check('a mouth opens and shuts, nothing beside it moves; held he is round below', () => all((recipe, name) => {
  const made = makeSkin({ recipe, triangles: 6000 });
  for (const mouth of made.mouths) {
    const all = mouth.spots.length * 3;
    assert.ok(mouth.position.subarray(0, all).every((x) => Math.abs(x) < 1e-3), `${name}: as he is, it is moved`);
    assert.ok(Math.max(...mouth.position.subarray(all * 5).map(Math.abs)) > 0.3, `${name}: it does not open`);
  }
  let [low, held] = [Infinity, Infinity];
  for (let i = 1; i < made.held.length; i += 3) [low, held] = [Math.min(low, made.mesh.position[i]), Math.min(held, made.held[i])];
  assert.ok(low > -0.1 && held < -0.2 && held > -4, `${name}: ${low}, held ${held}`);
  return made.mouths.length;
}));

await check('another shape on the same triangles: as one that is made anew, his mouths and his hair too', () => all((recipe, name) => {
  const triangles = 12000;
  const next = { ...recipe, flesh: { ...recipe.flesh, sag: (recipe.flesh?.sag ?? 1) - 0.3 }, parts: recipe.parts.map((part) => (part.kind === 'mouth' ? { ...part, at: [part.at[0] + 6, part.at[1]] } : part)) };
  const made = makeSkin({ recipe, triangles });
  const before = createBody(recipe, { measured: made.measured });
  const start = performance.now();
  const body = createBody(next, { like: before });
  fitSkin(made, body);
  const took = performance.now() - start;
  holdSkin(made, body);
  const anew = makeSkin({ recipe: next, triangles });
  let far = 0;
  for (let i = 0; i < made.mesh.web.spots * 3; i++) far = Math.max(far, Math.abs(made.mesh.position[i] - anew.mesh.position[i]), Math.abs(made.held[i] - anew.held[i]));
  assert.ok(far < 0.01, `${name}: ${far} cm`);
  assert.equal(mouthsOf(made, body).length, anew.mouths.length);

  // A lock laid on the one before, carried, beside the same lock laid on this one.
  const lockOn = (on) => createStrands(on, { eyes: [], nodes: 6 }).lay({ root: direction(-50, 60).toArray(), name: 'x', wide: 0.5, length: 2, long: 1 }, { comb: [0, -1, 0], from: direction(-50, 65).toArray(), style: null, count: 5, isBare: () => false });
  const [lock, real] = [lockOn(before), lockOn(body)];
  const carry = createCarrier(body);
  let off = 0;
  lock.forEach((one, s) => {
    carry(one);
    for (const line of Object.values(one.lines)) hold(line);
    for (const part of ['on', 'off', 'held']) one.lines.dry[part].forEach((v, i) => (off = Math.max(off, Math.abs(v - real[s].lines.dry[part][i]))));
  });
  assert.ok(off < 0.25, `${name}: hair ${off} cm`);
  return `${(far * 10).toFixed(3)} mm, hair ${(off * 10).toFixed(1)} mm, ${took.toFixed(0)} ms`;
}));

await check('milliseconds', () => {
  const says = [];
  for (const triangles of [4000, 12000, 30000]) {
    const start = performance.now();
    const made = makeSkin({ recipe: SHAPES.round, triangles });
    const making = performance.now() - start;
    const body = createBody(SHAPES.round);
    const shape = createSharedShape(body);
    const skin = createSharedSkin(shape, body, made, { plain: 0.62 });
    const tones = { lip: new THREE.Color('#a05060') };
    const frame = time(() => { shape.dent(direction(30, 40), { dent: 2, width: 0.1, hold: 1 }); shape.update(1 / 60, true); skin.update(tones); });
    const locks = Array.from({ length: 180 }, (_, i) => makeAnchor(direction(i * 7, 20 + (i % 50))));
    for (const lock of locks) shape.surface(lock);
    const hairs = time(() => locks.forEach((lock) => shape.surface(lock)));
    says.push(`${triangles}: made in ${making.toFixed(0)}, ${made.mesh.count} spots, a frame ${frame.toFixed(2)}, 180 roots ${hairs.toFixed(2)}`);
    assert.ok(frame < 12, `${frame} ms a frame`);
  }
  const shape = createSharedShape(createBody(SHAPES.round));
  const [ray, point] = [new THREE.Ray(new THREE.Vector3(3, 20, 40), new THREE.Vector3(0, -0.45, -0.9).normalize()), new THREE.Vector3()];
  return `${says.join('; ')}; a ray ${time(() => shape.meet(ray, point)).toFixed(2)}`;
});
await check('his hair on any recipe: the strands of every lock, none in him; one that is cut leaves the others as they are; milliseconds', () => all((recipe, name) => {
  const body = createBody(recipe);
  const shape = createSharedShape(body);
  shape.update(1 / 60, true);
  const tones = { hair: new THREE.Color('#4a2f2b'), matted: new THREE.Color('#2a2417') };
  const start = performance.now();
  const hair = createHair(shape, tones, (what) => createSharedHair(shape, body, HAIRS.medium, what));
  let now = 0;
  const how = { tangle: 0, wet: 0, sway: new THREE.Vector3(), wind: new THREE.Vector3(), covered: 0, visible: true };
  const draw = (more) => hair.update({ ...how, time: (now += 1 / 60), ...more });
  draw();
  const first = performance.now() - start;
  const { position } = hair.mesh.geometry.attributes;
  const used = () => hair.mesh.geometry.drawRange.count / 3;
  const corners = 5 * 3 + 1;
  /** Under the skin, cm: the worst of the tips. */
  const deepest = () => {
    let worst = 0;
    const p = new THREE.Vector3();
    for (let s = 0; s < used() / 27; s++) {
      const far = shape.relax(p.fromBufferAttribute(position, s * corners + corners - 1)).length() - naturalRadius(p.clone().normalize());
      worst = Math.max(worst, -far);
    }
    return worst;
  };
  const dry = deepest();
  assert.ok(used() > 5000 && used() < 10000, `${name}: ${used()} triangles`);
  for (let i = 0; i < 90; i++) draw({ tangle: 1 });
  const mad = deepest();
  for (let i = 0; i < 90; i++) draw({ wet: 1 });
  const wet = deepest();
  assert.ok(Math.max(dry, mad, wet) < 0.35, `${name}: ${dry}, tangled ${mad}, wet ${wet} cm under his skin`);
  for (let i = 0; i < 200; i++) draw();
  const before = Float32Array.from(position.array);
  assert.ok(hair.trim(hair.patches.patches[1].dir) > 0);
  for (let i = 0; i < 60; i++) draw();
  let moved = 0;
  const same = 15 * 9 * corners * 3;
  for (let i = 0; i < same; i++) moved = Math.max(moved, Math.abs(position.array[i] - before[i]));
  assert.ok(moved < 0.05, `${name}: the hair on his head moved by ${moved} cm when his side was cut`);
  hair.patches.setAll(3);
  for (let i = 0; i < 60; i++) draw();
  const frame = time(() => draw());
  assert.ok(position.array.every(Number.isFinite), `${name}: not numbers`);
  hair.patches.bare(new THREE.Vector3(0, 1, 0), 180);
  draw();
  assert.equal(used(), 0);
  return `${dry.toFixed(2)}/${mad.toFixed(2)}/${wet.toFixed(2)} cm, made in ${first.toFixed(0)} ms, a frame ${frame.toFixed(2)}`;
}));
console.log(`${count} checks of numbers passed`);
if (process.argv.includes('--logic')) process.exit();

/** What is done to him, in the page. */
const install = (game) => {
  const it = game.interactables.get('gotchii');
  const at = (x, y, z) => {
    const c = game.gotchii.center();
    return c.clone().set(c.x + x, c.y + y, c.z + z);
  };
  window.__one = { it, at, frames: (n, fn) => { for (let i = 0; i < n; i++) { fn?.(); game.time.advance(1 / 60); } } };
  game.time.advance(1);
};

const g = await launch({ query: 'body=shared' });
try {
  await g.game(install);
  await check('chosen by the address, he is drawn from the shared body', async () => {
    const { isShared, triangles } = await g.game((game) => ({ isShared: game.gotchii.isShared, triangles: game.gotchii.triangles }));
    assert.ok(isShared && triangles > 14000 && triangles < 26000, `${triangles}`);
    return `${triangles} triangles`;
  });
  await check('a click pokes him; a finger goes in, and his skin comes back slowly, not all the way', async () => {
    const felt = await g.game((game) => {
      const heard = [];
      game.events.on('felt', ({ how }) => heard.push(how));
      const { x, y } = game.debug.screenOf(window.__one.at(3, 4, 4).toArray());
      game.debug.pointer('move', x, y);
      game.time.advance(0.6);
      game.debug.pointer('down', x, y);
      game.time.advance(0.08);
      game.debug.pointer('up', x, y);
      game.time.advance(0.4);
      return heard;
    });
    assert.ok(felt.includes('poke'), felt.join());
    const [rest, pressed, soon, later] = await g.game((game) => {
      const { it, at, frames } = window.__one;
      frames(400);
      const spot = game.gotchii.placeAt(at(4, 3, 5));
      const far = () => game.gotchii.skinAt(spot).distanceTo(game.gotchii.center());
      const out = [far()];
      const point = game.gotchii.skinAt(spot);
      frames(90, () => it.onPress({ point, dt: 1 / 60 }));
      out.push(far());
      frames(70);
      out.push(far());
      frames(600);
      return [...out, far()];
    });
    assert.ok(rest - pressed > 0.8 && rest - soon > 0.1 && Math.abs(later - rest) < 0.2, [rest, pressed, soon, later].join());
    return [rest, pressed, soon, later].map((x) => x.toFixed(2)).join(' → ');
  });
  await check('a marker draws on him, a sponge takes it off, and the saved drawing is that of the other model too', async () => {
    const [drawn, less, there] = await g.game(async (game) => {
      const { at } = window.__one;
      game.gotchii.applyCare({ kind: 'draw', from: at(-2, -2, 7), point: at(2, -2, 7), colour: 2 });
      const all = game.gotchii.ink;
      game.gotchii.applyCare({ kind: 'wash', amount: 0.1, point: at(2, -2, 7) });
      game.time.advance(0.2);
      const left = game.gotchii.ink;
      await game.store.save();
      return [all, left, null];
    });
    assert.ok(drawn > 5 && less < drawn, `${drawn}, ${less}`);
    return `${drawn.toFixed(1)} → ${less.toFixed(1)}${there ?? ''}`;
  });
  await check('fed he opens his mouth and chews; inside out and back', async () => {
    const [shut, open, inside, back] = await g.game((game) => {
      const { frames } = window.__one;
      const mouth = () => game.model.shape.mouth;
      game.gotchii.setCare({ hunger: 0 });
      frames(60);
      const out = [mouth()];
      game.gotchii.eat({});
      let most = 0;
      frames(40, () => (most = Math.max(most, mouth())));
      out.push(most);
      game.gotchii.flip(true);
      frames(200);
      out.push(game.gotchii.asleep);
      game.gotchii.flip(false);
      frames(200);
      return [...out, !game.gotchii.flipped];
    });
    assert.ok(shut < 0.1 && open > 0.4 && inside && back, `${shut} ${open} ${inside} ${back}`);
  });
  await check('inside out he is the shared body too: smooth, and he gives way there as well', async () => {
    await g.page.waitForFunction(() => { let is = false; window.__one.it.object3D.traverse((o) => (is ||= o.name === 'lining')); return is; });
    const [triangles, rest, pressed, later] = await g.game((game) => {
      const { it, at, frames } = window.__one;
      game.gotchii.flip(true);
      frames(500);
      const spot = game.gotchii.placeAt(at(4, 3, 5));
      const far = () => game.gotchii.skinAt(spot).distanceTo(game.gotchii.center());
      const out = [game.gotchii.triangles, far()];
      const point = game.gotchii.skinAt(spot);
      frames(90, () => it.onPress({ point, dt: 1 / 60 }));
      out.push(far());
      frames(700);
      out.push(far());
      game.gotchii.flip(false);
      frames(200);
      return out;
    });
    assert.ok(triangles >= 12000 && triangles < 13500 && rest - pressed > 0.5 && Math.abs(later - rest) < 0.2, [triangles, rest, pressed, later].join());
    return [rest, pressed, later].map((x) => x.toFixed(2)).join(' → ');
  });
  await check('another body while one looks: in the next picture, with the same triangles; another shape inside out; and the one before again', async () => {
    const said = await g.game(async (game, { slumps, rises }) => {
      const { frames } = window.__one;
      const { shape } = game.model;
      const out = {};
      const give = async (recipe, by = 'use') => {
        await game.link.control('body', by === 'use' ? { recipe, name: null } : by);
        const start = performance.now();
        frames(1);
        return Math.round(performance.now() - start);
      };
      const skin = () => { let mesh; window.__one.it.object3D.traverse((o) => { if (o.name === 'skin') mesh = o; }); return mesh; };
      out.other = await give(slumps);
      const position = skin().geometry.attributes.position;
      out.top = shape.size.top;
      out.ms = [];
      for (let i = 1; i <= 8; i++) out.ms.push(await give({ ...slumps, flesh: { ...slumps.flesh, sag: 1 + i * 0.1 }, parts: slumps.parts.map((part) => (part.kind === 'eye' ? { ...part, size: part.size * (1 + i * 0.01) } : part)) }));
      out.isSame = skin().geometry.attributes.position === position;
      out.lower = shape.size.top;
      game.gotchii.flip(true);
      frames(240);
      out.inside = await give({ ...rises });
      frames(60);
      game.gotchii.flip(false);
      frames(240);
      out.tall = shape.size.top;
      await give(null, 'back');
      frames(60);
      out.back = shape.size.top;
      out.errors = game.debug.errors;
      return out;
    }, SHAPES);
    assert.ok(said.isSame && Math.abs(said.lower - said.top) > 0.2 && said.tall > said.top + 1 && Math.abs(said.back - said.lower) < 0.01, JSON.stringify(said));
    assert.deepEqual(said.errors, []);
    return JSON.stringify(said);
  });
  await check('the menu: how many triangles; a coarser one, and the other model, each after the page is loaded again', async () => {
    const press = (name) => g.page.click(`[data-ui="${name}"]`);
    const now = async () => {
      await g.page.waitForFunction(() => window.__game?.ready);
      await g.ready();
      return g.game((game) => ({ isShared: Boolean(game.gotchii.isShared), triangles: game.gotchii.triangles, ink: game.gotchii.ink }));
    };
    const choose = async (name) => {
      await press('render');
      await g.game((game) => game.time.advance(0.1));
      const says = await g.page.textContent('[data-ui="render-menu"]');
      await Promise.all([g.page.waitForEvent('load'), press(name)]);
      return says;
    };
    const says = await choose('render-detail-low');
    assert.match(says, /He has \d\d,\d\d\d triangles/);
    const low = await now();
    assert.ok(low.isShared && low.triangles < 13000, JSON.stringify(low));
    await choose('render-body-own');
    const own = await now();
    assert.ok(!own.isShared && own.triangles < 9000 && Math.abs(own.ink - low.ink) < 0.1 && own.ink > 1, JSON.stringify([low, own]));
    return `${low.triangles}, as before ${own.triangles}`;
  });
  await check('another recipe: fed at a mouth low on his side, washed at his widest, brushed on his hair', async () => {
    const told = [];
    for (const name of ['slumps', 'rises', 'spreads']) {
      // The first is the one that the game has; the others are asked for by the address, which goes before it.
      const isOfGame = name === 'slumps';
      if (isOfGame) await g.game(async (game, recipe) => {
        game.controls.drop('all');
        await game.link.control('body', { recipe, name: null });
        await game.store.save();
      }, SHAPES[name]);
      const { origin } = new URL(g.page.url());
      await g.page.goto(`${origin}/?paused=1&body=shared&mode=right&footsteps=0${isOfGame ? '' : `&first=${name}`}`);
      await g.ready();
      const s = await g.game((game) => {
        const { debug, time, gotchii, objects, controls } = game;
        const tap = (to) => {
          debug.moveTo(to);
          time.advance(0.6);
          const { x, y } = debug.screenOf(to);
          debug.pointer('down', x, y);
          time.advance(0.12);
          debug.pointer('up', x, y);
          time.advance(0.8);
        };
        const rub = (at) => {
          const to = gotchii.skinAt(at).toArray();
          debug.moveTo(to);
          time.advance(0.7);
          const { x, y } = debug.screenOf(to);
          debug.pointer('down', x, y);
          for (let t = 0; t < 1.5; t += 1 / 60) (debug.pointer('move', x + 14 * Math.sin(t * 12), y + 4 * Math.cos(t * 9)), time.advance(1 / 60));
          debug.pointer('up', x, y);
          time.advance(0.3);
        };
        const least = (state, from, does) => {
          gotchii.setCare({ [state]: from });
          does();
          return +(from - gotchii.care[state]).toFixed(2);
        };
        const out = {};
        objects.reset();
        time.advance(1);
        tap('spoon');
        tap('bowl');
        out.loaded = objects.get('spoon').flags.loaded;
        out.fed = least('hunger', 0.8, () => tap(gotchii.mouthWorld().toArray()));
        controls.drop('all');
        time.advance(1);
        tap('sponge');
        tap('basin');
        out.washed = [[40, 0], [55, 20], [-30, 10]].map((at) => least('dirt', 0.8, () => rub(at)));
        controls.drop('all');
        time.advance(1);
        tap('brush');
        out.brushed = least('tangle', 0.8, () => rub([-50, 60]));
        controls.drop('all');
        return { ...out, isShared: gotchii.isShared, top: ((it) => it.crown() - it.object3D.position.y)(game.interactables.get('gotchii')), errors: debug.errors };
      });
      const { box } = createBody(SHAPES[name]);
      assert.ok(Math.abs(s.top + 6 - box.most[1]) < 1, `${name} is ${s.top + 6} high, not ${box.most[1]}`);
      assert.ok(s.isShared && s.fed > 0.15 && s.washed.every((by) => by > 0.2) && s.brushed > 0.2, `${name} ${JSON.stringify(s)}`);
      assert.deepEqual(s.errors, []);
      told.push(name);
    }
    return told.join(', ');
  });
} finally {
  await g.close();
}
console.log(`${count} checks passed`);
