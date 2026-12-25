/**
 * The realistic desk by three.js and by PlayCanvas, one after the other in the same run (docs: src/pc/real/renderer.js).
 *   bun scripts/pc-real/pictures.mjs [light|middle|full] [place] [--tattoos]
 * → shots/pc-real/<place>-<level>-three.png, -pc.png, -both.png, and how far they are apart.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch } from '../lib/harness.mjs';
import { buildBench, serve } from './build.mjs';

const args = process.argv.slice(2);
const [level = 'light', place = 'desk'] = args.filter((one) => !one.startsWith('--'));
const tattoos = args.includes('--tattoos');
mkdirSync('shots/pc-real', { recursive: true });
for (const which of ['three', 'pc']) await buildBench(which);
const site = serve();
const pictures = {};
for (const which of ['three', 'pc']) {
  const game = await launch({ url: `${site.url}/${which}/`, size: [1280, 800] });
  try {
    const told = await game.page.evaluate(async ({ level, place, tattoos }) => {
      const list = tattoos ? window.__tattoos ?? [] : [];
      const made = await window.__bench.make({ level, place, tattoos: list });
      return { made, picture: window.__bench.picture() };
    }, { level, place, tattoos });
    if (told.made.wrong.length) console.log(told.made.wrong.join('\n———\n').slice(0, 3000));
    console.log(which, JSON.stringify({ ...told.made, wrong: told.made.wrong.length }));
    pictures[which] = told.picture;
    writeFileSync(`shots/pc-real/${place}-${level}-${which}.png`, Buffer.from(told.picture.split(',')[1], 'base64'));
  } finally {
    await game.close().catch((error) => console.log(`${which}: ${error.message.slice(0, 3000)}`));
  }
}
if (pictures.three && pictures.pc) {
  const game = await launch({ url: `${site.url}/three/`, size: [1280, 800] });
  const told = await game.page.evaluate(async ([a, b]) => {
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
  }, [pictures.three, pictures.pc]);
  writeFileSync(`shots/pc-real/${place}-${level}-both.png`, Buffer.from(told.both.split(',')[1], 'base64'));
  console.log(`apart: ${told.mean.toFixed(3)} of 255 in the middle, ${told.most} at most, ${(told.over8 * 100).toFixed(3)} % by more than 8`);
  await game.close();
}
site.close();
