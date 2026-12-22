/**
 * Every package real, end to end (docs/plan/99-integration.md): what no package could check alone.
 * The player's input goes through the pointer, the keyboard and the HUD.
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';

const failed = [];
let count = 0;
async function check(name, fn) {
  count++;
  try {
    const note = await fn();
    console.log(`ok    ${name}${note ? `  ${typeof note === 'string' ? note : JSON.stringify(note)}` : ''}`);
  } catch (err) {
    failed.push(name);
    console.log(`FAIL  ${name}\n      ${err.message.split('\n').slice(0, 8).join('\n      ')}`);
  }
}

/** Helpers in the page, as window.play. */
const install = (game) => {
  const at = (target) => game.debug.screenOf(target);
  const play = {
    log: [],
    fresh(mode, care = {}) {
      game.controls.drop('all');
      for (const side of ['left', 'right']) game.controls.setSource(side, null);
      game.controls.setMode(mode);
      game.objects.reset();
      game.gotchii.reset();
      game.debug.moveTo([4, 0, 12]);
      game.time.advance(2.6);
      game.gotchii.setCare({ hunger: 0, dirt: 0, tangle: 0, fatigue: 0, wet: 0, ...care });
      play.log.length = 0;
    },
    /** A tap at a target, long enough for the hand to arrive. */
    tap(target, settle = 0.6) {
      game.debug.moveTo(target);
      game.time.advance(0.35);
      const { x, y } = at(target);
      game.debug.pointer('down', x, y);
      game.time.advance(0.1);
      game.debug.pointer('up', x, y);
      game.time.advance(settle);
    },
    /** Press on a target and rub around it. */
    rub(target, seconds, reach = 14) {
      const { x, y } = at(target);
      game.debug.pointer('move', x, y);
      game.time.advance(0.35);
      game.debug.pointer('down', x, y);
      for (let t = 0; t < seconds; t += 1 / 60) {
        game.debug.pointer('move', x + Math.sin(t * 14) * reach, y + Math.cos(t * 9) * reach * 0.4);
        game.time.advance(1 / 60);
      }
      game.debug.pointer('up', x, y);
      game.time.advance(0.1);
    },
    care: () => ({ ...game.gotchii.care, wet: game.gotchii.wet }),
    events: (name) => play.log.filter((e) => e.name === name),
  };
  for (const name of ['mode', 'grab', 'release', 'refuse', 'touch', 'care', 'flip', 'scene']) game.events.on(name, (p) => play.log.push({ name, ...p }));
  window.play = play;
};

const TOOLS = ['sponge', 'basin', 'towel', 'brush', 'spoon', 'bowl'];
const NONE = { left: null, right: null };

async function suite(h, size, phone) {
  const g = h.game;
  const tag = phone ? ' (390x844)' : '';
  await g(install);

  await check(`1 every package real, no warning${tag}`, async () => {
    const s = await g((game) => ({ loaded: game.loaded, errors: game.debug.errors }));
    assert.equal(Object.keys(s.loaded).length, 7);
    assert(Object.values(s.loaded).every((v) => v === 'real'), JSON.stringify(s.loaded));
    assert.deepEqual([s.errors, h.errors], [[], []]);
  });

  await check(`2 pixel sizes${tag}`, async () => {
    const s = await g((game) => game.pipeline.sizes);
    assert.deepEqual(s.hand, size.map((v) => Math.floor(v / 3)));
    // A phone-sized screen gives the world the hands' pixel size (factor 1); a wide one, a third.
    const factor = Math.min(...size) < 600 ? 1 : 3;
    assert.deepEqual(s.scene, s.hand.map((v) => Math.ceil(v / factor)));
  });

  await check(`7 everything in view and in reach of each hand${tag}`, async () => {
    const seen = await g((game, ids) => (play.fresh('right'), ids.map((id) => [id, game.debug.screenOf(id)])), ['gotchii', ...TOOLS]);
    for (const [id, { x, y }] of seen) assert(x > 10 && x < size[0] - 10 && y > 60 && y < size[1] - 10, `${id} at ${x}, ${y}`);
    for (const mode of ['left', 'right']) {
      for (const id of TOOLS) {
        const got = await g((game, [mode, id]) => {
          play.fresh(mode);
          play.tap(id);
          return game.state().controls.holding;
        }, [mode, id]);
        assert.equal(got[mode], id, `${mode} takes ${id}: ${JSON.stringify(got)}`);
      }
    }
  });

  await check(`3 grab, force, refuse, keep${tag}`, async () => {
    const s = await g((game) => {
      const out = {};
      const c = () => game.state().controls;
      play.fresh('left');
      play.tap('basin');
      out.basin = c();
      game.debug.moveTo([0, 0, 12]);
      play.tap([-2, 0, 14]);
      out.after = c();
      for (const id of ['towel', 'bowl']) {
        play.fresh('both');
        play.tap(id);
        out[id] = c().holding;
      }
      play.fresh('left');
      play.tap('sponge');
      game.controls.setMode('right');
      game.time.advance(0.4);
      out.kept = c().holding;
      play.tap('gotchii');
      play.tap('basin');
      out.refused = play.events('refuse');
      out.end = c().holding;
      return out;
    });
    assert.deepEqual([s.basin.effectiveMode, s.basin.mode, s.basin.holding], ['both', 'left', { left: 'basin', right: 'basin' }]);
    assert.deepEqual([s.after.effectiveMode, s.after.forced, s.after.holding], ['left', null, NONE]);
    assert.deepEqual([s.towel, s.bowl], [{ left: 'towel', right: 'towel' }, { left: 'bowl', right: 'bowl' }]);
    assert.equal(s.kept.left, 'sponge');
    assert.equal(s.refused[0]?.why, 'busy');
    assert.equal(s.end.left, 'sponge');
  });

  await check(`4 poke, stroke, press, lift, squeeze, flip, sleep${tag}`, async () => {
    const s = await g((game) => {
      const out = {};
      const verbs = () => [...new Set(play.events('touch').map((e) => e.verb))];
      play.fresh('right');
      play.tap('gotchii');
      out.poke = verbs();
      play.fresh('right');
      play.rub('gotchii', 1, 60);
      out.stroke = verbs();
      play.fresh('left');
      const { x, y } = game.debug.screenOf('gotchii');
      game.debug.moveTo('gotchii');
      game.time.advance(0.3);
      game.debug.pointer('down', x, y);
      game.time.advance(1);
      out.press = verbs();
      game.debug.pointer('up', x, y);
      play.fresh('both', { fatigue: 0.8 });
      play.tap('gotchii', 1);
      out.held = game.state().controls;
      out.button = !document.querySelector('[data-ui=action]').hidden;
      out.lock = document.querySelector('[data-ui=forced]').textContent;
      game.debug.pointer('wheel', 0, 0, { deltaY: 300 });
      game.time.advance(0.6);
      out.squeezed = game.controls.state().spread;
      game.debug.pointer('wheel', 0, 0, { deltaY: -200 });
      document.querySelector('[data-ui=action]').click();
      game.time.advance(3);
      out.asleep = game.gotchii.state();
      play.tap([0, 0, 0], 0.03);
      let low = Infinity;
      for (let i = 0; i < 60; i++) {
        game.time.advance(1 / 60);
        low = Math.min(low, game.gotchii.center().y);
      }
      out.low = low;
      out.landed = game.gotchii.state();
      game.time.advance(10);
      out.rested = game.gotchii.care.fatigue;
      return out;
    });
    assert.deepEqual(s.poke, ['poke']);
    assert(s.stroke.includes('stroke') && !s.stroke.includes('poke'));
    assert.deepEqual(s.press, ['press']);
    assert.deepEqual(s.held.holding, { left: 'gotchii', right: 'gotchii' });
    assert(s.button && s.lock.includes('Gotchii'), s.lock);
    assert(s.squeezed < 0.7, `spread ${s.squeezed}`);
    assert(s.asleep.flipped && s.asleep.asleep && s.asleep.heldBy.length === 2);
    assert(s.landed.heldBy.length === 0 && Math.abs(s.landed.position[1] - 6) < 0.6, JSON.stringify(s.landed));
    assert(s.low < 5.95, `no squash on landing: ${s.low}`);
    assert(s.rested < 0.66, `fatigue ${s.rested}`);
    // Back again with the keyboard.
    await g(() => play.tap('gotchii', 0.8));
    await h.page.keyboard.press('f');
    await g((game) => game.time.advance(2));
    assert.equal(await g((game) => game.gotchii.flipped), false);
  });

  for (const mode of ['left', 'right']) {
    await check(`5 the tools on the real Gotchii, ${mode} hand${tag}`, async () => {
      const s = await g((game, mode) => {
        const out = {};
        const worst = { hunger: 0.8, dirt: 0.8, tangle: 0.8 };
        const step = (name, run) => {
          const before = play.care();
          run();
          const after = play.care();
          out[name] = Object.fromEntries(Object.keys(after).map((k) => [k, +(after[k] - before[k]).toFixed(3)]));
        };
        play.fresh(mode, worst);
        play.tap('sponge');
        step('dry', () => play.rub('gotchii', 1.5));
        play.tap('basin');
        out.wetSponge = game.objects.get('sponge').flags.wet;
        step('wash', () => play.rub('gotchii', 2));
        const kinds = new Set();
        const collect = () => play.events('care').forEach((e) => kinds.add(`${e.tool}:${e.kind}`));
        collect();
        play.fresh(mode, { ...worst, wet: 0.9 });
        play.tap('towel');
        step('towel', () => play.rub('gotchii', 1.5));

        collect();

        // The three blotches: where the brush works on screen, found with the real contact zones.
        play.fresh(mode, worst);
        play.tap('brush');
        step('brushSkin', () => play.rub(game.gotchii.mouthWorld(), 1, 4));
        const c = game.gotchii.center();
        const spots = { top: [-2.1, 6.4, 1.8], right: [5.9, 3.7, 0.6], left: [-5.7, -0.5, 4.1] }; // the middles of BLOTCHES (hair.js)
        for (const [name, d] of Object.entries(spots)) {
          game.gotchii.setCare(worst);
          step(`brush-${name}`, () => play.rub([c.x + d[0], c.y + d[1], c.z + d[2]], 1.2, 5));
        }

        collect();
        play.fresh(mode, worst);
        play.tap('spoon');
        out.bias = ['left', 'right'].map((side) => game.hands[side].material.uniforms.uDepthBias.value);
        play.tap('bowl');
        out.loaded = game.objects.get('spoon').flags.loaded;
        step('feed', () => play.tap(game.gotchii.mouthWorld()));
        out.empty = !game.objects.get('spoon').flags.loaded;
        // Inside-out: nothing to feed.
        play.tap('bowl');
        game.gotchii.flip(true);
        game.time.advance(3);
        step('feedInside', () => play.tap('gotchii'));
        collect();
        out.kinds = [...kinds].sort();
        return out;
      }, mode);
      assert.deepEqual(s.kinds, ['brush:brush', 'sponge:wash', 'spoon:feed', 'towel:dry']);
      assert.deepEqual(s.bias, mode === 'left' ? [0.6, 0] : [0, 0.6]);
      const { hunger, dirt, wet } = s.wash;
      assert(s.dry.dirt >= 0, `dry sponge washes: ${s.dry.dirt}`);
      assert(s.wetSponge, 'the basin wets the sponge');
      assert(dirt < -0.15 && wet > 0.15, `wash ${JSON.stringify(s.wash)} ${hunger}`);
      assert(s.towel.wet < -0.2, `towel ${s.towel.wet}`);
      assert(s.brushSkin.tangle >= 0, 'the brush works on bare skin');
      for (const name of ['top', 'right', 'left']) assert(s[`brush-${name}`].tangle < -0.05, `the ${name} blotch: ${JSON.stringify(s)}`);
      assert(s.loaded, 'the bowl loads the spoon');
      assert(s.feed.hunger < -0.15 && s.empty, `feed ${JSON.stringify(s.feed)}`);
      assert(s.feedInside.hunger >= 0, 'fed inside-out');
    });
  }

  await check(`5 the towel in two hands dries him${tag}`, async () => {
    const wet = await g(() => {
      play.fresh('both', { wet: 0.9 });
      play.tap('towel');
      const before = play.care().wet;
      play.rub('gotchii', 1.5);
      return play.care().wet - before;
    });
    assert(wet < -0.2, `wet ${wet}`);
  });

  await check(`5 the spoon loads in a bowl the other hand holds${tag}`, async () => {
    const s = await g((game) => {
      play.fresh('left');
      play.tap('bowl');
      game.debug.moveTo([0, 0, 10]);
      game.time.advance(0.6);
      game.controls.setMode('right');
      play.tap('spoon');
      play.tap('bowl');
      return { holding: game.state().controls.holding, loaded: game.objects.get('spoon').flags.loaded };
    });
    assert.deepEqual(s, { holding: { left: 'bowl', right: 'spoon' }, loaded: true });
  });

  await check(`10 one finger, two fingers, the HUD${tag}`, async () => {
    const s = await g((game, narrow) => {
      const out = {};
      const finger = (type, id, target) => {
        const { x, y } = game.debug.screenOf(target);
        game.debug.pointer(type, x, y, { pointerId: id, pointerType: 'touch' });
      };
      play.fresh('right');
      finger('down', 11, 'sponge');
      game.time.advance(0.1);
      finger('up', 11, 'sponge');
      game.time.advance(0.5);
      out.one = game.state().controls.holding.right;
      play.fresh('both');
      const [a, b] = narrow ? [[-2, 0, 5], [4, 0, 6]] : [[-22, 0, 12], [23, 0, 13]]; // free spots of the table
      finger('down', 21, a);
      finger('down', 22, b);
      game.time.advance(0.8);
      out.two = ['left', 'right'].map((side) => game.hands[side].state().aim);
      finger('up', 21, a);
      finger('up', 22, b);
      out.off = out.two.map((aim, i) => Math.hypot(aim[0] - [a, b][i][0], aim[2] - [a, b][i][2]));
      game.time.advance(0.3);
      play.tap('gotchii', 1);
      const { x, y } = game.debug.screenOf('gotchii');
      const both = (type, d) => [31, 32].forEach((id, i) => game.debug.pointer(type, x + (i ? d : -d), y, { pointerId: id, pointerType: 'touch' }));
      both('down', 80);
      game.time.advance(0.1);
      both('move', 45);
      game.time.advance(0.5);
      out.pinch = game.controls.state().spread;
      out.held = game.controls.state().holding.left;
      both('up', 45);
      game.debug.pointer('move', x, y, { pointerId: 1, pointerType: 'mouse' });
      play.fresh('right');
      return out;
    }, phone);
    assert.equal(s.one, 'sponge');
    assert(Math.max(...s.off) < 1.5, JSON.stringify(s));
    assert(s.pinch < 0.75 && s.held === 'gotchii', JSON.stringify(s));
    const hit = await g(() => {
      const top = (x, y) => document.elementFromPoint(x, y);
      const button = document.querySelector('[data-ui=mode-left]').getBoundingClientRect();
      return [top(innerWidth / 2, innerHeight / 2).id, !!top(button.x + button.width / 2, button.y + button.height / 2).closest('button')];
    });
    assert.deepEqual(hit, ['view', true]);
  });
}

const h = await launch({ query: 'mode=right' });
try {
  const g = h.game;
  await suite(h, [1280, 800], false);

  await check('6 neglect and care, from the debug panel', async () => {
    const ui = (name) => `[data-ui="${name}"]`;
    await g(() => play.fresh('right'));
    await h.page.keyboard.press('h');
    await h.page.click(ui('skip-5m'));
    const gross = await g((game) => (game.time.advance(1), game.gotchii.grossness));
    assert(gross > 0.7, `grossness ${gross}`);
    await h.page.click(ui('speed-60'));
    const fast = await g((game) => {
      game.gotchii.setCare({ hunger: 0 });
      game.time.advance(1);
      return game.gotchii.care.hunger;
    });
    assert(Math.abs(fast - 0.2) < 0.01, `x60: ${fast}`);
    await h.page.click(ui('speed-1'));
    await h.page.locator(ui('care-dirt')).fill('0.3');
    assert(Math.abs((await g((game) => game.gotchii.care.dirt)) - 0.3) < 0.02);
    await h.page.locator(ui('pixel-hand')).fill('5');
    await h.page.locator(ui('pixel-scene')).fill('2');
    assert.deepEqual(await g((game) => [game.pipeline.pixel, game.pipeline.sizes.hand]), [{ hand: 5, sceneFactor: 2 }, [256, 160]]);
    await h.page.locator(ui('pixel-hand')).fill('3');
    await h.page.locator(ui('pixel-scene')).fill('3');
    await g((game) => {
      play.fresh('both');
      play.tap('gotchii', 1);
      game.controls.action();
      game.time.advance(2);
    });
    await h.page.click(ui('reset'));
    const s = await g((game) => (game.time.advance(2), game.state()));
    assert.deepEqual([s.controls.holding, s.gotchii.flipped], [NONE, false]);
    assert(Math.hypot(s.gotchii.position[0], s.gotchii.position[2] + 2) < 0.01 && s.gotchii.grossness < 0.05, JSON.stringify(s.gotchii));
    await h.page.keyboard.press('h');
  });

  await check('6 caring brings the grossness down', async () => {
    const s = await g((game) => {
      play.fresh('right', { dirt: 0.8, wet: 0 });
      const before = game.gotchii.grossness;
      play.tap('sponge');
      for (let i = 0; i < 3; i++) {
        play.tap('basin');
        play.rub('gotchii', 4);
      }
      game.time.advance(4);
      return [before, game.gotchii.grossness, game.gotchii.care.dirt];
    });
    assert(s[1] < s[0] * 0.6, JSON.stringify(s));
    return s.map((v) => +v.toFixed(2)).join(' ');
  });

  await check('7 nothing leaves the table; looks and the cut, with things in the hands', async () => {
    const s = await g(async (game) => {
      const out = { rests: [] };
      for (const target of [[37, 0, 17], [-37, 0, -23], [0, 30, -24]]) {
        for (const id of ['sponge', 'brush']) {
          play.fresh('right');
          play.tap(id);
          play.tap(target, 1.5);
          game.controls.drop('all');
          game.time.advance(1.5);
          out.rests.push([id, ...game.objects.get(id).object3D.position.toArray()]);
        }
      }
      play.fresh('right');
      play.tap('sponge');
      const front = game.camera.quaternion.toArray();
      for (const name of ['left', 'right', 'front']) {
        const done = game.scenes.look(name);
        game.time.advance(0.7);
        await done;
      }
      out.turned = game.camera.quaternion.toArray().map((v, i) => Math.abs(v - front[i]));
      const cut = game.scenes.goTo('desk');
      game.time.advance(1.2);
      await cut;
      out.holding = game.state().controls.holding;
      out.scenes = play.events('scene').length;
      return out;
    });
    for (const [id, x, y, z] of s.rests) assert(Math.abs(x) <= 38 && z >= -24 && z <= 18 && y > 0 && y < 3, `${id} rests at ${[x, y, z]}`);
    assert(Math.max(...s.turned) < 1e-6);
    assert.deepEqual([s.holding.right, s.scenes], ['sponge', 1]);
  });

  await check('8 a script drives the left hand, the player the right', async () => {
    const s = await g((game) => {
      play.fresh('right');
      let t = 0;
      const V = game.camera.position.constructor;
      const spot = game.interactables.get('sponge').pickCenter(new V());
      game.controls.setSource('left', game.controls.sources.script((dt) => {
        t += dt;
        return { active: true, point: t < 1.5 ? spot : new V(-10, 14, 6), press: t > 0.8 && t < 0.9 };
      }));
      game.debug.moveTo('brush');
      game.time.advance(0.5);
      game.debug.click('brush');
      game.time.advance(2.5);
      const during = { ...game.state().controls, at: game.objects.get('sponge').object3D.position.toArray() };
      game.controls.drop('left');
      game.controls.setSource('left', null);
      game.time.advance(1);
      return { during, after: game.state().controls, pose: game.hands.left.state().pose };
    });
    assert.deepEqual(s.during.sources, { left: 'script', right: 'player' });
    assert.deepEqual(s.during.holding, { left: 'sponge', right: 'brush' });
    assert(Math.abs(s.during.at[1] - 14) < 7, JSON.stringify(s.during.at));
    assert.deepEqual([s.after.sources.left, s.pose], ['idle', 'rest']);
  });

  await check('9 both languages, no raw key; settings persist, the URL wins without being stored', async () => {
    const texts = () => g(() => [...document.querySelectorAll('#hud *')].flatMap((n) => [n.children.length ? '' : n.textContent, n.title, n.getAttribute('aria-label') ?? '']).filter(Boolean));
    await h.page.keyboard.press('h');
    const seen = {};
    for (const lang of ['en', 'fr']) {
      seen[lang] = await g((game, lang) => (game.i18n.setLang(lang), play.fresh('both'), play.tap('basin'), null), lang).then(texts);
      const raw = seen[lang].filter((text) => /^[a-z]+(\.[a-z0-9-]+)+$/i.test(text));
      assert.deepEqual(raw, []);
    }
    assert(seen.fr.some((text) => text.includes('bassine')) && seen.en.some((text) => text.includes('basin')));
    await g((game) => {
      play.fresh('left');
      game.vision.set('mono');
      game.pipeline.setPixelScale({ hand: 4, sceneFactor: 2 });
    });
    const read = () => g((game) => [game.i18n.lang, game.vision.mode, game.controls.mode, game.pipeline.pixel.hand, game.pipeline.pixel.sceneFactor]);
    const url = new URL(h.page.url());
    const open = async (query) => {
      await h.page.goto(`${url.origin}/?paused=1${query}`);
      await h.page.waitForFunction(() => window.__game?.ready);
      await g((game) => game.ready);
    };
    await open('');
    assert.deepEqual(await read(), ['fr', 'mono', 'left', 4, 2]);
    await open('&lang=en&vision=full&mode=both&hand=3&scene=3');
    assert.deepEqual(await read(), ['en', 'full', 'both', 3, 3]);
    await open('');
    assert.deepEqual(await read(), ['fr', 'mono', 'left', 4, 2]);
  });
} finally {
  await h.close();
}

const phone = await launch({ size: [390, 844], query: 'mode=right' });
try {
  await suite(phone, [390, 844], true);
} finally {
  await phone.close();
}
console.log(failed.length ? `${failed.length} of ${count} failed` : `integration ok, ${count} checks`);
process.exitCode = failed.length ? 1 : 0;
