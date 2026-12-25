/**
 * A build of the game served the way the live site serves it, for the checks of auto-update
 * (ARCHITECTURE §2): index.html and version.json are asked for again each time, the assets are kept
 * for good, and an unknown path outside the assets answers with index.html. With `isKept` version.json is kept too, for good, by the
 * browser and by a cache on the way to it, as a site that is set up wrongly would: only who asks for a fresh one gets it.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../..');

/** → { url, release() → version, version, setVersionFile(text), isKept, asked: the headers of each request for version.json, close() } */
export function serveSite() {
  const dir = mkdtempSync(join(tmpdir(), 'ttg-site-'));
  const file = join(dir, 'version.json');
  // Its own process, with the command of a release: the dev server of the harness leaves its mode in this one.
  const release = () => {
    const { NODE_ENV: _, ...env } = process.env;
    const { status, stderr } = spawnSync('bun', ['--bun', 'vite', 'build', '--outDir', dir, '--emptyOutDir', '--logLevel', 'error'], { cwd: root, env, encoding: 'utf8' });
    if (status !== 0) throw new Error(`build failed: ${stderr}`);
    return JSON.parse(readFileSync(file, 'utf8')).version;
  };
  release();
  const asked = [];
  let isKept = false;
  /** version.json in the cache on the way. */
  let copy = null;
  const server = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    async fetch(request) {
      const { pathname } = new URL(request.url);
      const asset = pathname.startsWith('/assets/');
      if (pathname === '/version.json') {
        asked.push(Object.fromEntries(request.headers));
        if (isKept) {
          if (!copy || /no-cache|no-store/.test(request.headers.get('cache-control'))) copy = readFileSync(file, 'utf8');
          return new Response(copy, { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=31536000' } });
        }
      }
      const found = Bun.file(join(dir, pathname));
      if (pathname !== '/' && (await found.exists())) {
        return new Response(found, { headers: { 'cache-control': asset ? 'public, max-age=31536000, immutable' : 'no-cache' } });
      }
      if (asset) return new Response('', { status: 404 });
      return new Response(Bun.file(join(dir, 'index.html')), { headers: { 'cache-control': 'no-cache' } });
    },
  });
  return {
    url: `http://127.0.0.1:${server.port}/`,
    /** Build again in place: a new version is out. */
    release,
    get version() {
      return JSON.parse(readFileSync(file, 'utf8')).version;
    },
    asked,
    get isKept() {
      return isKept;
    },
    set isKept(to) {
      isKept = to;
      copy = null;
    },
    setVersionFile: (text) => (text === null ? rmSync(file) : writeFileSync(file, text)),
    close() {
      server.stop(true);
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
