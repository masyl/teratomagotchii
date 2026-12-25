/**
 * Every package real, end to end (docs/plan/99-integration.md): what no package could check alone.
 * The player's input goes through the pointer, the keyboard and the HUD.
 *   --part story,near   these parts only (PARTS), each with browsers of its own; without it, all of them
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { installOverlap } from './lib/overlap.mjs';
import { act as actIn, agrees, drive } from './lib/drive.mjs';
import { VISITOR } from './lib/playthrough.mjs';
import { serveSite } from './lib/site.mjs';
import { pressBar, showDrawer } from './lib/bar.mjs';
import { endsWell, wristEnds } from './lib/wrist.mjs';

/** What each part goes through. A track runs the part it touches (ARCHITECTURE §2). */
const PARTS = {
  desk: 'the desk, wide',
  phone: 'the desk, 390x844',
  places: 'changing place, with two places that only the checks have',
  mirror: 'the wardrobe mirror, and dressing, combing and cutting him before it',
  floor: 'the rug: the small TV, the door, the ball',
  controls: 'the controls at three sizes',
  story: 'the story, from its line to its end',
  update: 'a real build, with a new release while it is played',
  views: 'one game, told and in the room',
  near: 'the near view',
  hair: 'the menu "Hair and tattoos"',
};
const asked = process.argv.includes('--part') ? process.argv[process.argv.indexOf('--part') + 1].split(',') : Object.keys(PARTS);
for (const part of asked) {
  if (PARTS[part]) continue;
  console.error(`No part "${part}". There are: ${Object.keys(PARTS).join(', ')}`);
  process.exit(1);
}
/** The sizes that a part runs at: none when it is not asked for. */
const sizes = (part, all) => (asked.includes(part) ? all : []);

const failed = [];
let count = 0;
/** `--only 116,146`: just those of the part, while one is at work on them. */
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null;
async function check(name, fn) {
  if (only && !only.includes(name.split(' ')[0])) return;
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
      game.scenes.setLamp(true);
      game.gotchii.reset();
      game.objects.reset();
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
    /** To another place at once. */
    go: (id) => game.scenes.goTo(id, { fade: 0 }),
    events: (name) => play.log.filter((e) => e.name === name),
  };
  for (const name of ['mode', 'grab', 'release', 'refuse', 'touch', 'care', 'flip', 'scene']) game.events.on(name, (p) => play.log.push({ name, ...p }));
  window.play = play;
};

const TOOLS = ['sponge', 'basin', 'towel', 'brush', 'spoon', 'bowl', 'jar'];
const NONE = { left: null, right: null };
/** CSS px per pixel at the six densities. */
const STEPS = [2, 3, 4, 6, 9, 1];
const AMBIENCES = ['rain', 'storm', 'birds', 'tv', 'fan'];
const ui = (name) => `[data-ui="${name}"]`;
/** Two boxes of the page share a point. */
const overlap = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

async function suite(h, size, narrow) {
  const g = h.game;
  const tag = narrow ? ' (390x844)' : '';
  await g(install);

  // They would come into the checks that wait for silence. Check 27 is theirs.
  await g((game) => game.sound.footsteps.set(false));

  await check(`1 every package real, no warning${tag}`, async () => {
    const s = await g((game) => ({ loaded: game.loaded, errors: game.debug.errors }));
    assert.equal(Object.keys(s.loaded).length, 8);
    assert(Object.values(s.loaded).every((v) => v === 'real'), JSON.stringify(s.loaded));
    assert.deepEqual([s.errors, h.errors], [[], []]);
  });

  await check(`2 pixel sizes${tag}`, async () => {
    // One pixel grid for the hands and the world, whatever the density and the screen.
    const read = () =>
      g((game) => {
        const { pipeline } = game;
        const view = document.querySelector('#view');
        const targets = [pipeline.sceneTarget, pipeline.handsTarget].map((t) => [t.width, t.height]);
        return { ...pipeline.pixel, hand: pipeline.sizes.hand, scene: pipeline.sizes.scene, renderer: pipeline.rendererId, canvas: [view.width, view.height], drawn: targets };
      });
    const { size: first, renderer } = await read();
    assert.equal(first, 3, 'the default');
    await g(() => play.fresh('right'));
    for (const [step, px] of STEPS.entries()) {
      await g((game, step) => (game.pipeline.setDensity(step), game.time.advance(0)), step);
      const s = await read();
      const res = size.map((v) => Math.floor(v / px));
      assert.deepEqual(s, { step, size: px, hand: res, scene: res, renderer, canvas: renderer === 'stable' ? size : res, drawn: [res, res] }); // (stable puts its pixels on the screen by CSS px)
      await h.shot(`density-${step + 1}${narrow ? '-390x844' : ''}`);
    }
    const sizes = [];
    for (let i = 0; i < STEPS.length; i++) {
      await h.page.keyboard.press('p');
      sizes.push((await read()).size);
    }
    assert.deepEqual(sizes, STEPS, 'P goes around');
    await g((game) => game.pipeline.setDensity(1));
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
    }, narrow);
    assert.equal(s.one, 'sponge');
    assert(Math.max(...s.off) < 1.5, JSON.stringify(s));
    assert(s.pinch < 0.75 && s.held === 'gotchii', JSON.stringify(s));
    const hit = await g(() => {
      const top = (x, y) => document.elementFromPoint(x, y);
      const button = document.querySelector('.modes [aria-pressed=true]').getBoundingClientRect();
      return [top(innerWidth / 2, innerHeight / 2).id, !!top(button.x + button.width / 2, button.y + button.height / 2).closest('button')];
    });
    assert.deepEqual(hit, ['view', true]);
  });

  const unfocused = () => g(() => document.activeElement === document.body);
  const isOpen = (id) => h.page.locator(ui(`${id}-menu`)).isVisible();

  await check(`11 the density button goes around the six${tag}`, async () => {
    await g((game) => (play.fresh('right'), game.pipeline.setDensity(0)));
    const read = () => g((game) => ({ ...game.pipeline.pixel, hand: game.pipeline.sizes.hand, scene: game.pipeline.sizes.scene }));
    const at = (step) => {
      const res = size.map((v) => Math.floor(v / STEPS[step]));
      return { step, size: STEPS[step], hand: res, scene: res };
    };
    assert.deepEqual(await read(), at(0));
    for (const step of [1, 2, 3, 4, 5, 0, 1]) {
      await pressBar(h.page, 'density');
      assert.deepEqual(await read(), at(step));
      assert.equal(parseInt(await h.page.textContent(ui('density')), 10), STEPS[step]);
      assert(await unfocused(), 'no focus left');
    }
  });

  /** Waits until the last effect has died away. */
  const silent = () => h.page.waitForFunction(() => window.__game.sound.state().level === 0, null, { timeout: 8000 });

  await check(`12 each ambience, on and off from its menu${tag}`, async () => {
    const level = () => g((game) => game.sound.state().level);
    const loud = {};
    await pressBar(h.page, 'sound');
    await silent();
    for (const id of AMBIENCES) {
      assert.equal(await level(), 0, `silence before ${id}`);
      await h.page.click(ui(`sound-${id}`));
      await h.page.waitForFunction(() => window.__game.sound.state().level > 1e-4, null, { timeout: 5000 });
      assert.deepEqual(await g((game) => game.sound.active), [id]);
      loud[id] = +(await level()).toExponential(1);
      assert(await unfocused(), 'no focus left');
      await h.page.click(ui(`sound-${id}`));
      await h.page.waitForFunction(() => window.__game.sound.state().level === 0, null, { timeout: 5000 });
    }
    assert.deepEqual(await g((game) => game.sound.active), []);
    await pressBar(h.page, 'sound');
    assert(!(await isOpen('sound')));
    return loud;
  });

  /** The colours of the right hand and of Gotchii, what they are told and what is on the canvas. */
  const skins = () =>
    g((game) => {
      game.time.frame(0); // paused, so it takes the new colour and no time: he has not breathed since the last picture
      const mean = (target, r) => game.debug.colorAt(target, r);
      const temple = game.gotchii.center(); // bare skin in the lamp's light, clear of the eye, the hair and the shade under them, where pink and beige are close
      temple.x -= 5;
      temple.y += 3;
      temple.z += 3.9;
      return { hex: game.skin.hex, lit: game.handLook.params.lit, hand: mean(game.hands.right.markerWorld('palm_center')), body: mean(temple, 4) };
    });
  const far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

  await check(`13 the skin menu changes the hands and Gotchii together${tag}`, async () => {
    await g((game) => {
      play.fresh('right');
      game.debug.moveTo(innerWidth < 500 ? [17, 3, -9] : 'bowl'); // the hand clear of him and of the spoon, its palm in the lamp's light
      game.time.advance(0.6);
    });
    let before = await skins();
    assert.equal(before.hex, '#e2c4a0', 'beige by default');
    const start = before;
    await pressBar(h.page, 'skin');
    const moved = [];
    for (const [id, hex] of [['honey', '#c68f5f'], ['ebony', '#4a2c1e'], ['pink', '#e58f98'], ['beige', '#e2c4a0']]) {
      await h.page.click(ui(`skin-${id}`));
      const now = await skins();
      assert.deepEqual([now.hex, now.lit], [hex, hex]);
      moved.push([id, Math.round(far(now.hand, before.hand)), Math.round(far(now.body, before.body))]);
      assert(moved.at(-1)[1] > 15 && moved.at(-1)[2] > 15, JSON.stringify(moved));
      assert(await unfocused(), 'no focus left');
      before = now;
    }
    assert(far(before.hand, start.hand) < 3 && far(before.body, start.body) < 3, 'back to beige');
    await h.page.locator(ui('skin-custom')).fill('#7fb08a');
    const own = await skins();
    assert.deepEqual([own.hex, own.lit], ['#7fb08a', '#7fb08a']);
    assert(far(own.hand, before.hand) > 15 && far(own.body, before.body) > 15);
    await h.page.click(ui('skin-beige'));
    await pressBar(h.page, 'skin');
    return moved.map((m) => m.join(' ')).join(', ');
  });

  await check(`14 the popovers: room, closing, focus${tag}`, async () => {
    const box = (name) => h.page.locator(ui(name)).boundingBox();
    await g(() => (play.fresh('both'), play.tap('gotchii', 1)));
    const kept = ['mode-left', 'mode-right', 'mode-both', 'action'];
    const holding = { left: 'gotchii', right: 'gotchii' };
    for (const lang of ['en', 'fr']) {
      await g((game, lang) => game.i18n.setLang(lang), lang);
      for (const name of ['time', 'density', 'sound', 'skin', 'render', 'reset', 'time-menu', 'sound-menu', 'skin-menu', 'render-menu', 'reset-menu']) {
        const id = name.split('-menu')[0];
        if (name.endsWith('-menu')) await pressBar(h.page, id);
        else await showDrawer(h.page);
        const b = await box(name);
        assert(b.x >= 0 && b.y >= 0 && b.x + b.width <= size[0] && b.y + b.height <= size[1], `${name} on screen: ${JSON.stringify(b)}`);
        for (const other of kept) if (!narrow || other === 'mode-both' || other === 'action') assert(!overlap(b, await box(other)), `${name} over ${other} (${lang})`);
        if (name.endsWith('-menu')) await pressBar(h.page, id);
        else await showDrawer(h.page, false);
      }
    }
    await g((game) => game.i18n.setLang('en'));
    const free = narrow ? [20, size[1] * 0.8] : [size[0] / 2, size[1] * 0.8]; // (on a phone the menus reach further down, and leave the left edge)
    const mode = () => g((game) => game.controls.mode);
    for (const [id, other] of [['sound', 'skin'], ['skin', 'render'], ['render', 'sound']]) {
      // A press on the scene, Escape, the other button.
      await pressBar(h.page, id);
      assert(await isOpen(id));
      await h.page.mouse.click(...free);
      await g((game) => game.time.advance(0.3));
      assert(!(await isOpen(id)) && (await unfocused()), 'a press outside closes it');
      assert.deepEqual(await g((game) => game.state().controls.holding), holding, 'and does not reach the scene');
      await pressBar(h.page, id);
      await h.page.keyboard.press('Escape');
      assert(!(await isOpen(id)) && (await unfocused()), 'Escape closes it');
      await pressBar(h.page, id);
      await pressBar(h.page, other);
      assert(!(await isOpen(id)) && (await isOpen(other)), 'one at a time');
      await h.page.keyboard.press('Escape');
    }
    // The slider leaves no focus either.
    await pressBar(h.page, 'sound');
    const track = await box('sound-volume');
    await h.page.mouse.click(track.x + track.width * 0.6, track.y + track.height / 2);
    assert(await unfocused(), 'the slider keeps the focus');
    await h.page.keyboard.press('Escape');
    // A colour picker that was dismissed: Tab and Space still are the hands' keys.
    await g((game) => (game.controls.drop('all'), game.time.advance(1), game.controls.setMode('right'), null));
    await pressBar(h.page, 'skin');
    await g(() => document.querySelector('[data-ui="skin-custom"]').focus());
    await h.page.keyboard.press('Tab');
    assert.equal(await mode(), 'both', 'Tab goes to the next mode');
    assert(await unfocused(), 'the colour input keeps the focus');
    await h.page.keyboard.press('Escape');
    assert(!(await isOpen('skin')));
  });

  await check(`16 a hand that reaches far ends in nothing at the wrist, in both renderers and in small and large pixels${tag}`, async () => {
    const ends = {};
    for (const side of ['left', 'right']) {
      await g((game, side) => (play.fresh(side), game.debug.moveTo([0, 6, -16]), game.time.advance(1)), side);
      for (const [renderer, step] of [['classic', 1], ['stable', 5], ['stable', 1], ['stable', 4]]) {
        await g((game, [renderer, step]) => (game.pipeline.setRenderer(renderer), game.pipeline.setDensity(step)), [renderer, step]);
        const name = `${side}, ${renderer}, size ${step + 1}`;
        ends[name] = await g(wristEnds, side);
        assert(endsWell(ends[name]), `${name}: ${ends[name]}`);
      }
      await g((game) => game.pipeline.setDensity(1));
      await h.shot(`wrist-${side}${narrow ? '-390x844' : ''}`);
    }
    await g((game) => (game.pipeline.setRenderer(game.settings.defaultOf('renderer')), play.fresh('right')));
    return ends;
  });

  await check(`17 a right click changes the hand and nothing else${tag}`, async () => {
    const rightClick = async (target) => {
      const { x, y } = await g((game, t) => game.debug.screenOf(t), target);
      await h.page.mouse.move(x, y);
      await g((game) => (game.time.advance(0.5), (play.log.length = 0), null));
      await h.page.mouse.click(x, y, { button: 'right' });
      return g((game) => {
        game.time.advance(0.6);
        const { mode, effectiveMode, holding } = game.state().controls;
        const others = play.log.filter((e) => e.name !== 'mode' && e.name !== 'care').map((e) => e.name);
        return { mode, effectiveMode, holding, others, down: game.pointer.primary.down };
      });
    };
    const quiet = { others: [], down: false };
    await g(() => {
      play.fresh('left');
      window.menus = [];
      addEventListener('contextmenu', (e) => window.menus.push(e.defaultPrevented));
    });
    for (const [target, mode] of [['sponge', 'right'], ['gotchii', 'both'], [[4, 0, 10], 'left']]) {
      assert.deepEqual(await rightClick(target), { mode, effectiveMode: mode, holding: NONE, ...quiet });
      await h.shot(`rightclick-${mode}${narrow ? '-390x844' : ''}`);
    }
    // Holding: kept, whatever lies under the pointer.
    await g(() => (play.fresh('right'), play.tap('sponge')));
    for (const [target, mode] of [[[4, 0, 10], 'both'], ['gotchii', 'left']]) {
      assert.deepEqual(await rightClick(target), { mode, effectiveMode: mode, holding: { left: null, right: 'sponge' }, ...quiet });
    }
    // Locked by a two-hand thing.
    await g(() => (play.fresh('right'), play.tap('basin', 1)));
    assert.deepEqual(await rightClick([4, 0, 10]), { mode: 'right', effectiveMode: 'both', holding: { left: 'basin', right: 'basin' }, ...quiet });
    // An open menu takes the click.
    await g(() => play.fresh('right'));
    await pressBar(h.page, 'sound');
    const beside = await g((game, narrow) => {
      if (!narrow) return [0, 0, 21];
      for (let x = 0; ; x -= 0.5) if (game.debug.screenOf([x, 0, 21]).x < 30) return [x, 0, 21]; // left of the menu
    }, narrow);
    assert.equal((await rightClick(beside)).mode, 'right');
    assert(!(await isOpen('sound')), 'the menu closes');
    assert.equal((await rightClick([4, 0, 10])).mode, 'both');
    const menus = await g(() => window.menus);
    assert(menus.length === 8 && menus.every(Boolean), `context menus: ${menus}`);
    // A long press of a finger, with the context menu it brings.
    const cdp = await h.page.context().newCDPSession(h.page);
    const { x, y } = await g((game) => (play.fresh('right'), game.debug.screenOf([4, 0, 10])));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    const pressed = await g((game, [x, y]) => {
      const e = new PointerEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerType: 'touch', button: 0 });
      document.elementFromPoint(x, y).dispatchEvent(e);
      game.time.advance(1);
      return [game.pointer.primary.pointerType, game.pointer.primary.down, game.controls.mode, e.defaultPrevented];
    }, [x, y]);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
    assert.deepEqual(pressed, ['touch', true, 'right', true]);
    assert.equal(await g((game) => (game.time.advance(0.3), game.controls.mode)), 'right');
    await h.page.mouse.move(x, y + 1);
    await g(() => play.fresh('right'));
  });

  await check(`18 the thing a click would act on has a faint outline${tag}`, async () => {
    // With the player's own mouse: over each thing, then a click on it. How many pixels the outline draws.
    const go = async (target) => {
      const { x, y } = await g((game, t) => game.debug.screenOf(t), target);
      await h.page.mouse.move(x, y);
      return g((game) => {
        game.time.advance(0.6);
        const { pipeline } = game;
        const read = () => game.debug.pixels().data;
        const { marked } = pipeline;
        const lined = read();
        pipeline.marked = [];
        const plain = read();
        pipeline.marked = marked;
        pipeline.render();
        let drawn = 0;
        for (let i = 0; i < lined.length; i += 4) if ([0, 1, 2].some((c) => lined[i + c] !== plain[i + c])) drawn++;
        return { ...game.state().controls.targets, drawn };
      });
    };
    const click = async () => {
      await h.page.mouse.down();
      await g((game) => (game.time.advance(0.1), null));
      await h.page.mouse.up();
      return g((game) => (game.time.advance(0.6), game.state().controls.holding));
    };
    const lines = {};
    const see = (name, { left, right, drawn }, want) => {
      assert.deepEqual([left, right], want, name);
      assert(want.some(Boolean) ? drawn > 15 : drawn === 0, `${name}: ${drawn} pixels`);
      lines[name] = drawn;
    };
    const shot = (name) => h.shot(`outline-play-${name}${narrow ? '-390x844' : ''}`);
    await g(() => play.fresh('right'));
    // A spot of the table clear of everything, on this screen's layout.
    const bare = await g((game) => {
      for (let z = 17; z > -10; z--) for (let x = 0; x < 30; x++) {
        const { x: px, y: py } = game.debug.screenOf([x, 0, z]);
        if (px < innerWidth - 20 && !game.interactables.pick(game.pointer.ray((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2))) return [x, 0, z];
      }
    });
    see('table', await go(bare), [null, null]);
    see('sponge', await go('sponge'), [null, 'sponge']);
    await shot('sponge');
    assert.equal((await click()).right, 'sponge');
    see('dip', await go('basin'), [null, 'basin']);
    see('nothing to do', await go('towel'), [null, null]);
    see('wash', await go('gotchii'), [null, 'gotchii']);
    await shot('wash');
    await g(() => play.fresh('both'));
    see('lift', await go('gotchii'), ['gotchii', 'gotchii']);
    await shot('lift');
    assert.deepEqual(await click(), { left: 'gotchii', right: 'gotchii' });
    see('held', await go(bare), [null, null]);
    // Two fingers, one on each thing: each hand's own.
    await g(() => play.fresh('both'));
    const cdp = await h.page.context().newCDPSession(h.page);
    const touchPoints = [0.2, 0.8].map((x, id) => ({ x: size[0] * x, y: size[1] * 0.93, id }));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints });
    await g((game) => (game.time.advance(0.3), null));
    const over = await g((game) => ['sponge', 'spoon'].map((name, id) => ({ ...game.debug.screenOf(name), id })));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: over });
    assert.deepEqual(await g((game) => (game.time.advance(0.5), [game.state().controls.targets, game.pipeline.marked.length])), [{ left: 'sponge', right: 'spoon' }, 2]);
    await shot('fingers');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
    await g(() => play.fresh('right'));
    return lines;
  });

  await check(`19 the desk lamp hangs over the table and lights it${tag}`, async () => {
    const s = await g((game) => {
      play.fresh('right');
      game.debug.moveTo('bowl'); // the hand out of the way
      game.time.advance(0.6);
      const light = (target) => Math.round(game.debug.colorAt(target, 3).reduce((sum, v, i) => sum + v * [0.299, 0.587, 0.114][i], 0));
      const at = (target) => game.debug.screenOf(target);
      const { lamp } = game.scenes.current;
      const head = at(lamp.head.position);
      return { pool: light([1, 0, 6.5]), dim: light([10, 0, -22]), head: document.elementFromPoint(head.x, head.y)?.id };
    });
    assert.equal(s.head, 'view', 'the head shows, clear of the bar');
    assert(s.pool > s.dim + 20, JSON.stringify(s));
    await h.shot(`lamp-play${narrow ? '-390x844' : ''}`);
    return s;
  });

  await check(`21 a touch on the lamp turns it off and on, with the mouse and with a finger${tag}`, async () => {
    const { x, y } = await g((game) => (play.fresh('right'), game.debug.screenOf('lamp')));
    const read = () =>
      g((game) => {
        game.time.advance(0.6);
        const { lamp, controls } = game.state();
        return [lamp, game.link.state.facts.includes('Lamp is On.'), controls.targets.right, controls.holding.right];
      });
    await h.page.mouse.move(x, y);
    assert.deepEqual(await read(), [true, true, 'lamp', null]);
    for (const on of [false, true, false]) {
      await h.page.mouse.down();
      await g((game) => (game.time.advance(0.1), null));
      await h.page.mouse.up();
      assert.deepEqual(await read(), [on, on, 'lamp', null]);
    }
    await h.shot(`lamp-play-off${narrow ? '-390x844' : ''}`);
    const cdp = await h.page.context().newCDPSession(h.page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await g((game) => (game.time.advance(0.1), null));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
    assert.equal((await read())[0], true, 'a tap');
    await h.page.mouse.move(x, y + 200);
    await g(() => play.fresh('right'));
  });

  await check(`20 the room is faint, under a warm bulb on the ceiling${tag}`, async () => {
    const s = await g((game) => {
      play.fresh('right');
      game.debug.moveTo('bowl');
      game.time.advance(0.6);
      const bulb = game.room.group.getObjectsByProperty('name', 'bulb-light').map((l) => l.position.y);
      const { data } = game.debug.pixels();
      const lights = [];
      for (let i = 0; i < data.length; i += 4) lights.push(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
      lights.sort((a, b) => a - b);
      return { bulb, median: Math.round(lights[lights.length >> 1]), bright: Math.round(lights[Math.floor(lights.length * 0.98)]) };
    });
    assert(s.bulb.length === 1 && s.bulb[0] > 70, JSON.stringify(s));
    assert(s.median < 80 && s.bright > s.median * 2, JSON.stringify(s));
    await h.shot(`room-play${narrow ? '-390x844' : ''}`);
    return s;
  });

  await check(`31 one bedroom: the window wall on the left of the desk, the door on the right, and its lights${tag}`, async () => {
    const s = await g(async (game) => {
      play.fresh('right');
      const { room, scenes, time } = game;
      const { minX, maxX, minZ, maxZ } = room.plan;
      const inside = ({ x, y }) => x > 0 && x < innerWidth && y > 0 && y < innerHeight;
      const { x: eyeX, y: eyeY, z: eyeZ } = game.camera.position;
      const out = { looks: {} };
      for (const name of ['left', 'right', 'front']) {
        const done = scenes.look(name);
        time.advance(0.7);
        await done;
        const at = (thing) => inside(game.debug.screenOf(thing));
        out.looks[name] = [at([minX, 30, -12]), at([maxX, 27, 2]), at(room.spot('plate').group.getWorldPosition(game.camera.position.clone())), at(room.spot('calendar').group.getWorldPosition(game.camera.position.clone()))];
      }
      out.walls = eyeX > minX && eyeX < maxX && eyeZ > minZ && eyeZ < maxZ && eyeY < room.plan.topY;
      // A thing is carried and put down with the bulb off as well.
      room.lights.set('bulb', false);
      play.tap('sponge');
      play.tap([13, 0, -6], 1.5);
      out.dark = [game.state().lights, game.objects.get('sponge').spot !== null, game.state().controls.holding.right];
      game.reset.scene();
      out.reset = game.state().lights;
      return out;
    });
    // In front of the eye and on the screen: the window, the door handle, the two wall spots.
    assert.deepEqual([s.looks.left[0], s.looks.right[1], s.looks.right[2], s.looks.front[3], s.walls], [true, true, true, true, true], JSON.stringify(s));
    assert.deepEqual([s.dark, s.reset], [[{ bulb: false, lamp: true, daylight: true, nightstand: true }, true, null], { bulb: true, lamp: true, daylight: true, nightstand: true }]);
    await g(() => play.fresh('right'));
  });

  await check(`25 things sound when they are picked up, used and put down, and not with the effects off${tag}`, async () => {
    const click = async (target) => {
      const { x, y } = await g((game, target) => game.debug.screenOf(target), target);
      await h.page.mouse.move(x, y);
      await h.page.waitForTimeout(250);
      await h.page.mouse.click(x, y, { delay: 60 });
    };
    const heard = async (name) => {
      await h.page.waitForFunction((name) => window.__game.sound.played.at(-1) === name && window.__game.sound.state().level > 1e-3, name, { timeout: 4000 });
      await silent();
    };
    const holds = (id) => h.page.waitForFunction((id) => (window.__game.controls.holding('right')?.id ?? null) === id, id, { timeout: 4000 });
    const free = narrow ? [0, 0, 8] : [4, 0, 12];
    await g((game) => (play.fresh('right'), game.time.resume()));
    await silent();
    await click('spoon');
    await heard('spoon.grab');
    await click(free);
    await heard('spoon.land');
    // One thing used with another: the sponge in the water and out.
    await click('sponge');
    await heard('sponge.grab');
    await g((game) => (game.sound.played.length = 0));
    await click('basin');
    await h.page.waitForFunction(() => window.__game.sound.played.includes('sponge.dip'), null, { timeout: 4000 });
    const away = await g((game, target) => game.debug.screenOf(target), free);
    await h.page.mouse.move(away.x, away.y);
    await h.page.waitForFunction(() => window.__game.sound.played.includes('sponge.lift'), null, { timeout: 4000 });
    await h.shot(`sound-dip${narrow ? '-390x844' : ''}`);
    await silent();
    // The wet sponge on Gotchii: for as long as it rubs, and silent when it rests on him.
    const names = () => g((game) => game.sound.played.filter((name) => name.startsWith('gotchii.') || name.startsWith('lamp.')));
    const him = await g((game) => (play.log.length = 0, game.sound.played.length = 0, game.debug.screenOf('gotchii')));
    await h.page.mouse.move(him.x, him.y);
    await h.page.mouse.down();
    for (let i = 0; i < 60; i++) {
      await h.page.mouse.move(him.x + Math.sin(i / 2.5) * 16, him.y + Math.cos(i / 4) * 8);
      await h.page.waitForTimeout(16);
    }
    const washed = await names();
    await h.shot(`sound-wash${narrow ? '-390x844' : ''}`);
    await silent();
    await h.page.mouse.up();
    assert(washed.length > 4 && washed.every((name) => name === 'gotchii.wash'), `washing: ${washed}`);
    await h.page.mouse.move(away.x, away.y);
    await h.page.waitForTimeout(400);
    await h.page.keyboard.press('q'); // the spoon lies where a click would put it
    await heard('sponge.land');
    await click('gotchii');
    await heard('gotchii.poke');
    await click('lamp');
    await heard('lamp.off');
    await click('lamp');
    await heard('lamp.on');
    // Lifted, squeezed, turned inside-out and back.
    await h.page.keyboard.press('3');
    await click('gotchii');
    await heard('gotchii.grab');
    await h.page.mouse.wheel(0, 300);
    await h.page.waitForFunction(() => window.__game.sound.played.at(-1) === 'gotchii.squeeze', null, { timeout: 4000 });
    await h.page.mouse.wheel(0, -600);
    for (const flipped of [true, false]) {
      await silent();
      await h.page.click(ui('action'));
      await heard('gotchii.pop');
      assert.equal(await g((game) => game.gotchii.flipped), flipped);
    }
    await h.page.keyboard.press('q');
    await heard('gotchii.land');
    await h.page.keyboard.press('2');
    // Off: the same again, in silence.
    await pressBar(h.page, 'sound');
    await h.page.click(ui('sound-effects'));
    await h.shot(`sound-menu${narrow ? '-390x844' : ''}`);
    await pressBar(h.page, 'sound');
    const before = await g((game) => (game.objects.reset(), game.sound.played.length));
    await click('sponge');
    await holds('sponge');
    await click(free);
    await holds(null);
    await h.page.waitForTimeout(500);
    assert.deepEqual(await g((game) => [game.sound.played.length, game.sound.state().level]), [before, 0]);
    await g((game) => (game.time.pause(), game.sound.setEffects(true)));
  });

  await check(`26 the radio on the desk: its close-up from open to closed in every mode, the lit dial, the menu, a reload${tag}`, async () => {
    await g(() => play.fresh('right'));
    const heard = (yes) => h.page.waitForFunction((yes) => { const { level } = window.__game.sound.state(); return yes ? level > 3e-3 : level < 1e-5; }, yes, { timeout: 8000 });
    /** How bright the dial’s scale is on the picture, away from the needle at the first stations, 0..255. */
    const glow = () =>
      g((game) => {
        const V = game.camera.position.constructor;
        return game.debug.colorAt(game.scenes.current.radio.dial.localToWorld(new V(0, 2.2, 0.6)), 0)[0];
      });
    const away = () => g((game) => (game.debug.moveTo([0, 0, 14]), game.time.advance(1), null));
    for (const mode of ['left', 'right', 'both']) {
      const s = await g((game, mode) => {
        play.fresh(mode);
        const out = [];
        const act = (at) => {
          game.debug.moveTo(at);
          game.time.advance(0.5);
          const { left, right } = game.state().controls.targets;
          play.tap(at);
          game.time.advance(0.4);
          out.push([[left, right].filter(Boolean).join(), game.state().closeup, game.state().radio.on]);
        };
        act('radio');
        act(game.closeups.at('power'));
        act(game.closeups.at('power'));
        game.closeups.close();
        game.time.advance(0.5);
        out.push(game.state().closeup);
        return { out, holding: game.state().controls.holding, touches: play.events('touch').map(({ id, verb }) => `${id} ${verb}`) };
      }, mode);
      assert.deepEqual(s, { out: [['radio', 'radio', false], ['power', 'radio', true], ['power', 'radio', false], null], holding: NONE, touches: ['radio poke'] }, mode);
    }
    await away();
    const dark = await glow();
    await g((game) => {
      play.tap('radio');
      game.time.advance(0.5);
      play.tap(game.closeups.at('power'));
    });
    await heard(true);
    await h.shot(`closeup-integration${narrow ? '-390x844' : ''}`);
    await h.page.click(ui('closeup-close'));
    await g((game) => void game.time.advance(0.5));
    await away();
    const lit = await glow();
    assert(lit > 170 && dark < 110, `${dark} dark, ${lit} lit`);
    // The set is built anew in a cut: the radio is still there, and on.
    await g(async (game) => {
      const cut = game.scenes.goTo('desk');
      game.time.advance(1.2);
      await cut;
      game.time.advance(0.1);
    });
    assert.equal(await glow(), lit);
    await pressBar(h.page, 'sound');
    assert.equal(await h.page.locator(ui('sound-radio')).getAttribute('aria-pressed'), 'true');
    await h.page.click(ui('sound-radio'));
    await heard(false);
    await h.page.click(ui('sound-station'));
    await h.page.click(ui('sound-radio'));
    await heard(true);
    // Around the dial, back to where it was; each station is another band.
    const kept = await g((game) => game.state().radio);
    await pressBar(h.page, 'sound');
    const around = [];
    for (let i = 0; i < 5; i++) {
      await g((game) => void (game.sound.radio.next(), game.time.advance(0.1)));
      const { station } = await g((game) => game.state().radio);
      await h.page.waitForFunction((id) => window.__game.sound.radio.notes.at(-1).station === id, station, { timeout: 5000 });
      around.push(station);
    }
    assert.deepEqual([new Set(around).size, around.at(-1)], [5, kept.station]);
    assert(await unfocused());
    await g((game) => game.store.save());
    await h.page.reload();
    await h.page.waitForFunction(() => window.__game?.ready);
    await g((game) => game.ready.then(() => null));
    await g(install);
    assert.deepEqual(await g((game) => game.state().radio), kept);
    await h.page.mouse.click(size[0] / 2, size[1] * 0.94);
    await heard(true);
    await g((game) => (game.sound.radio.reset(), play.fresh('right')));
    await heard(false);
    return `${dark} dark, ${lit} lit`;
  });

  await check(`28 the rendering menu: each switch at once on the picture, and kept${tag}`, async () => {
    const state = () => g((game) => (game.time.advance(1 / 60), game.debug.pixels(), { ...game.state().renderer, px: game.pipeline.pixel.size }));
    const start = { id: await g((game) => game.settings.defaultOf('renderer')), dither: true, fine: true, texels: [], px: 3 };
    assert.deepEqual(await state(), start, 'at the start the texels are off');
    const all = ['objects', 'hands', 'gotchii'];
    const click = async (name) => (await h.page.click(ui(`render-${name}`)), assert(await unfocused(), 'no focus left'), state());
    await g(() => play.fresh('right'));
    await pressBar(h.page, 'render');
    await h.shot(`render-menu${narrow ? '-390x844' : ''}`);
    assert.deepEqual(await click('classic'), { ...start, id: 'classic' });
    for (const id of ['dither', 'fine', 'texels']) assert(await h.page.locator(ui(`render-${id}`)).isDisabled(), `${id} belongs to the stable renderer`);
    assert.deepEqual(await click('stable'), { ...start, id: 'stable' });
    const now = { ...start, id: 'stable' };
    const picture = () => g((game) => [...game.debug.pixels().data].reduce((sum, v, i) => (sum * 31 + v * ((i % 7) + 1)) % 1e9, 7));
    for (const [name, change] of [['dither', { dither: false }], ['fine', { fine: false }], ['texels', { texels: all }], ['density-4', { px: 6 }]]) {
      const before = await picture();
      assert.deepEqual(await click(name), Object.assign(now, change), name);
      assert.notEqual(await picture(), before, `${name} shows on the picture`);
    }
    await h.shot(`render-menu-all${narrow ? '-390x844' : ''}`);
    await h.page.reload();
    await h.page.waitForFunction(() => window.__game?.ready);
    await g((game) => game.ready.then(() => null));
    await g(install);
    assert.deepEqual(await state(), now, 'after a reload');
    await pressBar(h.page, 'render');
    for (const name of ['dither', 'fine', 'texels', 'density-2', start.id]) await click(name);
    assert.deepEqual(await state(), start);
    await h.page.keyboard.press('Escape');
    await g((game) => game.sound.footsteps.set(false));
  });

  await check(`15 density, sound and skin survive a reload, and what the game no longer knows is dropped${tag}`, async () => {
    await g((game) => game.sound.setVolume(0.5));
    await pressBar(h.page, 'density'); // 3 → 4 px
    await pressBar(h.page, 'sound');
    await h.page.click(ui('sound-rain'));
    await h.page.click(ui('sound-fan'));
    await pressBar(h.page, 'skin');
    await h.page.click(ui('skin-chestnut'));
    const dressed = async () => {
      await g((game) => {
        play.fresh('right');
        game.debug.moveTo('bowl');
        game.time.advance(0.6);
      });
      // The palm drifts by a pixel or two over its dithered tones: the mean of some moments of it.
      const seen = [];
      for (let i = 0; i < 8; i++) {
        seen.push(await skins());
        await g((game) => (game.time.advance(0.7), null));
      }
      const mean = (part) => [0, 1, 2].map((c) => seen.reduce((sum, s) => sum + s[part][c], 0) / seen.length);
      return { hand: mean('hand'), body: mean('body') };
    };
    const before = await dressed();
    await g(() => localStorage.setItem('ttg:settings', JSON.stringify({ ...JSON.parse(localStorage.getItem('ttg:settings')), gone: true })));
    await h.page.reload();
    await h.page.waitForFunction(() => window.__game?.ready);
    await g((game) => game.ready.then(() => null));
    await g(install);
    const after = await dressed();
    assert(far(after.hand, before.hand) < 12 && far(after.body, before.body) < 12, `the hand and Gotchii: ${JSON.stringify([before, after])}`);
    const s = await g((game) => ({ px: game.pipeline.pixel.size, same: String(game.pipeline.sizes.hand) === String(game.pipeline.sizes.scene), tone: game.skin.tone, lit: game.handLook.params.lit, sound: game.sound.state() }));
    assert.deepEqual(s, { px: 4, same: true, tone: 'chestnut', lit: '#9a623d', sound: { context: 'none', active: ['rain', 'fan'], effects: true, footsteps: false, volume: 0.5, level: 0 } });
    assert.equal(await g((game) => (game.sound.setVolume(0.4), game.sound.setVolume(0.5), 'gone' in JSON.parse(localStorage.getItem('ttg:settings')))), false);
    await h.page.mouse.click(size[0] / 2, size[1] * 0.8);
    await h.page.waitForFunction(() => window.__game.sound.state().level > 1e-4, null, { timeout: 5000 });
    await g((game) => {
      for (const id of game.sound.active) game.sound.set(id, false);
      game.sound.setVolume(0.6);
      game.skin.set('beige');
      game.pipeline.setDensity(1);
      game.controls.setMode('right');
    });
  });

  await check(`22 a reload brings the player back to the same desk${tag}`, async () => {
    const read = () =>
      g((game) => {
        const { gotchii, objects, lamp } = game.state();
        const place = (at) => at.map((v) => +v.toFixed(2));
        return {
          lamp,
          gotchii: { care: Object.values(gotchii.care).map((v) => +v.toFixed(3)), flipped: gotchii.flipped, asleep: gotchii.asleep, at: place(gotchii.position) },
          things: objects.map(({ id, position, flags, heldBy }) => ({ id, at: place(position), flags, heldBy })),
        };
      });
    // Played by hand: a wet sponge put down elsewhere, Gotchii asleep, the lamp off, the full spoon still in the hand.
    await g((game) => {
      const putDown = (target) => {
        game.debug.moveTo(target);
        game.time.advance(0.6);
        game.controls.drop('all');
        game.time.advance(1);
      };
      play.fresh('right', { hunger: 0.4, dirt: 0.5, tangle: 0.2, fatigue: 0.7 });
      play.tap('sponge');
      play.tap('basin');
      putDown([-9, 0, 3]);
      game.controls.setMode('both');
      play.tap('gotchii', 1);
      game.controls.action();
      game.time.advance(3);
      putDown([3, 0, -4]);
      game.controls.setMode('right');
      play.tap('lamp');
      play.tap('spoon');
      play.tap('bowl');
      game.debug.moveTo([6, 0, 10]);
      game.time.advance(0.8);
    });
    const before = await read();
    const shot = (name) => h.shot(`reload-${name}${narrow ? '-390x844' : ''}`);
    await shot('before');
    assert(before.gotchii.asleep && !before.lamp && before.things.find(({ id }) => id === 'sponge').flags.wet, JSON.stringify(before));
    const spoon = before.things.find(({ id }) => id === 'spoon');
    assert.deepEqual([spoon.heldBy, spoon.flags], [['right'], { loaded: true }]);
    await h.page.reload();
    await h.page.waitForFunction(() => window.__game?.ready);
    await g((game) => game.ready.then(() => null));
    await g(install);
    const after = await read();
    const lying = after.things.find(({ id }) => id === 'spoon');
    await shot('after');
    assert.deepEqual([lying.heldBy, lying.flags], [['right'], { loaded: true }], 'the spoon is in the hand still, and full');
    const rest = (s) => ({ ...s, things: s.things.filter(({ id }) => id !== 'spoon') });
    assert.deepEqual(rest(after), rest(before));
    // Put down, and things can be picked up again.
    await g((game) => (game.controls.drop('all'), game.time.advance(1)));
    assert.equal(await g((game) => (play.tap('basin'), game.state().controls.holding.right)), 'basin');
    await g(() => play.fresh('right'));
  });

  await check(`23 the reset menu: Gotchii, or the scene with its sounds; never the player's own choices${tag}`, async () => {
    const read = () =>
      g((game) => {
        const { gotchii, objects, lamp, sound, radio, lang, vision, pixel, renderer, skin, controls } = game.state();
        return {
          gotchii: { clean: Object.values(gotchii.care).every((v) => v < 0.05), dry: gotchii.wet === 0, flipped: gotchii.flipped, home: Math.hypot(gotchii.position[0] - game.scenes.current.spawns.gotchii[0], gotchii.position[2] - game.scenes.current.spawns.gotchii[2]) < 0.01 },
          scene: {
            home: objects.every(({ id, position, slot }) => game.scenes.current.seats[id] ? slot === game.scenes.current.seats[id] : Math.hypot(position[0] - game.scenes.current.spawns[id][0], position[2] - game.scenes.current.spawns[id][2]) < 0.01),
            flags: objects.some(({ id, flags }) => !game.scenes.current.seats[id] && Object.values(flags).some(Boolean)),
            lamp, radio: radio.on, ambiences: sound.active, effects: sound.effects, footsteps: sound.footsteps, volume: sound.volume,
          },
          own: { lang, vision, step: pixel.step, renderer, tone: skin.tone, mode: controls.mode },
          holding: controls.holding,
        };
      });
    const messy = () =>
      g((game) => {
        play.fresh('left', { hunger: 0.6, dirt: 0.7, tangle: 0.5, fatigue: 0.8, wet: 0.5 });
        game.i18n.setLang('fr');
        game.vision.set('full');
        game.pipeline.setDensity(2);
        game.pipeline.setRenderer('stable');
        game.pipeline.stable.set('dither', false);
        game.pipeline.stable.setTexels(true);
        game.skin.set('umber');
        game.gotchii.flip(true);
        game.time.advance(3);
        game.interactables.get('gotchii').onRelease({ spot: { x: 0, z: game.scenes.current.spawns.gotchii[2] - 3.8, yaw: 0 } });
        play.tap('sponge');
        play.tap('basin'); // wet, and still in the hand
        const towel = game.objects.get('towel');
        towel.object3D.position.set(6, 6, -14);
        towel.onRelease({ sides: ['left'] });
        game.time.advance(1);
        game.scenes.setLamp(false);
        game.sound.set('rain', true);
        game.sound.set('tv', true);
        game.sound.radio.set(true);
        game.sound.setEffects(false);
        game.sound.footsteps.set(false);
        game.sound.setVolume(0.2);
      });
    const own = { lang: 'fr', vision: 'full', step: 2, renderer: { id: 'stable', dither: false, fine: true, texels: ['objects', 'hands', 'gotchii'] }, tone: 'umber', mode: 'left' };
    const mess = {
      gotchii: { clean: false, dry: false, flipped: true, home: false },
      scene: { home: false, flags: true, lamp: false, radio: true, ambiences: ['rain', 'tv'], effects: false, footsteps: false, volume: 0.2 },
      own,
      holding: { left: 'sponge', right: null },
    };
    const fresh = {
      gotchii: { clean: true, dry: true, flipped: false, home: true },
      scene: { home: true, flags: false, lamp: true, radio: false, ambiences: [], effects: true, footsteps: true, volume: 0.6 },
    };
    const again = async () => {
      await h.page.reload();
      await h.page.waitForFunction(() => window.__game?.ready);
      await g((game) => game.ready.then(() => null));
      await g(install);
    };
    const shot = (name) => h.shot(`reset-${name}${narrow ? '-390x844' : ''}`);
    await messy();
    assert.deepEqual(await read(), mess);
    await pressBar(h.page, 'reset');
    await shot('menu');
    await h.page.click(ui('reset-gotchii'));
    assert(!(await isOpen('reset')) && (await unfocused()));
    assert.deepEqual(await read(), { ...mess, gotchii: fresh.gotchii });
    await again();
    const later = { ...mess, own: { ...own, mode: 'right' } }; // the page's own address says mode=right; the sponge is in the hand still
    assert.deepEqual(await read(), { ...later, gotchii: fresh.gotchii }, 'saved');
    await messy();
    await h.page.keyboard.press('r');
    await h.page.click(ui('reset-scene'));
    assert.deepEqual(await read(), { ...mess, scene: fresh.scene, holding: NONE });
    await g((game) => (game.time.advance(1), null));
    await shot('scene');
    await again();
    assert.deepEqual(await read(), { ...later, scene: fresh.scene, holding: NONE }, 'saved');
    // In the middle of turning inside-out, in the hands.
    await g((game) => {
      play.fresh('both');
      play.tap('gotchii', 1);
      game.controls.action();
      game.time.advance(0.5);
    });
    await pressBar(h.page, 'reset');
    await h.page.click(ui('reset-gotchii'));
    const s = await g((game) => (game.time.advance(1), game.state()));
    assert.deepEqual([s.gotchii.flipped, s.controls.holding, s.controls.forced], [false, NONE, null]);
    await shot('mid-turn');
    await g((game) => {
      game.i18n.setLang('en');
      game.vision.set('toma');
      game.pipeline.setDensity(1);
      game.pipeline.setRenderer(game.settings.defaultOf('renderer'));
      game.pipeline.stable.set('dither', true);
      game.pipeline.stable.setTexels(false);
      game.skin.set('beige');
      play.fresh('right');
    });
  });

  await check(`28 what is put down goes to free squares; nothing piles up${tag}`, async () => {
    const click = async (target) => {
      const { x, y } = await g((game, target) => (game.debug.screenOf(target)), target);
      await h.page.mouse.move(x, y);
      await g((game) => (game.time.advance(0.5), null));
      await h.page.mouse.down();
      await g((game) => (game.time.advance(0.1), null));
      await h.page.mouse.up();
      return g((game) => (game.time.advance(1), game.state().controls.holding));
    };
    await g(installOverlap);
    await g(() => play.fresh('right'));
    const went = {};
    for (const [id, on] of [['spoon', 'towel'], ['towel', 'brush'], ['bowl', 'gotchii'], ['basin', 'bowl'], ['brush', 'basin'], ['sponge', 'spoon']]) {
      assert.equal((await click(id)).right, id, `${id} taken`);
      assert.deepEqual(await click(on), NONE, `${id} let go over ${on}`);
      const s = await g((game, [id, on]) => {
        const [a, b] = [id, on].map((id) => game.interactables.get(id).object3D.position);
        return { faults: solid.faults(), apart: Math.round(Math.hypot(a.x - b.x, a.z - b.z)) };
      }, [id, on]);
      assert.deepEqual(s.faults, [], `${id} over ${on}`);
      went[`${id}/${on}`] = s.apart;
    }
    await h.shot(`placement-play${narrow ? '-390x844' : ''}`);
    await g(() => play.fresh('right'));
    return went;
  });

  await check(`29 slots: a hint where the thing will lie, a click leaves it there, it goes along, a reload keeps it${tag}`, async () => {
    const move = async (target) => {
      const { x, y } = await g((game, target) => game.debug.screenOf(target), target);
      await h.page.mouse.move(x, y);
      return g((game) => (game.time.advance(0.6), { marked: game.pipeline.marked.map((o) => o.name), slot: game.controls.landing('right')?.slot ?? null }));
    };
    const click = async (target) => {
      await move(target);
      await h.page.mouse.down();
      await g((game) => (game.time.advance(0.12), null));
      await h.page.mouse.up();
      return g((game) => (game.time.advance(1), game.state().controls.holding));
    };
    const lies = () => g((game) => Object.fromEntries(game.state().objects.filter((o) => o.slot).map((o) => [o.id, o.slot])));
    await g(installOverlap);
    await g(() => play.fresh('right'));
    assert.equal((await click('spoon')).right, 'spoon');
    assert.deepEqual(await move('bowl'), { marked: ['bowl'], slot: null }, 'an empty spoon is dipped');
    await click('bowl');
    assert.deepEqual(await move('bowl'), { marked: ['ghost-spoon'], slot: 'bowl.mush' }, 'a full one is left there');
    await h.shot(`slots-hint${narrow ? '-390x844' : ''}`);
    assert.deepEqual(await click('bowl'), NONE);
    await click('sponge');
    await click('basin');
    await click('basin');
    await click('towel');
    assert.deepEqual(await move([4, 0, 14]), { marked: [], slot: null }, 'the free table has no hint');
    assert.deepEqual(await move('gotchii'), { marked: ['ghost-towel'], slot: 'gotchii.top' });
    await click('gotchii');
    const all = { spoon: 'bowl.mush', sponge: 'basin.water', towel: 'gotchii.top' };
    assert.deepEqual([await lies(), await g(() => solid.faults())], [all, []]);
    await move([4, 0, 14]);
    await h.shot(`slots${narrow ? '-390x844' : ''}`);
    await g((game) => game.store.save());
    await h.page.reload();
    await h.page.waitForFunction(() => window.__game?.ready);
    await g((game) => game.ready.then(() => null));
    await g(install);
    await g(installOverlap);
    assert.deepEqual([await lies(), await g(() => solid.faults())], [all, []], 'after a reload');
    await g((game) => (game.sound.footsteps.set(false), game.reset.scene()));
    assert.deepEqual(await lies(), narrow ? { spoon: 'bowl.rim' } : {}, 'after a reset');
    await g(() => play.fresh('right'));
  });

  await check(`30 nothing is gone through: over the bowl, into it, over the other hand; then it is put down as before${tag}`, async () => {
    const at = async (target, wait = 0.8) => {
      const { x, y } = await g((game, target) => game.debug.screenOf(target), target);
      await h.page.mouse.move(x, y);
      return g((game, wait) => (game.time.advance(wait), game.state().controls.heldBack), wait);
    };
    const click = async (target) => {
      await at(target);
      await h.page.mouse.down();
      await g((game) => (game.time.advance(0.15), null));
      await h.page.mouse.up();
      return g((game) => (game.time.advance(1), game.state().controls.holding));
    };
    /** The lowest point of a hand over the table, cm. */
    const low = (side) => g((game, side) => {
      const { mesh } = game.hands[side].rig;
      const p = mesh.geometry.attributes.position;
      const v = game.camera.position.clone();
      let low = Infinity;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
        if (Math.abs(v.x) < 37 && v.z < 16) low = Math.min(low, v.y);
      }
      return low;
    }, side);
    await g(() => play.fresh('right'));
    const near = await at(narrow ? [1, 0, 10] : [-2, 0, 12]);
    assert(near.right < (narrow ? 8 : 3), `over the free table the hand is about where it is aimed: ${near.right}`);
    assert.equal((await click('spoon')).right, 'spoon');
    const { x, y } = await g((game) => game.debug.screenOf('bowl'));
    await h.page.mouse.move(x, y);
    await g((game) => (game.time.advance(0.6), null));
    await h.page.mouse.down();
    const dipped = await g((game) => (game.time.advance(0.5), [game.objects.get('spoon').flags.loaded, game.state().controls.heldBack.right]));
    assert(dipped[0] && dipped[1] < 0.1, `the spoon reaches the mush: ${dipped}`);
    const under = await low('right');
    assert(under > -1, `the hand that dips is not in the table: ${under}`);
    await h.shot(`separation-dip${narrow ? '-390x844' : ''}`);
    await h.page.mouse.up();
    const away = await at('towel');
    await h.shot(`separation-over${narrow ? '-390x844' : ''}`);
    assert(away.right > 1, `it passes over the towel: ${away.right}`);
    assert.deepEqual(await click([4, 0, 10]), NONE);
    assert((await g((game) => game.objects.get('spoon').object3D.position.y)) < 2, 'it lies on the table');
    await g(() => play.fresh('right'));
    return { over: +away.right.toFixed(1), lowest: +under.toFixed(2) };
  });

  await check(`31 set down, not dropped: the basin is let go near the table; Gotchii, held close to other things, is still${tag}`, async () => {
    const point = async (target, wait) => {
      const { x, y } = await g((game, target) => game.debug.screenOf(target), target);
      await h.page.mouse.move(x, y);
      await g((game, wait) => (game.time.advance(wait), null), wait);
    };
    const press = async () => {
      await h.page.mouse.down();
      await g((game) => (game.time.advance(0.08), null));
      await h.page.mouse.up();
    };
    await g(() => play.fresh('right'));
    await point('basin', 0.8);
    await press();
    await g((game) => (game.time.advance(1), null));
    assert.equal((await g((game) => game.state().controls.holding)).right, 'basin');
    await point([4, 0, 12], 0.4);
    await press();
    const drop = await g((game) => {
      const it = game.interactables.get('basin');
      let from = null;
      for (let f = 0; f < 90 && it.heldBy.length; f++) {
        from = it.object3D.position.y;
        game.time.advance(1 / 60);
      }
      return { from, free: !it.heldBy.length };
    });
    await h.shot(`set-down${narrow ? '-390x844' : ''}`);
    assert(drop.free && drop.from !== null, 'it is put down');
    const fell = drop.from - (await g((game) => (game.time.advance(1), game.interactables.get('basin').object3D.position.y)));
    assert(fell < 6, `it is let go ${fell} cm above its place`);

    await g(() => play.fresh('both'));
    await point('gotchii', 0.8);
    await press();
    await g((game) => (game.time.advance(1), null));
    assert.equal((await g((game) => game.state().controls.holding)).right, 'gotchii');
    await point([narrow ? 8 : 16, 0, -6], 1);
    const shiver = await g((game) => {
      const back = [];
      for (let f = 0; f < 90; f++) back.push((game.time.advance(1 / 60), game.state().controls.heldBack.right));
      return back.slice(1).reduce((sum, b, i) => sum + Math.abs(b - back[i]), 0) - Math.abs(back.at(-1) - back[0]);
    });
    await h.shot(`held-still${narrow ? '-390x844' : ''}`);
    assert(shiver < 1, `the hands around him go back and forth by ${shiver} cm`);
    await g(() => play.fresh('right'));
    return { fell: +fell.toFixed(1), shiver: +shiver.toFixed(2) };
  });

  await check(`40 objects to try: the list in the debug panel puts them on the desk and takes them away${tag}`, async () => {
    const ids = await g((game) => (play.fresh('right'), game.objects.toTry.map(({ id }) => id)));
    const frame = () => h.page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    await h.page.keyboard.press('h');
    await frame();
    const text = await h.page.locator(ui('debug')).innerText();
    assert(ids.length || /None is waiting/.test(text), text);
    const wide = await h.page.locator(`${ui('debug')} .scroll`).evaluate((el) => [el.scrollWidth, el.clientWidth]);
    assert(wide[0] <= wide[1], `nothing runs past the panel: ${wide}`);
    // No desk has room for all of them at once: ten at a time, and on an upright one two.
    const many = narrow ? 2 : 10;
    const groups = ids.map((_, i) => ids.slice(i * many, (i + 1) * many)).filter((group) => group.length);
    const clicks = groups.flatMap((group) => [true, false].flatMap((on) => group.map((id) => [on, id])));
    for (const [on, id] of clicks) {
      await h.page.click(ui(`spawn-${id}`));
      await frame();
      assert.deepEqual([await g((game, id) => !!game.objects.get(id), id), await h.page.getAttribute(ui(`spawn-${id}`), 'aria-pressed')], [on, String(on)], id);
    }
    await h.page.keyboard.press('h');
    assert.deepEqual(await g((game) => game.objects.list.map(({ id }) => id)), TOOLS);
  });

  await check(`72 the jar of candies: put down it stands; let fall, candies roll out and each lies on a free place; a reload keeps them, a reset fills it${tag}`, async () => {
    const s = await g((game) => {
      play.fresh('right');
      const jar = game.objects.get('jar');
      const [x, , z] = game.scenes.current.spawns.jar;
      const out = { home: Math.hypot(jar.object3D.position.x - x, jar.object3D.position.z - z) };
      play.tap('jar');
      out.held = game.controls.holding('right')?.id;
      play.tap([4, 0, 12], 1);
      out.squares = [game.placement.squares().taken.filter((id) => id === 'jar').length, jar.lying, jar.spot.z > 0];
      out.at = [jar.spot.x, jar.spot.z];
      return game.store.save().then(() => out);
    });
    assert.deepEqual([s.home < 0.01, s.held, s.squares], [true, 'jar', [4, true, true]], JSON.stringify(s));
    const candies = () => g((game) => {
      const out = game.objects.list.filter((it) => it.def.of === 'jar');
      const places = out.map(({ spot }) => spot && `${spot.x.toFixed(1)},${spot.z.toFixed(1)}`);
      const { inside, over, rolling } = game.objects.get('jar').own.state();
      return { all: inside + out.length, over, rolling, out: out.length > 3, alone: new Set(places).size === out.length && places.every(Boolean) && out.every((it) => it.lying), errors: game.debug.errors };
    });
    const spilled = { all: 12, over: true, rolling: 0, out: true, alone: true, errors: [] };
    await g((game) => (play.tap('jar'), game.debug.moveTo([2, 0, 8]), game.time.advance(0.6), null));
    await h.page.click(ui('action'));
    await g((game) => (game.time.advance(7), game.store.save()));
    assert.deepEqual(await candies(), spilled);
    await h.page.reload();
    await h.page.waitForFunction(() => window.__game?.ready);
    await g((game) => game.ready.then(() => null));
    await g(install);
    assert.deepEqual(await candies(), spilled);
    await g((game) => (game.reset.scene(), null));
    assert.deepEqual(await candies(), { ...spilled, over: false, out: false });
  });

  await check(`42 the blanket covers him, and he is bare again when he leaves it at the bed${tag}`, async () => {
    const s = await g(async (game) => {
      await play.go('bed');
      play.fresh('both');
      play.tap('blanket');
      play.tap('gotchii');
      game.time.advance(1);
      const out = { slot: game.objects.get('blanket').slot, hidden: game.gotchii.hidden };
      await play.go('desk');
      game.time.advance(1);
      return { ...out, after: [game.gotchii.hidden, game.objects.list.length] };
    });
    assert.deepEqual([s.slot, s.hidden, s.after], ['gotchii.cover', true, [false, TOOLS.length]], JSON.stringify(s));
  });

  await check(`41 the rubber ball, on the rug: rolled to him with the button, bounced on him, put down on free squares${tag}`, async () => {
    const s = await g((game) => {
      const out = {};
      const said = [];
      const off = ['felt', 'bounce', 'roll'].map((name) => game.events.on(name, (e) => said.push(e.how ?? name)));
      play.go('floor');
      play.fresh('right');
      out.here = !!game.objects.get('ball');
      const ball = game.objects.get('ball');
      play.tap('ball');
      out.held = game.controls.holding('right')?.id;
      return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))).then(() => {
        const button = document.querySelector('[data-ui="action"]');
        out.button = [button.textContent, button.getBoundingClientRect().right <= innerWidth];
        button.click();
        game.time.advance(7);
        out.rolled = [said.includes('roll'), said.includes('bump'), ball.lying, document.activeElement === document.body];
        play.fresh('right');
        play.tap('ball');
        said.length = 0;
        play.tap('gotchii', 7);
        out.bounced = [said.includes('bounce'), ball.lying, game.controls.holding('right')];
        out.tired = game.gotchii.care.fatigue;
        off.forEach((stop) => stop?.());
        const { taken } = game.placement.squares();
        out.squares = taken.filter((id) => id === 'ball').length;
        play.go('desk');
        play.fresh('right');
        out.gone = !game.objects.get('ball');
        return out;
      });
    });
    assert.deepEqual([s.here, s.held, s.button, s.rolled, s.bounced, s.gone], [true, 'ball', ['Roll it to him', true], [true, true, true, true], [true, true, null], true], JSON.stringify(s));
    assert(s.squares >= 1, JSON.stringify(s));
  });

  await check(`50 the time of day: a jump from the bar lights the desk, he is cared for in it, a reload keeps it, Reset › Scene goes back${tag}`, async () => {
    const read = () => g((game) => {
      game.hud.refresh();
      const { data } = game.debug.pixels();
      let sum = 0;
      for (let i = 0; i < data.length; i += 4) sum += data[i] + data[i + 1] + data[i + 2];
      return { light: Math.round((sum / data.length) * 4 / 3), period: game.clock.period(), label: document.querySelector('[data-ui="time"] .label').textContent, daylight: game.room.daylight.strength, isDevice: game.clock.isDevice };
    });
    await g(() => play.fresh('right'));
    const before = await read();
    await pressBar(h.page, 'time');
    await h.page.click(ui('time-noon'));
    assert(await unfocused());
    await h.page.keyboard.press('Escape');
    assert(!(await isOpen('time')));
    const noon = await read();
    // The desk works as before in it.
    const held = await g((game) => {
      play.tap('sponge');
      const holding = game.state().controls.holding.right;
      play.rub('gotchii', 1);
      play.tap([13, 0, -6], 1.5);
      return [holding, game.state().controls.holding.right];
    });
    await h.shot(`time-noon${narrow ? '-390x844' : ''}`);
    await g((game) => game.store.save());
    await h.page.reload();
    await h.page.waitForFunction(() => window.__game?.ready);
    await g((game) => game.ready.then(() => null));
    await g(install);
    const kept = await read();
    await pressBar(h.page, 'reset');
    await h.page.click(ui('reset-scene'));
    const reset = await read();
    assert.deepEqual([before.period, before.daylight, before.isDevice], ['night', 0, true]);
    assert.deepEqual([noon.period, noon.label.slice(0, 11), noon.isDevice], ['noon', 'Noon · 12:0', false]);
    assert(noon.light > before.light + 20, JSON.stringify([before, noon]));
    assert.deepEqual(held, ['sponge', null]);
    assert.deepEqual([kept.period, kept.daylight > 0.9], ['noon', true]);
    assert.deepEqual([reset.period, reset.daylight, reset.isDevice], ['night', 0, true]);
    await g(() => play.fresh('right'));
    return { night: before.light, noon: noon.light };
  });

  await check(`51 the debug panel follows the clock: the time jumped to from the bar, the date, whose time it is${tag}`, async () => {
    const read = async () => {
      await g((game) => game.hud.refresh());
      return h.page.locator(`${ui('clock')} span`).allTextContents();
    };
    await g((game) => (play.fresh('right'), game.i18n.setLang('en'), game.clock.reset(), game.hud.setDebug(true)));
    const before = await read();
    await g((game) => game.hud.setDebug(false));
    await pressBar(h.page, 'time');
    await h.page.click(ui('time-dawn'));
    await h.page.keyboard.press('Escape');
    await g((game) => game.hud.setDebug(true));
    const after = await read();
    await g((game) => (game.hud.setDebug(false), game.clock.reset(), play.fresh('right')));
    assert.deepEqual([before[0], before[2]], ['Wednesday, December 23, 2026', 'This device’s time']);
    assert.deepEqual([after[0], after[1].slice(0, 9), after[2]], ['Wednesday, December 23, 2026', 'Dawn · 6:', 'Set to another time']);
  });

  await check(`65 the wall calendar: touched on the wall, a day tapped, the X's before it, the bar's time kept; a reload keeps the date, Reset › Scene goes back${tag}`, async () => {
    const read = () => g((game) => {
      const d = game.clock.now();
      return { day: `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, hour: d.getHours(), closeup: game.state().closeup, bar: document.querySelector('[data-ui="time"] .label').textContent.slice(0, 4) };
    });
    const tap = async (id) => {
      const { x, y } = await g((game, id) => game.debug.screenOf(id ? game.closeups.at(id) : 'calendar'), id ?? null);
      await h.page.mouse.move(x, y);
      await g((game) => void game.time.advance(0.5));
      await h.page.mouse.down();
      await g((game) => void game.time.advance(0.1));
      await h.page.mouse.up();
      await g((game) => void game.time.advance(0.8));
    };
    await g((game) => (play.fresh('right'), game.clock.reset(), game.clock.setTime(9), game.time.advance(0.1)));
    await tap();
    const opened = await read();
    await tap('2026-12-28');
    const later = await read();
    await h.shot(`calendar-integration${narrow ? '-390x844' : ''}`);
    await tap('2027-01-04');
    const turned = await read();
    await h.page.click(ui('closeup-close'));
    await g((game) => (game.time.advance(0.5), game.store.save()));
    await h.page.reload();
    await h.page.waitForFunction(() => window.__game?.ready);
    await g((game) => game.ready.then(() => null));
    await g(install);
    const kept = await read();
    await pressBar(h.page, 'reset');
    await h.page.click(ui('reset-scene'));
    const reset = await read();
    assert.deepEqual([opened, later, turned, kept].map(({ day, hour, closeup, bar }) => [day, hour, closeup, bar]), [
      ['2026-12-23', 9, 'calendar', 'Morn'], ['2026-12-28', 9, 'calendar', 'Morn'], ['2027-1-4', 9, 'calendar', 'Morn'], ['2027-1-4', 9, null, 'Morn'],
    ]);
    assert.deepEqual([reset.day, reset.hour], ['2026-12-23', 22]);
    await g(() => play.fresh('right'));
  });

  await check(`66 the wall plate: a look to the right by its button, a switch and the thermostat; Gotchii's lamp-lit desk goes dark, a reload keeps it, Reset › Scene lights it${tag}`, async () => {
    const read = () => g((game) => { const { lights, temperature, closeup } = game.state(); return { ...lights, temperature, closeup, looking: game.scenes.looking }; });
    const tap = async (id) => {
      const { x, y } = await g((game, id) => game.debug.screenOf(game.closeups.current ? game.closeups.at(id) : id), id);
      await h.page.mouse.move(x, y);
      await g((game) => void game.time.advance(0.5));
      await h.page.mouse.down();
      await g((game) => void game.time.advance(0.1));
      await h.page.mouse.up();
      await g((game) => void game.time.advance(0.8));
    };
    await g(() => play.fresh('right'));
    await h.page.click(ui('turn-right'));
    await g((game) => void game.time.advance(1));
    await tap('plate');
    const opened = await read();
    for (const id of ['bulb', 'lamp', 'warmer', 'warmer']) await tap(id);
    const set = await read();
    await h.shot(`plate-integration${narrow ? '-390x844' : ''}`);
    await h.page.click(ui('closeup-close'));
    await g((game) => void game.time.advance(0.5));
    await h.page.click(ui('turn-left'));
    await g((game) => (game.time.advance(1), game.store.save()));
    await h.shot(`plate-integration-dark${narrow ? '-390x844' : ''}`);
    await h.page.reload();
    await h.page.waitForFunction(() => window.__game?.ready);
    await g((game) => game.ready.then(() => null));
    await g(install);
    const kept = await read();
    await pressBar(h.page, 'reset');
    await h.page.click(ui('reset-scene'));
    const reset = await read();
    const lit = { bulb: true, lamp: true, daylight: true, nightstand: true };
    const dark = { bulb: false, lamp: false, daylight: true, nightstand: true };
    assert.deepEqual([opened, set, kept, reset], [
      { ...lit, temperature: 20, closeup: 'plate', looking: 'right' },
      { ...dark, temperature: 22, closeup: 'plate', looking: 'right' },
      { ...dark, temperature: 22, closeup: null, looking: 'front' },
      { ...lit, temperature: 20, closeup: null, looking: 'front' },
    ]);
    await g(() => play.fresh('right'));
  });

  await check(`43 he sits on the pillow, and on the table again when he goes back to the desk${tag}`, async () => {
    const s = await g(async (game) => {
      await play.go('bed');
      play.fresh('both');
      const him = game.interactables.get('gotchii');
      play.tap('gotchii');
      play.tap('pillow');
      game.time.advance(2);
      const sat = [him.slot, him.object3D.position.y > 8];
      await play.go('desk');
      game.time.advance(2);
      return { sat, after: [him.slot, him.object3D.position.y < 6.1, game.objects.list.length] };
    });
    assert.deepEqual(s, { sat: ['pillow.seat', true], after: [null, true, TOOLS.length] });
  });

  await check(`47 the markers, on the rug: a line on the paper; a line on him is dirt, and the wet sponge takes it off${tag}`, async () => {
    const s = await g((game) => {
      const out = {};
      play.go('floor');
      play.fresh('right');
      const paper = game.objects.get('paper');
      out.here = [!!game.objects.get('markers'), !!paper];
      play.tap('markers');
      play.rub('paper', 1);
      out.marks = paper.setting().replace(/\./g, '').length;
      play.rub('gotchii', 1.5, 20);
      out.held = game.controls.holding('right')?.id;
      const drawn = [game.gotchii.ink, game.gotchii.care.dirt];
      out.dirty = drawn[0] > 5 && drawn[1] > 0.005;
      game.controls.drop('right');
      play.go('desk'); // where the water is; the ink comes along
      game.time.advance(1);
      play.tap('sponge');
      play.tap('basin');
      play.rub('gotchii', 6, 30);
      out.washed = game.gotchii.ink < drawn[0] / 2;
      out.errors = game.debug.errors;
      play.fresh('right');
      out.ink = game.gotchii.ink;
      return out;
    });
    assert.deepEqual([s.here, s.held, s.dirty, s.washed, s.errors, s.ink], [[true, true], 'markers', true, true, [], 0], JSON.stringify(s));
    assert(s.marks > 5, JSON.stringify(s));
  });

  await check(`44 the hot-water bottle: pink where it is held against him, and it slips under his blanket${tag}`, async () => {
    const s = await g(async (game) => {
      await play.go('bed');
      play.fresh('right');
      play.tap('bottle');
      play.rub('gotchii', 3);
      const heat = game.gotchii.heat > 0.5;
      play.fresh('both');
      play.tap('blanket');
      play.tap('gotchii');
      game.time.advance(1);
      play.tap('bottle');
      play.tap('blanket');
      game.time.advance(1);
      const slot = game.objects.get('bottle').slot;
      play.tap([0, 0, 24]);
      play.tap('blanket');
      game.time.advance(1);
      const out = { heat, slot, off: game.controls.holding('right')?.id, after: game.objects.get('bottle').slot };
      play.fresh('right');
      await play.go('desk');
      return out;
    });
    assert.deepEqual(s, { heat: true, slot: 'gotchii.under', off: 'blanket', after: null });
  });

  await check(`45 the plush rabbit: it talks to him, sits on his head where he sulks, and is taken off${tag}`, async () => {
    const s = await g(async (game) => {
      await play.go('bed');
      play.fresh('right');
      const by = [];
      const off = game.events.on('act', ({ id, what }) => by.push(`${id}.${what}`));
      play.tap('rabbit');
      document.querySelector('[data-ui="action"]').click();
      off?.();
      play.tap('gotchii');
      game.time.advance(4);
      const out = { by, focus: document.activeElement === document.body, slot: game.objects.get('rabbit').slot, sulks: game.gotchii.sulk > 0.9 };
      play.tap('rabbit');
      play.tap([0, 0, 14]);
      game.time.advance(3);
      out.after = [game.objects.get('rabbit').slot, game.gotchii.sulk < 0.1];
      play.fresh('right');
      await play.go('desk');
      return out;
    });
    assert.deepEqual(s, { by: ['rabbit.talk'], focus: true, slot: 'gotchii.top', sulks: true, after: [null, true] });
  });

  await check(`46 the music box: the other hand winds it, it plays set down, and he listens${tag}`, async () => {
    const s = await g(async (game) => {
      await play.go('bed');
      play.fresh('right');
      const by = { wind: 0, note: 0 };
      const off = game.events.on('act', ({ what }) => by[what]++);
      play.tap('musicbox');
      document.querySelector('[data-ui="action"]').click();
      game.time.advance(0.7);
      const out = { winds: game.controls.sourceOf('left') };
      game.time.advance(1);
      out.back = game.controls.sourceOf('left');
      play.tap([0, 0, 14]);
      game.time.advance(4);
      Object.assign(out, { heard: by.wind > 8 && by.note > 8, down: !!game.objects.get('musicbox').spot, listens: game.gotchii.lull > 0.8 });
      off?.();
      play.fresh('right');
      await play.go('desk');
      return out;
    });
    assert.deepEqual(s, { winds: 'script', back: 'idle', heard: true, down: true, listens: true });
  });

  await check(`61 the bed: from the bar, its objects on the duvet, he is tucked in there, by day too; the key goes back to the desk${tag}`, async () => {
    await g(installOverlap);
    await g(() => play.fresh('both'));
    await h.page.click(ui('place'));
    await h.page.click(ui('place-bed'));
    await g((game) => game.time.advance(1.2));
    const s = await g((game) => {
      const out = { id: game.scenes.current.id, here: game.objects.list.map(({ id }) => id).sort(), faults: solid.faults() };
      play.tap('blanket');
      play.tap('gotchii');
      game.debug.moveTo([0, 0, 24]);
      game.clock.setTime(9);
      game.time.advance(1.5);
      return Object.assign(out, { tucked: game.gotchii.hidden, errors: game.debug.errors });
    });
    await h.shot(`bed-tucked${narrow ? '-390x844' : ''}`);
    for (const id of ['blanket', 'pillow', 'bottle', 'rabbit', 'musicbox', 'flashlight']) assert(s.here.includes(id), `${id} is not at the bed: ${s.here}`);
    assert(!TOOLS.some((id) => s.here.includes(id)), JSON.stringify(s));
    assert.deepEqual([s.id, s.faults, s.tucked, s.errors], ['bed', [], true, []], JSON.stringify(s));
    await h.page.keyboard.press('Shift+G');
    await g((game) => game.time.advance(1.2));
    const back = await g((game) => {
      const out = [game.scenes.current.id, game.gotchii.hidden, game.objects.list.map(({ id }) => id)];
      game.clock.reset();
      play.fresh('right');
      return out;
    });
    assert.deepEqual(back, ['desk', false, TOOLS]);
  });

  await check(`49 the flashlight in the dark: he squints at it, it goes through him from behind, a reset lights the room${tag}`, async () => {
    const s = await g(async (game) => {
      await play.go('bed');
      play.fresh('right');
      for (const name of game.room.lights.names) game.room.lights.set(name, false);
      const it = game.objects.get('flashlight');
      play.tap('flashlight');
      document.querySelector('[data-ui="action"]').click();
      game.debug.moveTo([-8, 0, 13]);
      game.time.advance(1.5);
      const out = { squints: game.gotchii.glare > 0.7, focus: document.activeElement === document.body };
      game.controls.drop('all');
      // Behind him.
      const { x, z } = game.interactables.get('gotchii').spot;
      const at = { x: x + 7.6, z: z - 11.4 };
      it.spot = null;
      it.onRelease({ spot: { ...at, yaw: Math.atan2(at.z - z, x - at.x) } });
      game.time.advance(2);
      Object.assign(out, { glows: game.gotchii.glow > 0.8, blinks: game.gotchii.glare < 0.1, own: game.pipeline.stable.state().on.flashlight !== 'screen' });
      play.fresh('right');
      game.reset.scene();
      game.time.advance(1);
      Object.assign(out, { after: game.gotchii.glow, bulb: game.room.lights.get('bulb'), errors: game.debug.errors });
      play.fresh('right');
      await play.go('desk');
      return out;
    });
    assert.deepEqual(s, { squints: true, focus: true, glows: true, blinks: true, own: true, after: 0, bulb: true, errors: [] });
  });

  await check(`48 the game controllers, on the rug: both hands, the buttons; his in front of him, and he mashes it${tag}`, async () => {
    const s = await g((game) => {
      const out = {};
      const by = [];
      const off = game.events.on('act', (e) => by.push(e.by));
      play.go('floor');
      play.fresh('right');
      out.here = [!!game.objects.get('controller'), !!game.objects.get('controller-2')];
      play.tap('controller-2');
      out.forced = [game.controls.mode, game.controls.state().effectiveMode, game.controls.holding('left')?.id];
      play.tap('gotchii');
      game.time.advance(6);
      out.he = by.filter((who) => who === 'gotchii').length;
      play.tap('controller');
      document.querySelector('[data-ui="action"]').click();
      out.me = by.filter((who) => who === 'player').length;
      out.focus = document.activeElement === document.body;
      game.controls.drop('all');
      game.time.advance(1);
      out.free = game.controls.state().effectiveMode;
      off?.();
      play.go('desk');
      play.fresh('right');
      out.errors = game.debug.errors;
      return out;
    });
    assert.deepEqual([s.here, s.forced, s.me, s.focus, s.free, s.errors], [[true, true], ['right', 'both', 'controller-2'], 1, true, 'right', []], JSON.stringify(s));
    assert(s.he > 5, JSON.stringify(s));
  });

  await check(`49 the instant camera, at the mirror: both hands, a flash, a photo of him that both resets keep${tag}`, async () => {
    const s = await g(async (game) => {
      const out = {};
      const what = [];
      const go = async (id) => {
        const there = game.scenes.goTo(id, { fade: 0 });
        game.time.advance(0.1);
        await there;
      };
      const offs = [game.events.on('act', (e) => what.push(e.what)), game.events.on('felt', (e) => e.how === 'dazzle' && what.push(e.how))];
      const button = () => document.querySelector('[data-ui="action"]');
      play.fresh('right');
      await go('mirror');
      out.here = !!game.objects.get('camera');
      game.time.advance(1.5);
      play.tap('camera');
      out.forced = [game.controls.mode, game.controls.state().effectiveMode, game.controls.holding('left')?.id, button().textContent === game.i18n.t('action.shoot')];
      play.tap('gotchii', 2);
      const photo = game.objects.get('photo-1');
      out.what = [...what];
      out.slot = photo?.slot;
      button().click();
      out.focus = document.activeElement === document.body;
      game.time.advance(16);
      out.second = [game.objects.get('photo-2').slot, photo.slot, !!photo.spot];
      game.controls.drop('all', { force: true });
      const own = JSON.stringify(photo.setting());
      game.gotchii.reset();
      game.objects.reset();
      game.time.advance(1);
      out.kept = JSON.stringify(game.objects.get('photo-1').setting()) === own;
      out.toTry = game.objects.toTry.some(({ id }) => id.startsWith('photo'));
      offs.forEach((off) => off?.());
      for (const id of ['photo-1', 'photo-2']) game.objects.discard(id);
      await go('desk');
      play.fresh('right');
      out.left = game.objects.list.length;
      out.errors = game.debug.errors;
      return out;
    });
    assert.deepEqual([s.here, s.forced, s.what, s.slot, s.focus, s.kept, s.toTry, s.left, s.errors], [true, ['right', 'both', 'camera', true], ['shutter', 'dazzle', 'eject'], 'camera.out', true, true, false, TOOLS.length, []], JSON.stringify(s));
    assert(s.second[0] === 'camera.out' && s.second[1] === null && s.second[2], JSON.stringify(s));
  });

  await check(`82 the ball goes under the door, is gone, and comes back; a reset brings it home${tag}`, async () => {
    const s = await g(async (game) => {
      const go = async (id) => {
        const there = game.scenes.goTo(id, { fade: 0 });
        game.time.advance(0.1);
        await there;
        game.time.advance(0.5);
      };
      play.fresh('right');
      await go('floor');
      game.reset.scene();
      const said = [];
      const off = game.events.on('act', ({ id, what }) => id === 'ball' && said.push(what));
      const ball = () => game.objects.get('ball');
      const send = () => {
        play.tap('ball');
        const held = game.controls.holding('right')?.id;
        game.controls.drop('all', { force: true });
        ball().object3D.position.set(-12, 3, -21);
        ball().own.release({ velocity: ball().object3D.position.clone().set(0, 0, -100), thrown: true });
        game.time.advance(2);
        return [held, ball().slot];
      };
      const out = { sent: send() };
      for (let t = 0; t < 150 && ball().slot; t += 0.5) game.time.advance(0.5);
      game.time.advance(6);
      Object.assign(out, { back: ball().slot, lies: ball().lying, again: send() });
      game.reset.scene();
      const [x, , z] = game.scenes.current.spawns.ball;
      out.home = [ball().slot, Math.hypot(ball().spot.x - x, ball().spot.z - z) < 0.01];
      off?.();
      await go('desk');
      play.fresh('right');
      return Object.assign(out, { said, errors: game.debug.errors });
    });
    assert.deepEqual(s, { sent: ['ball', 'hall.ball'], back: null, lies: true, again: ['ball', 'hall.ball'], home: [null, true], said: ['under', 'back', 'under'], errors: [] }, JSON.stringify(s));
  });

  await check(`80 a photo is stuck on the mirror, hangs there after a reset and a trip, and comes off again${tag}`, async () => {
    const s = await g(async (game) => {
      const go = async (id) => {
        const there = game.scenes.goTo(id, { fade: 0 });
        game.time.advance(0.1);
        await there;
        game.time.advance(0.5);
      };
      const out = { said: [] };
      const off = game.events.on('act', ({ id, what }) => id === 'photo-1' && out.said.push(what));
      play.fresh('right');
      await go('mirror');
      game.time.advance(1.5);
      play.tap('camera');
      play.tap('gotchii', 2);
      game.time.advance(16);
      play.tap(innerWidth < 500 ? [-9, 0, 12] : [-19, 0, 6], 1.5);
      play.tap('photo-1');
      out.held = game.controls.holding('right')?.id;
      play.tap(game.interactables.get('glass-2').pickCenter(game.camera.position.clone()).toArray(), 1.5);
      const photo = () => game.objects.get('photo-1');
      out.slots = [photo().slot];
      game.reset.scene();
      game.time.advance(0.5);
      out.slots.push(photo().slot);
      await go('desk');
      out.away = !photo();
      await go('mirror');
      out.slots.push(photo().slot);
      play.tap('photo-1');
      out.again = game.controls.holding('right')?.id;
      game.controls.drop('all', { force: true });
      off?.();
      game.objects.discard('photo-1');
      await go('desk');
      play.fresh('right');
      out.errors = game.debug.errors;
      return out;
    });
    const there = 'glass-2.photo';
    assert.deepEqual([s.held, s.slots, s.away, s.again, s.said, s.errors], ['photo-1', [there, there, there], true, 'photo-1', ['eject', 'stick', 'peel'].filter((w) => s.said.includes(w)), []], JSON.stringify(s));
    assert(s.said.includes('stick') && s.said.includes('peel'), JSON.stringify(s));
  });

  await check(`81 the mister fogs the window, a finger draws in the fog, and a reset wipes it${tag}`, async () => {
    const s = await g(async (game) => {
      const go = async (id) => {
        const there = game.scenes.goTo(id, { fade: 0 });
        game.time.advance(0.1);
        await there;
        game.time.advance(0.5);
      };
      play.fresh('right');
      await go('window');
      const pane = () => game.interactables.get('pane');
      const glass = pane().point(62, 14);
      const out = { dry: pane().state().fogged, drawn: 0 };
      const off = game.events.on('draw', ({ on }) => on === 'pane' && out.drawn++);
      play.tap('mister');
      play.tap(glass, 0.6);
      out.held = game.controls.holding('right')?.id;
      out.fogged = pane().state().fogged;
      out.there = pane().foggedAt(glass);
      play.tap([innerWidth < 500 ? 6 : 10, 0, 8], 1.5);
      play.tap(glass, 0.6);
      Object.assign(out, { after: pane().foggedAt(glass), hands: game.controls.holding('right') });
      off?.();
      game.reset.scene();
      out.reset = pane().state().fogged;
      await go('desk');
      play.fresh('right');
      out.errors = game.debug.errors;
      return out;
    });
    assert(s.fogged > 0 && s.drawn > 0, JSON.stringify(s));
    assert.deepEqual([s.dry, s.held, s.there, s.after, s.hands, s.reset, s.errors], [0, 'mister', true, false, null, 0, []], JSON.stringify(s));
  });

  await check(`94 the mister waters the geranium: dry after days it hangs, a press stands it up, with water it grows, and a reset is the start${tag}`, async () => {
    const s = await g(async (game) => {
      const go = async (id) => {
        const there = game.scenes.goTo(id, { fade: 0 });
        game.time.advance(0.1);
        await there;
        game.time.advance(0.5);
      };
      const days = (n) => game.clock.set(new Date(game.clock.now().getTime() + n * 864e5));
      play.fresh('right');
      await go('window');
      game.reset.scene();
      const plant = game.interactables.get('plant');
      const out = {};
      days(3);
      out.dry = plant.state();
      play.tap('mister');
      const { x, y } = game.debug.screenOf(plant.leaves(game.camera.position.clone()).center.toArray());
      game.debug.pointer('move', x, y);
      game.time.advance(0.7);
      game.debug.pointer('down', x, y);
      game.time.advance(4);
      game.debug.pointer('up', x, y);
      game.time.advance(4);
      out.held = game.controls.holding('right')?.id;
      out.wet = plant.state();
      days(1);
      out.next = plant.state();
      game.reset.scene();
      out.reset = plant.state();
      await go('desk');
      play.fresh('right');
      out.errors = game.debug.errors;
      return out;
    });
    assert(s.dry.hangs === 1 && s.dry.water === 0 && s.wet.water > 0.7 && s.wet.hangs === 0 && s.next.grown > s.wet.grown + 0.1, JSON.stringify(s));
    assert.deepEqual([s.held, s.reset, s.errors], ['mister', { water: 0.6, grown: 0, hangs: 0 }, []], JSON.stringify(s));
  });

  await check(`74 the windowsill: from the bar, its objects and the plant, the rain outside with its sound and gone with it${tag}`, async () => {
    await g(installOverlap);
    await g(() => play.fresh('right'));
    await h.page.click(ui('place'));
    await h.page.click(ui('place-window'));
    await g((game) => game.time.advance(1.2));
    const s = await g((game) => {
      game.clock.setTime(12);
      const read = () => [game.room.weather.sky, +game.room.daylight.strength.toFixed(2), game.room.daylight.sun.strength > 0];
      const out = { id: game.scenes.current.id, here: game.objects.list.map(({ id }) => id).sort(), faults: solid.faults(), fair: read() };
      game.sound.set('rain', true);
      game.time.advance(1);
      out.rain = read();
      return out;
    });
    await h.shot(`sill-rain-integration${narrow ? '-390x844' : ''}`);
    // The birds: he looks at them, now and then.
    const watching = await g((game) => {
      game.sound.set('rain', false);
      game.sound.set('birds', true);
      let seen = 0;
      for (let i = 0; i < 60; i++) (game.time.advance(0.5), (seen += !!game.room.watched));
      const out = [game.room.weather.birds, seen];
      game.sound.set('birds', false);
      game.time.advance(0.1);
      return [...out, game.room.watched];
    });
    assert(watching[0] && watching[1] > 10 && watching[1] < 60 && watching[2] === null, JSON.stringify(watching));
    // A storm: each lightning calls for one thunder, on the audio clock, a moment after it.
    const bolts = await g((game) => {
      const seen = [];
      game.events.on('lightning', ({ after }) => seen.push(after));
      game.sound.set('storm', true);
      window.bolts = seen;
      return null;
    }).then(() => h.page.waitForFunction(() => window.__game.sound.state().context === 'running', null, { timeout: 5000 })).then(() => g((game) => {
      game.time.advance(30);
      const thunders = game.sound.thunders.map(([lit, at]) => at - lit);
      game.sound.set('storm', false);
      return { flashes: window.bolts, thunders };
    }));
    assert(bolts.flashes.length >= 2 && bolts.flashes.length === bolts.thunders.length && bolts.flashes.every((after, i) => after > 0.8 && Math.abs(after - bolts.thunders[i]) < 1e-6), JSON.stringify(bolts));
    const back = await g(async (game) => {
      game.reset.scene();
      await play.go('desk');
      game.clock.setTime(12);
      const out = [game.room.weather.sky, game.scenes.current.id, game.debug.errors];
      game.clock.reset();
      play.fresh('right');
      return out;
    });
    assert.deepEqual(s, { id: 'window', here: ['globe', 'handfan', 'magnifier', 'mister'], faults: [], fair: ['fair', 1, true], rain: ['rain', 0.6, false] });
    assert.deepEqual(back, ['fair', 'desk', []]);
  });

  await check(`70 the plant mister: sprayed with the button and pressed on him, he is damp, the drops dry${tag}`, async () => {
    const s = await g(async (game) => {
      const out = {};
      await play.go('window');
      play.fresh('right');
      game.gotchii.setCare({ wet: 0 });
      out.here = !!game.objects.get('mister');
      const it = game.objects.get('mister');
      play.tap('mister');
      const button = document.querySelector('[data-ui="action"]');
      out.label = button.textContent === game.i18n.t('action.spray');
      game.debug.moveTo([12, 0, 13]);
      game.time.advance(1);
      button.click();
      game.time.advance(0.1);
      out.air = it.drops().air > 5;
      out.focus = document.activeElement === document.body;
      const before = game.gotchii.wet;
      play.tap('gotchii');
      out.damp = game.gotchii.wet > before + 0.02 && game.gotchii.wet < 0.4;
      out.own = game.pipeline.stable.state().on.mister !== 'screen';
      game.time.advance(12);
      out.dry = it.drops();
      game.controls.drop('all');
      await play.go('desk');
      play.fresh('right');
      out.errors = game.debug.errors;
      return out;
    });
    assert.deepEqual(s, { here: true, label: true, air: true, focus: true, damp: true, own: true, dry: { air: 0, left: 0 }, errors: [] });
  });

  await check(`71 the hand fan: switched on it dries him, his hair streams, at the desk it is still${tag}`, async () => {
    const s = await g(async (game) => {
      const out = {};
      await play.go('window');
      play.fresh('right');
      out.here = !!game.objects.get('handfan');
      play.tap('handfan');
      document.querySelector('[data-ui="action"]').click();
      out.focus = document.activeElement === document.body;
      game.gotchii.setCare({ wet: 0.6 });
      game.debug.moveTo('gotchii');
      game.time.advance(4);
      out.dries = game.gotchii.wet < 0.4;
      out.blown = game.gotchii.blown > 0.4;
      out.own = game.pipeline.stable.state().on.handfan !== 'screen';
      game.controls.drop('all');
      await play.go('desk');
      game.time.advance(1.5);
      out.calm = game.gotchii.blown < 0.01;
      play.fresh('right');
      out.errors = game.debug.errors;
      return out;
    });
    assert.deepEqual(s, { here: true, focus: true, dries: true, blown: true, own: true, calm: true, errors: [] });
  });

  await check(`72 the magnifying glass: a picture for what it is over; the hot spot of the afternoon sun, none at night${tag}`, async () => {
    const s = await g(async (game) => {
      const out = {};
      await play.go('window');
      play.fresh('right');
      const it = game.objects.get('magnifier');
      play.tap('magnifier');
      await play.go('desk'); // in the hand
      out.here = game.controls.holding('right') === it;
      game.debug.moveTo('sponge');
      game.time.advance(1);
      out.sponge = it.shows().view;
      game.debug.moveTo('gotchii');
      game.time.advance(1);
      out.him = it.shows().id;
      out.own = game.pipeline.stable.state().on.magnifier !== 'screen';
      const hottest = () => {
        let most = 0;
        for (let i = 0; i < 9; i++) for (const y of [0.42, 0.5, 0.6]) {
          game.debug.pointer('move', innerWidth * (0.05 + i * 0.06), innerHeight * y);
          game.time.advance(0.3);
          most = Math.max(most, it.shows().heat);
        }
        return most;
      };
      out.night = hottest();
      game.clock.setTime(15, 30);
      out.sun = hottest() > 0.4;
      game.controls.drop('all');
      game.reset.scene();
      play.fresh('right');
      out.errors = game.debug.errors;
      return out;
    });
    assert.deepEqual(s, { here: true, sponge: 'sponge', him: 'gotchii', own: true, night: 0, sun: true, errors: [] });
  });

  await check(`73 the snow globe: shaken in both hands it snows; put down near him he watches and rests, then the snow lies${tag}`, async () => {
    const s = await g(async (game) => {
      const out = {};
      await play.go('window');
      play.fresh('both');
      out.here = !!game.objects.get('globe');
      const it = game.objects.get('globe');
      out.lies = it.snows().falling;
      play.tap('globe');
      out.held = Object.values(game.controls.state().holding).every((id) => id === 'globe');
      const { x, y } = game.debug.screenOf([0, 6, 10]);
      for (let i = 0; i < 10; i++) {
        game.debug.pointer('move', x + (i % 2 ? 1 : -1) * Math.min(90, innerWidth * 0.16), y);
        game.time.advance(0.14);
      }
      out.storm = it.snows().falling > 0.8;
      game.controls.drop('all');
      game.time.advance(3);
      out.watches = game.gotchii.snow > 0.6;
      game.time.advance(17);
      out.after = it.snows().falling;
      out.over = game.gotchii.snow < 0.1;
      await play.go('desk');
      game.reset.scene();
      play.fresh('right');
      out.errors = game.debug.errors;
      return out;
    });
    assert.deepEqual(s, { here: true, lies: 0, held: true, storm: true, watches: true, after: 0, over: true, errors: [] });
  });

  await check(`27 footsteps in the house: the switch in the sound menu, a walk that comes and goes${tag}`, async () => {
    const read = () => g((game) => ({ on: game.sound.state().footsteps, walking: game.sound.footsteps.walking, next: game.sound.footsteps.next() }));
    await g((game) => (game.sound.reset(), game.sound.setVolume(1), game.sound.footsteps.set(false), null));
    await h.page.mouse.click(size[0] / 2, size[1] * 0.94);
    await silent();
    assert.deepEqual(await read(), { on: false, walking: false, next: null });
    await pressBar(h.page, 'sound');
    await h.page.click(ui('sound-footsteps'));
    assert.equal(await h.page.locator(ui('sound-footsteps')).getAttribute('aria-pressed'), 'true');
    assert(await unfocused());
    const s = await read();
    assert(s.on && !s.walking && s.next > 175 && s.next <= 420, JSON.stringify(s));
    const rect = (id) => h.page.locator(ui(id)).boundingBox();
    const menu = await rect('sound-menu');
    assert(menu.x >= 0 && menu.x + menu.width <= size[0] && menu.y + menu.height <= size[1], JSON.stringify(menu));
    for (const id of ['mode-left', 'mode-right', 'mode-both', 'action', 'sound-volume']) {
      const box = (await h.page.locator(ui(id)).isVisible()) && (await rect(id));
      if (box && id !== 'sound-volume') assert(!overlap(menu, box), `${id}: ${JSON.stringify([menu, box])}`);
      if (id === 'sound-volume') assert(overlap(menu, box) && box.y + box.height <= menu.y + menu.height);
    }
    await h.shot(`sound-footsteps${narrow ? '-390x844' : ''}`);
    await pressBar(h.page, 'sound');
    const { seconds, kind } = await g((game) => game.sound.footsteps.walk());
    const max = await g(async (game, seconds) => {
      let max = 0;
      const until = performance.now() + (seconds + 5) * 1000;
      while (game.sound.footsteps.walking && performance.now() < until) {
        max = Math.max(max, game.sound.state().level);
        await new Promise((r) => setTimeout(r, 40));
      }
      return max;
    }, seconds);
    assert.equal((await read()).walking, false);
    await silent();
    assert(max > 5e-3, `heard: ${max}`);
    await g((game) => (game.sound.footsteps.set(false), game.sound.setVolume(0.6)));
    return { kind, seconds: +seconds.toFixed(1), level: +max.toFixed(3) };
  });

  // What the objects of SCENES.md part 4 still lacked.
  await check(`100 the ball, brought to the bed, bounces off him on the pillow${tag}`, async () => {
    const s = await g(async (game) => {
      await play.go('floor');
      play.fresh('right');
      play.tap('ball');
      await play.go('bed');
      const him = game.interactables.get('gotchii');
      const ball = game.objects.get('ball');
      const out = { held: game.controls.holding('right')?.id };
      game.controls.drop('all', { force: true });
      game.controls.setMode('both');
      play.tap('gotchii');
      play.tap('pillow', 2);
      out.sat = [him.slot, game.link.state.facts.includes('Gotchii is on Pillow.')];
      const { x, y, z } = him.object3D.position;
      const said = [];
      const off = game.events.on('felt', ({ how }) => said.push(how));
      ball.slot = null;
      ball.object3D.position.set(x + 3, y + 1, z + 16);
      ball.onRelease({ velocity: ball.object3D.position.clone().set(-20, 0, -120), spot: null, thrown: true });
      game.time.advance(5);
      off();
      out.met = said.some((how) => ['bump', 'bounce'].includes(how));
      out.after = [him.slot, ball.lying];
      game.reset.scene();
      await play.go('desk');
      play.fresh('right');
      return { ...out, errors: game.debug.errors };
    });
    assert.deepEqual(s, { held: 'ball', sat: ['pillow.seat', true], met: true, after: ['pillow.seat', true], errors: [] });
  });

  await check(`101 the music box, wound with the button, is stopped with a finger on its crank, and goes on${tag}`, async () => {
    const s = await g(async (game) => {
      await play.go('bed');
      play.fresh('right');
      play.tap('musicbox');
      document.querySelector('[data-ui="action"]').click();
      game.time.advance(1.5);
      play.tap([0, 0, 14], 1.5);
      const it = game.objects.get('musicbox');
      const crank = () => game.interactables.get('crank').pickCenter(game.camera.position.clone()).toArray();
      const out = [game.controls.holding('right'), !!it.playing()];
      play.tap(crank());
      out.push(!!it.playing(), game.controls.holding('right'));
      play.tap(crank());
      out.push(!!it.playing());
      game.reset.scene();
      out.push(!!it.playing());
      await play.go('desk');
      play.fresh('right');
      return [...out, !!game.interactables.get('crank'), game.debug.errors];
    });
    assert.deepEqual(s, [null, true, false, null, true, false, false, []]);
  });

  await check(`102 shadow puppets: he is covered, the light in one hand, and the other makes a rabbit, then a dog${tag}`, async () => {
    const stage = narrow ? [2, 0, 14] : [2, 0, 15];
    const s = await g(async (game, [stage, light]) => {
      await play.go('bed');
      play.fresh('both');
      play.tap('blanket');
      play.tap('gotchii', 2);
      game.controls.setMode('right');
      play.tap('flashlight');
      document.querySelector('[data-ui="action"]').click();
      game.debug.moveTo(light);
      game.time.advance(1);
      game.controls.setMode('left');
      game.debug.moveTo(stage);
      game.time.advance(1);
      const blanket = game.objects.get('blanket');
      const out = [blanket.slot, blanket.figures().figure];
      play.tap(stage);
      out.push(blanket.figures().figure, blanket.figures().shadow);
      game.debug.moveTo('gotchii');
      game.time.advance(0.6);
      out.push(blanket.figures().figure);
      game.reset.scene();
      await play.go('desk');
      play.fresh('right');
      return [...out, game.debug.errors];
    }, [stage, narrow ? [11, 0, 16] : [18, 0, 14]]);
    assert.deepEqual(s, ['gotchii.cover', 'rabbit', 'dog', 'left', null, []]);
  });

  await check(`104 at noon the desk stands in the way of the daylight; at night nothing does${tag}`, async () => {
    const s = await g(async (game) => {
      // Its shadow on the door, or on an upright screen the floor under it.
      await play.go(innerWidth < innerHeight ? 'desk' : 'floor');
      play.fresh('right');
      const { shade } = game.room;
      game.room.lights.set('nightstand', false); // the furniture stops this one at night too
      const changed = (hour) => {
        game.clock.setTime(hour);
        game.time.advance(0.2);
        shade.on = false;
        const free = game.debug.pixels().data.slice();
        shade.on = true;
        const { data } = game.debug.pixels();
        let [n, up] = [0, 0];
        for (let i = 0; i < data.length; i += 4) {
          const d = data[i] + data[i + 1] + data[i + 2] - free[i] - free[i + 1] - free[i + 2];
          if (Math.abs(d) > 20) n++;
          if (d > 20) up++;
        }
        return [n / (data.length / 4), up, n];
      };
      const out = { noon: changed(12), night: changed(23) };
      game.reset.scene();
      await play.go('desk');
      play.fresh('right');
      return { ...out, errors: game.debug.errors };
    });
    assert(s.noon[0] > 0.005 && s.noon[1] < 0.02 * s.noon[2], JSON.stringify(s)); // (A dark tone may turn to a lighter one of another hue.)
    assert.deepEqual([s.night, s.errors], [[0, 0, 0], []]);
  });

  await check(`107 the lamp on the nightstand: a tap puts it off, the bed and the hand get darker, the desk does not; Reset lights it${tag}`, async () => {
    await g(async (game) => {
      await play.go('bed');
      play.fresh('right');
      game.clock.setTime(23, 0);
      for (const name of ['bulb', 'lamp']) game.room.lights.set(name, false);
      await game.scenes.look('right', { duration: 0 });
      game.time.advance(0.5);
    });
    const s = await g(async (game) => {
      const { lights } = game.room;
      const mean = () => { const { data } = game.debug.pixels(); let sum = 0; for (let i = 0; i < data.length; i += 4) sum += data[i] + data[i + 1] + data[i + 2]; return sum / (data.length / 4) / 3; };
      const see = async () => {
        await game.scenes.look('front', { duration: 0 });
        game.time.advance(0.5);
        const at = [mean(), game.handLook.params.room, game.handLook.params.lampStrength];
        await play.go('desk');
        game.time.advance(0.5);
        const desk = [mean(), game.handLook.params.room];
        await play.go('bed');
        await game.scenes.look('right', { duration: 0 });
        game.time.advance(0.5);
        return { at, desk };
      };
      const lit = await see();
      const { x, y } = game.debug.screenOf('nightstand');
      return { lit, on: lights.get('nightstand'), x, y };
    });
    // A real pointer.
    await h.page.mouse.move(s.x, s.y);
    await g((game) => game.time.advance(0.8));
    await h.page.mouse.down();
    await g((game) => game.time.advance(0.05));
    await h.page.mouse.up();
    const t = await g(async (game) => {
      game.time.advance(0.8);
      const { lights } = game.room;
      const out = { on: lights.get('nightstand') };
      await game.scenes.look('front', { duration: 0 });
      game.time.advance(0.5);
      const { data } = game.debug.pixels();
      let sum = 0;
      for (let i = 0; i < data.length; i += 4) sum += data[i] + data[i + 1] + data[i + 2];
      out.at = [sum / (data.length / 4) / 3, game.handLook.params.room, game.handLook.params.lampStrength];
      game.reset.scene();
      out.reset = lights.state();
      await play.go('desk');
      play.fresh('right');
      return { ...out, errors: game.debug.errors };
    });
    assert.deepEqual([s.on, t.on, t.reset, t.errors], [true, false, { bulb: true, lamp: true, daylight: true, nightstand: true }, []]);
    assert(t.at[0] < s.lit.at[0] - 8 && t.at[1] < s.lit.at[1] - 0.15 && s.lit.at[2] === 1 && t.at[2] === 0, JSON.stringify([s, t]));
    assert(s.lit.desk[1] <= 0.31, JSON.stringify(s)); // at the desk it is dark, this lamp lit or not
  });

  await check(`105 tucked in: the blanket around him, a touch on each side; Reset takes it off${tag}`, async () => {
    await g(async (game) => {
      play.fresh('right');
      await play.go('bed');
      game.reset.scene();
      game.controls.setMode('right');
      game.time.advance(1);
      play.tap('blanket');
      play.tap('gotchii');
      game.time.advance(1.5);
      for (const side of [-1, 1]) {
        const { x, y, z } = game.gotchii.center();
        play.tap([x + side * 5, y - 2, z + 4]);
      }
      game.debug.moveTo([0, 0, 24]);
      game.time.advance(2);
    });
    await h.shot(`integration-105${tag.replace(/\W+/g, '-')}`);
    const s = await g(async (game) => {
      const out = [game.gotchii.tucked];
      game.reset.scene();
      game.time.advance(1);
      out.push(game.gotchii.tucked, game.objects.get('blanket').slot ?? null);
      await play.go('desk');
      play.fresh('right');
      return [...out, game.debug.errors];
    });
    assert.deepEqual(s, [true, false, null, []]);
  });

  await check(`106 the sock puppet: one hand has its own mind, the other combs him; off again${tag}`, async () => {
    const taken = await g(async (game) => {
      play.fresh('right');
      await play.go('mirror');
      game.reset.scene();
      game.controls.setMode('right');
      game.time.advance(1);
      play.tap('sock');
      game.time.advance(0.6);
      return game.controls.state().holding.right;
    });
    await h.page.click(ui('action'));
    const s = await g((game) => {
      game.time.advance(1);
      play.tap('comb');
      game.time.advance(0.6);
      const sock = game.objects.get('sock');
      const did = new Set();
      for (let i = 0; i < 300; i++) {
        game.time.advance(1 / 15);
        did.add(sock.puppet()?.does);
      }
      return [{ ...game.controls.state().holding }, game.controls.effectiveMode, did.has('talk') && did.has('listen')];
    });
    await h.shot(`integration-106${tag.replace(/\W+/g, '-')}`);
    const after = await g(async (game) => {
      game.controls.drop('all', { force: true });
      game.time.advance(1);
      const out = [game.objects.get('sock').puppet(), game.controls.effectiveMode, game.controls.forced];
      game.reset.scene();
      await play.go('desk');
      play.fresh('right');
      return [...out, game.debug.errors];
    });
    assert.deepEqual([taken, ...s, ...after], ['sock', { left: 'comb', right: 'sock' }, 'left', true, null, 'right', null, []]);
  });

  await check(`108 where is it: what is left at another place is named in the place menu; without room it goes home, and a line says so${tag}`, async () => {
    await g(async (game) => {
      play.fresh('right');
      await play.go('bed');
      game.reset.scene();
      game.controls.setMode('right');
      game.time.advance(1);
      play.tap('rabbit');
      await play.go('desk');
      play.tap(innerWidth < 500 ? [0, 0, 8] : [6, 0, 12], 1.5);
      await play.go('floor');
      game.i18n.setLang('en');
    });
    await h.page.click(ui('place'));
    const named = await h.page.textContent(ui('things-desk'));
    await h.shot(`integration-108${tag.replace(/\W+/g, '-')}`);
    await h.page.click(ui('place-desk'));
    const s = await g((game) => {
      const real = game.placement.find;
      game.placement.find = (it, ...how) => (it.id === 'rabbit' ? null : real(it, ...how)); // as on a smaller screen
      game.time.advance(1.2);
      game.placement.find = real;
      return [document.querySelector('[data-ui="went-home"]').textContent, !!game.objects.get('rabbit'), game.objects.away()];
    });
    const after = await g(async (game) => {
      game.time.advance(6);
      const out = [document.querySelector('[data-ui="went-home"]').textContent];
      await play.go('bed');
      out.push(!!game.objects.get('rabbit'));
      await play.go('desk');
      play.fresh('right');
      return [...out, game.debug.errors];
    });
    assert.deepEqual([named, ...s, ...after], ['Also here: Plush rabbit', 'No room here. Gone home: Plush rabbit (Bed)', false, [], '', true, []]);
  });

  await check(`109 room for what is carried: two things are put down on the desk, one on the bed; the spoon is at home in the bowl on an upright screen${tag}`, async () => {
    const s = await g(async (game) => {
      const bring = async (id, from, to, at) => {
        await play.go(from);
        game.controls.setMode('right');
        play.tap(id);
        const took = game.controls.holding('right')?.id;
        await play.go(to);
        play.tap(at, 1.5);
        return [took, game.controls.holding('right'), !!game.objects.get(id)?.spot];
      };
      play.fresh('right');
      for (const id of ['mirror', 'floor', 'bed', 'desk']) {
        await play.go(id);
        game.reset.scene();
        game.time.advance(0.5);
      }
      const { slot, flags } = game.objects.get('spoon');
      return [slot, flags.loaded, await bring('pillow', 'bed', 'desk', [-2, 0, 13]), await bring('camera', 'mirror', 'desk', [8, 0, 4]), !!game.objects.get('pillow')?.spot];
    });
    await h.shot(`integration-109${tag.replace(/\W+/g, '-')}`);
    const bowl = await g(async (game) => {
      const { bowl } = Object.fromEntries(game.objects.list.map((it) => [it.id, it]));
      play.tap('bowl');
      const took = game.controls.holding('right')?.id;
      await play.go('bed');
      play.tap([0, 0, 10], 1.5);
      const out = [took, game.controls.holding('right'), !!bowl.spot];
      game.reset.scene();
      await play.go('desk');
      game.reset.scene();
      play.fresh('right');
      return [...out, game.objects.get('spoon').slot, game.debug.errors];
    });
    await h.shot(`integration-109-home${tag.replace(/\W+/g, '-')}`);
    const seat = narrow ? 'bowl.rim' : null;
    assert.deepEqual([s, bowl], [[seat, false, ['pillow', null, true], ['camera', null, true], true], ['bowl', null, true, seat, []]]);
  });

  await check(`103 the pillow stood up beside him with the button: he leans on it; the blanket over both is a fort; Reset lays it flat${tag}`, async () => {
    await g(async (game) => {
      play.fresh('both');
      await play.go('bed');
      game.reset.scene();
      game.controls.setMode('both');
      game.time.advance(1);
      play.tap('pillow');
    });
    await h.page.click(ui('action'));
    const s = await g((game) => {
      game.time.advance(0.5);
      const { x, z } = game.interactables.get('gotchii').spot;
      play.tap([x, 0, z - 10]);
      game.time.advance(1);
      return [game.gotchii.wall, game.controls.state().holding.left];
    });
    await h.shot(`integration-103${tag.replace(/\W+/g, '-')}`);
    const fort = await g((game) => {
      play.tap('blanket');
      play.tap('gotchii');
      game.time.advance(1.5);
      return [game.gotchii.fort?.lies, game.gotchii.hidden];
    });
    await h.shot(`integration-103-fort${tag.replace(/\W+/g, '-')}`);
    const after = await g(async (game) => {
      game.reset.scene();
      game.time.advance(1);
      const flat = [game.gotchii.wall, game.gotchii.fort];
      await play.go('desk');
      play.fresh('right');
      return [...flat, game.debug.errors];
    });
    assert.deepEqual([...s, ...fort, ...after], ['behind', null, true, true, null, null, []]);
  });
}

const h = asked.includes('desk') && (await launch({ query: 'mode=right' }));
if (h) try {
  const g = h.game;
  await suite(h, [1280, 800], false);

  await check('6 in a sorry state from the menu, and care from the debug panel', async () => {
    await g(() => play.fresh('right'));
    await h.page.keyboard.press('h');
    for (const key of 'e4e') await h.page.keyboard.press(key);
    // The grime comes over a few seconds.
    const gross = await g((game) => (game.time.advance(4), game.gotchii.grossness));
    assert(gross > 0.7, `grossness ${gross}`);
    await h.page.locator(ui('care-dirt')).fill('0.3');
    assert(Math.abs((await g((game) => game.gotchii.care.dirt)) - 0.3) < 0.02);
    await h.page.click(ui('density-3'));
    assert.deepEqual(await g((game) => [game.pipeline.pixel, game.pipeline.sizes.hand]), [{ step: 2, size: 4 }, [320, 200]]);
    await h.page.click(ui('density-2'));
    await g((game) => {
      play.fresh('both');
      play.tap('gotchii', 1);
      game.controls.action();
      game.time.advance(2);
    });
    await h.page.click(ui('debug-reset'));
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
          // (In a corner that is the basin's or the bowl's, the sponge may go to its rim.)
          if (!game.objects.get(id).slot) out.rests.push([id, ...game.objects.get(id).object3D.position.toArray()]);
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

  await check('9 both languages, no raw key; settings persist, the URL wins without being stored; what it says of the lamp and the radio is the game’s and stays', async () => {
    const texts = () => g(() => [...document.querySelectorAll('#hud *')].flatMap((n) => [n.children.length ? '' : n.textContent, n.title, n.getAttribute('aria-label') ?? '']).filter(Boolean));
    await h.page.keyboard.press('h');
    const seen = {};
    for (const lang of ['en', 'fr']) {
      seen[lang] = await g((game, lang) => (game.i18n.setLang(lang), play.fresh('both'), play.tap('basin'), null), lang).then(texts);
      const raw = seen[lang].filter((text) => /^[a-z]+(\.[a-z0-9-]+)+$/i.test(text) && text !== 'three.js'); // three.js is a name
      assert.deepEqual(raw, []);
    }
    assert(seen.fr.some((text) => text.includes('bassine')) && seen.en.some((text) => text.includes('basin')));
    await g((game) => {
      play.fresh('left');
      game.vision.set('mono');
      game.pipeline.setDensity(3);
      game.pipeline.setRenderer('classic');
      game.pipeline.stable.set('fine', false);
      game.pipeline.stable.setTexels(true);
      game.scenes.setLamp(false);
      game.skin.set('honey');
      game.sound.set('fan', true);
      game.sound.setEffects(false);
      game.sound.footsteps.set(false);
      game.sound.setVolume(0.4);
    });
    const read = () => g((game) => [game.i18n.lang, game.vision.mode, game.controls.mode, game.pipeline.pixel.size, game.scenes.lampOn, game.skin.tone, game.sound.active, game.sound.effects, game.sound.volume, game.sound.radio.on, game.sound.footsteps.on, Object.values(game.state().renderer)]);
    const url = new URL(h.page.url());
    const open = async (query) => {
      await h.page.goto(`${url.origin}/?paused=1${query}`);
      await h.page.waitForFunction(() => window.__game?.ready);
      await g((game) => game.ready);
    };
    const stored = ['fr', 'mono', 'left', 6, false, 'honey', ['fan'], false, 0.4, false, false, ['classic', true, false, ['objects', 'hands', 'gotchii']]];
    await open('');
    assert.deepEqual(await read(), stored);
    await open('&lang=en&vision=full&mode=both&px=5&lamp=1&skin=a1b2c3&sound=rain,birds&effects=1&volume=0.2&radio=1&footsteps=1&renderer=stable&dither=0&fine=1&texels=none');
    await g((game) => game.store.save());
    assert.deepEqual(await read(), ['en', 'full', 'both', 9, true, 'custom', ['rain', 'birds'], true, 0.2, true, true, ['stable', false, true, []]]);
    await open('');
    // The lamp and the radio are the game's, which keeps what the address said of them (docs/VIEWS.md part 8); the rest are settings.
    const [lamp, radio] = [4, 9];
    assert.deepEqual(await read(), stored.map((value, i) => (i === lamp || i === radio ? true : value)));
  });
} finally {
  await h.close();
}

const small = asked.includes('phone') && (await launch({ size: [390, 844], query: 'mode=right' }));
if (small) try {
  await suite(small, [390, 844], true);
} finally {
  await small.close();
}

// Two places more, that only the checks have (lib/places.js), until the game has some.
for (const size of sizes('places', [[1280, 800], [390, 844]])) {
  const tag = size[0] < 720 ? ' (390x844)' : '';
  const p = await launch({ size, places: true, query: 'mode=right&footsteps=0' });
  const wait = (s) => p.game((game, s) => game.time.advance(s), s);
  try {
    await check(`60 changing place: from the bar, what is held goes along, Gotchii comes along as he is, a reload stays there, the key goes on; each place has its own objects${tag}`, async () => {
      await p.game(install);
      const before = await p.game((game) => {
        play.fresh('right', { hunger: 0.5, dirt: 0.8, wet: 0.4 });
        play.tap('sponge');
        return { held: game.state().controls.holding.right, care: play.care() };
      });
      assert.equal(before.held, 'sponge');
      const read = () => p.game((game) => ({ id: game.scenes.current.id, holding: game.state().controls.holding, care: { ...game.gotchii.care, wet: game.gotchii.wet }, him: game.debug.screenOf('gotchii') }));
      await p.page.click(ui('place'));
      await p.page.click(ui('place-bed'));
      await wait(1.2);
      const there = await read();
      assert.deepEqual([there.id, there.holding], ['bed', { left: null, right: 'sponge' }]);
      for (const [k, v] of Object.entries(before.care)) assert(Math.abs(there.care[k] - v) < 0.05, `${k}: ${v} → ${there.care[k]}`);
      assert(there.him.x > size[0] * 0.3 && there.him.x < size[0] * 0.7 && there.him.y > 100 && there.him.y < size[1] - 100, JSON.stringify(there.him));
      // It goes on being used there, and is left at home again.
      assert(await p.game((game) => (game.gotchii.setCare({ wet: 0.6 }), game.link.control('set', 'Sponge is Wet, has Water 4.'), play.rub('gotchii', 0.6), play.events('care').some(({ kind, amount }) => kind === 'wash' && amount > 0))));
      await p.game((game) => (game.controls.drop('all'), game.time.advance(1), game.gotchii.setCare({ dirt: 0.8 }), game.reset.scene(), game.time.advance(1)));
      // He can be touched there.
      assert(await p.game((game) => (play.tap('gotchii'), play.events('touch').some(({ id }) => id === 'gotchii'))));
      // The things of the desk stayed there; one of the bed is taken.
      const own = await p.game((game) => {
        const here = game.objects.list.map((it) => it.id);
        play.tap('bottle');
        return { here, held: game.state().controls.holding.right };
      });
      assert.deepEqual([TOOLS.some((id) => own.here.includes(id)), own.here.includes('blanket'), own.held], [false, true, 'bottle'], JSON.stringify(own));
      await p.game((game) => game.store.save());
      await p.page.reload();
      await p.page.waitForFunction(() => window.__game?.ready);
      await p.game((game) => game.ready.then(() => null));
      const again = await read();
      assert.deepEqual([again.id, again.holding], ['bed', { left: null, right: 'bottle' }], 'what the game has is in the hand still');
      await p.game(install);
      await p.game((game) => (game.controls.drop('all'), game.time.advance(1)));
      for (const id of ['floor', 'desk']) {
        await p.page.keyboard.press('g');
        await wait(1.2);
        const now = await read();
        assert.deepEqual([now.id, now.holding], [id, NONE]);
      }
      assert.deepEqual(await p.game((game) => (play.tap('sponge'), [game.objects.list.map((it) => it.id), game.state().controls.holding.right])), [TOOLS, 'sponge']);
      await p.shot(`places-play${tag ? '-390x844' : ''}`);
    });
    await check(`61 a thing carried to another place by the keys, left there, kept over a reload, and sent home by the reset${tag}`, async () => {
      const go = async () => (await p.page.keyboard.press('g'), await wait(1.2));
      const read = () => p.game((game) => ({ id: game.scenes.current.id, holding: game.state().controls.holding.right, brush: game.objects.get('brush')?.spot ?? null, faults: solid.faults() }));
      await p.game(installOverlap);
      await p.game((game) => (play.fresh('right'), play.tap('brush')));
      await go();
      let s = await read();
      assert.deepEqual([s.id, s.holding, s.faults], ['bed', 'brush', []]);
      await p.page.keyboard.press('q');
      await wait(1);
      s = await read();
      assert.deepEqual([s.holding, !!s.brush, s.faults], [null, true, []]);
      const { brush } = s;
      await p.game((game) => game.store.save());
      await p.page.reload();
      await p.page.waitForFunction(() => window.__game?.ready);
      await p.game((game) => game.ready.then(() => null));
      await p.game(install);
      await p.game(installOverlap);
      // (The game has it to a hundredth of a degree.)
      const tidy = ({ x, z, yaw }) => [x, z, yaw].map((n) => +n.toFixed(3));
      assert.deepEqual(tidy((await read()).brush), tidy(brush));
      await go();
      await go();
      s = await read();
      assert.deepEqual([s.id, s.brush], ['desk', null]);
      await pressBar(p.page, 'reset');
      await p.page.click(ui('reset-scene'));
      await wait(1);
      s = await read();
      assert(s.brush, 'the reset of its home fetches it');
      assert.deepEqual(s.faults, []);
      await go();
      assert.equal((await read()).brush, null);
    });
  } finally {
    await p.close();
  }
}

// The game's own places.
for (const size of sizes('mirror', [[1280, 800], [390, 844]])) {
  const tag = size[0] < 720 ? ' (390x844)' : '';
  const p = await launch({ size, query: 'mode=right&footsteps=0' });
  try {
    await check(`61 the wardrobe mirror: from the bar, he comes along as he is and is in the glass, a reload stays there, the key goes back${tag}`, async () => {
      await p.game(install);
      await p.game((game) => (play.fresh('right', { dirt: 0.8 }), game.time.advance(0.5)));
      await p.page.click(ui('place'));
      await p.page.click(ui('place-mirror'));
      await p.game((game) => game.time.advance(1.5));
      const read = () => p.game((game) => {
        const [glass] = game.pipeline.mirrors;
        const him = game.interactables.get('gotchii').object3D;
        const count = () => {
          const a = game.debug.pixels();
          glass.on = false; // the last picture stays in the glass
          him.visible = false;
          const still = game.debug.pixels();
          glass.on = true;
          const b = game.debug.pixels();
          him.visible = true;
          let n = 0;
          for (let i = 0; i < a.data.length; i += 4) n += Math.abs(still.data[i] - b.data[i]) + Math.abs(still.data[i + 1] - b.data[i + 1]) > 24;
          return n;
        };
        return { id: game.scenes.current.id, dirt: +game.gotchii.care.dirt.toFixed(1), camera: !!game.objects.get('camera'), inGlass: count(), errors: game.debug.errors };
      });
      const there = await read();
      assert.deepEqual([there.id, there.dirt, there.camera, there.errors], ['mirror', 0.8, true, []], JSON.stringify(there));
      assert(there.inGlass > 300, JSON.stringify(there));
      assert(await p.game((game) => (play.tap('gotchii'), play.events('touch').some(({ id }) => id === 'gotchii'))));
      await p.shot(`play-mirror${tag ? '-390x844' : ''}`);
      await p.game((game) => game.store.save());
      await p.page.reload();
      await p.page.waitForFunction(() => window.__game?.ready);
      await p.game((game) => game.ready.then(() => null));
      await p.game(install);
      assert.equal((await read()).id, 'mirror');
      await p.page.keyboard.press('Shift+G');
      await p.game((game) => game.time.advance(1.5));
      assert.notEqual(await p.game((game) => game.scenes.current.id), 'mirror');
    });

    await check(`120 the fog on the mirror has no shape: at the height of Toma's head nothing behind it shows from edge to edge, and Gotchii under it is clear${tag}`, async () => {
      const read = await p.game(async (game) => {
        const there = game.scenes.goTo('mirror', { fade: 0 });
        game.time.advance(0.1);
        await there;
        play.fresh('right');
        game.time.advance(1);
        const { mesh } = game.pipeline.mirrors[0];
        const V = game.camera.position.constructor;
        const eye = mesh.worldToLocal(game.camera.position.clone());
        /** What changes at some heights over and under his eyes, at his distance: the most in each column of the glass. */
        const columns = (a, b, heights) => {
          const out = [];
          for (let x = -14.5; x <= 14.5; x += 1) {
            let most = 0;
            for (const high of heights) {
              const at = mesh.localToWorld(new V(x, eye.y + high / 2, 0)).project(game.camera);
              const i = (Math.floor(((at.y + 1) / 2) * a.h) * a.w + Math.floor(((at.x + 1) / 2) * a.w)) * 4;
              for (let c = 0; c < 3; c++) most = Math.max(most, Math.abs(a.data[i + c] - b.data[i + c]));
            }
            out.push(most);
          }
          return out;
        };
        const without = (objects) => {
          const a = game.debug.pixels();
          for (const o of objects) o.visible = false;
          const b = game.debug.pixels();
          for (const o of objects) o.visible = true;
          return [a, b];
        };
        const room = without([game.room.part('desk').group, game.room.group.getObjectByName('wall-desk')]);
        const him = without([game.interactables.get('gotchii').object3D]);
        const head = [-10, -6, -2, 2, 6, 10];
        return { head: Math.max(...columns(...room, head)), him: columns(...him, [-46, -42, -38, -34]).filter((v) => v > 24).length, over: Math.max(...columns(...him, head)), errors: game.debug.errors };
      });
      assert(read.head <= 14 && read.him >= 5 && read.over <= 14, JSON.stringify(read));
      assert.deepEqual(read.errors, []);
      await p.shot(`play-fog${tag ? '-390x844' : ''}`);
      return read;
    });

    await check(`90 dressing him: the wool hat on right with two hands and in the glass, over his eyes with one, and home after a reset${tag}`, async () => {
      await p.game(async (game) => {
        const there = game.scenes.goTo('mirror', { fade: 0 });
        game.time.advance(0.1);
        await there;
        play.fresh('both');
        play.tap('hat');
        play.tap('gotchii', 1.5);
      });
      const read = () => p.game((game) => ({ slot: game.objects.get('hat').slot, blind: game.gotchii.blind, dozing: game.gotchii.dozing, errors: game.debug.errors }));
      assert.deepEqual(await read(), { slot: 'gotchii.hat', blind: false, dozing: false, errors: [] });
      await p.shot(`play-hat${tag ? '-390x844' : ''}`);
      await p.game((game) => {
        play.fresh('right');
        game.reset.scene();
        play.tap('hat');
        play.tap('gotchii', 6);
      });
      assert.deepEqual(await read(), { slot: 'gotchii.eyes', blind: true, dozing: true, errors: [] });
      await p.game((game) => (game.reset.scene(), game.time.advance(1)));
      assert.deepEqual(await read(), { slot: null, blind: false, dozing: false, errors: [] });
    });

    await check(`91 the sock: a costume his eyes look out of, with the hat on it; a sleeping bag once he is turned${tag}`, async () => {
      const s = await p.game((game) => {
        play.fresh('right');
        play.tap('sock');
        play.tap('gotchii', 1.5);
        const out = [game.objects.get('sock').slot, game.gotchii.wrapped, game.gotchii.blind];
        game.controls.setMode('both');
        play.tap('hat');
        play.tap('gotchii', 1.5);
        return [...out, game.objects.get('hat').slot];
      });
      assert.deepEqual(s, ['gotchii.sock', true, false, 'gotchii.hat']);
      await p.shot(`play-outfit${tag ? '-390x844' : ''}`);
      const t = await p.game((game) => {
        game.gotchii.flip(true);
        game.time.advance(4);
        const off = game.objects.get('sock').slot;
        game.controls.setMode('right');
        play.tap('sock');
        play.tap('gotchii', 1.5);
        const out = [off, game.objects.get('sock').slot];
        play.fresh('right');
        game.reset.scene();
        game.time.advance(1);
        return [...out, game.objects.get('sock').slot, game.debug.errors];
      });
      assert.deepEqual(t, [null, 'gotchii.bag', null, []]);
    });

    await check(`92 the comb: it snags before the brush, sets the style of the button after it, and the style is kept over a reload${tag}`, async () => {
      await p.game((game) => {
        play.fresh('right', { tangle: 0.8 });
        play.tap('comb');
        window.combs = (seconds) => {
          const { debug, time, gotchii } = game;
          const { x, y, z } = gotchii.center();
          const at = (s) => debug.screenOf([x - 2 + 1.3 * Math.sin(s * 14), y + 6.6, z + 2]);
          debug.moveTo([x - 2, y + 6.6, z + 2]);
          time.advance(0.6);
          debug.pointer('down', at(0).x, at(0).y);
          for (let s = 0; s < seconds; s += 1 / 60) (debug.pointer('move', at(s).x, at(s).y), time.advance(1 / 60));
          debug.pointer('up', at(seconds).x, at(seconds).y);
          time.advance(0.2);
        };
        combs(2);
      });
      assert.equal(await p.game((game) => game.gotchii.hair[0].style), null);
      await p.page.click(ui('action'));
      await p.game((game) => (game.gotchii.setCare({ tangle: 0.1 }), combs(3), game.store.save()));
      assert.equal(await p.game((game) => game.gotchii.hair[0].style), 'spike');
      await p.shot(`play-comb${tag ? '-390x844' : ''}`);
      await p.page.reload();
      await p.page.waitForFunction(() => window.__game?.ready);
      await p.game((game) => game.ready.then(() => null));
      await p.game(install);
      assert.deepEqual(await p.game((game) => [game.gotchii.hair[0].style, game.debug.errors]), ['spike', []]);
      await p.game((game) => (game.controls.drop('all'), game.reset.scene(), game.gotchii.reset(), game.time.advance(1)));
    });

    await check(`93 the scissors: his hair gets short, tufts lie on the table and are wiped off by hand; a reset gives it back${tag}`, async () => {
      const s = await p.game((game) => {
        const { gotchii, debug, time, objects, controls } = game;
        play.fresh('right', { tangle: 0.5 });
        play.tap('scissors');
        const { x, y, z } = gotchii.center();
        const at = [x - 2, y + 6.6, z + 2];
        debug.moveTo(at);
        time.advance(0.6);
        const spot = debug.screenOf(at);
        debug.pointer('down', spot.x, spot.y);
        time.advance(3);
        debug.pointer('up', spot.x, spot.y);
        time.advance(1);
        return { held: controls.holding('right')?.id, long: gotchii.hairLong, dirt: gotchii.care.dirt, tufts: objects.tufts.count };
      });
      assert(s.held === 'scissors' && s.long < 0.85 && s.dirt > 0.02 && s.tufts > 2, JSON.stringify(s));
      await p.shot(`play-scissors${tag ? '-390x844' : ''}`);
      const t = await p.game((game) => {
        const { gotchii, debug, time, objects, controls } = game;
        controls.drop('all');
        time.advance(1);
        const before = objects.tufts.count;
        for (const [x, z] of objects.tufts.state()) {
          const { x: px, y: py } = debug.screenOf([x, 0, z]);
          debug.moveTo([x, 0, z]);
          time.advance(0.2);
          if (controls.target('right')) continue; // something stands before it
          debug.pointer('down', px, py);
          time.advance(0.2);
          debug.pointer('up', px, py);
          time.advance(0.1);
        }
        const wiped = objects.tufts.count;
        game.reset.scene();
        gotchii.reset();
        time.advance(1);
        return { before, wiped, left: objects.tufts.count, long: gotchii.hairLong, errors: debug.errors };
      });
      assert(t.wiped < t.before, JSON.stringify(t));
      assert.deepEqual([t.left, t.long, t.errors], [0, 1, []], JSON.stringify(t));
    });
  } finally {
    await p.close();
  }
}

for (const size of sizes('floor', [[1280, 800], [390, 844]])) {
  const tag = size[0] < 720 ? ' (390x844)' : '';
  const p = await launch({ size, query: 'mode=right&footsteps=0' });
  try {
    await check(`62 the rug by the door: from the bar, he comes along, its things are there, the looks show the door and the TV, a reload stays there${tag}`, async () => {
      const wait = (s) => p.game((game, s) => game.time.advance(s), s);
      await p.game(install);
      await p.game((game) => play.fresh('right', { dirt: 0.8 }));
      await p.page.click(ui('place'));
      await p.page.click(ui('place-floor'));
      await wait(1.5);
      const read = () => p.game((game) => ({ id: game.scenes.current.id, dirt: +game.gotchii.care.dirt.toFixed(1), here: game.objects.list.map((it) => it.id).sort(), errors: game.debug.errors }));
      const there = { id: 'floor', dirt: 0.8, here: ['ball', 'controller', 'controller-2', 'markers', 'paper'], errors: [] };
      assert.deepEqual(await read(), there);
      const looks = [];
      for (const side of ['left', 'right', 'right', 'left']) {
        await p.page.click(ui(`turn-${side}`));
        await wait(0.8);
        looks.push(await p.game((game) => game.scenes.looking));
      }
      assert.deepEqual(looks, ['left', 'front', 'right', 'front']);
      assert.equal(await p.game((game) => (play.tap('ball'), game.state().controls.holding.right)), 'ball');
      await p.shot(`play-floor${tag ? '-390x844' : ''}`);
      await p.game((game) => (game.objects.reset(), game.time.advance(1), null));
      await p.game((game) => game.store.save());
      await p.page.reload();
      await p.page.waitForFunction(() => window.__game?.ready);
      await p.game((game) => game.ready.then(() => null));
      assert.deepEqual(await read(), there);
    });

    await check(`63 the small TV: a finger puts it on, the controllers play against each other on it, a reload keeps it, Reset › Scene puts it out${tag}`, async () => {
      await p.game(install);
      const s = await p.game((game) => {
        const { telly } = game.room;
        const out = {};
        const what = [];
        const off = game.events.on('act', (e) => e.id === 'telly' && what.push(e.what));
        play.tap(game.interactables.get('telly').pickCenter(game.camera.position.clone()).toArray());
        out.on = telly.on;
        play.tap('controller-2');
        play.tap('gotchii');
        game.time.advance(1);
        out.his = game.objects.get('controller-2').own.inFront();
        play.tap('controller');
        document.querySelector('[data-ui="action"]').click();
        for (let i = 0; i < 400 && telly.game.phase !== 'missed'; i++) game.time.advance(0.05);
        out.score = telly.game.score.reduce((a, b) => a + b);
        out.what = [...what];
        out.focus = document.activeElement === document.body;
        game.controls.drop('all');
        off?.();
        game.store.save();
        return out;
      });
      assert.deepEqual([s.on, s.his, s.score, s.focus], [true, true, 1, true], JSON.stringify(s));
      for (const what of ['on', 'start', 'hit', 'point']) assert(s.what.includes(what), JSON.stringify(s));
      await p.shot(`play-telly${tag ? '-390x844' : ''}`);
      await p.page.reload();
      await p.page.waitForFunction(() => window.__game?.ready);
      const after = await p.game(async (game) => {
        await game.ready;
        const out = [game.room.telly.on];
        game.reset.scene();
        return [...out, game.room.telly.on, game.debug.errors];
      });
      assert.deepEqual(after, [true, false, []]);
    });

    await check(`64 the door: the ball in the hand goes under it, somebody comes and rolls it back; a note comes, is read, kept over a reload, swept by Reset › Scene${tag}`, async () => {
      await p.game(install);
      const s = await p.game((game) => {
        const { doorstep } = game.room;
        const out = {};
        const wait = (when, most) => {
          for (let t = 0; t < most && !when(); t += 0.25) game.time.advance(0.25);
          return when();
        };
        const ball = game.objects.get('ball');
        play.tap('ball');
        const low = game.room.group.getObjectByName('door').localToWorld(game.camera.position.clone().set(10, 3, 1.4)).toArray();
        play.tap(low);
        out.gone = wait(() => ball.slot === 'hall.ball', 5);
        out.back = wait(() => ball.slot === null, 120) && wait(() => ball.lying && !!ball.spot, 10);
        const note = () => game.objects.list.find(({ def }) => def.made === 'note');
        for (let i = 0; i < 15 && !note(); i++) {
          wait(() => !doorstep.visit, 60);
          doorstep.call();
          wait(() => !doorstep.visit, 60);
        }
        const it = note();
        play.tap(it.id);
        out.held = game.state().controls.holding.right === it.id;
        game.hud.refresh();
        out.words = document.querySelector('[data-ui="words"]').textContent === game.i18n.t(it.own.words);
        out.focus = document.activeElement === document.body;
        return { ...out, id: it.id, key: it.own.words };
      });
      assert.deepEqual([s.gone, s.back, s.held, s.words, s.focus], [true, true, true, true, true], JSON.stringify(s));
      await p.shot(`play-door${tag ? '-390x844' : ''}`);
      await p.game((game) => (game.controls.drop('all'), game.time.advance(1.5), game.store.save()));
      await p.page.reload();
      await p.page.waitForFunction(() => window.__game?.ready);
      const after = await p.game(async (game, id) => {
        await game.ready;
        const out = [game.objects.get(id)?.own.words];
        game.reset.scene();
        return [...out, !!game.objects.get(id), game.debug.errors];
      }, s.id);
      assert.deepEqual(after, [s.key, false, []]);
    });
  } finally {
    await p.close();
  }
}

// The controls at the size of each screen, the phone held sideways too (check-phone goes through all of it, with fingers).
for (const size of sizes('controls', [[1280, 800], [390, 844], [844, 390]])) {
  const p = await launch({ size, phone: size[0] < 900, query: 'mode=right&lang=fr' });
  try {
    await check(`90 the longest menus fit, the debug panel closes, what is held has its button, a tap beside a close-up closes it (${size.join('x')})`, async () => {
      await p.game((game) => game.time.advance(1));
      const fits = (name) => p.game((_, name) => ((r) => r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight)(document.querySelector(`[data-ui="${name}"]`).getBoundingClientRect()), name);
      for (const menu of ['sound', 'render', 'time']) {
        await pressBar(p.page, menu);
        assert(await fits(`${menu}-menu`), `${menu} is on the screen`);
        await pressBar(p.page, menu);
      }
      await p.game(install);
      await p.game(() => play.tap('jar'));
      assert.equal(await p.game((game) => game.state().controls.holding.right), 'jar');
      await p.game((game) => game.hud.setDebug(true));
      await p.shot(`play-phone-${size.join('x')}`);
      await p.page.click(ui('debug-close'));
      await p.page.click(ui('action'));
      await p.game((game) => game.time.advance(0.5));
      assert.equal(await p.game((game) => game.state().controls.holding.right), null, 'the button let the jar fall');
      // A close-up closes by a tap beside it: under it on an upright phone.
      await p.game((game) => (game.closeups.open('plate'), game.time.advance(1)));
      const { left, top, height } = await p.game((game) => game.closeups.opening);
      const upright = size[0] < size[1];
      await p.game((game, [x, y]) => (game.debug.pointer('move', x, y), game.time.advance(0.2), game.debug.pointer('down', x, y), game.time.advance(0.1), game.debug.pointer('up', x, y), game.time.advance(0.6)), upright ? [size[0] / 2, (top + height + size[1]) / 2] : [left / 2, size[1] / 2]);
      assert.equal(await p.game((game) => game.state().closeup), null, 'a tap beside it closes the close-up');
    });
  } finally {
    await p.close();
  }
}

// The story (docs/STORY.md part 9), from its line to its end, with the mouse and the keyboard alone.
for (const size of sizes('story', [[1280, 800], [390, 844]])) {
  const narrow = size[0] < 720;
  const tag = narrow ? ' (390x844)' : '';
  const open = (query) => launch({ size, query: `mode=right&lang=en&footsteps=0${query}` });
  let p = await open('');
  try {
    await check(`110 without a story nothing of it shows, T does nothing, the clock runs${tag}`, async () => {
      await p.game((game) => game.time.advance(0.5));
      await p.page.keyboard.press('t');
      await p.game((game) => game.time.advance(0.2));
      for (const name of ['story', 'story-window', 'story-act', 'story-caption', 'story-go']) assert.equal(await p.page.locator(ui(name)).isVisible(), false, name);
      const s = await p.game((game) => ({ export: game.story.export(), device: game.clock.isDevice }));
      assert.deepEqual(s, { export: '', device: true });
    });
  } finally {
    await p.close();
  }
  p = await open('&story=bedtime');
  try {
    await check(`111 bedtime: T, the line, the lamp, "Go to: Bed", the blanket tucked in, "End the act"${tag}`, async () => {
      const advance = (seconds) => p.game((game, s) => void game.time.advance(s), seconds);
      const done = () => p.game((game) => game.story.act().beats.map((beat) => beat.done));
      const tap = async (target, settle = 0.8) => {
        for (const seconds of [0.5, 0.1]) {
          const { x, y } = await p.game((game, t) => game.debug.screenOf(t), target);
          await p.page.mouse.move(x, y);
          await advance(seconds);
        }
        await p.page.mouse.down();
        await advance(0.12);
        await p.page.mouse.up();
        await advance(settle);
      };
      await advance(0.5);
      await p.page.keyboard.press('t');
      await advance(0.1);
      await p.page.locator(`${ui('story-lines')} button`).click();
      await advance(0.1);
      await p.page.keyboard.press('t');
      assert.deepEqual(await done(), [false, false, false]);
      await tap('lamp');
      assert.deepEqual(await done(), [true, false, false], 'the lamp is out');
      await p.shot(`play-story-lamp${narrow ? '-390x844' : ''}`);
      await p.page.click(ui('story-go'));
      await advance(2.5);
      assert.deepEqual([await p.game((game) => game.scenes.current.id), await done()], ['bed', [true, true, false]]);
      await tap('blanket');
      await tap('gotchii', 1.5);
      for (const side of [-1, 1]) {
        await tap(await p.game((game, side) => (({ x, y, z }) => [x + side * 5, y - 2, z + 4])(game.gotchii.center()), side));
      }
      assert.deepEqual([await done(), await p.game((game) => game.story.act().phase)], [[true, true, true], 'epilogue']);
      // Each of it a sentence of the game, for every view.
      const has = await p.game((game) => ['Blanket is on Gotchii.', 'Left End is Tucked.', 'Right End is Tucked.', 'Gotchii is Tucked In.', 'Toma holds Blanket.'].map((fact) => game.link.state.facts.includes(fact)));
      assert.deepEqual(has, [true, true, true, true, false]);
      await agrees(p, '3d');
      await p.shot(`play-story-end${narrow ? '-390x844' : ''}`);
      await p.page.click(ui('story-end-act'));
      await advance(0.2);
      assert.deepEqual(await p.game((game) => [game.story.act().phase, game.clock.period(), game.story.ask('Tuck Him In has Plays')]), ['open', 'dawn', 'Tuck Him In has Plays 1.']);
      // A thing of the bed that is used by its button is a deed of the game too.
      await tap('flashlight');
      for (const isLit of [true, false]) {
        await p.page.click(ui('action'));
        await advance(0.2);
        assert.equal(await p.game((game) => game.link.state.facts.includes('Flashlight is On.')), isLit, 'the flashlight');
      }
    });
    await check(`112 the story's buttons and the action button: never over each other, whatever they say, EN and FR${tag}`, async () => {
      const over = await p.game(async (game) => {
        const { STRINGS } = await import('/src/i18n/strings.js');
        const action = document.querySelector('[data-ui="action"]');
        const story = document.querySelector('[data-ui="story"]');
        const [hidden, inside, lang] = [action.hidden, [...action.childNodes], game.i18n.lang];
        const bad = [];
        action.hidden = false;
        for (const each of game.i18n.langs) {
          game.i18n.setLang(each);
          const s = story.getBoundingClientRect();
          for (const [key, text] of Object.entries(STRINGS[each])) {
            if (!key.startsWith('action.')) continue;
            action.textContent = text;
            const a = action.getBoundingClientRect();
            if (a.left < s.right && a.right > s.left && a.top < s.bottom && a.bottom > s.top) bad.push(`${each} ${key}`);
          }
        }
        action.replaceChildren(...inside);
        action.hidden = hidden;
        game.i18n.setLang(lang);
        return bad;
      });
      assert.deepEqual(over, []);
    });
    await check(`113 the story taken away with its prompt open: nothing of it is left, and time and Gotchii go on, after a reopening without \`story=\` too${tag}`, async () => {
      const shown = () => Promise.all(['story', 'story-window', 'story-act', 'story-caption', 'story-go'].map((name) => p.page.locator(ui(name)).isVisible()));
      const goesOn = () =>
        p.game(async (game) => {
          game.gotchii.setCare({ hunger: 0.4, wet: 0.8 });
          game.say.flush();
          const at = game.clock.now().getTime();
          for (let i = 0; i < 4; i++) {
            await game.link.control('pulse', 15);
            game.time.advance(i ? 5 : 15);
          }
          game.time.advance(10);
          return [game.clock.now().getTime() > at, +(game.gotchii.care.hunger - 0.4).toFixed(2), +(game.gotchii.wet - 0.8).toFixed(2)];
        });
      await p.game((game) => (game.story.tell('Toma is at the Desk. Toma says "Back to the desk.".'), game.time.advance(0.1)));
      assert.deepEqual([await p.page.locator(ui('story-go')).isVisible(), await goesOn()], [true, [false, 0, 0]]);
      await p.game((game) => (game.story.load(''), game.time.advance(0.1), game.store.save().then(() => null)));
      const none = [false, false, false, false, false];
      assert.deepEqual([await shown(), await goesOn()], [none, [true, 0, -0.8]]);
      await p.page.goto(p.page.url().replace('&story=bedtime', ''));
      await p.page.waitForFunction(() => window.__game?.ready);
      await p.game((game) => game.ready.then(() => null));
      await p.game((game) => void game.time.advance(0.2));
      assert.deepEqual([await shown(), await goesOn()], [none, [true, 0, -0.8]]);
    });
  } finally {
    await p.close();
  }
}

// A real build, served as the live site serves it, with a new release while it is played.
const site = asked.includes('update') && serveSite();
if (site) try {
  for (const size of [[1280, 800], [390, 844]]) {
    const narrow = size[0] < 720;
    const p = await launch({ url: site.url, size, query: 'mode=right&lang=fr' });
    try {
      await check(`24 a new release reloads the open game, on the same desk${narrow ? ' (390x844)' : ''}`, async () => {
        await p.game(install);
        await p.game((game) => {
          play.fresh('right', { hunger: 0.5, dirt: 0.8, wet: 0.4 });
          const brush = game.interactables.get('brush');
          brush.onRelease({ spot: game.placement.find(brush, { x: 0, z: 8 }) });
          game.time.advance(1);
          game.scenes.setLamp(false);
          play.tap('sponge');
          play.tap('basin'); // wet, and in the hand when the release comes
        });
        const read = () => p.game((game) => {
          const { version, gotchii, objects, lamp } = game.state();
          return { version, desk: { care: Object.values(gotchii.care).map((v) => +v.toFixed(2)), lamp, things: objects.map(({ id, position, flags }) => ({ id, flags, at: id === 'sponge' ? null : position.map((v) => +v.toFixed(2)) })) } };
        });
        let before = await read();
        assert(before.desk.things.find(({ id }) => id === 'sponge').flags.wet && !before.desk.lamp);
        const next = site.release();
        const loaded = p.page.waitForEvent('load', { timeout: 20000 });
        if (narrow) await p.game((game) => void game.updater.check());
        else {
          // It comes while he is washed: the hand ends that first.
          const { x, y } = await p.game((game) => game.debug.screenOf('gotchii'));
          await p.page.mouse.move(x, y);
          await p.page.mouse.down();
          await p.game((game) => (game.updater.check(), game.time.advance(0.3)));
          for (let i = 0; i < 12; i++) {
            await p.page.mouse.move(x + Math.sin(i) * 40, y);
            await p.game((game) => void game.time.advance(1 / 30));
          }
          await p.page.mouse.up();
          await p.game((game) => void game.time.advance(1.5));
          before = await read();
          assert.equal(await p.page.locator(ui('updating')).textContent(), '');
        }
        await p.page.waitForFunction(() => document.querySelector('[data-ui="updating"]').textContent);
        await p.shot(`release-notice${narrow ? '-390x844' : ''}`);
        const rect = (id) => p.page.locator(ui(id)).boundingBox();
        const [note, action, bar] = [await rect('updating'), await rect('action'), await p.page.locator('#hud .bar').boundingBox()];
        assert(note.x >= 0 && note.x + note.width <= size[0] && note.y > bar.y + bar.height && (!action || note.y + note.height <= action.y), JSON.stringify([note, action, bar]));
        await loaded;
        await p.page.waitForFunction(() => window.__game?.ready);
        await p.game((game) => game.ready.then(() => null));
        const after = await read();
        await p.shot(`release-after${narrow ? '-390x844' : ''}`);
        assert.equal(after.version, next);
        // The game counts in hundredths: what of a stroke is less than one is nowhere yet.
        if (!narrow) {
          assert(after.desk.care.every((v, i) => Math.abs(v - before.desk.care[i]) < 0.011), JSON.stringify([after.desk.care, before.desk.care]));
          after.desk.care = before.desk.care;
        }
        assert.deepEqual(after.desk, before.desk);
        assert.equal(await p.page.locator(ui('updating')).isVisible(), false);
      });
    } finally {
      await p.close();
    }
  }
} finally {
  site.close();
}

// One game, told and in the room (docs/VIEWS.md): what is done in the one is found in the other, and a story played as text to its end is over in the room.
for (const size of sizes('views', [[1280, 800], [390, 844]])) {
  const narrow = size[0] < 720;
  const tag = narrow ? ' (390x844)' : '';
  const p = await launch({ size, phone: narrow, query: 'mode=right&fresh=1' });
  try {
    const address = p.page.url().replace(/\?.*/, '');
    const visit = async (query, key) => {
      await p.page.goto(`${address}?${query}&paused=1`);
      await p.page.waitForFunction((name) => window[name]?.ready, key);
      await p.page.evaluate((name) => window[name].ready.then(() => null), key);
    };
    await check(`115 the lamp put out by hand in the room is out in the text, and lit from there it is lit in the room${tag}`, async () => {
      await p.game((game) => game.time.advance(0.5));
      const { x, y } = await p.game((game) => game.debug.screenOf('lamp'));
      if (narrow) await p.page.touchscreen.tap(x, y);
      else {
        await p.page.mouse.move(x, y);
        await p.game((game) => game.time.advance(0.5));
        await p.page.mouse.down();
        await p.game((game) => game.time.advance(0.12));
        await p.page.mouse.up();
      }
      await p.game((game) => (game.time.advance(1), game.gotchii.setCare({ hunger: 0.8 }), game.time.advance(0.3)));
      assert.equal(await p.game((game) => game.scenes.lampOn), false);
      await agrees(p, '3d');
      await visit('view=told&fast=1', '__ttg');
      const facts = await p.ttg((ttg) => ttg.link.state.facts);
      assert.deepEqual([facts.includes('Lamp is On.'), facts.includes('Gotchii has Hunger 0.8.')], [false, true]);
      const button = p.page.locator('[data-do="Toma pokes Lamp."]');
      await (narrow ? button.tap() : button.click());
      await agrees(p, 'told');
      await visit('mode=right', '__game');
      assert.deepEqual(await p.game((game) => [game.scenes.lampOn, Math.round(game.gotchii.care.hunger * 10)]), [true, 8]);
      await agrees(p, '3d');
    });
    await check(`150 the brush, put down in the room, lies at the same spot from above, and in the room again${tag}`, async () => {
      await visit('mode=right&fresh=1', '__game');
      await p.game(install);
      const put = await p.game((game, at) => {
        play.tap('brush');
        play.tap(at, 1.4);
        return [game.objects.get('brush').spot, game.link.state.lies.Brush];
      }, narrow ? [-9, 0, 12] : [22, 0, 3]);
      assert.deepEqual([put[0].x, put[0].z].map((n) => Math.round(n * 10)), put[1].at.slice(0, 2).map((n) => Math.round(n * 10)));
      await visit('view=top&fast=1', '__ttg');
      const [lies, brush, home] = await p.ttg((ttg) => [ttg.link.state.lies, ttg.views[0].now().spots.Brush, ttg.views[0].now().layout.form]);
      assert.deepEqual(lies.Brush, put[1]);
      assert.notDeepEqual([brush.c, brush.r], home === 'wide' ? [17, 7] : [6, 12]);
      await visit('mode=right', '__game');
      assert.deepEqual(await p.game((game) => [game.objects.get('brush').spot.x, game.objects.get('brush').spot.z].map((n) => Math.round(n * 10))), [put[0].x, put[0].z].map((n) => Math.round(n * 10)));
      await p.game((game) => (game.reset.scene(), game.time.advance(0.5), null));
    });
    await check(`151 the pillow stood up and the blanket over him in words is a fort in the room, and from above${tag}`, async () => {
      await visit('mode=right&fresh=1&scene=bed', '__game');
      const facts = ['Pillow is Standing.', 'Pillow is at Gotchii.', 'Fort is Standing.'];
      const seen = await p.game(async (game) => {
        for (const sentence of ['Toma stands Pillow.', 'Toma takes Pillow.', 'Toma puts Pillow at Gotchii.', 'Toma takes Blanket.', 'Toma puts Blanket on Gotchii.']) (await game.link.do(sentence), game.time.advance(1.2));
        await game.store.save();
        return [Boolean(game.gotchii.fort), game.objects.get('blanket').slot, game.link.state.facts, game.debug.errors];
      });
      assert.deepEqual([seen[0], seen[1], facts.filter((fact) => !seen[2].includes(fact)), seen[3]], [true, 'gotchii.cover', [], []]);
      await visit('view=top&fast=1', '__ttg');
      assert.deepEqual(await p.ttg((ttg, facts) => [facts.filter((fact) => !ttg.link.state.facts.includes(fact)), ttg.views[0].now().spots.Blanket.slot], facts), [[], 'gotchii.cover']);
      await visit('mode=right', '__game');
      assert.deepEqual(await p.game((game) => (game.time.advance(0.5), [Boolean(game.gotchii.fort), game.objects.get('pillow').isUp()])), [true, true]);
      await p.game((game) => (game.reset.scene(), game.time.advance(0.5), null));
      assert.deepEqual(await p.game((game) => [Boolean(game.gotchii.fort), game.objects.get('pillow').isUp(), game.link.state.facts.includes('Fort is Standing.')]), [false, false, false]);
    });
    await check(`152 the razor taken in the room is in the hand from above, is put away there, and is out of the hand in the room${tag}`, async () => {
      await visit('mode=right&fresh=1', '__game');
      const hand = await p.game(async (game) => {
        game.objects.hairTools.take('razor');
        game.time.advance(0.5);
        await game.store.save();
        return [game.objects.hairTools.current, game.link.state.hands.right];
      });
      assert.deepEqual(hand, ['razor', 'Razor']);
      await visit('mode=right', '__game');
      assert.deepEqual(await p.game((game) => (game.time.advance(0.5), [game.objects.hairTools.current, game.link.state.hands.right])), ['razor', 'Razor'], 'after a reload');
      await visit('view=top&fast=1&mode=right', '__ttg');
      assert.equal(await p.ttg((ttg) => ttg.link.state.hands.right), 'Razor');
      await p.page.keyboard.press('KeyQ');
      assert.equal(await p.ttg((ttg) => ttg.link.state.hands.right), null);
      await p.ttg((ttg) => ttg.own.store.save());
      await visit('mode=right', '__game');
      assert.deepEqual(await p.game((game) => (game.time.advance(0.5), [game.objects.hairTools.current, game.link.state.hands.right])), [null, null]);
    });
    await check(`153 Gotchii picked up in the room is held up from above, is put down there, and sits in the room again${tag}`, async () => {
      await visit('mode=right&fresh=1', '__game');
      const held = await p.game(async (game) => {
        game.controls.entrust(game.interactables.get('gotchii'), 'right');
        game.time.advance(0.5);
        await game.store.save();
        return [game.link.state.hands.right, game.link.state.facts.includes('Gotchii is Held.')];
      });
      assert.deepEqual(held, ['Gotchii', true]);
      await visit('mode=right', '__game');
      assert.deepEqual(await p.game((game) => (game.time.advance(0.5), [game.interactables.get('gotchii').heldBy.length > 0, game.link.state.hands.right])), [true, 'Gotchii'], 'after a reload');
      await visit('view=top&fast=1&mode=right', '__ttg');
      assert(await p.ttg((ttg) => ttg.link.state.hands.right === 'Gotchii' && Boolean(ttg.views[0].now().spots.Gotchii)));
      await agrees(p, 'top');
      await p.page.keyboard.press('KeyQ');
      assert.equal(await p.ttg((ttg) => ttg.link.state.hands.right), null);
      await p.ttg((ttg) => ttg.own.store.save());
      await visit('mode=right', '__game');
      assert.deepEqual(await p.game((game) => (game.time.advance(0.5), [game.interactables.get('gotchii').heldBy.length, game.link.state.facts.includes('Gotchii is Held.')])), [0, false]);
    });
    await check(`154 cut hair from the room lies about from above, is swept away there, and is gone in the room${tag}`, async () => {
      await visit('mode=right&fresh=1', '__game');
      assert.equal(await p.game(async (game) => {
        for (let i = 0; i < 6; i++) game.objects.tufts.drop(game.gotchii.center().add({ x: i % 2 ? 3 : -3, y: 5, z: 4 }));
        game.time.advance(1.5);
        await game.store.save();
        return game.link.state.facts.includes('Desk has Tufts 6.') && game.objects.tufts.count;
      }), 6);
      await visit('view=top&fast=1&mode=right', '__ttg');
      assert.deepEqual(await p.ttg(async (ttg) => {
        const done = (await ttg.link.do('Toma sweeps the Desk.')).ok;
        await ttg.own.store.save();
        return [done, ttg.link.state.facts.includes('Desk has Tufts 0.')];
      }), [true, true]);
      await visit('mode=right', '__game');
      assert.equal(await p.game((game) => (game.time.advance(0.5), game.objects.tufts.count)), 0);
    });
    await check(`155 a note that came under the door is read and thrown away from above, and is gone in the room${tag}`, async () => {
      await visit('mode=right&fresh=1&scene=floor', '__game');
      await p.game(async (game) => {
        const it = game.objects.produce('note', { slot: 'gap.note', own: { says: 4 } });
        it.own.slide(game.placement.find(it, { x: 14, z: 12, yaw: 0 }));
        game.time.advance(2);
        await game.store.save();
      });
      await visit('view=top&fast=1&mode=right', '__ttg');
      assert.deepEqual(await p.ttg(async (ttg) => {
        const read = await ttg.link.do('Toma reads Message Four.');
        const torn = await ttg.link.do('Toma tears Message Four.');
        await ttg.own.store.save();
        return [read.telling.at(-1).text, torn.ok];
      }), ['It says: Is he ok?', true]);
      await visit('mode=right', '__game');
      assert.equal(await p.game((game) => (game.time.advance(0.5), game.objects.list.filter(({ def }) => def.made === 'note').length)), 0);
    });
    await check(`156 the daylight that was kept out in the settings of before is kept out in the game, in the room and from above; let in again it is so in both${tag}`, async () => {
      await visit('mode=right&fresh=1&clock=2026-12-23T12:20', '__game');
      await p.game((game) => game.store.save());
      await p.page.evaluate(() => localStorage.setItem('ttg:settings', JSON.stringify({ ...JSON.parse(localStorage.getItem('ttg:settings') ?? '{}'), daylight: false })));
      await visit('mode=right', '__game');
      assert.deepEqual(await p.game(async (game) => (await game.store.save(), [game.room.lights.get('daylight'), game.room.daylight.strength, game.link.state.facts.includes('Daylight is On.')])), [false, 0, false]);
      await visit('view=top&fast=1&mode=right', '__ttg');
      const seen = () => p.ttg((ttg) => ttg.link.state.facts.includes('Daylight is On.'));
      assert.equal(await seen(), false);
      await p.shot(`daylight-out-${size[0]}`);
      await visit('view=top&fast=1&mode=right&daylight=1', '__ttg');
      assert.equal(await seen(), true);
      await p.shot(`daylight-in-${size[0]}`);
      await p.ttg((ttg) => ttg.own.store.save());
      await visit('mode=right', '__game');
      assert.equal(await p.game((game) => game.room.daylight.strength > 0.9), true);
    });
    await check(`146 shaved and styled in the room, his hair is so in 3D realism and after a reload${tag}`, async () => {
      await visit('mode=right&fresh=1', '__game');
      const patches = () => p.page.evaluate(() => (window.__ttg ?? window.__game).link.state.hair.patches.map(({ id, style, locks }) => [id, style, locks.filter(([, , long]) => long < 0.1).length]));
      await p.game((game) => {
        const at = (az, el) => { const [a, e] = [az, el].map((v) => (v * Math.PI) / 180); return game.gotchii.center().add({ x: Math.sin(a) * Math.cos(e) * 7, y: Math.sin(e) * 7, z: Math.cos(a) * Math.cos(e) * 7 }); };
        for (const [az, el] of [[84, 32], [74, 40], [94, 24], [74, 24], [94, 40], [84, 46], [84, 18], [70, 32], [98, 32]]) (game.gotchii.groom.shave({ point: at(az, el), dt: 0.02, by: 'razor' }), game.time.advance(0.02));
        for (let i = 0; i < 20; i++) game.gotchii.applyCare({ kind: 'comb', amount: 0.1, point: at(-50, 67), tool: 'comb', style: 'spike' });
        game.time.advance(1.1);
        return null;
      });
      const done = [['p0', 'spike', 0], ['p1', null, 9], ['p2', null, 0]];
      assert.deepEqual(await patches(), done);
      await visit('view=told&fast=1&lang=en', '__ttg');
      assert.match(await p.page.locator('[data-ui="status"]').first().textContent(), /shaved in places.*hair in spikes/);
      await agrees(p, 'told');
      await p.shot(`views-hair-told${narrow ? '-390x844' : ''}`);
      if (!narrow) for (const first of ['slumps', 'round']) {
        await visit(`view=real&fast=1&graphics=lowest&light=lamp&first=${first}`, '__ttg');
        await p.page.waitForFunction(() => window.__ttg.views[0]?.picture, null, { timeout: 60000 });
        await p.page.evaluate(() => window.__ttg.views[0].settled());
        const seen = await p.page.evaluate(() => window.__ttg.views[0].scene.body.parts.filter(({ kind }) => kind === 'hair').map(({ at, his }) => [at, his.neat, his.locks.filter(([, , long]) => !long).length]));
        assert.deepEqual([await patches(), seen], [done, [[[-50, 67], 1, 0], [[84, 32], 0, 9], [[-54, -4], 0, 0]]], first);
        await p.shot(`views-hair-real-${first}`);
      }
      await visit('mode=right', '__game');
      await p.game((game) => (game.time.advance(1.1), null));
      assert.deepEqual([await patches(), await p.game((game) => [game.gotchii.hair[0].style, game.debug.errors])], [done, ['spike', []]]);
      // Brushed in one place, for two deeds, the other keeps its style, and the text hears of both.
      assert(await p.game(async (game) => (await game.link.do('Toma takes the Brush.')).ok && (game.time.advance(1.5), true)));
      const brushed = await p.game((game) => {
        const { state } = game.link;
        const [a, e] = [84, 32].map((v) => (v * Math.PI) / 180);
        const point = game.gotchii.center().add({ x: Math.sin(a) * Math.cos(e) * 7, y: Math.sin(e) * 7, z: Math.cos(a) * Math.cos(e) * 7 });
        let deeds = 0;
        const off = game.link.on(({ moments }) => (deeds += moments.includes('Toma brushes Gotchii.') ? 1 : 0));
        for (let i = 0; i < 80; i++) (game.gotchii.applyCare({ kind: 'brush', amount: 0.025, point, tool: 'brush' }), game.time.advance(0.05));
        off();
        return { deeds, set: game.link.state.hair.patches[0].set, before: state.hair.patches[0].set };
      });
      assert(brushed.deeds > 1 && brushed.set === brushed.before && brushed.set > 0.9, JSON.stringify(brushed));
      await p.game((game) => (game.link.control('reset', 'gotchii'), game.time.advance(0.3), null));
      assert.equal(await p.game((game) => game.link.state.hair.own), true);
      // The next ones begin with a desk that nobody touched.
      await visit('mode=right&fresh=1', '__game');
      return `${brushed.deeds} brushings`;
    });
    await check(`116 the told view plays a story to its end, and the room is as it left it${tag}`, async () => {
      await visit('view=told&story=visitor&fast=1', '__ttg');
      const end = await drive(p, 'told', VISITOR, { touch: narrow });
      assert.equal(end.time.period, 'dawn');
      await p.shot(`views-told${narrow ? '-390x844' : ''}`);
      await visit('mode=right', '__game');
      await p.game((game) => game.time.advance(0.5));
      assert.deepEqual(await p.game((game) => [game.clock.period(), game.story.act().phase, game.debug.errors]), ['dawn', 'open', []]);
      await agrees(p, '3d');
      await p.shot(`views-room-after${narrow ? '-390x844' : ''}`);
      await visit('view=told', '__ttg');
      assert.deepEqual(await p.ttg((ttg) => ttg.link.state.facts), end.facts);
    });
    await check(`117 from place to place in every view: by the bar of the room, by a button of the text, from above, on the device, and the room is where he is${tag}`, async () => {
      const at = () => p.ttg((ttg) => ttg.link.state.facts.filter((fact) => /^(Toma is a(t|sked)|Gotchii is on)\b/.test(fact)));
      const press = (locator) => (narrow ? locator.tap() : locator.click());
      await visit('mode=right', '__game');
      await p.game((game) => (game.story.load(''), game.time.advance(0.3), null));
      await press(p.page.locator(ui('place')));
      await press(p.page.locator(ui('place-window')));
      await p.game((game) => (game.time.advance(1.2), null));
      assert.equal(await p.game((game) => game.scenes.current.id), 'window');
      await agrees(p, '3d');
      for (const [id, place] of [['told', 'Mirror'], ['top', 'Floor'], ['lcd', 'Bed']]) {
        await visit(`view=${id}&fast=1`, '__ttg');
        await actIn(p, id, `Toma goes to the ${place}.`, { touch: narrow });
        await agrees(p, id);
        assert.deepEqual(await at(), [`Gotchii is on ${place}.`, `Toma is at ${place}.`]);
        await visit('mode=right', '__game');
        await p.game((game) => (game.time.advance(0.5), null));
        assert.deepEqual(await p.game((game) => [game.scenes.current.id, game.debug.errors]), [place.toLowerCase(), []]);
        await agrees(p, '3d');
        await p.shot(`views-place-${place.toLowerCase()}${narrow ? '-390x844' : ''}`);
      }
    });
    if (!narrow) await check('130 a new day on the calendar of the text brings three tattoos, and they are in the folder of the view real', async () => {
      await visit('view=told&fast=1', '__ttg');
      const have = () => p.ttg((ttg) => ({ ...ttg.link.state.tattoos.have }));
      const all = (counts) => Object.values(counts).reduce((sum, many) => sum + many, 0);
      const before = all(await have());
      await p.ttg((ttg) => ttg.link.do('Toma goes to the Desk.').then(() => ttg.link.do('Toma turns the Calendar "2027-02-02".')).then(() => null));
      const counts = await have();
      assert.equal(all(counts), before + 3);
      await visit('view=real&fast=1&graphics=lowest&light=lamp&folder=1', '__ttg');
      const shown = {};
      for (const key of ['1', '2', '3', '4']) {
        await p.page.keyboard.press(key);
        Object.assign(shown, await p.ttg((ttg) => ttg.views[0].folder.have));
      }
      assert.deepEqual(Object.fromEntries(Object.entries(shown).filter(([, many]) => many)), counts);
    });
    if (!narrow) await check('143 the engine is a setting: PlayCanvas draws the room, alone and in a pane beside the text, and the lamp goes out in it as it is told', async () => {
      const drawnBy = () => p.page.evaluate(() => [window, ...Array.from(window)].flatMap((one) => [...one.document.querySelectorAll('canvas[data-engine]')].map((canvas) => canvas.dataset.engine.split(' ')[0])).join());
      await visit('mode=right&fresh=1&engine=three', '__game');
      await p.page.locator(ui('render')).click();
      await Promise.all([p.page.waitForEvent('load'), p.page.locator(ui('render-engine-playcanvas')).click()]);
      await visit('mode=right', '__game');
      assert.equal(await drawnBy(), 'PlayCanvas');
      assert.deepEqual(await p.game((game) => (game.time.advance(0.5), game.debug.errors)), []);
      await visit('view=told,3d&fast=1&lamp=1', '__ttg');
      assert.equal(await drawnBy(), 'PlayCanvas');
      await p.ttg((ttg) => ttg.link.do('Toma pokes Lamp.').then(() => null));
      const lamp = await p.page.evaluate(() => { const { __game: game } = window.frames[1]; game.time.advance(1); return [game.scenes.lampOn, game.debug.errors]; });
      assert.deepEqual(lamp, [false, []]);
      await p.page.evaluate(() => window.__ttg.own.settings.set('engine', 'three'));
      await visit('mode=right&fresh=1', '__game');
      assert.equal(await drawnBy(), 'three.js');
    });
    if (!narrow) await check('139 a tattoo put on him in the view real is gone when he was washed in the text', async () => {
      await visit('view=real&fresh=1&fast=1&graphics=lowest&light=lamp', '__ttg');
      await p.page.waitForFunction(() => window.__ttg.views[0].picture, null, { timeout: 60000 });
      const settled = () => p.ttg((ttg) => ttg.views[0].settled());
      const worn = () => p.ttg((ttg) => ttg.link.state.tattoos.on.length);
      await p.ttg((ttg) => ttg.views[0].lay(Object.keys(ttg.link.state.tattoos.have)[0]));
      for (let i = 0; i < 12 && !(await worn()); i++) {
        await settled();
        await p.page.keyboard.press('Enter');
      }
      assert.equal(await worn(), 1);
      await p.ttg((ttg) => ttg.own.store.save().then(() => null));
      await visit('view=told&fast=1', '__ttg');
      assert.equal(await worn(), 1);
      for (const said of ['Toma takes Sponge.', 'Toma dips Sponge in Basin.', ...Array(4).fill('Toma washes Gotchii.')]) await p.ttg((ttg, one) => ttg.link.do(one).then(() => null), said);
      assert.equal(await worn(), 0);
    });
    if (!narrow) await check('140 the wet sponge of the 3D takes a tattoo off where it rubs, and leaves the one on his back', async () => {
      await visit('mode=right&fresh=1&fast=1', '__game');
      const on = () => p.game((game) => game.link.state.tattoos.on.map(({ at, left }) => ({ at, left })));
      await p.game((game) => Promise.all(Object.keys(game.link.state.tattoos.have).slice(0, 2).map((design, i) => game.link.control('tattoos', { put: { design, at: [i * 180, 10], turn: 0 } }))).then(() => null));
      await p.game(install);
      await p.game((game) => (play.fresh('right', { dirt: 0.9 }), play.tap('sponge'), play.tap('basin'), play.rub('gotchii', 3), game.say.flush(), null));
      const [front, back] = await on();
      assert(back && /^f+$/.test(back.left), JSON.stringify(back));
      assert(!front || !/^f+$/.test(front.left), 'nothing came off in front');
      const worn = await p.game((game) => (game.time.advance(0.1), [game.gotchii.state().tattoos, game.link.state.tattoos.on.length]));
      assert.equal(...worn, 'he shows those that he has');
    });
    await check(`118 the time selector: the hour and the light at the window go on, Gotchii stays as he is, and the text shows the same${tag}`, async () => {
      await visit('mode=right&fresh=1&lang=en', '__game');
      const press = (name) => pressBar(p.page, name, (button) => (narrow ? button.tap() : button.click()));
      const look = () =>
        p.game((game) => {
          game.time.advance(3);
          game.say.flush();
          const { now, period } = { now: game.clock.now(), period: game.clock.period() };
          return { hour: [now.getHours(), now.getMinutes()], period, light: game.room.daylight, care: { ...game.gotchii.care }, wet: game.gotchii.wet, hunger: game.link.state.facts.find((fact) => /^Gotchii has Hunger /.test(fact)), errors: game.debug.errors };
        });
      await p.game((game) => (game.gotchii.setCare({ hunger: 0.2, dirt: 0.2, tangle: 0.2, fatigue: 0.2, wet: 0.4 }), game.say.flush()));
      await press('time');
      await press('time-dusk');
      await press('time');
      const before = await look();
      await p.shot(`time-before${narrow ? '-390x844' : ''}`);
      await press('time');
      await press('time-evening');
      await press('time');
      const after = await look();
      await p.shot(`time-after${narrow ? '-390x844' : ''}`);
      assert.deepEqual([before.hour, before.care.hunger, after.hour, after.period, after.hunger, after.errors], [[18, 0], 0.2, [20, 30], 'evening', 'Gotchii has Hunger 0.2.', []]);
      assert.deepEqual(after.care, before.care);
      assert(JSON.stringify(after.light) !== JSON.stringify(before.light), JSON.stringify([before.light, after.light]));
      await agrees(p, '3d');
      await p.game((game) => game.say.flush());
      await visit('view=told&lang=en', '__ttg');
      assert.deepEqual(await p.ttg(({ link: { state } }) => [state.time.hour, state.time.minute, state.time.device]), [20, 30, false]);
      assert.match(await p.page.locator('body').textContent(), /Evening, 20:30/);
    });
    await check(`144 his condition, set beside the time in the room, is what the text says, and set in the page menu of the text it is what the room shows; saved${tag}`, async () => {
      const press = (locator) => (narrow ? locator.tap() : locator.click());
      const four = (state) => ['Hunger', 'Dirt', 'Tangle', 'Fatigue'].map((what) => Number(state.facts.find((fact) => fact.startsWith(`Gotchii has ${what} `)).split(' ').at(-1).slice(0, -1)));
      await visit('mode=right&fresh=1&lang=en', '__game');
      await pressBar(p.page, 'condition', press);
      await press(p.page.locator(ui('condition-bad')));
      await p.game((game) => (game.time.advance(1), game.say.flush()));
      await agrees(p, '3d');
      await visit('view=told&fast=1&lang=en', '__ttg');
      assert.deepEqual(four(await p.ttg(({ link }) => link.state)), [1, 1, 1, 1]);
      assert.match(await p.page.locator('body').textContent(), /filthy/);
      await press(p.page.locator(ui('page-menu-open')).first());
      await press(p.page.locator('[data-menu="condition-well"]'));
      await press(p.page.locator('[data-menu="condition-tangle-some"]'));
      await p.page.waitForFunction(() => document.querySelector('[data-menu="condition-tangle-some"]').getAttribute('aria-pressed') === 'true');
      await visit('mode=right&lang=en', '__game');
      const shown = await p.game((game) => (game.time.advance(0.5), [Object.values(game.gotchii.care).slice(0, 4), game.debug.errors]));
      assert.deepEqual(shown, [[0, 0, 0.5, 0], []]);
      await agrees(p, '3d');
    });
    await check(`119 a day chosen on the calendar of the text is the day in the room, one chosen in the room is the day of the text, and under a story neither is${tag}`, async () => {
      const turnTo = (id) => `Toma turns Calendar "${id}".`;
      const press = (locator) => (narrow ? locator.tap() : locator.click());
      /** A day of the room's close-up, with a finger or the mouse; what its line says then, and the game's date and hour. */
      const choose = async (id) => {
        const { x, y } = await p.game((game, day) => game.debug.screenOf(game.closeups.at(day)), id);
        if (narrow) await p.page.touchscreen.tap(x, y);
        else {
          await p.page.mouse.move(x, y);
          await p.game((game) => (game.time.advance(0.5), null));
          await p.page.mouse.down();
          await p.game((game) => (game.time.advance(0.1), null));
          await p.page.mouse.up();
        }
        await p.game((game) => (game.time.advance(0.8), null));
        return { says: await p.page.locator(ui('closeup-says')).textContent(), ...(await p.game((game) => ({ date: game.link.state.time.date, hour: game.link.state.time.hour, played: game.sound.played.at(-1) }))) };
      };
      await visit('view=told&fresh=1&fast=1&lang=en', '__ttg');
      const { hour } = await p.ttg((ttg) => ttg.link.state.time);
      const needs = () => p.ttg((ttg) => ttg.link.state.facts.filter((fact) => /^Gotchii has/.test(fact)));
      const was = await needs();
      await press(p.page.locator('.side [data-page="open"]'));
      await press(p.page.locator('.side [data-page="after"]'));
      await press(p.page.locator(`.side [data-do='${turnTo('2027-01-20')}']`));
      assert.deepEqual([await p.ttg((ttg) => [ttg.link.state.time.date, ttg.link.state.time.hour]), await needs()], [['2027-01-20', hour], was]);
      await p.shot(`calendar-told-integration${narrow ? '-390x844' : ''}`);
      await visit('mode=right&lang=en&closeup=calendar', '__game');
      await p.game((game) => (game.time.advance(0.6), null));
      assert.deepEqual(await p.game((game) => { const now = game.clock.now(); return [now.getFullYear(), now.getMonth() + 1, now.getDate(), game.state().closeup, game.closeups.current.parts.some(({ id }) => id === '2027-01-20')]; }), [2027, 1, 20, 'calendar', true]);
      const chosen = await choose('2027-01-28');
      assert.deepEqual([chosen.date, chosen.hour, chosen.played], ['2027-01-28', hour, 'calendar.day']);
      await p.game(async (game) => {
        await game.link.control('open', 'visitor');
        game.time.advance(0.3);
      });
      const refused = await choose('2027-01-12');
      assert.deepEqual([refused.date, refused.says], ['2027-01-28', "Not now. While there is a story, the day is the story's."]);
      await p.shot(`calendar-refused-integration${narrow ? '-390x844' : ''}`);
      await visit('view=told&fast=1&lang=en', '__ttg');
      assert.equal(await p.page.locator('.side [data-page="open"]').count(), 0);
      await p.ttg((ttg) => (ttg.link.control('close'), null));
      await press(p.page.locator('.side [data-page="open"]'));
      assert.equal(await p.page.locator('.side [aria-current="date"]').getAttribute('data-do'), turnTo('2027-01-28'));
    });
    await check(`121 the desk from above in first person: his hands take what the room had, put it on the square that is pressed, and it is there again after the room${tag}`, async () => {
      const seen = () => p.ttg((ttg) => (({ layout: { left, top, scale, scene }, camera, spots, hands, targets }) => ({ left, top, scale, scene, camera, spots, hands, targets }))(ttg.views[0].now()));
      const press = async ([x, y]) => {
        const { left, top, scale, camera } = await seen();
        const at = [left + (x - camera[0]) * scale, top + (y - camera[1]) * scale];
        await (narrow ? p.page.touchscreen.tap(...at) : p.page.mouse.click(...at));
        await p.ttg((ttg) => ttg.views[0].settled());
      };
      const facts = () => p.ttg((ttg) => ttg.link.state.facts.filter((fact) => /^(Toma holds|Brush is (on|in))/.test(fact)));
      await visit('view=top&fast=1&fresh=1', '__ttg');
      await press((await seen()).targets.find(({ id }) => id === 'Brush').point);
      assert.deepEqual(await facts(), ['Toma holds Brush.']);
      assert.notEqual((await seen()).hands.right.tool, null);
      await p.shot(`top-hands-brush${narrow ? '-390x844' : ''}`);
      const { scene } = await seen();
      const [c, r] = narrow ? [1, 11] : [15, 1];
      await press([scene.x + (c + 1) * 16, scene.y + (r + 0.5) * 16]);
      assert.deepEqual(await facts(), ['Brush is on Desk.']);
      const { Brush } = (await seen()).spots;
      assert(Math.abs(Brush.c - c) <= 4 && Math.abs(Brush.r - r) <= 2, JSON.stringify(Brush));
      await p.shot(`top-hands-put${narrow ? '-390x844' : ''}`);
      await visit('mode=right', '__game');
      await p.game((game) => (game.time.advance(0.5), null));
      await agrees(p, '3d');
      assert.deepEqual(await p.game((game) => [game.link.state.facts.includes('Brush is on Desk.'), game.debug.errors]), [true, []]);
      await visit('view=top&fast=1', '__ttg');
      await agrees(p, 'top');
      assert.deepEqual((await seen()).spots.Brush, Brush);
    });
    await check(`122 washed by hand in the room, he is as clean in the text; turned inside out there, he lies so in the room, and the brush says why it does nothing${tag}`, async () => {
      await visit('mode=right&fresh=1&lang=en', '__game');
      const cdp = narrow ? await p.page.context().newCDPSession(p.page) : null;
      const finger = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
      const wait = (s) => p.game((game, s) => void game.time.advance(s), s);
      const at = (target) => p.game((game, target) => game.debug.screenOf(target), target);
      const down = async ({ x, y }) => {
        if (!narrow) await p.page.mouse.move(x, y);
        await wait(0.5);
        await (narrow ? finger('touchStart', x, y) : p.page.mouse.down());
      };
      const up = () => (narrow ? finger('touchEnd') : p.page.mouse.up());
      const tap = async (target) => {
        await down(await at(target));
        await wait(0.1);
        await up();
        await wait(0.8);
      };
      /** To and fro over him for so long → his dirt and his tangles in every frame. */
      const rub = async (seconds) => {
        const { x, y } = await at('gotchii');
        const seen = [];
        await down({ x, y });
        for (let i = 1; i <= seconds * 60; i++) {
          const to = [x + Math.sin((i / 60) * 14) * 14, y + Math.cos((i / 60) * 9) * 6];
          await (narrow ? finger('touchMove', ...to) : p.page.mouse.move(...to));
          seen.push(await p.game((game) => (game.time.advance(1 / 60), [game.gotchii.care.dirt, game.gotchii.care.tangle])));
        }
        await up();
        await wait(1);
        return seen;
      };
      const facts = () => p.ttg(({ link: { state } }) => state.facts);
      const dirtOf = (all) => Number(/[\d.]+(?=\.$)/.exec(all.find((fact) => fact.startsWith('Gotchii has Dirt ')))[0]);

      const start = await p.game((game) => game.gotchii.care);
      assert.deepEqual(start, { hunger: 0.5, dirt: 0.6, tangle: 0.6, fatigue: 0.3 }, 'the same beginning as in the text');
      await tap('sponge');
      await tap('basin');
      await p.game((game) => (window.said = [], game.link.on(({ kind, ok, sentence }) => kind === 'do' && window.said.push([sentence, ok]))));
      const seen = await rub(1.8);
      const steps = seen.slice(1).map(([dirt], k) => seen[k][0] - dirt);
      assert(Math.min(...steps) > -1e-6 && Math.max(...steps) < 0.012, `all along: ${Math.min(...steps)} to ${Math.max(...steps)}`);
      const shown = await p.game((game) => (game.say.flush(), [window.said, game.gotchii.care.dirt]));
      assert.deepEqual(shown[0], [['Toma washes Gotchii.', true]]);
      assert(shown[1] < 0.3 && shown[1] > 0.1, `${shown[1]}`);
      await agrees(p, '3d');
      await p.shot(`care-washed${narrow ? '-390x844' : ''}`);

      await visit('view=told&lang=en&fast=1', '__ttg');
      let all = await facts();
      assert(all.includes('Gotchii is Washed.') && Math.abs(dirtOf(all) - shown[1]) < 0.011, `${dirtOf(all)} in the text, ${shown[1]} in the room`);
      const flip = p.page.locator('[data-do="Toma flips Gotchii."]').first();
      await (narrow ? flip.tap() : flip.click());
      all = await facts();
      assert(all.includes('Gotchii is Inside Out.') && all.includes('Gotchii is Asleep.') && all.includes('Gotchii has Fatigue 0.'), all.filter((fact) => fact.startsWith('Gotchii')).join(' '));

      await visit('mode=right&lang=en', '__game');
      assert.deepEqual(await p.game((game) => [game.gotchii.flipped, game.gotchii.asleep, game.gotchii.care.fatigue]), [true, true, 0], 'found so, without a turn');
      // The sponge is in his hand still.
      assert.deepEqual(await p.game((game) => [game.controls.holding('right')?.id, (game.controls.drop('all'), game.time.advance(1), game.controls.holding('right'))]), ['sponge', null]);
      await tap('brush');
      await p.game((game) => (window.said = [], window.told = [], game.link.on(({ kind, ok, sentence }) => kind === 'do' && window.said.push([sentence, ok])), game.events.on('story:say', ({ text }) => window.told.push(text))));
      const brushed = await rub(1);
      const [said, words] = await p.game(() => [window.said, window.told]);
      assert.deepEqual([said, words.length, brushed.at(-1)[1]], [[['Toma brushes Gotchii.', false]], 1, brushed[0][1]], JSON.stringify([said, words]));
      await p.shot(`care-inside-out${narrow ? '-390x844' : ''}`);
      await agrees(p, '3d');
      assert.deepEqual(await p.game((game) => game.debug.errors), []);
      return words[0];
    });
    await check(`124 damp hair: brushed in the text and by hand in the room, more comes undone than dry, and both have the same number${tag}`, async () => {
      const tangle = (all) => Number(/[\d.]+(?=\.$)/.exec(all.find((fact) => fact.startsWith('Gotchii has Tangle ')))[0]);
      const facts = () => p.ttg(({ link }) => link.state.facts);
      await visit('view=told&fast=1&fresh=1&lang=en', '__ttg');
      await p.ttg((ttg) => (ttg.link.control('set', 'Gotchii has Tangle 1, has Wetness 0.3.'), null));
      for (const sentence of ['Toma takes the Brush.', 'Toma brushes Gotchii.']) await actIn(p, 'told', sentence, { touch: narrow });
      assert(Math.abs(tangle(await facts()) - 0.625) < 0.0051, `${tangle(await facts())}`);
      assert.match(await p.page.locator('body').textContent(), /His hair is damp, and more of it comes undone\./);
      await p.shot(`damp-told${narrow ? '-390x844' : ''}`);
      const was = tangle(await facts());

      await visit('mode=right&lang=en', '__game');
      const cdp = narrow ? await p.page.context().newCDPSession(p.page) : null;
      const finger = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
      const wait = (s) => p.game((game, s) => void game.time.advance(s), s);
      const down = async ([x, y]) => {
        if (!narrow) await p.page.mouse.move(x, y);
        await wait(0.5);
        await (narrow ? finger('touchStart', x, y) : p.page.mouse.down());
      };
      const up = () => (narrow ? finger('touchEnd') : p.page.mouse.up());
      const brush = await p.game((game) => (({ x, y }) => [x, y])(game.debug.screenOf('brush')));
      await down(brush);
      await wait(0.1);
      await up();
      await wait(0.8);
      await p.game((game) => (window.said = [], game.link.on(({ kind, ok, sentence }) => kind === 'do' && window.said.push([sentence, ok]))));
      const [x, y] = await p.game((game) => (({ x, y, z }) => (({ x, y }) => [x, y])(game.debug.screenOf([x - 2.1, y + 6.4, z + 1.8])))(game.gotchii.center()));
      await down([x, y]);
      for (let i = 1; i <= 1.4 * 60; i++) {
        const to = [x + Math.sin((i / 60) * 14) * (narrow ? 11 : 18), y + Math.cos((i / 60) * 9) * 2];
        await (narrow ? finger('touchMove', ...to) : p.page.mouse.move(...to));
        await wait(1 / 60);
      }
      await up();
      await wait(1);
      const [said, shown] = await p.game((game) => (game.say.flush(), [window.said, game.gotchii.care.tangle]));
      assert.deepEqual(said, [['Toma brushes Gotchii.', true]]);
      const { left, now } = await p.game((game) => ({ left: game.link.state.facts, now: game.debug.errors }));
      assert(was - tangle(left) >= 0.36 && Math.abs(tangle(left) - shown) < 0.011, `${was} → ${tangle(left)}, ${shown} in the room`);
      assert.deepEqual(now, []);
      await agrees(p, '3d');
      await p.shot(`damp-room${narrow ? '-390x844' : ''}`);
      return `${was} → ${tangle(left)}`;
    });
    await check(`125 the stations: tuned in the text, it plays that one in the room; tuned there, the text tells of it; a reload and a story keep to it${tag}`, async () => {
      const ofRadio = () => p.ttg(({ link }) => link.state.facts.filter((fact) => fact.startsWith('Radio ')));
      await visit('view=told&fast=1&fresh=1&lang=en', '__ttg');
      for (const sentence of ['Toma pokes the Radio.', 'Toma tunes the Radio.', 'Toma tunes the Radio.']) await actIn(p, 'told', sentence, { touch: narrow });
      assert.deepEqual((await ofRadio()).filter((fact) => /is On|has/.test(fact)), ['Radio has Station "bossa".', 'Radio is On.']);
      assert.match(await p.page.locator('body').textContent(), /Out of the crackle comes a soft guitar that sways\./);
      await p.shot(`radio-told${narrow ? '-390x844' : ''}`);

      await visit('mode=right&lang=en&footsteps=0', '__game');
      assert.deepEqual(await p.game((game) => game.state().radio), { on: true, station: 'bossa', dial: 0.5, volume: 0.6 });
      await p.page.mouse.click(size[0] / 2, size[1] * 0.94);
      await p.page.waitForFunction(() => window.__game.sound.radio.notes.at(-1)?.station === 'bossa', null, { timeout: 8000 });
      await actIn(p, '3d', 'Toma tunes the Radio.', { touch: narrow });
      assert((await ofRadio()).includes('Radio has Station "funk".'));
      await p.page.waitForFunction(() => window.__game.sound.radio.notes.at(-1)?.station === 'funk', null, { timeout: 8000 });
      await agrees(p, '3d');
      // A story has it where it wants it.
      await p.game((game) => (game.link.control('open', 'One { Dance is a Story, has Text "dance". Begin when { Toma tunes the Radio. } then { Dance is Begun. Radio has Station "lofi". } }'), null));
      await actIn(p, '3d', 'Toma tunes the Radio.', { touch: narrow });
      assert.equal(await p.game((game) => game.state().radio.station), 'lofi', 'said by the menu, it is no deed: the next one');
      await p.game((game) => game.link.do('Toma tunes the Radio "rock".').then(() => null));
      assert.deepEqual(await p.game((game) => [game.link.state.act.phase, game.state().radio.station, game.debug.errors]), ['stage', 'lofi', []]);
      await p.game((game) => (game.link.control('close'), null));

      await visit('view=told&fast=1&lang=fr', '__ttg');
      await actIn(p, 'told', 'Toma looks at the Radio.', { touch: narrow });
      assert.match(await p.page.locator('body').textContent(), /quelques accords chauds, comme d'une cassette usée/);
    });
    await check(`127 the jar of candies: given in the text, from above and on the device, one less in the room each time; eaten in the room, the text knows; a new start fills it${tag}`, async () => {
      const CANDY = 'Toma feeds Gotchii at the Jar.';
      const ofJar = () => p.ttg(({ link }) => link.state.facts.filter((fact) => /^Jar (has|is on)/.test(fact)));
      const inRoom = () => p.game((game) => { game.time.advance(0.2); return [game.objects.get('jar').own.state().inside, game.objects.get('jar').own.state().eaten]; });
      let left = 12;
      for (const id of ['told', 'top', 'lcd']) {
        await visit(`view=${id}&fast=1${left === 12 ? '&fresh=1' : ''}&lang=en`, '__ttg');
        await actIn(p, id, CANDY, { touch: narrow });
        left -= 1;
        assert.deepEqual(await ofJar(), [`Jar has Candies ${left}.`, 'Jar is on Desk.'], id);
        await agrees(p, id);
        await p.shot(`jar-${id}${narrow ? '-390x844' : ''}`);
      }
      await visit('mode=right&lang=en&footsteps=0', '__game');
      assert.deepEqual(await inRoom(), [9, 3]);
      await p.shot(`jar-room${narrow ? '-390x844' : ''}`);
      // One that lies on the desk, taken with the mouse or a finger and held before his mouth.
      const id = await p.game((game) => {
        // Where nothing is before it.
        for (const [x, z] of [[-20, 12], [0, 13], [-6, 14], [6, 14], [11, 11], [-11, 11], [0, 17]]) {
          const candy = game.objects.emerge('candy-1', game.objects.get('jar').object3D.position.clone().set(x, 6, z));
          game.time.advance(3);
          const { x: sx, y: sy } = game.debug.screenOf('candy-1');
          if (sx > 20 && sx < innerWidth - 20 && game.interactables.pick(game.pointer.ray((sx / innerWidth) * 2 - 1, 1 - (sy / innerHeight) * 2))?.it === candy) return candy.id;
          game.objects.unspawn('candy-1');
        }
        return null;
      });
      const at = (what) => p.game((game, what) => { const { x, y } = game.debug.screenOf(what === 'mouth' ? game.gotchii.mouthWorld() : what); return [x, y]; }, what);
      const press = async ([x, y]) => (narrow ? p.page.touchscreen.tap(x, y) : p.page.mouse.click(x, y));
      if (!narrow) await p.page.mouse.move(...(await at(id)), { steps: 6 });
      await p.game((game) => game.time.advance(0.5));
      await press(await at(id));
      await p.game((game) => game.time.advance(1));
      assert.equal(await p.game((game) => Object.values(game.controls.state().holding).find(Boolean) ?? null), id);
      if (!narrow) await p.page.mouse.move(...(await at('mouth')), { steps: 12 });
      else await press(await at('mouth'));
      await p.game((game) => game.time.advance(1.5));
      if (await p.game((game) => Boolean(game.objects.get('candy-1')))) await press(await at('mouth'));
      await p.game((game) => game.time.advance(1.5));
      assert.deepEqual([await ofJar(), await p.game((game) => [game.objects.get('candy-1') ?? null, game.debug.errors])], [['Jar has Candies 8.', 'Jar is on Desk.'], [null, []]]);
      await agrees(p, '3d');
      // Nearly empty, by the text.
      await p.game((game) => (game.link.control('set', 'Jar has Candies 2.'), null));
      assert.deepEqual(await inRoom(), [2, 10]);
      await visit('view=told&fast=1&lang=fr', '__ttg');
      await actIn(p, 'told', 'Toma looks at the Jar.', { touch: narrow });
      assert.match(await p.page.locator('body').textContent(), /Il n'en reste pas beaucoup\./);
      await p.ttg(({ link }) => link.control('reset', 'room').then(() => null));
      assert.deepEqual(await ofJar(), ['Jar has Candies 12.', 'Jar is on Desk.']);
      await visit('mode=right&lang=en&footsteps=0', '__game');
      assert.deepEqual(await inRoom(), [12, 0]);
    });
    await check(`123 the calendar from above: off the wall by a press, a day chosen is the day in the room, the day of the game there is the day on the sheet, and under a story none is chosen${tag}`, async () => {
      const settled = () => p.ttg((ttg) => ttg.views[0].settled());
      const press = async (selector) => {
        await (narrow ? p.page.locator(selector).tap() : p.page.locator(selector).click());
        await settled();
      };
      const takeIt = async () => {
        const at = await p.ttg((ttg) => (({ layout: { left, top, scale }, camera, targets }) => (([x, y]) => [left + (x - camera[0]) * scale, top + (y - camera[1]) * scale])(targets.find(({ id }) => id === 'calendar').point))(ttg.views[0].now()));
        await (narrow ? p.page.touchscreen.tap(...at) : p.page.mouse.click(...at));
        await settled();
      };
      const today = () => p.page.locator('.sheet [aria-current="date"]').getAttribute('data-day');
      const date = () => p.ttg((ttg) => ttg.link.state.time.date);
      await visit('view=top&fast=1&fresh=1&lang=en', '__ttg');
      await p.ttg((ttg) => (ttg.link.control('reset', 'scene'), null));
      await takeIt();
      const was = await today();
      assert.equal(was, await date());
      const next = await p.page.locator('.sheet [data-page="after"]').textContent();
      await press('.sheet [data-page="after"]');
      assert.match(await p.page.locator('.sheet').getAttribute('aria-label'), new RegExp(next.trim().split(/\s+/).at(-1)));
      const id = await p.page.locator('.sheet [data-day$="-20"]').getAttribute('data-day');
      await press(`.sheet [data-day="${id}"]`);
      assert.deepEqual([await date(), await today()], [id, id]);
      await agrees(p, 'top');
      await p.shot(`calendar-top-integration${narrow ? '-390x844' : ''}`);
      await visit('mode=right&lang=en&closeup=calendar', '__game');
      await p.game((game) => (game.time.advance(0.6), null));
      const [year, month] = id.split('-').map(Number);
      assert.deepEqual(await p.game((game) => { const now = game.clock.now(); return [now.getFullYear(), now.getMonth() + 1, now.getDate(), game.state().closeup, game.debug.errors]; }), [year, month, 20, 'calendar', []]);
      const other = `${id.slice(0, 8)}12`;
      await p.game(async (game, day) => (await game.link.do(`Toma turns Calendar "${day}".`), game.time.advance(0.3), null), other);
      await visit('view=top&fast=1&lang=en', '__ttg');
      await takeIt();
      assert.equal(await today(), other);
      await p.ttg((ttg) => (ttg.link.control('open', 'visitor'), null));
      await settled();
      await press(`.sheet [data-day="${id}"]`);
      assert.deepEqual([await date(), await today()], [other, other]);
      assert.match(await p.ttg((ttg) => ttg.views[0].now().told.join(' ')), /^Not now\. While there is a story/);
      await p.shot(`calendar-top-refused-integration${narrow ? '-390x844' : ''}`);
      await p.ttg((ttg) => (ttg.link.control('close'), null));
    });
    await check(`128 one sponge, one spoon, one brush, whoever holds them: wetted in the room it is wet in the hand from above; filled in the text it is full in the hand of the room; taken along to the bed and left there it is there for all${tag}`, async () => {
      const does = async (id, ...sentences) => {
        for (const sentence of sentences) await actIn(p, id, sentence, { touch: narrow });
        await agrees(p, id);
      };
      const facts = (of) => p.ttg((ttg, source) => ttg.link.state.facts.filter((fact) => new RegExp(source).test(fact)), of);
      await visit('mode=right&fresh=1&lang=en', '__game');
      await does('3d', 'Toma takes the Sponge.', 'Toma dips the Sponge in the Basin.');
      await p.shot(`props-room${narrow ? '-390x844' : ''}`);
      await visit('view=top&fast=1&lang=en', '__ttg');
      assert.deepEqual(await facts('^(Sponge is Wet|(Left|Right) Hand holds)'), ['Right Hand holds Sponge.', 'Sponge is Wet.']);
      await does('top', 'Toma washes Gotchii.', 'Toma puts the Sponge on the Desk.');
      await p.shot(`props-top${narrow ? '-390x844' : ''}`);
      await visit('view=told&fast=1&lang=en', '__ttg');
      await does('told', 'Toma takes the Spoon.', 'Toma dips the Spoon in the Bowl.');
      await visit('mode=right&lang=en', '__game');
      await p.game((game) => (game.time.advance(1), null));
      assert.deepEqual(await p.game((game) => [game.controls.holding('right')?.id, game.objects.get('spoon').flags.loaded, game.objects.get('sponge').flags.wet, game.objects.get('sponge').charge, game.controls.holding('left')]), ['spoon', true, true, 0.75, null]);
      await p.shot(`props-room-spoon${narrow ? '-390x844' : ''}`);
      await does('3d', 'Toma feeds Gotchii.', 'Toma puts the Spoon on the Desk.', 'Toma takes the Brush.', 'Toma goes to the Bed.', 'Toma puts the Brush on the Bed.', 'Toma goes to the Desk.');
      assert.deepEqual([await facts('^(Brush is on|Spoon is (on|Loaded))'), await p.game((game) => [game.objects.placeOf('brush'), !!game.objects.get('brush')])], [['Brush is on Bed.', 'Spoon is on Desk.'], ['bed', false]]);
      await visit('view=told&fast=1&lang=en', '__ttg');
      await does('told', 'Toma goes to the Bed.', 'Toma takes the Brush.');
      await visit('mode=right&lang=en', '__game');
      await p.game((game) => (game.time.advance(1), null));
      assert.deepEqual(await p.game((game) => [game.scenes.current.id, game.controls.holding('right')?.id, game.debug.errors]), ['bed', 'brush', []]);
      await agrees(p, '3d');
      await p.shot(`props-bed${narrow ? '-390x844' : ''}`);
      await p.game((game) => (game.link.control('reset', 'scene'), null));
    });
    if (!narrow) await check('129 in 3D realism he is where the room has him, and a place chosen there is the place in the room', async () => {
      const there = (id) => p.page.waitForFunction((want) => window.__ttg?.views[0]?.picture?.place === want, id, { timeout: 90000 });
      await visit('mode=right&lang=en', '__game');
      await actIn(p, '3d', 'Toma goes to the Bed.', { touch: narrow });
      await visit('view=real&fast=1&graphics=lowest&light=room&lang=en', '__ttg');
      await there('bed');
      await p.page.locator('[data-ui="real-place-window"]').click();
      await there('window');
      // Back at the place just left at once, in the same canvas.
      await p.page.locator('[data-ui="real-place-bed"]').click();
      await there('bed');
      assert.equal(await p.page.locator('[data-ui="real-picture"] canvas').count(), 1);
      await p.page.locator('[data-ui="real-place-window"]').click();
      await there('window');
      // Without a level in the address and without a choice: the lowest preset, on this desktop too.
      await visit('view=real&fast=1&lang=en', '__ttg');
      await there('window');
      assert.deepEqual(await p.page.evaluate(() => { const { level, size: [w, h] } = window.__ttg.views[0].picture; return [level, w <= innerWidth && w * h <= 1.3e6]; }), ['low', true]);
      await p.page.locator('[data-ui="real-graphics-open"]').click();
      await p.page.locator('[data-ui="graphics-ppi-0.75"]').click();
      await p.page.waitForFunction(() => window.__ttg.views[0].picture?.size[0] === Math.round(innerWidth * 0.75));
      await p.page.locator('[data-ui="graphics-low-again"]').click();
      await p.page.locator('[data-ui="real-graphics-close"]').click();
      await visit('mode=right&lang=en', '__game');
      await p.game((game) => (game.time.advance(1), null));
      assert.deepEqual(await p.game((game) => [game.scenes.current.id, game.debug.errors]), ['window', []]);
      await agrees(p, '3d');
    });
    // What check-real-seen asks of the places by themselves, once in the view as the player opens it.
    if (!narrow) await check('141 in 3D realism he keeps his colour on the rug in the morning sun, the pane at night shows no streaks, in the mirror he has his colour too, and he can be seen from behind', async () => {
      const look = async (query, run) => {
        await visit(`view=real&fast=1&graphics=lowest&light=room&lang=en&${query}`, '__ttg');
        await p.page.waitForFunction(() => window.__ttg?.views[0]?.picture, null, { timeout: 90000 });
        await p.page.evaluate(() => window.__ttg.views[0].settled());
        const png = (await p.page.locator('[data-ui="real-picture"] canvas').screenshot()).toString('base64');
        return p.page.evaluate(async ([png, run]) => {
          const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
          const pen = new OffscreenCanvas(image.width, image.height).getContext('2d', { willReadFrequently: true });
          pen.drawImage(image, 0, 0);
          return (0, eval)(`(${run})`)((x, y) => [...pen.getImageData(Math.floor(x * image.width), Math.floor(y * image.height), 1, 1).data].slice(0, 3), window.__ttg.views[0]);
        }, [png, String(run)]);
      };
      const [r, g, b] = await look('scene=floor&clock=2026-12-24T08:30&lamp=0&bulb=0', (at, view) => {
        const [x, y] = view.where('tooth') ?? [0.5, 0.62];
        const spots = [[0.02, 0.03], [0.03, 0], [-0.01, 0.05], [0.04, 0.05]].map(([dx, dy]) => at(x + dx, y + dy));
        return [0, 1, 2].map((c) => spots.reduce((sum, one) => sum + one[c], 0) / spots.length);
      });
      assert(r > 150 && r > g + 8 && g > b && b < 235, `in the sun: ${[r, g, b]}`);
      const most = await look('scene=window&clock=2026-12-24T23:00&lamp=1&bulb=0', (at) => {
        let most = 0;
        for (let y = 0.2; y < 0.42; y += 0.01) for (let x = 0.4; x < 0.6; x += 0.01) most = Math.max(most, at(x, y)[0]);
        return most;
      });
      assert(most < 170, `the pane at night: ${most}`);
      const glass = await look('scene=mirror&clock=2026-12-24T22:30&lamp=1&bulb=1', (at) => {
        const all = [];
        for (let y = 0.41; y < 0.48; y += 0.01) for (let x = 0.465; x < 0.53; x += 0.005) all.push(at(x, y));
        return [0, 1, 2].map((c) => all.reduce((sum, one) => sum + one[c], 0) / all.length);
      });
      assert(glass[0] > 110 && glass[0] > 1.3 * glass[2], `in the mirror: ${glass}`);
      // Turned by hand to his back at the window, where he sits before the glass: the wall gives way, and he is there.
      await visit('view=real&fast=1&quality=light&light=room&lang=en&scene=window&clock=2026-12-24T13:00', '__ttg');
      await p.page.waitForFunction(() => window.__ttg?.views[0]?.picture?.place === 'window', null, { timeout: 90000 });
      const turned = () => p.page.evaluate(() => window.__ttg.views[0].settled().then(() => window.__ttg.views[0].scene.at.turn));
      const box = await p.page.locator('[data-ui="real-picture"] canvas').boundingBox();
      const from = await turned();
      for (let i = 0; i < 12 && Math.abs((await turned()) - from) < 165; i++) {
        await p.page.mouse.move(box.x + box.width * 0.62, box.y + box.height * 0.15);
        await p.page.mouse.down();
        await p.page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.15, { steps: 3 });
        await p.page.mouse.up();
      }
      const behind = await p.page.evaluate(() => {
        const { scene } = window.__ttg.views[0];
        let n = 0;
        for (let y = 0.05; y < 1; y += 0.05) for (let x = 0.05; x < 1; x += 0.05) n += Boolean(scene.hit(x, y));
        return [n, scene.at.turn];
      });
      assert(Math.abs(behind[1] - from) > 150 && behind[0] > 8 && behind[0] < 80, `from behind at the window: ${behind}`);
      return `on the rug ${[r, g, b].map(Math.round)}, the pane ${most}, in the mirror ${glass.map(Math.round)}, from behind ${behind[0]} spots`;
    });
    if (!narrow) await check('142 a tattoo put on him in the room is told, and drawn from above and on the device', async () => {
      await visit('mode=right', '__game');
      await p.ttg((ttg) => ttg.link.control('tattoos', { put: { design: Object.keys(ttg.link.state.tattoos.have)[0], at: [0, 40], turn: 0, size: 1.8 } }));
      await visit('view=told&fast=1', '__ttg');
      assert.match(await p.page.locator('[data-ui="told-tattoos"]').innerText(), /on his forehead, /);
      for (const id of ['top', 'lcd']) {
        await visit(`view=${id}&fast=1`, '__ttg');
        assert.equal(await p.ttg((ttg) => ttg.link.state.tattoos.on.length), 1, id);
        await agrees(p, id);
      }
    });
    if (!narrow) await check('143 in the editor he changes under a slider, the game does not, and he is so after a reload', async () => {
      await visit('view=editor&fast=1&graphics=lowest&first=slumps', '__ttg');
      const settled = () => p.ttg((ttg) => ttg.views[0].settled());
      const high = () => p.ttg((ttg) => ttg.views[0].scene.body.box.most[1]);
      await settled();
      const [before, state] = [await high(), await p.ttg((ttg) => JSON.stringify([...ttg.link.state.facts]))];
      await p.page.locator('[data-ui="editor-row-flesh.taller"] input[type=range]').fill('0.4');
      await settled();
      const after = await high();
      assert(after > before + 2, `${before} → ${after}`);
      // And under a hand: his eye goes over his skin.
      const eye = () => p.ttg((ttg) => ({ at: ttg.views[0].scene.where('eye'), of: ttg.views[0].now.recipe.parts.find(({ id }) => id === 'eye').at }));
      const [was, picture] = [await eye(), await p.page.locator('[data-ui="editor-picture"]').boundingBox()];
      const [x, y] = [picture.x + was.at[0] * picture.width, picture.y + was.at[1] * picture.height];
      await p.page.mouse.move(x, y);
      await p.page.mouse.down();
      await p.page.mouse.move(x - 20, y - 20, { steps: 3 });
      await p.page.mouse.up();
      await settled();
      assert((await eye()).of[1] > was.of[1] + 1, 'it goes with the hand');
      const beside = await p.ttg((ttg) => ttg.views[0].pixels.where('eye'));
      assert(Math.hypot(...(await eye()).at.map((v, a) => v - beside[a])) < 0.02, 'and so it does in the pixel 3D beside him');
      assert.equal(await p.ttg((ttg) => JSON.stringify([...ttg.link.state.facts])), state);
      await visit('view=editor&fast=1&graphics=lowest', '__ttg');
      await settled();
      assert(Math.abs((await high()) - after) < 0.01);
      await p.page.locator('[data-ui="editor-use"]').click();
      await settled();
      await p.ttg((ttg) => ttg.own.store.save().then(() => null));
      await visit('view=real&fast=1&graphics=lowest', '__ttg');
      await settled();
      assert(Math.abs((await high()) - after) < 0.01, 'used in the game, he is so in 3D realism');
      await p.ttg((ttg) => ttg.link.control('body', 'back').then(() => null));
      await settled();
      assert(Math.abs((await high()) - after) > 1);
    });
    if (!narrow) await check('148 in the museum a thing is taken and put in another state, and the game knows nothing of it', async () => {
      await visit('view=told&fast=1', '__ttg');
      const facts = () => p.ttg((ttg) => JSON.stringify([...ttg.link.state.facts]));
      const state = await facts();
      await p.page.locator('[data-ui="page-menu"] button').first().click();
      await p.page.locator('[data-menu="show-museum"]').click();
      await p.page.waitForFunction(() => window.__ttg?.views[0]?.row);
      await p.ttg((ttg) => ttg.views[0].settled());
      await p.page.locator('[data-ui="museum-state-wet"]').click();
      await p.page.locator('[data-ui="museum-take"]').click();
      const held = await p.ttg((ttg) => (ttg.views[0].game.time.advance(1), ttg.views[0].game.objects.get('sponge').heldBy.length));
      assert.equal(held, 1);
      assert.equal(await facts(), state);
      await visit('view=told&fast=1', '__ttg');
      assert.equal(await facts(), state);
    });
    if (!narrow) await check('149 in the zoo he is another and sits on another stage, and the game knows nothing of it', async () => {
      await visit('view=told&fast=1', '__ttg');
      const facts = () => p.ttg((ttg) => JSON.stringify([...ttg.link.state.facts]));
      const state = await facts();
      await p.page.locator('[data-ui="page-menu"] button').first().click();
      await p.page.locator('[data-menu="show-zoo"]').click();
      await p.page.waitForFunction(() => window.__ttg?.views[0]?.stages);
      await p.page.locator('[data-ui="zoo-next"]').click();
      await p.page.locator('[data-ui="zoo-more"]').click();
      await p.page.locator('[data-ui="zoo-wet"]').click();
      const seen = await p.ttg((ttg) => (ttg.views[0].game.time.advance(1), [ttg.views[0].stage.id, ttg.views[0].game.gotchii.wet > 0.9, ttg.views[0].game.objects.list.map(({ id }) => id)]));
      assert.deepEqual(seen, ['feed', true, ['spoon', 'bowl', 'jar']]);
      assert.equal(await facts(), state);
      await visit('view=told&fast=1', '__ttg');
      assert.equal(await facts(), state);
    });
  } finally {
    await p.close();
  }
}
// The near view, as a player has it (check-near goes through all of it).
for (const size of sizes('near', [[1280, 800], [390, 844]])) {
  const narrow = size[0] < size[1];
  const tag = narrow ? ' (390x844)' : '';
  const p = await launch({ size, phone: narrow, near: true, query: 'mode=right&fresh=1&lang=fr&footsteps=0' });
  try {
    await check(`126 closer for close work: over him with the brush the camera comes, his hair is brushed there, "Reculer" goes back, and the wide view is the same as before${tag}`, async () => {
      const cdp = narrow ? await p.page.context().newCDPSession(p.page) : null;
      const finger = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
      const wait = (s) => p.game((game, s) => void game.time.advance(s), s);
      const at = (target) => p.game((game, target) => game.debug.screenOf(target), target);
      const view = () => p.game((game) => [...game.camera.position.toArray(), ...game.camera.quaternion.toArray(), game.camera.fov].map((v) => +v.toFixed(4)));
      const move = (x, y) => (narrow ? finger('touchMove', x, y) : p.page.mouse.move(x, y));
      const down = async (x, y) => {
        if (!narrow) await p.page.mouse.move(x, y);
        await wait(0.5);
        await (narrow ? finger('touchStart', x, y) : p.page.mouse.down());
      };
      const up = () => (narrow ? finger('touchEnd') : p.page.mouse.up());
      const wide = await view();
      const brush = await at('brush');
      await down(brush.x, brush.y);
      await wait(0.1);
      await up();
      await wait(0.8);
      assert.equal(await p.game((game) => game.state().controls.holding.right), 'brush');
      if (narrow) await p.page.locator('[data-ui="near-closer"]').tap();
      else {
        const him = await at('gotchii');
        await p.page.mouse.move(him.x, him.y);
      }
      await wait(1.5);
      assert.deepEqual(await p.game((game) => [game.near.on, game.near.amount]), [true, 1]);
      const tangle = () => p.game((game) => game.gotchii.care.tangle);
      const was = await tangle();
      const near = await view();
      const { x, y } = await at('gotchii');
      await down(x - 20, y - 60);
      for (let i = 0; i < 90; i++) {
        await move(x - 20 + Math.sin(i / 5) * 40, y - 60 + Math.cos(i / 7) * 10);
        await wait(1 / 60);
      }
      assert.deepEqual(await view(), near, 'the picture stands still under the brush');
      await p.shot(`near-integration${narrow ? '-390x844' : ''}`);
      await up();
      await wait(1);
      const brushed = await tangle();
      assert(brushed < was - 0.05, `${was} → ${brushed}`);
      const back = p.page.locator('[data-ui="near-close"]');
      assert.equal(await back.getAttribute('aria-label'), 'Reculer (Esc)');
      await (narrow ? back.tap() : back.click());
      await wait(1);
      assert.deepEqual([await view(), await p.game((game) => [game.near.on, game.state().controls.holding.right])], [wide, [false, 'brush']]);
      assert.equal(await p.page.locator('[data-ui="near-closer"]').textContent(), 'Plus près');
      // With empty hands, by the loupe: an arrow turns him.
      await p.game((game) => (game.controls.drop('all', { force: true }), game.time.advance(1.5), null));
      const press = (name) => { const button = p.page.locator(`[data-ui="${name}"]`); return narrow ? button.tap() : button.click(); };
      await press('near-look');
      await wait(1);
      await press('near-left');
      await wait(1);
      assert.deepEqual(await p.game((game) => [game.near.on, game.near.turned]), [true, -45]);
      // Pulled beside him he turns on, and he stays so when the player steps back.
      const [from, to, high] = narrow ? [120, 270, 610] : [60, 190, 500];
      await down(from, high);
      for (let i = 1; i <= 10; i++) {
        await move(from + ((to - from) * i) / 10, high);
        await wait(1 / 60);
      }
      await up();
      await wait(2);
      const turned = await p.game((game) => game.near.turned);
      assert(turned > -35, `pulled from -45 to ${turned}`);
      await press('near-close');
      await wait(1);
      assert.deepEqual(await view(), wide);
      assert.equal(await p.game((game) => game.near.turned), turned);
      await agrees(p, '3d');
      assert.deepEqual(await p.game((game) => game.debug.errors), []);
      return { tangle: [was, brushed].map((v) => +v.toFixed(2)) };
    });
  } finally {
    await p.close();
  }
}
// The menu "Hair" (ARCHITECTURE §9.12), with a real mouse and a finger.
for (const size of sizes('hair', [[1280, 800], [390, 844]])) {
  const narrow = size[0] < 720;
  const tag = narrow ? ' (390x844)' : '';
  const p = await launch({ size, phone: narrow, query: 'mode=right&fresh=1&lang=en&footsteps=0' });
  try {
    await check(`126 his hair is grown, shaved on one side and sprouts where the cream was; it is there after a reload, and his own comes back; the other cream takes hair off for good${tag}`, async () => {
      const wait = (s) => p.game((game, s) => (game.time.advance(s), null), s);
      const press = async (name) => {
        await pressBar(p.page, name, (button) => (narrow ? button.tap() : button.click()));
        await wait(0.6);
      };
      const at = (dx, dy, dz) => p.game((game, by) => game.debug.screenOf(game.gotchii.center().toArray().map((v, i) => v + by[i])), [dx, dy, dz]);
      const cdp = narrow ? await p.page.context().newCDPSession(p.page) : null;
      const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
      /** Down at the first place on him, along the others, up at the last. */
      const along = async (places) => {
        const points = [];
        for (const place of places) points.push(await at(...place));
        if (!narrow) (await p.page.mouse.move(points[0].x, points[0].y), await wait(0.6), await p.page.mouse.down());
        else await touch('touchStart', [points[0]]);
        await wait(narrow ? 0.9 : 0.4);
        for (const { x, y } of points.slice(1)) (await (narrow ? touch('touchMove', [{ x, y }]) : p.page.mouse.move(x, y)), await wait(0.3));
        await (narrow ? touch('touchEnd', []) : p.page.mouse.up());
        await wait(0.3);
      };
      const read = () => p.game((game) => {
        const locks = game.gotchii.groom.locks();
        return { held: game.controls.state().holding.right, menu: game.hud.menu, patches: game.gotchii.groom.told().length, long: locks.filter(({ long }) => long > 1.4).length, shorn: locks.filter(({ long }) => long < 0.05).length };
      });
      await wait(0.5);
      await press('hair');
      await press('hair-grow');
      await wait(1);
      assert.deepEqual(await read(), { held: null, menu: 'hair', patches: 3, long: 30, shorn: 0 });
      await p.shot(`hair-integration-grown${narrow ? '-390x844' : ''}`);
      await press('hair-shave');
      assert.deepEqual([(await read()).held, (await read()).menu], ['razor', null]);
      await agrees(p, '3d');
      await along([[-3.5, 5, 3.5], [-4, 4, 4], [-3, 6, 3], [-4, 5, 3]]);
      const shaved = await read();
      assert(shaved.shorn > 2 && shaved.long > 8, JSON.stringify(shaved));
      await p.shot(`hair-integration-shaved${narrow ? '-390x844' : ''}`);
      await press('action');
      assert.equal((await read()).held, null);
      await agrees(p, '3d');
      await press('hair');
      await press('hair-cream');
      await along([[4.4, -1.4, 5.2], [3.9, -1.4, 5.4]]);
      await wait(6);
      const creamed = await read();
      assert.deepEqual([creamed.held, creamed.patches, creamed.shorn], ['cream', 4, shaved.shorn], JSON.stringify(creamed));
      await p.shot(`hair-integration-sprouted${narrow ? '-390x844' : ''}`);
      await p.game((game) => game.store.save());
      await p.page.goto(p.page.url().replace('fresh=1', ''));
      await p.page.waitForFunction(() => window.__game?.ready);
      await p.game((game) => game.ready.then(() => null));
      // What is in a hand is there after a reload.
      assert.deepEqual(await read(), creamed);
      await press('hair');
      await press('hair-own');
      assert.deepEqual([await read(), await p.game((game) => [game.gotchii.groom.isOwn, game.debug.errors])], [{ held: 'cream', menu: 'hair', patches: 3, long: 0, shorn: 0 }, [true, []]]);
      // The hair removal cream, on the front of his head: bare, and so it stays, grown and after a reload.
      const spots = () => p.game((game) => [game.gotchii.groom.bald.length, game.gotchii.groom.locks().length]);
      await press('hair-remover');
      await along([[-3, 5.2, 3.6], [-2.6, 5.2, 3.8], [-3, 5.2, 3.6]]);
      await wait(5);
      const [count, left] = await spots();
      assert.deepEqual([(await read()).held, count, left < 30], ['remover', 1, true], JSON.stringify([count, left]));
      await agrees(p, '3d');
      await press('hair');
      await press('hair-grow');
      await p.game((game) => (game.gotchii.pass(3600), game.store.save()));
      await p.page.goto(p.page.url());
      await p.page.waitForFunction(() => window.__game?.ready);
      await p.game((game) => game.ready.then(() => null));
      assert.deepEqual([await spots(), await p.game((game) => game.debug.errors)], [[1, left], []]);
      // Without a hair he is bald for the game too, until his own hair is back.
      const isBald = () => p.game((game) => game.link.state.facts.includes('Gotchii is Bald.'));
      await p.game((game) => (game.gotchii.groom.ask(['bald']), null));
      await wait(0.5);
      assert.equal(await isBald(), true);
      await agrees(p, '3d');
      await press('hair');
      await press('hair-own');
      await wait(0.5);
      assert.equal(await isBald(), false);
      // A water tattoo out of the folder that is in the same menu (TATTOOS.md part 8), by the keys.
      const design = await p.game((game) => Object.keys(game.link.state.tattoos.have)[0]);
      await p.game((game, id) => (game.tattooing.folder.open(['beasts', 'space', 'tough', 'sweet'].indexOf(id) + 1), null), await p.page.evaluate(async (id) => Object.entries((await import('/src/game/tattoos.js')).PAGES).find(([, ids]) => ids.includes(id))[0], design));
      await wait(0.2);
      await press(`folder-take-${design}`);
      for (let i = 0; i < 14 && (await p.game((game) => game.tattooing.now?.step)) !== 'there'; i++) (await p.page.keyboard.press('Enter'), await wait(0.5));
      assert.deepEqual(await p.game((game) => [game.link.state.tattoos.on.map((one) => one.design), game.gotchii.state().tattoos, game.debug.errors]), [[design], 1, []]);
      await press('tattoo-done');
    });
    // The other model of him, out of the menu "Rendering" (BODY.md part 7.7): the page is loaded again, and he is as he was.
    await check(`147 drawn from the shared model he has his hair and his tattoo, and a touch goes in${tag}`, async () => {
      const wait = (s) => p.game((game, s) => (game.time.advance(s), null), s);
      const him = () => p.game((game) => [game.gotchii.state().tattoos, game.gotchii.groom.told().length]);
      const was = await him();
      await pressBar(p.page, 'render', (button) => (narrow ? button.tap() : button.click()));
      await wait(0.6);
      const other = p.page.locator(ui('render-body-shared'));
      await other.scrollIntoViewIfNeeded();
      await p.shot(`one-body-menu-integration${narrow ? '-390x844' : ''}`);
      await Promise.all([p.page.waitForEvent('load'), narrow ? other.tap() : other.click()]);
      await p.ready();
      await wait(1);
      assert.deepEqual(await him(), was);
      // The tool of before is in the hand still: he is touched with a bare one.
      await p.game((game) => (game.objects.hairTools.putAway(), null));
      await wait(0.5);
      const { x, y } = await p.game((game) => game.debug.screenOf(game.gotchii.center().toArray()));
      await p.game((game) => ((window.felt = []), game.events.on('felt', ({ how }) => window.felt.push(how)), null));
      if (narrow) await p.page.touchscreen.tap(x, y);
      else (await p.page.mouse.move(x, y), await wait(0.5), await p.page.mouse.down(), await wait(0.1), await p.page.mouse.up());
      await wait(0.1);
      await p.shot(`one-body-integration${narrow ? '-390x844' : ''}`);
      assert.ok((await p.game(() => window.felt)).includes('poke'), 'he felt it');
      assert.deepEqual(await p.game((game) => [game.gotchii.isShared, game.debug.errors]), [true, []]);
      // His hair is strands there, and the razor takes it as it takes the other: what the menu shaves is stubble to the eye too, and grows back with "his own".
      const high = () => p.game((game) => {
        const { geometry } = game.interactables.get('gotchii').object3D.children.find(({ name }) => name === 'hair');
        const used = new Set(geometry.index.array.subarray(0, geometry.drawRange.count));
        return Math.max(...[...used].map((i) => geometry.attributes.position.getY(i)));
      });
      const full = await high();
      await p.game((game) => (game.gotchii.groom.ask(['stubble']), null));
      await wait(1);
      const shaved = await high();
      await p.game((game) => (game.gotchii.groom.own(), null));
      await wait(1);
      const again = await high();
      assert.ok(full - shaved > 1 && Math.abs(again - full) < 0.4, `${full}, shaved ${shaved}, again ${again}`);
    });
  } finally {
    await p.close();
  }
}

// The row at the top of a phone, its drawer, and the tasks out of the way (DESIGN part 61), with a real mouse and a real finger.
for (const size of sizes('story', [[1280, 800], [390, 844]])) {
  const narrow = size[0] < 720;
  const p = await launch({ size, phone: narrow, query: 'mode=right&fresh=1&footsteps=0&lang=en' });
  try {
    await check(`127 a story by hand with the room free: the tasks fold at the first touch, count what is done and come back for the ending${narrow ? ' (390x844)' : ''}`, async () => {
      const at = (name) => p.page.locator(ui(name));
      const wait = (s) => p.game((game, s) => (game.time.advance(s), null), s);
      const press = async (name) => (await (narrow ? at(name).tap() : at(name).click()), await wait(0.3));
      const touch = async (id) => {
        const { x, y } = await p.game((game, id) => game.debug.screenOf(id), id);
        assert.equal(await p.page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id, [x, y]), 'view', `${id} is free`);
        if (narrow) await p.page.touchscreen.tap(x, y);
        else {
          await p.page.mouse.move(x, y);
          await wait(0.5);
          await p.page.mouse.down();
          await wait(0.1);
          await p.page.mouse.up();
        }
        await wait(1);
      };
      const seen = async () => [await at('story-act').isVisible(), await at('story-act-toggle').locator('.count').textContent()];
      await p.game((game) => (game.clock.setTime(22, 30), game.story.load(game.story.texts.bedtime), game.scenes.setLamp(true), game.time.advance(0.5), null));
      await press('story');
      await p.page.locator('[data-ui="story-lines"] [data-line="Good Night"]').click();
      await wait(0.3);
      assert.deepEqual(await seen(), [true, '0/3']);
      if (narrow) {
        // Nothing but the row, and low what is said, is in the way; the drawer shuts by a touch on the room that takes nothing.
        await press('tools');
        assert.deepEqual([await at('story-act').isVisible(), await at('sound').isVisible()], [false, true]);
        const { x, y } = await p.game((game) => game.debug.screenOf('sponge'));
        await p.page.touchscreen.tap(x, y);
        await wait(1);
        assert.deepEqual([await at('sound').isVisible(), await p.game((game) => Object.values(game.state().controls.holding).flat().filter(Boolean))], [false, []]);
        for (const id of ['lamp', 'calendar', 'plate', 'radio', 'gotchii', 'basin', 'bowl', 'sponge', 'towel', 'brush', 'jar']) {
          const spot = await p.game((game, id) => game.debug.screenOf(id), id);
          if (spot && spot.x > 0 && spot.x < size[0]) assert.equal(await p.page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id, [spot.x, spot.y]), 'view', `${id} is free`);
        }
      }
      await p.shot(`bar-begun-integration${narrow ? '-390x844' : ''}`);
      await touch('lamp');
      assert.deepEqual([await seen(), await p.game((game) => game.scenes.lampOn)], [[false, '1/3'], false]);
      await p.shot(`bar-folded-integration${narrow ? '-390x844' : ''}`);
      await press('story-act-toggle');
      assert.equal((await seen())[0], true);
      await press('story-act-toggle');
      await p.game((game) => (game.story.resolve(), game.time.advance(0.3), null));
      assert.deepEqual(await seen(), [true, '3/3'], 'the ending unfolds it');
      await p.shot(`bar-resolved-integration${narrow ? '-390x844' : ''}`);
      await press('story-end-act');
      assert.deepEqual([await at('story-act').isVisible(), await at('story-act-toggle').isVisible(), await p.game((game) => game.debug.errors)], [false, false, []]);
    });
  } finally {
    await p.close();
  }
}
console.log(failed.length ? `${failed.length} of ${count} failed` : `integration ok, ${count} checks`);
process.exitCode = failed.length ? 1 : 0;
