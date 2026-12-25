#!/usr/bin/env bun
/**
 * The pixel view drawn by PlayCanvas beside three.js (a trial, src/pc/pixel): the very same frame of the game, by both engines on one page.
 *   bun scripts/check-pc-pixel.mjs   → shots/pc-pixel-*.png: three.js, PlayCanvas, and where they differ
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch } from './lib/harness.mjs';
import { serveTrial } from './lib/pcSite.mjs';

const site = serveTrial();
const QUERY = 'engine=both&footsteps=0&fresh=1&lang=en&mode=right&vision=toma&paused=1';
const h = await launch({ url: site.url, query: QUERY });
const errors = [];
const check = (ok, text) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`);
  if (!ok) errors.push(text);
};
mkdirSync('shots', { recursive: true });

try {
  const tools = () => h.game((game) => {
    const frame = (name) => {
      window.__engines.use(name);
      game.pipeline.render();
      const gl = window.__engines[name].getContext();
      const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
      const data = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
      return { w, h, data };
    };
    /** The same frame by both → how far apart, and a sheet of the two and the difference (black: the same). */
    window.compare = (sheet = false) => {
      const a = frame('three');
      const b = frame('pc');
      const again = frame('three');
      let [differ, most, noise] = [0, 0, 0];
      const where = [];
      const mask = new Uint8ClampedArray(a.data.length);
      for (let i = 0; i < a.data.length; i += 4) {
        const d = Math.max(...[0, 1, 2].map((c) => Math.abs(a.data[i + c] - b.data[i + c])));
        if (again.data[i] !== a.data[i] || again.data[i + 1] !== a.data[i + 1]) noise++;
        mask.set(d ? [255, 255 - d, 60, 255] : [0, 0, 0, 255], i);
        if (!d) continue;
        differ++;
        most = Math.max(most, d);
        if (where.length < 6) where.push([(i / 4) % a.w, a.h - 1 - Math.floor(i / 4 / a.w)]);
      }
      const out = { size: [a.w, a.h], differ, share: (differ / (a.w * a.h)) * 100, most, noise, where, colours: new Set(new Uint32Array(b.data.buffer)).size };
      if (!sheet) return out;
      const canvas = Object.assign(document.createElement('canvas'), { width: a.w * 3 + 16, height: a.h });
      const g = canvas.getContext('2d');
      [a.data, b.data, mask].forEach((data, k) => {
        const flipped = new ImageData(a.w, a.h);
        for (let y = 0; y < a.h; y++) flipped.data.set(data.subarray((a.h - 1 - y) * a.w * 4, (a.h - y) * a.w * 4), y * a.w * 4);
        g.putImageData(flipped, k * (a.w + 8), 0);
      });
      return { ...out, sheet: canvas.toDataURL() };
    };
    window.go = async (id) => {
      const there = game.scenes.goTo(id, { fade: 0 });
      game.time.advance(1);
      await there;
      game.time.advance(1);
    };
    game.near.set(false);
    game.time.advance(1);
  });
  const open = async (more) => {
    await h.page.goto(`${site.url}?${QUERY}&${more}`);
    await h.ready();
    await tools();
  };
  await tools();

  const all = [];
  const compare = async (name, sheet = false) => {
    const { sheet: url, ...r } = await h.game((_, sheet) => window.compare(sheet), sheet);
    if (url) writeFileSync(`shots/pc-pixel-${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
    all.push(r.share);
    check(r.share < 0.1 && r.colours > 3, `${name}: ${r.differ} of ${r.size.join('x')} pixels differ (${r.share.toFixed(4)} %), by ${r.most} at most; ${r.colours} colours; three.js against itself ${r.noise}${r.differ ? `; at ${JSON.stringify(r.where)}` : ''}`);
  };
  /** `act` a frame at a time, compared after each. */
  const moving = async (name, frames, act) => {
    const seen = await h.game((game, [frames, act]) => {
      const step = new Function('game', 'i', act);
      return Array.from({ length: frames }, (_, i) => (step(game, i), game.time.advance(1 / 60), window.compare()));
    }, [frames, act]);
    const worst = seen.reduce((a, b) => (b.differ > a.differ ? b : a));
    all.push(worst.share);
    check(worst.share < 0.1, `${name}: ${frames} frames, the worst has ${worst.differ} pixels that differ (${worst.share.toFixed(4)} %), by ${worst.most} at most; ${JSON.stringify(worst.where)}`);
  };
  const g = (fn, arg) => h.game(fn, arg);

  // 1, 2, 4: the colours, our shaders, the light at night.
  for (const renderer of ['classic', 'stable']) {
    await g((game, renderer) => game.pipeline.setRenderer(renderer), renderer);
    await compare(`desk-${renderer}`, true);
  }
  for (const mode of await g((game) => game.vision.modes)) {
    await g((game, mode) => (game.vision.set(mode), game.time.advance(2)), mode);
    await compare(`vision-${mode}`, mode === 'full');
  }
  await g((game) => (game.vision.set('toma'), game.time.advance(2)));

  // 3: the hands, their outline, and what they carry.
  await g((game) => { const { x, y } = game.debug.screenOf('brush'); game.debug.pointer('move', x, y); game.time.advance(0.5); });
  console.log('     marked', await g((game) => game.pipeline.marked.length));
  await compare('outline');
  await moving('hands-carry', 40, `if (!i) game.debug.pointer('down'); if (i === 8) game.debug.pointer('up'); if (i > 8) game.debug.pointer('move', 640 + 300 * Math.sin(i / 9), 420 + 160 * Math.cos(i / 7));`);
  await compare('carried', true);
  await g((game) => game.pipeline.setRenderer('classic'));
  await moving('hands-carry-classic', 12, `game.debug.pointer('move', 640 - 20 * i, 430);`);
  await g((game) => (game.pipeline.setRenderer('stable'), game.controls.drop('all'), game.time.advance(1)));

  // 6: he is squeezed, his vertices change in every frame.
  await g((game) => { const it = game.interactables.get('gotchii'); window.sides = ['left', 'right']; it.heldBy.push(...window.sides); it.onGrab({ sides: window.sides }); });
  await moving('squeezed', 40, `const it = game.interactables.get('gotchii'); const spread = 1 - Math.min(1, i / 25) * 0.6; it.object3D.position.lerp({ x: 0, y: 14, z: 0 }, 0.2); it.onHeld({ dt: 1 / 60, sides: window.sides, squeeze: Math.min(1, (1 - spread) * 2), spread });`);
  await compare('squeezed', true);
  await g((game) => { const it = game.interactables.get('gotchii'); it.heldBy.length = 0; it.onRelease({ sides: window.sides, velocity: { x: 0, y: 0, z: 0 } }); game.time.advance(1); });

  // The other looks: light by the texel (a float texture, a rewritten material), the near view, a close-up.
  for (const texels of ['texelObjects', 'texelHands', 'texelGotchii']) {
    await g((game, name) => (game.pipeline.stable.set(name, true), game.time.advance(0.1)), texels);
    await compare(texels, texels === 'texelGotchii');
  }
  await g((game) => { for (const name of ['texelObjects', 'texelHands', 'texelGotchii']) game.pipeline.stable.set(name, false); game.near.set(true); game.near.look(); game.time.advance(2); });
  console.log('     near', await g((game) => game.near.amount));
  await compare('near', true);
  await g((game) => (game.near.stepBack(), game.time.advance(1), game.closeups.open('radio'), game.time.advance(1)));
  await compare('closeup-radio', true);
  await g((game) => (game.closeups.close({ now: true }), game.time.advance(0.5)));

  // 5: mirrors, and a picture taken; the other places.
  for (const place of ['bed', 'floor', 'mirror', 'window']) {
    await g((_, id) => window.go(id), place);
    await compare(`night-${place}`, place === 'mirror');
  }
  const photo = await g(async (game) => {
    const { takePicture } = await window.__engines.pictures();
    return ['three', 'pc'].map((name) => (window.__engines.use(name), takePicture(game, { matrix: game.camera.matrixWorld.clone(), fov: 56, size: 64 })));
  });
  check(photo[0] === photo[1] && new Set(photo[0]).size > 4, `a picture taken before the mirror: the same text of ${photo[0].length} characters`);

  // What a place leaves on the card when Toma goes on: nothing that grows.
  const vram = await g(async () => {
    window.__engines.use('pc');
    const out = [];
    for (let round = 0; round < 4; round++) {
      for (const id of ['bed', 'floor', 'mirror', 'window', 'desk']) await window.go(id), window.compare();
      const { vb, ib, tex } = window.__engines.pc.device._vram;
      out.push(+((vb + ib + tex) / 1e6).toFixed(2));
    }
    return out;
  });
  check(vram[3] - vram[1] < 0.5, `memory of the card after each round of the five places, MB: ${vram.join(', ')}`);

  // 4: by day: the sun with the window's picture, the furniture in its way.
    for (const [name, clock] of [['noon', '2026-12-31T12:20'], ['late', '2026-12-31T15:40']]) {
    await open(`clock=${clock}`);
    for (const place of ['desk', 'bed', 'mirror', 'window', 'floor']) {
      await g((_, id) => window.go(id), place);
      await compare(`${name}-${place}`, name === 'noon' && place !== 'window');
    }
  }
  // On a phone.
  await h.page.setViewportSize({ width: 390, height: 844 });
  await open('');
  await compare('phone-desk', true);

  // three.js here has our light text in room/shade.js. Against the game as players have it: the same picture?
  const today = serveTrial({ today: true });
  try {
    const seen = [];
    for (const url of [today.url, today.url, site.url]) {
      await h.page.goto(`${url}?${QUERY.replace('engine=both&', '')}&clock=2026-12-31T12:20`);
      await h.ready();
      seen.push(await g(async (game) => {
        const out = [];
        for (const id of ['desk', 'bed', 'floor', 'mirror']) {
          const there = game.scenes.goTo(id, { fade: 0 });
          game.time.advance(1);
          await there;
          game.pipeline.render();
          const { data } = game.debug.pixels();
          out.push([...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].slice(0, 6).join('.'));
        }
        return out;
      }));
    }
    const [a, again, b] = seen.map(String);
    check(a === b, `three.js with our light text and three.js as players have it: ${a === b ? 'the same picture in four places' : `${b}, not ${a}`} (two runs of today's are ${a === again ? '' : 'not '}the same)`);
  } finally {
    today.close();
  }
  console.log(`${all.length} comparisons, ${all.filter((share) => share === 0).length} without one pixel of difference; the worst ${Math.max(...all).toFixed(4)} %`);
} finally {
  await h.close().catch((err) => errors.push(err.message));
  site.close();
}
if (errors.length) {
  console.log(errors.join('\n').slice(0, 6000));
  process.exit(1);
}
