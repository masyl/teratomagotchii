/**
 * The bench of the view `real` (bench/pc-real), built twice as a player would load it: with three.js, and with PlayCanvas in the place of three's renderer
 * (src/pc/real). `bun scripts/pc-real/build.mjs` builds both into dist/pc-real/<three|pc> and says what each weighs; `buildBench(which)` is for the other scripts.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { build } from 'vite';

const root = resolve(import.meta.dirname, '../..');
export const SHIM = {
  resolve: {
    alias: [
      { find: /^three$/, replacement: join(root, 'src/pc/real/three.js') },
      { find: /^three-core$/, replacement: join(root, 'node_modules/three/build/three.core.js') },
    ],
  },
};
/** entry: a page or a module of its own instead of the bench. */
export async function buildBench(which, { minify = true, entry = join(root, 'bench/pc-real/index.html'), out = which, more = {} } = {}) {
  const outDir = join(root, 'dist/pc-real', out);
  await build({
    configFile: false, root: join(root, 'bench/pc-real'), base: './', logLevel: 'error', ...(which === 'pc' ? SHIM : {}), worker: { format: 'es' }, ...more,
    build: { outDir, emptyOutDir: true, minify, target: 'es2022', chunkSizeWarningLimit: 1e5, rollupOptions: { input: entry } },
  });
  return outDir;
}
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((one) => (one.isDirectory() ? walk(join(dir, one.name)) : [join(dir, one.name)]));
/** All scripts of a build. → { raw, gzip, brotli, files } */
export function weigh(dir) {
  const files = walk(dir).filter((file) => file.endsWith('.js'));
  const sum = { raw: 0, gzip: 0, brotli: 0, files: files.map((file) => `${file.slice(dir.length + 1)} ${(statSync(file).size / 1e3).toFixed(0)}`) };
  for (const file of files) {
    const text = readFileSync(file);
    sum.raw += text.length;
    sum.gzip += gzipSync(text, { level: 9 }).length;
    sum.brotli += brotliCompressSync(text, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length;
  }
  return sum;
}
/** Serves both builds. → { url, close() } */
export function serve() {
  const server = Bun.serve({
    port: 0, hostname: '127.0.0.1',
    async fetch(request) {
      const { pathname } = new URL(request.url);
      const file = Bun.file(join(root, 'dist/pc-real', pathname.endsWith('/') ? `${pathname}index.html` : pathname));
      return (await file.exists()) ? new Response(file) : new Response('no', { status: 404 });
    },
  });
  return { url: `http://127.0.0.1:${server.port}`, close: () => server.stop(true) };
}
if (import.meta.main) for (const which of ['three', 'pc']) {
  const { files, ...sum } = weigh(await buildBench(which));
  console.log(which, Object.entries(sum).map(([key, n]) => `${key} ${(n / 1e3).toFixed(1)} kB`).join(', '), `\n  ${files.join(', ')}`);
}
/** The whole game, as it is released, with one or the other: into dist/pc-real/app-<which>. With PlayCanvas only the view `real` works (`?view=real`). */
export async function buildApp(which) {
  const outDir = join(root, 'dist/pc-real', `app-${which}`);
  await build({ root, base: './', logLevel: 'error', ...(which === 'pc' ? SHIM : {}), build: { outDir, emptyOutDir: true, chunkSizeWarningLimit: 1e5 } });
  return outDir;
}
