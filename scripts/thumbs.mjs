#!/usr/bin/env node
/**
 * Pose and emote thumbnails for the panel: the actual rig rendered to transparent PNGs.
 *
 *   npm run thumbs                         # every pose and emote → public/thumbs/{poses,emotes}/<id>.png
 *   npm run thumbs -- --only thumbs-up,wave   # just these ids (the scale is fixed, so they still match)
 *   npm run thumbs -- --stale              # only the missing or out-of-date ones (see check:thumbs)
 *   npm run thumbs -- --sheet              # also a contact sheet → shots/thumbs/sheet.png
 *   npm run thumbs -- --dry --frame 260    # try another spec without writing (prints each ink box)
 *
 * Spec (size, frame, stroke, emote base pose) and file names: src/render/thumbSpec.js. Rendering:
 * src/render/Thumbnailer.js, in headless Chrome on the real GPU (like scripts/shot.mjs). Each PNG
 * carries a hash of what it was rendered from, which `npm run check:thumbs` compares.
 * Exits with 1 on a page error or when a thumbnail's ink does not fit its square.
 */
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOURCE_KEY, pngInfo, sourceHash, thumbItems, withPngText } from './thumbs-lib.mjs';
import { THUMB_SPEC } from '../src/render/thumbSpec.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
  const args = { only: null, stale: false, sheet: false, dry: false, spec: {}, supersample: 2 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--only') args.only = next().split(',');
    else if (a === '--stale') args.stale = true;
    else if (a === '--sheet') args.sheet = true;
    else if (a === '--dry') args.dry = true;
    else if (a === '--frame' || a === '--stroke' || a === '--size') args.spec[a.slice(2)] = Number(next());
    else if (a === '--supersample') args.supersample = Number(next());
    else if (a === '--help' || a === '-h') {
      console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0]);
      process.exit(0);
    } else throw new Error(`Unknown argument ${a}`);
  }
  if (Object.keys(args.spec).length && !args.dry) throw new Error('--frame/--stroke/--size change the spec: use them with --dry (edit src/render/thumbSpec.js to keep them)');
  return args;
}

const args = parseArgs(process.argv.slice(2));
const publicDir = resolve(root, 'public');

/** Rendered from something else than what it shows now, or missing. */
function isStale(item) {
  const file = resolve(publicDir, item.file);
  if (!existsSync(file)) return true;
  try {
    return pngInfo(readFileSync(file)).text[SOURCE_KEY] !== sourceHash(item);
  } catch {
    return true;
  }
}

let items = thumbItems();
if (args.only) {
  const unknown = args.only.filter((id) => !items.some((item) => item.id === id));
  if (unknown.length) throw new Error(`No pose or emote named ${unknown.join(', ')}`);
  items = items.filter((item) => args.only.includes(item.id));
}
if (args.stale) items = items.filter(isStale);
if (!items.length) {
  console.log('Every thumbnail is up to date.');
  process.exit(0);
}

const server = await createServer({
  root,
  logLevel: 'error',
  cacheDir: join(tmpdir(), `byebye-hands-vite-${process.pid}`),
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { port: 0, host: '127.0.0.1', strictPort: false, hmr: false, fs: { strict: false } },
});
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 400, height: 300 } });

let problems = 0;
page.on('console', (msg) => {
  if (msg.type() === 'error' || msg.type() === 'warning') {
    if (msg.type() === 'error') problems++;
    console.log(`[page ${msg.type()}] ${msg.text()}`);
  }
});
page.on('pageerror', (err) => {
  problems++;
  console.log(`[page exception] ${err.stack || err.message}`);
});

const spec = { ...THUMB_SPEC, ...args.spec };
const results = [];
try {
  // An empty page on the dev server's origin: the renderer is imported from it, the app never runs.
  const blank = `${base}__thumbs__`;
  await page.route(blank, (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><title>thumbs</title>' }));
  await page.goto(blank);
  await page.evaluate(
    async ({ spec, supersample }) => {
      const { Thumbnailer } = await import('/src/render/Thumbnailer.js');
      window.__thumbs = new Thumbnailer({ spec, supersample });
    },
    { spec, supersample: args.supersample },
  );
  for (const item of items) {
    const result = await page.evaluate(
      async ({ kind, id }) => {
        const [{ POSES }, { EMOTES }] = await Promise.all([import('/src/poses/index.js'), import('/src/emotes/index.js')]);
        const thumbs = window.__thumbs;
        return kind === 'poses' ? thumbs.pose(POSES.find((p) => p.id === id)) : thumbs.emote(EMOTES.find((e) => e.id === id));
      },
      { kind: item.kind, id: item.id },
    );
    const png = withPngText(Buffer.from(result.dataURL.split(',')[1], 'base64'), SOURCE_KEY, sourceHash(item));
    results.push({ ...item, ...result, png });
    const box = `${result.box.width.toFixed(0)}×${result.box.height.toFixed(0)} px`;
    if (result.clipped) problems++;
    console.log(`${result.clipped ? 'CLIPPED' : 'ok     '} ${item.file.padEnd(36)} ink ${box}${args.dry ? '' : `  ${(png.length / 1024).toFixed(1)} KB`}`);
    if (!args.dry) {
      const file = resolve(publicDir, item.file);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, png);
    }
  }
  await page.evaluate(() => window.__thumbs.dispose());

  const widest = Math.max(...results.map((r) => r.box.width));
  const tallest = Math.max(...results.map((r) => r.box.height));
  console.log(`largest ink: ${widest.toFixed(0)} × ${tallest.toFixed(0)} px of ${spec.size} (frame ${spec.frame} u, stroke ${spec.stroke} u)`);

  if (args.sheet) await contactSheet(results, spec.size);
} finally {
  await browser.close();
  await server.close();
}
if (problems) {
  console.log(`${problems} problem(s)`);
  process.exitCode = 1;
}

/** shots/thumbs/sheet.png: each thumbnail at full size on the desk, then at button size on white and on ink. */
async function contactSheet(results, size) {
  const small = 52;
  const cell = size + 24;
  const cols = 6;
  const rows = Math.ceil(results.length / cols);
  const sheet = await browser.newPage({ viewport: { width: cols * cell, height: rows * (cell + small + 28) }, deviceScaleFactor: 2 });
  const tiles = results
    .map((r) => {
      const src = `data:image/png;base64,${r.png.toString('base64')}`;
      return `<figure><img class="big" src="${src}"><div class="row"><span class="w"><img src="${src}"></span><span class="k"><img src="${src}"></span></div><figcaption>${r.kind.slice(0, -1)} · ${r.id}</figcaption></figure>`;
    })
    .join('');
  await sheet.setContent(`<!doctype html><style>
    body { margin: 0; background: #16141C; display: grid; grid-template-columns: repeat(${cols}, ${cell}px); font: 500 11px ui-monospace, monospace; color: #fff; }
    figure { margin: 0; padding: 12px; }
    .big { display: block; width: ${size}px; height: ${size}px; background: #E9ECF2; border-radius: 6px; }
    .row { display: flex; gap: 8px; margin-top: 8px; }
    .row span { display: grid; place-items: center; width: ${small + 16}px; height: ${small + 12}px; border: 2px solid #16141C; border-radius: 6px; }
    .row img { width: ${small}px; height: ${small}px; }
    .w { background: #fff; }
    .k { background: #16141C; border-color: #fff !important; }
    .k img { filter: drop-shadow(0 0 0.75px #fff) drop-shadow(0 0 0.75px #fff); }
    figcaption { margin-top: 6px; }
  </style>${tiles}`);
  await sheet.waitForFunction(() => [...document.images].every((img) => img.complete));
  const file = resolve(root, 'shots/thumbs/sheet.png');
  mkdirSync(dirname(file), { recursive: true });
  await sheet.screenshot({ path: file, fullPage: true });
  console.log(file);
}
