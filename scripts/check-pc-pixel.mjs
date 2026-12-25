#!/usr/bin/env bun
/**
 * The pixel view drawn by PlayCanvas beside three.js (a trial, src/pc/pixel): the very same frame of the game, by both engines on one page.
 *   bun scripts/check-pc-pixel.mjs   → shots/pc-pixel-*.png: three.js, PlayCanvas, and where they differ
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch } from './lib/harness.mjs';
import { serveTrial } from './lib/pcSite.mjs';

const site = serveTrial();
const h = await launch({ url: site.url, query: 'engine=both&near=0&footsteps=0&fresh=1&lang=en&mode=right&vision=toma' });
const errors = [];
const check = (ok, text) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`);
  if (!ok) errors.push(text);
};
mkdirSync('shots', { recursive: true });

try {
  await h.game((game) => {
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
    game.time.advance(1);
  });

  const compare = async (name, sheet = true) => {
    const { sheet: url, ...r } = await h.game((_, sheet) => window.compare(sheet), sheet);
    if (url) writeFileSync(`shots/pc-pixel-${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
    check(r.share < 0.1, `${name}: ${r.differ} of ${r.size.join('x')} pixels differ (${r.share.toFixed(4)} %), by ${r.most} at most; ${r.colours} colours; three.js against itself ${r.noise}${r.differ ? `; at ${JSON.stringify(r.where)}` : ''}`);
    return r;
  };
  for (const renderer of ['classic', 'stable']) {
    await h.game((game, renderer) => game.pipeline.setRenderer(renderer), renderer);
    await compare(`desk-${renderer}`);
  }
} finally {
  await h.close().catch((err) => errors.push(err.message));
  site.close();
}
if (errors.length) {
  console.log(errors.join('\n').slice(0, 6000));
  process.exit(1);
}
