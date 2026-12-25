#!/usr/bin/env bun
/**
 * The view from above (docs/VIEWS.md parts 11 and 13.2). Without a page: how it is divided, its squares and slots against the 3D's, that no two things ever share a
 * square, where an arrow goes, that no hand comes over his face, and that of Toma nothing is drawn but his hands. Then with real clicks, keys and fingers: a story
 * to its end each way, putting things down and finding them again, a surface with no room, the unseen buttons, the five places, beside another view.
 * Shots: shots/top-*.png. Part of it: bun scripts/check-view-top.mjs [pure | mouse | keys | reach | moves | places | phone | side | calendar | bed | candy | beside …]
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { PERIODS } from '../src/core/clock.js';
import { sizeOf } from '../src/core/squares.js';
import { createCore } from '../src/game/core.js';
import { can, is } from '../src/game/read.js';
import { DESIGNS } from '../src/game/tattoos.js';
import { monthIn } from '../src/story/today.js';
import { OBJECT_DEFS } from '../src/objects/defs.js';
import { JAR } from '../src/objects/jar.js';
import { TOLD } from '../src/story/teller.js';
import { SHARED } from '../src/views/shared/strings.js';
import { missing, widthOf, wrap } from '../src/views/top/font.js';
import { BACK, cameraAt, createSpots, EDGE, FITS, FORMS, freeAt, gridOf, HOMES, homeOf, kindOf, layoutOf, layOut, lieOf, liesBefore, sceneAt, SLOTS, SQUARE, squares, squaresOf } from '../src/views/top/grid.js';
import { drawHand, POSES } from '../src/views/top/hands.js';
import { drawHim } from '../src/views/top/him.js';
import { flatHair } from '../src/views/shared/hair.js';
import { isDark, isSunny, lightOf } from '../src/views/top/light.js';
import { glassOf } from '../src/views/top/mirror.js';
import { CLEAR, palettes } from '../src/views/top/palette.js';
import { paintPanel } from '../src/views/top/panel.js';
import { cornerOf, doing, handFor, hintOf, landing, nextTarget, pointOn, targetsOf } from '../src/views/top/reach.js';
import { createScene, wallOf } from '../src/views/top/scene.js';
import { createScreen } from '../src/views/top/screen.js';
import { dayAfter, monthAfter, monthsBetween, paintSheet, sheetOf } from '../src/views/top/sheet.js';
import { STRINGS } from '../src/views/top/strings.js';
import { lay, pictureOf } from '../src/views/top/things.js';
import { act as say, agrees, drive } from './lib/drive.mjs';
import { launch } from './lib/harness.mjs';
import { BEDTIME, PLACES, VISITOR } from './lib/playthrough.mjs';
import { DEFS } from '../src/scene/defs/index.js';
import { stories, world } from './lib/texts.mjs';

const parts = process.argv.slice(2);
const isAsked = (part) => !parts.length || parts.includes(part);
async function check(name, fn) {
  const note = await fn();
  console.log(`ok  ${name}${note ? `  ${note}` : ''}`);
}
const ALL = ['Desk', 'Bed', 'Window', 'Mirror', 'Floor'];
const FORM = ['wide', 'upright'];
/** The pages of the table in part 11.1. */
const PAGES = [[1280, 800], [390, 844], [844, 390], [640, 800], [390, 421]];

// ─── Without a page ───

const coreAt = (place, { story = null, set = '', said = [], hour = 21, lang = 'en' } = {}) => {
  const core = createCore({ world, stories, lang, today: new Date(2026, 11, 24, hour, 30) });
  if (story) core.control('open', story);
  if (set) assert(core.control('set', set).ok, set);
  for (const each of [...said, ...(place === 'Desk' || said.includes(`Toma goes to ${place}.`) ? [] : [`Toma goes to ${place}.`])]) assert(core.do(...[each].flat()).ok, String(each));
  return core;
};
const ctxOf = (state, size, kept = {}) => {
  const layout = layoutOf({ width: size[0], height: size[1] });
  const { scene } = layout;
  return { layout, ctx: { state, scene, spots: layOut(state, scene.form, kept), wall: wallOf(state, scene) } };
};
/** Fails when two things have a square in common, or one is outside. */
function alone(form, spots, what) {
  const { cols, rows } = gridOf(form);
  const taken = new Map();
  for (const [thing, { c, r, quarter, slot }] of Object.entries(spots)) {
    // On the pillow he has its squares.
    if (c === undefined || slot === 'pillow.seat') continue;
    const [w, d] = squaresOf(thing, quarter);
    for (let i = c; i < c + w; i++) for (let j = r; j < r + d; j++) {
      assert(i >= 0 && j >= 0 && i < cols && j < rows, `${what}: ${thing} is outside`);
      assert(!taken.has(`${i},${j}`), `${what}: ${thing} and ${taken.get(`${i},${j}`)} share ${i},${j}`);
      taken.set(`${i},${j}`, thing);
    }
  }
}
/** A number that looks like chance and is the same each time. */
let seed = 7;
const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

async function pure() {
  await check('the strings: the same keys in both languages; every letter of the world and of the stories can be written', () => {
    assert.deepEqual(Object.keys(STRINGS.en).sort(), Object.keys(STRINGS.fr).sort());
    for (const lang of ['en', 'fr']) for (const [key, value] of Object.entries(STRINGS[lang])) assert(value, `${lang} ${key}`);
    const said = [...world, ...Object.values(stories)].flatMap((text) => [...text.matchAll(/"([^"]*)"/g)].map(([, words]) => words));
    const all = [...said, JSON.stringify([STRINGS, SHARED].map(Object.values)).replace(/[{}[\]\\]/g, ''), Object.values(TOLD).flatMap((words) => Object.values(words).flat()).filter((words) => typeof words === 'string').join(' ').replace(/[{}`]/g, '')];
    assert.deepEqual(missing(all.join(' ').replaceAll('☰', '')), []);
    for (const text of said) for (const line of wrap(text, 170)) assert(widthOf(line) <= 170, line);
  });

  await check('in French no line begins with a colon or a closing mark, and none ends with an opening one', () => {
    for (let width = 60; width < 200; width += 3) for (const line of wrap('À côté, au stylo : « Son bain ». Vraiment ? Non ; « Maman : nuit », plutôt !', width)) assert.doesNotMatch(line, /^[:;!?»]|«$/, `${width}: ${line}`);
  });
  await check('the page: whole pixels, everything in it, nothing over anything else, room for a finger', () => {
    const table = PAGES.map(([width, height]) => layoutOf({ width, height, isTouch: width < 900 })).map(({ scale, width, height, scene, panel }) => [scale, width, height, scene.form, scene.wall, scene.x, scene.y, panel.kind]);
    assert.deepEqual(table, [[3, 426, 266, 'wide', 52, 21, 72, 'under'], [2, 195, 422, 'upright', 68, 1, 88, 'under'], [2, 422, 195, 'wide', 52, 0, 72, 'side'], [2, 320, 400, 'upright', 46, 64, 66, 'under'], [2, 195, 210, 'upright', 46, 1, 66, 'small']]);
    for (let width = 360; width <= 2560; width += 61) for (let height = 360; height <= 1440; height += 53) for (const isTouch of [false, true]) {
      const { scale, scene, window, panel, buttons, width: wide, height: high, left, top } = layoutOf({ width, height, isTouch });
      const what = `${width}x${height}`;
      assert(Number.isInteger(scale) && scale >= 2 && left >= 0 && top >= 0 && wide * scale <= width && high * scale <= height, what);
      assert(scene.wall >= (scene.form === 'wide' ? 52 : 46) && scene.y === scene.wall + BACK && scene.y + scene.rows * SQUARE + EDGE <= scene.height, `${what}: the scene`);
      assert(window.width <= scene.width && window.height <= scene.height && (window.height <= panel.y || window.width <= panel.x), `${what}: the panel is over the picture`);
      const all = Object.entries(buttons);
      for (const [id, [x, y, w, h]] of all) {
        assert(x >= panel.x && y >= panel.y && x + w <= panel.x + panel.width && y + h <= panel.y + panel.height, `${what}: ${id} is not in the panel`);
        if (isTouch) assert(w * scale >= 44 && h * scale >= 44, `${what}: ${id} is too small for a finger: ${w * scale}x${h * scale}`);
        for (const [other, [ox, oy, ow, oh]] of all) if (other !== id) assert(x + w <= ox || ox + ow <= x || y + h <= oy || oy + oh <= y, `${what}: ${id} is over ${other}`);
      }
    }
  });
  await check('a window that is smaller than the place slides over all of it with the hand', () => {
    for (const [width, height] of [[844, 390], [390, 421], [360, 640]]) {
      const layout = layoutOf({ width, height });
      const { scene, window } = layout;
      assert.deepEqual([cameraAt(layout, [0, 0]), cameraAt(layout, [scene.width, scene.height])], [[0, 0], [scene.width - window.width, scene.height - window.height]]);
      for (let i = 0; i < 200; i++) {
        const at = [chance() * window.width, chance() * window.height];
        const aim = sceneAt(layout, at);
        const camera = cameraAt(layout, aim);
        for (const k of [0, 1]) assert(Math.abs(aim[k] - camera[k] - at[k]) <= 0.51, 'what is under the pointer is what the hand is on');
      }
    }
  });

  await check('the squares and the slots are those of the 3D', async () => {
    const own = Object.fromEntries([...OBJECT_DEFS, JAR].map((def) => [def.id, def]));
    const text = (file) => readFileSync(new URL(`../src/objects/${file}.js`, import.meta.url), 'utf8');
    let held = 0;
    for (const thing of ['Sponge', 'Towel', 'Brush', 'Spoon', 'Basin', 'Bowl', 'Jar']) {
      const { footprint, fits = [] } = own[thing.toLowerCase()];
      assert.deepEqual(squaresOf(thing), sizeOf(footprint, 3.8), thing);
      assert.deepEqual([...(FITS[thing] ?? [])].sort(), fits.map((fit) => fit.slot ?? fit).filter((slot) => SLOTS[slot]).sort(), `${thing}: its slots`);
      held += 1;
    }
    for (const [thing, file] of [['Musicbox', 'musicbox'], ['Flashlight', 'flashlight'], ['Pillow', 'pillow'], ['Bottle', 'bottle'], ['Rabbit', 'rabbit'], ['Blanket', 'bed']]) {
      const [, x, z] = text(file).match(/(?:footprint:|LIES =) \{ half: \[([\d.]+), ([\d.]+)\]/) ?? assert.fail(`${thing}: no footprint found in the 3D`);
      assert.deepEqual(squaresOf(thing), sizeOf({ half: [Number(x), Number(z)] }, 3.8), thing);
      held += 1;
    }
    assert.deepEqual(squaresOf('Music Box'), squaresOf('Musicbox'));
    return `${held} things`;
  });

  await check('at home nothing shares a square, and what is brought from anywhere finds room at every place', () => {
    for (const form of FORM) for (const place of ALL) {
      const home = Object.fromEntries(Object.keys(HOMES[form][place] ?? { Gotchii: 0 }).map((thing) => [thing, (([c, r]) => ({ c, r, quarter: 0 }))(homeOf(form, place, thing))]));
      alone(form, home, `${form} ${place}`);
      for (const pair of [['Sponge', 'Towel'], ['Brush', 'Spoon'], ['Towel', 'Brush']]) {
        const state = coreAt(place, { said: place === 'Desk' ? [] : pair.map((thing, i) => [`Toma takes ${thing}.`, { hand: ['right', 'left'][i] }]) });
        if (place !== 'Desk') for (const thing of pair) assert(state.do(`Toma puts ${thing} on ${place}.`).ok);
        const spots = layOut(state.state(), form);
        alone(form, spots, `${form} ${place} with ${pair}`);
        assert(!Object.values(spots).some(({ band }) => band !== undefined), `${form} ${place}: no room`);
      }
    }
  });
  await check('put down anywhere, 6000 times, in both forms: never two on one square, always at the free place that is nearest', () => {
    let slotted = 0;
    for (const form of FORM) {
      const { ctx } = ctxOf(coreAt('Desk').state(), form === 'wide' ? [1280, 800] : [390, 844]);
      let { spots } = ctx;
      const things = ['Sponge', 'Towel', 'Brush', 'Spoon'];
      for (let i = 0; i < 3000; i++) {
        const thing = things[Math.floor(chance() * things.length)];
        delete spots[thing];
        const at = [ctx.scene.x + chance() * ctx.scene.columns * SQUARE, ctx.scene.y + chance() * ctx.scene.rows * SQUARE];
        const spot = landing({ ...ctx, spots }, thing, at, at);
        assert(spot, `${thing}: there is room`);
        spots[thing] = spot;
        if (spot.slot) slotted += 1;
        alone(form, spots, `${form}, ${i}`);
        const guests = Object.values(spots).filter(({ slot }) => slot).map(({ slot }) => slot);
        assert.equal(new Set(guests).size, guests.length, 'two in one slot');
        // Laid out again from this record, everything is where it was.
        spots = { ...spots };
        assert.deepEqual(layOut(ctx.state, form, spots), Object.fromEntries(Object.entries(layOut(ctx.state, form, spots)).map(([name]) => [name, spots[name]])), 'found again');
      }
      // Every free square that is aimed at is the one that is taken, where the thing fits on it.
      const lies = layOut(ctx.state, form);
      delete lies.Sponge;
      const taken = squares(form, lies);
      const { cols, rows } = gridOf(form);
      for (let r = 0; r + 2 <= rows; r++) for (let c = 0; c + 3 <= cols; c++) {
        const isOpen = [0, 1].every((j) => [0, 1, 2].every((k) => taken[(r + j) * cols + c + k] === null || taken[(r + j) * cols + c + k] === undefined));
        const spot = freeAt(form, lies, 'Sponge', [(c + 1.5) * SQUARE, (r + 1) * SQUARE]);
        assert.equal(isOpen, spot.c === c && spot.r === r && !spot.quarter, `${form} ${c},${r}`);
      }
    }
    return `${slotted} in slots`;
  });
  await check('every slot takes what fits and gives it back; closed, or taken, it takes nothing', () => {
    for (const size of PAGES.slice(0, 2)) for (const [thing, slots] of Object.entries(FITS)) for (const slot of slots) {
      const { ctx } = ctxOf(coreAt('Desk').state(), size);
      const { spots, scene } = ctx;
      const { host, at, beside } = SLOTS[slot];
      const corner = cornerOf(ctx, host);
      const aim = beside ? [corner[0] + 64 + 16, corner[1] + 40] : [corner[0] + at[0], corner[1] + at[1]];
      delete spots[thing];
      const spot = landing(ctx, thing, aim, aim);
      assert.equal(spot.slot, slot, `${thing} in ${slot}`);
      spots[thing] = spot;
      const all = layOut(ctx.state, scene.form, spots);
      assert.deepEqual(all[thing], spot, 'it stays there');
      alone(scene.form, all, slot);
      // It can be taken: a press where it is seen takes it, and not what it lies in.
      const inIt = { ...ctx, spots: all };
      const targets = targetsOf(inIt);
      assert.deepEqual((({ kind, sentence }) => [kind, sentence])(doing(inIt, targets, 'right', targets.find(({ id }) => id === thing).point)), ['take', `Toma takes ${thing}.`], slot);
      const rest = Object.fromEntries(Object.entries(all).filter(([name]) => name !== thing));
      if (!beside) assert.notEqual(landing({ ...ctx, spots: { ...rest, Other: { slot } } }, thing, aim, aim).slot, slot, 'one at a time');
      if (slot === 'gotchii.top') {
        const flipped = ctxOf(coreAt('Desk', { said: ['Toma flips Gotchii.'] }).state(), size).ctx;
        assert.equal(layOut(flipped.state, scene.form, spots)[thing].slot, undefined, 'inside out there is no crown to lie on');
      }
    }
  });
  await check('a surface with no room refuses, and nothing is asked', () => {
    const boxes = Array.from({ length: 70 }, (_, i) => `Box ${String.fromCharCode(65 + (i % 26))}${String.fromCharCode(97 + Math.floor(i / 26))}`);
    const core = coreAt('Desk', { said: ['Toma takes Towel.'], set: boxes.map((name) => `${name} is a Prop. ${name} is on the Desk.`).join(' ') });
    for (const size of PAGES.slice(0, 2)) {
      const { ctx } = ctxOf(core.state(), size);
      alone(ctx.scene.form, ctx.spots, 'full');
      assert(Object.values(ctx.spots).some(({ band }) => band !== undefined), 'more than there is room for: it stands along the wall');
      const targets = targetsOf(ctx);
      for (let i = 0; i < 60; i++) {
        const does = doing(ctx, targets, 'right', [ctx.scene.x + chance() * 190, ctx.scene.y + chance() * 140]);
        if (does.target?.thing === 'Gotchii' || does.spot?.slot) continue;
        assert.deepEqual([does.kind, does.sentence], ['full', undefined]);
      }
    }
  });
  await check('the outline of what is held shows for a slot or a use, and only there', () => {
    const seen = new Set();
    for (const size of PAGES.slice(0, 2)) for (const [thing, more] of [['Sponge', []], ['Sponge', ['Toma dips Sponge in Basin.']], ['Towel', []], ['Brush', []], ['Spoon', []], ['Spoon', ['Toma dips Spoon in Bowl.']]]) {
      const { ctx } = ctxOf(coreAt('Desk', { said: [`Toma takes ${thing}.`, ...more] }).state(), size);
      const targets = targetsOf(ctx);
      for (let y = 4; y < ctx.scene.height; y += 7) for (let x = 4; x < ctx.scene.width; x += 7) {
        const does = doing(ctx, targets, 'right', [x, y]);
        const isUse = ['dip', 'rub', 'feed'].includes(does.kind) && Boolean(can(ctx.state, does.sentence));
        const isSlot = does.kind === 'put' && Boolean(does.spot.slot);
        assert.equal(Boolean(hintOf(ctx, does, [x, y])), isUse || isSlot, `${thing} at ${x},${y}: ${does.kind}`);
        if (isUse || isSlot) seen.add(isUse ? does.sentence : does.spot.slot);
      }
    }
    assert.deepEqual([...seen].sort(), ['Toma brushes Gotchii.', 'Toma dips Spoon in Bowl.', 'Toma dips Sponge in Basin.', 'Toma dries Gotchii.', 'Toma feeds Gotchii.', 'Toma washes Gotchii.', 'basin.edge', 'basin.rim', 'basin.water', 'bowl.mush', 'gotchii.side'].sort());
  });
  await check('what is on a wall and not in the game has a name and a line, at every place and in both forms', () => {
    const seen = new Set();
    for (const size of PAGES) for (const place of ALL) for (const { id, thing } of ctxOf(coreAt(place, { story: 'visitor' }).state(), size).ctx.wall) {
      if (thing && thing !== 'Nightstand Lamp') continue;
      seen.add(id);
      for (const lang of ['en', 'fr']) assert(STRINGS[lang][`own.${id}`] && (id === 'story' || STRINGS[lang][`own.${id}.line`]), `${place}: ${id} has no words`);
    }
    return [...seen].sort().join(' ');
  });
  await check('where things lie is what the game has: the squares of the 3D in both forms and at every place, one that does not hold is next to it, and only the hand of the mode is kept here', () => {
    // Every square of the view is one of the 3D's, there and back.
    for (const form of FORM) for (const place of ALL) {
      const def = DEFS.find(({ id }) => id === place.toLowerCase());
      const his = (form === 'wide' ? def.spawns : (def.narrow?.spawns ?? def.spawns)).gotchii;
      const { surface: { x, z } } = def;
      const [c, r] = homeOf(form, place, 'Gotchii');
      assert.deepEqual(lieOf(form, place, {}, 'Gotchii', { c, r, quarter: 0 }).at.map((n) => +n.toFixed(6)), [his[0], his[2], 0], `${form} ${place}: he sits elsewhere`);
      const [cx, cz] = lieOf(form, place, {}, 'Sponge', { c: 0, r: 0, quarter: 0 }).at;
      for (const steps of [(cx - 1.5 * 3.8 - x) / 3.8, (cz - 3.8 - z) / 3.8]) assert(Math.abs(steps - Math.round(steps)) < 1e-6, `${form} ${place}: other squares, ${steps}`);
      const core = coreAt(place, { said: place === 'Desk' ? [] : ['Toma takes Brush.'] });
      if (place !== 'Desk') core.do(`Toma puts Brush on ${place}.`);
      for (const spot of [{ c: 0, r: 0, quarter: 0 }, { c: 0, r: 0, quarter: 1 }, { c: 7, r: form === 'wide' ? 7 : 12, quarter: 0 }]) {
        assert(core.control('lies', { Brush: lieOf(form, place, {}, 'Brush', spot) }).ok);
        const all = createSpots(null).of(core.state(), form);
        assert.deepEqual(all.Brush, spot, `${form} ${place}`);
        alone(form, all, `${form} ${place}`);
      }
    }
    const core = coreAt('Desk');
    const puts = (lies) => (assert(core.control('lies', lies).ok), createSpots(null).of(core.state(), 'wide'));
    // On his squares, outside, between two squares, in a slot that is not its own: next to it, on squares of its own.
    for (const at of [[0, -2, 0], [60, -30, 0], [-21.3, 4.4, 30], [-28, -13, 0]]) alone('wide', puts({ Brush: { at }, Sponge: { at: [30, 9, 0], slot: 'cup.nowhere' } }), String(at));
    assert.deepEqual(puts({ Sponge: { at: [-28, -13, 0], slot: 'basin.water' }, Brush: null }).Sponge, { slot: 'basin.water' });
    // The basin put elsewhere, the sponge is in it all the same.
    const moved = puts({ Basin: { at: lieOf('wide', 'Desk', {}, 'Basin', { c: 0, r: 1, quarter: 0 }).at } });
    assert.deepEqual([moved.Basin, moved.Sponge], [{ c: 0, r: 1, quarter: 0 }, { slot: 'basin.water' }]);
    // Two that ask for the same squares: the one that was put there last has them.
    const twice = puts({ Brush: lieOf('wide', 'Desk', {}, 'Brush', { c: 5, r: 7, quarter: 0 }), Spoon: lieOf('wide', 'Desk', {}, 'Spoon', { c: 5, r: 7, quarter: 0 }) });
    assert.deepEqual(twice.Spoon, { c: 5, r: 7, quarter: 0 });
    alone('wide', twice, 'twice');
    core.control('reset', 'scene');
    assert.deepEqual(createSpots(null).of(core.state(), 'wide').Spoon, { c: 17, r: 5, quarter: 0 });

    // The record: the hand of the mode, also from one of before; and what that one had besides goes to the game.
    const store = new Map();
    const storage = { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) };
    createSpots(storage).use('both');
    assert.deepEqual(JSON.parse(store.get('ttg:top')), { format: 2, mode: 'both' });
    assert.equal(createSpots(storage).mode, 'both');
    for (const broken of ['{', '[]', '{"format":9}', '{"format":1,"wide":3,"mode":"foot"}']) {
      store.set('ttg:top', broken);
      assert.equal(createSpots(storage).mode, 'right');
    }
    assert.doesNotThrow(() => createSpots({ getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } }).use('left'));
    const old = { format: 1, mode: 'left', wide: { Desk: { Brush: { c: 0, r: 4, quarter: 1 }, Towel: { c: 6, r: 6, quarter: 0 }, Sponge: { slot: 'basin.water' }, Spoon: { c: 'x' } }, Moon: { Hat: { c: 0, r: 0, quarter: 0 } } }, upright: { Desk: { Brush: { c: 0, r: 12, quarter: 0 } }, Bed: { Rabbit: { c: 0, r: 12, quarter: 0 } } } };
    const { lies: _, ...saved } = core.save();
    const taken = createCore({ world, stories, today: new Date(2026, 11, 24), saved, before: { lies: liesBefore(old, 'wide') } });
    const found = createSpots(null).of(taken.state(), 'wide');
    assert.deepEqual([found.Brush, found.Sponge, found.Towel, found.Spoon], [{ c: 0, r: 4, quarter: 1 }, { slot: 'basin.water' }, { c: 6, r: 6, quarter: 0 }, { c: 17, r: 5, quarter: 0 }]);
    assert.deepEqual(Object.keys(taken.state().lies).sort(), ['Brush', 'Rabbit', 'Sponge']);
    for (const broken of [null, 3, [], { format: 1, wide: 3, upright: { Desk: 5 } }]) assert.deepEqual(liesBefore(broken, 'wide'), {});
  });

  await check('with the arrows alone everything can be reached, from everything', () => {
    let most = 0;
    for (const size of PAGES) for (const place of ALL) for (const story of [null, 'visitor']) {
      const core = coreAt(place, { story, said: place === 'Desk' ? [] : ['Toma takes Sponge.', ['Toma takes Brush.', { hand: 'left' }]] });
      if (story) core.do('Toma says Steps On The Stairs.');
      if (place !== 'Desk') for (const thing of ['Sponge', 'Brush']) core.do(`Toma puts ${thing} on ${place}.`);
      const { ctx } = ctxOf(core.state(), size);
      const targets = targetsOf(ctx);
      for (const start of targets) {
        const seen = new Map([[start.id, 0]]);
        const front = [start];
        while (front.length) {
          const one = front.shift();
          for (const way of ['left', 'right', 'up', 'down']) {
            const found = nextTarget(targets, one.point, way, one.id);
            if (!found || seen.has(found.id)) continue;
            seen.set(found.id, seen.get(one.id) + 1);
            front.push(found);
          }
        }
        assert.deepEqual(targets.map(({ id }) => id).filter((id) => !seen.has(id)), [], `${size} ${place}: from ${start.id}`);
        most = Math.max(most, ...seen.values());
      }
      // What is on the wall is large enough, and all of it is in the picture.
      for (const { id, boxes: [[x, y, w, h]] } of ctx.wall) assert(w >= 22 && h >= 22 && x >= 0 && y >= 0 && x + w <= ctx.scene.width && y + h <= ctx.scene.height, `${size} ${place}: ${id} ${[x, y, w, h]}`);
    }
    return `${most} presses at most`;
  });

  await check('no hand and nothing in it ever comes over his face, but the spoon that feeds him', () => {
    let looked = 0;
    const over = [];
    for (const size of PAGES.slice(0, 2)) for (const [thing, more] of [[null, []], ['Sponge', ['Toma dips Sponge in Basin.']], ['Towel', []], ['Brush', []], ['Spoon', ['Toma dips Spoon in Bowl.']], ['Blanket', []], ['Bottle', []], ['Rabbit', []], ['Musicbox', []], ['Flashlight', []]]) for (const side of ['right', 'left']) {
      const isBeds = ['Blanket', 'Bottle', 'Rabbit', 'Musicbox', 'Flashlight'].includes(thing);
      const { ctx } = ctxOf(coreAt(isBeds ? 'Bed' : 'Desk', { said: thing ? [...(isBeds ? ['Toma goes to Bed.'] : []), [`Toma takes ${thing}.`, { hand: side }], ...more] : [] }).state(), size);
      const targets = targetsOf(ctx);
      const [hx, hy] = cornerOf(ctx, 'Gotchii');
      const s = createScreen(ctx.scene.width, ctx.scene.height);
      const { face: [fx, fy, fw, fh] } = drawHim(createScreen(s.width, s.height), hx + 32, hy + 32, { bands: { Hunger: 'low', Dirt: 'low', Tangle: 'low', Fatigue: 'low' } });
      const gestures = [null, ...[[0, 0], [14, 9], [-14, -9], [30, 0], [-30, 12], [0, 40], [0, -40]].flatMap((by) => (thing ? [{ kind: 'rub', by, part: 0 }] : [{ kind: 'stroke', by, part: 0 }])), ...(thing ? [] : [{ kind: 'poke', by: [0, 0], part: 0.5 }, { kind: 'press', by: [0, 0], part: 0.5 }, { kind: 'cup', by: [0, 0], part: 0 }])];
      for (let y = hy - 6; y < hy + 64; y += 10) for (let x = hx + 2; x < hx + 64; x += 10) {
        const does = doing(ctx, targets, side, [x, y]);
        if (does.target?.thing !== 'Gotchii') continue;
        for (const gesture of gestures) {
          const hand = handFor(ctx, side, [x, y], does, gesture);
          s.clear(CLEAR);
          if (hand.tool) lay(s, pictureOf(thing, { isHeld: true, flip: side === 'left' }), ...hand.tool);
          drawHand(s, side, hand.at.map(Math.round), POSES[hand.pose], { ground: 0 });
          let covered = 0;
          for (let j = Math.round(fy); j < fy + fh; j++) for (let i = Math.round(fx); i < fx + fw; i++) covered += Number(s.get(i, j) !== CLEAR);
          if (covered) over.push(`${size} ${side} ${thing ?? 'bare'} ${gesture?.kind ?? 'near'} ${gesture?.by ?? ''} at ${x - hx},${y - hy}: ${covered} px`);
          looked += 1;
        }
      }
    }
    // From the jar to his mouth and back.
    for (const size of PAGES.slice(0, 3)) for (const side of ['left', 'right']) {
      const { ctx } = ctxOf(coreAt('Desk').state(), size);
      const target = targetsOf(ctx).find(({ id }) => id === 'Jar');
      const does = doing(ctx, targetsOf(ctx), side, target.point);
      assert.equal(does.kind, 'treat');
      const [hx, hy] = cornerOf(ctx, 'Gotchii');
      const s = createScreen(ctx.scene.width, ctx.scene.height);
      const { face: [fx, fy, fw, fh] } = drawHim(createScreen(s.width, s.height), hx + 32, hy + 32, { bands: { Hunger: 'low', Dirt: 'low', Tangle: 'low', Fatigue: 'low' } });
      for (let part = 0; part <= 1; part += 0.02) {
        const hand = handFor(ctx, side, target.point, does, { kind: 'treat', part });
        s.clear(CLEAR);
        drawHand(s, side, hand.at.map(Math.round), POSES[hand.pose], { ground: 0 });
        let covered = 0;
        for (let j = Math.round(fy); j < fy + fh; j++) for (let i = Math.round(fx); i < fx + fw; i++) covered += Number(s.get(i, j) !== CLEAR);
        if (covered) over.push(`${size} ${side} candy at ${part.toFixed(2)}: ${covered} px of ${Math.round(fw * fh)}`);
        looked += 1;
      }
    }
    assert.deepEqual(over, []);
    return `${looked} pictures`;
  });
  await check('the blanket on him: where it is the game says, never the record; an end is there until it is in; no hand at an end is over his face', () => {
    const on = ['Toma goes to Bed.', 'Toma takes Blanket.', 'Toma puts Blanket on Gotchii.'];
    const looks = new Set();
    for (const size of PAGES.slice(0, 2)) {
      const { form } = layoutOf({ width: size[0], height: size[1] });
      const spots = createSpots(null);
      // Where it lay before does not hold any more.
      const covered = { ...coreAt('Bed', { said: on }).state(), lies: { Blanket: { on: 'Bed', at: [0, 0, 0] } } };
      assert.deepEqual(spots.of(covered, form).Blanket, { slot: 'gotchii.cover' });
      const gone = coreAt('Bed', { said: [...on, 'Toma goes to Desk.', 'Toma goes to Bed.', 'Toma looks around.'] }).state();
      assert.notEqual(spots.of(gone, form).Blanket.slot, 'gotchii.cover', 'left behind');
      for (const [more, ends] of [[[], ['Left', 'Right']], [['Toma tucks Blanket at Left.'], ['Right']], [['Toma tucks Blanket at Right.'], ['Left']], [['Toma tucks Blanket at Left.', 'Toma tucks Blanket at Right.'], []]]) {
        const { ctx } = ctxOf(coreAt('Bed', { said: [...on, ...more] }).state(), size);
        const targets = targetsOf(ctx);
        assert.deepEqual(targets.flatMap(({ end }) => end ?? []), ends);
        for (const target of targets.filter(({ end }) => end)) for (const side of ['left', 'right']) assert.equal(doing(ctx, targets, side, target.point).sentence, `Toma tucks Blanket at ${target.end}.`);
        assert.equal(doing(ctx, targets, 'right', targets.find(({ id }) => id === 'Blanket').point).sentence, 'Toma takes Blanket.');
        const { screen, facts, face: [fx, fy, fw, fh] } = createScene().draw({ ctx, hands: [] });
        assert(facts.includes('Blanket is on Gotchii.') && facts.includes('Gotchii is Tucked In.') === !ends.length);
        looks.add(`${size} ${screen.data.join()}`);
        const s = createScreen(ctx.scene.width, ctx.scene.height);
        for (const side of ['left', 'right']) for (const end of ends) for (const gesture of [null, ...[0, 0.3, 0.6, 1].map((part) => ({ kind: 'tuck', end, part })), { kind: 'hem' }]) {
          const target = targets.find((one) => one.end === end);
          const hand = handFor(ctx, side, target.point, { target }, gesture);
          s.clear(CLEAR);
          drawHand(s, side, hand.at.map(Math.round), POSES[hand.pose], { ground: 0 });
          let over = 0;
          for (let j = Math.round(fy); j < fy + fh; j++) for (let i = Math.round(fx); i < fx + fw; i++) over += Number(s.get(i, j) !== CLEAR);
          assert(over < 12, `${size} ${side} hand at the ${end} end, ${JSON.stringify(gesture)}: ${over} px over his face`);
        }
      }
      // A ball has no ends, and is taken out from under it the same way.
      const { ctx } = ctxOf(coreAt('Bed', { said: ['Toma flips Gotchii.', ...on] }).state(), size);
      assert.deepEqual(targetsOf(ctx).filter(({ end }) => end), []);
      assert.equal(ctx.spots.Blanket.slot, 'gotchii.cover');
    }
    assert.equal(looks.size, 8);
  });
  await check('what he wears: at the place on him that the game says, never the record; a press puts it on, higher or lower, and takes it off', () => {
    for (const size of PAGES.slice(0, 2)) {
      const on = (said) => ctxOf(coreAt('Mirror', { said: ['Toma goes to Mirror.', ...said] }).state(), size).ctx;
      const says = (ctx, id, [dx, dy] = [0, 0]) => (([targets]) => (({ point }) => doing(ctx, targets, 'right', [point[0] + dx, point[1] + dy]).sentence)(targets.find((one) => one.id === id)))([targetsOf(ctx)]);
      const hat = on(['Toma takes Hat.']);
      const [x, y] = cornerOf(hat, 'Gotchii');
      const at = (ctx, py) => doing(ctx, targetsOf(ctx), 'right', [x + 32, y + py]).sentence;
      assert.deepEqual([at(hat, 8), at(hat, 40)], ['Toma puts Hat on Gotchii.', 'Toma pulls Hat on Gotchii.']);
      const both = on(['Toma takes Hat.', 'Toma puts Hat on Gotchii.', 'Toma takes Sock.', 'Toma puts Sock on Gotchii.']);
      assert.deepEqual([both.spots.Hat, both.spots.Sock], [{ slot: 'gotchii.hat' }, { slot: 'gotchii.sock' }]);
      assert.deepEqual([says(both, 'Hat'), says(both, 'Sock')], ['Toma takes Hat.', 'Toma takes Sock.']);
      const { facts } = createScene().draw({ ctx: both, hands: [] });
      assert(facts.includes('Hat is on Gotchii.') && facts.includes('Sock is on Gotchii.'));
      assert.deepEqual(on(['Toma takes Hat.', 'Toma pulls Hat on Gotchii.', 'Toma goes to Desk.']).spots.Hat, { slot: 'gotchii.eyes' });
    }
  });
  await check('beside him, on the pillow, under the blanket: nothing shares a square, everything can be pressed, all of it by a hand that is free', () => {
    const near = ['Toma takes Bottle.', 'Toma puts Bottle at Gotchii.', 'Toma takes Rabbit.', 'Toma puts Rabbit at Gotchii.'];
    const wrap_ = ['Toma takes Blanket.', 'Toma puts Blanket on Gotchii.'];
    const seat = ['Toma puts Gotchii on Pillow.'];
    for (const size of PAGES.slice(0, 2)) for (const said of [near, [...near, ...wrap_], [...wrap_, ...near], [...near, ...seat], [...near, ...seat, ...wrap_], [...seat, ...wrap_], [...seat, ...near, 'Toma lifts Gotchii.']]) {
      const { ctx } = ctxOf(coreAt('Bed', { said: ['Toma goes to Bed.', ...said] }).state(), size);
      const what = `${size} ${said}`;
      alone(ctx.scene.form, ctx.spots, what);
      const { facts } = createScene().draw({ ctx, hands: [] });
      if (said.includes(near[1])) for (const fact of ['Bottle is at Gotchii.', 'Rabbit is at Gotchii.', 'Gotchii is Warm.']) assert(facts.includes(fact), `${what}: ${fact}`);
      assert.equal(facts.includes('Gotchii is on Pillow.'), is(ctx.state, 'Gotchii is on Pillow'), what);
      if (said === near) assert.deepEqual([ctx.spots.Bottle, ctx.spots.Rabbit].map(({ slot }) => slot), ['gotchii.side', 'gotchii.side'], what);
      const targets = targetsOf(ctx);
      for (const target of targets) assert.equal(doing(ctx, targets, 'right', target.point).target?.id, target.id, `${what}: ${target.id} is under something`);
      const does = (id) => doing(ctx, targets, 'left', targets.find((one) => one.id === id).point).sentence;
      assert.deepEqual([does('crank'), does('Pillow')], ['Toma winds Musicbox.', is(ctx.state, 'Gotchii is on Pillow') ? 'Toma lifts Gotchii.' : 'Toma puts Gotchii on Pillow.'], what);
      // Away and back again: it is where Toma puts it, no more at his side.
      const later = ctxOf(coreAt('Bed', { said: ['Toma goes to Bed.', ...said, 'Toma goes to Desk.', 'Toma goes to Bed.'] }).state(), size, ctx.spots).ctx;
      assert(!Object.values(later.spots).some(({ slot }) => slot), `${what}: left behind`);
    }
  });
  await check('the calendar in the hand: every month of two years in both languages, all of it in the picture, a day as large as a fingertip', () => {
    assert.deepEqual([dayAfter('2026-12-28', 7), dayAfter('2027-01-01', -1), monthAfter('2027-01-31', 1), monthAfter('2026-12-15', -12), monthsBetween('2026-11-30', '2027-02-01')], ['2027-01-04', '2026-12-31', '2027-02-28', '2025-12-15', 3]);
    const large = [];
    for (const [width, height] of [...PAGES, [386, 418], [640, 796], [1920, 1080], [360, 640]]) {
      const isTouch = width < 900 && width !== 640;
      const layout = layoutOf({ width, height, isTouch });
      const { scale, window } = layout;
      const sheet = sheetOf(layout);
      const what = `${width}x${height}`;
      const [bx, by, bw, bh] = sheet.box;
      assert(bx >= 0 && by >= 0 && bx + bw <= window.width && by + bh <= window.height, `${what}: ${sheet.box}`);
      const all = [sheet.before, sheet.after, ...sheet.cells];
      all.forEach(([x, y, w, h], i) => {
        assert(x >= 0 && y >= 0 && x + w <= bw && y + h <= bh, `${what}: ${i} is not on it`);
        all.forEach(([ox, oy, ow, oh], j) => assert(i === j || x + w <= ox || ox + ow <= x || y + h <= oy || oy + oh <= y, `${what}: ${i} over ${j}`));
      });
      const [, , w, h] = sheet.cells[0];
      if (isTouch && height !== 640) assert(w * scale >= 44 && h * scale >= 42, `${what}: a day of ${w * scale}x${h * scale}`);
      large.push(`${what} ${w * scale}x${h * scale}`);
      if (sheet.words) assert(sheet.words[0] > bx + bw && sheet.words[0] + sheet.words[2] <= window.width, `${what}: the words are beside it`);
    }
    const sheet = sheetOf(layoutOf({ width: 386, height: 418, isTouch: true }));
    const seen = new Set();
    for (const lang of ['en', 'fr']) for (let m = 0; m < 24; m++) {
      const month = monthIn(lang, '2026-12-24', monthAfter('2026-01-15', m));
      assert.deepEqual(missing([month.title, month.before.title, month.after.title, ...month.weekdays, ...month.cells.map(({ word, text }) => `${word ?? ''} ${text}`)].join(' ')), [], month.title);
      assert(widthOf(`${month.title.charAt(0).toUpperCase()}${month.title.slice(1)}`) <= sheet.head[2] - 60, `${month.title} is cut`);
      const picture = paintSheet(sheet, month, null);
      for (const colour of picture.data) assert(colour < 8 || (colour > 11 && colour < 16) || colour === CLEAR, `${month.title}: colour ${colour}`);
      seen.add(picture.data.join());
      assert.notEqual(paintSheet(sheet, month, month.cells[20].id).data.join(), picture.data.join());
    }
    assert.equal(seen.size, 48);
    return large.join(', ');
  });
  await check('of Toma there is nothing but his hands: no pixel of his skin anywhere else, no name of anything else', () => {
    const isSkin = (colour) => colour >= 8 && colour <= 11;
    let pictures = 0;
    /** Under its fog the glass shows Gotchii; in the fog nothing is. */
    const inGlass = ({ scene }, place, x, y) => place === 'Mirror' && (({ box: [gx, , w, h], fog }) => x >= gx && x < gx + w && y > fog && y < h)(glassOf(scene));
    for (const size of [...PAGES, [1920, 1080]]) for (const place of ALL) for (const hour of [9, 23]) for (const story of [null, 'visitor']) {
      const core = coreAt(place, { hour, story });
      if (story) core.do('Toma says Steps On The Stairs.');
      const { ctx, layout } = ctxOf(core.state(), size);
      const { screen } = createScene().draw({ ctx, hands: [] });
      const [hx, hy] = cornerOf(ctx, 'Gotchii');
      const found = [];
      for (let y = 0; y < screen.height; y++) for (let x = 0; x < screen.width; x++) if (isSkin(screen.get(x, y)) && !(x >= hx - 6 && x < hx + 70 && y >= hy - 24 && y < hy + 66) && !inGlass(ctx, place, x, y)) found.push([x, y]);
      assert.deepEqual(found, [], `${size} ${place} ${hour}: skin where there is no hand`);
      // The panel has it only on the buttons of the hands.
      const page = createScreen(layout.width, layout.height);
      paintPanel(page, layout, { mode: 'right', texts: { action: 'Action', place, menu: 'Menu', views: 'Views' }, told: { page: [{ text: 'Told', voice: 'said' }], letters: 9, isLast: false } });
      const onHands = ['left', 'right', 'both', 'hands'].flatMap((id) => (layout.buttons[id] ? [layout.buttons[id]] : []));
      for (let y = 0; y < page.height; y++) for (let x = 0; x < page.width; x++) if (isSkin(page.get(x, y))) assert(onHands.some(([bx, by, w, h]) => x >= bx && x < bx + w && y >= by && y < by + h), `${size}: skin in the panel at ${x},${y}`);
      pictures += 1;
    }
    const dir = new URL('../src/views/top/', import.meta.url);
    const files = readdirSync(dir).sort();
    assert.deepEqual(files, ['bed.js', 'clothes.js', 'cover.js', 'desk.js', 'floor.js', 'font.js', 'grid.js', 'hands.js', 'him.js', 'index.js', 'light.js', 'mirror.js', 'palette.js', 'panel.js', 'reach.js', 'scene.js', 'screen.js', 'sheet.js', 'solid.js', 'sounds.js', 'sprites.js', 'strings.js', 'style.js', 'tattoos.js', 'things.js', 'toys.js', 'wall.js', 'window.js']);
    // Nothing that walks, no part of him that is not a hand, in the code or in the texts.
    const figure = /drawToma|\bfeet\b|\bshoes?\b|\bsleeves?\b|\btrousers\b|\bhoodie\b|\bwalk|\bToma(?:'s|’s) (?:head|hair|face|body|back|clothes|shadow)|\b(?:marche|cheveux de Toma|visage de Toma|tête de Toma)/i;
    for (const file of files) for (const [i, line] of readFileSync(new URL(file, dir), 'utf8').split('\n').entries()) {
      assert.doesNotMatch(line, figure, `${file}:${i + 1}`);
      assert.doesNotMatch(line, /\b(?:HEAD|STANDS|TOMA|WALK)/, `${file}:${i + 1}`);
    }
    return `${pictures} pictures, ${files.length} files`;
  });
  await check('the mirror: Gotchii’s back and what lies there, of a hand its tips when it is close, and through the fog nothing at all', () => {
    let [near, looked] = [0, 0];
    for (const size of [...PAGES, [1920, 1080]]) for (const more of [[], ['Toma flips Gotchii.']]) {
      const { ctx } = ctxOf(coreAt('Mirror', { said: more }).state(), size);
      const { scene } = ctx;
      const { box: [gx, , w, h], fog } = glassOf(scene);
      const drawn = (hands, him = {}) => {
        const s = createScreen(scene.width, scene.height);
        s.copy(createScene().draw({ ctx, hands, him }).screen);
        return s;
      };
      const none = drawn([]);
      const glass = (s) => { const all = []; for (let y = 0; y < h; y++) for (let x = gx; x < gx + w; x++) all.push(s.get(x, y)); return all; };
      assert(more.length || glass(none).some((colour) => colour >= 8 && colour <= 11), `${size}: he is in it`);
      // The fog is one level bank: the same whatever stands before it.
      for (let i = 0; i < 40; i++) {
        const side = i % 2 ? 'left' : 'right';
        const at = [gx + chance() * w, scene.wall + 4 + chance() * 90];
        const pose = POSES[Object.keys(POSES)[i % Object.keys(POSES).length]];
        const alone_ = createScreen(scene.width, scene.height);
        drawHand(alone_, side, at, pose, { ground: 4 });
        const s = drawn([{ side, at, pose, tool: null }]);
        const tip = Math.floor(alone_.data.findIndex((colour) => colour !== CLEAR) / scene.width);
        let [count, low, high] = [0, Infinity, -1];
        for (let y = 0; y < h; y++) for (let x = gx; x < gx + w; x++) {
          if (alone_.get(x, y) !== CLEAR || s.get(x, y) === none.get(x, y)) continue;
          // What his own shade does on the glass is no picture of him.
          if (s.get(x, y) < 8 || s.get(x, y) > 11) continue;
          assert(y > fog, `${size}: through the fog at ${x},${y}`);
          count += 1;
          [low, high] = [Math.min(low, y), Math.max(high, y)];
        }
        if (tip > scene.wall + 32) assert.equal(count, 0, `${size}: a hand that is not near`);
        assert(high - low <= 20, `${size}: more than tips, ${high - low} px`);
        near += count ? 1 : 0;
        looked += 1;
      }
    }
    assert(near > 10, `${near} seen`);
    return `${looked} hands, ${near} of them near`;
  });
  await check('the hands: every pose is another one, the left is the mirror of the right, the skin is the player’s', () => {
    const drawn = (side, pose) => {
      const s = createScreen(121, 140);
      drawHand(s, side, [60, 60], pose, { ground: 0 });
      return s;
    };
    assert.equal(new Set(Object.values(POSES).map((pose) => drawn('right', pose).data.join())).size, Object.keys(POSES).length);
    const [right, left] = [drawn('right', POSES.open), drawn('left', POSES.open)];
    let [same, all] = [0, 0];
    for (let y = 0; y < 140; y++) for (let x = 0; x < 121; x++) if (right.get(x, y) !== CLEAR) (all += 1), (same += left.get(120 - x, y) !== CLEAR || left.get(119 - x, y) !== CLEAR ? 1 : 0);
    assert(same / all > 0.97, `${same} of ${all}`);
    // Drawn back out of the picture, on every side of it, is nothing to draw.
    for (const at of [[60, 400], [60, -400], [-400, 60], [500, 60]]) assert.doesNotThrow(() => drawHand(createScreen(121, 140), 'right', at, POSES.rest));
    const skins = ['beige', 'ebony', '#336699'].map((skin) => palettes({ skin, vision: 'toma' }).day.slice(8, 12).join());
    assert.equal(new Set(skins).size, 3);
    for (const skin of ['beige', 'ebony', '#336699', 'none']) for (const vision of ['toma', 'full', 'mono']) for (const { id: period } of PERIODS) for (const set of Object.values(palettes({ skin, vision, period }))) {
      assert.equal(set.length, 16);
      for (const hex of set) assert.match(hex, /^#[0-9a-f]{6}$/);
    }
  });
  await check('Gotchii is alive: he breathes, blinks, looks, and shows what he lacks', () => {
    const low = { Hunger: 'low', Dirt: 'low', Tangle: 'low', Fatigue: 'low' };
    const him = (bands, more = {}, options = {}) => {
      const s = createScreen(110, 110);
      drawHim(s, 55, 60, { bands: { ...low, ...bands }, ...more }, options);
      return s.data.join();
    };
    const allDiffer = (all, what) => assert.equal(new Set(all).size, all.length, what);
    allDiffer([him({}), him({}, {}, { beat: 1 }), him({}, {}, { isBlinking: true }), him({}, {}, { look: [1, 0] }), him({}, {}, { look: [-1, 0.5] }), him({}, {}, { squash: 1 }), him({}, {}, { suds: 1 })], 'what he does');
    allDiffer([him({}), ...Object.keys(low).flatMap((name) => ['middle', 'high'].map((band) => him({ [name]: band }))), ...['wet', 'insideOut', 'tucked', 'asleep'].map((name) => him({}, { [name]: true }))], 'his state');
    // His hair as the game has it (docs/VIEWS.md part 6.4).
    const core = coreAt('Desk');
    const { patches } = core.state().hair;
    const cut = (patch, long, more = {}) => ({ ...patch, ...more, locks: patch.locks.map(([az, el, , name]) => [az, el, long, name]) });
    const hair = (given) => (core.control('reset', 'gotchii'), core.control('hair', given), him({}, { hair: flatHair(core.state().hair) }));
    assert.equal(hair({ patches }), him({}), 'as he always was');
    allDiffer([him({}), hair({ patches: patches.map((patch) => cut(patch, 0.03)) }), hair({ patches: patches.map((patch) => cut(patch, 0.4)) }), hair({ patches: patches.map((patch) => cut(patch, 2)) }), hair({ patches: patches.slice(1) }), hair({ patches: patches.slice(0, 2) }), ...['part', 'spike', 'flat'].map((style) => hair({ patches: patches.map((patch) => cut(patch, 1, { style, set: 1 })) })), hair({ patches: [...patches, { ...patches[2], id: 'c101', at: [10, 20], locks: [[10, 20, 1, 101000]] }] })], 'his hair');
  });
  await check('his water tattoos are on him: before, behind in the mirror, each another one, washed they go', () => {
    const core = coreAt('Mirror');
    const put = (design, at, left) => core.control('tattoos', { put: { design, at, turn: 0, size: 1.8, ...(left && { left }) } });
    const look = (on) => {
      const { ctx } = ctxOf({ ...core.state(), tattoos: { ...core.state().tattoos, on: on ?? core.state().tattoos.on } }, PAGES[0]);
      const { screen } = createScene().draw({ ctx, hands: [], him: {} });
      const { box: [gx, gy, w, h] } = glassOf(ctx.scene);
      const none = createScene().draw({ ctx: { ...ctx, state: { ...ctx.state, tattoos: { ...ctx.state.tattoos, on: [] } } }, hands: [], him: {} }).screen;
      let [glass, desk] = [0, 0];
      for (let y = 0; y < ctx.scene.height; y++) for (let x = 0; x < ctx.scene.width; x++) if (screen.get(x, y) !== none.get(x, y)) x >= gx && x < gx + w && y >= gy && y < gy + h ? glass++ : desk++;
      return { glass, desk };
    };
    const [one, two] = Object.keys(core.state().tattoos.have);
    put(one, [-60, -30]);
    const before = look();
    assert(before.desk > 60 && before.desk < 260 && before.glass === 0, JSON.stringify(before));
    put(two, [175, -10]);
    const both = look();
    assert(both.desk === before.desk && both.glass > 20, JSON.stringify(both));
    assert(look([{ ...core.state().tattoos.on[0], left: '0'.repeat(128) + 'f'.repeat(128) }]).desk < before.desk * 0.8);
    assert(core.control('tell', 'Gotchii is Inside Out.').ok);
    assert.deepEqual(look(), { glass: 0, desk: 0 }, 'inside out none is seen');
    const drawn = (design) => {
      const s = createScreen(110, 110);
      drawHim(s, 55, 60, { bands: { Hunger: 'low', Dirt: 'low', Tangle: 'low', Fatigue: 'low' }, tattoos: [{ ...core.state().tattoos.on[0], design }] });
      return s.data.join();
    };
    assert.equal(new Set(DESIGNS.map(drawn)).size, DESIGNS.length);
    return JSON.stringify(both);
  });
  await check('the light: every period has its own colours; by day the sun wanders over the ground, by night there is none; each lamp lights more', () => {
    const looks = PERIODS.map(({ id: period }) => (({ day, dark }) => (isDark(period) ? dark : day).join())(palettes({ skin: 'beige', vision: 'toma', period })));
    assert.equal(new Set(looks).size, PERIODS.length);
    for (const size of PAGES.slice(0, 2)) {
      const { scene } = layoutOf({ width: size[0], height: size[1] });
      const sun = (period) => Array.from({ length: scene.width * scene.height }, (_, i) => Number(isSunny(scene, period, i % scene.width, Math.floor(i / scene.width)))).join('');
      for (const id of ['evening', 'night']) assert(!sun(id).includes('1'), id);
      assert.equal(new Set(['dawn', 'morning', 'noon', 'afternoon', 'dusk'].map(sun)).size, 5);
      // Each place has the window somewhere else, and its own sun.
      const at = (place, period) => Array.from({ length: scene.width * scene.height }, (_, i) => Number(isSunny(scene, period, i % scene.width, Math.floor(i / scene.width), place))).join('');
      for (const id of ['morning', 'noon', 'afternoon']) assert.equal(new Set(ALL.map((place) => at(place, id))).size, ALL.length, id);
      for (const place of ALL) {
        for (const id of ['evening', 'night']) assert(!at(place, id).includes('1'), `${place} ${id}`);
        assert.equal(new Set(['dawn', 'morning', 'noon', 'afternoon', 'dusk'].map((id) => at(place, id))).size, 5, place);
      }
      const lit = (place, more) => lightOf(scene, place, { period: 'night', ...more }).reduce((sum, one) => sum + one, 0);
      assert(lit('Desk', {}) < lit('Desk', { lamp: true }) && lit('Desk', { lamp: true }) < lit('Desk', { lamp: true, bulb: true }));
      for (const place of ALL) assert(lit(place, {}) < lit(place, { bulb: true }), place);
    }
  });
}
if (isAsked('pure')) await pure();

// ─── In the page ───

const now = (h) => h.ttg((ttg) => ttg.views[0].now());
const settled = (h) => h.ttg((ttg) => ttg.views[0].settled());
const facts = (h) => h.ttg((ttg) => ttg.link.state.facts);
const has = async (h, fact) => (await facts(h)).includes(fact);
const hands = (h) => h.ttg((ttg) => ttg.link.state.hands);
const here = (h) => h.ttg((ttg) => ttg.link.state.here);
const asked = (h) => h.ttg((ttg) => ttg.link.state.asked);
const spots = async (h) => (await now(h)).spots;
const told = async (h) => ((await now(h)).told ?? []).join(' ');
const press = async (h, ...keys) => {
  for (const key of keys) await h.page.keyboard.press(key);
  await settled(h);
};
/** The px of the page of a point of the scene, as it is seen now. */
const pointAt = async (h, [x, y]) => (({ layout: { left, top, scale }, camera }) => [left + (x - camera[0]) * scale, top + (y - camera[1]) * scale])(await now(h));
/** The px of the page over a thing, or over what is on the wall. */
const over = async (h, id, [dx, dy] = [0, 0]) => (({ targets }) => pointAt(h, (([x, y]) => [x + dx, y + dy])(targets.find((one) => one.id === id).point)))(await now(h));
/** The middle of a square of the page. */
const square = async (h, c, r) => (({ layout: { scene } }) => pointAt(h, [scene.x + (c + 0.5) * SQUARE, scene.y + (r + 0.5) * SQUARE]))(await now(h));
const click = async (h, at, button = 'left') => {
  await h.page.mouse.move(...at);
  await h.page.mouse.click(...at, { button });
  await settled(h);
};
/** What was asked of the game from now on, by whom. */
const listen = (h) => h.ttg((ttg) => {
  if (!window.__said) ttg.link.on(({ sentence, by, ok }) => window.__said.push(`${by} ${sentence}${ok ? '' : ' no'}`));
  window.__said = [];
});
const said = async (h) => (await h.page.evaluate(() => window.__said)).filter((each) => each !== 'null pulse');
/** The colours on the canvas, and how many px of the screen one of its pixels is. */
const colours = (h) => h.page.evaluate(() => {
  const all = [...document.querySelectorAll('.top canvas')];
  const [canvas] = all;
  const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
  const { width, height } = canvas.getBoundingClientRect();
  return { count: new Set(new Uint32Array(data.buffer)).size, canvases: all.length, size: [width / canvas.width, height / canvas.height] };
});
/** What is seen now, as a number; of the scene alone, without the words, when that is asked. */
const picture = async (h, isScene = false) => {
  const { layout: { window: { width, height } } } = await now(h);
  return h.page.evaluate(([w, d]) => {
    const canvas = document.querySelector('.top canvas');
    let sum = 7;
    for (const one of new Uint32Array(canvas.getContext('2d').getImageData(0, 0, w ?? canvas.width, d ?? canvas.height).data.buffer)) sum = (Math.imul(sum, 31) + one) >>> 0;
    return sum;
  }, isScene ? [width, height] : []);
};
const TO_BED = { story: 'bedtime', steps: ['Toma says Good Night.', 'Toma pokes the Lamp.', 'Toma goes to the Bed.'] };
const SHUT = 'Going To The Floor is Off, has Refusal "Not while they are at the door."';

/** The page once more, as he left it. */
async function again(h) {
  await h.page.goto(h.page.url().replace('&fresh=1', ''));
  await h.ready();
}
/** A page of its own for each part, closed whatever happens. */
async function page(options, fn) {
  const h = await launch({ view: 'top', ...options });
  try {
    await fn(h);
  } catch (err) {
    await h.shot('top-failed').catch(() => {});
    console.log(JSON.stringify(await h.ttg((ttg) => ({ ...ttg.views[0].now(), layout: undefined, targets: undefined })).catch(() => null)));
    throw err;
  } finally {
    await h.close();
  }
}

if (isAsked('mouse')) {
  await page({ query: 'fast=1&fresh=1&story=visitor' }, async (h) => {
    await check('it opens on the desk: one canvas, whole pixels, few colours, no arrow over the hands', async () => {
      await agrees(h, 'top');
      assert.equal(await h.page.evaluate(() => window.__game), undefined);
      const { count, canvases, size } = await colours(h);
      assert(count > 16 && count <= 48, `${count} colours after dusk`);
      assert.deepEqual([canvases, size], [1, [3, 3]]);
      assert.equal(await h.page.evaluate(() => getComputedStyle(document.querySelector('[data-ui="field"]')).cursor), 'none');
      await h.shot('top-open');
    });
    await check('the whole story with the mouse', async () => {
      const end = await drive(h, 'top', VISITOR);
      assert.deepEqual([(await now(h)).used, end.act.phase, end.time.period], ['mouse', 'open', 'dawn']);
      await h.shot('top-end');
    });
  });
  await page({ query: 'fast=1&fresh=1' }, async (h) => {
    await check('a click takes; the next one puts it where it is seen, on the nearest squares that are free', async () => {
      await listen(h);
      await click(h, await over(h, 'Brush'));
      assert.deepEqual(await hands(h), { left: null, right: 'Brush' });
      await h.page.mouse.move(...(await square(h, 13, 1)));
      await h.shot('top-carrying');
      await click(h, await square(h, 13, 1));
      const { Brush } = await spots(h);
      assert(Brush.c >= 11 && Brush.c <= 13 && Brush.r <= 1, JSON.stringify(Brush));
      await click(h, await over(h, 'Towel'));
      // On the brush: beside it.
      await click(h, await over(h, 'Brush'));
      alone('wide', await spots(h), 'towel on the brush');
      assert.deepEqual(await said(h), ['top Toma takes Brush.', 'top Toma puts Brush on Desk.', 'top Toma takes Towel.', 'top Toma puts Towel on Desk.']);
      await agrees(h, 'top');
      await h.shot('top-put');
    });
    await check('a reload finds everything where it lay; what another view moves goes to its mark, and to a free place', async () => {
      const was = await spots(h);
      await again(h);
      assert.deepEqual(await spots(h), was);
      // The sponge where the brush belongs; then somebody else puts the brush down.
      await say(h, 'top', 'Toma takes the Sponge.');
      await click(h, await square(h, 19, 7));
      const { Sponge } = await spots(h);
      for (const sentence of ['Toma takes the Brush.', 'Toma puts the Brush on the Desk.']) await h.ttg((ttg, each) => ttg.link.do(each, { by: 'told' }), sentence);
      await settled(h);
      const all = await spots(h);
      alone('wide', all, 'by another view');
      assert.deepEqual(all.Sponge, Sponge, 'the sponge stays');
      const { Brush, ...others } = all;
      assert.deepEqual(Brush, freeAt('wide', others, 'Brush', [19.5 * SQUARE, 8 * SQUARE]), 'the free place that is nearest to its mark');
      await agrees(h, 'top');
      await h.ttg((ttg) => ttg.link.control('reset', 'scene'));
      assert.deepEqual((await spots(h)).Brush, { c: 17, r: 7, quarter: 0 }, 'started over, it is where it belongs');
    });
    await check('the slots with real clicks: over each the outline shows, it goes in, and comes out again', async () => {
      const slots = { Towel: [['basin.edge', 'Basin', [-22, 16]], ['gotchii.top', 'Gotchii', null]], Brush: [['gotchii.side', 'Gotchii', [48, 8]]], Spoon: [['bowl.mush', 'Bowl', [0, -6]]], Sponge: [['basin.rim', 'Basin', [26, 14]], ['basin.water', 'Basin', [0, -10]]] };
      const seen = [];
      for (const [thing, all] of Object.entries(slots)) for (const [slot, host, by] of all) {
        // On him a use comes first, and over the water and the mush the first time: `Q` lays it there all the same.
        const isLaid = ['bowl.mush', 'gotchii.top'].includes(slot);
        await click(h, await over(h, thing));
        if (slot === 'basin.rim') await click(h, await over(h, 'Basin', [0, -10]));
        await h.page.mouse.move(...(await over(h, host, by ?? [0, -30])));
        if (isLaid) await press(h, 'KeyQ');
        else {
          assert.equal((await now(h)).does.spot?.slot, slot);
          await h.shot(`top-slot-${slot.replace('.', '-')}`);
          await click(h, await over(h, host, by));
        }
        assert.equal((await spots(h))[thing].slot, slot, `${thing} in ${slot}`);
        seen.push(slot);
        alone('wide', await spots(h), slot);
        await agrees(h, 'top');
        if (seen.length === 6) await h.shot('top-slots');
        await click(h, await over(h, thing));
        assert.equal((await hands(h)).right, thing, `${thing} comes out of ${slot}`);
        await say(h, 'top', `Toma puts the ${thing} on the Desk.`);
      }
      assert.deepEqual(seen.sort(), Object.keys(SLOTS).filter((slot) => !SLOTS[slot].isSaid).sort());
    });
    await check('on him: short is a poke, held still a press, moving a stroke; a tool rubs, a drag for each second', async () => {
      const at = await over(h, 'Gotchii');
      await listen(h);
      await click(h, at);
      await h.page.mouse.down();
      await settled(h);
      await h.shot('top-pressing');
      await h.page.mouse.up();
      await h.page.mouse.down();
      await h.page.mouse.move(at[0] + 60, at[1], { steps: 4 });
      await h.shot('top-stroking');
      await h.page.mouse.up();
      await settled(h);
      assert.deepEqual(await said(h), ['top Toma pokes Gotchii.', 'top Toma presses Gotchii.', 'top Toma strokes Gotchii.']);
      await say(h, 'top', 'Toma takes the Brush.');
      await listen(h);
      await h.page.mouse.move(...at);
      await h.page.mouse.down();
      await h.page.mouse.move(at[0] + 90, at[1], { steps: 4 });
      await h.page.mouse.move(at[0] - 60, at[1], { steps: 4 });
      await h.page.mouse.up();
      await settled(h);
      assert.deepEqual(await said(h), ['top Toma brushes Gotchii.']);
      // The dry sponge: refused once, and told why.
      await h.ttg((ttg) => ttg.link.control('reset', 'scene'));
      await say(h, 'top', 'Toma takes the Sponge.');
      await listen(h);
      await click(h, at);
      assert.deepEqual(await said(h), ['top Toma washes Gotchii. no']);
      assert((await told(h)).length > 5);
      await agrees(h, 'top');
    });
    await check('the action says in words what it does: squeeze, put down, look, and with both hands turn him inside out', async () => {
      const action = () => h.page.locator('[data-ui="action"]');
      await say(h, 'top', 'Toma dips the Sponge in the Basin.');
      assert.equal(await action().textContent(), 'Squeeze the sponge');
      await listen(h);
      await action().click();
      assert.deepEqual(await said(h), [], 'a picture only');
      assert.equal(await action().textContent(), 'Put the sponge down');
      await press(h, 'Space');
      assert.deepEqual(await said(h), ['top Toma puts Sponge on Desk.']);
      await h.page.mouse.move(...(await over(h, 'cactus')));
      assert.equal(await action().textContent(), 'Look around');
      await h.page.mouse.move(...(await over(h, 'calendar')));
      assert.equal(await action().textContent(), 'Look at the calendar');
      await h.page.locator('[data-ui="hand-both"]').click();
      await h.page.mouse.move(...(await over(h, 'Gotchii')));
      assert.equal(await action().textContent(), 'Turn Gotchii inside out');
      await h.shot('top-both');
      await press(h, 'KeyF');
      assert(await has(h, 'Gotchii is Inside Out.'));
      await agrees(h, 'top');
      await h.shot('top-inside-out');
      await press(h, 'KeyF');
      // The right button goes on to the next hand.
      assert.equal((await now(h)).mode, 'both');
      for (const mode of ['left', 'right', 'both', 'left', 'right']) {
        await click(h, await over(h, 'cactus'), 'right');
        assert.equal((await now(h)).mode, mode);
      }
    });
    await check('what is on the wall answers: the switches, the calendar, and a line for what the game knows nothing of', async () => {
      await listen(h);
      await click(h, await over(h, 'lamp'));
      assert.equal(await has(h, 'Lamp is On.'), false);
      await agrees(h, 'top');
      await click(h, await over(h, 'lamp'));
      await click(h, await over(h, 'radio'));
      // The calendar comes off the wall and asks nothing; its line is with the action. A press beside it hangs it back.
      await click(h, await over(h, 'calendar'));
      assert((await now(h)).sheet);
      await press(h, 'Escape');
      assert.equal((await now(h)).sheet, null);
      await h.page.mouse.move(...(await over(h, 'calendar')));
      await press(h, 'KeyF');
      await click(h, await over(h, 'poster'));
      assert.deepEqual(await said(h), ['top Toma pokes Lamp.', 'top Toma pokes Lamp.', 'top Toma pokes Radio.', 'top Toma looks at Calendar.', 'top Toma looks at Pictures.']);
      await listen(h);
      for (const id of ['books', 'pencils', 'cactus']) {
        await click(h, await over(h, id));
        assert.equal(await told(h), STRINGS.en[`own.${id}.line`].replace(/\s+/g, ' '));
      }
      assert.deepEqual(await said(h), []);
      await agrees(h, 'top');
      await click(h, await over(h, 'radio'));
    });
    await check('two things, one in each hand; the mode says which one works', async () => {
      await say(h, 'top', 'Toma takes the Sponge.');
      await say(h, 'top', 'Toma takes the Spoon.');
      assert.deepEqual(await hands(h), { left: 'Spoon', right: 'Sponge' });
      await agrees(h, 'top');
      await h.page.mouse.move(...(await over(h, 'Bowl')));
      await h.shot('top-two');
      assert.equal((await now(h)).does.sentence, 'Toma dips Spoon in Bowl.');
      await h.page.keyboard.press('Digit2');
      assert.equal((await now(h)).side, 'right');
      // With both full, nothing can be taken: what is held is put down.
      assert.equal((await now(h)).does.kind, 'put');
      await say(h, 'top', 'Toma puts the Sponge on the Desk.');
      await say(h, 'top', 'Toma puts the Spoon on the Desk.');
    });
    await check('no room: the hand keeps it, the panel says why, the game is not asked', async () => {
      await say(h, 'top', 'Toma takes the Towel.');
      const many = Array.from({ length: 70 }, (_, i) => `Box ${String.fromCharCode(65 + (i % 26))}${String.fromCharCode(97 + Math.floor(i / 26))}`).map((name) => `${name} is a Prop. ${name} is on the Desk.`).join(' ');
      await h.ttg((ttg, text) => ttg.link.control('set', text), many);
      alone('wide', await spots(h), 'full');
      await agrees(h, 'top');
      await listen(h);
      await click(h, await over(h, 'Sponge'));
      assert.deepEqual([await said(h), (await hands(h)).right], [[], 'Towel']);
      assert.equal(await told(h), 'There is no room left here. You keep the towel in your hand.');
      await h.shot('top-full');
    });
    await check('everything that can be done now can be done here', async () => {
      await h.ttg((ttg) => ttg.link.control('reset', 'scene'));
      for (const before of [[], ['Toma takes the Spoon.'], ['Toma takes the Sponge.'], ['Toma goes to the Mirror.'], ['Toma goes to the Floor.']]) {
        for (const each of before) await say(h, 'top', each);
        const lost = await h.ttg((ttg) => ttg.link.state.actions.map(({ sentence }) => sentence).filter((sentence) => !ttg.views[0].plan(sentence)));
        // The text lets him take what he holds already, which changes nothing.
        const { left, right } = await hands(h);
        assert.deepEqual(lost.filter((sentence) => ![`Toma takes ${left}.`, `Toma takes ${right}.`].includes(sentence)), []);
      }
      await agrees(h, 'top');
    });
    await check('time that goes by itself disturbs nothing; what another view did is told, what it was refused is not', async () => {
      // Started over he stays where he is.
      await h.ttg((ttg) => ttg.link.control('reset', 'scene'));
      await say(h, 'top', 'Toma goes to the Desk.');
      await press(h, 'KeyM');
      const before = await now(h);
      assert.equal(before.open, 'list');
      await h.shot('top-menu');
      await h.ttg((ttg) => ttg.link.control('pulse', 15));
      assert.deepEqual(await now(h), before);
      await h.ttg((ttg) => ttg.link.do('Toma washes Gotchii.', { by: 'told' }));
      assert.deepEqual(await now(h), before);
      await h.ttg((ttg) => ttg.link.do('Toma strokes Gotchii.', { by: 'told' }));
      assert.match(await told(h), /You run your hand/);
      await agrees(h, 'top');
      // A press beside a list closes it, and is no more than that.
      await press(h, 'KeyM');
      await listen(h);
      await click(h, await over(h, 'lamp'));
      assert.deepEqual([(await now(h)).open, await said(h)], [null, []]);
    });
    await check('the light: by day everywhere, after dusk where a lamp is; seven periods, seven pictures', async () => {
      const seen = [];
      for (const { id, at } of PERIODS) {
        await h.ttg((ttg, hour) => ttg.link.control('set', `Clock has Hour ${hour}. Bulb is not On.`), at[0]);
        assert.equal(await h.ttg((ttg) => ttg.link.state.time.period), id);
        const { count } = await colours(h);
        assert(count <= (isDark(id) ? 48 : 32), `${count} colours at ${id}`);
        seen.push(await picture(h));
        await h.shot(`top-${id}`);
      }
      assert.equal(new Set(seen).size, PERIODS.length);
      await h.ttg((ttg) => ttg.link.control('set', 'Lamp is not On.'));
      await h.shot('top-dark');
      await agrees(h, 'top');
      await h.ttg((ttg) => ttg.link.control('set', 'Bulb is On. Lamp is On.'));
    });
    await check('the page menu, the language, the vision and the skin', async () => {
      await press(h, 'KeyL');
      assert.equal(await h.ttg((ttg) => ttg.link.state.lang), 'fr');
      assert.match(await told(h), /Le bureau de Toma/);
      assert.equal(await h.page.locator('[data-ui="action"]').textContent(), 'Regarder la lampe');
      const was = await picture(h);
      await press(h, 'KeyV');
      assert.notEqual(await picture(h), was);
      await h.ttg((ttg) => ttg.page.set('vision', 'toma'));
      assert.equal(await picture(h), was);
      await h.ttg((ttg) => ttg.page.set('skin', 'ebony'));
      assert.notEqual(await picture(h), was, 'the hands have the skin of the setting');
      await h.shot('top-ebony');
      await h.ttg((ttg) => ttg.page.set('skin', 'beige'));
      await h.page.keyboard.press('o');
      assert.equal(await h.page.locator('[data-menu="show-top"]').getAttribute('aria-pressed'), 'true');
      await h.shot('top-page-menu');
      await h.page.keyboard.press('o');
      await h.page.locator('[data-ui="page-menu-open"]').click();
      await h.page.locator('[data-menu="lang-en"]').click();
      await h.page.locator('[data-menu="done"]').click();
      await h.page.waitForFunction(() => document.activeElement === document.body);
      // No button keeps the keys: after a click on one, Space is the hand's.
      await h.page.locator('[data-ui="hand-right"]').click();
      assert.equal(await h.page.evaluate(() => document.activeElement === document.body), true);
    });
  });
  await page({ query: 'fast=1&fresh=1&grid=1' }, async (h) => {
    await check('which hand works is kept over a reload, and mode= in the address says it', async () => {
      await h.page.locator('[data-ui="hand-both"]').click();
      await h.page.reload();
      await h.ready();
      assert.equal((await now(h)).mode, 'both');
      const url = h.page.url();
      await h.page.goto(`${url}&mode=left`);
      await h.ready();
      assert.equal((await now(h)).mode, 'left');
      await h.page.goto(`${url}&mode=right`);
      await h.ready();
      assert.equal((await now(h)).mode, 'right');
      await h.page.goto(url);
      await h.ready();
    });
    await check('grid=1 draws the squares, and only grid=1', async () => {
      const shown = async () => {
        await h.page.mouse.move(...(await square(h, 13, 1)));
        await settled(h);
        return picture(h, true);
      };
      await say(h, 'top', 'Toma takes the Brush.');
      const withGrid = await shown();
      await h.shot('top-grid');
      const without = h.page.url().replace('&grid=1', '');
      await h.page.reload();
      await h.ready();
      assert.equal(await shown(), withGrid);
      await h.page.goto(without);
      await h.ready();
      assert.notEqual(await shown(), withGrid);
    });
  });
}

if (isAsked('keys')) {
  await page({ query: 'fast=1&fresh=1&story=visitor' }, async (h) => {
    await check('the whole story with keys alone, a reload and another mount in the middle of it', async () => {
      await h.page.keyboard.press('ArrowRight');
      const half = 11;
      await drive(h, 'top', VISITOR, { to: half });
      await h.shot('top-story');
      assert.equal((await now(h)).used, 'keys');
      const [was, lay] = [await facts(h), await spots(h)];
      await again(h);
      assert.deepEqual([await facts(h), await spots(h)], [was, lay], 'found again');
      await agrees(h, 'top');
      await h.ttg(async (ttg) => {
        const root = document.querySelector('#root');
        ttg.views[0].unmount();
        if (root.childElementCount) throw new Error('something is left');
        const { mount } = await import('/src/views/top/index.js');
        ttg.views[0] = await mount({ root, link: ttg.link, page: ttg.page });
      });
      assert.deepEqual(await spots(h), lay, 'and after another mount');
      await h.page.keyboard.press('ArrowRight');
      const end = await drive(h, 'top', VISITOR, { from: half });
      assert.deepEqual([end.act.phase, end.time.period, (await now(h)).used], ['open', 'dawn', 'keys']);
    });
    await check('keys: arrows from thing to thing, with Shift one square; Enter, Q, F, T, M, B, G, 1 2 3, Esc', async () => {
      await h.page.goto(`${new URL(h.page.url()).origin}/?view=top&fast=1&fresh=1&story=visitor`);
      await h.ready();
      const seen = new Set();
      for (const key of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowRight', 'ArrowRight']) {
        await press(h, key);
        seen.add((await now(h)).on);
      }
      assert(seen.size >= 7, [...seen].join());
      const { aim } = await now(h);
      await press(h, 'Shift+ArrowDown', 'Shift+ArrowLeft');
      assert.deepEqual((await now(h)).aim, [aim[0] - SQUARE, aim[1] + SQUARE]);
      for (const [key, mode] of [['Digit1', 'left'], ['Digit3', 'both'], ['Digit2', 'right']]) {
        await press(h, key);
        assert.equal((await now(h)).mode, mode);
      }
      await press(h, 'KeyT');
      assert.deepEqual([(await now(h)).open, (await now(h)).entries[0]], ['list', 'Toma says Steps On The Stairs.']);
      await press(h, 'ArrowDown', 'ArrowDown', 'ArrowUp');
      assert.equal((await now(h)).index, 1);
      await press(h, 'Escape');
      assert.equal((await now(h)).open, null);
      await press(h, 'KeyB');
      assert.deepEqual((await now(h)).entries, ['Toma goes to Bed.', 'Toma goes to Window.', 'Toma goes to Mirror.', 'Toma goes to Floor.']);
      await press(h, 'Escape', 'KeyG');
      assert.equal(await here(h), 'Bed');
      await press(h, 'Shift+G');
      assert.equal(await here(h), 'Desk');
      await agrees(h, 'top');
    });
  });
}

if (isAsked('reach')) {
  await page({ query: 'fast=1&fresh=1' }, async (h) => {
    await check('the unseen buttons alone, without the picture: named by what they do, a sponge taken, dipped, rubbed, put down, another place', async () => {
      await h.page.evaluate(() => (document.querySelector('.top canvas').style.visibility = 'hidden'));
      const names = () => h.page.locator('.top .reach button').allTextContents();
      const use = async (pattern) => {
        const at = (await names()).findIndex((name) => pattern.test(name));
        assert(at >= 0, `${pattern} is not among: ${(await names()).join(' | ')}`);
        await h.page.locator('.top .reach button').nth(at).focus();
        await h.page.keyboard.press('Enter');
        await settled(h);
      };
      assert.equal(new Set(await names()).size, (await names()).length, 'no two have one name');
      await use(/Take the sponge/);
      assert.equal((await hands(h)).right, 'Sponge');
      await use(/Dip the sponge/);
      assert(await has(h, 'Sponge is Wet.'));
      const dirt = async () => Number((await facts(h)).find((fact) => /Gotchii has Dirt/.test(fact)).match(/[\d.]+\d/)[0]);
      const before = await dirt();
      await use(/^Gotchii\. Wash/);
      assert((await dirt()) < before, 'one full second of rubbing');
      await use(/^The towel\. Put the sponge down/);
      assert.equal((await hands(h)).right, null);
      await use(/^Stroke Gotchii/);
      await use(/Turn the radio on/);
      assert(await has(h, 'Radio is On.'));
      assert.match(await h.page.locator('.top [role="log"]').textContent(), /sponge/);
      await use(/Go to the bed/);
      assert.equal(await here(h), 'Bed');
      await agrees(h, 'top');
      // And the ones that are seen: the list opens, its first entry has the keys, Tab goes on.
      await h.page.locator('.top [data-ui="place"]').focus();
      await h.page.keyboard.press('Enter');
      assert.equal(await h.page.evaluate(() => document.activeElement.dataset.do), 'Toma goes to Desk.');
      await h.page.keyboard.press('Tab');
      assert.equal((await now(h)).index, 1);
      await h.page.keyboard.press('Shift+Tab');
      await h.page.keyboard.press('Enter');
      await settled(h);
      assert.equal(await here(h), 'Desk');
    });
  });
}

if (isAsked('moves')) {
  await page({ query: 'fresh=1' }, async (h) => {
    await check('as it moves: the letters come one by one, the hand goes after the mouse, a full second of rubbing is a wash', async () => {
      const first = await h.ttg((ttg) => ttg.views[0].now());
      assert.equal(first.open, 'tell');
      await h.page.mouse.move(...(await over(h, 'Sponge')));
      await h.page.waitForTimeout(400);
      await h.page.mouse.click(...(await over(h, 'Sponge')));
      await settled(h);
      await h.page.mouse.move(...(await over(h, 'Basin', [0, -8])), { steps: 6 });
      await h.page.waitForTimeout(250);
      await h.shot('top-moves-over');
      await h.page.mouse.down();
      await h.page.mouse.up();
      await h.page.waitForTimeout(200);
      await h.shot('top-moves-dip');
      await settled(h);
      assert(await has(h, 'Sponge is Wet.'));
      const [x, y] = await over(h, 'Gotchii');
      await h.page.mouse.move(x, y, { steps: 6 });
      await listen(h);
      await h.page.mouse.down();
      const start = Date.now();
      let i = 0;
      while (!(await said(h)).length && Date.now() - start < 6000) {
        await h.page.mouse.move(x + Math.sin(i / 2) * 60, y + Math.cos(i / 2) * 20);
        if (i++ === 12) await h.shot('top-moves-wash');
      }
      const took = Date.now() - start;
      await h.page.mouse.up();
      assert.deepEqual(await said(h), ['top Toma washes Gotchii.']);
      assert(took > 850, `after ${took} ms`);
      // Without a movement a press is one full second by itself.
      await settled(h);
      await listen(h);
      await h.page.mouse.move(x, y);
      await h.page.mouse.down();
      await h.page.mouse.up();
      assert.deepEqual(await said(h), []);
      await settled(h);
      assert.deepEqual(await said(h), ['top Toma washes Gotchii.']);
      await agrees(h, 'top');
    });
    await check('a stroke is one at its beginning and one for each full second; Enter held strokes too', async () => {
      await press(h, 'KeyQ');
      await settled(h);
      const [x, y] = await over(h, 'Gotchii');
      await h.page.mouse.move(x, y);
      await listen(h);
      await h.page.mouse.down();
      const start = Date.now();
      for (let i = 0; Date.now() - start < 1500; i++) await h.page.mouse.move(x + Math.sin(i / 3) * 50, y);
      await h.page.mouse.up();
      await settled(h);
      assert.deepEqual(await said(h), ['top Toma strokes Gotchii.', 'top Toma strokes Gotchii.']);
      await listen(h);
      await h.page.keyboard.down('Enter');
      await h.page.waitForTimeout(600);
      await h.shot('top-moves-stroke');
      await h.page.keyboard.up('Enter');
      await settled(h);
      assert.deepEqual(await said(h), ['top Toma strokes Gotchii.']);
    });
    await check('a candy, as it moves: from the jar round to his mouth, and then he chews', async () => {
      await h.page.mouse.move(...(await over(h, 'Jar')));
      await h.page.mouse.down();
      await h.page.mouse.up();
      await h.page.waitForFunction(() => window.__ttg.views[0].now().gesture === 'treat');
      await h.page.waitForTimeout(400);
      await h.shot('top-candy');
      await h.page.waitForFunction(() => window.__ttg.views[0].now().gesture !== 'treat');
      await h.shot('top-candy-mouth');
      await settled(h);
      await agrees(h, 'top');
    });
    await check('at the bed, as it moves: the crank goes round, he goes to the pillow, an end is drawn in, each in its time', async () => {
      await say(h, 'top', 'Toma goes to the Bed.');
      for (const [sentence, kind] of [['Toma winds the Musicbox.', 'wind'], ['Toma pokes the Musicbox.', 'crank'], ['Toma puts Gotchii on the Pillow.', 'carry'], ['Toma takes the Blanket.', null], ['Toma puts the Blanket on Gotchii.', null], ['Toma tucks the Blanket at the Left.', 'tuck'], ['Toma lifts Gotchii.', 'carry']]) {
        await h.ttg((ttg, said) => {
          window.seen = [];
          const look = () => (window.seen.push(ttg.views[0].now().gesture), (window.looking = requestAnimationFrame(look)));
          look();
          void ttg.link.do(said, { by: 'told' });
        }, sentence);
        await h.page.waitForFunction((want) => !want || window.seen.includes(want), kind);
        await settled(h);
        await h.page.evaluate(() => cancelAnimationFrame(window.looking));
        assert.equal((await now(h)).gesture, null, sentence);
        await agrees(h, 'top');
      }
      await say(h, 'top', 'Toma goes to the Desk.');
    });
    await check('to another place the picture goes dark and comes back; asked for elsewhere, the hand does it here', async () => {
      await h.page.keyboard.press('KeyG');
      await h.page.waitForTimeout(290);
      await h.shot('top-cut');
      await settled(h);
      await agrees(h, 'top');
      await h.ttg((ttg) => void ttg.link.do('Toma goes to the Desk.', { by: 'told' }));
      await settled(h);
      await h.ttg((ttg) => void ttg.link.do('Toma takes the Towel.', { by: 'told' }));
      await h.page.waitForTimeout(60);
      await h.shot('top-moves-taking');
      await settled(h);
      await agrees(h, 'top');
      await h.ttg((ttg) => void ttg.link.do('Toma dries Gotchii.', { by: 'told' }));
      await h.page.waitForTimeout(300);
      await h.shot('top-moves-elsewhere');
      await settled(h);
      await agrees(h, 'top');
    });
    await check('the colours of the next period come in steps, and it is quiet when nothing moves', async () => {
      await h.ttg((ttg) => void ttg.link.control('set', 'Clock has Hour 12.'));
      await settled(h);
      const noon = await picture(h);
      await h.ttg((ttg) => void ttg.link.control('set', 'Clock has Hour 23. Bulb is not On. Lamp is not On.'));
      const between = await picture(h);
      await settled(h);
      const night = await picture(h);
      assert(noon !== night && between !== night);
    });
  });
}

if (isAsked('places')) {
  await page({ query: 'fast=1&fresh=1&story=bedtime' }, async (h) => {
    await check('a story asks: told, then "go" or "stay"; the place button is marked until it is answered', async () => {
      await drive(h, 'top', TO_BED, { to: 2 });
      assert.equal(await asked(h), 'Bed');
      const isMarked = () => h.page.evaluate(() => document.querySelector('.top [data-ui="place"]').hasAttribute('data-asks'));
      assert.equal(await isMarked(), true);
      for (let i = 0; i < 20 && (await now(h)).open === 'tell'; i++) await h.page.locator('[data-ui="box-next"]').click();
      assert.deepEqual([(await now(h)).open, (await now(h)).entries], ['list', ['Toma goes to Bed.', 'Toma stays.']]);
      await h.shot('top-asked');
      await press(h, 'Escape');
      await h.page.locator('[data-ui="place"]').click();
      assert.deepEqual((await now(h)).entries.slice(0, 2), ['Toma goes to Bed.', 'Toma stays.']);
      await press(h, 'Escape');
      await say(h, 'top', 'Toma stays.');
      assert.deepEqual([await asked(h), await here(h), await isMarked()], [null, 'Desk', false]);
      await h.ttg((ttg) => ttg.link.control('reset', 'scene'));
      const state = await drive(h, 'top', TO_BED, {});
      assert.deepEqual([state.asked, state.here, state.act.beats.map(({ done }) => done)], [null, 'Bed', [true, true, false]]);
      await h.shot('top-asked-done');
      // The leaf on the wall has the story.
      await click(h, await over(h, 'story'));
      assert((await told(h)).length > 10);
      await agrees(h, 'top');
    });
    for (const by of ['mouse', 'keys']) await check(`round the five places, the brush carried to the bed, left, and fetched back: ${by}`, async () => {
      await h.page.goto(`${new URL(h.page.url()).origin}/?view=top&fast=1&fresh=1`);
      await h.ready();
      if (by === 'keys') await h.page.keyboard.press('ArrowRight');
      await drive(h, 'top', PLACES);
      assert.equal((await now(h)).used, by);
    });
    await check('every place works with the hands: brought there, put down, used, taken; each has its own picture', async () => {
      const seen = [];
      for (const place of ALL.slice(1)) {
        for (const each of ['Toma takes the Brush.', `Toma goes to the ${place}.`, 'Toma brushes Gotchii.', `Toma puts the Brush on the ${place}.`]) await say(h, 'top', each);
        alone('wide', await spots(h), place);
        await agrees(h, 'top');
        await h.shot(`top-${place.toLowerCase()}`);
        seen.push(await picture(h));
        for (const each of ['Toma strokes Gotchii.', 'Toma takes the Brush.', 'Toma goes to the Desk.', 'Toma puts the Brush on the Desk.']) await say(h, 'top', each);
      }
      assert.equal(new Set(seen).size, 4);
    });
    await check('everything around answers, at every place: a line of its own, or what the game has to say; the light by the hour', async () => {
      const seen = [];
      for (const place of ALL.slice(1)) {
        await h.ttg((ttg) => ttg.link.control('set', 'Clock has Hour 12.'));
        await say(h, 'top', `Toma goes to the ${place}.`);
        const { targets } = await now(h);
        for (const { id, thing } of targets.filter((one) => one.id !== 'Gotchii' && !['bulb', 'nightlamp', 'crank'].includes(one.id))) {
          await press(h, 'Escape');
          await listen(h);
          await click(h, await over(h, id));
          const line = await told(h);
          assert(line.length > 5, `${place}: ${id} says nothing`);
          if (!thing && id !== 'story') assert.equal(line, STRINGS.en[`own.${id}.line`].replace(/\s+/g, ' '), id);
          seen.push(id);
        }
        await press(h, 'Escape');
        const looks = [];
        for (const { at: [hour] } of PERIODS) {
          await h.ttg((ttg, at) => ttg.link.control('set', `Clock has Hour ${at}. Bulb is not On.`), hour);
          looks.push(await picture(h, true));
          await h.shot(`top-${place.toLowerCase()}-${await h.ttg((ttg) => ttg.link.state.time.period)}`);
        }
        assert.equal(new Set(looks).size, PERIODS.length, `${place}: seven periods`);
        await agrees(h, 'top');
        await say(h, 'top', 'Toma goes to the Desk.');
      }
      return seen.join(' ');
    });
    await check('a shut way: the list has it, and the game says why', async () => {
      await h.ttg((ttg, text) => ttg.link.control('open', text), SHUT);
      await h.page.locator('[data-ui="place"]').click();
      await h.page.locator('[data-do="Toma goes to Floor."]').click();
      await settled(h);
      assert.deepEqual([await told(h), await here(h)], ['Not while they are at the door.', 'Desk']);
      await agrees(h, 'top');
    });
  });
}

/** What a finger finds on the page: every button in it, large enough, and none over another. */
async function fingers(h, [width, height]) {
  const boxes = await h.page.evaluate(() => [...document.querySelectorAll('.top .buttons button, .top .views')].filter((node) => !node.hidden && node.dataset.ui !== 'box-next' && node.getBoundingClientRect().width > 1).map((node) => [node.dataset.ui ?? 'views', (({ left, top, right, bottom }) => ({ left, top, right, bottom }))(node.getBoundingClientRect())]));
  assert(boxes.length >= 4, String(boxes.map(([id]) => id)));
  for (const [id, box] of boxes) {
    assert(box.left >= 0 && box.top >= 0 && box.right <= width && box.bottom <= height, `${id} is not all in the page`);
    assert(box.right - box.left >= 44 && box.bottom - box.top >= 44, `${id} is too small`);
    for (const [other, one] of boxes) if (other !== id) assert(box.right <= one.left || one.right <= box.left || box.bottom <= one.top || one.bottom <= box.top, `${id} is over ${other}`);
  }
}
for (const [part, size] of [['phone', [390, 844]], ['side', [844, 390]]]) {
  if (!isAsked(part)) continue;
  await page({ query: 'fast=1&fresh=1&lang=fr&story=visitor', size, phone: true }, async (h) => {
    await check(`a phone at ${size.join('x')}, in French: the whole story with a finger`, async () => {
      await fingers(h, size);
      await h.shot(`top-${part}`);
      const first = await now(h);
      assert.equal((await colours(h)).size[0], 2);
      await drive(h, 'top', VISITOR, { touch: true, to: 5 });
      await h.shot(`top-${part}-wash`);
      assert(first);
      await drive(h, 'top', VISITOR, { touch: true, from: 5 });
      assert.deepEqual([await h.ttg((ttg) => ttg.page.touch), (await now(h)).used], [true, 'finger']);
      await h.shot(`top-${part}-end`);
    });
    await check(`a phone at ${size.join('x')}: a drag carries and never puts down; a tap on a free square does; press, menu, long list`, async () => {
      await h.page.goto(`${new URL(h.page.url()).origin}/?view=top&fast=1&fresh=1&lang=fr`);
      await h.ready();
      await say(h, 'top', 'Toma takes the Towel.', { touch: true });
      const plan = await h.ttg((ttg) => ttg.views[0].plan('Toma presses Gotchii.'));
      assert(plan);
      await listen(h);
      const cdp = await h.page.context().newCDPSession(h.page);
      const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at[0], y: at[1] }] : [] });
      const [from, to] = [await square(h, 2, 6), await square(h, 5, 2)];
      await touch('touchStart', from);
      for (let i = 1; i <= 6; i++) await touch('touchMove', [from[0] + ((to[0] - from[0]) * i) / 6, from[1] + ((to[1] - from[1]) * i) / 6]);
      await touch('touchEnd');
      await settled(h);
      assert.deepEqual([await said(h), (await hands(h)).right], [[], 'Towel']);
      const free = part === 'phone' ? [8, 8] : [8, 1];
      await h.page.touchscreen.tap(...(await square(h, ...free)));
      await settled(h);
      assert.deepEqual([await said(h), (await hands(h)).right], [['top Toma puts Towel on Desk.'], null]);
      alone(part === 'phone' ? 'upright' : 'wide', await spots(h), 'by a finger');
      await say(h, 'top', 'Toma presses Gotchii.', { touch: true });
      await say(h, 'top', 'Toma strokes Gotchii.', { touch: true });
      await say(h, 'top', 'Toma pokes Gotchii.', { touch: true });
      await h.page.locator('[data-ui="menu"]').tap();
      await h.shot(`top-${part}-menu`);
      for (const box of await h.page.evaluate(() => [...document.querySelectorAll('.top [data-index]:not(.away)')].map((node) => node.getBoundingClientRect().height))) assert(box >= 44, `a row of ${box} px`);
      await h.page.locator('[data-ui="list-more"]').tap();
      assert((await now(h)).index > 0);
      await h.page.locator('[data-ui="list-less"]').tap();
      await h.page.locator('[data-ui="menu"]').tap();
      assert.equal((await now(h)).open, null);
      await agrees(h, 'top');
    });
    await check(`a phone at ${size.join('x')}: round the five places with a finger, the brush carried`, async () => {
      await h.page.goto(`${new URL(h.page.url()).origin}/?view=top&fast=1&fresh=1&lang=fr`);
      await h.ready();
      await drive(h, 'top', PLACES, { touch: true, to: 11 });
      await h.shot(`top-${part}-window`);
      await drive(h, 'top', PLACES, { touch: true, from: 11 });
    });
  });
}

// ─── The bed: he is put to bed, by mouse and by finger ───

if (isAsked('bed')) for (const [size, phone] of [[[1280, 800], false], [[390, 844], true], [[844, 390], true]]) {
  await page({ query: `fast=1&fresh=1&story=bedtime${phone ? '&lang=fr' : ''}`, size, phone }, async (h) => {
    await check(`he is put to bed at ${size.join('x')}, ${phone ? 'with a finger' : 'with the mouse'}: the whole story, and found so after a reload`, async () => {
      const end = await drive(h, 'top', BEDTIME, { touch: phone, to: 5 });
      assert(end.facts.includes('Blanket is on Gotchii.'));
      await h.shot(`top-tuck-around-${size[0]}`);
      await drive(h, 'top', BEDTIME, { touch: phone, from: 5, to: 7 });
      await h.shot(`top-tuck-in-${size[0]}`);
      const { used, spots: lies } = await now(h);
      assert.equal(used, phone ? 'finger' : 'mouse');
      await again(h);
      assert.deepEqual(await spots(h), lies);
      assert((await h.ttg((ttg) => ttg.views[0].shown())).includes('Gotchii is Tucked In.'));
      const { act } = await drive(h, 'top', BEDTIME, { touch: phone, from: 7 });
      assert.notEqual(act.phase, 'stage');
    });
    await check(`the blanket at ${size.join('x')}: both hands tuck him in by the action button alone; it is taken off him; another view covers him`, async () => {
      await h.page.goto(`${new URL(h.page.url()).origin}/?view=top&fast=1&fresh=1`);
      await h.ready();
      await say(h, 'top', 'Toma goes to the Bed.', { touch: phone });
      await say(h, 'top', 'Toma takes the Blanket.', { touch: phone });
      await say(h, 'top', 'Toma puts the Blanket on Gotchii.', { touch: phone });
      const press_ = (name) => (phone ? h.page.locator(`[data-ui="${name}"]`).tap() : h.page.locator(`[data-ui="${name}"]`).click());
      await press_('hand-both');
      // A finger pokes him first: the hands are where it was.
      if (phone) await say(h, 'top', 'Toma pokes Gotchii.', { touch: true });
      else await h.page.mouse.move(...(await over(h, 'Gotchii')));
      await press_('hand-both');
      await settled(h);
      await h.shot(`top-tuck-both-${size[0]}`);
      await listen(h);
      for (const end of ['Left', 'Right']) {
        assert.equal((await now(h)).action, 'tuck', end);
        await press_('action');
        await settled(h);
      }
      assert.deepEqual(await said(h), ['top Toma tucks Blanket at Left.', 'top Toma tucks Blanket at Right.']);
      assert(await has(h, 'Gotchii is Tucked In.'));
      await agrees(h, 'top');
      await say(h, 'top', 'Toma takes the Blanket.', { touch: phone });
      assert.equal(await has(h, 'Blanket is on Gotchii.'), false);
      await say(h, 'top', 'Toma puts the Blanket on the Bed.', { touch: phone });
      for (const each of ['Toma takes the Blanket.', 'Toma puts the Blanket on Gotchii.', 'Toma tucks the Blanket at the Right.']) await h.ttg((ttg, sentence) => ttg.link.do(sentence, { by: 'told' }), each);
      await settled(h);
      const shown = await h.ttg((ttg) => ttg.views[0].shown());
      for (const fact of ['Blanket is on Gotchii.', 'Right End is Tucked.']) assert(shown.includes(fact), fact);
      await say(h, 'top', 'Toma goes to the Desk.', { touch: phone });
      await say(h, 'top', 'Toma goes to the Bed.', { touch: phone });
      assert(!(await h.ttg((ttg) => ttg.views[0].shown())).includes('Blanket is on Gotchii.'), 'it stayed where he sat');
      await agrees(h, 'top');
    });
    await check(`what keeps him company at ${size.join('x')}: beside him, on the pillow, the crank, the switch`, async () => {
      await h.page.goto(`${new URL(h.page.url()).origin}/?view=top&fast=1&fresh=1`);
      await h.ready();
      const all = [
        'Toma goes to the Bed.', 'Toma takes the Bottle.', 'Toma puts the Bottle at Gotchii.', 'Toma takes the Rabbit.', 'Toma puts the Rabbit at Gotchii.', 'Toma winds the Musicbox.', 'Toma pokes the Musicbox.', 'Toma pokes the Musicbox.',
        'Toma puts Gotchii on the Pillow.', 'Toma takes the Blanket.', 'Toma puts the Blanket on Gotchii.', 'Toma tucks the Blanket at the Left.', 'Toma tucks the Blanket at the Right.', 'Toma pokes the Nightstand Lamp.', 'Toma takes the Rabbit.', 'Toma puts the Rabbit on the Bed.', 'Toma lifts Gotchii.',
      ];
      for (const each of all) {
        const steps = await h.ttg((ttg, sentence) => ttg.views[0].plan(sentence), each);
        assert(steps && !JSON.stringify(steps).includes('"menu"'), `${each} is only in the menu`);
        await say(h, 'top', each, { touch: phone });
        await agrees(h, 'top');
      }
      await h.shot(`top-bed-near-${size[0]}`);
      // What is held works by the action button.
      const button = (name) => (phone ? h.page.locator(`[data-ui="${name}"]`).tap() : h.page.locator(`[data-ui="${name}"]`).click());
      for (const [thing, does] of [['Flashlight', ['Toma pokes Flashlight.', 'Toma pokes Flashlight.']], ['Musicbox', ['Toma winds Musicbox.', 'Toma pokes Musicbox.', 'Toma pokes Musicbox.']]]) {
        await say(h, 'top', `Toma takes the ${thing}.`, { touch: phone });
        await listen(h);
        for (const [i, each] of does.entries()) {
          await button('action');
          await settled(h);
          assert.deepEqual((await said(h)).slice(i), [`top ${each}`]);
          if (!i) await h.shot(`top-bed-${thing.toLowerCase()}-${size[0]}`);
        }
        await say(h, 'top', `Toma puts the ${thing} on the Bed.`, { touch: phone });
        await agrees(h, 'top');
      }
    });
    if (!phone) await check('everything that can be done at the bed can be done here, and the story by keys alone', async () => {
      for (const before of [[], ['Toma takes the Blanket.'], ['Toma puts the Blanket on Gotchii.'], ['Toma tucks the Blanket at the Left.'], ['Toma flips Gotchii.'], ['Toma takes the Rabbit.', 'Toma takes the Bottle.'], ['Toma puts the Rabbit at Gotchii.', 'Toma puts Gotchii on the Pillow.', 'Toma winds the Musicbox.']]) {
        for (const each of before) await say(h, 'top', each);
        const lost = await h.ttg((ttg) => ttg.link.state.actions.map(({ sentence }) => sentence).filter((sentence) => !ttg.views[0].plan(sentence)));
        const { left, right } = await hands(h);
        assert.deepEqual(lost.filter((sentence) => ![`Toma takes ${left}.`, `Toma takes ${right}.`].includes(sentence)), [], String(before));
      }
      await h.page.goto(`${new URL(h.page.url()).origin}/?view=top&fast=1&fresh=1&story=bedtime`);
      await h.ready();
      await h.page.keyboard.press('ArrowRight');
      await drive(h, 'top', BEDTIME);
      assert.equal((await now(h)).used, 'keys');
    });
  });
}

if (isAsked('candy')) for (const [size, phone] of [[[1280, 800], false], [[390, 844], true], [[844, 390], true]]) {
  await page({ query: 'fast=1&fresh=1', size, phone }, async (h) => {
    await check(`a press on the jar gives him a candy, by the hand that is free; a full one puts down what it holds; the last one gone, it is only looked at  ${size.join('x')}`, async () => {
      const press1 = async () => (phone ? h.page.touchscreen.tap(...(await over(h, 'Jar'))) : click(h, await over(h, 'Jar')));
      await listen(h);
      await press1();
      await settled(h);
      assert.deepEqual(await said(h), ['top Toma feeds Gotchii at Jar.']);
      assert.match(await told(h), /candy/i);
      if (!phone) {
        // By keys: the arrows to the jar, Enter.
        await press(h, 'ArrowUp');
        await listen(h);
        await say(h, 'top', 'Toma feeds Gotchii at the Jar.');
        assert.deepEqual([await said(h), (await now(h)).used], [['top Toma feeds Gotchii at Jar.'], 'keys']);
      }
      const was = phone ? 11 : 10;
      // A ball has no mouth: it is said, and none is gone.
      await say(h, 'top', 'Toma flips Gotchii.');
      await listen(h);
      await press1();
      await settled(h);
      assert.deepEqual([(await now(h)).gesture, await has(h, `Jar has Candies ${was}.`)], [null, true]);
      assert.match(await told(h), /inside out/);
      await say(h, 'top', 'Toma flips Gotchii.');
      await say(h, 'top', 'Toma takes the Brush.');
      const choose = (side) => (phone ? h.page.locator(`[data-ui="hand-${side}"]`).tap() : press(h, side === 'left' ? 'Digit1' : 'Digit2'));
      await choose('left');
      await listen(h);
      await press1();
      await settled(h);
      assert.deepEqual([await said(h), await hands(h)], [['top Toma feeds Gotchii at Jar.'], { left: null, right: 'Brush' }]);
      await choose('right');
      await listen(h);
      await press1();
      await settled(h);
      assert.deepEqual([await said(h), (await hands(h)).right], [['top Toma puts Brush on Desk.'], null]);
      await listen(h);
      for (let i = 0; i < 20 && !(await has(h, 'Jar is Empty.')); i++) {
        await press1();
        await settled(h);
      }
      assert.deepEqual(await said(h), Array(was - 1).fill('top Toma feeds Gotchii at Jar.'), 'twelve in all');
      await h.shot(`top-jar-empty-${size.join('x')}`);
      await listen(h);
      await press1();
      await settled(h);
      assert.deepEqual(await said(h), ['top Toma takes Jar.'], 'an empty one is only there to be carried');
      await agrees(h, 'top');
    });
  });
}

if (isAsked('calendar')) await page({ query: 'fresh=1', size: [390, 844], phone: true }, async (h) => {
  await check('as it moves, with a finger: it comes down from the wall, the hand points and goes away again, it goes back up', async () => {
    await say(h, 'top', 'Toma turns the Calendar "2026-12-25".', { touch: true, some: (steps) => steps.slice(0, steps.findIndex(({ wait }) => wait)) });
    await h.page.waitForTimeout(900);
    const { sheet } = await now(h);
    assert.deepEqual([sheet.on, sheet.over], ['2026-12-23', null]);
    await h.page.locator('.sheet [data-day="2026-12-25"]').tap();
    assert.equal((await now(h)).sheet.over, 'right');
    await h.page.waitForTimeout(350);
    await h.shot('top-month-pointing');
    await h.page.waitForTimeout(900);
    assert.equal((await now(h)).sheet.over, null);
    await h.shot('top-month-read');
    await h.page.locator('[data-ui="action"]').tap();
    await h.page.waitForTimeout(110);
    await h.shot('top-month-rising');
    await settled(h);
    assert.equal((await now(h)).sheet, null);
    await agrees(h, 'top');
  });
});
if (isAsked('calendar')) for (const [size, lang, phone] of [[[1280, 800], 'en', false], [[390, 844], 'fr', true], [[844, 390], 'fr', true]]) {
  await page({ query: `fast=1&fresh=1&lang=${lang}`, size, phone }, async (h) => {
    const date = () => h.ttg((ttg) => ttg.link.state.time.date);
    const sheet = async () => (await now(h)).sheet;
    const day = (id) => h.page.locator(`.sheet [data-day="${id}"]`);
    const onWall = async () => {
      // With a finger: the picture is carried along first, where the wall is not seen.
      if (phone) await say(h, 'top', 'Toma turns the Calendar "2026-12-25".', { touch: true, some: (steps) => steps.slice(0, steps.findIndex((step) => step.click)) });
      else await click(h, await over(h, 'calendar'));
      await settled(h);
    };
    const press_ = async (node) => {
      await (phone ? node.tap() : node.click());
      await settled(h);
    };
    await check(`the calendar in the hand at ${size.join('x')}: off the wall and back, the month read, a day chosen, the pages turned`, async () => {
      // On a phone on its side the words lie over the wall until they were read.
      for (let i = 0; i < 20 && size[0] === 844 && (await h.page.locator('[data-ui="box-next"]').isVisible()); i++) await h.page.locator('[data-ui="box-next"]').tap();
      await settled(h);
      await listen(h);
      const plan = await h.ttg((ttg) => ttg.views[0].plan('Toma turns the Calendar "2026-12-25".'));
      assert(plan);
      await onWall();
      assert.deepEqual([await said(h), (await sheet()).month], [[], '2026-12-23'], 'nothing is asked');
      // Every day is a button with a name, large enough, and today is marked.
      const days = await h.page.evaluate(() => [...document.querySelectorAll('.top .sheet [data-day]')].map((node) => ({ id: node.dataset.day, name: node.textContent, isToday: node.getAttribute('aria-current') === 'date', isCircled: node.hasAttribute('data-circled'), isPast: node.hasAttribute('data-past'), tab: node.tabIndex, box: (({ left, top, right, bottom }) => [left, top, right, bottom])(node.getBoundingClientRect()) })));
      assert.equal(days.length, 42);
      assert.deepEqual([days.filter(({ isToday }) => isToday).map(({ id }) => id), days.filter(({ tab }) => tab === 0).map(({ id }) => id)], [['2026-12-23'], ['2026-12-23']]);
      assert.match(days.find(({ id }) => id === '2026-12-25').name, lang === 'en' ? /^Friday, December 25, circled: His bath$/ : /^Vendredi 25 décembre, encerclé : Son bain$/);
      assert.equal(days.filter(({ isPast, id }) => isPast && id.startsWith('2026-12')).length, 22);
      if (phone) for (const { id, box: [l, t, r, b] } of days) assert(l >= 0 && t >= 0 && r <= size[0] && b <= size[1] && r - l >= 44 && b - t >= 44, `${id}: ${r - l}x${b - t}`);
      const label = () => h.page.locator('.top .sheet').getAttribute('aria-label');
      assert.match(await label(), lang === 'en' ? /December 2026/ : /décembre 2026/);
      await h.shot(`top-month-${size[0]}`);
      await agrees(h, 'top');
      await press_(day('2026-12-25'));
      assert.deepEqual([await said(h), await date()], [['top Toma turns Calendar "2026-12-25".'], '2026-12-25']);
      assert.match(await told(h), lang === 'en' ? /His bath/ : /Son bain/);
      await h.shot(`top-month-chosen-${size[0]}`);
      await agrees(h, 'top');
      await press_(h.page.locator('.sheet [data-page="after"]'));
      assert.match(await label(), lang === 'en' ? /January 2027/ : /janvier 2027/);
      assert.equal(await date(), '2026-12-25', 'to read a month is to choose nothing');
      await press_(h.page.locator('.sheet [data-page="before"]'));
      await press_(h.page.locator('.sheet [data-page="before"]'));
      await h.shot(`top-month-before-${size[0]}`);
      // A day of the neighbour month, in its corner.
      await press_(day('2026-12-02'));
      assert.deepEqual([await date(), await label().then((text) => /2026/.test(text) && !/ov/.test(text))], ['2026-12-02', true]);
      // Another view turns it: this one follows.
      await h.ttg((ttg) => void ttg.link.do('Toma turns the Calendar "2027-02-14".', { by: 'told' }));
      await settled(h);
      assert.equal(await h.page.locator('.sheet [aria-current="date"]').getAttribute('data-day'), '2027-02-14');
      assert.match(await label(), /2027/);
      await press_(h.page.locator('[data-ui="action"]'));
      assert.equal(await sheet(), null);
      assert.equal(await h.page.locator('.top .sheet').isVisible(), false);
      await agrees(h, 'top');
    });
    await check(`the calendar with ${phone ? 'a finger' : 'the keys'} at ${size.join('x')}, and under a story: read, and refused with a reason`, async () => {
      for (const id of ['2027-01-31', '2026-12-24', '2026-12-25']) {
        await say(h, 'top', `Toma turns the Calendar "${id}".`, { touch: phone });
        assert.equal(await date(), id);
      }
      if (!phone) {
        // It is there already: the arrows go over the edge of the month, the page keys over a whole one.
        const on = async () => (await sheet()).on;
        for (const [key, id] of [['ArrowRight', '2026-12-26'], ['ArrowDown', '2027-01-02'], ['ArrowUp', '2026-12-26'], ['PageDown', '2027-01-26'], ['PageUp', '2026-12-26'], ['ArrowLeft', '2026-12-25']]) {
          await press(h, key);
          assert.equal(await on(), id, key);
        }
        await h.shot('top-month-keys');
        await press(h, 'ArrowRight');
        await press(h, 'Enter');
        assert.equal(await date(), '2026-12-26');
        await press(h, 'Escape');
        assert.equal(await sheet(), null);
        // By the unseen buttons, as who hears the page read: the focus goes into the month, along with the arrows, and comes back.
        const focus = () => h.page.evaluate(() => (({ dataset: { day, thing } }) => day ?? thing ?? null)(document.activeElement));
        await h.page.locator('.top .reach [data-thing="calendar"]').focus();
        await listen(h);
        await press(h, 'Enter');
        assert.equal(await focus(), '2026-12-26');
        for (const [key, id] of [['ArrowRight', '2026-12-27'], ['PageDown', '2027-01-27'], ['ArrowDown', '2027-02-03'], ['ArrowLeft', '2027-02-02']]) {
          await press(h, key);
          assert.deepEqual([await focus(), await on()], [id, id], key);
        }
        assert.deepEqual(await said(h), []);
        await press(h, 'Enter');
        assert.deepEqual([await said(h), await focus()], [['top Toma turns Calendar "2027-02-02".'], '2027-02-02'], 'once');
        await press(h, 'ArrowRight', 'Space');
        assert.deepEqual([await said(h), await focus()], [['top Toma turns Calendar "2027-02-02".', 'top Toma turns Calendar "2027-02-03".'], '2027-02-03'], 'Space presses it too');
        await press(h, 'Shift+Tab');
        assert.equal(await h.page.evaluate(() => document.activeElement.dataset.page), 'after');
        await press(h, 'Enter');
        assert.equal(await h.page.locator('.top .sheet').getAttribute('aria-label').then((text) => /March 2027/.test(text)), true);
        await press(h, 'Escape');
        assert.deepEqual([await sheet(), await focus()], [null, 'calendar']);
        await h.page.evaluate(() => document.activeElement.blur());
        await say(h, 'top', 'Toma turns the Calendar "2026-12-25".');
      }
      await h.ttg((ttg) => void ttg.link.control('open', 'visitor'));
      await settled(h);
      for (let i = 0; i < 20 && (await now(h)).open === 'tell' && (await h.page.locator('[data-ui="box-next"]').isVisible()); i++) await h.page.locator('[data-ui="box-next"]').click();
      if (!(await sheet())) await onWall();
      const was = await date();
      await listen(h);
      await press_(day('2026-12-28'));
      assert.deepEqual([await date(), await said(h)], [was, ['top Toma turns Calendar "2026-12-28". no']]);
      assert.match(await told(h), lang === 'en' ? /^Not now\. While there is a story/ : /^Pas maintenant\./);
      await h.shot(`top-month-refused-${size[0]}`);
      await agrees(h, 'top');
      // To go somewhere else hangs it back.
      await h.ttg((ttg) => { ttg.link.control('reset', 'scene'); });
      await say(h, 'top', 'Toma goes to the Window.', { touch: phone });
      assert.equal(await sheet(), null);
      await agrees(h, 'top');
    });
  });
}

if (isAsked('beside')) for (const [size, phone] of [[[1280, 800], false], [[390, 844], true]]) {
  await page({ view: 'top,told', query: 'fast=1&fresh=1&story=visitor', size, phone }, async (h) => {
    await check(`beside the told view at ${size.join('x')}, driven through this one`, async () => {
      await drive(h, 'top', VISITOR, { touch: phone, others: ['told'] });
      await h.shot(`top-beside-${size[0]}`);
    });
    await check(`a pane has what the address of the page says: the mode (${size.join('x')})`, async () => {
      const pane = () => h.page.frames().find((frame) => /view=top/.test(frame.url()) && frame !== h.page.mainFrame());
      const { origin } = new URL(h.page.url());
      await h.page.goto(`${origin}/?view=top,told&fast=1&fresh=1&mode=left`);
      await h.ready();
      assert.deepEqual(await pane().evaluate(() => JSON.parse(localStorage['ttg:top'])), { format: 2, mode: 'left' });
    });
  });
}
console.log('view top ok');
