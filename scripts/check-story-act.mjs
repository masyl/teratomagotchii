#!/usr/bin/env bun
/**
 * The act and its beats in the game (docs/STORY.md part 9, ARCHITECTURE §16), every package real: a story from its line to its end with
 * the hands, what shows of it on a wide and on a narrow screen, a reload in the middle, going back, and the test panel.
 * → shots/story-act-*.png, shots/story-panel*.png
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { pressBar } from './lib/bar.mjs';

const SIZES = { wide: [1280, 800], narrow: [390, 844] };

async function check(name, fn) {
  await fn();
  console.log(`ok  ${name}`);
}

/** Launch, run, close; a warning of the story fails too. */
async function run(options, body) {
  const h = await launch({ ...options, query: ['footsteps=0', options.query].filter(Boolean).join('&') });
  h.page.on('console', (msg) => /no text for|\[ttg\] story/.test(msg.text()) && h.errors.push(msg.text()));
  const g = h.game;
  const ui = (name) => h.page.locator(`[data-ui="${name}"]`);
  const kit = {
    h,
    g,
    ui,
    advance: (seconds) => g((game, s) => void game.time.advance(s), seconds),
    act: () => g((game) => game.story.act()),
    done: () => g((game) => game.story.act().beats.map((beat) => beat.done)),
    boxes: () => ui('story-beats').locator('li').evaluateAll((all) => all.map((li) => [li.textContent, li.getAttribute('aria-checked')])),
    period: () => g((game) => game.clock.period()),
    async reload() {
      await g((game) => game.store.save().then(() => null));
      await h.page.reload();
      await h.page.waitForFunction(() => window.__game?.ready);
      await g((game) => game.ready.then(() => null));
      await kit.advance(0.1);
    },
    /** What the act shows is inside the screen, cut off nowhere, not over Gotchii, and its buttons take the press. */
    async fits() {
      const { box, wide, him, buttons } = await g((game) => {
        const root = document.querySelector('[data-ui="story-act"]');
        const { left, top, right, bottom } = root.getBoundingClientRect();
        const { x, y } = game.debug.screenOf('gotchii');
        const [cx, cy, cz] = game.gotchii.center().toArray();
        const up = game.debug.screenOf([cx, cy + game.gotchii.radius, cz]);
        return {
          box: { left, top, right, bottom },
          wide: [root, ...root.querySelectorAll('*')].some((n) => n.scrollWidth > n.clientWidth + 1),
          him: { x, y, r: Math.hypot(up.x - x, up.y - y) },
          buttons: [...root.querySelectorAll('button')].map((b) => {
            const r = b.getBoundingClientRect();
            return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b;
          }),
        };
      });
      const { width, height } = h.page.viewportSize();
      assert(box.left >= 0 && box.top >= 0 && box.right <= width && box.bottom <= height && !wide, JSON.stringify(box));
      const far = Math.hypot(Math.max(box.left - him.x, 0, him.x - box.right), Math.max(box.top - him.y, 0, him.y - box.bottom));
      assert(far > him.r, `over Gotchii: ${JSON.stringify({ box, him })}`);
      assert(buttons.length > 0 && buttons.every(Boolean), 'a button is covered');
    },
  };
  try {
    await body(kit);
  } finally {
    await h.close();
  }
}

for (const [name, size] of Object.entries(SIZES)) {
  await run({ size, query: 'story=bedtime' }, async ({ h, g, ui, advance, act, done, boxes, period, reload, fits }) => {
    await check(`${name}: the act is open and shows nothing; the line begins the story`, async () => {
      await advance(0.1);
      assert.deepEqual([(await act()).phase, await ui('story-act').isVisible()], ['open', false]);
      await ui('story').click();
      await advance(0.1);
      assert.deepEqual(await ui('story-lines').locator('button').allTextContents(), ['Time for bed, you.']);
      await ui('story-lines').locator('button').click();
      await advance(0.1);
      await ui('story').click();
      assert.equal(await ui('story-act-title').textContent(), 'Tuck him in');
      assert.deepEqual(await boxes(), [['Put the lamp out', 'false'], ['Take him to the bed', 'false'], ['Tuck the blanket in, left and right', 'false']]);
      assert.equal(await g((game) => game.story.lines()), '', 'no line that begins a story while one is on the stage');
      assert.equal(await ui('story-end-act').count(), 0);
      await fits();
      const covers = () => g((game) => (({ x, y }) => document.elementFromPoint(x, y)?.id)(game.debug.screenOf('lamp')));
      assert.equal(await covers(), 'view', 'the lamp that has to be put out can be touched');
      if (name === 'wide') {
        await h.page.setViewportSize({ width: 768, height: 1024 });
        await advance(0.1);
        assert.equal(await covers(), 'view', 'on an upright tablet too');
        await h.page.setViewportSize({ width: size[0], height: size[1] });
        await advance(0.1);
      }
      await h.shot(`story-act-stage-${name}`);
    });

    await check(`${name}: a beat ticks when it happens and stays ticked; a reload brings the act back`, async () => {
      await g((game) => (game.scenes.setLamp(false), game.time.advance(0.2)));
      assert.deepEqual(await done(), [true, false, false]);
      assert.equal(await ui('story-go').textContent(), 'Go to: Bed');
      await g((game) => (game.scenes.setLamp(true), game.time.advance(0.2)));
      const before = await act();
      assert.deepEqual(before.beats.map((beat) => beat.done), [true, false, false]);
      await reload();
      assert.deepEqual(await act(), before);
      assert.deepEqual((await boxes()).map(([, ticked]) => ticked), ['true', 'false', 'false']);
    });

    await check(`${name}: to the bed, and the blanket tucked in with the hands: resolved, with its ending`, async () => {
      await g((game) => (game.controls.setMode('right'), game.scenes.goTo('bed'), game.time.advance(2)));
      assert.deepEqual(await done(), [true, true, false]);
      await fits();
      await h.shot(`story-act-bed-${name}`);
      await g((game) => {
        const tap = (target, t = 0.7) => {
          game.debug.moveTo(target);
          game.time.advance(0.5);
          const { x, y } = game.debug.screenOf(target);
          game.debug.pointer('down', x, y);
          game.time.advance(0.12);
          game.debug.pointer('up', x, y);
          game.time.advance(t);
        };
        tap('blanket');
        tap('gotchii', 1.5);
        for (const side of [-1, 1]) {
          const { x, y, z } = game.gotchii.center();
          tap([x + side * 5, y - 2, z + 4]);
        }
        game.debug.moveTo([24, 0, 12]);
        game.time.advance(1);
      });
      assert.equal(await g((game) => game.gotchii.tucked), true);
      assert.equal((await act()).phase, 'epilogue');
      assert.equal(await ui('story-ending').textContent(), 'He is warm and tucked in.');
      assert((await boxes()).every(([, ticked]) => ticked === 'true'));
      assert.equal(await ui('story-give-up').count(), 0);
      await fits();
      await h.shot(`story-act-epilogue-${name}`);
    });

    await check(`${name}: in French, the French texts`, async () => {
      await g((game) => (game.i18n.setLang('fr'), game.time.advance(0.1)));
      assert.deepEqual([await ui('story-act-title').textContent(), await ui('story-ending').textContent(), await ui('story-end-act').textContent()], ['Le border', 'Il est au chaud, bien bordé.', 'Finir l’acte']);
      assert.deepEqual((await boxes()).map(([text]) => text), ['Éteindre la lampe', "L'amener au lit", 'Border la couverture, à gauche et à droite']);
      await fits();
      await h.shot(`story-act-epilogue-fr-${name}`);
      await g((game) => (game.i18n.setLang('en'), game.time.advance(0.1)));
    });

    await check(`${name}: End the act: the next period, the story is played, the act is open`, async () => {
      assert.equal(await period(), 'night');
      const before = await g((game) => {
        window.acts = [];
        game.events.on('story:act', (e) => window.acts.push(e));
        return game.clock.now().getDate();
      });
      await ui('story-end-act').click();
      await advance(0.1);
      assert.deepEqual([await period(), await g((game) => game.clock.now().getDate())], ['dawn', before + 1]);
      assert.deepEqual([(await act()).phase, await ui('story-act').isVisible()], ['open', false]);
      assert.equal(await g((game) => game.story.ask('Tuck Him In has Plays')), 'Tuck Him In has Plays 1.');
      assert.deepEqual(await g(() => window.acts), [{ phase: 'open', story: null }]);
      await g((game) => (game.scenes.goTo('desk'), game.time.advance(2)));
      assert.equal(await g((game) => game.story.lines()), '', 'it was played');
    });

    await check(`${name}: a press on the scene folds the list into its button, which counts and lights up; the ending unfolds it, once`, async () => {
      const page = h.page;
      const list = () => ui('story-act').isVisible();
      const button = () => ui('story-act-toggle').evaluate((node) => ({ count: node.querySelector('.count').textContent, open: node.getAttribute('aria-expanded'), lit: node.classList.contains('lit'), name: node.getAttribute('aria-label'), title: node.querySelector('.label').checkVisibility() }));
      const free = name === 'wide' ? [640, 790] : [370, 610];
      const press = async () => (await page.mouse.click(...free), await advance(0.1));
      await pressBar(page, 'reset');
      await ui('reset-scene').click();
      await g((game) => (game.scenes.goTo('desk', { fade: 0 }), game.time.advance(0.5), game.story.say('Good Night'), game.time.advance(0.1), null));
      assert.deepEqual([await list(), await button()], [true, { count: '0/3', open: 'true', lit: false, name: 'Tuck him in: 0 of 3 done', title: name === 'wide' }]);
      const [head, mine] = [await ui('story-act').boundingBox(), await ui('story-act-toggle').boundingBox()];
      if (name === 'wide') assert.deepEqual([mine.x, mine.y], [head.x, head.y], 'the button is the head of the list');
      else assert(mine.y + mine.height <= head.y && mine.y < 20, 'the button is in the row, the list under it');
      await press();
      assert.deepEqual([await list(), (await button()).open], [false, 'false'], 'the first press folds it');
      assert.deepEqual(await ui('story-act-toggle').boundingBox().then(({ x, y }) => [x, y]), [mine.x, mine.y], 'and the button stays where it was');
      if (name === 'narrow') for (const target of ['lamp', 'calendar', 'gotchii', 'sponge', 'basin', 'bowl', 'towel', 'brush', 'spoon', 'jar']) {
        assert.equal(await g((game, id) => (({ x, y }) => document.elementFromPoint(x, y)?.id)(game.debug.screenOf(id)), target), 'view', `${target} is free`);
      }
      await h.shot(`story-act-folded-${name}`);
      await press();
      assert.equal(await list(), false, 'the next press leaves it folded');
      await g((game) => (game.scenes.setLamp(false), game.time.advance(0.2)));
      assert.deepEqual([await list(), await button()], [false, { count: '1/3', open: 'false', lit: true, name: 'Tuck him in: 1 of 3 done', title: name === 'wide' }]);
      await h.shot(`story-act-lit-${name}`);
      await advance(1);
      assert.equal((await button()).lit, true);
      await advance(0.6);
      assert.equal((await button()).lit, false);
      await g((game) => (game.i18n.setLang('fr'), game.time.advance(0.1)));
      assert.deepEqual([await list(), (await button()).name], [false, 'Le border\u00a0: 1 sur 3 de fait'], 'another language leaves it folded');
      await g((game) => (game.i18n.setLang('en'), game.time.advance(0.1)));
      await ui('story-act-toggle').click();
      assert.equal(await list(), true);
      await ui('story-act-toggle').click();
      assert.equal(await list(), false);
      assert.equal(await page.evaluate(() => document.activeElement === document.body), true, 'no focus is kept');
      await g((game) => (game.closeups.open('radio'), game.time.advance(1)));
      assert.deepEqual([await list(), await ui('story-act-toggle').isVisible()], [false, false], 'nothing of it in a close-up');
      await g((game) => (game.closeups.close(), game.time.advance(1)));
      assert.deepEqual([await list(), await ui('story-act-toggle').isVisible()], [false, true]);
      await reload();
      assert.equal(await list(), true, 'not kept over a reload');
      await press();
      assert.equal(await list(), false);
      await g((game) => (game.story.resolve(), game.time.advance(0.1)));
      assert.deepEqual([await list(), await ui('story-end-act').isVisible(), (await button()).lit], [true, true, true], 'the ending unfolds it');
      await press();
      await advance(3);
      assert.deepEqual([await list(), await button()], [false, { count: '3/3', open: 'false', lit: true, name: 'Tuck him in: 3 of 3 done', title: name === 'wide' }], 'folded again it stays lit');
      await h.shot(`story-act-folded-over-${name}`);
      // What Toma says: in a compact window a press on the scene shuts his window, and the next words come alone, at the lower edge.
      await ui('story').click();
      assert.equal(await ui('story-window').isVisible(), true);
      await press();
      assert.equal(await ui('story-window').isVisible(), name === 'wide');
      if (name === 'narrow') {
        await g((game) => (game.events.emit('story:say', { who: 'Toma', text: 'A word.' }), game.time.advance(0.1)));
        const { y, height } = await ui('story-caption').boundingBox();
        assert.equal(y + height, 844 - 12);
      } else await ui('story').click();
    });

    await check(`${name}: given up, it is not played; Reset › Scene forgets what was played`, async () => {
      await pressBar(h.page, 'reset');
      await ui('reset-scene').click();
      await advance(0.1);
      assert.match(await g((game) => game.story.lines()), /Good Night/);
      assert.deepEqual(await g((game) => game.story.stories().map(({ plays }) => plays)), [0]);
      await g((game) => (game.story.say('Good Night'), game.time.advance(0.1)));
      await ui('story-give-up').click();
      await advance(0.1);
      assert.deepEqual([(await act()).phase, await ui('story-act').isVisible(), await period()], ['open', false, 'night']);
      assert.match(await g((game) => game.story.lines()), /Good Night/);
      // In the middle of an act too.
      await g((game) => (game.story.say('Good Night'), game.time.advance(0.1), game.reset.scene(), game.time.advance(0.1)));
      assert.equal((await act()).phase, 'open');
    });
  });

  await run({ size, query: 'story=bedtime&hud=1' }, async ({ h, g, ui, advance, act, done, period }) => {
    const press = async (locator) => {
      await locator.click();
      await advance(0.05);
    };
    const why = (rule) => h.page.locator(`[data-rule="${rule}"]`).textContent();

    await check(`${name}: the panel begins a story, ticks, unticks, resolves and ends the act`, async () => {
      await advance(0.1);
      assert.match(await ui('panel-phase').textContent(), /^Open/);
      assert(await ui('panel-resolve').isDisabled() && (await ui('panel-end').isDisabled()) && (await ui('panel-give-up').isDisabled()));
      assert.match(await ui('panel-begin').textContent(), /Tuck him in \(not played\)/);
      await press(ui('panel-begin'));
      assert.equal(await ui('panel-phase').textContent(), 'On the stage: Tuck Him In');
      assert(await ui('panel-begin').isDisabled());
      await press(ui('panel-tick').nth(2));
      assert.deepEqual(await done(), [false, false, true]);
      await press(ui('panel-tick').nth(2));
      assert.deepEqual(await done(), [false, false, false]);
      await ui('panel-block-act').evaluate((node) => node.scrollIntoView());
      await h.shot(`story-panel-${name}`);
      await press(ui('panel-give-up'));
      assert.equal((await act()).phase, 'open');
      await press(ui('panel-begin'));
      await press(ui('panel-resolve'));
      assert.equal(await ui('panel-phase').textContent(), 'Epilogue: Tuck Him In');
      await press(ui('panel-end'));
      assert.equal(await period(), 'dawn');
      assert.match(await ui('panel-begin').textContent(), /played 1×/);
    });

    await check(`${name}: the panel says why not, with the first sentence that is not so`, async () => {
      assert.match(await why('Good Night'), /waits for Tuck Him In is not Played\./);
      assert.match(await why('Lamp Out'), /its story is not on the stage · waits for Lamp is Off\./);
      // It follows the world, and what is told from elsewhere even while the game stands still.
      await g((game) => (game.scenes.setLamp(false), game.time.advance(0.5)));
      assert.doesNotMatch(await why('Lamp Out'), /waits for/);
      await g((game) => void game.story.tell('Good Night is Off.'));
      assert.match(await why('Good Night'), /it is Off/);
      await g((game) => (game.story.tell('Good Night is On.'), game.scenes.setLamp(true)));
    });

    await check(`${name}: the panel moves the time, and goes back to the act's beginning and before the last line`, async () => {
      await press(ui('panel-time-noon'));
      assert.equal(await period(), 'noon');
      await press(ui('panel-next'));
      assert.equal(await period(), 'afternoon');
      await press(ui('panel-back-act'));
      assert.equal(await period(), 'dawn', 'the act began there');
      await press(ui('panel-reset-played'));
      assert.match(await why('Good Night'), /can happen now/);
      await press(ui('panel-back-line'));
      assert.match(await ui('panel-refused').textContent(), /no line was said/);
      await g((game) => (game.story.say('Good Night'), game.time.advance(0.1)));
      await press(ui('panel-tick').nth(0)); // it asks him to the bed
      assert.equal(await g((game) => game.story.pending()), 'bed');
      await press(ui('panel-back-line'));
      assert.deepEqual([(await act()).phase, await g((game) => game.story.pending()), await ui('panel-refused').textContent()], ['open', null, '']);
    });

    await check(`${name}: the panel switches layers, empties the Session, takes the story away and loads one`, async () => {
      await g((game) => void game.story.tell('Rich when { Radio is On. } then { Toma has Money 5. }'));
      await g((game) => (game.story.tell('Radio is On.'), game.time.advance(0.1), game.story.tell('Radio is Off.')));
      assert.equal(await g((game) => game.story.ask('Toma has Money')), 'Toma has Money 5.');
      await press(ui('panel-reset-session'));
      assert.equal(await g((game) => game.story.ask('Toma has Money')), 'Toma does not have Money.');
      const layer = h.page.locator('[data-layer="Bedtime"]');
      await press(layer);
      assert.equal(await layer.getAttribute('aria-pressed'), 'false');
      assert.equal(await g((game) => game.story.why().length), 0);
      await press(layer);
      assert.equal(await layer.getAttribute('aria-pressed'), 'true');
      await press(ui('panel-reset-story'));
      assert.equal(await g((game) => game.story.export()), '');
      assert.equal(await ui('panel-begin').count(), 0);
      await press(h.page.locator('[data-load="example"]'));
      assert.match(await why('Not Looking Good'), /can happen now/);
      await press(h.page.locator('[data-load="bedtime"]'));
      assert.equal(await ui('panel-begin').count(), 1);
    });

    await check(`${name}: the panel in French`, async () => {
      await g((game) => (game.i18n.setLang('fr'), game.time.advance(0.1)));
      assert.match(await ui('panel-begin').textContent(), /Le border \(pas jouée\)/);
      assert.match(await why('Lamp Out'), /étape/);
      const over = await g(() => [...document.querySelectorAll('[data-ui="story-panel"] *')].filter((n) => n.scrollWidth > n.clientWidth + 1).map((n) => n.textContent));
      assert.deepEqual(over, []);
      await ui('panel-block-why').scrollIntoViewIfNeeded();
      await h.shot(`story-panel-fr-${name}`);
    });
  });
}
await run({}, async ({ h, g, advance, reload }) => {
  const now = () => g((game) => game.clock.now().getTime());
  const minute = async () => Math.floor((await now()) / 60000);
  const MINUTES = 60000;
  /** Some seconds of the game, and five minutes on the device; then the page says the pulse, as it does without `paused`. */
  const wait = async () => {
    await advance(5);
    await g(() => {
      const before = Date.now;
      Date.now = () => before() + 5 * 60000;
    });
    await g((game) => game.link.control('pulse', 15).then(() => null));
    await advance(0.1);
  };

  await check('time: without a story the clock runs', async () => {
    assert.equal(await g((game) => game.clock.isDevice), true);
    const before = await now();
    await wait();
    assert((await now()) - before >= 5 * MINUTES);
    assert.equal(await g((game) => game.clock.isDevice), true);
  });

  await check('time: with a story it stands still', async () => {
    await g((game) => (game.story.load(game.story.texts.bedtime), game.story.tell('Clock has Hour 10.25.'), game.time.advance(0.1)));
    const before = await now();
    assert.equal(await g((game) => `${game.clock.now().getHours()}:${game.clock.now().getMinutes()}`), '10:15');
    await wait();
    assert.equal(await now(), before);
    await reload();
    assert.equal(await now(), before, 'after a reload too');
    await wait();
    assert.equal(await now(), before);
  });

  await check('time: ending the act moves it exactly one period, and it stands still there', async () => {
    const order = await g((game) => game.clock.periods.map(({ id }) => id));
    for (let i = 0; i < order.length; i++) {
      const [before, after] = await g((game) => {
        const period = game.clock.period();
        game.story.begin('Tuck Him In');
        game.story.resolve();
        game.story.endAct();
        game.time.advance(0.1);
        return [period, game.clock.period()];
      });
      assert.equal(after, order[(order.indexOf(before) + 1) % order.length]);
    }
    const there = await minute();
    await wait();
    assert.equal(await minute(), there);
  });

  await check('time: with the story taken away it runs again from there', async () => {
    const before = await now();
    await g((game) => game.story.load(''));
    assert((await now()) - before < MINUTES);
    await wait();
    const passed = (await now()) - before;
    assert(passed >= 5 * MINUTES && passed < 7 * MINUTES, String(passed));
    // It goes on after a reload too (the device's own time is back there, so only the running is looked at).
    await reload();
    const again = await now();
    await wait();
    assert((await now()) - again >= 5 * MINUTES);
    assert.equal(await g((game) => game.story.export()), '');
  });
  assert.deepEqual(await g((game) => game.debug.errors), []);
});
await run({}, async ({ g, ui, reload }) => {
  /** His numbers, then after 20 s of the game, with the pulse that comes in them. */
  const drift = (state = {}) =>
    g((game, state) => {
      const read = () => ({ ...game.gotchii.care, wet: game.gotchii.wet });
      game.gotchii.setCare({ hunger: 0.4, dirt: 0.4, tangle: 0.4, fatigue: 0.4, wet: 0.6, ...state });
      game.say.flush(); // the game hears of it
      const before = read();
      game.link.control('pulse', 15);
      game.time.advance(20);
      const after = read();
      return Object.fromEntries(Object.keys(before).map((name) => [name, Math.sign(after[name] - before[name])]));
    }, state);
  const FREE = { hunger: 1, dirt: 1, tangle: 1, fatigue: 1, wet: -1 };
  const STILL = { hunger: 0, dirt: 0, tangle: 0, fatigue: 0, wet: 0 };

  await check('Gotchii: without a story his states rise and he dries', async () => {
    assert.deepEqual(await drift(), FREE);
  });

  await check('Gotchii: with a story nothing about him changes by itself, after a reload and a reset neither', async () => {
    await g((game) => void game.story.load(game.story.texts.bedtime));
    assert.deepEqual(await drift(), STILL);
    await reload();
    assert.deepEqual(await drift(), STILL);
    await ui('reset').click();
    await ui('reset-scene').click();
    assert.deepEqual(await drift(), STILL);
  });

  await check('Gotchii: what the player does and what the story says still change him', async () => {
    const applied = await g((game) => {
      const { gotchii } = game;
      return ['wash', 'feed', 'brush', 'dry'].map((kind) => {
        gotchii.setCare({ hunger: 0.5, dirt: 0.5, tangle: 0.5, wet: kind === 'dry' ? 0.5 : 0 });
        const read = () => ({ ...gotchii.care, wet: gotchii.wet });
        const before = read();
        const [tool, more, verb] = { wash: ['Sponge', 'Sponge is Wet, has Water 4.', 'washes'], feed: ['Spoon', 'Spoon is Loaded.', 'feeds'], brush: ['Brush', '', 'brushes'], dry: ['Towel', '', 'dries'] }[kind];
        game.link.control('set', `Toma holds ${tool}. ${more}`);
        game.link.do(`Toma ${verb} Gotchii.`);
        game.link.control('set', `Toma does not hold ${tool}.`);
        game.time.advance(0.5);
        const after = read();
        return Object.keys(before).filter((name) => Math.abs(after[name] - before[name]) > 0.05).join(' ');
      });
    });
    assert.deepEqual(applied, ['dirt wet', 'hunger', 'tangle', 'wet']);
    assert.equal(await g((game) => (game.story.tell('Gotchii has Hunger 0.8.'), game.time.advance(5), game.story.ask('Gotchii has Hunger'))), 'Gotchii has Hunger 0.8.');
    // Turned inside-out he rests, as ever.
    // Time stands still under a story, and so does what a moment would do: it is his falling asleep that does him good.
    assert.deepEqual(await g((game) => (game.gotchii.setCare({ fatigue: 0.8 }), game.gotchii.flip(true), game.time.advance(3), [+game.gotchii.care.fatigue.toFixed(3), game.story.ask('Gotchii is Asleep')])), [0.3, 'Gotchii is Asleep.']);
    assert.deepEqual(await drift(), STILL);
    await g((game) => (game.gotchii.flip(false), game.time.advance(3)));
  });

  await check('Gotchii: a Pace does nothing; without a story he changes again', async () => {
    assert.equal(await g((game) => game.story.tell('Gotchii has Pace 2.').ok), true);
    assert.deepEqual(await drift(), STILL);
    await g((game) => void game.story.load(''));
    assert.deepEqual(await drift(), FREE);
  });
  assert.deepEqual(await g((game) => game.debug.errors), []);
});
await run({ query: 'story=bedtime' }, async ({ g, ui, reload }) => {
  /** One act of the example, from `period`, with what is done in it → his hunger at its end, and what was said. */
  const act = (period, cares = []) =>
    g(
      (game, { period, cares }) => {
        const { gotchii, story, clock } = game;
        clock.setTime(...clock.periods.find(({ id }) => id === period).at);
        gotchii.setCare({ hunger: 0.5, dirt: 0.5 });
        story.begin('Tuck Him In');
        for (const said of cares) {
          game.link.control('set', 'Toma holds Spoon. Toma holds Sponge. Spoon is Loaded. Sponge is Wet, has Water 4.');
          game.link.do(said);
          game.link.control('set', 'Toma does not hold Spoon. Toma does not hold Sponge.');
        }
        game.time.advance(0.5);
        story.resolve();
        const before = gotchii.care.hunger;
        const fed = story.ask('Gotchii is Fed');
        const { happened } = story.endAct();
        game.time.advance(0.5);
        return { fed, happened, gained: +(gotchii.care.hunger - before).toFixed(4), after: story.ask('Gotchii is Fed') };
      },
      { period, cares },
    );

  await check('the end of an act: a period went by, and not fed in it, he is hungrier still', async () => {
    const PERIOD = ['Getting Hungry', 'Getting Dirty', 'Getting Tangled', 'Getting Tired', 'Drying Off'];
    await g((game) => (game.time.advance(0.1), game.story.tell('Night Falls when { Day ends. } then { Toma has Nights 1 more. }')));
    assert.deepEqual(await act('noon'), { fed: 'Gotchii is not Fed.', happened: [...PERIOD, 'No Supper'], gained: 0.35, after: 'Gotchii is not Fed.' });
    assert.deepEqual(await act('noon', ['Toma feeds Gotchii.']), { fed: 'Gotchii is Fed.', happened: PERIOD, gained: 0.15, after: 'Gotchii is not Fed.' });
    assert.deepEqual((await act('night', ['Toma washes Gotchii.'])).happened, [...PERIOD, 'No Supper', 'Night Falls'], 'the day ends with the night');
    assert.equal(await g((game) => game.story.ask('Toma has Nights')), 'Toma has Nights 1.');
  });

  await check('what was done for him is kept by a reload, and goes with a roll back and a reset', async () => {
    const cared = () => g((game) => game.story.ask('Gotchii is Fed. Gotchii is Washed. Gotchii is Dried. Gotchii is Brushed.'));
    const feed = () => g((game) => (game.gotchii.setCare({ hunger: 0.5 }), game.link.control('set', 'Toma holds Spoon. Spoon is Loaded.'), game.link.do('Toma feeds Gotchii.'), game.link.control('set', 'Toma does not hold Spoon.'), void game.time.advance(0.1)));
    const [none, fed] = ['not ', ''].map((not) => `Gotchii is ${not}Fed.\nGotchii is not Washed.\nGotchii is not Dried.\nGotchii is not Brushed.`);
    assert.equal(await cared(), none);
    await feed();
    await reload();
    assert.equal(await cared(), fed);
    await g((game) => void game.story.rollback('act'));
    assert.equal(await cared(), none);
    await feed();
    await ui('reset').click();
    await ui('reset-scene').click();
    assert.equal(await cared(), none);
  });

  await check('gains and loses, within what the state allows', async () => {
    const steps = await g((game) => {
      const tell = (text) => (game.story.tell(text), game.time.advance(0.5), +game.gotchii.care.hunger.toFixed(4));
      game.gotchii.setCare({ hunger: 0.5 });
      const all = [tell('Gotchii gains Hunger 0.2.'), tell('Gotchii loses Hunger 0.4.'), tell('Gotchii loses Hunger 0.9.'), tell('Gotchii gains Hunger 3.')];
      return [...all, game.story.tell('Gotchii gains Hunger.').ok, game.story.tell('Gotchii gains Wetness 0.3. Gotchii gains Dirt 0.1. Gotchii gains Tangle 0.1. Gotchii gains Fatigue 0.1.').ok];
    });
    assert.deepEqual(steps, [0.7, 0.3, 0, 1, false, true]);
  });
});
await run({ query: 'story=bedtime' }, async ({ h, g, ui, advance, act }) => {
  const spoken = () => ui('story-live').locator('p').allTextContents();
  const focus = () => h.page.evaluate(() => document.activeElement.textContent);
  const key = async (name) => {
    await h.page.keyboard.press(name);
    await advance(0.1);
  };

  await check('without seeing it: what happens is in the live region, and every control is a button with a name', async () => {
    await advance(0.1);
    assert.deepEqual([await ui('story-live').getAttribute('aria-live'), await ui('story-live').getAttribute('role')], ['polite', 'status']);
    // With the keyboard alone: T, then Enter on the first line.
    await key('t');
    assert.equal(await focus(), 'Time for bed, you.');
    await key('Enter');
    assert.equal((await act()).phase, 'stage');
    assert.deepEqual(await spoken(), ['Time for bed, you.', 'The lamp first.', 'Tuck him in. Put the lamp out. Take him to the bed. Tuck the blanket in, left and right']);
    assert.equal(await focus(), 'Close', 'no line is left: the focus stays in the window');
    const mode = await g((game) => game.controls.effectiveMode);
    await key('Tab');
    assert.equal(await focus(), 'Tuck him in0/3', 'the button of the tasks');
    await key('Space');
    assert.deepEqual([await ui('story-act').isVisible(), await focus()], [false, 'Tuck him in0/3'], 'folded with a key, it keeps the focus');
    await key('Space');
    await key('Tab');
    assert.equal(await focus(), 'Give up');
    await key('Shift+Tab');
    await key('Shift+Tab');
    assert.equal(await focus(), 'Close');
    assert.equal(await g((game) => game.controls.effectiveMode), mode, 'Tab did not reach the hands');
    await g((game) => (game.scenes.setLamp(false), game.time.advance(0.1)));
    assert((await spoken()).includes('Done: Put the lamp out') && (await spoken()).includes('Go to: Bed'));
    await g((game) => (game.story.resolve(), game.time.advance(0.1)));
    assert((await spoken()).includes('He is warm and tucked in.'));
    const nodes = await g(() => [...document.querySelectorAll('.story button, .story-act button, .story-go, .story-toggle, .story-panel button')].map((n) => [n.tagName, n.type, n.hidden || n.textContent.trim().length > 0]));
    assert(nodes.length >= 3 && nodes.every(([tag, type, named]) => tag === 'BUTTON' && type === 'button' && named), JSON.stringify(nodes));
    assert.equal(await h.page.getByRole('checkbox', { name: 'Put the lamp out', checked: true }).count(), 1);
    assert.equal(await h.page.getByRole('region', { name: 'Tuck him in' }).count(), 1);
    await key('Tab');
    await key('Tab');
    assert.equal(await focus(), 'End the act');
    await key('Space');
    assert.equal((await act()).phase, 'open');
    await key('Escape');
    assert.equal(await h.page.evaluate(() => document.activeElement === document.body), true);
    await key('Tab');
    assert.notEqual(await g((game) => game.controls.effectiveMode), mode, 'and the hands have their keys back');
  });
});
console.log('check-story-act ok');
