#!/usr/bin/env bun
/**
 * The skin colour on the player's hands and on Gotchii (ARCHITECTURE §4) → shots/skin-*.png
 *   bun scripts/check-skin.mjs [--logic]      --logic: no portraits
 */
import { launch } from './lib/harness.mjs';

const h = await launch({ only: ['scene', 'look', 'gotchii', 'vision', 'hud'], query: 'vision=full' });
const ui = (name) => h.page.locator(`[data-ui="${name}"]`);
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail === '' ? '' : ` ${JSON.stringify(detail)}`}`);
  if (!ok) h.errors.push(`check failed: ${name}`);
};
const far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const rgb = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

/** The stub controls set the hands every frame: from here they lie on both sides of Gotchii. */
const placeHands = () =>
  h.game((game) => {
    game.controls.update = () => {};
    game.controls.lateUpdate = () => {};
    for (const [side, x] of [['left', -15], ['right', 15]]) {
      const hand = game.hands[side];
      hand.setPose('palm-down');
      hand.setFacing([-52, 14, 0]);
      hand.aim(game.camera.position.clone().set(x, 7, 6));
      hand.snap();
    }
    game.time.advance(0.5);
  });

/** What shows now: the hand's tones, Gotchii's painted skin, and the mean pixels of each (sRGB 0..255). */
const look = () =>
  h.game((game) => {
    game.time.advance(1 / 60);
    const u = game.handLook.chunk.uniforms;
    const bytes = (c) => c.toArray().map((v) => Math.round(v * 255));
    const { sizes, renderer } = game.pipeline;
    const gl = renderer.getContext();
    const [w, tall] = sizes.scene;
    const mean = (at, r = 3) => {
      const { x, y } = game.debug.screenOf(at);
      const n = r * 2 + 1;
      const data = new Uint8Array(n * n * 4);
      game.pipeline.render();
      gl.readPixels(Math.round((x / innerWidth) * w) - r, Math.round((1 - y / innerHeight) * tall) - r, n, n, gl.RGBA, gl.UNSIGNED_BYTE, data);
      return [0, 1, 2].map((c) => data.reduce((sum, v, i) => sum + (i % 4 === c ? v : 0), 0) / (n * n));
    };
    let body = null;
    game.world.getObjectByName('gotchii').traverse((o) => (body ??= o.geometry?.attributes.color));
    const painted = [0, 1, 2].map((c) => body.array.reduce((sum, v, i) => sum + (i % 3 === c ? v : 0), 0) / body.count);
    // Two cheeks: in the lamp's light, and away from it, where the bulb's orange light brings the light skins close.
    const cheek = (x, y) => {
      const at = game.gotchii.center();
      at.x += x;
      at.y += y;
      at.z += 5;
      return mean(at);
    };
    return {
      state: game.state().skin, painted,
      tones: [u.uHandLit, u.uHandShade, u.uHandDark].map((t) => bytes(t.value)),
      handPixels: mean(game.hands.right.markerWorld('palm_center')), bodyPixels: [...cheek(-4.5, 1), ...cheek(3, -2)],
    };
  });
const set = (value) => h.game((game, value) => game.skin.set(value), value);
const care = (v) =>
  h.game((game, v) => {
    const g = game.gotchii;
    if (g.flipped) g.flip(false);
    game.time.advance(3);
    g.setCare({ hunger: v, dirt: v, tangle: v, fatigue: v, wet: 0 });
    game.time.advance(1);
  }, v);

try {
  await placeHands();
  const presets = await h.game((game) => game.skin.tones);
  const first = await look();
  check('beige by default', first.state.tone === 'beige' && first.state.hex === '#e2c4a0', first.state);
  check('starting stores no skin', !(await h.game(() => localStorage.getItem('ttg:settings') ?? '')).includes('skin'));

  // Each preset, on both.
  const seen = {};
  for (const { id, hex } of [...presets.slice(1), presets[0]]) {
    await set(id);
    const now = (seen[id] = await look());
    const shades = await h.game((game) => game.skin.shades);
    check(`${id}: state and hand tones`, now.state.tone === id && far(now.tones[0], rgb(hex)) < 2 && far(now.tones[1], rgb(shades.dark)) < 2 && far(now.tones[2], rgb(shades.deep)) < 2);
  }
  const closest = (key) => {
    let best = [Infinity];
    presets.forEach(({ id: a }, i) => presets.slice(i + 1).forEach(({ id: b }) => {
      const d = far(seen[a][key], seen[b][key]);
      if (d < best[0]) best = [d, a, b];
    }));
    return best;
  };
  check('the hand’s pixels tell all presets apart', closest('handPixels')[0] > 12, closest('handPixels'));
  check('Gotchii’s pixels tell all presets apart', closest('bodyPixels')[0] > 8, closest('bodyPixels'));
  check('Gotchii’s painted skin differs for all presets', closest('painted')[0] > 0.01, closest('painted'));

  // Any colour, even with empty channels; nonsense is ignored.
  for (const hex of ['#7fb08a', '#ff0000', '#000000', '#ffffff']) {
    await care(1);
    await set(hex);
    const now = await look();
    check(`custom ${hex}`, now.state.tone === 'custom' && far(now.tones[0], rgb(hex)) < 2 && now.painted.every((v) => Number.isFinite(v) && v < 20), now.bodyPixels.map(Math.round));
  }
  await set('honey');
  for (const bad of ['mauve', '#12', '', null, 'e2c4a0']) await set(bad);
  check('nonsense is ignored', (await look()).state.tone === 'honey');

  // Live while neglected, wet, held, inside out: the same as if he had been dressed before.
  const same = async (name, prepare) => {
    await set('ebony');
    await prepare();
    const before = await look();
    await set('porcelain');
    const after = await look();
    check(`changes live ${name}`, far(before.painted, after.painted) > 0.1, [before.painted, after.painted]);
  };
  await same('while neglected', () => care(1));
  await same('while wet', async () => (await care(0), h.game((game) => (game.gotchii.setCare({ wet: 1 }), game.time.advance(0.1)))));
  await same('while held', () =>
    h.game((game) => {
      const it = game.interactables.get('gotchii');
      it.heldBy.push('left', 'right');
      it.onGrab({ sides: ['left', 'right'] });
      it.object3D.position.y += 8;
      game.time.advance(0.1);
    }));
  await h.game((game) => {
    const it = game.interactables.get('gotchii');
    it.heldBy.length = 0;
    it.onRelease({ sides: ['left', 'right'], velocity: { x: 0, y: 0, z: 0 } });
    game.time.advance(2);
  });
  await care(0);
  await set('porcelain');
  const direct = await look();
  await set('ebony');
  await h.game((game) => (game.gotchii.flip(true), game.time.advance(3)));
  await set('porcelain');
  await h.game((game) => (game.time.advance(0.1), game.gotchii.flip(false), game.time.advance(3)));
  await care(0);
  check('a change while inside out is there when he turns back', far((await look()).painted, direct.painted) < 0.02);

  // Kept across a reload.
  const reload = async () => {
    await h.page.reload();
    await h.page.waitForFunction(() => window.__game?.ready);
    await h.page.evaluate(() => window.__game.ready);
    await placeHands();
  };
  await set('chestnut');
  await reload();
  let now = await look();
  check('a preset survives a reload', now.state.tone === 'chestnut' && far(now.tones[0], rgb('#9a623d')) < 2, now.state);
  await set('#7fb08a');
  await reload();
  now = await look();
  check('a custom colour survives a reload', now.state.hex === '#7fb08a' && far(now.tones[0], rgb('#7fb08a')) < 2, now.state);

  // Real clicks.
  await set('beige');
  const beige = await look();
  await ui('skin').click();
  await ui('skin-honey').click();
  now = await look();
  check('the skin button and a swatch change both', now.state.tone === 'honey' && far(now.tones[0], beige.tones[0]) > 20 && far(now.painted, beige.painted) > 0.1, now.state);
  await ui('skin').click();

  if (!process.argv.includes('--logic')) {
    const inVisions = async (name) => {
      for (const vision of ['full', 'toma']) {
        await h.game((game, vision) => (game.vision.set(vision), game.time.advance(1)), vision);
        await h.shot(vision === 'full' ? name : `${name}-toma`);
      }
    };
    await care(0);
    for (const { id } of presets) {
      await set(id);
      await inVisions(`skin-${id}`);
    }
    await care(1);
    for (const { id } of presets) {
      await set(id);
      await inVisions(`skin-${id}-neglected`);
    }
    await set('beige');
    await care(0);
    await h.game((game) => (game.gotchii.flip(true), game.time.advance(3)));
    await inVisions('skin-beige-inside-out');
  }
} finally {
  await h.close();
}
console.log('check-skin ok');
