/**
 * What the engines weigh by themselves, and what PlayCanvas's own scene costs (criterion 7).   bun scripts/pc-real/engine.mjs [--gains]
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildBench, serve, weigh } from './build.mjs';
import { launch } from '../lib/harness.mjs';

const root = resolve(import.meta.dirname, '../..');
const dir = join(root, 'dist/pc-real/entries');
mkdirSync(dir, { recursive: true });
const used = [...new Set(execFileSync('grep', ['-rhoE', 'THREE\\.[A-Za-z0-9_]+', join(root, 'src/views/real'), '--include=*.js'], { encoding: 'utf8' }).match(/(?<=THREE\.)\w+/g))].filter((name) => name !== 'ShaderChunk');
const three = `import { ${used.join(', ')} } from 'three'; globalThis.x = [${used.join(', ')}];`;
const ENTRIES = {
  'three.js, what the view real takes': ['three', three],
  'three.js data and PlayCanvas (WebGL2)': ['pc', three],
  'three.js data alone': ['pc', `import { ${used.filter((name) => !/^WebGL(Renderer|CubeRenderTarget)$/.test(name)).join(', ')} } from 'three-core'; globalThis.x = [${used.filter((name) => !/^WebGL(Renderer|CubeRenderTarget)$/.test(name)).join(', ')}];`],
  'the same with PlayCanvas choosing WebGPU or WebGL2': ['pc', `${three} import { createGraphicsDevice } from 'playcanvas'; globalThis.y = createGraphicsDevice;`],
  "the same with PlayCanvas's scene, materials, lights and passes": ['pc', `${three} import { AppBase, AppOptions, CameraFrame, CameraComponentSystem, LightComponentSystem, RenderComponentSystem, StandardMaterial, Entity } from 'playcanvas'; globalThis.y = [AppBase, AppOptions, CameraFrame, CameraComponentSystem, LightComponentSystem, RenderComponentSystem, StandardMaterial, Entity];`],
};
for (const [i, [name, [which, text]]] of Object.entries(ENTRIES).entries()) {
  const entry = join(dir, `${i}.js`);
  writeFileSync(entry, text);
  const { raw, gzip, brotli } = weigh(await buildBench(which, { entry, out: `entry-${i}` }));
  console.log(`${name}: ${[raw, gzip, brotli].map((n) => (n / 1e3).toFixed(1)).join(' / ')} kB (plain, gzip, brotli)`);
}
if (process.argv.includes('--gains')) {
  await buildBench('three', { entry: join(root, 'bench/pc-real/engine/gains.html'), out: 'gains' });
  const site = serve();
  const game = await launch({ url: `${site.url}/gains/engine/gains.html`, size: [1280, 800] });
  try {
    console.log('WebGPU in this browser:', await game.page.evaluate(async () => (navigator.gpu ? Boolean(await navigator.gpu.requestAdapter().catch(() => null)) : 'none')));
    for (const [deviceType, isClustered] of [['webgl2', false], ['webgl2', true], ['webgpu', false]]) {
      const { pictures, ...told } = await game.page.evaluate((given) => window.__gains({ w: 1280, h: 800, ...given }).catch((error) => ({ error: String(error), pictures: {} })), { deviceType, isClustered });
      console.log(JSON.stringify(told));
      for (const [name, url] of Object.entries(pictures)) writeFileSync(join(root, `shots/pc-real/gain-${deviceType}${isClustered ? '-clustered' : ''}-${name.replace(/[^a-zA-Z0-9]+/g, '-')}.png`), Buffer.from(url.split(',')[1], 'base64'));
    }
  } finally {
    await game.close().catch((error) => console.log(error.message.slice(0, 2500)));
    site.close();
  }
}
