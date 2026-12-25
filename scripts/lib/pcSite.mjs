/** The game built for the trial of PlayCanvas (bench/pc-pixel/vite.config.js), and served with brotli as the live site is, so that bytes and times are those of a player. */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { brotliCompressSync } from 'node:zlib';

const root = resolve(import.meta.dirname, '../..');
const KINDS = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', webmanifest: 'application/manifest+json' };

/** `today`: with three.js as the game has it, for the comparison. → { url, sent: what was asked for, in order, bytes(path), close() } */
export function serveTrial({ today = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'ttg-pc-'));
  const { NODE_ENV: _, ...env } = process.env;
  const { status, stderr } = spawnSync('bun', ['--bun', 'vite', 'build', ...(today ? [] : ['--config', 'bench/pc-pixel/vite.config.js']), '--outDir', dir, '--emptyOutDir', '--logLevel', 'error'], { cwd: root, env, encoding: 'utf8' });
  if (status !== 0) throw new Error(`build failed: ${stderr}`);
  const packed = new Map();
  const sent = [];
  const server = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    async fetch(request) {
      const { pathname } = new URL(request.url);
      const path = join(dir, pathname === '/' ? 'index.html' : pathname);
      if (!(await Bun.file(path).exists())) return new Response('', { status: 404 });
      if (!packed.has(path)) packed.set(path, brotliCompressSync(readFileSync(path)));
      sent.push(pathname);
      return new Response(packed.get(path), { headers: { 'content-type': KINDS[path.split('.').pop()] ?? 'application/octet-stream', 'content-encoding': 'br', 'cache-control': 'no-store' } });
    },
  });
  return {
    url: `http://127.0.0.1:${server.port}/`,
    sent,
    bytes: (pathname) => ({ brotli: packed.get(join(dir, pathname))?.length ?? 0, raw: Bun.file(join(dir, pathname)).size, gzip: Bun.gzipSync(readFileSync(join(dir, pathname))).length }),
    close() {
      server.stop(true);
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
