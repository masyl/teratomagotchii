#!/usr/bin/env node
/**
 * Frame strips of two-hand emotes (duets: src/duets, src/anim/DuetPlayer.js): our hand (the hand
 * cursor) and the helping hand drawn together on the duet stage. The duet clock is frozen
 * (app.duets.timeScale 0) and each frame seeked, so strips are repeatable. A strip starts with the
 * frame BEFORE the duet (the two hand sprites) and ends with the frame AFTER it (the sprites again),
 * and both seams are checked: the duet's first frame against the sprites before it, its last frame
 * against the sprites after it (share of changed pixels in the clip; over --seam % fails, exit 1;
 * not with --reduced, which cuts by design).
 *
 *   node scripts/duet-strip.mjs --duet high-five                 # → shots/strips/duet-high-five.png
 *   node scripts/duet-strip.mjs --duet all --frames 14 --cursor 64
 *   node scripts/duet-strip.mjs --duet fist-bump --times 0,0.3,0.42,0.5 --zoom 3
 *   node scripts/duet-strip.mjs --duet high-five --reduced        # the reduced-motion poster
 *   node scripts/duet-strip.mjs --duet high-five --helper-off     # the helping hand switched off before
 *   node scripts/duet-strip.mjs --duet all --hand left            # you the left hand: every duet mirrored
 *   node scripts/duet-strip.mjs --def src/duets/draft.js          # a duet file not in the index yet
 *
 * Options: --duet (id, ids or all), --frames (12), --times (s, comma-separated), --cols (6),
 * --cursor (hand cursor size, CSS px, 48), --zoom (clip scale, 2), --at X,Y (pointer, client px;
 * default 62 % across, 58 % down), --size WxH (page, 1280x800), --query (more URL params), --out
 * (dir, shots/strips), --helper-off, --reduced, --hand (right | left: which hand you are; left
 * mirrors the duets, files end in -left), --seam (max % of changed pixels per seam, 0.5),
 * --def (a duet module under the project, comma-separated: registered, replacing one of its id, and
 * stripped unless --duet says otherwise).
 * Page errors are printed and make the exit code 1.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openApp } from './pointer.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
  const args = { def: null, duet: null, frames: 12, times: null, cols: 6, cursor: 48, zoom: 2, at: null, size: '1280x800', query: '', out: 'shots/strips', helperOff: false, reduced: false, hand: 'right', seam: 0.5 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--duet' || a === '--duets') args.duet = next();
    else if (a === '--def') args.def = next().split(',');
    else if (a === '--frames') args.frames = Number(next());
    else if (a === '--times') args.times = next().split(',').map(Number);
    else if (a === '--cols') args.cols = Number(next());
    else if (a === '--cursor') args.cursor = Number(next());
    else if (a === '--zoom') args.zoom = Number(next());
    else if (a === '--at') args.at = next().split(',').map(Number);
    else if (a === '--size') args.size = next();
    else if (a === '--query') args.query = next();
    else if (a === '--out') args.out = next();
    else if (a === '--helper-off') args.helperOff = true;
    else if (a === '--reduced') args.reduced = true;
    else if (a === '--hand') args.hand = next() === 'left' ? 'left' : 'right';
    else if (a === '--seam') args.seam = Number(next());
    else if (a === '--help' || a === '-h') {
      console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0]);
      process.exit(0);
    } else throw new Error(`Unknown argument ${a}`);
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
const [width, height] = args.size.split('x').map(Number);
const query = new URLSearchParams(args.query);
for (const [key, value] of Object.entries({ ui: '0', tiles: '0', details: '0', hotspot: '0', zoom: '30', cursorSize: String(args.cursor), hand: args.hand })) {
  if (!query.has(key)) query.set(key, value);
}
const { page, problems, close } = await openApp({ size: args.size, query: query.toString(), ui: false });
const failures = [];

/** Wait until both hands are still: the helper beside the cursor, done appearing, waving and leaning. */
async function settle() {
  await page.waitForFunction(
    () => {
      const app = window.__app;
      const hh = app.helpingHand;
      const c = app.handCursor;
      if (app.duets.active) return false;
      const a = hh.attention;
      const leaning = Math.abs(a.lean - a.goal.lean) > 0.05 || Math.abs(a.turn - a.goal.turn) > 0.05;
      const helperStill = !hh.shown || (hh.visible && !hh.motion.emotes.isActive && hh.poseController.isSettled && Math.hypot(hh.velocity.x, hh.velocity.y) < 0.5 && !leaning);
      const cursorStill = c.mode === 'mirror' || (c.mode === 'own' && !c._glide && c.poseController.isSettled);
      return helperStill && cursorStill;
    },
    null,
    { timeout: 20000, polling: 'raf' },
  );
  await frames(3);
}

const frames = (n) => page.evaluate((n) => new Promise((done) => {
  let left = n;
  const tick = () => (--left <= 0 ? done() : requestAnimationFrame(tick));
  requestAnimationFrame(tick);
}), n);

/** Client rects of what shows: the duet stage's canvas and both sprites' canvases. */
const rects = () => page.evaluate(() => {
  const app = window.__app;
  const out = [];
  for (const el of [app.duets.stage?.canvas, app.handCursor.canvas, app.helpingHand.canvas]) {
    if (!el || el.closest('[hidden]')) continue;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) out.push({ x0: r.left, y0: r.top, x1: r.right, y1: r.bottom });
  }
  return out;
});

try {
  const at = args.at ?? [Math.round(width * 0.62), Math.round(height * 0.58)];
  await page.mouse.move(at[0], at[1]);
  // A first move only shows the cursor; a second one, a little later, has the helper appear.
  await page.waitForTimeout(50);
  await page.mouse.move(at[0] + 1, at[1]);
  const drafts = [];
  for (const file of args.def ?? []) {
    drafts.push(await page.evaluate(async (path) => {
      const def = (await import(/* @vite-ignore */ `/${path}?t=${Date.now()}`)).default;
      window.__app.duets.defs.set(def.id, def);
      return def.id;
    }, file.replace(/^\.?\//, '')));
  }
  const all = await page.evaluate(() => window.__app.duets.list.map((d) => d.id));
  const ids = !args.duet ? (drafts.length ? drafts : all) : args.duet === 'all' ? all : args.duet.split(',');
  const outDir = resolve(root, args.out);
  mkdirSync(outDir, { recursive: true });

  for (const id of ids) {
    if (args.helperOff) await page.evaluate(() => window.__app.setSetting('helper', false));
    await settle();
    const def = await page.evaluate((id) => {
      const d = window.__app.duets.defs.get(id);
      return d ? { duration: d.duration, poster: d.poster, hold: d.reduced?.hold ?? 1.2, events: d.events ?? [] } : null;
    }, id);
    if (!def) throw new Error(`Unknown duet ${id}`);
    const end = args.reduced ? def.hold : def.duration;
    const times = args.times ?? Array.from({ length: args.frames }, (_, i) => (end * i) / (args.frames - 1));

    const shots = [];
    const union = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    const grow = (list) => {
      for (const r of list) {
        union.x0 = Math.min(union.x0, r.x0);
        union.y0 = Math.min(union.y0, r.y0);
        union.x1 = Math.max(union.x1, r.x1);
        union.y1 = Math.max(union.y1, r.y1);
      }
    };
    grow(await rects());
    shots.push({ label: 'before', buffer: await page.screenshot(), kind: 'before' });

    await page.evaluate(({ id, reduced }) => {
      const app = window.__app;
      app.duets.timeScale = 0;
      window.__duetResult = null;
      app.playDuet(id, { reduced }).then((r) => (window.__duetResult = r));
    }, { id, reduced: args.reduced });
    // The duet's first frame (for the seam in), whatever times the strip shows.
    await frames(2);
    const zero = { buffer: await page.screenshot(), t: 0 };
    for (const t of times) {
      await page.evaluate((t) => window.__app.duets.seek(t), t);
      await frames(2);
      grow(await rects());
      const hit = def.events.find((e) => Math.abs(e.t - t) < 0.02);
      shots.push({ label: `${t.toFixed(2)} s${hit ? ` · ${hit.type}` : ''}`, buffer: await page.screenshot(), t });
    }
    // The last duet frame, then let the clock run out: the sprites take over in the next frame.
    await page.evaluate((end) => window.__app.duets.seek(end), end);
    await frames(2);
    const last = { label: `${end.toFixed(2)} s · end`, buffer: await page.screenshot(), kind: 'end' };
    await page.evaluate(() => (window.__app.duets.timeScale = 1));
    await frames(2);
    grow(await rects());
    const after = { label: 'after', buffer: await page.screenshot(), kind: 'after' };
    const result = await page.evaluate(() => ({ result: window.__duetResult, active: window.__app.duets.active, stats: window.__app.duets.stage.stats }));
    if (result.active || result.result !== 'completed') failures.push(`${id}: did not complete (${result.result})`);

    // One clip for the whole strip, with a margin, zoomed.
    const pad = 12;
    const clip = {
      x: Math.max(0, Math.floor(union.x0 - pad)),
      y: Math.max(0, Math.floor(union.y0 - pad)),
    };
    clip.width = Math.min(width - clip.x, Math.ceil(union.x1 + pad) - clip.x);
    clip.height = Math.min(height - clip.y, Math.ceil(union.y1 + pad) - clip.y);

    const seams = { in: await diff(shots[0].buffer, zero.buffer, clip), out: await diff(last.buffer, after.buffer, clip) };
    for (const [name, { pct, where }] of Object.entries(seams)) {
      // Reduced motion cuts to the poster and back by design: its seams are reported, not checked.
      if (pct > args.seam && !args.reduced) failures.push(`${id}: seam ${name} ${pct.toFixed(2)} % of the clip changed (max ${args.seam} %), ${where}`);
    }
    const seamIn = seams.in.pct;
    const seamOut = seams.out.pct;
    const tiles = [...shots, last, after];
    const file = join(outDir, `duet-${id}${args.hand === 'left' ? '-left' : ''}${args.reduced ? '-reduced' : ''}${args.helperOff ? '-helper-off' : ''}.png`);
    await sheet(tiles, clip, file);
    console.log(`${file}  seam in ${seamIn.toFixed(2)} %, out ${seamOut.toFixed(2)} %  (stage: ${result.stats.draws} draws, last ${result.stats.drawMs.toFixed(2)} ms)`);
    if (args.helperOff) await page.evaluate(() => window.__app.setSetting('helper', true));
  }
} finally {
  await close();
}
if (failures.length) {
  console.log(`${failures.length} failure(s):\n  ${failures.join('\n  ')}`);
  process.exitCode = 1;
}
if (problems.length) {
  console.log(`${problems.length} page error(s)`);
  process.exitCode = 1;
}

/** { pct, where }: % of the clip's pixels that differ (a channel by more than 40) between two screenshots, and where. */
async function diff(a, b, clip) {
  return page.evaluate(
    async ({ a, b, clip }) => {
      const load = async (b64) => createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
      const [ia, ib] = await Promise.all([load(a), load(b)]);
      const dpr = ia.width / window.innerWidth;
      const w = Math.round(clip.width * dpr);
      const h = Math.round(clip.height * dpr);
      const read = (img) => {
        const c = new OffscreenCanvas(w, h);
        const g = c.getContext('2d');
        g.drawImage(img, Math.round(clip.x * dpr), Math.round(clip.y * dpr), w, h, 0, 0, w, h);
        return g.getImageData(0, 0, w, h).data;
      };
      const pa = read(ia);
      const pb = read(ib);
      let changed = 0;
      const box = [Infinity, Infinity, -Infinity, -Infinity];
      for (let i = 0; i < pa.length; i += 4) {
        if (Math.abs(pa[i] - pb[i]) > 40 || Math.abs(pa[i + 1] - pb[i + 1]) > 40 || Math.abs(pa[i + 2] - pb[i + 2]) > 40) {
          changed++;
          const x = (i / 4) % w;
          const y = Math.floor(i / 4 / w);
          box[0] = Math.min(box[0], x);
          box[1] = Math.min(box[1], y);
          box[2] = Math.max(box[2], x);
          box[3] = Math.max(box[3], y);
        }
      }
      const where = changed ? `changes in x ${box[0]}–${box[2]}, y ${box[1]}–${box[3]} of the ${w}×${h} device px clip` : '';
      return { pct: (100 * changed) / (w * h), where };
    },
    { a: a.toString('base64'), b: b.toString('base64'), clip },
  );
}

/** The frames, cut to `clip` and zoomed, as one labelled contact sheet (ink background). */
async function sheet(tiles, clip, file) {
  const label = 24;
  const zoom = args.zoom;
  const tw = Math.round(clip.width * zoom);
  const th = Math.round(clip.height * zoom) + label;
  const cols = Math.min(args.cols, tiles.length);
  const rows = Math.ceil(tiles.length / cols);
  const sheetPage = await page.context().browser().newPage({ viewport: { width: cols * tw, height: rows * th } });
  await sheetPage.setContent('<body style="margin:0;background:#16141C"><canvas id="c"></canvas></body>');
  await sheetPage.evaluate(
    async ({ items, cols, tw, th, label, clip, zoom }) => {
      const c = document.getElementById('c');
      c.width = cols * tw;
      c.height = Math.ceil(items.length / cols) * th;
      const g = c.getContext('2d');
      g.fillStyle = '#16141C';
      g.fillRect(0, 0, c.width, c.height);
      g.imageSmoothingEnabled = false;
      for (const [i, it] of items.entries()) {
        const img = new Image();
        img.src = `data:image/png;base64,${it.b64}`;
        await img.decode();
        const dpr = img.width / it.pageWidth;
        const x = (i % cols) * tw;
        const y = Math.floor(i / cols) * th;
        g.drawImage(img, clip.x * dpr, clip.y * dpr, clip.width * dpr, clip.height * dpr, x, y + label, clip.width * zoom, clip.height * zoom);
        g.strokeStyle = '#16141C';
        g.lineWidth = 2;
        g.strokeRect(x + 1, y + label, tw - 2, th - label);
        g.fillStyle = it.kind ? '#FF4F9A' : '#FFFFFF';
        g.font = '500 13px ui-monospace, monospace';
        g.fillText(it.label, x + 8, y + 17, tw - 16);
      }
    },
    { items: tiles.map((t) => ({ b64: t.buffer.toString('base64'), label: t.label, kind: t.kind ?? null, pageWidth: width })), cols, tw, th, label, clip, zoom },
  );
  await sheetPage.locator('#c').screenshot({ path: file });
  await sheetPage.close();
}
