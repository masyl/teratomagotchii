#!/usr/bin/env node
/** Checks of package hud (ARCHITECTURE §11), with vision real and all else stubs. → shots/hud-*.png */
import assert from 'node:assert/strict';
import { STRINGS } from '../src/i18n/strings.js';
import { launch } from './lib/harness.mjs';

const ONLY = ['vision', 'hud'];

// --- The strings table ---
const keys = Object.keys(STRINGS.en);
assert.deepEqual(Object.keys(STRINGS.fr).sort(), [...keys].sort(), 'both languages have the same keys');
for (const key of keys) {
  const holes = (lang) => (STRINGS[lang][key].match(/\{\w+\}/g) ?? []).sort();
  assert.deepEqual(holes('fr'), holes('en'), `placeholders of ${key}`);
}
const families = [...new Set(keys.map((key) => key.split('.')[0]))].join('|');
const RAW_KEY = new RegExp(`\\b(${families})\\.[a-z]`);

/** Launch, run, close; a missing text (a page warning) fails too. */
async function run(options, body) {
  const h = await launch({ only: ONLY, ...options });
  h.page.on('console', (msg) => msg.text().includes('no text for') && h.errors.push(msg.text()));
  const ui = (name) => h.page.locator(`[data-ui="${name}"]`);
  try {
    await body(h, ui);
  } finally {
    await h.close();
  }
}

/** Every text of the HUD, shown or spoken, by control. */
const texts = (h) =>
  h.game(() => {
    const out = [];
    const walk = document.createTreeWalker(document.querySelector('#hud'), NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (n.nodeType === Node.TEXT_NODE) out.push(n.data);
      else for (const name of ['title', 'aria-label']) if (n.hasAttribute(name)) out.push(n.getAttribute(name));
    }
    return out.filter((s) => s.trim());
  });
const noRawKey = (list) => assert.deepEqual(list.filter((s) => RAW_KEY.test(s) || /\{\w+\}/.test(s)), []);
const sees = (list, lang, ...wanted) => {
  for (const key of wanted) assert(list.includes(STRINGS[lang][key]), `${lang} shows ${key}`);
};
const overflows = (h) =>
  h.game(() =>
    [...document.querySelectorAll('#hud button, #hud .name, #hud output, #hud .side span, #hud .lock')]
      .filter((n) => n.offsetParent && (n.scrollWidth > n.clientWidth + 1 || n.getBoundingClientRect().right > innerWidth + 1 || n.getBoundingClientRect().left < -1))
      .map((n) => n.textContent),
  );

await run({}, async (h, ui) => {
  await h.shot('hud-en');
  const canvasAt = (x, y) => h.game((_, p) => document.elementFromPoint(...p)?.id, [x, y]);

  // Nothing but the controls takes the pointer.
  for (const [x, y] of [[640, 400], [640, 30], [200, 90], [640, 760], [1200, 400]]) assert.equal(await canvasAt(x, y), 'view', `canvas at ${x},${y}`);

  // Mode buttons.
  for (const mode of ['left', 'both', 'right']) {
    await ui(`mode-${mode}`).click();
    assert.equal(await h.game((game) => game.controls.mode), mode);
    assert.equal(await ui(`mode-${mode}`).getAttribute('aria-pressed'), 'true');
    assert.equal(await h.page.locator('.modes [aria-pressed="true"]').count(), 1);
  }
  assert.equal(await h.game(() => document.activeElement === document.body), true, 'a click leaves no focus');

  // Forced: locked look and text.
  await h.game((game) => game.controls.forceMode('both', 'grab:basin'));
  assert.equal(await ui('mode-both').getAttribute('aria-pressed'), 'true');
  assert(await ui('mode-left').isDisabled());
  assert.equal((await ui('forced').textContent()).trim(), 'Locked while you hold the basin of water');
  await h.shot('hud-forced');
  await h.game((game) => game.i18n.setLang('fr'));
  assert.equal((await ui('forced').textContent()).trim(), 'Verrouillé tant que tu tiens la bassine d’eau');
  await h.game((game) => (game.i18n.setLang('en'), game.controls.forceMode('left', 'mind')));
  assert.equal((await ui('forced').textContent()).trim(), 'Locked');
  await h.game((game) => game.controls.forceMode(null));
  assert(await ui('forced').isHidden());
  assert(await ui('mode-left').isEnabled());

  // Vision and language, by button and by key.
  await ui('vision').click();
  assert.equal(await h.game((game) => game.vision.mode), 'full');
  await h.page.keyboard.press('v');
  assert.equal(await h.game((game) => game.vision.mode), 'protan');
  assert((await ui('vision').textContent()).includes(STRINGS.en['vision.protan']));
  await ui('lang').click();
  assert.equal(await h.game((game) => game.i18n.lang), 'fr');
  await h.page.keyboard.press('l');
  assert.equal(await h.game((game) => game.i18n.lang), 'en');
  await h.page.keyboard.press('Meta+v');
  assert.equal(await h.game((game) => game.vision.mode), 'protan', 'a shortcut of the browser is not ours');
  await h.game((game) => game.vision.set('toma'));

  // The action button: only while something held has an action.
  assert(await ui('action').isHidden());
  await h.game((game) => game.debug.click('sponge'));
  assert.equal(await h.game((game) => game.state().controls.holding.left ?? game.state().controls.holding.right), 'sponge');
  await h.shot('hud-action');
  await ui('action').click();
  assert.equal(await h.game((game) => game.objects.calls.sponge.onAction), 1);
  assert.equal(await h.game((game) => game.state().controls.holding.left ?? game.state().controls.holding.right), 'sponge', 'the click did not reach the scene');
  await h.game((game) => game.controls.drop('all'));
  assert(await ui('action').isHidden());
  // The stub cannot hold Gotchii: stand in for a two-hand hold.
  const labels = await h.game((game) => {
    const { holding } = game.controls;
    const button = document.querySelector('[data-ui="action"]');
    game.controls.holding = () => game.interactables.get('gotchii');
    const read = () => (game.hud.refresh(), button.textContent);
    const out = [read()];
    game.gotchii.flip();
    out.push(read());
    game.gotchii.flip();
    game.controls.holding = holding;
    game.hud.refresh();
    return out;
  });
  assert.deepEqual(labels, [STRINGS.en['action.flip'], STRINGS.en['action.unflip']]);

  // The panel, by key.
  assert(await ui('debug').isHidden());
  await h.page.keyboard.press('h');
  assert(await ui('debug').isVisible());
  assert.equal(await h.game((game) => game.hud.debugOpen), true);
  await ui('debug-close').click();
  assert(await ui('debug').isHidden());
  assert.equal(await h.game((game) => game.hud.debugOpen), false);
  assert.equal(await h.game(() => 'hud' in JSON.parse(localStorage.getItem('ttg:settings'))), false);
});

await run({ query: 'hud=1' }, async (h, ui) => {
  assert(await ui('debug').isVisible());
  await h.game((game) => game.gotchii.setCare({ hunger: 0.35, dirt: 0.6, tangle: 0.2, fatigue: 0.45, wet: 0.15 }));
  await h.shot('hud-debug-en');
  assert.deepEqual(await overflows(h), []);

  // Sliders: a real press on the track, then a drag.
  const box = await ui('care-dirt').boundingBox();
  const y = box.y + box.height / 2;
  await h.page.mouse.move(box.x + box.width * 0.25, y);
  await h.page.mouse.down();
  const dirt = () => h.game((game) => game.gotchii.care.dirt);
  assert(Math.abs((await dirt()) - 0.25) < 0.1, `pressed at 25 %: ${await dirt()}`);
  await h.page.mouse.move(box.x + box.width * 0.75, y, { steps: 5 });
  assert(Math.abs((await dirt()) - 0.75) < 0.1, `dragged to 75 %: ${await dirt()}`);
  await h.page.mouse.up();
  await h.game((game) => game.gotchii.setCare({ dirt: 0.1 }));
  await h.game((game) => game.hud.update(0));
  assert.equal(await ui('care-dirt').inputValue(), '0.1', 'the slider follows the state after a drag');
  assert(await ui('care-grossness').isDisabled());
  await ui('care-wet').fill('0.5');
  assert.equal(await h.game((game) => game.gotchii.wet), 0.5);

  // Time.
  const before = await h.game((game) => ({ ...game.gotchii.care }));
  await ui('skip-5m').click();
  const after = await h.game((game) => ({ ...game.gotchii.care }));
  for (const state of Object.keys(before)) assert(after[state] > before[state], `+5 min raises ${state}`);
  await ui('skip-1m').click();
  await ui('speed-10').click();
  assert.equal(await h.game((game) => game.gotchii.timeScale), 10);
  await ui('flip').click();
  assert.equal(await h.game((game) => game.gotchii.flipped), true);
  assert.equal(await ui('flip').textContent(), STRINGS.en['action.unflip']);
  await h.game((game) => game.interactables.get('sponge').object3D.position.set(10, 2, 10));
  await ui('reset').click();
  assert.deepEqual(await h.game((game) => [...Object.values(game.gotchii.care), game.gotchii.wet]), [0, 0, 0, 0, 0]);
  assert.equal(await h.game((game) => game.interactables.get('sponge').object3D.position.x), -28);

  // Pixels.
  const sizes = await h.game((game) => game.pipeline.sizes);
  await ui('pixel-hand').fill('6');
  await ui('pixel-scene').fill('2');
  assert.deepEqual(await h.game((game) => game.pipeline.pixel), { hand: 6, sceneFactor: 2 });
  const next = await h.game((game) => game.pipeline.sizes);
  assert(next.hand[0] < sizes.hand[0], `${JSON.stringify(sizes)} → ${JSON.stringify(next)}`);
  assert.notDeepEqual(next.scene, sizes.scene);

  // Hands, vision, looks, language.
  await ui('debug-mode-left').click();
  assert.equal(await h.game((game) => game.controls.mode), 'left');
  await h.game((game) => game.controls.setSource('left', game.controls.sources.idle()));
  await h.game((game) => game.hud.update(0));
  assert((await ui('side-left').textContent()).includes(STRINGS.en['source.idle']));
  await ui('vision-mono').click();
  assert.equal(await h.game((game) => game.vision.mode), 'mono');
  await h.game((game) => {
    window.looks = [];
    game.scenes.look = (name) => (window.looks.push(name), Promise.resolve());
  });
  for (const look of ['left', 'right', 'front']) await ui(`look-${look}`).click();
  assert.deepEqual(await h.game(() => window.looks), ['left', 'right', 'front']);
  await ui('lang-fr').click();
  assert.equal(await h.game((game) => game.i18n.lang), 'fr');
});

await run({ query: 'lang=fr&hud=1' }, async (h) => {
  await h.game((game) => game.gotchii.setCare({ hunger: 0.35, dirt: 0.6, tangle: 0.2, fatigue: 0.45, wet: 0.15 }));
  await h.shot('hud-debug-fr');
  await h.game(() => (document.querySelector('#hud .scroll').scrollTop = 1e6));
  await h.shot('hud-debug-fr-end');
  assert.deepEqual(await overflows(h), []);
  const fr = await texts(h);
  noRawKey(fr);
  sees(fr, 'fr', 'mode.left', 'vision.toma', 'debug.title', 'care.tangle', 'debug.reset', 'debug.pixel.hand', 'action.flip');
  await h.game((game) => game.i18n.setLang('en'));
  const en = await texts(h);
  noRawKey(en);
  sees(en, 'en', 'mode.left', 'vision.toma', 'debug.title', 'care.tangle', 'debug.reset', 'debug.pixel.hand', 'action.flip');
  // Every text that has a translation changed.
  assert.equal(en.length, fr.length);
  const same = en.filter((s, i) => s === fr[i]);
  const translated = new Set(keys.filter((key) => STRINGS.en[key] !== STRINGS.fr[key]).map((key) => STRINGS.fr[key]));
  assert.deepEqual(same.filter((s) => translated.has(s)), []);
  console.log('the same in both languages:', [...new Set(same)].join(' | '));
  await h.game((game) => (game.i18n.setLang('fr'), game.hud.setDebug(false)));
  await h.shot('hud-fr');
});

await run({ size: [390, 844], query: 'lang=fr' }, async (h, ui) => {
  await h.game((game) => game.debug.click('sponge'));
  await h.shot('hud-mobile');
  assert.deepEqual(await overflows(h), []);
  for (const name of ['mode-left', 'mode-right', 'mode-both', 'vision', 'lang', 'action']) {
    const { width, height } = await ui(name).boundingBox();
    assert(width >= 40 && height >= 40, `${name} is a finger wide: ${width}×${height}`);
  }
  await h.game((game) => (game.controls.drop('all'), game.controls.forceMode('both', 'grab:basin'), game.hud.setDebug(true)));
  await h.shot('hud-mobile-debug');
  assert.deepEqual(await overflows(h), []);
});
console.log('check-hud ok');
