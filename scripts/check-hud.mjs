#!/usr/bin/env bun
/** Checks of package hud (ARCHITECTURE §11), with vision real and all else stubs. → shots/hud-*.png */
import assert from 'node:assert/strict';
import { STRINGS } from '../src/i18n/strings.js';
import { launch } from './lib/harness.mjs';
import { pressBar } from './lib/bar.mjs';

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
  for (const [x, y] of [[640, 400], [480, 30], [200, 90], [640, 760], [1200, 400]]) assert.equal(await canvasAt(x, y), 'view', `canvas at ${x},${y}`);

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

  // Pixels: the button shows the size, goes around the six, and so does P.
  assert((await ui('density').textContent()).includes('3 px'));
  const seen = [];
  for (let i = 0; i < 6; i++) {
    if (i % 2) await h.page.keyboard.press('p');
    else await ui('density').click();
    seen.push([await h.game((game) => game.pipeline.pixel.size), parseInt(await ui('density').textContent(), 10)]);
  }
  assert.deepEqual(seen, [4, 6, 9, 1, 2, 3].map((n) => [n, n]));

  // Forearms: on at the start, by the button and by B.
  const arms = () => h.game((game) => [game.handLook.forearms, game.state().forearms, JSON.parse(localStorage.getItem('ttg:settings')).forearms, document.activeElement === document.body]);
  assert.equal(await h.game((game) => game.handLook.forearms), true);
  assert.equal(await ui('forearms').getAttribute('title'), 'Forearms: shown (B)');
  await ui('forearms').click();
  assert.deepEqual(await arms(), [false, false, false, true]);
  assert.equal(await ui('forearms').getAttribute('title'), 'Forearms: hidden (B)');
  await h.page.keyboard.press('b');
  assert.deepEqual(await arms(), [true, true, true, true]);
  await h.page.keyboard.press('Control+b');
  assert.equal(await h.game((game) => game.handLook.forearms), true);

  // Sound: five toggles that mix, and a volume.
  await h.game((game) => {
    window.said = [];
    for (const name of ['sound', 'skin']) game.events.on(name, (p) => window.said.push({ name, ...p }));
  });
  assert(await ui('sound-menu').isHidden());
  await ui('sound').click();
  assert(await ui('sound-menu').isVisible());
  assert.deepEqual(await ui('sound-menu').locator('button').allTextContents(), ['Rain', 'Storm', 'Birds chirping', 'Muffled TV in the background', 'Soft fan noise', 'Radio', 'Smooth jazz', 'Sound effects', 'Footsteps in the house']);
  await ui('sound-fan').click();
  await ui('sound-rain').click();
  assert.deepEqual(await h.game((game) => game.state().sound.active), ['rain', 'fan']);
  assert.equal(await ui('sound-rain').getAttribute('aria-pressed'), 'true');
  assert.equal(await ui('sound').getAttribute('title'), 'Sound: Rain, Soft fan noise, Sound effects, Footsteps in the house');
  assert.equal(await ui('sound-effects').getAttribute('aria-pressed'), 'true');
  await ui('sound-effects').click();
  assert.deepEqual(await h.game((game) => [game.state().sound.effects, JSON.parse(localStorage.getItem('ttg:settings')).effects, window.said.at(-1).effects]), [false, false, false]);
  assert.equal(await ui('sound').getAttribute('title'), 'Sound: Rain, Soft fan noise, Footsteps in the house');
  await ui('sound-footsteps').click();
  assert.deepEqual(await h.game((game) => [game.state().sound.footsteps, JSON.parse(localStorage.getItem('ttg:settings')).footsteps, window.said.at(-1).footsteps]), [false, false, false]);
  assert.equal(await ui('sound').getAttribute('title'), 'Sound: Rain, Soft fan noise');
  await ui('sound-radio').click();
  assert.equal(await h.game((game) => game.state().radio.on), true);
  assert.equal(await ui('sound').getAttribute('title'), 'Sound: Rain, Soft fan noise, Radio');
  for (const [id, name] of [['rock', 'Rock'], ['bossa', 'Bossa nova'], ['funk', 'Funk'], ['lofi', 'Lo-fi hip hop'], ['jazz', 'Smooth jazz']]) {
    await ui('sound-station').click();
    assert.deepEqual([await h.game((game) => { const { on, station } = game.state().radio; return { on, station }; }), await ui('sound-station').textContent(), await ui('sound-station').getAttribute('title')], [{ on: true, station: id }, name, `Next station after ${name}`]);
  }
  await ui('sound-radio').click();
  assert.equal(await h.game((game) => game.state().radio.on), false);
  await ui('sound-effects').click();
  await ui('sound-footsteps').click();
  await h.shot('hud-sound');
  const track = await ui('sound-volume').boundingBox();
  await h.page.mouse.click(track.x + track.width * 0.25, track.y + track.height / 2);
  assert(Math.abs((await h.game((game) => game.sound.volume)) - 0.25) < 0.05);
  assert.equal(await h.game(() => document.activeElement === document.body), true, 'the slider leaves no focus');
  assert.equal(await h.game(() => window.said.at(-1).name), 'sound');

  // Skin: one popover at a time, presets and any colour.
  await ui('skin').click();
  assert(await ui('sound-menu').isHidden());
  assert(await ui('skin-menu').isVisible());
  for (const id of ['porcelain', 'sand', 'honey', 'chestnut', 'umber', 'ebony', 'pink', 'beige']) {
    await ui(`skin-${id}`).click();
    assert.equal(await h.game((game) => game.state().skin.tone), id);
    assert.equal(await ui(`skin-${id}`).getAttribute('aria-pressed'), 'true');
  }
  await h.shot('hud-skin');
  await ui('skin-custom').click();
  assert.equal(await h.game(() => document.activeElement.dataset.ui), 'skin-custom', 'the picker keeps its input focused');
  await ui('skin-custom').fill('#3366cc');
  assert.deepEqual(await h.game((game) => game.state().skin), { tone: 'custom', hex: '#3366cc' });
  assert.equal(await h.game(() => document.activeElement === document.body), true, 'the picker leaves no focus');
  assert.equal(await h.game(() => getComputedStyle(document.querySelector('[data-ui="skin"] .chip')).backgroundColor), 'rgb(51, 102, 204)');
  assert.deepEqual(await h.game(() => Object.keys(window.said.at(-1).shades)), ['base', 'light', 'dark', 'deep']);
  await h.game((game) => (game.skin.set('#12'), game.skin.set('nope')));
  assert.equal(await h.game((game) => game.skin.hex), '#3366cc', 'an invalid colour is ignored');
  // Each preset has four distinct shades, from light to deep.
  const luma = await h.game((game) =>
    game.skin.tones.map(({ id }) => {
      game.skin.set(id);
      const { light, base, dark, deep } = game.skin.shades;
      return [light, base, dark, deep].map((hex) => [0.2126, 0.7152, 0.0722].reduce((sum, k, i) => sum + k * parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16), 0));
    }),
  );
  for (const steps of luma) for (let i = 1; i < 4; i++) assert(steps[i] < steps[i - 1] - 5, JSON.stringify(steps));
  await h.game((game) => game.skin.set('beige'));
  await h.page.keyboard.press('Escape'); // the browser's own colour picker first, when it is open
  if (await ui('skin-menu').isVisible()) await h.page.keyboard.press('Escape');
  assert(await ui('skin-menu').isHidden());
  await ui('sound').click();
  await h.game((game) => {
    window.presses = 0;
    game.events.on('pointerdown', () => window.presses++);
  });
  await h.page.mouse.click(640, 700);
  assert.equal(await h.game(() => window.presses), 0, 'the press that closes it does not reach the scene');
  assert(await ui('sound-menu').isHidden(), 'a press elsewhere closes it');
  await h.game((game) => (game.sound.set('rain', false), game.sound.set('fan', false)));

  // Rendering: the renderers, the six sizes, and the switches that only the stable renderer has.
  await ui('render').click();
  assert.deepEqual(await ui('render-menu').locator('button').allTextContents(), ['', 'Classic', 'Stable', '1 px', '2 px', '3 px', '4 px', '6 px', '9 px', 'Forearms', 'Dither on things and hands', 'Fine light tones', 'Texel shading', 'Closer for close work']);
  assert.equal(await ui('render').getAttribute('title'), 'Rendering: Stable, 3 px');
  await h.shot('hud-render');
  const kept = () => h.game(() => JSON.parse(localStorage.getItem('ttg:settings')));
  await ui('render-dither').click();
  await ui('render-close').click();
  assert(await ui('render-menu').isHidden(), 'its heading closes it');
  await ui('render').click();
  await ui('render-density-3').click();
  await ui('render-classic').click();
  assert.deepEqual([(await kept()).dither, (await kept()).density, (await kept()).renderer], [false, 2, 'classic']);
  assert.equal(await ui('render').getAttribute('title'), 'Rendering: Classic, 4 px');
  for (const id of ['dither', 'fine', 'texels']) assert(await ui(`render-${id}`).isDisabled(), id);
  await h.game((game) => (game.pipeline.setRenderer('stable'), game.pipeline.stable.set('dither', true), game.pipeline.setDensity(1)));
  assert.equal(await ui('render-dither').getAttribute('aria-pressed'), 'true');
  assert(await ui('render-dither').isEnabled());
  await h.page.keyboard.press('Escape');
  assert(await ui('render-menu').isHidden());

  // Reset: by the button and by R; a choice acts, closes the menu and leaves no focus.
  await ui('reset').click();
  assert.deepEqual(await ui('reset-menu').locator('button').allTextContents(), ['Gotchii', 'Scene']);
  assert.equal(await ui('reset-scene').getAttribute('title'), 'Scene: The objects of this place, the lights, the temperature and the sounds as at the start, and this device’s time');
  await h.shot('hud-reset');
  await h.game((game) => {
    window.resets = [];
    for (const id of ['gotchii', 'scene']) {
      const run = game.reset[id];
      game.reset[id] = () => (window.resets.push(id), run());
    }
    game.gotchii.setCare({ dirt: 0.5 });
    game.scenes.setLamp(false);
    game.sound.set('fan', true);
  });
  const left = () => h.game((game) => [game.gotchii.care.dirt > 0.4, game.scenes.lampOn, game.sound.active.length, game.hud.menu, document.activeElement === document.body]);
  await ui('reset-scene').click();
  assert.deepEqual(await left(), [true, true, 0, null, true]);
  await h.page.keyboard.press('r');
  assert(await ui('reset-menu').isVisible());
  await ui('reset-gotchii').click();
  assert.deepEqual(await left(), [false, true, 0, null, true]);
  await h.page.keyboard.press('r');
  await h.page.keyboard.press('r');
  assert(await ui('reset-menu').isHidden(), 'R closes it again');
  assert.deepEqual(await h.game(() => window.resets), ['scene', 'gotchii']);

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
  await ui('flip').click();
  assert.equal(await h.game((game) => game.gotchii.flipped), true);
  assert.equal(await ui('flip').textContent(), STRINGS.en['action.unflip']);
  await h.game((game) => game.interactables.get('sponge').object3D.position.set(10, 2, 10));
  // The version, and the switch of auto-update.
  assert.equal(await ui('version').textContent(), 'dev');
  await ui('auto-update').click();
  assert.equal(await h.game((game) => (game.hud.refresh(), game.updater.on)), false);
  assert.equal(await ui('auto-update').getAttribute('aria-pressed'), 'false');
  await ui('auto-update').click();
  assert.equal(await h.game((game) => game.updater.on && document.activeElement === document.body), true);
  await ui('debug-reset').click();
  assert.deepEqual(await h.game((game) => [...Object.values(game.gotchii.care), game.gotchii.wet]), [0, 0, 0, 0, 0]);
  assert.equal(await h.game((game) => game.interactables.get('sponge').object3D.position.x), -28);

  // Pixels.
  for (const [step, size] of [2, 3, 4, 6, 9, 1].entries()) {
    await ui(`density-${step + 1}`).click();
    assert.equal(await ui(`density-${step + 1}`).getAttribute('aria-pressed'), 'true');
    const s = await h.game((game) => ({ pixel: game.state().pixel, sizes: game.pipeline.sizes }));
    assert.deepEqual(s.pixel, { step, size });
    assert.deepEqual(s.sizes.hand, [Math.floor(1280 / size), Math.floor(800 / size)]);
    assert.deepEqual(s.sizes.scene, s.sizes.hand);
  }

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
  sees(fr, 'fr', 'mode.left', 'vision.toma', 'debug.title', 'care.tangle', 'debug.reset', 'pixel.label', 'render.texels', 'sound.storm', 'reset.label', 'reset.scene', 'update.auto', 'action.flip');
  await h.game((game) => game.i18n.setLang('en'));
  const en = await texts(h);
  noRawKey(en);
  sees(en, 'en', 'mode.left', 'vision.toma', 'debug.title', 'care.tangle', 'debug.reset', 'pixel.label', 'sound.storm', 'action.flip');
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
  // One row at the top: the hand that is on, and a drawer with the rest; the other hands unfold.
  assert.deepEqual(await h.game(() => [...document.querySelectorAll('#hud .bar button')].filter((node) => node.checkVisibility()).map((node) => node.dataset.ui)), ['mode-right', 'tools']);
  await h.game((game) => game.controls.drop('all'));
  await ui('mode-right').click();
  assert.equal(await h.game((game) => game.controls.mode), 'right', 'the first press only unfolds them');
  for (const name of ['mode-left', 'mode-right', 'mode-both']) {
    const { width, height } = await ui(name).boundingBox();
    assert(width >= 40 && height >= 40, `${name} is a finger wide: ${width}×${height}`);
  }
  await h.shot('hud-mobile-hands');
  await ui('mode-left').click();
  assert.deepEqual([await h.game((game) => game.controls.mode), await ui('mode-left').isVisible(), await ui('mode-both').isVisible()], ['left', true, false]);
  await pressBar(h.page, 'mode-right');
  assert.equal(await h.game((game) => game.controls.mode), 'right');
  await h.game((game) => game.debug.click('sponge'));
  assert.equal(await ui('tools').getAttribute('title'), 'Plus');
  await ui('tools').click();
  await h.shot('hud-mobile-drawer');
  assert.deepEqual(await overflows(h), []);
  for (const name of ['mode-right', 'tools', 'vision', 'lang', 'time', 'density', 'forearms', 'sound', 'skin', 'render', 'reset', 'action', 'hair']) {
    const { width, height } = await ui(name).boundingBox();
    assert(width >= 40 && height >= 40, `${name} is a finger wide: ${width}×${height}`);
  }
  // The button, Escape and a press on the scene shut the drawer, and that press takes nothing.
  await ui('tools').click();
  assert(await ui('sound').isHidden());
  await ui('tools').click();
  await h.page.keyboard.press('Escape');
  assert(await ui('sound').isHidden());
  await ui('tools').click();
  await h.game((game) => ((window.presses = 0), game.events.on('pointerdown', () => window.presses++), null));
  await h.page.mouse.click(195, 760);
  assert.deepEqual([await ui('sound').isHidden(), await h.game(() => window.presses)], [true, 0]);
  await h.page.keyboard.press('r');
  assert(await ui('reset-menu').isVisible(), 'R opens the drawer too');
  await h.page.keyboard.press('r');
  assert(await ui('sound').isHidden());
  await ui('tools').click();
  for (const id of ['time', 'sound', 'skin', 'render', 'reset', 'hair']) {
    await ui(id).click();
    await h.shot(`hud-mobile-${id}`);
    assert.deepEqual(await overflows(h), []);
    const box = await ui(`${id}-menu`).boundingBox();
    assert(box.x >= 0 && box.x + box.width <= 390 && box.y + box.height <= 844, JSON.stringify(box));
  }
  await h.page.keyboard.press('Escape');
  await h.game((game) => (game.controls.drop('all'), game.controls.forceMode('both', 'grab:basin'), game.hud.setDebug(true)));
  const [lock, tool] = [await ui('forced').boundingBox(), await ui('tools').boundingBox()];
  assert(lock.y >= tool.y + tool.height, 'the lock text is clear of the row');
  await h.shot('hud-mobile-debug');
  assert.deepEqual(await overflows(h), []);
});
// With a story, no button lies on another one: "Think aloud", the tasks, the action button and the two to look aside, at every size; nor under the debug
// panel. In a compact window the whole row, the drawer and the list of the tasks as well.
await run({ query: 'mode=right&fresh=1&story=bedtime&lang=fr' }, async (h) => {
  const met = () => h.page.evaluate(() => {
    const seen = [...document.querySelectorAll('#hud button, #hud .panel, #hud .tools, #hud .story-window, #hud .story-act')].filter((node) => node.checkVisibility({ visibilityProperty: matchMedia('(max-width: 720px), (max-height: 480px)').matches })).map((node) => ({ node, r: node.getBoundingClientRect() }));
    const pairs = seen.flatMap((a, i) => seen.slice(i + 1).map((b) => [a, b]));
    const isSmall = matchMedia('(max-width: 720px), (max-height: 480px)').matches;
    const own = `.turn, .story-toggle, .story-act-toggle, .action, .story-window${isSmall ? ', .story-act, .tools, .bar button' : ''}`;
    return pairs
      .filter(([a, b]) => (a.node.matches(own) || b.node.matches(own)) && !a.node.contains(b.node) && !b.node.contains(a.node))
      .filter(([a, b]) => ![a, b].some(({ node }) => node.matches('.story-act')) || ![a, b].some(({ node }) => node.matches('.story-act-toggle')) || isSmall) // (it is the head of its list)
      .filter(([a, b]) => (a.node.matches('.story-toggle') || b.node.matches('.story-toggle') || !(a.node.closest('.panel') || b.node.closest('.panel'))))
      .filter(([{ r: a }, { r: b }]) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)
      .map((pair) => pair.map(({ node }) => node.dataset.ui || node.className).join(' × '));
  });
  for (const [width, height] of [[1280, 800], [900, 700], [720, 600], [640, 480], [560, 700], [390, 844], [320, 568], [844, 390], [667, 375]]) {
    await h.page.setViewportSize({ width, height });
    await h.game((game) => (game.time.advance(0.3), (document.querySelector('#hud .action').hidden = false)));
    assert.deepEqual(await met(), [], `${width}x${height}`);
    await h.page.keyboard.press('t');
    assert.deepEqual(await met(), [], `${width}x${height}, open`);
    await h.page.keyboard.press('t');
    await h.page.keyboard.press('h');
    assert.deepEqual(await met(), [], `${width}x${height}, with the debug panel`);
    await h.page.keyboard.press('h');
    if (width > 720 && height > 480) continue;
    for (const [what, open] of [['tools', () => h.game((game) => game.hud.setShelf('tools'))], ['hands', () => h.game((game) => game.hud.setShelf('modes'))]]) {
      await open();
      assert.deepEqual(await met(), [], `${width}x${height}, ${what}`);
      await h.game((game) => game.hud.close());
    }
  }
  // The tasks: folded and unfolded, at every size, in both languages; opening the drawer folds them, and they shut the drawer.
  await h.game((game) => (game.story.say('Good Night'), game.time.advance(0.1), null));
  const at = (name) => h.page.locator(`[data-ui="${name}"]`);
  for (const lang of ['fr', 'en']) for (const [width, height] of [[1280, 800], [900, 700], [768, 1024], [720, 600], [640, 480], [390, 844], [360, 640], [320, 568], [740, 360], [844, 390], [667, 375]]) {
    const where = `${lang} ${width}x${height}`;
    await h.page.setViewportSize({ width, height });
    await h.game((game, lang) => (game.i18n.setLang(lang), game.time.advance(0.3), (document.querySelector('#hud .action').hidden = false)), lang);
    assert(await at('story-act').isVisible(), where);
    assert.deepEqual(await met(), [], `${where}, the tasks`);
    const box = await at('story-act').boundingBox();
    assert(box.x >= 0 && box.x + box.width <= width && box.y + box.height <= height, `${where}: ${JSON.stringify(box)}`);
    await at('story-act-toggle').click();
    assert.deepEqual([await at('story-act').isVisible(), await at('story-act-toggle').getAttribute('aria-expanded'), await at('story-act-toggle').locator('.count').textContent()], [false, 'false', '0/3'], where);
    assert.equal(await at('story-act-toggle').getAttribute('aria-label'), lang === 'fr' ? 'Le border\u00a0: 0 sur 3 de fait' : 'Tuck him in: 0 of 3 done');
    assert.deepEqual(await met(), [], `${where}, the tasks folded`);
    const isSmall = width <= 720 || height <= 480;
    if (isSmall) {
      const row = await h.page.evaluate(() => [...document.querySelectorAll('#hud .bar button')].filter((node) => node.checkVisibility()).map((node) => ((r) => [node.dataset.ui, r.left, r.top, r.right, r.bottom, r.width, r.height])(node.getBoundingClientRect())));
      assert(row.every(([, left, top, right, bottom, wide, high]) => high >= 40 && left >= 6 && right <= width - 6 && top >= 9 && bottom <= 57 && wide >= (width >= 390 ? 40 : 36)), `${where}: ${JSON.stringify(row)}`);
      assert.deepEqual(row.map(([name]) => name).filter((name) => !name.startsWith('turn-')).sort(), ['mode-right', 'story', 'story-act-toggle', 'tools'], where);
    }
    await at('story-act-toggle').click();
    if (isSmall) {
      await at('tools').click();
      assert.deepEqual([await at('story-act').isVisible(), await at('sound').isVisible()], [false, true], `${where}: the drawer folds the tasks`);
      await at('story-act-toggle').click();
      assert.deepEqual([await at('story-act').isVisible(), await at('sound').isVisible()], [true, false], `${where}: the tasks shut the drawer`);
    }
  }
});

console.log('check-hud ok');
