#!/usr/bin/env node
/**
 * Production server for the Vite build (dist/), with no dependency beyond Node itself:
 *
 *   npm run build && npm run serve          # http://127.0.0.1:8080
 *   PORT=4000 DIST=/path/to/dist npm run serve
 *
 * - Serves only the files that were in DIST at startup: the index is built once, so a request path
 *   is a map lookup, never a filesystem path (no traversal, no stat per request).
 * - Content types by extension (.wasm is application/wasm, which WebAssembly.instantiateStreaming
 *   requires). Strong ETags from the content; If-None-Match gives 304.
 * - Caching: Vite's hashed files under /assets/ are immutable for a year; index.html (and the 404
 *   page) are no-cache, so a deploy shows at once; other public files (thumbs) for 10 minutes.
 * - Compression: the .br/.gz files server/precompress.mjs writes next to a file are sent when the
 *   client accepts them; without them, compressible files are compressed on the fly.
 * - Security headers on every response: a CSP built from what the app loads (Google Fonts, the hand
 *   model on storage.googleapis.com, WebAssembly, the inline <style> of index.html by hash),
 *   Permissions-Policy camera=(self), HSTS, nosniff, Referrer-Policy, COOP.
 * - GET /healthz: {"status":"ok","release":…,"instance":…}; 503 "draining" once shutdown began.
 * - SIGTERM/SIGINT: /healthz turns 503 at once (Traefik's health check takes this instance out of
 *   rotation), requests are still served for DRAIN_MS, then the server closes and waits for open
 *   requests (at most 10 s more).
 *
 * Environment: PORT (8080), HOST (127.0.0.1; the container sets 0.0.0.0), DIST (../dist from this
 * file), RELEASE and INSTANCE (reported by /healthz), DRAIN_MS (0; the container sets 5000),
 * HSTS (1; 0 turns it off), CSP_CONNECT_SRC (extra origins the page may fetch, e.g. a self-hosted
 * hand model elsewhere), FRAME_ANCESTORS (who may embed the page), LOG_REQUESTS (1 logs each one).
 */
import { createHash } from 'node:crypto';
import { createReadStream, readFileSync, readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { pipeline } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { constants as zlibConstants, createBrotliCompress, createGzip } from 'node:zlib';

const env = process.env;
const PORT = Number(env.PORT ?? 8080);
const HOST = env.HOST ?? '127.0.0.1';
const DIST = resolve(env.DIST ?? join(dirname(fileURLToPath(import.meta.url)), '..', 'dist'));
const RELEASE = env.RELEASE || 'dev';
const INSTANCE = env.INSTANCE || '';
const DRAIN_MS = Number(env.DRAIN_MS ?? 0);
const CLOSE_GRACE_MS = 10_000;
const LOG_REQUESTS = env.LOG_REQUESTS === '1';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.task': 'application/octet-stream',
  '.tflite': 'application/octet-stream',
};
/** Worth compressing on the fly when no precompressed file exists. */
const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.map', '.webmanifest', '.txt', '.xml', '.svg', '.wasm']);
const ENCODINGS = [
  { name: 'br', ext: '.br' },
  { name: 'gzip', ext: '.gz' },
];

// ── Security headers ─────────────────────────────────────────────────────────────────────────────

const sha256 = (text) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`;
const words = (value) => (value ?? '').split(/[\s,]+/).filter(Boolean);

/** CSP for this app: what index.html and the code load (see docs/DEPLOY.md, "Headers"). */
function contentSecurityPolicy(indexHtml) {
  const inline = (tag) => [...indexHtml.matchAll(new RegExp(`<${tag}(?![^>]*\\bsrc=)[^>]*>([\\s\\S]*?)</${tag}>`, 'gi'))].map((m) => sha256(m[1]));
  const directives = {
    'default-src': ["'self'"],
    // 'wasm-unsafe-eval': MediaPipe compiles its WebAssembly; no JS eval is allowed.
    'script-src': ["'self'", "'wasm-unsafe-eval'", ...inline('script')],
    // <style> elements: the inline one of index.html by hash, and Google Fonts' stylesheet.
    'style-src': ["'self'", ...inline('style'), 'https://fonts.googleapis.com'],
    // style="" attributes (the UI sets some, e.g. colour swatches); they cannot run script.
    'style-src-attr': ["'unsafe-inline'"],
    'font-src': ["'self'", 'https://fonts.gstatic.com'],
    'img-src': ["'self'", 'data:', 'blob:'],
    'media-src': ["'self'", 'blob:', 'mediastream:'],
    // The hand model comes from Google's model storage unless VITE_HAND_MODEL_URL self-hosts it.
    'connect-src': ["'self'", 'https://storage.googleapis.com', ...words(env.CSP_CONNECT_SRC)],
    'worker-src': ["'self'", 'blob:'],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    // ui=0 makes the stage the whole page for embeds: allowed on bye-bye.ca sites only.
    'frame-ancestors': words(env.FRAME_ANCESTORS ?? "'self' https://bye-bye.ca https://*.bye-bye.ca"),
  };
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(' ')}`)
    .join('; ');
}

/** Headers every response carries. */
function securityHeaders(csp) {
  const headers = {
    'Content-Security-Policy': csp,
    // Only the camera, only this origin (the capture panel); the rest explicitly off.
    'Permissions-Policy': 'camera=(self), microphone=(), geolocation=(), payment=(), usb=()',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin',
  };
  // Browsers ignore HSTS over plain http, so it is harmless locally. No includeSubDomains: the
  // other *.bye-bye.ca sites decide for themselves.
  if (env.HSTS !== '0') headers['Strict-Transport-Security'] = 'max-age=31536000';
  return headers;
}

// ── The file index ───────────────────────────────────────────────────────────────────────────────

function etagOf(buffer, suffix = '') {
  return `"${createHash('sha256').update(buffer).digest('base64url').slice(0, 27)}${suffix}"`;
}

function cacheControl(urlPath) {
  if (urlPath === '/index.html') return 'no-cache';
  if (urlPath.startsWith('/assets/')) return 'public, max-age=31536000, immutable';
  return 'public, max-age=600';
}

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name.startsWith('.')) return [];
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return walk(path);
    return entry.isFile() ? [path] : [];
  });
}

/** url path → { file, size, type, etag, cache, variants: { br|gzip: { file, size, etag } } } */
function buildIndex(root) {
  const files = walk(root);
  const present = new Set(files);
  const index = new Map();
  for (const file of files) {
    const ext = extname(file);
    const encoding = ENCODINGS.find((e) => e.ext === ext);
    if (encoding && present.has(file.slice(0, -ext.length))) continue; // a variant, attached below
    const urlPath = `/${relative(root, file).split(sep).join('/')}`;
    const content = readFileSync(file);
    const entry = {
      file,
      size: content.length,
      type: TYPES[ext] ?? 'application/octet-stream',
      ext,
      etag: etagOf(content),
      cache: cacheControl(urlPath),
      variants: {},
    };
    for (const { name, ext: variantExt } of ENCODINGS) {
      const variant = file + variantExt;
      if (!present.has(variant)) continue;
      entry.variants[name] = { file: variant, size: statSync(variant).size, etag: `${entry.etag.slice(0, -1)}-${name}"` };
    }
    index.set(urlPath, entry);
  }
  return index;
}

// ── Requests ─────────────────────────────────────────────────────────────────────────────────────

/** The client's acceptable encodings with their q values (q=0 excluded). */
function acceptedEncodings(header = '') {
  const accepted = new Map();
  for (const part of header.split(',')) {
    const [token, ...params] = part.trim().toLowerCase().split(';');
    if (!token) continue;
    const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
    accepted.set(token, q ? Number(q.slice(2)) || 0 : 1);
  }
  const ok = (name) => (accepted.has(name) ? accepted.get(name) > 0 : (accepted.get('*') ?? 0) > 0);
  return { br: ok('br'), gzip: ok('gzip') };
}

function etagMatches(header, etag) {
  if (!header) return false;
  if (header.trim() === '*') return true;
  return header.split(',').some((tag) => tag.trim().replace(/^W\//, '') === etag);
}

let draining = false;

function startServer() {
  const index = buildIndex(DIST);
  const indexEntry = index.get('/index.html');
  if (!indexEntry) throw new Error(`No index.html in ${DIST}: run npm run build first`);
  const csp = contentSecurityPolicy(readFileSync(indexEntry.file, 'utf8'));
  const baseHeaders = securityHeaders(csp);
  const notFoundPage = Buffer.from('<!doctype html><meta charset="utf-8"><title>Not found</title><p>Not found. <a href="/">Bye Bye Hands</a></p>\n');

  // While draining, every response closes its connection so Traefik reconnects to the other instance.
  const head = (res, status, headers) => res.writeHead(status, { ...baseHeaders, ...headers, ...(draining ? { Connection: 'close' } : {}) });

  function send(req, res, status, headers, body) {
    head(res, status, headers);
    res.end(req.method === 'HEAD' ? undefined : body);
  }

  function serveFile(req, res, entry) {
    const accept = acceptedEncodings(req.headers['accept-encoding']);
    const precompressed = ENCODINGS.map((e) => e.name).find((name) => entry.variants[name] && accept[name]);
    // On the fly only for a build that was not precompressed (a local `vite build`).
    const compressOnTheFly = !Object.keys(entry.variants).length && COMPRESSIBLE.has(entry.ext) && entry.size >= 1024;
    const onTheFly = compressOnTheFly ? (accept.br ? 'br' : accept.gzip ? 'gzip' : null) : null;
    const encoding = precompressed ?? onTheFly;
    const variant = precompressed ? entry.variants[precompressed] : null;
    const etag = variant ? variant.etag : encoding ? `${entry.etag.slice(0, -1)}-${encoding}"` : entry.etag;
    const validators = { 'Cache-Control': entry.cache, ETag: etag };
    if (Object.keys(entry.variants).length || COMPRESSIBLE.has(entry.ext)) validators.Vary = 'Accept-Encoding';
    if (etagMatches(req.headers['if-none-match'], etag)) return send(req, res, 304, validators);

    const headers = { ...validators, 'Content-Type': entry.type };
    if (encoding) headers['Content-Encoding'] = encoding;
    if (!onTheFly) headers['Content-Length'] = String(variant ? variant.size : entry.size);
    head(res, 200, headers);
    if (req.method === 'HEAD') return res.end();

    const streams = [createReadStream(variant ? variant.file : entry.file)];
    if (onTheFly === 'br') streams.push(createBrotliCompress({ params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 5 } }));
    if (onTheFly === 'gzip') streams.push(createGzip({ level: 6 }));
    pipeline(...streams, res, (error) => {
      if (error && error.code !== 'ERR_STREAM_PREMATURE_CLOSE') console.error(`hands: ${req.url}: ${error.message}`);
    });
  }

  function handle(req, res) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return send(req, res, 405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' }, 'Method not allowed\n');
    }
    let path;
    try {
      path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    } catch {
      return send(req, res, 400, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Bad request\n');
    }
    if (path === '/healthz') {
      const body = JSON.stringify({ status: draining ? 'draining' : 'ok', release: RELEASE, instance: INSTANCE, uptime: Math.round(process.uptime()) });
      return send(req, res, draining ? 503 : 200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, `${body}\n`);
    }
    if (path.endsWith('/')) path += 'index.html';
    const entry = index.get(path);
    if (entry) return serveFile(req, res, entry);
    return send(req, res, 404, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }, notFoundPage);
  }

  const server = createServer((req, res) => {
    if (LOG_REQUESTS) res.on('finish', () => console.log(`${req.method} ${req.url} ${res.statusCode}`));
    try {
      handle(req, res);
    } catch (error) {
      console.error(`hands: ${req.url}: ${error.stack || error.message}`);
      if (!res.headersSent) send(req, res, 500, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Server error\n');
      else res.destroy();
    }
  });
  // Longer than Traefik's idle timeout for backend connections (90 s), so Node never closes a
  // keep-alive connection at the moment Traefik reuses it (which shows as a 502).
  server.keepAliveTimeout = 95_000;
  server.headersTimeout = 96_000;

  server.listen(PORT, HOST, () => {
    const files = [...index.values()];
    const bytes = files.reduce((sum, e) => sum + e.size, 0);
    console.log(`hands: release ${RELEASE}${INSTANCE ? ` (${INSTANCE})` : ''} serving ${files.length} files (${(bytes / 1e6).toFixed(1)} MB) from ${DIST} on http://${HOST}:${PORT}`);
  });

  let stopping = false;
  const shutdown = (signal) => {
    if (stopping) {
      if (signal === 'SIGINT') process.exit(130);
      return;
    }
    stopping = true;
    draining = true;
    console.log(`hands: ${signal}: draining for ${DRAIN_MS} ms, then closing`);
    setTimeout(() => {
      server.close(() => {
        console.log('hands: closed');
        process.exit(0);
      });
      server.closeIdleConnections();
      setTimeout(() => {
        server.closeAllConnections();
        process.exit(0);
      }, CLOSE_GRACE_MS).unref();
    }, DRAIN_MS);
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  return server;
}

startServer();
