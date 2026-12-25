/**
 * What a long evening does to it (criterion 5): the five places in one house again and again, a house closed and opened, the card lost and given back.
 *   bun scripts/pc-real/life.mjs
 */
import { launch } from '../lib/harness.mjs';
import { buildBench, serve } from './build.mjs';

if (!process.argv.includes('--no-build')) await buildBench('pc');
const site = serve();
const game = await launch({ url: `${site.url}/pc/`, size: [640, 400] });
try {
  const told = await game.page.evaluate(() => window.__bench.live());
  for (const [key, value] of Object.entries(told)) console.log(key, Array.isArray(value) ? `\n  ${value.map((one) => JSON.stringify(one)).join('\n  ')}` : JSON.stringify(value));
} finally {
  await game.close().catch((error) => console.log(error.message.slice(0, 2500)));
  site.close();
}
