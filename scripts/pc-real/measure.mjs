/**
 * three.js and PlayCanvas on the realistic desk, turn by turn in one browser, so that both meet the same load; medians.
 *   bun scripts/pc-real/measure.mjs [--rounds 5] [--level light] [--phone] [--no-build] [--tattoos]
 * --phone: 390x844 and a processor four times slower; else 1280x800.
 *
 * The Mac keeps the programs that the card was once given, by their text, for all browsers: three's have been there for days. So each load comes twice:
 * "new" with names in the shaders that nobody had before, as on a first visit, and "known" with names of the load before.
 */
import { launch } from '../lib/harness.mjs';
import { buildBench, serve } from './build.mjs';

const args = process.argv.slice(2);
const after = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const [rounds, level, isPhone] = [Number(after('--rounds', 5)), after('--level', 'light'), args.includes('--phone')];
if (!args.includes('--no-build')) for (const which of ['three', 'pc']) await buildBench(which);
const middle = (list) => list.sort((a, b) => a - b)[Math.floor(list.length / 2)];
const site = serve();
const size = isPhone ? [390, 844] : [1280, 800];
const game = await launch({ url: `${site.url}/three/`, size, phone: isPhone });
const all = { three: [], pc: [] };
try {
  const { page } = game;
  const cdp = await page.context().newCDPSession(page);
  await page.addInitScript(() => {
    const real = WebGL2RenderingContext.prototype.shaderSource;
    WebGL2RenderingContext.prototype.shaderSource = function (shader, text) {
      const salt = window.__salt;
      real.call(this, shader, salt ? text.replace(/\bv[A-Z]\w*\b/g, (name) => `${name}${salt}`) : text);
    };
  });
  await cdp.send('Performance.enable');
  if (isPhone) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  for (let i = 0; i < rounds; i++) for (const which of i % 2 ? ['pc', 'three'] : ['three', 'pc']) {
    const one = {};
    const salt = `_${Date.now().toString(36)}`;
    for (const kind of ['new', 'known']) {
      await page.goto(`${site.url}/${which}/`);
      await page.waitForFunction(() => window.__game?.ready);
      const told = await page.evaluate(async ({ level, salt }) => {
        window.__salt = salt;
        const made = await window.__bench.make({ level });
        return { made, cost: window.__bench.cost(40) };
      }, { level, salt });
      one[kind] = told.made.ms;
      if (kind === 'known') {
        const { metrics } = await cdp.send('Performance.getMetrics');
        const heap = metrics.find(({ name }) => name === 'JSHeapUsedSize').value / 1e6;
        Object.assign(one, { cpu: told.cost.cpu, all: told.cost.all, heap, calls: told.made.info.calls, triangles: told.made.info.triangles });
        if (told.made.wrong.length || told.made.error) console.log(which, told.made.wrong[0], told.made.error);
      }
      await page.evaluate(() => void window.__bench.drop());
    }
    all[which].push(one);
    console.log(which, Object.entries(one).map(([key, n]) => `${key} ${n.toFixed(key === 'cpu' || key === 'all' ? 2 : 0)}`).join(', '));
  }
} finally {
  await game.close().catch((error) => console.log(error.message.slice(0, 1000)));
  site.close();
}
for (const which of ['three', 'pc']) console.log(`${which} ${size.join('x')} ${level}:`, Object.keys(all[which][0]).map((key) => `${key} ${middle(all[which].map((one) => one[key])).toFixed(2)}`).join(', '));
