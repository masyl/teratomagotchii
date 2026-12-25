/**
 * The realistic view by three.js and by PlayCanvas, one after the other in the same browser.
 *   bun scripts/pc-real/pictures.mjs [desk middle hair tattoo mirror window bed floor]    (none: desk)
 * → shots/pc-real/<case>-three.png, -pc.png, -both.png, and how far they are apart, of 255.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { DESIGNS, SPOTS } from '../../src/game/tattoos.js';
import { launch } from '../lib/harness.mjs';
import { buildBench, serve } from './build.mjs';

const WHOLE = 'f'.repeat(SPOTS * SPOTS);
const CASES = {
  desk: {}, middle: { level: 'middle' }, full: { level: 'full' },
  hair: { body: 'rises', camera: { away: 0.55, turn: 20, rise: 15 } }, tattoo: { tattoos: DESIGNS.slice(0, 3).map((design, i) => ({ id: `t${i + 1}`, kind: 'tattoo', design, at: [-35 + 40 * i, 38 - 14 * (i % 2)], turn: 20 * i, size: 1.5, wear: 0, left: WHOLE })), camera: { away: 0.55, rise: 10 } },
  mirror: { place: 'mirror', body: 'spreads' }, window: { place: 'window' }, bed: { place: 'bed' }, floor: { place: 'floor' }, day: { place: 'window', hour: 13, body: 'rises' },
};
const asked = process.argv.slice(2);
mkdirSync('shots/pc-real', { recursive: true });
for (const which of ['three', 'pc']) await buildBench(which);
const site = serve();
const game = await launch({ url: `${site.url}/three/`, size: [1280, 800] });
const { page } = game;
const save = (name, url) => writeFileSync(`shots/pc-real/${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
try {
  for (const name of asked.length ? asked : ['desk']) {
    const pictures = [];
    for (const which of ['three', 'pc']) {
      await page.goto(`${site.url}/${which}/`);
      await page.waitForFunction(() => window.__game?.ready);
      const told = await page.evaluate(async (given) => {
        const made = await window.__bench.make(given);
        const picture = window.__bench.picture();
        return { made, picture, left: window.__bench.drop() };
      }, CASES[name]);
      const { made } = told;
      if (made.wrong.length || made.error) console.log(name, which, made.error, made.wrong.join('\n———\n').slice(0, 2500));
      console.log(name, which, `calls ${made.info.calls}, triangles ${made.info.triangles}, left ${JSON.stringify(told.left)}`);
      save(`${name}-${which}`, told.picture);
      pictures.push(told.picture);
    }
    const told = await page.evaluate(async ([a, b]) => {
      const load = async (url) => { const one = new Image(); one.src = url; await one.decode(); return one; };
      const [x, y] = [await load(a), await load(b)];
      const { width: w, height: h } = x;
      const data = (one) => { const c = new OffscreenCanvas(w, h).getContext('2d'); c.drawImage(one, 0, 0); return c.getImageData(0, 0, w, h).data; };
      const [p, q] = [data(x), data(y)];
      let [sum, most, many] = [0, 0, 0];
      for (let i = 0; i < p.length; i++) if (i % 4 < 3) { const d = Math.abs(p[i] - q[i]); sum += d; most = Math.max(most, d); many += d > 8; }
      const c = document.createElement('canvas');
      [c.width, c.height] = [w * 2 + 8, h];
      const g = c.getContext('2d');
      g.drawImage(x, 0, 0); g.drawImage(y, w + 8, 0);
      g.font = '24px sans-serif'; g.fillStyle = '#fff'; g.fillText('three.js', 16, 34); g.fillText('PlayCanvas', w + 24, 34);
      return { mean: sum / (w * h * 3), most, over8: many / (w * h * 3), both: c.toDataURL('image/png') };
    }, pictures);
    save(`${name}-both`, told.both);
    console.log(`${name}: apart ${told.mean.toFixed(3)} of 255 in the middle, ${told.most} at most, ${(told.over8 * 100).toFixed(3)} % by more than 8`);
  }
} finally {
  await game.close().catch((error) => console.log(error.message.slice(0, 3000)));
  site.close();
}
