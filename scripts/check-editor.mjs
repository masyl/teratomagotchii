#!/usr/bin/env bun
/**
 * The editor stage (docs/VIEWS.md, editor): its table against the recipe, without a page; then with a real mouse at 1280 × 800 and with a finger at 390 × 844: a slider
 * changes him, a value that cannot be is refused, undo, a name, a reload. → shots/editor-*.png
 *   --hand: only what a hand does on him
 *   --time: also how long it takes from a moved slider to the picture
 */
import assert from 'node:assert/strict';
import { SHAPES } from '../src/body/first/index.js';
import { askedChoice, choiceFrom, specOf } from '../src/views/real/graphics/settings.js';
import { KINDS, createBody, createMotion, prove, tidy, validate } from '../src/body/index.js';
import { addPart, addStroke, kindsToAdd, restOn, twicePart, withPart } from '../src/views/editor/edit.js';
import { CHOICES, WORDS, fleshFields, partFields, strokeFields, surfaceFields } from '../src/views/editor/fields.js';
import { STRINGS } from '../src/views/editor/strings.js';
import { dirOf } from '../src/body/globe.js';
import { launch } from './lib/harness.mjs';

async function check(name, fn) {
  const note = await fn();
  console.log(`ok  ${name}${note ? `  ${note}` : ''}`);
}

await check('the table has every field of every kind, with a name, and its ends are good ones', () => {
  assert.deepEqual(Object.keys(STRINGS.en), Object.keys(STRINGS.fr));
  let count = 0;
  for (const [kind, { more }] of Object.entries(KINDS)) {
    const { recipe, id } = addPart({ ...SHAPES.round, parts: [] }, kind);
    assert.deepEqual(validate(recipe), [], kind);
    const part = recipe.parts[0];
    const fields = partFields(part);
    for (const key of Object.keys(more)) assert(fields.some((one) => one.key === key), `${kind}.${key} has no control`);
    for (const field of fields) {
      assert(WORDS[field.name], `${field.name} has no name`);
      for (const value of field.words ?? [field.from, field.to]) {
        if (field.words) assert(CHOICES[value], value);
        assert.deepEqual(validate(withPart(recipe, id, (one) => field.set(one, value))), [], `${kind}.${field.key} ${value}`);
        assert.equal(field.get(field.set(part, value)), value);
        count++;
      }
    }
  }
  for (const what of ['pull', 'press', 'turn']) {
    const { recipe, i } = addStroke(SHAPES.round, what);
    assert.deepEqual(validate(recipe), [], what);
    for (const field of strokeFields(recipe.flesh.strokes[i])) {
      assert(WORDS[field.name], field.name);
      const value = field.from + (field.to - field.from) * 0.6;
      const to = field.get(field.set(recipe.flesh.strokes[i], value));
      assert(to === undefined || Math.abs(to - value) < 0.02, `${what} ${field.name}: ${value} is ${to}`);
    }
  }
  for (const field of fleshFields) {
    const there = field.set(SHAPES.slumps.flesh, field.to);
    assert(Math.abs(field.get(there) - field.to) < 0.02, field.name);
    assert.deepEqual(validate(tidy({ ...SHAPES.slumps, flesh: there })), [], field.name);
    if (field.name !== 'sag') assert.deepEqual(field.set(there, 0), SHAPES.slumps.flesh, 'back to nothing leaves nothing');
  }
  assert(surfaceFields.every(({ name }) => WORDS[name]));
  return `${count} values`;
});
await check('a new part of every kind has room on him, and so has a second of it', () => {
  let recipe = SHAPES.slumps;
  for (const kind of kindsToAdd) recipe = addPart(recipe, kind).recipe;
  recipe = twicePart(recipe, 'eye').recipe;
  assert.deepEqual(prove(recipe).wrong, []);
  // A third eye goes anywhere on the round one's face, his mouth in between or not.
  const [body, third] = [createBody(SHAPES.round), twicePart(SHAPES.round, 'eye-small')];
  for (const at of [[24, 10], [24, -10], [24, -20], [0, -20], [60, 0]]) {
    const next = tidy(restOn(third.recipe, third.id, dirOf(at), body, 'eye-small'));
    assert.deepEqual(prove(next).wrong, [], `an eye at ${at}`);
  }
  return `${recipe.parts.length} parts`;
});

await check('how he moves: slower, softer and more wobbly than he is, each does that; what is too much is refused', () => {
  /** Poked for a moment on top: how deep it goes, how long until nothing moves, how far he swings. */
  function poked(feel) {
    const motion = createMotion(feel);
    const id = motion.press({ at: [0, 10, 0], normal: [0, 1, 0], deep: 1 });
    let [deep, swing, seconds] = [0, 0, 0];
    for (; seconds < 60 && (seconds < 0.5 || !motion.settled); seconds += 1 / 60) {
      if (seconds >= 0.4 && seconds < 0.4 + 1 / 60) motion.release(id);
      const { dents, tall } = motion.step(1 / 60);
      deep = Math.max(deep, ...dents.map((one) => one.deep));
      swing = Math.max(swing, Math.abs(tall - 1));
    }
    return { deep, swing, seconds };
  }
  const [as, soft, slow, wobble] = [undefined, { soft: 2 }, { slow: 2 }, { wobble: 2 }].map(poked);
  assert(soft.deep > as.deep * 1.6 && slow.seconds > as.seconds * 1.5 && wobble.swing > as.swing * 1.5, JSON.stringify({ as, soft, slow, wobble }));
  assert.deepEqual(poked({}), as);
  assert.deepEqual(validate({ ...SHAPES.round, feel: { soft: 2 } }), []);
  assert.equal(validate({ ...SHAPES.round, feel: { soft: 9 } }).length, 1);
  return `settled after ${as.seconds.toFixed(1)} and ${slow.seconds.toFixed(1)} s`;
});

for (const [size, phone] of [[[1280, 800], false], [[390, 844], true]]) {
  const where = size.join('x');
  const h = await launch({ view: 'editor', query: `fast=1&fresh=1&graphics=lowest&first=slumps${phone ? '&halves=real' : ''}`, size, phone });
  const { page } = h;
  const ui = (name) => page.locator(`[data-ui="${name}"]`);
  const press = (name) => (phone ? ui(name).tap() : ui(name).click());
  const now = () => h.ttg((ttg) => {
    const { recipe, from, refused, triangles, hairs } = ttg.views[0].now;
    const { least, most } = ttg.views[0].scene.body.box;
    const { globe, position, index, count: spots } = ttg.views[0].scene.shown.mesh;
    // Of what is drawn of him: a spot that a part covers has no place of its own.
    const drawn = [...new Set(Array.from(index).filter((_, i) => { const f = i - (i % 3); return index[f] !== index[f + 1]; }))];
    const some = (list) => Array.from({ length: 200 }, (_, i) => drawn[Math.floor((i * drawn.length) / 200)] * 3).flatMap((o) => Array.from(list.subarray(o, o + 3)));
    return { recipe, from, refused, triangles, spots, hairs, high: most[1] - least[1], globe: some(globe), position: some(position) };
  });
  const settled = () => h.ttg((ttg) => ttg.views[0].settled());
  /** Drags a slider to a share of its way, in some steps. */
  async function slide(name, share, steps = 5) {
    const slider = ui(`editor-row-${name}`).locator('input[type=range]');
    await slider.scrollIntoViewIfNeeded();
    const { x, y, width, height } = await slider.boundingBox();
    const at = await slider.evaluate((one) => (one.value - one.min) / (one.max - one.min));
    const px = (k) => x + 8 + (width - 16) * k;
    await page.mouse.move(px(at), y + height / 2);
    await page.mouse.down();
    for (let i = 1; i <= steps; i++) {
      await page.mouse.move(px(at + ((share - at) * i) / steps), y + height / 2);
      await h.ttg((ttg) => ttg.views[0].scene.settled());
    }
    const during = await now();
    await page.mouse.up();
    await settled();
    return during;
  }
  /** Where a part is, px of the page; and the knob that turns it. */
  const spotOf = async (id) => {
    const { x, y, width, height } = await ui('editor-picture').boundingBox();
    const at = await h.ttg((ttg, id) => ttg.views[0].scene.where(id), id);
    return [x + at[0] * width, y + at[1] * height];
  };
  const knobOf = (name) => page.locator(`[data-ui="editor-picture"] .handles .${name} .light`).evaluate((one) => {
    const { x, y, width, height } = one.getBoundingClientRect();
    if (!width) throw new Error('not in the picture');
    return [x + width / 2, y + height / 2];
  });
  /** A finger or a mouse goes from one spot over others and lets go. */
  async function draw(spots, { steps = 4, during = null } = {}) {
    const cdp = phone ? await page.context().newCDPSession(page) : null;
    const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at[0], y: at[1] }] : [] });
    let last = spots[0];
    if (phone) await touch('touchStart', last);
    else (await page.mouse.move(...last), await page.mouse.down());
    for (const to of spots.slice(1)) {
      for (let i = 1; i <= steps; i++) {
        const at = last.map((v, a) => v + ((to[a] - v) * i) / steps);
        if (phone) await touch('touchMove', at);
        else await page.mouse.move(...at);
        // A browser hands a finger's way on with its next picture.
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        await h.ttg((ttg) => ttg.views[0].scene.settled());
      }
      last = to;
    }
    const mid = await now();
    await during?.();
    if (phone) await touch('touchEnd');
    else await page.mouse.up();
    await settled();
    return mid;
  }
  const tap = ([x, y]) => (phone ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
  const picked = () => h.ttg((ttg) => ttg.views[0].now.picked);
  const partOf = async (id) => (await now()).recipe.parts.find((one) => one.id === id);
  async function hands() {
    await check(`${where}: a part is chosen on him, taken over his skin, turned, copied and taken away`, async () => {
      const before = await now();
      const eye = await partOf('eye');
      const from = await spotOf('eye');
      await tap(from);
      await settled();
      assert.equal(await picked(), 'eye');
      assert.equal(await ui('editor-part-eye').getAttribute('aria-pressed'), 'true');
      assert(await ui('editor-row-eye.az').isVisible(), 'its rows are there');
      if (!phone) {
        await page.mouse.move(...(await spotOf('mouth')));
        await h.shot(`editor-chosen-${where}`);
      }
      const to = [from[0] - 40, from[1] - 30];
      const { drawn } = await h.ttg((ttg) => ({ drawn: ttg.views[0].scene.camera.goal.turn }));
      const during = await draw([from, to], { during: () => h.shot(`editor-held-${where}`) });
      const moved = await partOf('eye');
      assert(moved.at[0] < eye.at[0] - 5 && moved.at[1] > eye.at[1] + 3, `${eye.at} → ${moved.at}`);
      assert.deepEqual(during.recipe.parts.find(({ id }) => id === 'eye').at, moved.at, 'he follows it');
      const is = await spotOf('eye');
      assert(Math.hypot(is[0] - to[0], is[1] - to[1]) < 6, `it is under the hand: ${is} for ${to}`);
      assert.equal(await h.ttg((ttg) => ttg.views[0].scene.camera.goal.turn), drawn, 'the view stays');
      assert.equal(Number(await ui('editor-row-eye.az').locator('input[type=number]').inputValue()), Math.round(moved.at[0]), 'the panel goes along');
      await press('editor-undo');
      await settled();
      assert.deepEqual((await now()).recipe, before.recipe, 'one step back');
      // Onto another part: it stops beside it.
      await draw([await spotOf('eye'), await spotOf('mouth')]);
      const beside = (await now()).recipe;
      assert.notDeepEqual(beside.parts.find(({ id }) => id === 'eye').at, eye.at);
      assert.deepEqual(prove(beside).wrong, []);
      await press('editor-undo');
      await settled();
      const [mid, knob] = [await spotOf('eye'), await knobOf('turn')];
      const [x, y] = [knob[0] - mid[0], knob[1] - mid[1]];
      await draw([knob, [mid[0] - y, mid[1] + x]].map(([a, b]) => [a, b]));
      const { turn } = await partOf('eye');
      const by = ((((turn - (eye.turn ?? 0)) % 360) + 540) % 360) - 180;
      assert(Math.abs(by + 90) < 12, `a quarter with the clock: ${by}`);
      // Larger, and deeper in him.
      const was = await partOf('eye');
      const [corner, middle] = [await knobOf('size'), await spotOf('eye')];
      await draw([corner, corner.map((v, a) => middle[a] + (v - middle[a]) * 1.1)]);
      const { size: large } = await partOf('eye');
      assert(large > was.size * 1.05 && large < was.size * 1.15, `${was.size} → ${large} ${JSON.stringify((await now()).refused)}`);
      const low = await knobOf('depth');
      await draw([low, [low[0], low[1] + 12]]);
      const { depth } = await partOf('eye');
      assert(depth > was.depth + 2, `${was.depth} → ${depth}`);
      await h.shot(`editor-knobs-${where}`);
      for (let i = 0; i < 2; i++) await press('editor-undo');
      await settled();
      assert.deepEqual(await partOf('eye'), was);
      if (!phone) {
        const count = beside.parts.length;
        await page.keyboard.down('Alt');
        const at = await spotOf('eye');
        await draw([at, [at[0] - 90, at[1] - 20]]);
        await page.keyboard.up('Alt');
        assert.equal((await now()).recipe.parts.length, count + 1);
        assert.equal(await picked(), 'eye-1');
        await h.shot(`editor-copied-${where}`);
        await page.keyboard.press('Delete');
        await settled();
        assert.equal((await now()).recipe.parts.length, count);
        assert.equal(await picked(), null);
      }
      await ui('editor-parts').locator('summary').click();
      await press('editor-start-slumps');
      await settled();
      return `${eye.at} → ${moved.at}, turned by ${by.toFixed(0)}°, ${was.size} → ${large} cm, ${was.depth} → ${depth} % deep`;
    });
  }
  async function tools() {
    await check(`${where}: with a tool a hand pulls, presses and turns his skin, one stroke each`, async () => {
      const before = await now();
      /** Where a place of the globe is, px of the page. */
      const see = async (place) => {
        const { x, y, width, height } = await ui('editor-picture').boundingBox();
        const at = await h.ttg((ttg, place) => ttg.views[0].scene.stage.see(ttg.views[0].scene.body.at(place).position), place);
        return [x + at[0] * width, y + at[1] * height];
      };
      const strokes = async () => (await now()).recipe.flesh.strokes;
      const count = before.recipe.flesh.strokes.length;
      const far = {};
      const bare = [-2, 4];
      await press('editor-hand-pull');
      const view = await h.ttg((ttg) => ttg.views[0].scene.camera.goal.turn);
      if (!phone) {
        await page.mouse.move(...(await see(bare)));
        await page.mouse.wheel(0, 200);
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      } else await press('editor-reach-less');
      const { reach } = await h.ttg((ttg) => ttg.views[0].now.stage);
      assert(reach < 8 && reach > 5, `the hold: ${reach} cm`);
      assert.equal(await h.ttg((ttg) => ttg.views[0].scene.camera.goal.away), 1, 'and no nearer');
      for (const [what, by] of [['pull', phone ? [-16, -20] : [-40, -50]], ['press', [0, phone ? 40 : 80]], ['turn', [60, 0]]]) {
        await press(`editor-hand-${what}`);
        const from = await see(bare);
        const to = from.map((v, a) => v + by[a]);
        const during = await draw([from, to], { steps: 6, during: () => what === 'turn' || h.shot(`editor-${what}-${where}`) });
        const all = await strokes();
        const { refused } = await now();
        assert.equal(all.length, count + 1, `${what}: ${JSON.stringify(refused)}`);
        assert.equal(all.at(-1).do, what);
        assert.equal(all.at(-1).reach, reach);
        assert.deepEqual(during.recipe.flesh.strokes.at(-1), all.at(-1));
        const is = await see(bare);
        far[what] = what === 'pull' ? Math.hypot(is[0] - to[0], is[1] - to[1]) : all.at(-1).amount ?? all.at(-1).angle;
        if (what === 'turn') await h.shot(`editor-turn-${where}`);
        await press('editor-undo');
        await settled();
        assert.deepEqual((await now()).recipe, before.recipe, 'one step back');
      }
      assert(far.pull < 14 && far.press > 0.2 && far.turn < -20, JSON.stringify(far));
      assert.equal(await h.ttg((ttg) => ttg.views[0].scene.camera.goal.turn), view, 'the view stays');
      // Beside him a drag goes round him.
      const { x, y } = await ui('editor-picture').boundingBox();
      await draw([[x + 40, y + 100], [x + 90, y + 100]]);
      assert.notEqual(await h.ttg((ttg) => ttg.views[0].scene.camera.goal.turn), view);
      await page.evaluate(() => window.__ttg.views[0].scene.home());
      await press('editor-hand-none');
      await settled();
      assert.deepEqual((await now()).recipe, before.recipe);
      return JSON.stringify(far);
    });
  }
  async function halves() {
    await check(`${where}: the same one in the pixel 3D beside him: turned, taken and poked on either, each alone by a switch`, async () => {
      await press('editor-halves-both');
      await settled();
      const before = await now();
      /** Where his eye is in each half, shares of it. */
      const eyes = () => h.ttg((ttg) => [ttg.views[0].scene, ttg.views[0].pixels].map((half) => half.where('eye')));
      const together = async (what) => {
        const [a, b] = await eyes();
        const apart = Math.hypot(a[0] - b[0], a[1] - b[1]);
        assert(apart < 0.02, `${what}: ${a} and ${b}`);
        return a;
      };
      const frames = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      const first = await together('at first');
      await h.shot(`editor-both-${where}`);
      const { x, y, width, height } = await ui('editor-pixels').boundingBox();
      // Beside him: round him, in both.
      await draw([[x + 24, y + height - 60], [x + 64, y + height - 60]]);
      await frames();
      assert(Math.abs((await together('turned'))[0] - first[0]) > 0.02);
      await page.evaluate(() => window.__ttg.views[0].scene.home());
      await frames();
      await settled();
      // His eye, by the pixel half.
      const at = (share) => [x + share[0] * width, y + share[1] * height];
      const from = at((await eyes())[1]);
      if (phone) await tap(from);
      await draw([from, [from[0] - 4, from[1] + 24]], { steps: 4 });
      await settled();
      assert.equal(await picked(), 'eye');
      const moved = (await now()).recipe.parts.find(({ id }) => id === 'eye');
      const was = before.recipe.parts.find(({ id }) => id === 'eye');
      assert(moved.at[1] < was.at[1] - 4, `${was.at} → ${moved.at}`);
      await together('dragged');
      await h.shot(`editor-both-held-${where}`);
      await press('editor-undo');
      await settled();
      assert.deepEqual((await now()).recipe, before.recipe);
      // His hair in the pixel 3D is that of the recipe: another place, as long as it can be.
      const tufts = () => h.ttg((ttg) => ttg.views[0].pixels.game.gotchii.groom.told().map(({ at: [az, el], length }) => [Math.round(az), Math.round(el), length]));
      const hair = (change) => h.ttg((ttg, so) => void ttg.views[0].edit((recipe) => ({ ...recipe, parts: [...recipe.parts.filter(({ kind }) => kind !== 'hair'), so] })), change);
      await hair({ id: 'long', kind: 'hair', at: [40, 60], size: 2, length: 9, thick: 1, comb: 0 });
      await settled();
      assert.deepEqual(await tufts(), [[40, 60, 9]]);
      await press('editor-undo');
      await settled();
      assert.equal((await tufts()).length, before.recipe.parts.filter(({ kind }) => kind === 'hair').length);
      // A poke on the one goes into both.
      await tap(at([0.5, 0.62]));
      const beat = await h.ttg((ttg) => [!ttg.views[0].scene.isCalm, Math.abs(ttg.views[0].pixels.game.model.shape.tall.v) > 0.1]);
      assert.deepEqual(beat, [true, true]);
      await settled();
      const drawn = await h.ttg((ttg) => { const { pixels } = ttg.views[0]; return { triangles: pixels.triangles, size: pixels.drawnSize }; });
      assert(drawn.triangles > 3000, JSON.stringify(drawn));
      for (const [which, there] of [['pixels', [false, true]], ['real', [true, false]]]) {
        await press(`editor-halves-${which}`);
        await settled();
        assert.deepEqual([await ui('editor-picture').isVisible(), await ui('editor-pixels').isVisible()], there);
        if (which === 'pixels') await h.shot(`editor-pixels-${where}`);
      }
      await ui('editor-parts').locator('summary').click();
      return JSON.stringify(drawn);
    });
  }
  try {
    await settled();
    if (process.argv.includes('--hand')) {
      await hands();
      await tools();
      await halves();
      assert.deepEqual(await page.evaluate(() => window.__game?.debug?.errors ?? []), []);
      continue;
    }
    await check(`${where}: he is there, alone, beside the panel`, async () => {
      const [him, panel] = [await ui('editor-picture').boundingBox(), await ui('editor-panel').boundingBox()];
      assert(phone ? him.y + him.height <= panel.y + 1 && him.height > 350 : him.x + him.width <= panel.x + 1, 'the panel is beside him');
      assert.equal(await ui('editor-picture').locator('canvas').getAttribute('data-engine').then((one) => /playcanvas/i.test(one ?? '')), process.env.TTG_ENGINE === 'playcanvas');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), size[0]);
      await h.shot(`editor-${where}`);
    });
    await hands();
    await tools();
    await halves();
    await check(`${where}: a slider makes him taller, in the next picture and as fine as he is; undo and redo`, async () => {
      const before = await now();
      const during = await slide('flesh.taller', 0.85);
      // Three places of the slider: so many pictures until he is as each of them says.
      const waits = await h.ttg(async (ttg) => {
        const { scene, now: { recipe } } = ttg.views[0];
        const all = [];
        for (const sag of [1, 1.2, 1.4]) {
          const { drawn } = scene;
          scene.show({ ...recipe, flesh: { ...recipe.flesh, sag } }, { isDragged: true });
          while (scene.shown.want.recipe.flesh.sag !== sag) await new Promise(requestAnimationFrame);
          all.push(scene.drawn - drawn, scene.shown.mesh.count);
        }
        scene.show(recipe);
        return all;
      });
      assert(waits.every((v, i) => (i % 2 ? v === before.spots : v <= 2)), `${waits}`);
      await settled();
      assert.equal(during.spots, before.spots, 'he is as fine while it moves');
      assert(during.high > before.high + 1, `${before.high} → ${during.high}, ${JSON.stringify(during.recipe.flesh.strokes.at(-1))}`);
      const after = await now();
      assert(Math.abs(after.high - during.high) < 0.2);
      const flat = createBody(after.recipe).many(after.globe);
      const miss = after.position.reduce((most, v, i) => Math.max(most, Math.abs(v - flat[i])), 0);
      assert(miss < 0.01 && after.spots === before.spots, `he is where one made anew is: ${miss} cm off`);
      await h.shot(`editor-taller-${where}`);
      await press('editor-undo');
      await settled();
      assert.deepEqual((await now()).recipe, before.recipe);
      await press('editor-redo');
      await settled();
      assert.deepEqual((await now()).recipe, after.recipe);
      return `${before.high.toFixed(1)} → ${after.high.toFixed(1)} cm, ${during.triangles} and ${after.triangles} triangles, ${(miss * 10).toFixed(3)} mm`;
    });
    await check(`${where}: a part is added, moved and turned down where another one is`, async () => {
      await ui('editor-parts').locator('summary').click();
      await press('editor-add-tooth');
      await settled();
      const { recipe } = await now();
      const tooth = recipe.parts.at(-1);
      assert.equal(tooth.kind, 'tooth');
      const eye = recipe.parts.find(({ id }) => id === 'eye');
      let refusal = null;
      for (const [field, value] of [['az', eye.at[0]], ['el', eye.at[1]]]) {
        const box = ui(`editor-row-${tooth.id}.${field}`).locator('input[type=number]');
        await box.fill(String(value));
        await box.press('Enter');
        await settled();
        const { refused } = await now();
        if (refused) refusal = [refused, await ui(`editor-row-${tooth.id}.${field}`).innerText()];
      }
      assert.equal(refusal?.[0].why, 'near');
      assert.match(refusal[1], /Too close/);
      const after = await now();
      assert.notDeepEqual(after.recipe.parts.at(-1).at, eye.at);
      await h.shot(`editor-refused-${where}`);
    });
    await check(`${where}: a part that is dragged is in the next picture where one made anew has it`, async () => {
      const { waits, recipe, globe, position, inside } = await h.ttg(async (ttg) => {
        const { scene, now: { recipe, inside } } = ttg.views[0];
        const waits = [];
        const turned = (k) => ({ ...recipe, parts: recipe.parts.map((part) => (part.id === 'eye' ? { ...part, at: [part.at[0] + 5 * k, part.at[1] - 4 * k], size: part.size * (1 + 0.1 * k), open: 0.2 + 0.5 * k } : part)) });
        for (const k of [0.3, 0.6, 1]) {
          const { drawn, shown: { mesh } } = scene;
          const next = turned(k);
          scene.show(next, { isDragged: k < 1 });
          while (scene.shown.want.recipe !== next) await new Promise(requestAnimationFrame);
          waits.push([scene.drawn - drawn, scene.shown.mesh === mesh]);
        }
        await ttg.views[0].settled();
        const { globe, position, index } = scene.shown.mesh;
        const drawn = [...new Set(Array.from(index).filter((_, i) => index[i - (i % 3)] !== index[i - (i % 3) + 1]))].filter((_, i) => !(i % 7));
        const of = (list) => drawn.flatMap((i) => [list[i * 3], list[i * 3 + 1], list[i * 3 + 2]]);
        const all = { waits, recipe: scene.shown.want.recipe, globe: of(globe), position: of(position), inside };
        scene.show(recipe, { inside });
        await scene.settled();
        return all;
      });
      assert(waits.every(([pictures, isSame]) => pictures <= 2 && isSame), JSON.stringify(waits));
      const anew = createBody(recipe, { inside: Boolean(inside) }).many(globe);
      const miss = position.reduce((most, v, i) => Math.max(most, Math.abs(v - anew[i])), 0);
      assert(miss < 0.01, `${miss} cm off`);
      return `${waits.map(([pictures]) => pictures)} pictures, ${(miss * 10).toFixed(3)} mm`;
    });
    await check(`${where}: his hair gets longer, with the skin that he has`, async () => {
      await ui('editor-hair').locator('summary').click();
      await press('editor-part-hair-top');
      await settled();
      const before = await now();
      const during = await slide('hair-top.length', 0.8);
      assert.equal(during.triangles, before.triangles);
      assert((await now()).recipe.parts.find(({ id }) => id === 'hair-top').length > 6);
    });
    await check(`${where}: a name, a reload, another shape and back, and a deletion that asks`, async () => {
      await ui('editor-name').fill('Tall one');
      await press('editor-save');
      const saved = await now();
      await page.goto(page.url().replace('&fresh=1', '').replace('&first=slumps', ''));
      await h.ready();
      await settled();
      assert.deepEqual((await now()).recipe, saved.recipe, 'what is edited is there after a reload');
      assert.equal((await now()).from, 'Tall one');
      await press('editor-start-round');
      await settled();
      assert.equal((await now()).recipe.name, 'round');
      await press('editor-mine');
      await settled();
      assert.deepEqual((await now()).recipe, saved.recipe);
      await press('editor-rename');
      await ui('editor-rename-to').fill('Taller one');
      await press('editor-rename-done');
      assert.deepEqual([await ui('editor-mine').innerText(), (await now()).from], ['Taller one', 'Taller one']);
      await press('editor-rename');
      await ui('editor-rename-to').fill('Tall one');
      await press('editor-rename-done');
      if (phone) {
        await press('editor-use');
        await settled();
        assert.equal((await h.ttg((ttg) => ttg.link.state.body)).name, 'Tall one');
      } else {
        await press('editor-use');
        await h.ttg((ttg) => ttg.views[0].settled());
        assert.equal(await ui('editor-in-game').innerText(), 'Now: Tall one');
        const { version, ...body } = await h.ttg((ttg) => ttg.link.state.body);
        assert.deepEqual([body, version], [{ name: 'Tall one', recipe: saved.recipe }, 1]);
        await h.ttg((ttg) => ttg.own.store.save().then(() => null));
        const editor = page.url();
        const real = (more = '') => page.goto(`${editor.replace('view=editor', 'view=real')}${more}`).then(() => h.ready()).then(() => settled());
        const seen = () => h.ttg((ttg) => ({ first: ttg.views[0].picture.first.split(' ')[0], high: ttg.views[0].scene.body.box.most[1], hair: ttg.views[0].scene.body.recipe.parts.filter(({ kind }) => kind === 'hair').map(({ id, at, his }) => [id, at.join(), Boolean(his)]) }));
        await real();
        const his = await seen();
        assert.equal(his.first, 'mine');
        assert(his.high > 16, `${his.high} cm`);
        await h.shot(`editor-used-real-${where}`);
        await press('real-shapes-open');
        assert.deepEqual([await ui('real-mine').innerText(), await ui('real-mine').getAttribute('aria-pressed')], ['Tall one', 'true']);
        await press('real-round');
        await settled();
        assert.equal((await seen()).first, 'round');
        await press('real-shapes-open');
        await press('real-mine');
        await settled();
        // What was done to his hair is on him as well: the locks on his head are cut, his patches are where he has them.
        await h.ttg((ttg) => ttg.link.control('hair', { patches: ttg.link.state.hair.patches.map((patch) => ({ ...patch, locks: patch.locks.map(([az, el, , name]) => [az, el, 0.4, name]) })) }).then(() => null));
        await settled();
        assert.deepEqual((await seen()).hair, saved.recipe.parts.filter(({ kind }) => kind === 'hair').map(({ id, at }) => [id, at.join(), true]));
        // Shaped while he is looked at: he becomes it, with the triangles that he has.
        const isKept = await h.ttg(async (ttg, recipe) => {
          const { scene } = ttg.views[0];
          const { mesh } = scene;
          await ttg.link.control('body', { recipe, name: 'Tall one' });
          let pictures = 0;
          for (; scene.body.recipe.flesh.sag !== recipe.flesh.sag; pictures++) await new Promise(requestAnimationFrame);
          return [mesh === scene.mesh, pictures];
        }, { ...saved.recipe, flesh: { ...saved.recipe.flesh, sag: 1.1 } });
        assert(isKept[0] && isKept[1] <= 2, `${isKept}`);
        await settled();
        await h.ttg((ttg) => ttg.link.control('body', 'back').then(() => null));
        await settled();
        // Another one while he is looked at, and the one before again.
        await h.ttg((ttg, recipe) => ttg.link.control('body', { recipe, name: 'Flat' }).then(() => null), { ...SHAPES.spreads, feel: { wobble: 2 } });
        await settled();
        const flat = await seen();
        assert(flat.first === 'mine' && flat.high < his.high - 5, JSON.stringify([his.high, flat.high]));
        await h.ttg((ttg) => ttg.link.control('body', 'back').then(() => null));
        await settled();
        assert.equal((await seen()).high, his.high);
        await h.ttg((ttg) => ttg.link.control('body', 'back').then(() => null));
        await settled();
        assert.notEqual((await seen()).first, 'mine');
        await page.goto(editor);
        await h.ready();
        await settled();
        await ui('editor-use').waitFor();
      }
      await press('editor-delete');
      await press('editor-delete-yes');
      assert.equal(await ui('editor-mine').count(), 0);
    });
    if (process.argv.includes('--time') && !phone) await check('ms from a moved slider to the picture', async () => {
      const spans = await h.ttg(async (ttg) => {
        const view = ttg.views[0];
        const all = {};
        // The page's own clock: how long it stood still at the longest, ms.
        let [ticked, stood] = [performance.now(), 0];
        const { port1, port2 } = new MessageChannel();
        port1.onmessage = () => {
          const at = performance.now();
          stood = Math.max(stood, at - ticked);
          ticked = at;
          port2.postMessage(0);
        };
        port2.postMessage(0);
        const longest = () => Math.round([stood, (stood = 0)][0]);
        const say = (list) => list.sort((a, b) => a - b)[list.length >> 1];
        for (const [what, change] of Object.entries({
          flesh: (i) => (recipe) => ({ ...recipe, flesh: { ...recipe.flesh, sag: 1 + i * 0.05 } }),
          part: (i) => (recipe) => ({ ...recipe, parts: recipe.parts.map((part) => (part.id === 'eye' ? { ...part, depth: 20 + i * 0.4 } : part)) }),
          look: (i) => (recipe) => ({ ...recipe, parts: recipe.parts.map((part) => (part.id === 'eye' ? { ...part, aimX: i } : part)) }),
          hair: (i) => (recipe) => ({ ...recipe, parts: recipe.parts.map((part) => (part.id === 'hair-top' ? { ...part, length: 2 + i * 0.1 } : part)) }),
          skin: (i) => (recipe) => ({ ...recipe, surface: { ...recipe.surface, mottle: i / 20 } }),
        })) {
          const { took } = view.now;
          took.length = 0;
          longest();
          for (let i = 0; i < 12; i++) {
            view.edit(change(i), { isDragged: true });
            await view.settled();
            // Between two moves of a hand the page has its turn.
            await new Promise((go) => setTimeout(go));
          }
          const coarse = say(took);
          await new Promise((go) => setTimeout(go));
          const drag = longest();
          took.length = 0;
          view.edit(change(12));
          await view.settled();
          await new Promise((go) => setTimeout(go));
          all[what] = { drag: coarse, letGo: took.at(-1), held: { drag, letGo: longest() } };
        }
        port1.close();
        return all;
      });
      return JSON.stringify(spans);
    });
    await check(`${where}: his condition, the light, the ground, his tone, the triangles and the hairs are seen at once, and are kept`, async () => {
      await press('editor-start-slumps');
      await settled();
      /** How far the picture is from the one before, 0 … 255 on the average spot. */
      const changed = () => h.ttg((ttg) => {
        ttg.views[0].scene.time();
        const gl = document.querySelector('[data-ui="editor-picture"] canvas').getContext('webgl2');
        const now = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
        gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, now);
        const was = window.before_;
        window.before_ = now;
        return was?.length === now.length ? now.reduce((sum, v, i) => sum + Math.abs(v - was[i]), 0) / now.length : null;
      });
      const far = {};
      for (const key of ['who', 'flesh', 'parts', 'hair']) if (await ui(`editor-${key}`).evaluate((one) => one.open)) await ui(`editor-${key}`).locator('summary').click();
      await changed();
      const does = async (name, act) => {
        await act();
        await settled();
        far[name] = await changed();
        assert(far[name] > 0.02, `${name} is not seen: ${far[name]}`);
      };
      await ui('editor-mood').locator('summary').click();
      for (const key of ['hunger', 'dirt', 'tangle', 'wet']) await does(key, () => slide(`stage.${key}`, 0.9, 2));
      await does('asleep', () => press('editor-asleep'));
      await does('inside', () => press('editor-inside'));
      await h.shot(`editor-inside-${where}`);
      await does('back', () => press('editor-inside'));
      await h.shot(`editor-mood-${where}`);
      await ui('editor-mood').locator('summary').click();
      await ui('editor-feel').locator('summary').click();
      const feel = await slide('feel.soft', 0.9, 2);
      assert(feel.recipe.feel.soft > 2);
      await press('editor-poke');
      assert(!(await h.ttg((ttg) => ttg.views[0].scene.isCalm)), 'a poke moves him');
      await ui('editor-feel').locator('summary').click();
      await ui('editor-light').locator('summary').click();
      await does('light', () => press('editor-light-day'));
      await does('ground', () => press('editor-ground-2f5f9e'));
      await does('tone', () => press('editor-tone-umber'));
      await h.shot(`editor-light-${where}`);
      await ui('editor-light').locator('summary').click();
      await ui('editor-detail').locator('summary').click();
      await does('wire', () => press('editor-wire'));
      await does('triangles', () => ui('editor-row-stage.triangles').locator('input[type=range]').fill('20000'));
      assert(Math.abs((await now()).triangles - 20000) < 1000, String((await now()).triangles));
      const { hairs } = await now();
      await does('hairs', () => ui('editor-row-stage.hairs').locator('input[type=range]').fill('8000'));
      assert((await now()).hairs > hairs, `${hairs} → ${(await now()).hairs}`);
      await does('textures', () => press('editor-textures-medium'));
      await settled();
      await h.shot(`editor-detail-${where}`);
      const { stage, drawn } = await h.ttg((ttg) => ttg.views[0].now);
      assert(drawn.ms > 0 && drawn.triangles === (await now()).triangles);
      await page.goto(page.url().replace('&graphics=lowest', ''));
      await h.ready();
      await settled();
      assert.deepEqual(await h.ttg((ttg) => ttg.views[0].now.stage), stage);
      return `${await ui('editor-drawn').innerText()}; ${Object.entries(far).map(([key, v]) => `${key} ${v.toFixed(1)}`).join(', ')}`;
    });
    const errors = await page.evaluate(() => window.__game?.debug?.errors ?? []);
    assert.deepEqual(errors, []);
  } finally {
    await h.close();
  }
}
