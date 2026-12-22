#!/usr/bin/env node
/**
 * Writes Brotli (.br) and gzip (.gz) copies next to every compressible file of a build, for
 * server/server.mjs to send as they are:
 *
 *   node server/precompress.mjs [dist]       (npm run precompress, after npm run build)
 *
 * Brotli quality 11 up to 2 MB, 10 above (the two MediaPipe .wasm files: 11 would take 15 s each
 * for 3 % less); gzip level 9. A copy that saves less than 5 % is not written. Files run in
 * parallel on libuv's thread pool.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join, relative, resolve } from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, constants, gzip } from 'node:zlib';

const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.map', '.webmanifest', '.txt', '.xml', '.svg', '.wasm']);
const MIN_BYTES = 1024;
const KEEP_RATIO = 0.95;

const root = resolve(process.argv[2] ?? 'dist');
const brotli = promisify(brotliCompress);
const gz = promisify(gzip);

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : e.isFile() ? [join(dir, e.name)] : []));

const files = walk(root).filter((f) => COMPRESSIBLE.has(extname(f)));
const started = Date.now();
let written = 0;
let before = 0;
let after = 0;

await Promise.all(
  files.map(async (file) => {
    const content = readFileSync(file);
    if (content.length < MIN_BYTES) return;
    const quality = content.length > 2e6 ? 10 : 11;
    const [br, gzipped] = await Promise.all([
      brotli(content, { params: { [constants.BROTLI_PARAM_QUALITY]: quality, [constants.BROTLI_PARAM_SIZE_HINT]: content.length } }),
      gz(content, { level: 9 }),
    ]);
    for (const [ext, out] of [['.br', br], ['.gz', gzipped]]) {
      if (out.length > content.length * KEEP_RATIO) continue;
      writeFileSync(file + ext, out);
      written++;
    }
    before += content.length;
    after += br.length;
    if (content.length > 1e6) console.log(`  ${relative(root, file)}: ${(content.length / 1e6).toFixed(1)} MB → br ${(br.length / 1e6).toFixed(1)} MB`);
  }),
);
console.log(`precompress: ${written} files written for ${files.length} candidates in ${relative(process.cwd(), root) || '.'}, ${(before / 1e6).toFixed(1)} MB → ${(after / 1e6).toFixed(1)} MB (br), ${((Date.now() - started) / 1000).toFixed(1)} s`);
