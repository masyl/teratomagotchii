#!/usr/bin/env node
/**
 * Real mouse sequences against the app (headless Chrome, real GPU), with screenshots: for testing
 * pointer behaviour (the hand cursor, hovers, drags, the wheel). Steps run in order:
 *
 *   node scripts/pointer.mjs --steps "move 600 400; shot stage; hover .bb-pose[data-pose=fist]; settle; cursor fist-button"
 *   node scripts/pointer.mjs --size 1280x800 --dpr 2 --query "pose=peace" --steps "move 300 300 10; drag 500 300; pin"
 *
 *   move X Y [N]                 mouse to client (X, Y) in N steps (default 1)
 *   hover SELECTOR [DX DY] [N]   mouse to the centre of the first match (+ offset), in N steps;
 *                                quote a selector with spaces: hover ".bb-toggle .bb-switch"
 *   down | up | click            left button
 *   drag X Y [N]                 down, move to (X, Y) in N steps (default 10), up
 *   wheel DX DY                  wheel at the mouse
 *   key NAME [HOLD]              press and release a key (Playwright names: Control, ControlRight, c,
 *                                Control+c), held HOLD ms (default 0); keydown NAME | keyup NAME
 *   swap [GAP]                   double-tap Ctrl: two taps GAP ms apart (default 80): swaps hands
 *   leave [N]                    out of the window past the left edge (the page sees the pointer leave)
 *   wait MS | frames N           real time | animation frames
 *   settle                       the main pose settled, the hand cursor still (mirror, or done gliding,
 *                                not swapping hands), the helping hand (when on) at rest: no
 *                                reaction, at its goal; two-handed mode's blend and placement done
 *   shot NAME [X Y W H] [SCALE]  screenshot (the page, or a clip zoomed by SCALE) → OUT/NAME.png
 *   cursor NAME [PAD] [SCALE]    screenshot around the hand cursor's canvas (PAD px around, zoom 4)
 *   eval JS | log JS             run JS in the page | print its value (app, cursor = app.handCursor, THREE);
 *                                in --steps, use commas for several statements (or pass the step as its own argument)
 *   pin                          print the hand cursor's pin error (px: its drawn hotspot to its pin, the
 *                                pointer itself unless two-handed mode puts the hand beside it), mode,
 *                                context, canvas size
 *
 * Options: --size WxH (1280x800), --dpr N (1), --query "a=1&b=2", --out DIR (shots/pointer),
 * --ui 0 (the panel shows by default), --helper. Exit code 1 on page console errors or exceptions.
 *
 * The helping hand is off (helper=0) unless --helper (or a `helper` query): it waves when it appears
 * and chases the cursor on real time, so shots with it vary. With --helper its bob is held
 * (app.helpingHand.bob = false) and `settle` also waits for it to rest (then snaps the last fraction
 * of a px), so shots after a settle repeat.
 *
 * As a module: openApp({ size, dpr, query, ui, helper }) → { page, problems, close() } (helper: true
 * by default there, false sets helper=0 unless the query has it), runSteps(page, steps, { out }),
 * mirrorDiff(page, before, after) (PNG buffers: how far `after` is from `before`'s mirror image).
 */
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Start a Vite server and headless Chrome on the app; resolves once the app is ready. */
export async function openApp({ size = '1280x800', dpr = 1, query = '', ui = true, helper = true } = {}) {
  const [width, height] = size.split('x').map(Number);
  const server = await createServer({
    root,
    logLevel: 'error',
    cacheDir: join(tmpdir(), `byebye-hands-vite-${process.pid}`),
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { port: 0, host: '127.0.0.1', strictPort: false, hmr: false, fs: { strict: false } },
  });
  await server.listen();
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: dpr });
  const problems = [];
  page.on('console', (msg) => {
    if (msg.type() !== 'error' && msg.type() !== 'warning') return;
    if (msg.type() === 'error') problems.push(msg.text());
    console.log(`[page ${msg.type()}] ${msg.text()}`);
  });
  page.on('pageerror', (err) => {
    problems.push(err.message);
    console.log(`[page exception] ${err.stack || err.message}`);
  });
  const params = new URLSearchParams(query);
  if (!params.has('ui')) params.set('ui', ui ? '1' : '0');
  if (!helper && !params.has('helper')) params.set('helper', '0');
  await page.goto(`${server.resolvedUrls.local[0]}?${params}`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });
  const close = async () => {
    await browser.close();
    await server.close();
  };
  return { page, problems, close };
}

/** Split "a; b; c" on the semicolons outside brackets and quotes (a step's JS may have its own). */
function splitSteps(text) {
  const out = [];
  let depth = 0;
  let quote = null;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = null;
    } else if (c === '"' || c === "'" || c === '`') quote = c;
    else if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) depth--;
    else if (c === ';' && depth === 0) {
      out.push(text.slice(start, i));
      start = i + 1;
    }
  }
  out.push(text.slice(start));
  return out;
}

/** "a; b; c" (or an array of steps) → [[verb, ...args]]; a step's JS (eval, log) keeps its spaces. */
export function parseSteps(steps) {
  const list = Array.isArray(steps) ? steps : splitSteps(steps);
  return list
    .map((s) => (Array.isArray(s) ? s : s.trim()))
    .filter((s) => s.length)
    .map((step) => {
      if (Array.isArray(step)) return step;
      const verb = step.split(/\s+/)[0];
      if (verb === 'eval' || verb === 'log') return [verb, step.slice(verb.length).trim()];
      // Words, or "quoted words" (a selector with spaces).
      return [...step.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map((m) => m[1] ?? m[2] ?? m[3]);
    });
}

const PAGE_HELPERS = `
  const app = window.__app;
  const cursor = app.handCursor;
  const THREE = app.THREE;
`;

/** Run parsed (or raw) steps on `page`; screenshots go to `out`. Returns the log lines. */
export async function runSteps(page, steps, { out = resolve(root, 'shots/pointer'), log = console.log } = {}) {
  mkdirSync(out, { recursive: true });
  const mouse = { x: 0, y: 0 };
  const lines = [];
  const say = (line) => {
    lines.push(line);
    log(line);
  };
  const frames = (n) => page.evaluate((n) => new Promise((done) => {
    let left = n;
    const tick = () => (--left <= 0 ? done() : requestAnimationFrame(tick));
    requestAnimationFrame(tick);
  }), n);
  const moveTo = async (x, y, n = 1) => {
    await page.mouse.move(x, y, { steps: Math.max(1, n) });
    mouse.x = x;
    mouse.y = y;
  };
  for (const [verb, ...args] of parseSteps(steps)) {
    const n = args.map(Number);
    switch (verb) {
      case 'move':
        await moveTo(n[0], n[1], n[2] || 1);
        break;
      case 'hover': {
        const [selector, dx = '0', dy = '0', count = '1'] = args;
        const box = await page.locator(selector).first().boundingBox();
        if (!box) throw new Error(`hover: no visible element for ${selector}`);
        await moveTo(box.x + box.width / 2 + Number(dx), box.y + box.height / 2 + Number(dy), Number(count));
        break;
      }
      case 'down':
        await page.mouse.down();
        break;
      case 'up':
        await page.mouse.up();
        break;
      case 'click':
        await page.mouse.down();
        await page.mouse.up();
        break;
      case 'drag':
        await page.mouse.down();
        await moveTo(n[0], n[1], n[2] || 10);
        await page.mouse.up();
        break;
      case 'wheel':
        await page.mouse.wheel(n[0] || 0, n[1] || 0);
        break;
      case 'key':
        await page.keyboard.press(args[0], { delay: n[1] || 0 });
        break;
      case 'keydown':
        await page.keyboard.down(args[0]);
        break;
      case 'keyup':
        await page.keyboard.up(args[0]);
        break;
      case 'swap':
        await page.keyboard.press('Control');
        await page.waitForTimeout(Number.isFinite(n[0]) ? n[0] : 80);
        await page.keyboard.press('Control');
        break;
      case 'leave':
        await moveTo(-40, mouse.y, n[0] || 1);
        break;
      case 'wait':
        await page.waitForTimeout(n[0] || 0);
        break;
      case 'frames':
        await frames(n[0] || 1);
        break;
      case 'settle':
        await page.evaluate(`(async () => { ${PAGE_HELPERS}
          await app.whenSettled();
          for (let i = 0; i < 600; i++) {
            const busy = cursor && (cursor.mode === 'returning' || cursor._glide || !cursor.poseController.isSettled || cursor.motion.active);
            if ((!busy || cursor.mode === 'mirror') && !cursor?.flipping) break;
            await new Promise((r) => requestAnimationFrame(r));
          }
          for (let i = 0; i < 600 && app.twoHands && !app.twoHands.settled; i++) await new Promise((r) => requestAnimationFrame(r));
          const helper = app.helpingHand;
          if (helper?.visible) {
            for (let i = 0; i < 600 && !helper.settled; i++) await new Promise((r) => requestAnimationFrame(r));
            helper.snap(); // the last fraction of a px of its spring and lean, exactly
          }
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        })()`);
        break;
      case 'shot': {
        const [name, x, y, w, h, scale] = args;
        const file = resolve(out, `${name}.png`);
        if (w) await clipShot(page, file, { x: Number(x), y: Number(y), width: Number(w), height: Number(h) }, Number(scale) || 1);
        else await page.screenshot({ path: file });
        say(`shot ${file}`);
        break;
      }
      case 'cursor': {
        const [name, pad = '24', scale = '4'] = args;
        const rect = await page.evaluate(() => {
          const r = window.__app.handCursor.canvas.getBoundingClientRect();
          return { x: r.left, y: r.top, width: r.width, height: r.height };
        });
        const p = Number(pad);
        const file = resolve(out, `${name}.png`);
        await clipShot(page, file, { x: rect.x - p, y: rect.y - p, width: rect.width + 2 * p, height: rect.height + 2 * p }, Number(scale), mouse);
        say(`cursor ${file}`);
        break;
      }
      case 'eval':
        await page.evaluate(`(async () => { ${PAGE_HELPERS} ${args[0]} })()`);
        break;
      case 'log': {
        const value = await page.evaluate(`(async () => { ${PAGE_HELPERS} return (${args[0]}); })()`);
        say(`${args[0]} → ${JSON.stringify(value)}`);
        break;
      }
      case 'pin': {
        const info = await page.evaluate(() => {
          const c = window.__app.handCursor;
          const p = c.pin;
          const d = c.drawnHotspot();
          return {
            error: p ? Math.hypot(d.x - p.x, d.y - p.y) : null,
            pointer: c.pointer,
            pin: p,
            mode: c.mode,
            context: c.context?.source ?? null,
            visible: c.visible,
            canvas: `${c.size.width}x${c.size.height}`,
            draws: c.stats.draws,
          };
        });
        say(`pin ${JSON.stringify(info)}`);
        break;
      }
      default:
        throw new Error(`Unknown step "${verb}"`);
    }
  }
  return lines;
}

/**
 * Screenshot of a clip of the page, zoomed `scale` times (nearest neighbour: real pixels), with a
 * 1 px cobalt cross at `mark` (client px) when given: where the pointer is.
 */
async function clipShot(page, file, clip, scale = 1, mark = null) {
  const viewport = page.viewportSize();
  const x0 = Math.max(0, Math.floor(clip.x));
  const y0 = Math.max(0, Math.floor(clip.y));
  const x1 = Math.min(viewport.width, Math.ceil(clip.x + clip.width));
  const y1 = Math.min(viewport.height, Math.ceil(clip.y + clip.height));
  const buffer = await page.screenshot({ clip: { x: x0, y: y0, width: Math.max(1, x1 - x0), height: Math.max(1, y1 - y0) } });
  if (scale === 1 && !mark) {
    writeFileSync(file, buffer);
    return;
  }
  // Zoomed in the page itself, on an OffscreenCanvas: nothing touches the page's DOM.
  const dpr = await page.evaluate(() => window.devicePixelRatio);
  const out = await page.evaluate(
    async ({ b64, scale, mark, x0, y0, dpr }) => {
      const blob = await (await fetch(`data:image/png;base64,${b64}`)).blob();
      const img = await createImageBitmap(blob);
      const c = new OffscreenCanvas(Math.round((img.width / dpr) * scale), Math.round((img.height / dpr) * scale));
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(img, 0, 0, c.width, c.height);
      if (mark) {
        const mx = (mark.x - x0) * scale;
        const my = (mark.y - y0) * scale;
        g.fillStyle = '#3D5AFE';
        g.fillRect(mx - 12, my - 0.5, 9, 1);
        g.fillRect(mx + 3, my - 0.5, 9, 1);
        g.fillRect(mx - 0.5, my - 12, 1, 9);
        g.fillRect(mx - 0.5, my + 3, 1, 9);
      }
      const bytes = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer());
      let text = '';
      for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return btoa(text);
    },
    { b64: buffer.toString('base64'), scale, mark, x0, y0, dpr },
  );
  writeFileSync(file, Buffer.from(out, 'base64'));
}

/**
 * How far `after` is from the mirror image of `before`, as ink: the share of ink pixels (dark: every
 * channel under 90) of either that have no ink within 1 px of the same place in the other, mirrored
 * left-right. Antialiasing is not mirror-symmetric (MSAA sample patterns), so a hand and its mirror
 * image differ by a fraction of a pixel along their lines, and the shading differs a little (the left
 * hand is lit by the same light); a missing or extra line, a face turned inside out or a shifted hand
 * does not pass. Also returns a sheet: the "before" mirrored, the "after", the ink that differs (polish).
 */
export async function mirrorDiff(page, before, after) {
  return page.evaluate(
    async ({ a, b }) => {
      const load = async (b64) => createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
      const [ia, ib] = await Promise.all([load(a), load(b)]);
      const w = ia.width;
      const h = ia.height;
      const read = (img, flip) => {
        const c = new OffscreenCanvas(w, h);
        const g = c.getContext('2d');
        if (flip) {
          g.translate(w, 0);
          g.scale(-1, 1);
        }
        g.drawImage(img, 0, 0);
        return g.getImageData(0, 0, w, h).data;
      };
      const pa = read(ia, true);
      const pb = read(ib, false);
      const ink = (p) => {
        const m = new Uint8Array(w * h);
        for (let i = 0; i < m.length; i++) m[i] = Math.max(p[i * 4], p[i * 4 + 1], p[i * 4 + 2]) < 90 ? 1 : 0;
        return m;
      };
      const ma = ink(pa);
      const mb = ink(pb);
      const near = (m, x, y) => {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx;
            const yy = y + dy;
            if (xx >= 0 && yy >= 0 && xx < w && yy < h && m[yy * w + xx]) return true;
          }
        }
        return false;
      };
      let inked = 0;
      let off = 0;
      const diff = new ImageData(w, h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          if (ma[i] || mb[i]) inked++;
          const bad = (ma[i] && !near(mb, x, y)) || (mb[i] && !near(ma, x, y));
          if (bad) off++;
          diff.data.set(bad ? [255, 79, 154, 255] : ma[i] || mb[i] ? [70, 70, 80, 255] : [0, 0, 0, 255], i * 4);
        }
      }
      const sheet = new OffscreenCanvas(w * 9, h * 3);
      const g = sheet.getContext('2d');
      g.imageSmoothingEnabled = false;
      const tile = (source, x) => g.drawImage(source, 0, 0, w, h, x * w * 3, 0, w * 3, h * 3);
      const mirrored = new OffscreenCanvas(w, h);
      mirrored.getContext('2d').putImageData(new ImageData(pa, w, h), 0, 0);
      const d = new OffscreenCanvas(w, h);
      d.getContext('2d').putImageData(diff, 0, 0);
      tile(mirrored, 0);
      tile(ib, 1);
      tile(d, 2);
      const bytes = new Uint8Array(await (await sheet.convertToBlob({ type: 'image/png' })).arrayBuffer());
      let text = '';
      for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return { pct: inked ? (100 * off) / inked : 100, inked, sheet: btoa(text) };
    },
    { a: before.toString('base64'), b: after.toString('base64') },
  );
}

function parseArgs(argv) {
  const args = { size: '1280x800', dpr: 1, query: '', out: 'shots/pointer', steps: [], ui: true, helper: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--size') args.size = next();
    else if (a === '--dpr') args.dpr = Number(next());
    else if (a === '--query') args.query = next();
    else if (a === '--out') args.out = next();
    else if (a === '--ui') args.ui = next() !== '0';
    else if (a === '--helper') args.helper = true;
    else if (a === '--steps') args.steps.push(...parseSteps(next()));
    else if (a === '--help' || a === '-h') {
      console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0]);
      process.exit(0);
    } else args.steps.push(...parseSteps([a])); // one argument, one step (its JS may hold semicolons)
  }
  return args;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = parseArgs(process.argv.slice(2));
  const { page, problems, close } = await openApp(args);
  try {
    await page.evaluate(() => {
      const helper = window.__app.helpingHand;
      if (helper) helper.bob = false; // repeatable shots
    });
    await runSteps(page, args.steps, { out: resolve(root, args.out) });
  } finally {
    await close();
  }
  if (problems.length) {
    console.log(`${problems.length} page error(s)`);
    process.exitCode = 1;
  }
}
