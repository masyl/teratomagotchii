#!/usr/bin/env bun
/**
 * The device (docs/VIEWS.md parts 12 and 13): what the dial and the buttons stand for in every state of a story, without a browser; then a story to its end
 * by keys, by the mouse and by fingers, in both sizes and languages, what the dots show held against the game, its bubbles and their sounds.
 * Shots: shots/lcd-*.png. With `shots` as its argument it only takes those of Gotchii's looks.
 */
import assert from 'node:assert/strict';
import { createCore } from '../src/game/core.js';
import { is, plain, visible } from '../src/game/read.js';
import { missing } from '../src/views/lcd/font.js';
import { fit, LAYOUTS } from '../src/views/lcd/fit.js';
import { deedsOf, planOf, putDown, targetsOf } from '../src/views/lcd/model.js';
import { drawScene, lasts } from '../src/views/lcd/scene.js';
import { STRINGS } from '../src/views/lcd/strings.js';
import { agrees, drive } from './lib/drive.mjs';
import { launch } from './lib/harness.mjs';
import { reference, TODAY, VISITOR } from './lib/playthrough.mjs';
import { serveSite } from './lib/site.mjs';
import { stories, world } from './lib/texts.mjs';

async function check(name, fn) {
  const note = await fn();
  console.log(`ok  ${name}${note ? `  ${note}` : ''}`);
}
const stateOf = (h) => h.ttg((ttg) => ttg.link.state);
const settled = (h) => h.ttg((ttg) => ttg.views[0].settled());
const target = (h) => h.page.locator('[data-ui="lcd-dial"] [aria-selected="true"]').getAttribute('data-target');
const choice = (h) => h.page.locator('[data-ui="lcd-choice"] .what').innerText();
const last = (h) => h.page.locator('.log .bubble').last();
const key = async (h, ...codes) => {
  for (const code of codes) await h.page.keyboard.press(code);
  await settled(h);
};
const click = async (h, name) => {
  await h.page.locator(`[data-ui="lcd-${name}"]`).click();
  await settled(h);
};
/** Turns the dial by its key until it is on a thing. */
async function dialTo(h, name) {
  for (let i = 0; i < 20 && (await target(h)) !== name; i++) await h.page.keyboard.press('ArrowDown');
  assert.equal(await target(h), name);
}
const newGame = (today = TODAY) => createCore({ world, stories, today });

// ─── Without a browser ───

await check('the strings: the same keys in both languages', () => {
  assert.deepEqual(Object.keys(STRINGS.en).sort(), Object.keys(STRINGS.fr).sort());
  for (const lang of ['en', 'fr']) for (const [name, value] of Object.entries(STRINGS[lang])) assert(value, `${lang} ${name}`);
});

await check('every name can be written on the dots, in both languages', () => {
  const core = newGame();
  for (const lang of ['en', 'fr']) {
    core.control('lang', lang);
    for (const { text } of Object.values(core.state().texts)) assert.deepEqual(missing(text ?? ''), [], text);
  }
});

await check('everything that can be done or said has a way, in every state of the story', () => {
  let count = 0;
  for (const state of [newGame().state(), ...reference(VISITOR)]) {
    const held = Object.values(state.hands).filter(Boolean);
    for (const on of targetsOf(state)) {
      for (const sentence of [...state.actions.map((one) => one.sentence), ...state.lines.map(({ name }) => `Toma says ${name}.`)]) {
        const ui = { target: on, chosen: null, held };
        const plan = planOf(state, ui, sentence);
        assert(plan, `no way to "${sentence}" from ${on}`);
        assert.equal(plain(sentenceOf(state, ui, plan)), plain(sentence), `from ${on}: ${JSON.stringify(plan)}`);
        count += 1;
      }
    }
  }
  return `${count} plans`;
});
/** What the presses of a plan say, done by hand here. */
function sentenceOf(state, ui, plan) {
  const at = { ...ui };
  const targets = targetsOf(state);
  for (const step of plan) {
    if (step.line) return `Toma says ${step.line}.`;
    const deeds = deedsOf(state, at.target);
    if (step === 'next' || step === 'previous') Object.assign(at, { target: targets[(targets.indexOf(at.target) + (step === 'next' ? 1 : -1) + targets.length) % targets.length], chosen: 0 });
    else if (step === 'select') at.chosen = ((at.chosen ?? 0) + 1) % deeds.length;
    else if (step === 'do') return deeds[at.chosen ?? 0].sentence;
    else if (step === 'back') return putDown(state, at.held.at(-1));
    else if (step === 'look') return at.target === 'Toma' ? 'Toma looks around.' : `Toma looks at ${at.target}.`;
  }
  return '';
}

await check('the dots show each state: every place, both hands full, every band, inside out, tucked in', () => {
  const core = newGame();
  const tell = (text) => core.control('tell', text);
  const shows = (what) => {
    for (const beat of [0, 1]) {
      for (const target of targetsOf(core.state())) {
        const seen = drawScene({ state: core.state(), target, beat }).seen();
        // The act is told by the note and by the shapes of the glass.
        assert.deepEqual(visible(core.state()).filter((fact) => !fact.startsWith('Act has') && !seen.includes(fact)), [], `${what}, the dial on ${target}, beat ${beat}`);
      }
    }
  };
  for (const inside of ['is not Inside Out', 'is Inside Out']) {
    for (const number of [0.1, 0.5, 0.9]) {
      assert(tell(`Gotchii ${inside}, has Hunger ${number}, has Dirt ${number}, has Tangle ${number}, has Fatigue ${number}, has Wetness ${number}.`).ok);
      shows(`${inside} at ${number}`);
    }
  }
  const looks = ['Hunger', 'Dirt', 'Tangle', 'Fatigue'].map((what) => {
    const pictures = [0.1, 0.5, 0.9].map((number) => {
      tell('Gotchii is not Inside Out, has Hunger 0, has Dirt 0, has Tangle 0, has Fatigue 0, has Wetness 0.');
      tell(`Gotchii has ${what} ${number}.`);
      return drawScene({ state: core.state(), target: 'Toma' }).bits;
    });
    const apart = (a, b) => a.reduce((sum, on, i) => sum + (on !== b[i]), 0);
    const least = Math.min(apart(pictures[0], pictures[1]), apart(pictures[1], pictures[2]));
    assert(least >= 14, `${what}: only ${least} dots tell one band from the next`);
    return `${what} ${least}`;
  });
  tell('Gotchii is Tucked In.');
  shows('tucked in');
  tell('Gotchii is not Tucked In.');
  for (const step of ['Toma takes Sponge.', 'Toma takes Brush.', 'Toma pokes Lamp.']) core.do(step);
  assert.deepEqual(Object.values(core.state().hands).filter(Boolean).length, 2);
  shows('both hands full');
  // Nobody can go there in the text yet: the same facts, elsewhere.
  for (const place of ['Bed', 'Window', 'Mirror', 'Floor']) {
    const state = core.state();
    const there = { ...state, here: place, facts: state.facts.map((fact) => (/^(Toma is at|(Gotchii|Radio|Spoon|Towel) is on) Desk\./.test(fact) ? fact.replace('Desk', place) : fact)) };
    const seen = drawScene({ state: there, target: 'Gotchii' }).seen();
    assert.deepEqual(visible(there).filter((fact) => !fact.startsWith('Act has') && fact !== 'Lamp is On.' && !seen.includes(fact)), [], place);
  }
  return `dots between two bands: ${looks.join(', ')}`;
});

await check('the device goes into every page and pane, whole dots of the screen, with room beside or over it', () => {
  const sizes = [[1280, 800], [1440, 900], [1920, 1080], [1024, 768], [390, 844], [360, 740, 3], [844, 390, 3], [636, 796], [386, 416], [386, 416, 3], [636, 396]];
  return sizes.map(([width, height, dense = 1]) => {
    const { layout, unit, columns } = fit(width, height, dense);
    const { size, out } = LAYOUTS[layout];
    const [w, h] = [(size[0] + out[0] + out[2]) * unit, (size[1] + out[1] + out[3]) * unit];
    const at = `${width}x${height}`;
    assert(w <= width && h <= height, `${at}: ${w} x ${h}`);
    assert(Math.abs(unit * dense - Math.round(unit * dense)) < 1e-9 && unit >= 1.6, `${at}: ${unit} px for a dot`);
    assert(columns === 1 ? height - h >= 180 : width - w >= 120, `${at}: no room for what is said`);
    return `${at} ${layout} ${Math.round(unit * 100) / 100}`;
  }).join(', ');
});

await check('what a deed looks like can be drawn at every moment of it', () => {
  const states = reference(VISITOR);
  let count = 0;
  VISITOR.steps.forEach((step, i) => {
    const core = newGame();
    core.control('open', 'visitor');
    for (const one of VISITOR.steps.slice(0, i)) core.do(one);
    const { action, hand } = core.do(step);
    if (!lasts(action)) return;
    for (let t = 0; t <= 1; t += 0.05) assert(drawScene({ state: states[i + 1], target: 'Gotchii', deed: { name: action, t, hand: hand ?? 'right', before: states[i], thing: null } }).bits.some(Boolean));
    count += 1;
  });
  return `${count} deeds`;
});

// ─── Wide, in English, by its keys, then by the mouse ───

/** The bits of the canvas: which dots are dark, read from its pixels. */
const dark = (h) =>
  h.page.evaluate(() => {
    const canvas = document.querySelector('canvas.dots');
    const cell = canvas.width / 96;
    const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    let count = 0;
    for (let y = 0; y < 64; y++) for (let x = 0; x < 96; x++) count += data[(Math.floor((y + 0.4) * cell) * canvas.width + Math.floor((x + 0.4) * cell)) * 4 + 3] > 128;
    return count;
  });
/** That everything is in the page, nothing on the device lies over something else, and what is pressed is large enough. */
const layout = (h, least) =>
  h.page.evaluate((min) => {
    const box = (node) => node.getBoundingClientRect();
    const parts = [...document.querySelectorAll('.device .part')].filter((node) => !['loop'].includes(node.dataset.part));
    const wrong = [];
    for (const node of [...parts, document.querySelector('.device .body')]) {
      const { left, top, right, bottom } = box(node);
      if (left < -0.5 || top < -0.5 || right > innerWidth + 0.5 || bottom > innerHeight + 0.5) wrong.push(`${node.className} is cut off`);
    }
    parts.forEach((a, i) => parts.slice(i + 1).forEach((b) => {
      const [p, q] = [box(a), box(b)];
      if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1) wrong.push(`${a.dataset.part} lies over ${b.dataset.part}`);
    }));
    for (const node of document.querySelectorAll('.lcd-view button')) {
      const { width, height } = box(node);
      if (node.closest('[popover]')) continue;
      if (width < min || height < min) wrong.push(`${node.dataset.ui ?? node.dataset.do} is ${Math.round(width)} × ${Math.round(height)}`);
    }
    const [talk, device] = [box(document.querySelector('.said')), box(document.querySelector('.device'))];
    if (Math.min(talk.right, device.right) - Math.max(talk.left, device.left) > 1 && Math.min(talk.bottom, device.bottom) - Math.max(talk.top, device.top) > 1) wrong.push('the bubbles lie over the device');
    return wrong;
  }, least);

{
  const h = await launch({ view: 'lcd', query: 'fast=1&fresh=1' });
  try {
    await check('the desk alone: the dots, the shapes, the dial and the buttons by their keys', async () => {
      await agrees(h, 'lcd');
      assert.equal(await h.page.evaluate(() => window.__game), undefined);
      assert((await dark(h)) > 500);
      assert.deepEqual(await layout(h, 36), []);
      assert.equal(await h.page.evaluate(() => document.querySelector('canvas.dots').width / 96), 4);
      assert.equal(await target(h), 'Gotchii');
      await key(h, 'ArrowUp');
      assert.equal(await target(h), 'Toma');
      await key(h, 'ArrowUp');
      assert.equal(await target(h), 'Towel', 'it goes round');
      await key(h, 'ArrowDown', 'ArrowDown', 'ArrowDown');
      assert.equal(await target(h), 'Basin');
      await key(h, 'Space');
      assert.match(await last(h).innerText(), /An enamel basin/);
      await dialTo(h, 'Sponge');
      assert.equal(await choice(h), 'Take the sponge');
      await key(h, 'Enter');
      assert.equal((await stateOf(h)).hands.right, 'Sponge');
      assert.match(await last(h).innerText(), /You take the sponge/);
      assert.equal(await choice(h), 'Dip the sponge in the basin', 'what comes next is ready');
      await agrees(h, 'lcd');
      await key(h, 'ArrowLeft');
      assert.equal(await choice(h), 'Put the sponge on the desk');
      await key(h, 'Backspace');
      assert.equal(await choice(h), 'Dip the sponge in the basin', 'Back closes the choice first');
      assert.equal((await stateOf(h)).hands.right, 'Sponge');
      await key(h, 'Backspace');
      assert.equal((await stateOf(h)).hands.right, null, 'then puts down');
      await key(h, 'Backspace');
      assert.equal(await last(h).getAttribute('data-kind'), 'refused');
      assert.match(await last(h).innerText(), /hands are empty/);
      await agrees(h, 'lcd');
    });

    await check('two things in two hands: Back puts down the last one first', async () => {
      for (const thing of ['Brush', 'Towel']) {
        await dialTo(h, thing);
        await key(h, 'Enter');
      }
      assert.deepEqual((await stateOf(h)).hands, { left: 'Towel', right: 'Brush' });
      await agrees(h, 'lcd');
      await h.shot('lcd-two-hands');
      await key(h, 'Backspace');
      assert.deepEqual((await stateOf(h)).hands, { left: null, right: 'Brush' });
      await key(h, 'Backspace');
    });

    await check('by the mouse: the three buttons, the dial pressed, dragged and with the wheel; the keys stay free', async () => {
      await dialTo(h, 'Lamp');
      await click(h, 'do');
      assert.equal(is(await stateOf(h), 'Lamp is On'), false);
      await agrees(h, 'lcd');
      await click(h, 'do');
      assert.equal(is(await stateOf(h), 'Lamp is On'), true);
      await click(h, 'look');
      assert.match(await last(h).innerText(), /A desk lamp[\s\S]*It is lit/);
      await click(h, 'next');
      assert.equal(await target(h), 'Radio');
      await click(h, 'previous');
      assert.equal(await target(h), 'Lamp');
      await click(h, 'select');
      assert.equal(await choice(h), 'Look at the lamp');
      await click(h, 'back');
      assert.equal(await choice(h), 'Put the lamp out');
      const box = await h.page.locator('.part.dial').boundingBox();
      const [x, y] = [box.x + box.width / 2, box.y + 30];
      const bubbles = await h.page.locator('.log .bubble').count();
      await h.page.mouse.move(x, y);
      await h.page.mouse.down();
      await h.page.mouse.move(x, y + (box.height / 9) * 2 + 4, { steps: 6 });
      await h.page.mouse.up();
      await settled(h);
      assert.equal(await target(h), 'Sponge', 'two ridges on');
      assert.equal(await h.page.locator('.log .bubble').count(), bubbles, 'and it was no press');
      await h.page.mouse.wheel(0, -100);
      await h.page.waitForFunction(() => document.querySelector('[data-ui="lcd-dial"] [aria-selected="true"]').dataset.target === 'Radio');
      assert.equal(await h.page.evaluate(() => document.activeElement === document.body), true, 'no button keeps the keys');
    });

    await check('a button that was gone to with Tab is pressed by the keys once', async () => {
      await h.page.locator('[data-ui="lcd-do"]').focus();
      const before = (await stateOf(h)).turn;
      await key(h, 'Enter');
      await key(h, 'Space');
      assert.equal((await stateOf(h)).turn, before + 2);
      assert.equal(is(await stateOf(h), 'Radio is On'), false);
      await key(h, 'ArrowUp');
      assert.equal(await target(h), 'Lamp', 'the other keys go on');
      await h.page.evaluate(() => document.activeElement.blur());
    });

    await check('what goes by itself changes nothing that is being chosen or read', async () => {
      await dialTo(h, 'Gotchii');
      await key(h, 'ArrowLeft', 'ArrowLeft');
      const [chosen, said] = [await choice(h), await h.page.locator('.log').innerHTML()];
      await h.ttg((ttg) => ttg.link.control('pulse', 15));
      assert.deepEqual([await choice(h), await h.page.locator('.log').innerHTML()], [chosen, said]);
      await agrees(h, 'lcd');
    });

    await check('the pinhole: the page menu, by its key and by a click; the language, the vision, a new game', async () => {
      const menu = (id) => h.page.locator(`[data-menu="${id}"]`);
      await h.page.keyboard.press('o');
      assert.equal(await menu('show-lcd').getAttribute('aria-pressed'), 'true');
      assert.equal((await menu('show-lcd').innerText()).includes('coming'), false);
      await h.page.keyboard.press('o');
      await h.page.locator('[data-ui="page-menu-open"]').click();
      await h.shot('lcd-menu');
      const look = () => h.page.evaluate(() => [getComputedStyle(document.querySelector('.lcd-view')).getPropertyValue('--red'), [...document.querySelector('canvas.dots').getContext('2d').getImageData(0, 0, 40, 40).data].join()].join('|'));
      const was = await look();
      await menu('vision-full').click();
      assert.notEqual((await look()).split('|')[0], was.split('|')[0]);
      await menu('lang-fr').click();
      assert.equal(await h.page.locator('.well.do .label').innerText().then((text) => text.toLowerCase()), 'faire');
      assert.match(await h.page.locator('.log').innerText(), /Le bureau de Toma/);
      await menu('done').click();
      await h.shot('lcd-full-colour-fr');
      await h.page.keyboard.press('v');
      await h.page.keyboard.press('l');
      assert.equal(await h.ttg((ttg) => ttg.link.state.lang), 'en');
      await h.page.evaluate(() => window.__ttg.page.set('vision', 'toma'));
      await h.page.keyboard.press('o');
      await menu('reset').click();
      await menu('reset').click();
      assert.equal(await menu('reset').isVisible(), false);
      assert.equal(await h.page.locator('.log .bubble').count(), 1, 'told from the start');
      await agrees(h, 'lcd');
    });

    await check('a story by its keys to the half, a reload, taken away and put back, and to its end', async () => {
      await h.ttg((ttg) => ttg.link.control('open', 'visitor'));
      const half = 11;
      await drive(h, 'lcd', VISITOR, { to: 4 });
      assert.equal(await h.page.locator('[data-ui="lcd-note"]').isVisible(), true);
      await h.shot('lcd-story');
      const said = await h.page.evaluate(() => [...document.querySelectorAll('.log .bubble')].length);
      assert(said >= 4, 'the last four stay');
      await drive(h, 'lcd', VISITOR, { from: 4, to: half });
      assert.equal(await h.page.locator('[data-beat="Scrubbed"]').getAttribute('aria-checked'), 'true');
      const was = (await stateOf(h)).facts;
      await h.page.reload();
      await h.ready();
      assert.deepEqual((await stateOf(h)).facts, was);
      await h.ttg(async (ttg) => {
        const root = document.querySelector('#root');
        ttg.views[0].unmount();
        if (root.childElementCount) throw new Error('something is left');
        const { mount } = await import('/src/views/lcd/index.js');
        ttg.views[0] = await mount({ root, link: ttg.link, page: ttg.page });
      });
      await drive(h, 'lcd', VISITOR, { from: half, to: VISITOR.steps.length - 1 });
      assert.deepEqual(await h.page.locator('.log .bubble').evaluateAll((all) => all.map((node) => node.dataset.kind)).then((kinds) => kinds.slice(-1)), ['told']);
      assert.equal(await h.page.locator('.note .over').isVisible(), true);
      await h.shot('lcd-story-over');
      assert.deepEqual(await layout(h, 36), []);
      const end = await drive(h, 'lcd', VISITOR, { from: VISITOR.steps.length - 1 });
      assert.equal(end.act.phase, 'open');
      assert.equal(await h.page.locator('[data-ui="lcd-note"]').isVisible(), false);
    });
  } finally {
    await h.close();
  }
}

// ─── A phone, with fingers, in French ───
{
  const h = await launch({ view: 'lcd', query: 'fast=1&fresh=1&lang=fr&story=visitor', size: [390, 844], phone: true });
  try {
    await check('a phone, in French: the whole story with a finger', async () => {
      assert.deepEqual(await layout(h, 32), []);
      assert.equal(await h.page.evaluate(() => document.querySelector('canvas.dots').getBoundingClientRect().width), 288);
      await h.page.locator('[data-ui="lcd-next"]').tap();
      await h.page.locator('[data-ui="lcd-previous"]').tap();
      await drive(h, 'lcd', VISITOR, { touch: true, to: 5 });
      assert.deepEqual(await layout(h, 32), []);
      await h.shot('lcd-phone');
      const said = await h.page.locator('.log .bubble:not(.old)').evaluateAll((all) => all.map((node) => node.getBoundingClientRect().top));
      assert(said.every((top) => top > 30), `what was said last can be read: ${said}`);
      const fold = h.page.locator('[data-ui="lcd-note-fold"]');
      assert.equal(await h.page.locator('.note li > :last-child').first().isVisible(), false);
      await fold.tap();
      assert.equal(await h.page.locator('.note li > :last-child').first().isVisible(), true);
      await h.shot('lcd-phone-note');
      await fold.tap();
      await drive(h, 'lcd', VISITOR, { touch: true, from: 5, to: VISITOR.steps.length - 2 });
      await h.shot('lcd-phone-over');
      assert.deepEqual(await layout(h, 32), []);
      await drive(h, 'lcd', VISITOR, { touch: true, from: VISITOR.steps.length - 2 });
    });
  } finally {
    await h.close();
  }
}

// ─── With its movements and its sounds ───
{
  const h = await launch({ view: 'lcd', query: 'fresh=1&story=visitor&mute=0' });
  try {
    await check('its sounds are asked for: each control, each kind of bubble, and Gotchii; none when it is muted', async () => {
      await h.page.evaluate(() => {
        window.__heard = [];
        // A frequency that was only asked for cannot be read back yet.
        const { setValueAtTime } = AudioParam.prototype;
        let asked = 0;
        AudioParam.prototype.setValueAtTime = function set(value, at) {
          if (value > 20) asked = Math.round(value);
          return setValueAtTime.call(this, value, at);
        };
        for (const [Kind, name] of [[OscillatorNode, 'tone'], [AudioBufferSourceNode, 'noise']]) {
          const { start } = Kind.prototype;
          Kind.prototype.start = function begin(...args) {
            window.__heard.push(name === 'tone' ? `${this.type} ${asked}` : 'noise');
            return start.apply(this, args);
          };
        }
      });
      const heard = async (fn) => {
        await h.page.evaluate(() => (window.__heard.length = 0));
        await fn();
        await settled(h);
        await h.page.waitForTimeout(500);
        return h.page.evaluate(() => [...window.__heard]);
      };
      const all = {
        dial: await heard(() => h.page.keyboard.press('ArrowDown')),
        select: await heard(() => h.page.keyboard.press('ArrowLeft')),
        back: await heard(() => h.page.keyboard.press('Backspace')),
        look: await heard(() => h.page.keyboard.press('Space')),
        refused: await heard(() => h.page.keyboard.press('Backspace')),
        line: await heard(() => h.page.locator('.offer').first().click()),
      };
      for (const [name, sounds] of Object.entries(all)) assert(sounds.length, `${name} is silent`);
      assert(new Set(Object.values(all).map(String)).size === Object.keys(all).length, 'each has a sound of its own');
      assert(all.line.filter((each) => each.startsWith('square')).length >= 10, 'Toma has a voice');
      await dialTo(h, 'Gotchii');
      const poked = await heard(async () => {
        while ((await choice(h)) !== 'Poke Gotchii') await h.page.keyboard.press('ArrowLeft');
        await h.page.keyboard.press('Enter');
      });
      assert(poked.some((each) => each.startsWith('sawtooth')), 'he squeaks');
      await h.page.evaluate(() => window.__ttg.page.set('mute', true));
      assert.deepEqual(await heard(() => h.page.keyboard.press('ArrowDown')), []);
    });

    await check('nobody waits: a deed is shown while it is done, and the next press goes on at once', async () => {
      await dialTo(h, 'Sponge');
      await h.page.keyboard.press('Enter');
      await h.page.keyboard.press('Enter');
      await h.page.waitForFunction(() => window.__ttg.link.state.facts.some((fact) => fact === 'Sponge is Wet.'));
      await dialTo(h, 'Gotchii');
      await key(h, 'ArrowUp', 'ArrowDown');
      assert.equal(await choice(h), 'Wash Gotchii');
      const picture = () => h.page.evaluate(() => document.querySelector('canvas.dots').toDataURL());
      await h.page.keyboard.press('Enter');
      await h.page.waitForTimeout(350);
      const one = await picture();
      await h.shot('lcd-washing');
      await h.page.waitForTimeout(150);
      assert.notEqual(await picture(), one);
      await settled(h);
      await agrees(h, 'lcd');
      assert.equal(await h.page.locator('.log .bubble.told').count() > 0, true);
    });
  } finally {
    await h.close();
  }
}

// ─── Beside another view, and what the site serves ───
for (const [size, phone] of [[[1280, 800], false], [[390, 844], true]]) {
  const h = await launch({ view: 'told,lcd', query: 'fast=1&fresh=1&story=visitor', size, phone });
  try {
    await check(`beside the told view at ${size.join('x')}: driven by either, both show it`, async () => {
      await drive(h, 'told', VISITOR, { touch: phone, others: ['lcd'], to: 3 });
      await drive(h, 'lcd', VISITOR, { touch: phone, others: ['told'], from: 3, to: 6 });
      await h.shot(`lcd-pane-${size[0]}`);
      const frame = h.page.frames().find((each) => each.url().includes('view=lcd'));
      assert.deepEqual(await layout({ page: frame }, 20), []);
    });
  } finally {
    await h.close();
  }
}
const site = serveSite();
try {
  const h = await launch({ view: 'lcd', query: 'fast=1&fresh=1&story=visitor', url: site.url });
  try {
    await check('a build: played without three.js', async () => {
      const asked = [];
      h.page.on('response', (response) => asked.push(response));
      await h.page.reload({ waitUntil: 'networkidle' });
      await h.ready();
      await drive(h, 'lcd', VISITOR, { to: 4 });
      const scripts = await Promise.all(asked.filter((response) => /\.js(\?|$)/.test(response.url()) && response.status() === 200).map((response) => response.text()));
      assert(scripts.length > 0);
      assert.equal(scripts.some((body) => /WebGLRenderer|THREE\.|webgl2/.test(body)), false);
      return `${scripts.length} scripts, ${Math.round(scripts.reduce((sum, body) => sum + body.length, 0) / 1024)} kB`;
    });
  } finally {
    await h.close();
  }
} finally {
  site.close();
}
console.log('view lcd ok');
