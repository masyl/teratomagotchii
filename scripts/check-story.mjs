#!/usr/bin/env bun
/**
 * The story in the game (docs/STORY.md, ARCHITECTURE §16), every package real: what the world says and takes, what happens in it,
 * the window in which Toma talks to himself, the prompt before another place, and what is saved. → shots/story-window.png
 */
import assert from 'node:assert/strict';
import { parse } from '../src/story/lang.js';
import { launch } from './lib/harness.mjs';
import { pressBar } from './lib/bar.mjs';

const EXAMPLE = await Bun.file(new URL('../src/story/stories/example.story', import.meta.url)).text();
const FIRST = "Oh, you don't look so good…";

async function check(name, fn) {
  await fn();
  console.log(`ok  ${name}`);
}

/** Launch, run, close; a warning of the story fails too. */
async function run(options, body) {
  const h = await launch({ ...options, query: ['footsteps=0', options.query].filter(Boolean).join('&') });
  h.page.on('console', (msg) => /no text for|\[ttg\] story/.test(msg.text()) && h.errors.push(msg.text()));
  const ui = (name) => h.page.locator(`[data-ui="${name}"]`);
  const g = h.game;
  const kit = {
    h,
    g,
    ui,
    tell: (text, options) => g((game, [text, options]) => game.story.tell(text, options), [text, options]),
    ask: (text) => g((game, text) => game.story.ask(text), text),
    advance: (seconds) => g((game, s) => void game.time.advance(s), seconds),
    offers: () => ui('story-lines').locator('button').allTextContents(),
    said: () => ui('story-said').locator('p').allTextContents(),
    async reload(url) {
      if (url) await h.page.goto(url);
      else await h.page.reload();
      await h.page.waitForFunction(() => window.__game?.ready);
      await g((game) => game.ready.then(() => null));
    },
  };
  try {
    await body(kit);
  } finally {
    await h.close();
  }
}

await run({}, async ({ h, g, ui, tell, ask, advance, reload }) => {
  await check('without a story nothing shows, and T does nothing', async () => {
    await h.page.keyboard.press('t');
    await advance(1);
    for (const name of ['story', 'story-window', 'story-caption', 'story-go']) assert.equal(await ui(name).isVisible(), false, name);
    assert.deepEqual(await g((game) => [game.story.export(), game.story.lines(), game.story.pending()]), ['', '', null]);
  });

  await check('the world says how things are', async () => {
    const [state, text] = await g((game) => {
      game.gotchii.setCare({ hunger: 0.42, wet: 0.3 });
      game.link.control('set', 'Sponge is Wet, has Water 4.');
      return [game.state(), game.story.ask('Gotchii')];
    });
    for (const line of ['Gotchii has Hunger 0.42.', 'Gotchii has Wetness 0.3.', 'Gotchii is on Desk.']) assert(text.split('\n').includes(line), `${line}\n${text}`);
    assert.deepEqual([await ask('Gotchii is Inside Out'), await ask('Gotchii is Held')], ['Gotchii is not Inside Out.', 'Gotchii is not Held.']);
    assert.equal(await ask('Lamp is Lit'), state.lamp ? 'Lamp is On.' : 'Lamp is Off.');
    assert.equal(await ask('Radio is On'), state.radio.on ? 'Radio is On.' : 'Radio is Off.');
    assert.equal(await ask('Clock has Hour'), 'Clock has Hour 22.');
    assert.equal(await ask('Clock has Period'), `Clock has Period "${state.clock.period}".`);
    assert.equal(await ask('Sponge is Wet'), 'Sponge is Wet.');
    assert.equal(await ask('Spoon is Loaded'), 'Spoon is not Loaded.');
    assert.equal(await ask('Toma is at Something'), 'Toma is at Desk.');
    assert((await ask('Something is a Place')).split('\n').includes('Desk is Place.'));
    assert.equal(await ask('Toma holds Something'), '');
  });

  await check('what is told becomes so', async () => {
    const answer = await tell('Lamp is not Lit. Bulb is not Lit. Radio is On. Clock has Hour 9. Gotchii has Hunger 0.8, is Inside Out.');
    assert.deepEqual(answer.refused, []);
    await advance(0.4);
    assert.deepEqual(
      await g((game) => [game.scenes.lampOn, game.room.lights.get('bulb'), game.sound.radio.on, game.clock.now().getHours(), game.gotchii.care.hunger, game.gotchii.flipped]),
      [false, false, true, 9, 0.8, true],
    );
    await advance(3);
    assert.equal((await tell('You are at the Desk. Radio is Off. Gotchii is not Inside Out. Gotchii has Hunger 0.1 less.')).ok, true);
    assert.deepEqual(await g((game) => [game.sound.radio.on, game.gotchii.flipped]), [false, false]);
    assert.equal((await tell('Lamp is On. Desk is a Place.')).ok, true);
    assert.equal(await g((game) => game.scenes.lampOn), true);
    assert.equal((await tell('Lamp is Off.')).ok, true);
    assert.equal(await g((game) => game.scenes.lampOn), false);
    await advance(0.4);
    assert(Math.abs((await g((game) => game.gotchii.care.hunger)) - 0.7) < 0.03);
  });

  await check('what the world only reports is refused with the reason, and nothing of that text is kept', async () => {
    const { ok, refused } = await tell('Lamp is Lit. Toma holds the Sponge.');
    assert.equal(ok, false);
    assert.deepEqual(refused.map(({ why }) => why), ['the story cannot say this: only what is done makes it so']);
    assert.equal(await g((game) => game.scenes.lampOn), false);
    assert.match((await tell('Gotchii has Grossness 0.')).refused[0].why, /cannot say this/);
    assert.match((await tell('Gotchii has Hunger.')).refused[0].why, /needs a number from 0 to 1/);
  });

  await check('commands: he looks aside, and Gotchii goes home', async () => {
    const before = await g((game) => game.camera.quaternion.toArray());
    assert.equal((await tell('Toma looks Left. Gotchii goes Home.')).ok, true);
    await advance(1);
    assert.notDeepEqual(await g((game) => game.camera.quaternion.toArray()), before);
    assert.equal((await tell('Toma looks Front.')).ok, true);
    await advance(1);
  });

  await check('a rule answers a real poke, and what is said shows for a moment', async () => {
    assert.equal((await tell('Ouch when { Toma pokes Gotchii. } then { Toma says "Sorry." Toma has Guilt 1 more. }')).ok, true);
    const heard = await g((game) => {
      const heard = [];
      game.events.on('story:say', (line) => heard.push(line));
      game.debug.click('gotchii');
      game.time.advance(0.5);
      return heard;
    });
    assert.deepEqual(heard, [{ who: 'Toma', text: 'Sorry.' }]);
    assert.equal(await ask('Toma has Guilt'), 'Toma has Guilt 1.');
    assert.equal(await ui('story-caption').textContent(), 'Sorry.');
    assert(await ui('story-caption').isVisible());
    assert.equal(await ui('story').isVisible(), false, 'no line, no window');
    await advance(7);
    assert.equal(await ui('story-caption').isVisible(), false);
  });

  await check('each full second of rubbing is one deed, and what is less counts for the next', async () => {
    await tell('Clean when { Toma washes Gotchii. } then { Gotchii has Baths 1 more. }');
    await g((game) => {
      game.link.control('set', 'Toma holds Sponge. Sponge is Wet, has Water 4.');
      const rub = (n) => {
        for (let i = 0; i < n; i++) {
          game.gotchii.applyCare({ kind: 'wash', amount: 0.25 / 60, tool: 'sponge', speed: 10 });
          game.time.advance(1 / 60);
        }
      };
      rub(60);
      game.time.advance(0.3);
      rub(20);
      game.time.advance(0.7);
      rub(45);
      game.link.control('set', 'Toma does not hold Sponge. Sponge is not Wet.');
    });
    assert.equal(await ask('Gotchii has Baths'), 'Gotchii has Baths 2.');
  });

  await check('what the hands take is held', async () => {
    const [grabbed, held] = await g((game) => {
      game.story.tell('Got It when { Toma grabs the Sponge. } then { Toma has Tool "sponge". }');
      game.debug.click('sponge');
      game.time.advance(0.6);
      return [game.story.ask('Toma has Tool'), game.story.ask('Toma holds Something')];
    });
    assert.deepEqual([grabbed, held], ['Toma has Tool "sponge".', 'Toma holds Sponge.']);
    await g((game) => (game.controls.drop('all'), game.time.advance(1)));
    assert.equal(await ask('Toma holds Something'), '');
  });

  await check('a reload brings the story and the Session back', async () => {
    const read = () => g((game) => [game.story.export(), game.story.ask('Toma has Guilt')]);
    const before = await read();
    assert.deepEqual(before.slice(1), ['Toma has Guilt 1.']);
    await reload();
    assert.deepEqual(await read(), before);
  });

  await check('Reset › Scene empties the Session and keeps the story', async () => {
    const before = await g((game) => game.story.export());
    await pressBar(h.page, 'reset');
    await ui('reset-scene').click();
    assert.equal(await ask('Toma has Guilt'), 'Toma does not have Guilt.');
    assert.equal(await ask('Gotchii has Baths'), 'Gotchii does not have Baths.');
    assert.equal(await g((game) => game.story.export()), before);
  });
  assert.deepEqual(await g((game) => [game.debug.errors, Object.values(game.loaded)]), [[], Array(8).fill('real')]);
});

let exported;
await run({ query: 'story=example' }, async ({ h, g, ui, advance, offers, said, reload }) => {
  await check('the example reads without a mistake, and shows its button', async () => {
    assert.deepEqual(parse(EXAMPLE).errors, []);
    // What the address loaded is all of it.
    const loaded = await g((game) => game.story.export());
    assert.match(loaded, /Not Looking Good/);
    assert.deepEqual((await g((game, text) => game.story.load(text), EXAMPLE)).refused, []);
    assert.equal(await g((game) => game.story.export()), loaded);
    await advance(0.1);
    assert(await ui('story').isVisible());
    assert.equal(await ui('story-window').isVisible(), false);
    assert.equal(await g((game) => game.story.lines()), `Not Looking Good has Text "${FIRST}".`);
  });

  await check('the button and T open and close the window; a press on it does not reach the scene', async () => {
    await ui('story').click();
    await advance(0.1);
    assert.deepEqual(await offers(), [FIRST]);
    const presses = await h.page.evaluateHandle(() => {
      const list = [];
      window.__game.events.on('pointerdown', (e) => list.push(e));
      return list;
    });
    const box = await ui('story-window').boundingBox();
    await h.page.mouse.click(box.x + 4, box.y + 4);
    assert.equal(await presses.evaluate((list) => list.length), 0);
    await h.page.keyboard.press('t');
    assert.equal(await ui('story-window').isVisible(), false);
    await pressBar(h.page, 'reset');
    await h.page.keyboard.press('t');
    assert.equal(await ui('story-window').isVisible(), false, 'not over an open popover');
    await pressBar(h.page, 'reset');
    await h.page.keyboard.press('t');
    assert(await ui('story-window').isVisible());
  });

  await check('a line said brings his follow-up and the next line, and that one the dark', async () => {
    await ui('story-lines').locator('button').click();
    await advance(0.1);
    assert.deepEqual(await said(), [FIRST, "You're burning up. You need rest, and no light."]);
    assert.deepEqual(await offers(), ['Come on. Lights out.']);
    assert.equal(await g((game) => game.scenes.lampOn), true);
    await h.shot('story-window');
    // In the middle of it: a reload finds the same line on offer.
    await reload();
    await h.page.keyboard.press('t');
    await advance(0.1);
    assert.deepEqual([await offers(), await said()], [['Come on. Lights out.'], []]);
    await ui('story-lines').locator('button').click();
    await advance(0.1);
    assert.deepEqual(await g((game) => [game.scenes.lampOn, game.gotchii.flipped]), [false, true]);
    assert.deepEqual(await said(), ['Come on. Lights out.', 'There. Sleep it off.']);
    assert.deepEqual(await offers(), []);
  });

  await check('a line that is not on offer is refused, with the reason', async () => {
    const { ok, why } = await g((game) => game.story.say('Lights Out'));
    assert.equal(ok, false);
    assert.match(why, /not on offer/);
  });

  await check('in French, the French texts', async () => {
    await g((game) => (game.reset.gotchii(), game.reset.scene(), game.i18n.setLang('fr'), game.time.advance(2)));
    assert.deepEqual(await offers(), ["Oh, t'as pas l'air bien…"]);
    assert.equal(await ui('story').textContent(), 'Fermer');
    await ui('story-lines').locator('button').click();
    await advance(0.1);
    assert.deepEqual(await said(), ["Oh, t'as pas l'air bien…", "T'es brûlant. Il te faut du repos, et pas de lumière."]);
  });
  exported = await g((game) => game.story.export());
});

await run({ query: 'lang=fr' }, async ({ g, ui, advance, offers }) => {
  await check('a story written out plays the same in another game (lang=fr)', async () => {
    assert.deepEqual((await g((game, text) => game.story.load(text), exported)).refused, []);
    assert.equal(await g((game) => game.story.export()), exported);
    await ui('story').click();
    await advance(0.1);
    assert.deepEqual(await offers(), ["Oh, t'as pas l'air bien…"]);
    for (let i = 0; i < 2; i++) {
      await ui('story-lines').locator('button').click();
      await advance(0.1);
    }
    assert.deepEqual(await g((game) => [game.scenes.lampOn, game.gotchii.flipped]), [false, true]);
  });
});

await run({ places: true }, async ({ g, ui, tell, ask, advance, reload }) => {
  const at = () => g((game) => [game.scenes.current.id, game.story.pending()]);

  await check('another place is asked, not entered', async () => {
    assert.equal(await ask('Something is a Place'), 'Desk is Place.\nBed is Place.\nWindow is Place.\nMirror is Place.\nFloor is Place.');
    assert.equal((await tell('Toma is at the Bed.')).ok, true);
    await advance(2);
    assert.deepEqual(await at(), ['desk', 'bed']);
    assert.equal(await ui('story-go').textContent(), 'Go to: Bed');
    assert(await ui('story-go').isVisible());
    assert.equal(await ask('Toma is asked to Something'), 'Toma is asked to Bed.');
    assert.equal(await ask('Toma is at Something'), 'Toma is at Desk.');
  });

  await check('an unknown place is refused, and leaves the prompt as it was', async () => {
    const { ok, refused } = await tell('Toma is at the Floor. Toma is at the Attic.');
    assert.equal(ok, false);
    assert.match(refused[0].why, /no place called `Attic`/);
    assert.deepEqual(await at(), ['desk', 'bed']);
  });

  await check('a newer place replaces it; declined, it is gone', async () => {
    await tell('Toma is at the Floor.');
    assert.deepEqual(await at(), ['desk', 'floor']);
    await g((game) => game.story.decline());
    assert.deepEqual([await at(), await ui('story-go').isVisible(), await ask('Toma is asked to Something')], [['desk', null], false, '']);
  });

  await check('the click goes there', async () => {
    await tell('Toma is at the Bed.');
    await ui('story-go').click();
    await advance(1.2);
    assert.deepEqual([await at(), await ui('story-go').isVisible()], [['bed', null], false]);
    assert.equal(await ask('Toma is at Something'), 'Toma is at Bed.');
  });

  await check('a rule asks too; going there by himself takes the prompt away, a reload does not', async () => {
    assert.equal((await tell('Homesick when { Toma is Tired. } then { Toma is at the Desk. } Toma is Tired.')).ok, true);
    assert.deepEqual(await at(), ['bed', 'desk']);
    await g((game) => (game.scenes.goTo('desk'), game.time.advance(1.2)));
    assert.deepEqual(await at(), ['desk', null]);
    await tell('Toma is at the Floor.');
    await reload();
    assert.deepEqual([await at(), await ui('story-go').isVisible()], [['desk', 'floor'], true]);
    await ui('story-stay').click();
    assert.deepEqual([await at(), await ui('story-go').isVisible(), await ask('Toma is asked to Something')], [['desk', null], false, '']);
  });

  await check('the prompt goes with its story: taken away, or another one loaded; a text that is refused leaves it', async () => {
    const load = (text) => g((game, text) => game.story.load(text).ok, text);
    const shows = async () => [(await at())[1], await ui('story-go').isVisible(), await ui('story-caption').isVisible()];
    const asking = 'Toma is at the Bed. Toma says "Come.".';
    for (const [text, ok, after] of [['Toma is at the Attic.', false, ['bed', true, true]], ['', true, [null, false, false]], ['Toma is Tired.', true, [null, false, true]], ['Toma is at the Floor.', true, ['floor', true, true]]]) {
      await load('');
      assert.equal(await load(asking), true);
      assert.deepEqual(await shows(), ['bed', true, true]);
      assert.equal(await load(text), ok);
      assert.deepEqual(await shows(), after, text);
    }
  });
});
console.log('check-story ok');
