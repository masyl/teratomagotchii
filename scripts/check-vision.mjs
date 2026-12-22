#!/usr/bin/env node
/** Checks of package vision (ARCHITECTURE §11), with the hud real and all else stubs. → shots/vision-<mode>.png */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';

const MODES = ['toma', 'full', 'protan', 'deutan', 'tritan', 'mono'];

/** Display colours of a hand, Gotchii and the table, read from the canvas in the task that drew it. */
const sample = (h) =>
  h.game((game) => {
    game.time.advance(0.5);
    const view = document.querySelector('#view');
    const copy = Object.assign(document.createElement('canvas'), { width: view.width, height: view.height });
    const ctx = copy.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(view, 0, 0);
    const at = (target) => {
      const { x, y } = game.debug.screenOf(target);
      const s = view.width / view.clientWidth;
      return [...ctx.getImageData(Math.round(x * s), Math.round(y * s), 1, 1).data].slice(0, 3);
    };
    return { hand: at(game.hands.right.markerWorld('palm_center')), gotchii: at('gotchii'), table: at([-14, 0, 1]) };
  });
const chroma = (rgb) => Math.max(...rgb) - Math.min(...rgb);
const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

const h = await launch({ only: ['vision', 'hud'] });
try {
  assert.deepEqual(await h.game((game) => [game.state().vision, game.vision.modes]), ['toma', MODES]);
  assert.equal(await h.game(() => localStorage.getItem('ttg:settings')), null, 'starting stores nothing');
  await h.game((game) => {
    window.seen = [];
    game.events.on('vision', ({ mode }) => window.seen.push(mode));
  });

  const colours = {};
  const regions = {};
  for (const mode of MODES) {
    await h.game((game, m) => game.vision.set(m), mode);
    assert.equal(await h.game((game) => game.state().vision), mode);
    colours[mode] = await sample(h);
    regions[mode] = await h.page.screenshot({ clip: { x: 500, y: 250, width: 300, height: 300 } }); // Gotchii; no HUD
    await h.shot(`vision-${mode}`);
  }
  console.log(colours);
  assert.deepEqual(await h.game(() => window.seen), MODES.slice(1), 'one event per change');
  for (const mode of MODES) {
    assert(chroma(colours[mode].hand) <= 6, `${mode}: the white hand stays neutral`);
    if (mode !== 'full') assert(!regions[mode].equals(regions.full), `${mode} differs from full`);
  }
  assert(distance(colours.toma.gotchii, colours.full.gotchii) > 25, 'toma is clearly not full colour');
  assert(chroma(colours.toma.table) < chroma(colours.full.table) * 0.7, 'toma is toned down');
  assert(distance(colours.toma.gotchii, colours.toma.table) > 40, 'Gotchii still stands out for toma');
  assert(chroma(colours.mono.gotchii) <= 2, 'mono is grey');

  // cycle, unknown ids, the ease.
  await h.game((game) => {
    window.seen.length = 0;
    game.vision.set('nope');
    game.vision.set('mono');
    game.vision.cycle();
  });
  assert.deepEqual(await h.game(() => window.seen), ['toma'], 'cycle wraps; unknown and same modes do nothing');
  const saturation = await h.game((game) => {
    const u = game.vision.chunk.uniforms.uVisionSaturation;
    const out = [u.value];
    game.time.advance(0.2);
    out.push(u.value);
    game.time.advance(0.25);
    return [...out, u.value];
  });
  assert(saturation[0] === 0 && saturation[1] > 0 && saturation[1] < saturation[2], `eases: ${saturation}`);

  // Stored for the next visit; the URL wins and is not stored.
  await h.game((game) => game.vision.set('tritan'));
  const reload = async (change) => {
    const url = new URL(h.page.url());
    change(url.searchParams);
    await h.page.goto(url.href);
    await h.page.waitForFunction(() => window.__game?.ready);
    await h.game((game) => game.ready);
    return h.game((game) => [game.vision.mode, JSON.parse(localStorage.getItem('ttg:settings')).vision]);
  };
  assert.deepEqual(await reload(() => {}), ['tritan', 'tritan']);
  assert.deepEqual(await reload((q) => q.set('vision', 'protan')), ['protan', 'tritan']);
  assert.deepEqual(await reload((q) => q.set('vision', 'xray')), ['toma', 'tritan']);
} finally {
  await h.close();
}
console.log('check-vision ok');
