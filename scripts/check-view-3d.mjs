#!/usr/bin/env bun
/**
 * The room in 3D as a view of the one game (docs/VIEWS.md parts 5.3 and 13.2): what a hand does to Gotchii is a sentence, and the numbers under the hand go on
 * all along. With a real mouse at 1280 × 800 and with a real finger at 390 × 844; what is seen is held against what the game says. → shots/view-3d-*.png
 *
 * Then what the hands hold: the visitor's story from its first line to its last through the 3D's own pointer, with the facts of the game played alone after each step.
 * Then the bed: he is put to bed by the hands, and by another view (`bed` as the argument: that alone).
 */
import assert from 'node:assert/strict';
import { act, agrees, drive } from './lib/drive.mjs';
import { launch } from './lib/harness.mjs';
import { BEDTIME, PLACES, VISITOR } from './lib/playthrough.mjs';
import { pressBar } from './lib/bar.mjs';

/** `bun scripts/check-view-3d.mjs bed`: the bed alone; `wear`: what he wears alone; `toys`: what lies at the window, on the trunk and on the rug alone. */
const only = process.argv[2];
const SIZES = [[[1280, 800], false], [[390, 844], true]];
const failed = [];
let count = 0;
async function check(name, fn) {
  count += 1;
  try {
    const note = await fn();
    console.log(`ok    ${name}${note ? `  ${note}` : ''}`);
  } catch (err) {
    failed.push(name);
    console.log(`FAIL  ${name}\n      ${(err.stack ?? err.message).split('\n').slice(0, 14).join('\n      ')}`);
  }
}

/** Counts, in the page: every turn, and what Toma was told. */
const install = (game) => {
  window.turns = [];
  window.told = [];
  game.link.on(({ kind, ok, sentence, hand, refusal }) => window.turns.push({ kind, ok, sentence, hand, refusal }));
  game.events.on('story:say', ({ text }) => window.told.push(text));
};
/** His five numbers as the game has them. */
const FACTS = (game) => Object.fromEntries(['Hunger', 'Dirt', 'Tangle', 'Fatigue', 'Wetness'].map((what) => [what, Number(game.link.state.facts.find((fact) => fact.startsWith(`Gotchii has ${what} `))?.match(/[\d.]+(?=\.$)/)[0])]));
const near = (a, b, by, what) => assert(Math.abs(a - b) <= by, `${what}: ${a}, not ${b}`);

for (const [size, phone] of only ? [] : SIZES) {
  const where = `${size.join('x')}${phone ? ', a finger' : ''}`;
  const h = await launch({ query: 'fresh=1&mode=right&footsteps=0', size, phone });
  const warnings = [];
  h.page.on('console', (msg) => msg.text().includes('[ttg] the game did not take') && warnings.push(msg.text()));
  const cdp = phone ? await h.page.context().newCDPSession(h.page) : null;
  const finger = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  const pointer = {
    move: (x, y) => (phone ? pointer.isDown && finger('touchMove', [{ x, y }]) : h.page.mouse.move(x, y)),
    down: (x, y) => ((pointer.isDown = true), phone ? finger('touchStart', [{ x, y }]) : h.page.mouse.down()),
    up: () => ((pointer.isDown = false), phone ? finger('touchEnd', []) : h.page.mouse.up()),
  };
  const wait = (s) => h.game((game, s) => void game.time.advance(s), s);
  const at = (target) => h.game((game, target) => game.debug.screenOf(target), target);
  const facts = () => h.game((game, source) => (0, eval)(`(${source})`)(game), String(FACTS));
  const has = (fact) => h.game((game, fact) => game.link.state.facts.includes(fact), fact);
  const press = async ({ x, y }, seconds = 0.1) => {
    await pointer.move(x, y);
    await wait(0.5);
    await pointer.down(x, y);
    await wait(seconds);
    await pointer.up();
    await wait(0.8);
  };
  const tap = async (target) => press(await at(target));
  /** To and fro over a point for so long → his numbers in every frame, and for one second after. */
  async function rub({ x, y }, seconds, [wide, high] = [14, 6]) {
    const series = [];
    const frame = async () => series.push(await h.game((game) => (game.time.advance(1 / 60), { ...game.gotchii.care, wet: game.gotchii.wet })));
    await pointer.move(x, y);
    await wait(0.5);
    await pointer.down(x, y);
    for (let i = 1; i <= Math.round(seconds * 60); i++) {
      await pointer.move(x + Math.sin((i / 60) * 14) * wide, y + Math.cos((i / 60) * 9) * high);
      await frame();
    }
    await pointer.up();
    series.up = series.length;
    for (let i = 0; i < 60; i++) await frame();
    return series;
  }
  /** What was said since the last time: the sentences, in order. */
  const deeds = () => h.game(() => window.turns.splice(0).filter(({ kind }) => kind === 'do').map(({ sentence, ok }) => `${sentence}${ok ? '' : ' (no)'}`));
  const told = () => h.game(() => window.told.splice(0));
  /** So he is, and nothing is in the hands. */
  const fresh = async (care) => {
    await h.game((game, care) => {
      game.controls.drop('all');
      game.time.advance(0.5);
      game.objects.reset();
      game.gotchii.setCare({ hunger: 0, dirt: 0, tangle: 0, fatigue: 0, wet: 0, ...care });
      game.time.advance(1);
      window.turns.length = window.told.length = 0;
    }, care);
  };
  /** Down (−1) or up (1) all along: no way back, no jump; but that a hair more than a deed is let go once the hand is up. → the longest that it stood still between its first change and its last, s */
  function goesOn(series, name, way) {
    const all = series.map((each) => each[name]);
    const steps = all.slice(1).map((value, i) => (value - all[i]) * way);
    assert(Math.min(...steps.slice(0, series.up)) > -1e-6, `${name} went back by ${-Math.min(...steps)}`);
    assert(steps.slice(series.up).reduce((sum, step) => sum + Math.min(0, step), 0) > -0.053, `${name} came back`);
    assert(Math.max(...steps) < 0.012, `${name} jumped by ${Math.max(...steps)}`);
    const moving = steps.flatMap((step, i) => (step > 1e-6 ? [i] : []));
    return Math.max(...moving.slice(1).map((i, k) => i - moving[k])) / 60;
  }

  try {
    await h.game(install);
    await check(`a new game begins as the text says, in the picture too (${where})`, async () => {
      assert.deepEqual(await facts(), { Hunger: 0.5, Dirt: 0.6, Tangle: 0.6, Fatigue: 0.3, Wetness: 0 });
      assert.deepEqual(await h.game((game) => [game.gotchii.care, game.gotchii.wet]), [{ hunger: 0.5, dirt: 0.6, tangle: 0.6, fatigue: 0.3 }, 0]);
      await agrees(h, '3d');
    });

    await check(`a wash by hand: his dirt goes down in every frame, the game hears of it each second, and both end at the same (${where})`, async () => {
      await fresh({ dirt: 0.9, hunger: 0.4 });
      await tap('sponge');
      await tap('basin');
      assert.deepEqual(await h.game((game) => game.link.state.facts.filter((fact) => /^(Sponge (is Wet|has Water)|Right Hand holds)/.test(fact)).sort()), ['Right Hand holds Sponge.', 'Sponge has Water 4.', 'Sponge is Wet.']);
      await deeds();
      const series = await rub(await at('gotchii'), 2.5);
      const still = Math.max(goesOn(series, 'dirt', -1), goesOn(series, 'wet', 1));
      assert(still < 0.12, `it stood still for ${still} s`);
      assert.deepEqual(await deeds(), ['Toma washes Gotchii.', 'Toma washes Gotchii.']);
      const { Dirt, Wetness, Hunger } = await facts();
      const { dirt, wet } = series.at(-1);
      near(dirt, 0.9 - 2.3 * 0.25, 0.1, 'as fast as ever');
      near(Dirt, dirt, 0.011, 'the dirt of the game, with what was left of the third');
      near(Wetness, wet, 0.011, 'the wetness');
      assert.equal(Hunger, 0.4);
      await agrees(h, '3d');
      await h.shot(`view-3d-washed-${size[0]}`);
      return `${series[0].dirt.toFixed(2)} → ${dirt.toFixed(2)}, longest pause ${still.toFixed(2)} s`;
    });

    await check(`the sponge is good for four washes, then it is dry and Toma says so, once (${where})`, async () => {
      const series = await rub(await at('gotchii'), 3);
      assert.deepEqual(await deeds(), ['Toma washes Gotchii.', 'Toma washes Gotchii.', 'Toma washes Gotchii. (no)']);
      goesOn(series, 'dirt', -1);
      assert.deepEqual(await told(), ['The sponge is dry. Dip it in the basin first.']);
      const [words, aside] = await Promise.all(['story-caption', 'turn-left'].map((name) => h.page.locator(`[data-ui="${name}"]`).boundingBox()));
      assert(words.y + words.height <= aside.y || words.x >= aside.x + aside.width || (phone && words.y >= aside.y + aside.height), `the words are over the button to look aside: ${JSON.stringify([words, aside])}`);
      // In the language of the page, also when it changes while he plays.
      const speak = async () => {
        await pressBar(h.page, 'lang', (button) => (phone ? button.tap() : button.click()));
        await wait(1);
      };
      await speak();
      await rub(await at('gotchii'), 1.2);
      assert.deepEqual([await told(), await h.page.locator('[data-ui="story-caption"]').textContent()], [["L'éponge est sèche. Trempe-la d'abord dans la bassine."], "L'éponge est sèche. Trempe-la d'abord dans la bassine."]);
      await h.shot(`view-3d-dry-sponge-fr-${size[0]}`);
      await speak();
      await deeds();
      assert.deepEqual([await has('Sponge is Wet.'), await h.game((game) => !!game.objects.get('sponge').flags.wet), (await facts()).Dirt], [false, false, 0]);
      await tap('basin');
      assert.deepEqual([await has('Sponge is Wet.'), await has('Sponge has Water 4.')], [true, true]);
      await h.shot(`view-3d-dry-sponge-${size[0]}`);
    });

    await check(`the towel and the brush, the same way (${where})`, async () => {
      await fresh({ wet: 0.9 });
      await tap('towel');
      const dry = await rub(await at('gotchii'), 1.6);
      goesOn(dry, 'wet', -1);
      assert.deepEqual(await deeds(), ['Toma takes Towel.', 'Toma dries Gotchii.']);
      near((await facts()).Wetness, dry.at(-1).wet, 0.011, 'how wet he is');
      near(dry.at(-1).wet, 0.9 - 1.55 * 0.35, 0.07, 'as fast as ever');
      await fresh({ tangle: 0.9 });
      await tap('brush');
      const hair = await h.game((game) => {
        const { x, y, z } = game.gotchii.center();
        return game.debug.screenOf([x - 2.1, y + 6.4, z + 1.8]);
      });
      const brushed = await rub(hair, 2.2, phone ? [11, 2] : [18, 3]);
      goesOn(brushed, 'tangle', -1);
      const [took, ...said] = await deeds();
      assert.equal(took, 'Toma takes Brush.');
      assert(said.length >= 1 && said.length <= 2 && said.every((each) => each === 'Toma brushes Gotchii.'), said.join(' '));
      near((await facts()).Tangle, brushed.at(-1).tangle, 0.011, 'his tangle');
      await agrees(h, '3d');
    });

    await check(`damp, more comes undone under the brush: the picture goes there evenly, and the text says it (${where})`, async () => {
      const hair = await h.game((game) => {
        const { x, y, z } = game.gotchii.center();
        return game.debug.screenOf([x - 2.1, y + 6.4, z + 1.8]);
      });
      const fell = {};
      for (const [how, wet] of [['dry', 0], ['damp', 0.4]]) {
        await fresh({ tangle: 0.9, wet });
        await tap('brush');
        const brushed = await rub(hair, 1.7, phone ? [11, 2] : [18, 3]);
        goesOn(brushed, 'tangle', -1);
        const [took, ...said] = await deeds();
        assert.equal(took, 'Toma takes Brush.');
        assert(said.length >= 1 && said.every((each) => each === 'Toma brushes Gotchii.'), said.join(' '));
        const { Tangle, Wetness } = await facts();
        near(Tangle, brushed.at(-1).tangle, 0.011, `${how}: his tangle`);
        assert.equal(Wetness, wet);
        fell[how] = 0.9 - Tangle;
      }
      assert(fell.damp > 1.3 * fell.dry && fell.damp < 1.7 * fell.dry, JSON.stringify(fell));
      await agrees(h, '3d');
      return JSON.stringify(fell);
    });

    await check(`the spoon: a spoonful is one deed, the empty one says why not (${where})`, async () => {
      await fresh({ hunger: 0.8 });
      await tap('spoon');
      assert.equal(await has('Spoon is Loaded.'), false, 'empty at first');
      await tap('bowl');
      assert(await has('Spoon is Loaded.'));
      assert.deepEqual(await deeds(), ['Toma takes Spoon.', 'Toma dips Spoon in Bowl.']);
      const mouth = () => h.game((game) => game.debug.screenOf(game.gotchii.mouthWorld()));
      await press(await mouth(), 0.8);
      assert.deepEqual([await deeds(), await told()], [['Toma feeds Gotchii.'], []]);
      assert.deepEqual([(await facts()).Hunger, await has('Spoon is Loaded.'), await h.game((game) => !!game.objects.get('spoon').flags.loaded)], [0.6, false, false]);
      near(await h.game((game) => game.gotchii.care.hunger), 0.6, 0.001, 'what shows');
      await h.game((game) => (game.debug.moveTo([4, 0, 14]), game.time.advance(1)));
      await press(await mouth(), 0.8);
      assert.deepEqual([await deeds(), await told()], [['Toma feeds Gotchii. (no)'], ['The spoon is empty. Dip it in the bowl first.']]);
      assert.equal((await facts()).Hunger, 0.6);
    });

    await check(`a finger, a hand, a palm: once, and a stroke again with each full second (${where})`, async () => {
      await fresh({});
      await press(await at('gotchii'));
      assert.deepEqual(await deeds(), ['Toma pokes Gotchii.']);
      await press(await at('gotchii'), 1.5);
      assert.deepEqual(await deeds(), ['Toma presses Gotchii.']);
      await rub(await at('gotchii'), 2.6, phone ? [30, 8] : [60, 12]);
      assert.deepEqual(await deeds(), Array(3).fill('Toma strokes Gotchii.'));
      assert.deepEqual(await told(), []);
    });

    await check(`the action button with him in both hands turns him, and the text puts him to sleep (${where})`, async () => {
      await fresh({ fatigue: 0.9, tangle: 0.5 });
      const button = async () => (phone ? h.page.locator('[data-ui="action"]').tap() : h.page.keyboard.press('f'));
      await h.game((game) => game.controls.setMode('both'));
      const him = await at('gotchii');
      await press(him, 0.1);
      if (!(await has('Gotchii is Held.'))) await h.game((game) => (game.controls.setMode('both'), game.time.advance(0.5)));
      assert(await has('Gotchii is Held.'), 'taken in both hands');
      await deeds();
      await button();
      await wait(0.1);
      assert.deepEqual([await deeds(), await has('Gotchii is Inside Out.'), await has('Gotchii is Asleep.')], [['Toma flips Gotchii.'], true, true]);
      await wait(0.6);
      await h.shot(`view-3d-turning-${size[0]}`);
      // In the middle of a turn the button does nothing.
      await button();
      await wait(2.5);
      assert.deepEqual([await deeds(), await h.game((game) => [game.gotchii.flipped, game.gotchii.asleep])], [[], [true, true]]);
      near(await h.game((game) => game.gotchii.care.fatigue), 0.4, 0.011, 'his sleep');
      await agrees(h, '3d');
      await h.game((game) => (game.controls.drop('all'), game.controls.setMode('right'), game.time.advance(1)));
      await tap('brush');
      await rub(await at('gotchii'), 1.2);
      assert.deepEqual([await deeds(), await told()], [['Toma takes Brush.', 'Toma brushes Gotchii. (no)'], ['He is inside out: a smooth ball, no mouth and no hair. Turn him back first.']]);
      assert.equal((await facts()).Tangle, 0.5);
      await h.shot(`view-3d-inside-out-${size[0]}`);
      await h.game((game) => (game.controls.drop('all'), game.controls.setMode('both'), game.time.advance(1)));
      await press(await at('gotchii'), 0.1);
      await button();
      await wait(2.5);
      assert.deepEqual([await has('Gotchii is Inside Out.'), await h.game((game) => game.gotchii.flipped)], [false, false]);
    });

    await check(`what the text does not have goes into one sum: a marker, and the ink that a wash takes off (${where})`, async () => {
      await h.game((game) => (game.controls.drop('all'), game.controls.setMode('right'), game.time.advance(0.5)));
      await fresh({ dirt: 0.1 });
      await h.game((game) => (game.scenes.goTo('floor', { fade: 0 }), game.time.advance(1)));
      await tap('markers');
      const drawn = await rub(await at('gotchii'), 2, [30, 18]);
      goesOn(drawn, 'dirt', 1);
      const inked = await h.game((game) => game.gotchii.ink * 0.0016);
      assert(inked > 0.02, `${inked} of ink`);
      near((await facts()).Dirt, 0.1 + inked, 0.011, 'the ink is dirt in the game');
      assert(await h.game(() => window.turns.filter(({ kind, sentence }) => kind === 'report' && /Gotchii gains Dirt [\d.]+\./.test(sentence)).length > 1), 'said as it goes');
      await deeds();
      // A wash in words takes the dirt, and some of the ink (src/game/ink.js); the ink that is left keeps its dirt, neither more nor less.
      await h.game((game) => {
        game.link.control('set', 'Sponge is Wet, has Water 4. Toma holds Sponge.');
        game.link.do('Toma washes Gotchii.');
        game.time.advance(1);
      });
      const left = await h.game((game) => game.gotchii.ink * 0.0016);
      assert(left > 0.1 * inked && left < 0.9 * inked, `${left} of ${inked} is left`);
      near((await facts()).Dirt, left, 0.011, 'the dirt of the ink');
      near(await h.game((game) => game.gotchii.care.dirt), left, 0.011, 'what shows');
      await h.game((game) => (game.link.control('set', 'Toma does not hold Sponge. Sponge is on Desk.'), game.controls.drop('all'), game.scenes.goTo('desk', { fade: 0 }), game.gotchii.reset(), game.time.advance(1)));
    });

    await check(`each deed by the way that the view itself says, and the picture agrees after each (${where})`, async () => {
      const once = async (sentence, tool, then) => {
        if (tool) await tap(tool);
        if (then) await tap(then);
        await deeds();
        await act(h, '3d', sentence, { touch: phone });
        assert.deepEqual(await deeds(), [sentence]);
        await agrees(h, '3d');
        // Everything where it was, so that nothing lies in the way of the next.
        await h.game((game) => (game.controls.drop('all'), game.time.advance(0.5), game.objects.reset(), game.time.advance(1)));
      };
      await fresh({ hunger: 0.8, dirt: 0.75, tangle: 0.8, wet: 0.2 });
      for (const verb of ['pokes', 'presses', 'strokes']) await once(`Toma ${verb} Gotchii.`);
      await once('Toma washes Gotchii.', 'sponge', 'basin');
      assert.deepEqual(await facts(), { Hunger: 0.8, Dirt: 0.5, Tangle: 0.8, Fatigue: 0, Wetness: 0.45 }, 'exactly one');
      await once('Toma dries Gotchii.', 'towel');
      await once('Toma brushes Gotchii.', 'brush');
      await once('Toma feeds Gotchii.', 'spoon', 'bowl');
      const { Hunger, Dirt, Wetness } = await facts();
      assert.deepEqual([Hunger, Dirt, Wetness], [0.6, 0.5, 0.1]);
    });

    await check(`the page is loaded again: he is as the game has him, inside out without another turn (${where})`, async () => {
      await h.game((game) => (game.gotchii.setCare({ hunger: 0.3, dirt: 0.2, tangle: 0.1, fatigue: 0.8, wet: 0.4 }), game.gotchii.flip(true), game.time.advance(2.5), game.say.flush()));
      const said = await facts();
      near(said.Fatigue, 0.3, 0.011, 'he slept');
      await h.ttg((ttg) => ttg.own.store.save());
      await h.page.goto(h.page.url().replace('fresh=1&', ''));
      await h.ready();
      await h.game(install);
      const kept = await h.game((game) => game.store.peek('gotchii', 1));
      for (const key of ['care', 'wet', 'flipped', 'asleep']) assert(!(key in kept), `the record still has \`${key}\``);
      assert.deepEqual(await facts(), said);
      assert.deepEqual(await h.game((game) => [game.gotchii.flipped, game.gotchii.asleep, Math.round(game.gotchii.care.hunger * 100), Math.round(game.gotchii.wet * 100)]), [true, true, Math.round(said.Hunger * 100), Math.round(said.Wetness * 100)]);
      await wait(1);
      assert.deepEqual([await facts(), await deeds()], [said, []]);
      await agrees(h, '3d');
    });

    await check(`the game took all that was said (${where})`, async () => assert.deepEqual([warnings, await h.game((game) => game.debug.errors)], [[], []]));
  } finally {
    await h.close();
  }
}

// ─── What the hands hold ───

for (const [size, phone] of only ? [] : SIZES) {
  const where = `${size.join('x')}${phone ? ', a finger' : ''}`;
  for (const [name, playthrough, query] of [['the visitor’s story from its first line to its last', VISITOR, 'fast=1&fresh=1&story=visitor'], ['from place to place, the brush carried along, left at the bed and fetched', PLACES, 'fresh=1']]) {
    const h = await launch({ query: `${query}&mode=right&footsteps=0`, size, phone });
    try {
      await check(`${name}, by the hands of the room, with the facts of the game played alone after each step (${where})`, async () => {
        const cut = playthrough === VISITOR ? VISITOR.steps.indexOf('Toma dips the Spoon in the Bowl.') + 1 : PLACES.steps.indexOf('Toma goes to the Bed.', PLACES.going) + 1;
        const id = playthrough === VISITOR ? 'story' : 'places';
        await drive(h, '3d', playthrough, { to: cut, touch: phone });
        await h.shot(`view-3d-${id}-held-${size[0]}`);
        // (The clock of the page and of the game played alone are one from the beginning only.)
        await drive(h, '3d', playthrough, { from: cut, touch: phone });
        await h.shot(`view-3d-${id}-${size[0]}`);
        assert.deepEqual(await h.game((game) => game.debug.errors), []);
        return `${playthrough.steps.length} steps`;
      });
    } finally {
      await h.close();
    }
  }

  const h = await launch({ query: 'fresh=1&mode=right&footsteps=0', size, phone });
  const wait = (s) => h.game((game, s) => void game.time.advance(s), s);
  const does = (sentence) => act(h, '3d', sentence, { touch: phone });
  const tap = async (target) => {
    const { x, y } = await h.game((game, target) => game.debug.screenOf(target), target);
    if (phone) {
      await h.page.touchscreen.tap(x, y);
      await wait(0.9);
      return;
    }
    await h.page.mouse.move(x, y);
    await wait(0.5);
    await h.page.mouse.down();
    await wait(0.1);
    await h.page.mouse.up();
    await wait(0.9);
  };
  const deeds = () => h.game(() => window.turns.splice(0).filter(({ kind }) => kind === 'do').map(({ sentence, ok, hand }) => `${sentence}${hand ? ` ${hand}` : ''}${ok ? '' : ' (no)'}`));
  const told = () => h.game(() => window.told.splice(0));
  const set = (text) => h.game((game, text) => (game.link.control('set', text), game.time.advance(1), window.turns.splice(0), null), text);
  const facts = (of) => h.game((game, source) => game.link.state.facts.filter((fact) => new RegExp(source).test(fact)), of);
  const start = () => h.game((game) => (game.link.control('reset', 'scene'), game.controls.setMode('right'), game.time.advance(1), window.turns.splice(0), window.told.splice(0), null));
  const inHands = () => h.game((game) => ['left', 'right'].map((side) => game.controls.holding(side)?.id ?? null));
  try {
    await h.game(install);
    await check(`what the game refuses the hand does not get: it shakes, and he says why, once (${where})`, async () => {
      await set('Taking is Off.');
      await h.game((game) => {
        window.seen = [];
        for (const name of ['grab', 'refuse']) game.events.on(name, ({ id, why }) => window.seen.push([name, id, why ?? null]));
      });
      await tap('sponge');
      assert.deepEqual([await inHands(), await h.game(() => window.seen.splice(0)), await deeds()], [[null, null], [['refuse', 'sponge', 'told']], ['Toma takes Sponge. right (no)']]);
      const words = await told();
      assert.equal(words.length, 1, JSON.stringify(words));
      assert.equal(await h.page.locator('[data-ui="story-caption"]').textContent(), words[0]);
      await agrees(h, '3d');
      await set('Taking is On.');
      await tap('sponge');
      assert.deepEqual([await inHands(), await deeds(), await told()], [[null, 'sponge'], ['Toma takes Sponge. right'], []]);
      await agrees(h, '3d');
    });

    await check(`dipped once each time it goes in; a wet one is laid into the water, and is on the desk for the game (${where})`, async () => {
      await start();
      await tap('sponge');
      await tap('basin');
      await deeds();
      await tap('basin');
      assert.deepEqual([await inHands(), await h.game((game) => game.objects.get('sponge').slot)], [[null, null], 'basin.water']);
      assert.deepEqual((await deeds()).filter((said) => !said.includes('dips')), ['Toma puts Sponge on Desk. right']);
      assert.deepEqual(await facts('^Sponge (is (on|Wet)|has Water)'), ['Sponge has Water 4.', 'Sponge is Wet.', 'Sponge is on Desk.']);
      await agrees(h, '3d');
    });

    await check(`what another view does shows here: in that hand, at that place, back on the desk (${where})`, async () => {
      await start();
      const lies = () => h.game((game) => Object.fromEntries(['towel', 'brush', 'spoon'].map((id) => [id, game.objects.placeOf(id)])));
      await h.game((game) => (game.link.do('Toma takes Towel.', { hand: 'left' }), game.time.advance(1), null));
      assert.deepEqual(await inHands(), ['towel', null]);
      // In a hand that nobody drives it is in sight, over the table.
      const { y, at } = await h.game((game) => ({ y: game.objects.get('towel').object3D.position.y, at: game.debug.screenOf('towel') }));
      assert(y > 2 && at.x > 0 && at.x < size[0] && at.y > 0 && at.y < size[1], JSON.stringify({ y, at }));
      await agrees(h, '3d');
      await h.game((game) => (game.link.do('Toma takes Brush.'), game.time.advance(1), null));
      assert.deepEqual(await inHands(), ['towel', 'brush']);
      await agrees(h, '3d');
      await h.shot(`view-3d-both-hands-${size[0]}`);
      await h.game((game) => (game.link.do('Toma puts Towel on Desk.'), game.time.advance(1.5), null));
      assert.deepEqual([await inHands(), await h.game((game) => !!game.objects.get('towel').spot)], [[null, 'brush'], true]);
      await set('Spoon is not on Desk. Spoon is on Bed.');
      assert.deepEqual([await lies(), await h.game((game) => !!game.objects.get('spoon'))], [{ towel: 'desk', brush: 'desk', spoon: 'bed' }, false]);
      await agrees(h, '3d');
      await does('Toma puts the Brush on the Desk.');
      await does('Toma goes to the Bed.');
      assert.equal(await h.game((game) => !!game.objects.get('spoon')?.spot), true, 'it lies on the bed');
      await agrees(h, '3d');
      await does('Toma goes to the Desk.');
      await agrees(h, '3d');
      await h.game((game) => (game.link.control('reset', 'scene'), game.time.advance(1), null));
      assert.deepEqual(await lies(), { towel: 'desk', brush: 'desk', spoon: 'desk' });
      await agrees(h, '3d');
      assert.deepEqual((await deeds()).filter((said) => said.includes('(no)')), []);
    });

    await check(`the towel in both hands is one deed, and stays with the hand that keeps it (${where})`, async () => {
      await start();
      await h.game((game) => (game.controls.setMode('both'), null));
      await tap('towel');
      assert.deepEqual([await inHands(), await deeds(), await facts('Hand holds')], [['towel', 'towel'], ['Toma takes Towel. right'], ['Right Hand holds Towel.']]);
      await agrees(h, '3d');
      // The one hand is wanted elsewhere: it is in the other then, for the game too.
      await h.game((game) => (game.link.do('Toma takes Spoon.', { hand: 'left' }), game.time.advance(1), null));
      assert.deepEqual(await inHands(), ['spoon', 'towel']);
      await agrees(h, '3d');
      await deeds();
    });

    await check(`the page is loaded again with the wet sponge in the hand: it is in the hand, and as wet (${where})`, async () => {
      await start();
      await tap('sponge');
      await tap('basin');
      await does('Toma washes Gotchii.');
      const said = await facts('Sponge|Hand');
      assert(said.includes('Right Hand holds Sponge.') && said.includes('Sponge has Water 3.'), said.join(' '));
      await h.page.goto(h.page.url().replace('fresh=1&', ''));
      await h.ready();
      await h.game(install);
      await wait(1);
      assert.deepEqual([await facts('Sponge|Hand'), await inHands(), await deeds()], [said, [null, 'sponge'], []]);
      assert.deepEqual(await h.game((game) => [game.objects.get('sponge').flags.wet, game.objects.get('sponge').charge]), [true, 0.75]);
      assert.doesNotMatch(await h.game(async (game) => JSON.stringify(await game.store.peek('objects', 1))), /flags|charge/, 'the record of the picture');
      await agrees(h, '3d');
      await h.shot(`view-3d-reload-held-${size[0]}`);
      await does('Toma puts the Sponge on the Desk.');
      await agrees(h, '3d');
    });
  } finally {
    await h.close();
  }
}

// ─── The bed ───

for (const [size, phone] of only && !['bed', 'wear', 'toys'].includes(only) ? [] : SIZES) {
  const where = `${size.join('x')}${phone ? ', a finger' : ''}`;
  const h = await launch({ query: 'fast=1&fresh=1&story=bedtime&mode=right&footsteps=0', size, phone });
  const errors = [];
  h.page.on('console', (msg) => msg.text().includes('[ttg]') && errors.push(msg.text()));
  const after = (s = 1.5) => h.game((game, s) => void game.time.advance(s), s);
  const facts = () => h.game((game) => game.link.state.facts.filter((fact) => /Blanket|Tucked|^Nightstand Lamp is On/.test(fact) && !/^(Blanket|Nightstand Lamp) (has|belongs|is Prop)/.test(fact)).sort());
  const lies = () => h.game((game) => [game.objects.get('blanket')?.slot ?? null, game.gotchii.tucked]);
  /** As another view does it. */
  const other = async (...said) => {
    for (const each of said) {
      const { ok, refusal } = await h.game((game, each) => game.link.do(each).then(({ ok, refusal }) => ({ ok, refusal })), each);
      assert(ok, `${each} ${refusal}`);
      await after();
    }
  };
  const ON = ['Blanket is on Bed.', 'Blanket is on Gotchii.'];
  const IN = [...ON, 'Gotchii is Tucked In.', 'Left End is Tucked.', 'Right End is Tucked.'];
  const LIT = 'Nightstand Lamp is On.';
  const lit = [...IN, LIT].sort();
  try {
    await check(`he is put to bed, from the line to the end of the act, by the hands of the room (${where})`, async () => {
      await drive(h, '3d', BEDTIME, { to: BEDTIME.steps.length - 1, touch: phone });
      await after();
      await h.shot(`view-3d-bedtime-${size[0]}`);
      await drive(h, '3d', BEDTIME, { from: BEDTIME.steps.length - 1, touch: phone });
      assert.deepEqual(await lies(), ['gotchii.top', true]);
    });
    await check(`the page is loaded again: he is in it still; taken, it is off him (${where})`, async () => {
      await h.page.goto(h.page.url().replace('fresh=1&', '').replace('story=bedtime&', ''));
      await h.ready();
      await after();
      assert.deepEqual([await facts(), await lies()], [lit, ['gotchii.top', true]]);
      await agrees(h, '3d');
      await act(h, '3d', 'Toma takes the Blanket.', { touch: phone });
      assert.deepEqual([await facts(), await lies()], [[LIT, 'Right Hand holds Blanket.', 'Toma holds Blanket.'], [null, false]]);
      await agrees(h, '3d');
      await act(h, '3d', 'Toma puts the Blanket on the Bed.', { touch: phone });
      assert.deepEqual(await facts(), ['Blanket is on Bed.', LIT]);
      await agrees(h, '3d');
    });
    await check(`put to bed by another view, the room shows it; one end, turned over, taken along (${where})`, async () => {
      await other('Toma takes Blanket.', 'Toma puts Blanket on Gotchii.', 'Toma tucks Blanket at Left.');
      assert.deepEqual([await lies(), await h.game((game) => game.objects.get('blanket').ends())], [['gotchii.top', false], [true, false]]);
      await agrees(h, '3d');
      await other('Toma tucks Blanket at Right.');
      assert.deepEqual([await facts(), await lies()], [lit, ['gotchii.top', true]]);
      await agrees(h, '3d');
      await other('Toma flips Gotchii.');
      assert.deepEqual([await facts(), await lies()], [['Blanket is on Bed.', LIT], [null, false]]);
      // Over all of the ball, and gone from it when he is turned back.
      await other('Toma takes Blanket.', 'Toma puts Blanket on Gotchii.');
      assert.deepEqual([await facts(), await lies()], [[...ON, LIT], ['gotchii.cover', false]]);
      await agrees(h, '3d');
      await other('Toma flips Gotchii.', 'Toma takes Blanket.', 'Toma puts Blanket on Gotchii.', 'Toma tucks Blanket at Left.', 'Toma tucks Blanket at Right.', 'Toma goes to Window.');
      assert.deepEqual(await facts(), ['Blanket is on Bed.', LIT], 'it stays where he sat');
      await agrees(h, '3d');
      await other('Toma goes to Bed.');
      assert.deepEqual([await facts(), await lies()], [['Blanket is on Bed.', LIT], [null, false]]);
      await agrees(h, '3d');
    });
    await check(`the lamp on the nightstand is one switch for every view (${where})`, async () => {
      const isLit = () => h.game((game) => game.room.lights.get('nightstand'));
      await act(h, '3d', 'Toma pokes the Nightstand Lamp.', { touch: phone });
      assert.deepEqual([await facts(), await isLit()], [['Blanket is on Bed.'], false]);
      await agrees(h, '3d');
      await other('Toma pokes Nightstand Lamp.');
      assert.deepEqual([await facts(), await isLit()], [['Blanket is on Bed.', LIT], true]);
      await agrees(h, '3d');
      assert.equal(await h.game((game) => game.link.control('back', 'act').then(({ ok, why }) => ok || why)), true);
      await after(1);
      assert.equal(await isLit(), (await facts()).includes(LIT));
      await agrees(h, '3d');
    });
    const does = (sentence) => act(h, '3d', sentence, { touch: phone });
    /** At the bed, everything where it is at first. */
    const anew = async () => {
      await h.game((game) => (game.link.control('reset', 'scene'), null));
      await after(1);
      await other('Toma goes to Bed.');
    };
    const so = (...facts) => h.game((game, facts) => facts.map((fact) => game.link.state.facts.includes(`${fact}.`)), facts);
    const steady = async (what) => {
      await after(0.5);
      await agrees(h, '3d');
      const { asked, faults } = await h.game((game) => ({ asked: game.props.isWaiting, faults: game.debug.errors }));
      assert.deepEqual([asked, faults], [false, []], what);
    };
    await check(`what he wears, by the hands and by another view: put on, taken along to another place, off when he turns (${where})`, async () => {
      await h.game((game) => (game.link.control('reset', 'scene'), null));
      await after(1);
      await other('Toma goes to Mirror.');
      const on = () => h.game((game) => ['hat', 'sock'].map((id) => game.objects.get(id)?.slot));
      for (const step of ['Toma takes the Hat.', 'Toma pulls the Hat on Gotchii.']) await does(step);
      await steady('down over his eyes');
      assert.deepEqual([await on(), await so('Hat is on Gotchii', 'Hat is Pulled Down')], [['gotchii.eyes', null], [true, true]]);
      await does('Toma takes the Hat.');
      await other('Toma puts Hat on Gotchii.');
      for (const step of ['Toma takes the Sock.', 'Toma puts the Sock on Gotchii.']) await does(step);
      await steady('both on him');
      assert.deepEqual(await on(), ['gotchii.hat', 'gotchii.sock']);
      await h.shot(`view-3d-worn-${size[0]}`);
      await other('Toma goes to Desk.');
      await after(2);
      await steady('taken along');
      assert.deepEqual([await on(), await so('Hat is on Desk', 'Sock is on Gotchii')], [['gotchii.hat', 'gotchii.sock'], [true, true]]);
      await h.shot(`view-3d-worn-desk-${size[0]}`);
      await other('Toma flips Gotchii.');
      await after(2);
      await steady('turned over');
      assert.deepEqual([await on(), await so('Hat is on Gotchii', 'Sock is on Gotchii', 'Hat is on Desk')], [[null, null], [false, false, true]]);
      await other('Toma flips Gotchii.');
    });
    if (only === 'wear') continue;
    await check(`what lies on the rug, by the hands and by another view: taken, carried along, put down elsewhere, found there again (${where})`, async () => {
      await h.game((game) => (game.link.control('reset', 'scene'), null));
      await after(1);
      await other('Toma goes to Floor.');
      for (const step of ['Toma takes the Ball.', 'Toma puts the Ball on the Floor.', 'Toma takes the Paper.']) await does(step);
      await steady('the paper in the hand');
      await other('Toma goes to Desk.', 'Toma puts Paper on Desk.');
      await steady('on the desk');
      assert.deepEqual([await so('Paper is on Desk', 'Ball is on Floor'), await h.game((game) => game.objects.placeOf('paper'))], [[true, true], 'desk']);
      await other('Toma goes to Floor.', 'Toma takes Ball.');
      assert.equal(await h.game((game) => ['left', 'right'].some((side) => game.controls.holding(side)?.id === 'ball')), true);
      await other('Toma goes to Desk.');
      // It floats in the basin: no deed of its own, it is put down there.
      await h.game((game) => { const it = game.objects.get('ball'); game.controls.drop(it.heldBy[0], { force: true, spot: { slot: 'basin.water' } }); });
      await after(2);
      await steady('in the basin');
      assert.deepEqual([await so('Ball is on Desk', 'Paper is on Desk'), await h.game((game) => game.objects.get('ball').slot)], [[true, true], 'basin.water']);
      await h.shot(`view-3d-toys-${size[0]}`);
      await other('Toma goes to Mirror.', 'Toma takes Comb.', 'Toma puts Comb on Mirror.');
      await steady('at the mirror');
      await other('Toma goes to Window.', 'Toma takes Globe.', 'Toma puts Globe on Window.');
      await steady('at the window');
      await h.game((game) => (game.link.control('reset', 'scene'), null));
      await after(1);
    });
    await check(`how they are is the same here and in the game: fan, comb, markers, paper, globe, by the hands and by another view (${where})`, async () => {
      const set = (id) => h.game((game, id) => game.objects.get(id)?.setting(), id);
      const button = (id) => h.game((game, id) => { game.controls.entrust(game.objects.get(id), 'right'); game.time.advance(1); game.controls.action(); game.time.advance(1.5); }, id);
      await other('Toma goes to Window.');
      await button('handfan');
      assert.deepEqual([await set('handfan'), await so('Handfan is On')], [true, [true]]);
      await other('Toma fans Gotchii.', 'Toma pokes Handfan.');
      assert.equal(await set('handfan'), false);
      await other('Toma pokes Handfan.', 'Toma puts Handfan on Window.', 'Toma goes to Mirror.');
      await button('comb');
      assert.deepEqual([await set('comb'), await so('Comb has Style "spike"')], ['spike', [true]]);
      await other('Toma changes Comb.');
      assert.equal(await set('comb'), 'flat');
      await other('Toma puts Comb on Mirror.', 'Toma goes to Floor.', 'Toma takes Markers.', 'Toma opens Markers.', 'Toma draws on Paper.');
      const marks = () => h.game((game) => [game.objects.get('paper').setting(), game.link.state.paper]);
      const [here, there] = await marks();
      assert(here === there && here.includes('1'), here);
      // A line by the hand of the room, and the game has it.
      await h.game((game) => { const it = game.objects.get('paper'); const { x, z } = it.spot; const at = (dx) => game.camera.position.clone().set(x + dx, 0.5, z + 4); it.own.draw(at(-3), at(3), 3, 1); game.time.advance(1.5); });
      const [drawn, had] = await marks();
      assert(drawn === had && drawn.includes('3') && drawn.includes('1'), drawn);
      await h.shot(`view-3d-drawn-${size[0]}`);
      await other('Toma puts Markers on Floor.');
      await button('paper');
      assert.deepEqual([(await marks()).every((one) => /^\.+$/.test(one)), await so('Paper is Drawn On')], [true, [false]]);
      await other('Toma puts Paper on Floor.', 'Toma goes to Window.');
      assert.deepEqual([await set('handfan'), await so('Handfan is On')], [true, [true]], 'it goes on while he is away');
      await h.game((game) => (game.link.control('reset', 'scene'), null));
      await after(1);
      await other('Toma goes to Window.');
      assert.equal(await set('handfan'), false);
      await steady('at the end');
    });
    await check(`the photos: one of another view, one of the room's own, put elsewhere, torn there and here, found again after a reload (${where})`, async () => {
      const here = () => h.game((game) => game.objects.list.filter(({ id }) => id.startsWith('photo-')).map(({ id }) => id).sort());
      const known = () => h.game((game) => Object.keys(game.link.state.photos));
      await other('Toma goes to Mirror.', 'Toma takes Camera.', 'Toma pokes Camera.');
      assert.deepEqual([await here(), await known()], [['photo-1'], ['Photo One']]);
      await h.game((game) => { game.controls.entrust(game.objects.get('camera'), 'right'); game.time.advance(1); game.controls.action(); game.time.advance(3); });
      const own = await h.game((game) => [game.objects.get('photo-2').setting().picture === game.link.state.photos['Photo Two']?.picture, game.link.state.photos['Photo One'].picture !== game.link.state.photos['Photo Two']?.picture]);
      assert.deepEqual([await here(), await known(), own], [['photo-1', 'photo-2'], ['Photo One', 'Photo Two'], [true, true]]);
      await other('Toma puts Camera on Mirror.', 'Toma takes Photo One.', 'Toma shakes Photo One.');
      assert.equal(await h.game((game) => game.objects.get('photo-1').setting().isDeveloped), true);
      await h.shot(`view-3d-photos-${size[0]}`);
      await other('Toma goes to Bed.', 'Toma puts Photo One on Bed.');
      await steady('one at the bed');
      assert.deepEqual([await here(), await so('Photo One is on Bed', 'Photo Two is on Mirror')], [['photo-1'], [true, true]]);
      await h.game((game) => (game.store.save(), null));
      await h.page.reload();
      await h.ready();
      await after(2);
      assert.deepEqual([await here(), await known()], [['photo-1'], ['Photo One', 'Photo Two']]);
      await other('Toma takes Photo One.', 'Toma tears Photo One.');
      assert.deepEqual([await here(), await known()], [[], ['Photo Two']]);
      await other('Toma goes to Mirror.');
      assert.deepEqual(await here(), ['photo-2']);
      // Torn by the hand of the room: twice pressed.
      await h.game((game) => { game.controls.entrust(game.objects.get('photo-2'), 'right'); game.time.advance(16); game.controls.action(); game.time.advance(0.2); game.controls.action(); game.time.advance(1); });
      assert.deepEqual([await here(), await known(), await so('Toma holds Photo Two')], [[], [], [false]]);
      await steady('all torn');
    });
    await check(`the basin, the bowl, the jar and the pillow: taken and carried in another view and in the room (${where})`, async () => {
      const stands = () => h.game((game) => Object.fromEntries(['basin', 'bowl', 'jar', 'pillow'].map((id) => [id, (game.objects.list.find((it) => it.id === id)?.heldBy ?? []).join('+') || game.objects.placeOf(id)])));
      await other('Toma goes to Desk.', 'Toma takes Basin.');
      assert.equal((await stands()).basin, 'left+right', 'both hands round it');
      await other('Toma goes to Floor.', 'Toma puts Basin on Floor.', 'Toma goes to Desk.', 'Toma takes Jar.', 'Toma goes to Bed.', 'Toma puts Jar on Bed.');
      await steady('the jar at the bed');
      assert.deepEqual([await stands(), await so('Basin is on Floor', 'Jar is on Bed', 'Bowl is on Desk')], [{ basin: 'floor', bowl: 'desk', jar: 'bed', pillow: 'bed' }, [true, true, true]]);
      await h.shot(`view-3d-carried-${size[0]}`);
      // By the hands of the room.
      await h.game((game) => { game.controls.entrust(game.objects.get('pillow'), 'right'); game.time.advance(1); });
      assert.deepEqual(await so('Toma holds Pillow', 'Pillow is on Bed'), [true, false]);
      await h.game((game) => { game.controls.drop('all', { force: true }); game.time.advance(1.5); });
      assert.deepEqual([await so('Toma holds Pillow', 'Pillow is on Bed'), (await stands()).pillow], [[false, true], 'bed']);
      await steady('the pillow back');
    });
    await check(`the small TV: switched in another view it is on here, switched here the game knows (${where})`, async () => {
      const here = () => h.game((game) => { game.time.advance(1); return [game.room.telly.on, game.room.telly.level > 0, game.link.state.facts.includes('Television is On.')]; });
      await other('Toma goes to Floor.');
      assert.deepEqual(await here(), [false, false, false]);
      await other('Toma pokes Television.');
      assert.deepEqual(await here(), [true, true, true]);
      await h.game((game) => {
        const at = game.interactables.get('telly').pickCenter(game.camera.position.clone()).toArray();
        game.debug.moveTo(at);
        game.time.advance(0.35);
        game.debug.click(at);
        game.time.advance(0.6);
      });
      assert.deepEqual(await here(), [false, false, false]);
    });
    await check(`the glass: fogged and drawn on in another view it is so here, wiped by a finger here the game knows (${where})`, async () => {
      const here = () => h.game((game) => { game.time.advance(1); const { marks, isDrawn } = game.link.state.pane; return { fogged: game.room.part('window').pane.state().fogged, clear: marks.split('0').length - 1, isDrawn }; });
      await other('Toma goes to Window.', 'Toma takes Mister.', 'Toma mists Pane.');
      assert((await here()).fogged > 0.98);
      await other('Toma draws on Pane.');
      const drawn = await here();
      assert(drawn.fogged > 0.8 && drawn.fogged < 0.96 && drawn.isDrawn, JSON.stringify(drawn));
      await other('Toma puts Mister on Window.');
      await h.shot(`view-3d-glass-${size[0]}`);
      await h.game((game) => {
        const it = game.room.part('window').pane;
        const [a, b] = [it.point(22, 14), it.point(30, 14)];
        const point = game.camera.position.clone().set(...b);
        it.onStroke({ point, delta: point.clone().sub(point.clone().set(...a)), speed: 20 });
        game.time.advance(3);
      });
      await after(1);
      const now = await here();
      assert(now.clear > drawn.clear + 8, JSON.stringify([drawn, now]));
      await other('Toma goes to Floor.');
    });
    await check(`the weather: what is heard here the game knows, what a story says is heard here (${where})`, async () => {
      const here = () => h.game((game) => { game.time.advance(1); return [game.room.weather.sky, game.sound.active.join()]; });
      const known = async () => (await h.game((game) => game.link.state.facts.find((fact) => fact.startsWith('Window has Weather'))));
      await h.game((game) => (game.sound.set('rain', true), game.time.advance(1), null));
      await after(1);
      assert.deepEqual([await here(), await known()], [['rain', 'rain'], 'Window has Weather "rain".']);
      await h.game((game) => game.link.control('set', 'Window has Weather "storm".').then(() => null));
      await after(1);
      assert.deepEqual([await here(), await known()], [['storm', 'storm'], 'Window has Weather "storm".']);
      await h.game((game) => (game.sound.set('storm', false), game.time.advance(1), null));
      await after(1);
      assert.deepEqual([await here(), await known()], [['fair', ''], 'Window has Weather "fair".']);
    });
    await check(`the thermostat: turned in another view it stands so here, turned here the game knows (${where})`, async () => {
      const here = () => h.game((game) => { game.time.advance(1); return [game.room.temperature, game.link.state.facts.find((fact) => fact.startsWith('Thermostat has Degrees'))]; });
      await other('Toma raises Thermostat.');
      assert.deepEqual(await here(), [21, 'Thermostat has Degrees 21.']);
      await h.game((game) => ((game.room.temperature = 17), game.time.advance(1), null));
      await after(1);
      assert.deepEqual(await here(), [17, 'Thermostat has Degrees 17.']);
    });
    await check(`the geranium: watered in another view it stands up here, sprayed here the game knows (${where})`, async () => {
      const here = () => h.game((game) => { game.time.advance(4); return { ...game.room.part('window').plant.state(), game: game.link.state.plant, isThirsty: game.link.state.facts.includes('Geranium is Thirsty.') }; });
      await other('Toma goes to Window.');
      await h.game((game) => game.link.control('plant', { water: 0, grown: 0.5 }).then(() => null));
      let s = await here();
      assert(s.hangs > 0.9 && s.water < 0.01 && Math.abs(s.grown - 0.5) < 0.01 && s.isThirsty, JSON.stringify(s));
      await other('Toma takes Mister.', 'Toma mists Geranium.');
      s = await here();
      assert(s.hangs === 0 && Math.abs(s.water - 0.6) < 0.01 && !s.isThirsty, JSON.stringify(s));
      await h.game((game) => { game.room.part('window').plant.mist(1); return null; });
      await here();
      await after(1.5);
      s = await here();
      assert(s.water > 0.79 && Math.abs(s.water - s.game.water) < 0.01, JSON.stringify(s));
      await other('Toma puts Mister on Window.');
    });
    if (only === 'toys') continue;
    await check(`the bottle and the rabbit beside him, by the hands and by another view; lifted away from them he is alone (${where})`, async () => {
      await anew();
      const both = ['Bottle is at Gotchii', 'Rabbit is at Gotchii', 'Gotchii is Warm'];
      const near = () => h.game((game) => ['bottle', 'rabbit'].map((id) => game.bed.isBeside(id)));
      assert.deepEqual([await so(...both), await near()], [[false, false, false], [false, false]]);
      for (const step of ['Toma takes the Bottle.', 'Toma puts the Bottle at Gotchii.', 'Toma takes the Rabbit.', 'Toma puts the Rabbit at Gotchii.']) await does(step);
      await steady('by the hands');
      assert.deepEqual([await so(...both), await near()], [[true, true, true], [true, true]]);
      await h.shot(`view-3d-company-${size[0]}`);
      await other('Toma takes Bottle.', 'Toma puts Bottle on Bed.', 'Toma takes Rabbit.', 'Toma puts Rabbit on Bed.');
      assert.deepEqual([await so(...both), await near()], [[false, false, false], [false, false]]);
      await other('Toma takes Bottle.', 'Toma puts Bottle at Gotchii.', 'Toma takes Rabbit.', 'Toma puts Rabbit at Gotchii.');
      await steady('by another view');
      assert.deepEqual([await so(...both), await near()], [[true, true, true], [true, true]]);
      await other('Toma goes to Window.', 'Toma goes to Bed.');
      await steady('back again');
      assert.deepEqual(await so(...both), await near().then(([bottle, rabbit]) => [bottle, rabbit, bottle]));
    });
    await check(`he sits on the pillow, and comes off it, by the hands and by another view (${where})`, async () => {
      await anew();
      const on = async () => [...(await so('Gotchii is on Pillow', 'Gotchii is on Bed', 'Pillow is on Bed')), await h.game((game) => game.interactables.get('gotchii').slot)];
      await does('Toma puts Gotchii on the Pillow.');
      await steady('on it');
      assert.deepEqual(await on(), [true, true, true, 'pillow.seat']);
      await h.shot(`view-3d-pillow-${size[0]}`);
      await does('Toma lifts Gotchii.');
      await steady('off it');
      assert.deepEqual(await on(), [false, true, true, null]);
      await h.game((game) => (game.controls.setMode('right'), null));
      await other('Toma puts Gotchii on Pillow.');
      assert.deepEqual(await on(), [true, true, true, 'pillow.seat']);
      await other('Toma lifts Gotchii.');
      await steady('off it again');
      assert.deepEqual(await on(), [false, true, true, null]);
    });
    await check(`the music box is wound here and there, stopped with a finger, and runs down; the flashlight (${where})`, async () => {
      await anew();
      const box = async () => [...(await so('Musicbox is On', 'Musicbox is Wound')), await h.game((game) => Boolean(game.objects.get('musicbox').playing()))];
      await does('Toma takes the Musicbox.');
      await does('Toma winds the Musicbox.');
      assert.deepEqual(await box(), [true, true, true]);
      await does('Toma puts the Musicbox on the Bed.');
      await does('Toma pokes the Musicbox.');
      assert.deepEqual(await box(), [false, true, false]);
      await other('Toma pokes Musicbox.');
      assert.deepEqual(await box(), [true, true, true]);
      // What he does meanwhile does not shorten it here: it plays for as long as its spring.
      await other('Toma strokes Gotchii.', 'Toma strokes Gotchii.', 'Toma strokes Gotchii.', 'Toma strokes Gotchii.');
      assert.deepEqual(await box(), [true, true, true]);
      await h.shot(`view-3d-musicbox-${size[0]}`);
      await after(30);
      assert.deepEqual(await box(), [false, false, false], 'run down');
      await other('Toma winds Musicbox.');
      assert.deepEqual(await box(), [true, true, true]);
      await after(40);
      assert.deepEqual(await box(), [false, false, false], 'run down');
      // Left behind it goes down with what he does elsewhere, and is silent when he comes back.
      await other('Toma winds Musicbox.', 'Toma goes to Desk.');
      assert.deepEqual(await so('Musicbox is On', 'Musicbox is Running'), [true, false]);
      await other('Toma strokes Gotchii.', 'Toma strokes Gotchii.', 'Toma strokes Gotchii.', 'Toma strokes Gotchii.');
      assert.deepEqual(await so('Musicbox is On', 'Musicbox is Wound'), [false, false], 'down while he was away');
      await other('Toma goes to Bed.');
      assert.deepEqual(await box(), [false, false, false], 'silent when he is back');
      const lit = async () => [...(await so('Flashlight is On')), await h.game((game) => game.objects.get('flashlight').isLit())];
      await does('Toma takes the Flashlight.');
      await does('Toma pokes the Flashlight.');
      assert.deepEqual(await lit(), [true, true]);
      await other('Toma pokes Flashlight.');
      assert.deepEqual(await lit(), [false, false]);
      await steady('at the end');
    });
    await check(`the game took all that was said (${where})`, async () => assert.deepEqual([errors, await h.game((game) => game.debug.errors)], [[], []]));
  } catch (err) {
    await h.shot('view-3d-bed-failed').catch(() => {});
    throw err;
  } finally {
    await h.close();
  }
}

console.log(failed.length ? `\n${failed.length} of ${count} FAILED: ${failed.join('; ')}` : `\nview-3d: ${count} checks passed`);
process.exitCode = failed.length ? 1 : 0;
