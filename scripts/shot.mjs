#!/usr/bin/env node
/**
 * Headless screenshots of the stage, for checking poses and rendering without a browser window.
 *
 *   node scripts/shot.mjs                          # pointer, front view → shots/pointer-front.png
 *   node scripts/shot.mjs --pose peace --view right   # views: front, left, right, top, three-quarter (side = right)
 *   node scripts/shot.mjs --pose all --sheet       # every pose + shots/sheet.png contact sheet
 *   node scripts/shot.mjs --pose all --sheet --query "tiles=0"   # without the four small views
 *   node scripts/shot.mjs --pose fist --views front,three-quarter,left,top --sheet
 *   node scripts/shot.mjs --pose rest --query "rig=capsule&bones=1" --out shots/rest.png
 *   node scripts/shot.mjs --ui --size 1280x800     # include the control panel (and the pose details)
 *   node scripts/shot.mjs --pose peace --query "details=1"   # pose details without the panel
 *   node scripts/shot.mjs --mobile                 # 390×844 @2x with the panel
 *   node scripts/shot.mjs --pose stop --eval "app.rig.skeleton.setJointAngles('index_mcp',[40,0,0]); app.rig.update()"
 *
 * Starts its own Vite server on a free port, so several runs can go at once.
 * Page console errors and exceptions are printed; the exit code is 1 if any occurred.
 */
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
  const args = { pose: null, views: ['front'], size: '800x800', dpr: 1, query: '', ui: false, out: 'shots', sheet: false, evalJs: '', wait: 0 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--pose' || a === '--poses') args.pose = next();
    else if (a === '--view' || a === '--views') args.views = next().split(',');
    else if (a === '--size') args.size = next();
    else if (a === '--dpr') args.dpr = Number(next());
    else if (a === '--query') args.query = next();
    else if (a === '--ui') args.ui = true;
    else if (a === '--out') args.out = next();
    else if (a === '--sheet') args.sheet = true;
    else if (a === '--eval') args.evalJs = next();
    else if (a === '--wait') args.wait = Number(next());
    else if (a === '--mobile') Object.assign(args, { size: '390x844', dpr: 2, ui: true });
    else if (a === '--help' || a === '-h') {
      console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0]);
      process.exit(0);
    } else throw new Error(`Unknown argument ${a}`);
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
const [width, height] = args.size.split('x').map(Number);

const server = await createServer({
  root,
  logLevel: 'error',
  cacheDir: join(tmpdir(), `byebye-hands-vite-${process.pid}`),
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { port: 0, host: '127.0.0.1', strictPort: false, hmr: false, fs: { strict: false } },
});
await server.listen();
const base = server.resolvedUrls.local[0];

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: args.dpr });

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

try {
  const allIds = async () => page.evaluate(() => window.__app.poses.map((p) => p.id));
  const firstPose = args.pose && args.pose !== 'all' ? args.pose.split(',')[0] : 'pointer';
  const query = new URLSearchParams(args.query);
  query.set('pose', firstPose);
  query.set('anim', '0');
  query.set('view', args.views[0]);
  if (!query.has('ui')) query.set('ui', args.ui ? '1' : '0');
  // Pose shots stay clean: the pose details show with --ui, or with --query "details=1".
  if (!query.has('details')) query.set('details', args.ui ? '1' : '0');
  await page.goto(`${base}?${query}`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });

  const poses = args.pose === 'all' ? await allIds() : (args.pose ?? firstPose).split(',');
  const single = poses.length === 1 && args.views.length === 1 && extname(args.out) === '.png';
  const outDir = single ? dirname(args.out) : args.out;
  mkdirSync(resolve(root, outDir), { recursive: true });

  const shots = [];
  for (const pose of poses) {
    for (const view of args.views) {
      const info = await page.evaluate(
        async ({ pose, view, evalJs }) => {
          const app = window.__app;
          app.setView(view, { resetTiles: true }); // the same small views whatever was shot before
          await app.setPose(pose, { animate: false });
          if (evalJs) {
            new Function('app', 'THREE', evalJs)(app, app.THREE);
            app.requestRender();
          }
          await app.whenSettled();
          const pc = app.poseController;
          return { pose: app.settings.pose, view: app.settings.view, hotspot: pc.hotspot ?? null };
        },
        { pose, view, evalJs: args.evalJs },
      );
      if (args.wait) await page.waitForTimeout(args.wait);
      const file = single ? resolve(root, args.out) : resolve(root, outDir, `${pose}-${view}.png`);
      const buffer = await page.screenshot({ path: file });
      shots.push({ ...info, file, buffer });
      console.log(`${file}  (pose=${info.pose} view=${info.view} hotspot=${info.hotspot})`);
    }
  }

  if (args.sheet && shots.length > 1) {
    const cols = Math.min(4, shots.length);
    const tile = 400;
    const sheetPage = await browser.newPage({ viewport: { width: cols * tile, height: Math.ceil(shots.length / cols) * (tile + 28) } });
    await sheetPage.setContent('<body style="margin:0;background:#16141C"><canvas id="c"></canvas></body>');
    await sheetPage.evaluate(
      async ({ items, cols, tile }) => {
        const c = document.getElementById('c');
        const rows = Math.ceil(items.length / cols);
        c.width = cols * tile;
        c.height = rows * (tile + 28);
        const g = c.getContext('2d');
        g.fillStyle = '#16141C';
        g.fillRect(0, 0, c.width, c.height);
        for (const [i, it] of items.entries()) {
          const img = new Image();
          img.src = `data:image/png;base64,${it.b64}`;
          await img.decode();
          const x = (i % cols) * tile;
          const y = Math.floor(i / cols) * (tile + 28);
          const s = Math.min(tile / img.width, tile / img.height);
          g.drawImage(img, x + (tile - img.width * s) / 2, y + 28, img.width * s, img.height * s);
          g.fillStyle = '#FFFFFF';
          g.font = '500 15px ui-monospace, monospace';
          g.fillText(`${it.label}`, x + 10, y + 19);
        }
      },
      { items: shots.map((s) => ({ b64: s.buffer.toString('base64'), label: `${s.pose} · ${s.view}` })), cols, tile },
    );
    const sheetFile = resolve(root, outDir, 'sheet.png');
    await sheetPage.locator('#c').screenshot({ path: sheetFile });
    console.log(`${sheetFile}  (contact sheet)`);
  }
} finally {
  await browser.close();
  await server.close();
}
if (problems) {
  console.log(`${problems} page error(s)`);
  process.exitCode = 1;
}
