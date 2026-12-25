#!/usr/bin/env bun
/** What each way to use an engine costs a phone in bytes: small entries under bench/pc-pixel/bytes, built as the game is. No browser. */
import { brotliCompressSync, gzipSync } from 'node:zlib';
import { build } from 'vite';

for (const name of process.argv[2]?.split(',') ?? ['three-gl', 'three-core', 'device-gl', 'device-both', 'scene', 'all']) {
  const { output } = await build({
    configFile: false,
    logLevel: 'error',
    build: { write: false, rolldownOptions: { input: `bench/pc-pixel/bytes/${name}.js` } },
  });
  const code = output.map((o) => o.code ?? '').join('');
  const kb = (n) => (n / 1024).toFixed(1).padStart(7);
  console.log(`${name.padEnd(12)} ${kb(code.length)} KB   gzip ${kb(gzipSync(code, { level: 9 }).length)}   brotli ${kb(brotliCompressSync(code).length)}`);
}
