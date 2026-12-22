#!/usr/bin/env node
/**
 * Capture smoke test: the Capture panel end to end in headless Chrome with a fake camera (no
 * webcam, nothing to download but the hand model the panel itself fetches):
 *
 *   node scripts/capture-smoke.mjs                      # splayed: a right hand, then a left one
 *   node scripts/capture-smoke.mjs --pose wave,vulcan
 *   node scripts/capture-smoke.mjs --image my-hand.jpg  # your own photo as the camera instead
 *   node scripts/capture-smoke.mjs --preview            # the camera runs against a production build
 *
 * The camera's picture is a render of the rig itself, skin-toned, without the ink outline, at 40 %
 * zoom (MediaPipe does not see the white glove; see docs/research/improvements/07-hand-tracking.md
 * §4.9), turned into Y4M with ffmpeg and given to Chrome as its camera
 * (--use-file-for-fake-video-capture); the left-hand run flips it, so the same pose must come back.
 * Through the real panel: Use my camera → a hand found → the live glove vs the rendered pose
 * (facing and flex errors, reported: MediaPipe's depth on renders is biased, so the gates are
 * loose) → Capture in 3 → the capture is on the stage and in the editor → Save to Mine (stored)
 * → Stop camera (tracks stopped). Then a blocked camera must show its message.
 * Writes shots/capture/*. Exit code 1 on a failed check or a page console error.
 */
import { build, createServer, preview } from 'vite';
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { facingToQuaternion } from '../src/rig/skeleton.js';
import { getPose } from '../src/poses/index.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(root, 'shots/capture');
const GPU = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'];
const SKIN = '#D9A27E';

const argv = process.argv.slice(2);
const option = (name, fallback) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : fallback;
};
if (argv.includes('--help') || argv.includes('-h')) {
  console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0]);
  process.exit(0);
}
const image = option('--image', null);
const poses = image ? ['image'] : option('--pose', 'splayed').split(',');

let failures = 0;
function check(label, ok, detail = '') {
  if (!ok) failures++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? `  (${detail})` : ''}`);
}

mkdirSync(OUT, { recursive: true });
const server = await createServer({
  root,
  logLevel: 'error',
  cacheDir: join(tmpdir(), `byebye-hands-vite-${process.pid}`),
  server: { port: 0, host: '127.0.0.1', strictPort: false, hmr: false, fs: { strict: false } },
});
await server.listen();
/** The dev server renders the camera's picture; the panel runs on it too, or on a build with --preview. */
const devBase = server.resolvedUrls.local[0];
let built = null;
if (argv.includes('--preview')) {
  const outDir = join(tmpdir(), `byebye-hands-dist-${process.pid}`);
  await build({ root, logLevel: 'error', build: { outDir, emptyOutDir: true } });
  built = await preview({ root, logLevel: 'error', build: { outDir }, preview: { port: 0, host: '127.0.0.1', strictPort: false } });
}
const base = built ? built.resolvedUrls.local[0] : devBase;

/** Console errors and exceptions of a page, printed and counted. */
function watch(page, tag) {
  page.on('console', (msg) => {
    if (msg.type() !== 'error' && msg.type() !== 'warning') return;
    if (msg.type() === 'error') failures++;
    console.log(`[${tag} ${msg.type()}] ${msg.text()}`);
  });
  page.on('pageerror', (err) => {
    failures++;
    console.log(`[${tag} exception] ${err.stack || err.message}`);
  });
}

/** The rig in `pose`, skin-toned, no outline, 40 % zoom, as a 640×480 PNG. */
async function renderHand(pose, png) {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: GPU });
  try {
    const page = await browser.newPage({ viewport: { width: 640, height: 480 } });
    watch(page, 'render');
    const q = `pose=${pose}&ui=0&anim=0&tiles=0&details=0&hotspot=0&handCursor=0&helper=0&outline=0&castShadow=0&zoom=40&bg=white`;
    await page.goto(`${devBase}?${q}`);
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });
    await page.evaluate(async (fill) => {
      const { setHandFill } = await import('/src/render/materials.js');
      setHandFill(window.__app.material, fill);
      await window.__app.whenSettled();
    }, SKIN);
    await page.screenshot({ path: png });
  } finally {
    await browser.close();
  }
}

/** A still picture as a 1 s Y4M clip (Chrome loops it), mirrored with `flip`. */
function toY4m(picture, y4m, flip) {
  const filters = ['scale=640:480:force_original_aspect_ratio=decrease', 'pad=640:480:(ow-iw)/2:(oh-ih)/2:white', ...(flip ? ['hflip'] : [])];
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-loop', '1', '-i', picture, '-vf', filters.join(','), '-t', '1', '-r', '30', '-pix_fmt', 'yuv420p', y4m]);
}

const D2R = Math.PI / 180;
const facingError = (a, b) => (2 * Math.acos(Math.min(1, Math.abs(facingToQuaternion(a).dot(facingToQuaternion(b)))))) / D2R;

/** The panel with `y4m` as the camera: live, capture, save, stop. */
async function runCamera(y4m, { name, truth, hand }) {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: [...GPU, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${y4m}`],
  });
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await context.grantPermissions(['camera'], { origin: new URL(base).origin });
    const page = await context.newPage();
    watch(page, name);
    const fetched = [];
    page.on('request', (r) => fetched.push(r.url()));
    await page.goto(`${base}?anim=0`);
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });
    await page.waitForTimeout(500);
    const early = fetched.filter((u) => /mediapipe|vision|hand_landmarker/i.test(u));
    check(`${name}: nothing of the tracker loads before the click`, !early.length, early.join(', ') || 'none');
    const section = page.locator('.bb-capture');
    await section.scrollIntoViewIfNeeded();
    const t0 = Date.now();
    const clickedAt = fetched.length;
    await page.getByRole('button', { name: 'Use my camera' }).click();
    let found = true;
    try {
      await page.waitForFunction(() => /hand found/.test(document.querySelector('.bb-capture-status')?.textContent ?? ''), null, { timeout: 60000 });
    } catch {
      found = false;
    }
    const status = await page.locator('.bb-capture-status').textContent();
    check(`${name}: a hand is found`, found, `${status} — ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    const thirdParty = [...new Set(fetched.slice(clickedAt).filter((u) => !u.startsWith(base)).map((u) => new URL(u).host))];
    check(`${name}: only the hand model comes from outside`, thirdParty.every((h) => h === 'storage.googleapis.com'), thirdParty.join(', ') || 'none');
    if (!found) {
      await page.screenshot({ path: join(OUT, `${name}-nohand.png`) });
      return;
    }
    await page.waitForTimeout(1500); // the 1€ filter settles on a still picture
    const live = await page.evaluate(() => {
      const app = window.__app;
      const pose = app.poseController.pose;
      return { id: app.settings.pose, root: pose.root, joints: pose.joints, chip: document.querySelector('.bb-capture-chip').textContent };
    });
    check(`${name}: the glove follows`, live.id === 'capture-live', `${live.id}; ${live.chip}`);
    if (truth) {
      const fe = facingError(truth.root, live.root);
      const flex = Object.keys(live.joints)
        .map((j) => Math.abs((truth.joints?.[j]?.[0] ?? 0) - live.joints[j][0]))
        .sort((a, b) => a - b);
      const median = flex[Math.floor(flex.length / 2)];
      const row = (keys) => keys.map((j) => `${j} ${live.joints[j].map((v) => v.toFixed(0)).join('/')} (${(truth.joints?.[j] ?? [0, 0, 0]).join('/')})`).join(', ');
      console.log(`     root ${live.root.map((v) => v.toFixed(0)).join(', ')} vs ${truth.root.join(', ')}; median |Δflex| ${median.toFixed(1)}°`);
      console.log(`     ${row(['index_mcp', 'middle_mcp', 'ring_mcp', 'pinky_mcp'])}`);
      console.log(`     ${row(['thumb_cmc', 'thumb_mcp', 'thumb_ip', 'index_pip', 'ring_cmc', 'pinky_cmc'])}`);
      check(`${name}: facing within 45° of the render`, fe < 45, `${fe.toFixed(1)}°`);
      check(`${name}: joints near the render`, median < 20, `median |Δflex| ${median.toFixed(1)}°`);
    }
    await page.screenshot({ path: join(OUT, `${name}-live.png`) });
    await section.screenshot({ path: join(OUT, `${name}-panel.png`) });

    // Follow off: the glove keeps the last frame, and the editor gets that same frame.
    await page.locator('.bb-capture .bb-toggle', { hasText: 'Follow my hand' }).click();
    const frozen = await page.evaluate(() => ({
      shown: window.__app.poseController.pose.root.map((v) => Math.round(v * 10) / 10),
      editor: [...document.querySelectorAll('.bb-editor .bb-joint--facing .bb-number')].map((n) => Number(n.value)),
    }));
    check(`${name}: follow off hands the shown frame to the editor`, frozen.shown.every((v, k) => Math.abs(v - frozen.editor[k]) < 0.11), `${frozen.shown} / ${frozen.editor}`);

    await page.getByRole('button', { name: 'Capture in 3' }).click();
    await page.waitForTimeout(1200);
    await section.screenshot({ path: join(OUT, `${name}-countdown.png`) });
    await page.waitForFunction(() => window.__app.settings.pose === 'capture', null, { timeout: 8000 });
    const captured = await page.evaluate(() => ({
      status: document.querySelector('.bb-capture-status').textContent,
      editorOpen: document.querySelector('.bb-editor').open,
      editorPose: document.querySelector('.bb-editor-pose').textContent,
    }));
    check(`${name}: captured into the editor`, captured.editorOpen && captured.editorPose === 'Capture', captured.status);
    await page.screenshot({ path: join(OUT, `${name}-captured.png`) });

    await page.locator('.bb-capture-name').fill(`Smoke ${name}`);
    await page.getByRole('button', { name: 'Save to Mine' }).click();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('bb-hands:mine') ?? '{}'));
    const last = saved.poses?.at(-1);
    check(`${name}: saved to Mine`, last?.label === `Smoke ${name}` && Array.isArray(last.root), last?.id ?? 'nothing stored');
    await section.screenshot({ path: join(OUT, `${name}-mine.png`) });

    await page.getByRole('button', { name: 'Stop camera' }).click();
    const stopped = await page.evaluate(() => document.querySelector('.bb-capture-video').srcObject === null);
    check(`${name}: camera stopped`, stopped);
  } finally {
    await browser.close();
  }
}

/** No camera permission: the panel says so. */
async function runDenied() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: [...GPU, '--use-fake-device-for-media-stream', '--deny-permission-prompts'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    watch(page, 'denied');
    await page.goto(`${base}?anim=0`);
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });
    await page.getByRole('button', { name: 'Use my camera' }).click();
    await page.waitForFunction(() => /blocked|cannot/.test(document.querySelector('.bb-capture-status')?.textContent ?? ''), null, { timeout: 15000 }).catch(() => {});
    const status = await page.locator('.bb-capture-status').textContent();
    check('denied camera: the panel says so', /blocked/i.test(status), status);
    await page.locator('.bb-capture').screenshot({ path: join(OUT, 'denied-panel.png') });
  } finally {
    await browser.close();
  }
}

try {
  for (const pose of poses) {
    const png = join(OUT, `${pose}.png`);
    if (image) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', resolve(image), png]);
    else await renderHand(pose, png);
    const truth = image ? null : getPose(pose);
    for (const hand of image ? ['photo'] : ['right', 'left']) {
      const y4m = join(OUT, `${pose}-${hand}.y4m`);
      toY4m(png, y4m, hand === 'left');
      await runCamera(y4m, { name: `${pose}-${hand}`, truth, hand });
    }
  }
  await runDenied();
} finally {
  await built?.close();
  await server.close();
}
console.log(failures ? `\n${failures} failure(s)` : '\nall checks passed');
process.exit(failures ? 1 : 0);
