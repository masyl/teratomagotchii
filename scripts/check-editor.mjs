#!/usr/bin/env bun
/**
 * The editor stage (docs/VIEWS.md, editor): its table against the recipe, without a page; then with a real mouse at 1280 × 800 and with a finger at 390 × 844: a slider
 * changes him, a value that cannot be is refused, undo, a name, a reload. → shots/editor-*.png
 *   --time: also how long it takes from a moved slider to the picture
 */
import assert from 'node:assert/strict';
import { SHAPES } from '../src/body/first/index.js';
import { webOf } from '../src/views/real/common.js';
import { askedChoice, choiceFrom, specOf } from '../src/views/real/graphics/settings.js';
import { KINDS, createBody, prove, tidy, validate } from '../src/body/index.js';
import { addPart, addStroke, kindsToAdd, twicePart, withPart } from '../src/views/editor/edit.js';
import { CHOICES, WORDS, fleshFields, partFields, strokeFields, surfaceFields } from '../src/views/editor/fields.js';
import { STRINGS } from '../src/views/editor/strings.js';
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
  return `${recipe.parts.length} parts`;
});

for (const [size, phone] of [[[1280, 800], false], [[390, 844], true]]) {
  const where = size.join('x');
  const h = await launch({ view: 'editor', query: 'fast=1&fresh=1&graphics=lowest&first=slumps', size, phone });
  const { page } = h;
  const ui = (name) => page.locator(`[data-ui="${name}"]`);
  const press = (name) => (phone ? ui(name).tap() : ui(name).click());
  const now = () => h.ttg((ttg) => {
    const { recipe, from, refused, isFine, triangles, hairs } = ttg.views[0].now;
    const { least, most } = ttg.views[0].scene.body.box;
    return { recipe, from, refused, isFine, triangles, hairs, high: most[1] - least[1] };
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
  try {
    await settled();
    await check(`${where}: he is there, alone, beside the panel`, async () => {
      const [him, panel] = [await ui('editor-picture').boundingBox(), await ui('editor-panel').boundingBox()];
      assert(phone ? him.y + him.height <= panel.y + 1 && him.height > 350 : him.x + him.width <= panel.x + 1, 'the panel is beside him');
      assert((await now()).isFine);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), size[0]);
      await h.shot(`editor-${where}`);
    });
    await check(`${where}: a slider makes him taller while it moves, and fine when it is let go; undo and redo`, async () => {
      const before = await now();
      const during = await slide('flesh.taller', 0.85);
      assert(!during.isFine && during.high > before.high + 1, `${before.high} → ${during.high}, ${JSON.stringify(during.recipe.flesh.strokes.at(-1))}`);
      const after = await now();
      assert(after.isFine && Math.abs(after.high - during.high) < 0.2);
      const fine = createBody(after.recipe).mesh(webOf(specOf(askedChoice(new URLSearchParams('graphics=lowest'), choiceFrom(null))).level));
      // Not to the last one: Bun and the browser round a sine differently.
      assert(Math.abs(after.triangles / (fine.index.length / 3) - 1) < 0.01, `let go, he is as fine as the level says: ${after.triangles}, ${fine.index.length / 3}`);
      await h.shot(`editor-taller-${where}`);
      await press('editor-undo');
      await settled();
      assert.deepEqual((await now()).recipe, before.recipe);
      await press('editor-redo');
      await settled();
      assert.deepEqual((await now()).recipe, after.recipe);
      return `${before.high.toFixed(1)} → ${after.high.toFixed(1)} cm, ${during.triangles} and ${after.triangles} triangles`;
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
      assert(after.isFine);
      assert.notDeepEqual(after.recipe.parts.at(-1).at, eye.at);
      await h.shot(`editor-refused-${where}`);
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
      if (phone) await press('editor-use');
      else {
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
        const long = [];
        const watch = new PerformanceObserver((list) => long.push(...list.getEntries().map(({ duration }) => Math.round(duration))));
        watch.observe({ entryTypes: ['longtask'] });
        const say = (list) => list.sort((a, b) => a - b)[list.length >> 1];
        for (const [what, change] of Object.entries({
          flesh: (i) => (recipe) => ({ ...recipe, flesh: { ...recipe.flesh, sag: 1 + i * 0.05 } }),
          part: (i) => (recipe) => ({ ...recipe, parts: recipe.parts.map((part) => (part.id === 'eye' ? { ...part, depth: 20 + i * 0.4 } : part)) }),
          look: (i) => (recipe) => ({ ...recipe, parts: recipe.parts.map((part) => (part.id === 'eye' ? { ...part, aimX: i } : part)) }),
          hair: (i) => (recipe) => ({ ...recipe, parts: recipe.parts.map((part) => (part.id === 'hair-top' ? { ...part, length: 2 + i * 0.1 } : part)) }),
          skin: (i) => (recipe) => ({ ...recipe, surface: { ...recipe.surface, mottle: i / 20 } }),
        })) {
          const { took } = view.now;
          took.coarse.length = took.fine.length = long.length = 0;
          for (let i = 0; i < 12; i++) {
            view.edit(change(i), { isDragged: true });
            await view.settled();
          }
          const coarse = say([...took.coarse, ...took.fine]);
          await new Promise((go) => setTimeout(go));
          const page_ = say([0, ...long]);
          took.fine.length = 0;
          view.edit(change(12));
          await view.settled();
          all[what] = { coarse, held: page_, most: Math.max(0, ...long), fine: took.fine.at(-1) };
        }
        return all;
      });
      return JSON.stringify(spans);
    });
    const errors = await page.evaluate(() => window.__game?.debug?.errors ?? []);
    assert.deepEqual(errors, []);
  } finally {
    await h.close();
  }
}
