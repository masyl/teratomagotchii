/**
 * He moves for a second, the window changes its size, he moves on: three.js twice (what differs by itself) and PlayCanvas. And what the mirror's one call is that PlayCanvas has not.
 *   bun scripts/pc-real/motion.mjs
 */
import { launch } from '../lib/harness.mjs';
import { buildBench, serve } from './build.mjs';

if (!process.argv.includes('--no-build')) for (const which of ['three', 'pc']) await buildBench(which);
const site = serve();
const game = await launch({ url: `${site.url}/three/`, size: [1280, 800] });
const { page } = game;
const go = async (which) => {
  await page.goto(`${site.url}/${which}/`);
  await page.waitForFunction(() => window.__game?.ready);
};
try {
  for (const body of ['slumps', 'rises']) {
    const pictures = [];
    for (const which of ['three', 'three', 'pc']) {
      await go(which);
      pictures.push(await page.evaluate(async (body) => {
        await window.__bench.make({ body, camera: { away: 0.6, turn: 20, rise: 12 } });
        const { world } = window.__bench;
        let t = 0;
        const run = async (n) => {
          for (let i = 0; i < n; i++) {
            t += 1 / 60;
            world.camera.turn += 0.4;
            world.pose({ breath: 0.5 + 0.5 * Math.sin(t * 2), scale: [1 + 0.03 * Math.sin(t * 5), 1 - 0.03 * Math.sin(t * 5), 1], lean: [0.05 * Math.sin(t * 3), 0] });
            world.frame(1 / 60);
            world.gpu.wait();
            await new Promise((r) => setTimeout(r, 20));
          }
        };
        await run(60);
        const first = window.__bench.picture();
        world.size(700, 900, 1);
        await run(20);
        const out = { first, second: window.__bench.picture(), exposure: world.eye.exposure, error: world.gpu.gl.getError() };
        window.__bench.drop();
        return out;
      }, body));
    }
    const apart = (a, b) => page.evaluate(async ([a, b]) => {
      const data = async (url) => { const one = new Image(); one.src = url; await one.decode(); const c = new OffscreenCanvas(one.width, one.height).getContext('2d'); c.drawImage(one, 0, 0); return c.getImageData(0, 0, one.width, one.height).data; };
      const [p, q] = [await data(a), await data(b)];
      let [sum, most] = [0, 0];
      for (let i = 0; i < p.length; i++) { const d = Math.abs(p[i] - q[i]); sum += d; most = Math.max(most, d); }
      return `${(sum / p.length).toFixed(4)} (most ${most})`;
    }, [a, b]);
    const [x, y, z] = pictures;
    console.log(`${body}: moved: three to three ${await apart(x.first, y.first)}, three to PlayCanvas ${await apart(x.first, z.first)}; another size: ${await apart(x.second, y.second)}, ${await apart(x.second, z.second)}; exposure ${pictures.map((one) => one.exposure.toFixed(4))}, errors ${pictures.map((one) => one.error)}`);
  }
  for (const which of ['three', 'pc']) {
    await go(which);
    console.log('mirror', which, JSON.stringify(await page.evaluate(async () => {
      await window.__bench.make({ place: 'mirror', body: 'spreads' });
      const told = { draws: 0, empty: 0 };
      const { prototype } = WebGL2RenderingContext;
      for (const [name, at] of [['drawElements', 1], ['drawArrays', 2], ['drawElementsInstanced', 1], ['drawArraysInstanced', 2]]) {
        const real = prototype[name];
        prototype[name] = function (...args) { told[args[at] === 0 ? 'empty' : 'draws']++; return real.apply(this, args); };
      }
      window.__bench.info();
      return told;
    })));
  }
} finally {
  await game.close().catch((error) => console.log(error.message.slice(0, 2500)));
  site.close();
}
