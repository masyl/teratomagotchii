#!/usr/bin/env bun
/**
 * The room in 3D as a view of the one game (docs/VIEWS.md parts 5.3 and 13.2): what a hand does to Gotchii is a sentence, and the numbers under the hand go on
 * all along. With a real mouse at 1280 × 800 and with a real finger at 390 × 844; what is seen is held against what the game says. → shots/view-3d-*.png
 *
 * What the hands take and put down is the 3D's own until C5: until then the tools are taken here by a hand as well, but not as the steps of a playthrough.
 */
import assert from 'node:assert/strict';
import { act, agrees } from './lib/drive.mjs';
import { launch } from './lib/harness.mjs';
import { pressBar } from './lib/bar.mjs';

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

for (const [size, phone] of [[[1280, 800], false], [[390, 844], true]]) {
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
      assert.deepEqual(await deeds(), ['Toma dries Gotchii.']);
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
      const said = await deeds();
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
        const said = await deeds();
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
      if (!(await has('Spoon is Loaded.'))) await tap('bowl');
      assert(await has('Spoon is Loaded.'));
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
      assert.deepEqual([await deeds(), await told()], [['Toma brushes Gotchii. (no)'], ['He is inside out: a smooth ball, no mouth and no hair. Turn him back first.']]);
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
      // The text washes him clean; the ink that is left keeps its dirt.
      await h.game((game) => {
        game.link.control('set', 'Sponge is Wet, has Water 4. Toma holds Sponge.');
        game.link.do('Toma washes Gotchii.');
        game.time.advance(1);
      });
      near((await facts()).Dirt, inked, 0.011, 'the dirt of the ink');
      near(await h.game((game) => game.gotchii.care.dirt), inked, 0.011, 'what shows');
      await h.game((game) => (game.link.control('set', 'Toma does not hold Sponge.'), game.controls.drop('all'), game.scenes.goTo('desk', { fade: 0 }), game.gotchii.reset(), game.time.advance(1)));
    });

    await check(`each deed by the way that the view itself says, and the picture agrees after each (${where})`, async () => {
      const once = async (sentence, tool, then) => {
        if (tool) await tap(tool);
        // (A spoon out of the bowl is full.)
        if (then && !(await has('Spoon is Loaded.'))) await tap(then);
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

console.log(failed.length ? `\n${failed.length} of ${count} FAILED: ${failed.join('; ')}` : `\nview-3d: ${count} checks passed`);
process.exitCode = failed.length ? 1 : 0;
