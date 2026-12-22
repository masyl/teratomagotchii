#!/usr/bin/env node
/**
 * Two-handed mode end to end (src/anim/TwoHands.js, HelpingHand's twin role, src/ui/Crosshair.js),
 * with real keyboard and mouse input in headless Chrome (real GPU), like scripts/hand-swap.mjs.
 * Every case checks what it should and saves its frames to shots/two-hands/:
 *
 *   pin       over the stage: the crosshair's dot exactly under the pointer (< 0.5 px), both hands
 *             pinned beside it (each drawn pin < 0.6 px off), mirror images about it (ink), white,
 *             tracking the pointer with no lag through a fast move, the system cursor hidden
 *   contexts  both hands per context, as mirror images: over a control both index fingers aimed in
 *             at the crosshair, over a select box both pointing straight at it, a click both tapping
 *             in at once (motion lines at the crosshair), a drag both pinching beside it, a shake
 *             both limp (ended by a click, by moving away), over the stage the main model's pose
 *   switch    entering and leaving with H: the helping hand joins from where it is and glides back
 *             to its side in its colour (no jump), the cursor glides out and back; mid-talk (the line
 *             stops, Talk is disabled, then talks again) and mid-duet (the switch waits for the hands)
 *   seams     no pop: the first frame after H, entering and leaving, is the frame before it (pixels),
 *             over the stage and over a control, as the right hand and as the left
 *   duet      a duet in two-handed mode: both hands white, it completes, both back beside the crosshair
 *   swap      double-tap Ctrl: no swap, a hint; the panel's hand switch waits
 *   turn      H during a swap of hands' turn: entering waits for the turn's end (no pop); a swap
 *             asked for while leaving waits until you are one hand (your hand never jumps sides);
 *             a duet started while the helping hand joins ends with it white
 *   persist   H and the panel switch are remembered across a reload; hands=1 / hands=2 win; with
 *             hand=left the cursor is the left hand, on the crosshair's left
 *   edges     at every window edge and corner both hands stay inside (squeezed in), the crosshair
 *             exact; a resize keeps them in
 *   touch     no hand cursor (no hands, no crosshair, the system cursor back); the switch still works
 *             and is remembered
 *   reduced   anim=0: entering and leaving at once, a click's lines shown still
 *   hidden    the tab hidden mid-blend (no frames): the blend waits and goes on from where it was
 *
 *   node scripts/two-hands.mjs                     # every case
 *   node scripts/two-hands.mjs --case pin,edges    # some
 *
 * Options: --case (comma-separated), --size WxH (1280x800), --dpr N (1), --out (shots/two-hands).
 * Exit code 1 on a failed check or a page error.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mirrorDiff, openApp, runSteps } from './pointer.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CASES = ['pin', 'contexts', 'switch', 'seams', 'duet', 'swap', 'turn', 'persist', 'edges', 'touch', 'reduced', 'hidden'];

function parseArgs(argv) {
  const args = { cases: CASES, size: '1280x800', dpr: 1, out: 'shots/two-hands' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--case' || a === '--cases') args.cases = next().split(',');
    else if (a === '--size') args.size = next();
    else if (a === '--dpr') args.dpr = Number(next());
    else if (a === '--out') args.out = next();
    else if (a === '--help' || a === '-h') {
      console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0]);
      process.exit(0);
    } else throw new Error(`Unknown argument ${a}`);
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
const out = resolve(root, args.out);
mkdirSync(out, { recursive: true });
const failures = [];
const problems = [];
let current = '';
const check = (ok, what, detail = '') => {
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? ` (${detail})` : ''}`);
  if (!ok) failures.push(`${current}: ${what}${detail ? ` (${detail})` : ''}`);
  return ok;
};
const j = (v) => JSON.stringify(v);

/** In-page helpers: both hands' state as drawn, a per-frame sampler, a plain backdrop for ink checks. */
const SETUP = () => {
  const app = window.__app;
  const THREE = app.THREE;
  const v = new THREE.Vector3();
  window.__swaps = 0;
  app.on('settings', ({ key }) => {
    if (key === 'dominant') window.__swaps++;
  });
  const dist = (a, b) => (a && b ? Math.hypot(a.x - b.x, a.y - b.y) : null);
  /** Both hands, the crosshair and the mode, as drawn now. */
  window.__state = () => {
    const c = app.handCursor;
    const hh = app.helpingHand;
    const t = app.twoHands;
    const cross = t.crosshair;
    const p = c.pointer;
    const own = c.mode === 'own';
    return {
      twoHanded: app.settings.twoHanded,
      active: t.active,
      k: t.k,
      role: hh.role,
      dominant: app.settings.dominant,
      cursorHand: c.handedness,
      helperHand: hh.handedness,
      // Copies: a helper's followed point is moved in place.
      pointer: p && { ...p },
      cursorPin: c.pin && { ...c.pin },
      twinPin: hh.pin && { ...hh.pin },
      helperPos: hh.position && { ...hh.position },
      cursorErr: c.visible && c.pin ? dist(c.drawnHotspot(), c.pin) : null,
      twinErr: hh.visible && hh.pin ? dist(hh.drawnPin(), hh.pin) : null,
      crossShown: !cross.el.hidden,
      crossErr: !cross.el.hidden && p ? dist(cross.center(), p) : null,
      crossOpacity: cross.el.style.opacity,
      bursts: cross.bursts,
      ctx: c.context?.source ?? null,
      mode: c.mode,
      pose: c.poseController.pose?.id ?? null,
      ragdoll: c.ragdoll,
      emote: c.motion.emotes.playing ?? null,
      fill: hh.fill,
      cursorVisible: c.visible,
      twinVisible: hh.visible,
      cursorExtent: { ...c.extent },
      twinExtent: { ...hh.extent },
      systemCursor: document.documentElement.classList.contains('bb-hand-cursor'),
      tip: own ? c.markerClient('index_tip') : null,
      pip: own ? c.markerClient('index_pip_knuckle') : null,
      talking: hh.talking,
      bubble: hh.bubble.shown,
      duet: app.duets.active,
    };
  };
  /** n animation frames of __state(). */
  window.__sample = async (n) => {
    const rows = [];
    for (let i = 0; i < n; i++) {
      await new Promise((r) => requestAnimationFrame(r));
      rows.push(window.__state());
    }
    return rows;
  };
  /** A plain desk-coloured backdrop over the page, under the hands (and the crosshair hidden): ink checks. */
  window.__backdrop = (on) => {
    let el = document.getElementById('bb-test-backdrop');
    if (on && !el) {
      el = document.createElement('div');
      el.id = 'bb-test-backdrop';
      el.style.cssText = 'position:fixed;inset:0;z-index:2147482000;background:#E9ECF2;pointer-events:none;';
      document.body.append(el);
    } else if (!on) el?.remove();
    app.twoHands.crosshair.el.style.visibility = on ? 'hidden' : '';
  };
};

let app = null;
async function open(query = '') {
  if (app) await app.close();
  app = await openApp({ size: args.size, dpr: args.dpr, query, ui: true, helper: true });
  await app.page.evaluate(SETUP);
  await app.page.evaluate(() => (window.__app.helpingHand.bob = false));
  return app.page;
}
/** A fresh page (the same storage: what a viewer chose stays). */
async function reload(page, url) {
  if (url) await page.goto(url);
  else await page.reload();
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });
  await page.evaluate(SETUP);
  await page.evaluate(() => (window.__app.helpingHand.bob = false));
}

const steps = (page, list) => runSteps(page, list, { out, log: () => {} });
const state = (page) => page.evaluate(() => window.__state());
const sample = (page, n) => page.evaluate((n) => window.__sample(n), n);
const setMode = (page, on) => page.evaluate((on) => window.__app.setSetting('twoHanded', on), on);
const tap = (page, key = 'Control', hold = 30) => page.keyboard.press(key, { delay: hold });

/** Largest per-frame step of a point picked from sampled rows. */
function maxStep(rows, pick) {
  let step = 0;
  for (let i = 1; i < rows.length; i++) {
    const a = pick(rows[i - 1]);
    const b = pick(rows[i]);
    if (a && b) step = Math.max(step, Math.hypot(b.x - a.x, b.y - a.y));
  }
  return step;
}

/**
 * The picture around the crosshair is its own mirror image (the two hands' ink, on a plain backdrop,
 * the crosshair hidden): a clip 2r wide centred on the pointer against itself mirrored.
 */
async function mirrored(page, name, { r = 150, up = 110, down = 150 } = {}) {
  const s = await state(page);
  const p = s.pointer;
  await page.evaluate(() => window.__backdrop(true));
  await steps(page, 'frames 2');
  const clip = { x: p.x - r, y: p.y - up, width: 2 * r, height: up + down };
  const shot = await page.screenshot({ clip });
  await page.evaluate(() => window.__backdrop(false));
  const cmp = await mirrorDiff(page, shot, shot);
  writeFileSync(resolve(out, `${name}-mirror.png`), Buffer.from(cmp.sheet, 'base64'));
  return cmp;
}

/** Share (%) of a clip's pixels that changed between two shots (any channel by more than 40). */
async function changed(page, a, b) {
  return page.evaluate(
    async ({ a, b }) => {
      const load = async (b64) => createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
      const [ia, ib] = await Promise.all([load(a), load(b)]);
      const read = (img) => {
        const c = new OffscreenCanvas(img.width, img.height);
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0);
        return g.getImageData(0, 0, img.width, img.height).data;
      };
      const pa = read(ia);
      const pb = read(ib);
      let n = 0;
      for (let i = 0; i < pa.length; i += 4) {
        if (Math.max(Math.abs(pa[i] - pb[i]), Math.abs(pa[i + 1] - pb[i + 1]), Math.abs(pa[i + 2] - pb[i + 2])) > 40) n++;
      }
      return (100 * n) / (pa.length / 4);
    },
    { a: a.toString('base64'), b: b.toString('base64') },
  );
}

/** Zoomed shot (×4) of both hands around the crosshair, as the page shows them. */
const shoot = (page, name, s, { w = 200, h = 140 } = {}) => steps(page, `shot ${name} ${s.pointer.x - w / 2} ${s.pointer.y - h / 2} ${w} ${h} 4`);

// ── cases ─────────────────────────────────────────────────────────────────────────────────────

const cases = {
  async pin(page) {
    await page.evaluate(() => {
      const a = window.__app;
      a.setSetting('zoom', 30);
      a.setSetting('tiles', false);
    });
    await steps(page, 'move 600 520; wait 60; move 610 520; settle');
    await setMode(page, true);
    await steps(page, 'settle');
    let s = await state(page);
    check(s.active && s.role === 'twin' && s.cursorVisible && s.twinVisible, 'two-handed: both hands shown, the helping hand your other hand', j({ active: s.active, role: s.role }));
    check(s.fill === '#FFFFFF', 'both hands white', s.fill);
    check(s.systemCursor && (await page.evaluate(() => getComputedStyle(document.body).cursor)) === 'none', 'the system cursor stays hidden');
    for (const [x, y] of [[610, 520], [450, 300], [333, 611], [700, 180]]) {
      await steps(page, `move ${x} ${y} 4; settle`);
      s = await state(page);
      check(s.crossShown && s.crossErr < 0.5, `(${x}, ${y}): the crosshair exactly under the pointer`, `${s.crossErr?.toFixed(3)} px`);
      check(s.cursorErr < 0.6 && s.twinErr < 0.6, `(${x}, ${y}): each hand drawn on its pin`, `cursor ${s.cursorErr?.toFixed(2)}, other ${s.twinErr?.toFixed(2)} px`);
      const mid = (s.cursorPin.x + s.twinPin.x) / 2;
      check(Math.abs(mid - x) < 0.01 && s.cursorPin.y === s.twinPin.y, `(${x}, ${y}): the hands either side of it, mirrored`, j({ cursor: s.cursorPin, other: s.twinPin }));
      check(s.cursorPin.x > x && s.twinPin.x < x, `(${x}, ${y}): your right hand on its right, your left on its left`);
    }
    await shoot(page, 'pin-stage', s);
    const cmp = await mirrored(page, 'pin-stage');
    check(cmp.inked > 300 && cmp.pct < 0.5, 'the two hands are mirror images about the crosshair', `${cmp.pct.toFixed(2)} % of ${cmp.inked} ink px off`);
    // No lag: through a fast move, every frame the hands sit at the same offset from the pointer.
    await page.evaluate(() => {
      window.__lag = [];
      const on = () =>
        requestAnimationFrame(() => {
          const c = window.__app.handCursor;
          const h = window.__app.helpingHand;
          if (c.pointer) window.__lag.push([c.pin.x - c.pointer.x, c.pin.y - c.pointer.y, h.pin.x - c.pointer.x, h.pin.y - c.pointer.y]);
          if (window.__lag.length < 400) on();
        });
      on();
    });
    await steps(page, 'move 300 300 25; move 800 420 25; move 500 600 25');
    const lag = await page.evaluate(() => window.__lag);
    const spread = (i) => Math.max(...lag.map((r) => r[i])) - Math.min(...lag.map((r) => r[i]));
    check(lag.length > 20 && Math.max(spread(0), spread(1), spread(2), spread(3)) < 0.01, 'both hands track the pointer with no lag', `${lag.length} frames, spread ${Math.max(spread(0), spread(1), spread(2), spread(3)).toFixed(3)} px`);
    await page.evaluate(() => {
      const a = window.__app;
      a.setSetting('zoom', 'auto');
      a.setSetting('tiles', true);
    });
  },

  async contexts(page) {
    await page.evaluate(() => window.__app.setSetting('cursorSize', 80));
    await setMode(page, true);
    // A control: both index fingers aimed in at the crosshair.
    await steps(page, 'hover ".bb-pose[data-pose=fist]" 0 0 6; settle');
    let s = await state(page);
    check(s.ctx === 'control' && s.pose === 'two-hands-point', 'over a control: the pointer turned in', j({ ctx: s.ctx, pose: s.pose }));
    // Where the index points (from its middle knuckle to its tip) against the way to the crosshair.
    const aim = (s) => {
      const d = { x: s.tip.x - s.pip.x, y: s.tip.y - s.pip.y };
      const toCross = { x: s.pointer.x - s.tip.x, y: s.pointer.y - s.tip.y };
      const cos = (d.x * toCross.x + d.y * toCross.y) / Math.hypot(d.x, d.y) / Math.hypot(toCross.x, toCross.y);
      return { angle: (Math.acos(Math.min(1, cos)) * 180) / Math.PI, gap: Math.hypot(toCross.x, toCross.y), dir: d };
    };
    let a = aim(s);
    check(a.angle < 20 && a.gap < 24, 'its fingertip aimed at the crosshair, close by', `${a.angle.toFixed(1)}° off, ${a.gap.toFixed(1)} px away`);
    check(a.dir.y < 0 && a.dir.x < 0, 'pointing in from below, up-left (the other hand up-right)', j(a.dir));
    await shoot(page, 'ctx-control', s, { w: 240, h: 170 });
    let cmp = await mirrored(page, 'ctx-control');
    check(cmp.inked > 300 && cmp.pct < 0.5, 'both hands point, mirror images', `${cmp.pct.toFixed(2)} % of ${cmp.inked} off`);

    // A click: both tap in at once, the crosshair's motion lines at contact.
    const before = s;
    await page.evaluate(() => (window.__app.handCursor.motion.emotes.timeScale = 0.25));
    await steps(page, 'click');
    await page.waitForFunction(() => window.__app.twoHands.crosshair.bursts > 0 || window.__app.handCursor.motion.emotes.playing !== 'two-hands-tap', null, { timeout: 5000 });
    await page.evaluate(() => {
      const e = window.__app.handCursor.motion.emotes;
      e.timeScale = 0;
      e.seek(0.11);
    });
    await steps(page, 'frames 3');
    s = await state(page);
    check(s.ctx === 'tap' && s.emote === 'two-hands-tap', 'a click: the Tap in', j({ ctx: s.ctx, emote: s.emote }));
    check(s.bursts === before.bursts + 1, 'motion lines flick out of the crosshair at contact', `${s.bursts} burst(s)`);
    a = aim(s);
    const rest = aim(before);
    check(rest.gap - a.gap > 2.5, 'the fingertip taps in toward the crosshair', `${rest.gap.toFixed(1)} → ${a.gap.toFixed(1)} px`);
    await page.evaluate(() => {
      const el = window.__app.twoHands.crosshair.el;
      el.classList.add('is-tap-still'); // the lines as they flick out, for the shot
    });
    await shoot(page, 'ctx-tap', s, { w: 240, h: 170 });
    await page.evaluate(() => window.__app.twoHands.crosshair.el.classList.remove('is-tap-still'));
    cmp = await mirrored(page, 'ctx-tap');
    check(cmp.inked > 300 && cmp.pct < 0.5, 'both hands tap in at once, mirror images', `${cmp.pct.toFixed(2)} % of ${cmp.inked} off`);
    await page.evaluate(() => (window.__app.handCursor.motion.emotes.timeScale = 1));
    await page.waitForFunction(() => !window.__app.handCursor.getContext('tap'), null, { timeout: 5000 });
    await steps(page, 'settle');
    s = await state(page);
    check(s.ctx === 'control' && s.pose === 'two-hands-point', 'after the tap: pointing in again', j({ ctx: s.ctx, pose: s.pose }));

    // A select box: both pointing straight in at it.
    await steps(page, ['eval document.querySelector(".bb-helper-select").scrollIntoView({ block: "center" })']);
    await steps(page, 'hover .bb-helper-select -30 0 6; settle');
    s = await state(page);
    check(s.ctx === 'select' && s.pose === 'point-left', 'over a select box: Point left (its mirror on the left)', j({ ctx: s.ctx, pose: s.pose }));
    a = aim(s);
    check(a.angle < 10 && Math.abs(a.dir.y) < Math.abs(a.dir.x) * 0.2 && a.dir.x < 0, 'straight in at the crosshair', `${a.angle.toFixed(1)}° off, dir ${j(a.dir)}`);
    await shoot(page, 'ctx-select', s, { w: 240, h: 170 });
    cmp = await mirrored(page, 'ctx-select', { r: 120 });
    check(cmp.inked > 300 && cmp.pct < 0.5, 'both point at it, mirror images', `${cmp.pct.toFixed(2)} % of ${cmp.inked} off`);
    await steps(page, ['eval document.querySelector(".bb-panel").parentElement.scrollTop = 0']);

    // The stage: the main model's pose, the left one mirrored.
    await page.evaluate(() => {
      window.__app.setSetting('zoom', 30);
      window.__app.setSetting('tiles', false);
      window.__app.setPose('peace', { animate: false });
    });
    await steps(page, 'move 560 300 6; wait 200; settle');
    s = await state(page);
    check(s.ctx === null && s.mode === 'mirror', 'over the stage: both show the main model', j({ ctx: s.ctx, mode: s.mode }));
    await shoot(page, 'ctx-stage', s, { w: 280, h: 200 });
    cmp = await mirrored(page, 'ctx-stage');
    check(cmp.inked > 300 && cmp.pct < 0.5, 'the main model\'s pose on both hands, mirror images', `${cmp.pct.toFixed(2)} % of ${cmp.inked} off`);

    // A drag: both pinch beside the crosshair, as if holding what is dragged.
    await steps(page, 'down; move 600 310 8; settle');
    s = await state(page);
    check(s.ctx === 'drag' && s.pose === 'pinch-drag', 'a drag: both pinch', j({ ctx: s.ctx, pose: s.pose }));
    check(s.cursorPin.y === s.pointer.y && s.cursorPin.x - s.pointer.x < 40 && s.cursorErr < 0.6, 'the pinch beside the crosshair, at its height', j({ pin: s.cursorPin, pointer: s.pointer }));
    await shoot(page, 'ctx-drag', s, { w: 240, h: 170 });
    cmp = await mirrored(page, 'ctx-drag');
    check(cmp.inked > 300 && cmp.pct < 0.5, 'both pinch, mirror images', `${cmp.pct.toFixed(2)} % of ${cmp.inked} off`);
    await steps(page, 'up; settle');
    await page.evaluate(() => window.__app.resetView());

    // A shake: both go limp; a click ends it, and so does moving away.
    const shake = async (x, y) => {
      await steps(page, `move ${x} ${y}; wait 300`);
      for (let i = 0; i < 6; i++) await page.mouse.move(x + (i % 2 ? 0 : 90), y, { steps: 3 });
    };
    await page.evaluate(() => window.__app.setSetting('zoom', 30));
    await shake(520, 300);
    await steps(page, 'wait 120');
    s = await state(page);
    check(s.ctx === 'ragdoll' && s.ragdoll, 'a shake: limp', j({ ctx: s.ctx, ragdoll: s.ragdoll }));
    await steps(page, 'wait 1400');
    s = await state(page);
    await shoot(page, 'ctx-limp', s, { w: 240, h: 170 });
    cmp = await mirrored(page, 'ctx-limp');
    check(cmp.inked > 300 && cmp.pct < 0.5, 'both limp, mirror images', `${cmp.pct.toFixed(2)} % of ${cmp.inked} off`);
    await steps(page, 'click; wait 60');
    s = await state(page);
    check(s.ctx !== 'ragdoll' && !s.ragdoll, 'a click ends it (and taps)', j({ ctx: s.ctx }));
    await steps(page, 'settle');
    await shake(520, 300);
    await steps(page, 'wait 400');
    check((await state(page)).ctx === 'ragdoll', 'limp again');
    await steps(page, 'move 520 460 6; wait 100');
    s = await state(page);
    check(s.ctx !== 'ragdoll', 'moving away ends it', j({ ctx: s.ctx }));
    await page.evaluate(() => {
      const a = window.__app;
      a.setSetting('cursorSize', 48);
      a.setSetting('zoom', 'auto');
      a.setSetting('tiles', true);
      a.setPose('pointer', { animate: false });
    });
    await setMode(page, false);
    await steps(page, 'settle');
  },

  async switch(page) {
    await setMode(page, false);
    await steps(page, 'move 620 360; wait 60; move 630 360; settle');
    let s = await state(page);
    const colour = s.fill;
    check(s.role === 'ai' && colour !== '#FFFFFF' && s.helperPos.x < s.pointer.x, 'one hand: the helping hand on your left, in its colour', j({ role: s.role, fill: colour }));
    // Entering with H.
    await page.keyboard.press('h');
    let rows = await sample(page, 45);
    await steps(page, 'settle');
    s = await state(page);
    check(rows.some((r) => r.role === 'joining') && s.role === 'twin' && s.active, 'H: the helping hand joins as your other hand', j({ role: s.role }));
    check(maxStep(rows, (r) => r.twinPin) < 12, 'it glides there (no jump)', `max ${maxStep(rows, (r) => r.twinPin).toFixed(1)} px a frame`);
    check(maxStep(rows, (r) => r.cursorPin) < 6 && rows[0].cursorPin.x - rows[0].pointer.x < 3, 'the cursor glides out from the pointer', `max ${maxStep(rows, (r) => r.cursorPin).toFixed(1)} px a frame`);
    check(s.fill === '#FFFFFF' && s.crossShown, 'white, the crosshair shown');
    // Leaving with H.
    await page.keyboard.press('h');
    rows = await sample(page, 60);
    await steps(page, 'settle');
    s = await state(page);
    check(rows[0].role === 'ai' && !s.active && s.role === 'ai', 'H again: the helping hand again');
    check(maxStep(rows, (r) => r.helperPos) < 12, 'it glides back to its side (no jump)', `max ${maxStep(rows, (r) => r.helperPos).toFixed(1)} px a frame`);
    check(s.fill === colour && s.helperPos.x < s.pointer.x, 'in its colour, on your left', j({ fill: s.fill, x: s.helperPos.x }));
    check(s.cursorPin.x === s.pointer.x && s.cursorPin.y === s.pointer.y && !s.crossShown, 'the cursor back on the pointer, no crosshair');

    // Mid-talk: the line stops, Talk is disabled, nothing is said; leaving, it talks again.
    await page.evaluate(() => {
      window.__said = null;
      window.__app.helpingHand.say('Point at anything, and I will tag along with you all day.').then((r) => (window.__said = r));
    });
    await page.waitForFunction(() => window.__app.helpingHand.talk.phase === 'reading', null, { timeout: 5000 });
    await steps(page, 'wait 200');
    await page.keyboard.press('h');
    rows = await sample(page, 40);
    await steps(page, 'settle');
    s = await state(page);
    const said = await page.evaluate(() => window.__said);
    check(said === 'stopped' && !s.talking && !s.bubble, 'entering mid-talk: the line stops, the bubble goes', j({ said, talking: s.talking, bubble: s.bubble }));
    check(maxStep(rows, (r) => r.twinPin) < 16, 'the talking hand joins without a jump', `max ${maxStep(rows, (r) => r.twinPin).toFixed(1)} px a frame`);
    const panel = await page.evaluate(() => ({
      say: document.querySelector('.bb-talk .bb-btn--ink').disabled,
      text: document.querySelector('.bb-talk-text').disabled,
      note: document.querySelector('.bb-talk-note').hidden ? null : document.querySelector('.bb-talk-note').textContent,
    }));
    check(panel.say && panel.text && /Both hands are yours/.test(panel.note ?? ''), 'the Talk section is disabled, with a hint', j(panel));
    const skipped = await page.evaluate(() => window.__app.helpingHand.say('Hello?'));
    check(skipped === 'skipped', 'nothing is said meanwhile', skipped);
    await steps(page, 'cursor talk-twin 80 3');
    await page.keyboard.press('h');
    await steps(page, 'settle');
    await page.evaluate(() => {
      window.__said = null;
      window.__app.helpingHand.say('Back.').then((r) => (window.__said = r));
    });
    await page.waitForFunction(() => window.__said, null, { timeout: 10000 });
    check((await page.evaluate(() => window.__said)) === 'done', 'leaving: it talks again');
    await steps(page, 'settle');

    // The helping hand switched off: your other hand still comes (popping in), and goes again leaving.
    await page.evaluate(() => window.__app.setSetting('helper', false));
    await steps(page, 'move 640 360 3; settle');
    check(!(await state(page)).twinVisible, 'the helping hand switched off: one hand');
    await page.keyboard.press('h');
    await steps(page, 'settle');
    s = await state(page);
    check(s.role === 'twin' && s.twinVisible && s.twinErr < 0.6, 'H: your other hand is there all the same');
    await page.keyboard.press('h');
    await steps(page, 'wait 300; settle');
    s = await state(page);
    check(s.role === 'ai' && !s.twinVisible, 'H again: gone again (the switch is off)', j({ role: s.role, visible: s.twinVisible }));
    await page.evaluate(() => window.__app.setSetting('helper', true));
    await steps(page, 'move 630 360 3; settle');

    // Mid-duet: the switch waits for the hands to come back, both ways.
    for (const on of [true, false]) {
      await page.evaluate(() => {
        window.__duet = null;
        window.__app.duets.timeScale = 0.5;
        window.__app.playDuet('high-five').then((r) => (window.__duet = r));
      });
      await steps(page, 'wait 500');
      await page.keyboard.press('h');
      await steps(page, 'frames 3');
      s = await state(page);
      check(s.twoHanded === on && s.active === !on && s.duet, `${on ? 'entering' : 'leaving'} mid-duet: the setting now, the hands keep playing`, j({ twoHanded: s.twoHanded, active: s.active }));
      await page.waitForFunction(() => window.__duet, null, { timeout: 10000 });
      rows = await sample(page, 45);
      await steps(page, 'settle');
      s = await state(page);
      check((await page.evaluate(() => window.__duet)) === 'completed' && s.active === on && s.role === (on ? 'twin' : 'ai'), 'the duet completes, then the switch', j({ active: s.active, role: s.role }));
      check(maxStep(rows, (r) => r.helperPos) < 16, 'no jump after the duet', `max ${maxStep(rows, (r) => r.helperPos).toFixed(1)} px a frame`);
      await page.evaluate(() => (window.__app.duets.timeScale = 1));
    }
  },

  async seams(page) {
    // Frames held, H pressed, then the app's next frame run once with no time passing (every blend
    // at its start): that frame must be the one before.
    const hold = () =>
      page.evaluate(
        () =>
          new Promise((done) => {
            const raf = window.requestAnimationFrame.bind(window);
            const held = [];
            window.requestAnimationFrame = (cb) => (held.push(cb), 0);
            window.__still = () => {
              for (const cb of held.splice(0)) cb(0); // dt 0: the frame loop clamps a negative gap to 0
            };
            window.__release = () => {
              window.requestAnimationFrame = raf;
              for (const cb of held.splice(0)) raf(cb);
            };
            setTimeout(done, 60); // the frame already asked for has run: from now on, held
          }),
      );
    /** H pressed between two held frames around the pointer: the frame after is the frame before. */
    const seam = async (label) => {
      const p = (await state(page)).pointer;
      const clip = { x: p.x - 130, y: p.y - 70, width: 260, height: 160 };
      await hold();
      const before = await page.screenshot({ clip });
      await page.keyboard.press('h');
      await page.evaluate(() => window.__still());
      const after = await page.screenshot({ clip });
      await page.evaluate(() => window.__release());
      const pct = await changed(page, before, after);
      check(pct < 0.25, `${label}: the first frame is the last (no pop)`, `${pct.toFixed(2)} % of the pixels changed`);
      if (pct >= 0.25) {
        const name = label.replace(/[^a-z0-9]+/gi, '-');
        writeFileSync(resolve(out, `seam-${name}-before.png`), before);
        writeFileSync(resolve(out, `seam-${name}-after.png`), after);
      }
    };
    for (const hand of ['right', 'left']) {
      for (const where of ['stage', 'control']) {
        await setMode(page, false);
        await page.evaluate((hand) => window.__app.setSetting('dominant', hand), hand);
        if (where === 'stage') await steps(page, 'move 600 420 4; wait 200; settle');
        // The box's centre, between device pixels as it may be (the helping hand's follow keeps its
        // pin on them: leaving, the rest of a px goes into its glide).
        else await steps(page, 'hover ".bb-pose[data-pose=fist]" 0.25 0.5 6; settle');
        for (const dir of ['enter', 'leave']) {
          await seam(`${hand} hand, ${where}, ${dir}`);
          await steps(page, 'settle');
        }
      }
    }
    await page.evaluate(() => window.__app.setSetting('dominant', 'right'));
    // Back mid-join: the blend as drawn, its fading ink kept (the helping hand waves as it appears).
    await steps(page, 'move 600 420 4; settle');
    await page.evaluate(() => window.__app.helpingHand.react('wave'));
    await steps(page, 'wait 300');
    await page.keyboard.press('h');
    await steps(page, 'wait 200');
    await seam('leaving mid-join');
    await steps(page, 'settle');
    // Leaving while the main model's emote draws its marks on both hands: the marks stay, fading out.
    await setMode(page, true);
    await steps(page, 'move 610 420 4; settle');
    await page.keyboard.press('b');
    await steps(page, 'wait 600');
    await seam('leaving mid-emote, its ink kept');
    await steps(page, 'wait 2500; settle');
    await page.evaluate(() => window.__app.setSetting('dominant', 'right'));
    await steps(page, 'move 640 420 4; settle');
  },

  async duet(page) {
    await setMode(page, true);
    await steps(page, 'move 640 420; wait 60; move 650 420; settle');
    const hint = await page.evaluate(() => document.querySelector('.bb-duets-sec .bb-sec-head .bb-hint').textContent);
    check(hint === 'with both your hands', 'the Two hands section says both are yours', hint);
    for (const id of ['high-five', 'fist-bump', 'slow-clap']) {
      const r = await page.evaluate(async (id) => {
        const a = window.__app;
        const events = [];
        const fills = new Set();
        const off = a.on('duet', (d) => d.phase === 'event' && events.push(d.type));
        const remove = a.addUpdater(() => {
          if (a.duets.active) fills.add(a.helpingHand.fill);
          return false;
        });
        const result = await a.playDuet(id);
        off();
        remove();
        return { result, events, fills: [...fills] };
      }, id);
      await steps(page, 'settle');
      const s = await state(page);
      check(r.result === 'completed' && r.events.length > 0, `${id} in two-handed mode completes with its events`, j(r));
      check(r.fills.length === 1 && r.fills[0] === '#FFFFFF', `${id}: both hands white`, j(r.fills));
      check(s.role === 'twin' && s.cursorErr < 0.6 && s.twinErr < 0.6 && Math.abs((s.cursorPin.x + s.twinPin.x) / 2 - s.pointer.x) < 0.01, `${id}: both back beside the crosshair`, j({ c: s.cursorErr, t: s.twinErr }));
    }
    await steps(page, 'shot duet-after 550 340 200 140 4');
    await setMode(page, false);
    await steps(page, 'settle');
  },

  async swap(page) {
    await setMode(page, true);
    await steps(page, 'move 640 420; wait 60; move 650 420; settle');
    const before = await page.evaluate(() => window.__swaps);
    await tap(page);
    await page.waitForTimeout(80);
    await tap(page);
    await steps(page, 'wait 120');
    const s = await state(page);
    const hint = await page.evaluate(() => {
      const t = window.__app.twoHands.crosshair;
      const r = t.hintEl.getBoundingClientRect();
      return { shown: !t.hintEl.hidden && t.hintEl.classList.contains('is-shown'), text: t.hintEl.textContent, live: t.live.textContent, box: { x0: r.left, x1: r.right, y0: r.top, y1: r.bottom } };
    });
    check((await page.evaluate(() => window.__swaps)) === before && s.dominant === 'right' && s.cursorHand === 'right', 'double-tap Ctrl: no swap', j({ dominant: s.dominant }));
    check(hint.shown && hint.text === 'Both hands are yours' && /no AI hand to swap with/.test(hint.live) && hint.box.y1 < s.pointer.y, 'a small hint over the crosshair says why', j(hint));
    await steps(page, 'shot swap-hint 550 340 200 120 3');
    await steps(page, ['eval document.querySelector(".bb-helper").scrollIntoView({ block: "center" })']);
    const pressed = await page.evaluate(() => [...document.querySelectorAll('.bb-helper [data-hand]')].map((b) => `${b.dataset.hand}:${b.getAttribute('aria-disabled')}`).join(' '));
    check(pressed === 'right:true left:true', 'the panel\'s hand switch waits', pressed);
    await steps(page, 'hover ".bb-helper [data-hand=left]" 0 0 6; click; settle');
    check((await state(page)).dominant === 'right', 'clicking it changes nothing');
    const box = await page.locator('.bb-helper').boundingBox();
    await steps(page, `shot panel-two-hands ${box.x - 8} ${box.y - 8} ${box.width + 16} ${Math.min(box.height + 16, 330)} 2`);
    await steps(page, ['eval document.querySelector(".bb-panel").parentElement.scrollTop = 0']);
    await setMode(page, false);
    await steps(page, 'settle');
  },

  async turn(page) {
    await setMode(page, false);
    await steps(page, 'move 610 420; wait 60; move 620 420; settle');
    const clip = { x: 620 - 150, y: 420 - 90, width: 300, height: 190 };
    // H during a swap's turn: the frame after H (no time passing) is the one before; it enters once
    // the turn is over, gliding.
    await tap(page);
    await page.waitForTimeout(60);
    await tap(page);
    await page.waitForTimeout(90);
    let s = await state(page);
    const turning = await page.evaluate(() => window.__app.handCursor.flipping);
    await page.evaluate(
      () =>
        new Promise((done) => {
          const raf = window.requestAnimationFrame.bind(window);
          const held = [];
          window.requestAnimationFrame = (cb) => (held.push(cb), 0);
          window.__still = () => {
            for (const cb of held.splice(0)) cb(0);
          };
          window.__release = () => {
            window.requestAnimationFrame = raf;
            for (const cb of held.splice(0)) raf(cb);
          };
          setTimeout(done, 60);
        }),
    );
    const before = await page.screenshot({ clip });
    await page.keyboard.press('h');
    await page.evaluate(() => window.__still());
    const after = await page.screenshot({ clip });
    await page.evaluate(() => window.__release());
    const pct = await changed(page, before, after);
    check(turning && pct < 0.25, 'H mid-turn: no pop (the turn goes on)', `${pct.toFixed(2)} % of the pixels changed`);
    let rows = await sample(page, 50);
    await steps(page, 'settle');
    s = await state(page);
    check(rows.some((r) => r.role === 'joining') && maxStep(rows, (r) => r.cursorPin) < 6 && maxStep(rows, (r) => r.twinPin) < 12, 'then it enters, gliding', `max ${maxStep(rows, (r) => r.cursorPin).toFixed(1)} / ${maxStep(rows, (r) => r.twinPin).toFixed(1)} px a frame`);
    check(s.active && s.cursorHand === 'left' && s.cursorPin.x < s.pointer.x && s.twinPin.x > s.pointer.x, 'as the left hand, on the crosshair\'s left', j({ cursor: s.cursorPin, other: s.twinPin }));
    // A swap asked for while leaving waits until you are one hand: the cursor glides back to the
    // pointer from its side, then turns.
    await page.keyboard.press('h');
    await page.waitForTimeout(150);
    await page.evaluate(() => {
      window.__rows = [];
      const tick = () => {
        window.__rows.push(window.__state());
        if (window.__rows.length < 60) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await tap(page);
    await page.waitForTimeout(60);
    await tap(page);
    await page.waitForTimeout(1200);
    rows = await page.evaluate(() => window.__rows);
    await steps(page, 'settle');
    s = await state(page);
    const firstTurn = rows.findIndex((r) => r.cursorHand === 'right');
    check(maxStep(rows, (r) => r.cursorPin) < 6, 'a swap while leaving: your hand glides back (no jump)', `max ${maxStep(rows, (r) => r.cursorPin).toFixed(1)} px a frame`);
    check(firstTurn > 0 && rows[firstTurn].k === 0, 'the swap waits until you are one hand', j({ at: firstTurn, k: rows[firstTurn]?.k }));
    check(s.dominant === 'right' && s.cursorHand === 'right' && s.role === 'ai' && s.helperPos.x < s.pointer.x, 'then swaps: the helping hand back on your left', j({ dominant: s.dominant, x: s.helperPos.x }));
    // A duet started while the helping hand joins: its glove goes on turning white.
    await page.keyboard.press('h');
    await page.waitForTimeout(100);
    const r = await page.evaluate(async () => {
      const a = window.__app;
      const fills = [];
      const off = a.addUpdater(() => {
        if (a.duets.active) fills.push(a.helpingHand.fill);
        return false;
      });
      const result = await a.playDuet('fist-bump');
      off();
      return { result, start: fills[0], end: fills[fills.length - 1] };
    });
    await steps(page, 'settle');
    s = await state(page);
    check(r.result === 'completed' && r.end === '#FFFFFF' && s.role === 'twin' && s.fill === '#FFFFFF', 'a duet started while it joins: white by its end', j(r));
    await setMode(page, false);
    await steps(page, 'settle');
  },

  async persist(page) {
    await steps(page, 'move 640 420; wait 60; move 650 420; settle');
    await page.keyboard.press('h');
    await steps(page, 'settle');
    check((await state(page)).active, 'H switches it on');
    await reload(page);
    await steps(page, 'move 640 420; wait 60; move 650 420; settle');
    let s = await state(page);
    check(s.twoHanded && s.active && s.role === 'twin' && s.twinVisible, 'remembered across a reload', j({ active: s.active, role: s.role }));
    const checked = await page.evaluate(() => document.querySelector('.bb-helper .bb-switch-input').checked);
    check(checked, 'the switch shows it');
    // The panel switch, from the keyboard: off, remembered.
    await page.focus('.bb-helper .bb-switch-input');
    await page.keyboard.press('Space');
    await steps(page, 'settle');
    check(!(await state(page)).active, 'the panel switch turns it off');
    await reload(page);
    check(!(await state(page)).twoHanded, 'off is remembered too');
    const url = new URL(page.url());
    url.searchParams.set('hands', '2');
    await reload(page, url.href);
    check((await state(page)).active, 'hands=2 wins');
    await page.keyboard.press('h');
    await steps(page, 'settle');
    url.searchParams.set('hands', '1');
    await page.evaluate(() => window.__app.setSetting('twoHanded', true)); // stored on
    await reload(page, url.href);
    check(!(await state(page)).twoHanded, 'hands=1 wins over what was stored');
    url.searchParams.set('hands', '2');
    url.searchParams.set('hand', 'left');
    await reload(page, url.href);
    await steps(page, 'move 640 420; wait 60; move 650 420; settle');
    s = await state(page);
    check(s.cursorHand === 'left' && s.helperHand === 'right' && s.cursorPin.x < s.pointer.x && s.twinPin.x > s.pointer.x, 'hand=left: the cursor your left hand on the crosshair\'s left', j({ cursor: s.cursorPin, other: s.twinPin }));
    check(s.cursorErr < 0.6 && s.twinErr < 0.6 && s.crossErr < 0.5, 'pinned exactly', j({ c: s.cursorErr, t: s.twinErr, x: s.crossErr }));
    await steps(page, 'hover ".bb-pose[data-pose=fist]" 0 0 6; settle');
    s = await state(page);
    await shoot(page, 'left-control', s);
    const cmp = await mirrored(page, 'left-control');
    check(cmp.inked > 150 && cmp.pct < 0.5, 'left-handed: both point in, mirror images', `${cmp.pct.toFixed(2)} % of ${cmp.inked} off`);
    await page.keyboard.press('h');
    await steps(page, 'move 640 420 6; settle');
    s = await state(page);
    check(s.role === 'ai' && s.helperHand === 'right' && s.helperPos.x > s.pointer.x, 'leaving: the AI comes back as your right hand, on your right', j({ x: s.helperPos.x }));
    url.searchParams.delete('hand');
    url.searchParams.delete('hands');
    await page.evaluate(() => window.__app.setSetting('dominant', 'right'));
    await reload(page, url.href);
  },

  async edges(page) {
    await setMode(page, true);
    await steps(page, 'move 640 420; wait 60; move 650 420; settle');
    const inside = (s, w, h) => {
      const boxes = [
        [s.cursorPin, s.cursorExtent],
        [s.twinPin, s.twinExtent],
      ].map(([p, e]) => ({ x0: p.x - e.left, x1: p.x + e.right, y0: p.y - e.top, y1: p.y + e.bottom }));
      const [a, b] = boxes;
      return { ok: boxes.every((b) => b.x0 >= 0 && b.y0 >= 0 && b.x1 <= w && b.y1 <= h), apart: a.x1 <= b.x0 || b.x1 <= a.x0, boxes };
    };
    const probe = async (label, x, y) => {
      await steps(page, `move ${x} ${y} 6; settle`);
      const s = await state(page);
      const { w, h } = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
      const r = inside(s, w, h);
      check(r.ok && r.apart, `${label}: both hands inside the window, side by side`, j(r.boxes.map((b) => [b.x0, b.y0, b.x1, b.y1].map((v) => Math.round(v)))));
      check(s.crossErr < 0.5 && s.cursorErr < 0.6 && s.twinErr < 0.6, `${label}: the crosshair exact, the hands on their pins`, j({ x: s.crossErr, c: s.cursorErr, t: s.twinErr }));
      return s;
    };
    for (const [label, x, y] of [
      ['left edge', 0, 400],
      ['right edge', 1279, 400],
      ['top edge', 640, 0],
      ['bottom edge', 640, 799],
      ['top-left corner', 2, 2],
      ['bottom-right corner', 1277, 797],
    ]) {
      const s = await probe(label, x, y);
      if (label === 'left edge' || label === 'bottom-right corner') {
        const sx = Math.max(0, Math.min(1280 - 220, x - 110));
        const sy = Math.max(0, Math.min(800 - 150, y - 75));
        await steps(page, `shot edge-${label.replace(/ /g, '-')} ${sx} ${sy} 220 150 3`);
      }
      if (label === 'left edge') check(s.twinPin.x - s.pointer.x > -20, 'squeezed in toward the crosshair', j({ pin: s.twinPin }));
    }
    // A resize with the pointer near the right edge: still inside.
    await steps(page, 'move 1260 400 6; settle');
    await page.setViewportSize({ width: 1000, height: 700 });
    await steps(page, 'frames 4; settle');
    const s = await state(page);
    const r = inside(s, 1000, 700);
    check(r.ok && r.apart && s.pointer.x <= 1000, 'a smaller window: both hands still inside', j({ pointer: s.pointer, boxes: r.boxes }));
    await page.setViewportSize({ width: 1280, height: 800 });
    await steps(page, 'move 640 420 4; settle');
    await setMode(page, false);
    await steps(page, 'settle');
  },

  async touch(page) {
    await setMode(page, true);
    await steps(page, 'move 640 420; wait 60; move 650 420; settle');
    await page.evaluate(() => {
      for (const type of ['pointerdown', 'pointerup']) window.dispatchEvent(new PointerEvent(type, { pointerType: 'touch', clientX: 300, clientY: 300, isPrimary: true, bubbles: true }));
    });
    await steps(page, 'frames 3');
    let s = await state(page);
    check(!s.cursorVisible && !s.twinVisible && !s.crossShown && !s.systemCursor, 'touch: no hands, no crosshair, the system cursor back', j({ c: s.cursorVisible, t: s.twinVisible, x: s.crossShown }));
    await page.focus('.bb-helper .bb-switch-input');
    await page.keyboard.press('Space');
    await steps(page, 'frames 3');
    s = await state(page);
    check(!s.twoHanded && !s.active && s.role === 'ai', 'the switch still works');
    await reload(page);
    check(!(await state(page)).twoHanded, 'and is remembered');
    await page.focus('.bb-helper .bb-switch-input');
    await page.keyboard.press('Space');
    await steps(page, 'frames 3');
    s = await state(page);
    check(s.twoHanded && s.role === 'twin' && !s.twinVisible && !s.crossShown, 'on again, with no pointer: nothing shows');
    await steps(page, 'move 640 420; wait 60; move 650 420; settle');
    s = await state(page);
    check(s.cursorVisible && s.twinVisible && s.crossErr < 0.5, 'a mouse again: both hands and the crosshair');
    // The hand cursor switched off: no hands, no crosshair, the system cursor.
    await page.evaluate(() => window.__app.setSetting('handCursor', false));
    await steps(page, 'move 600 400 3; frames 3');
    s = await state(page);
    check(!s.cursorVisible && !s.twinVisible && !s.crossShown && !s.systemCursor, 'the hand cursor off: no hands, no crosshair', j({ c: s.cursorVisible, t: s.twinVisible, x: s.crossShown }));
    await page.evaluate(() => window.__app.setSetting('handCursor', true));
    await steps(page, 'move 640 420 3; settle');
    s = await state(page);
    check(s.cursorVisible && s.twinVisible && s.crossErr < 0.5, 'on again: both hands and the crosshair');
    await setMode(page, false);
    await steps(page, 'settle');
  },

  async reduced(page) {
    const url = new URL(page.url());
    url.searchParams.set('anim', '0');
    await reload(page, url.href);
    await steps(page, 'move 640 420; wait 60; move 650 420; settle');
    await page.keyboard.press('h');
    let rows = await sample(page, 3);
    check(rows.every((r) => r.role === 'twin' && r.k === 1 && r.fill === '#FFFFFF'), 'anim=0: two hands at once', j(rows.map((r) => [r.role, r.k])));
    await steps(page, 'hover ".bb-pose[data-pose=fist]" 0 0 3; settle; click; frames 2');
    const still = await page.evaluate(() => window.__app.twoHands.crosshair.el.classList.contains('is-tap-still'));
    const s = await state(page);
    check(still && s.bursts > 0, 'a click: the motion lines shown still', j({ still, bursts: s.bursts }));
    await steps(page, 'wait 500; move 650 420 3; settle');
    await page.keyboard.press('h');
    rows = await sample(page, 3);
    check(rows.every((r) => r.role === 'ai' && r.k === 0 && r.fill !== '#FFFFFF' && !r.crossShown), 'and back at once, in its colour', j(rows.map((r) => [r.role, r.k, r.fill])));
    url.searchParams.delete('anim');
    await reload(page, url.href);
  },

  async hidden(page) {
    await setMode(page, false);
    await steps(page, 'move 620 360; wait 60; move 630 360; settle');
    await page.evaluate(() => window.__app.setSetting('transition', 1));
    await page.keyboard.press('h');
    await steps(page, 'frames 12');
    // Hidden as a background tab is: no animation frames, visibilityState 'hidden'; back, the frames
    // resume with a long gap since the last one.
    await page.evaluate(() => {
      const raf = window.requestAnimationFrame.bind(window);
      const held = [];
      window.requestAnimationFrame = (cb) => (held.push(cb), 0);
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
      window.__show = () => {
        delete document.visibilityState;
        delete document.hidden;
        window.requestAnimationFrame = raf;
        document.dispatchEvent(new Event('visibilitychange'));
        for (const cb of held.splice(0)) raf(cb);
      };
    });
    await new Promise((r) => setTimeout(r, 100)); // a frame already asked for runs
    const mid = await state(page);
    await new Promise((r) => setTimeout(r, 1200));
    const still = await state(page);
    await page.evaluate(() => window.__show());
    const rows = await sample(page, 70);
    await steps(page, 'settle');
    const s = await state(page);
    check(mid.role === 'joining' && mid.k > 0 && mid.k < 0.5 && still.k === mid.k && still.role === 'joining', 'hidden mid-blend: it waits where it was', j({ k: [mid.k, still.k], role: still.role }));
    check(rows[0].k - mid.k < 0.1 && rows.some((r) => r.role === 'joining'), 'back: the blend goes on from there', j({ from: mid.k, first: rows[0].k }));
    check(maxStep([still, ...rows], (r) => r.twinPin) < 12 && maxStep([still, ...rows], (r) => r.cursorPin) < 6, 'no jump', `max ${maxStep([still, ...rows], (r) => r.twinPin).toFixed(1)} px a frame`);
    check(s.role === 'twin' && s.k === 1 && s.crossErr < 0.5 && s.twinErr < 0.6, 'and ends joined');
    // Leaving, hidden half way, too.
    await page.keyboard.press('h');
    await steps(page, 'frames 12');
    await page.evaluate(() => {
      const raf = window.requestAnimationFrame.bind(window);
      const held = [];
      window.requestAnimationFrame = (cb) => (held.push(cb), 0);
      window.__show = () => {
        window.requestAnimationFrame = raf;
        for (const cb of held.splice(0)) raf(cb);
      };
    });
    const leaving = await state(page);
    await new Promise((r) => setTimeout(r, 1200));
    await page.evaluate(() => window.__show());
    const back = await sample(page, 70);
    await steps(page, 'settle');
    const e = await state(page);
    check(maxStep([leaving, ...back], (r) => r.helperPos) < 12 && maxStep([leaving, ...back], (r) => r.cursorPin) < 6, 'leaving hidden half way: no jump either', `max ${maxStep([leaving, ...back], (r) => r.helperPos).toFixed(1)} px a frame`);
    check(e.role === 'ai' && e.k === 0 && !e.crossShown && e.fill !== '#FFFFFF', 'and ends as the helping hand');
    await page.evaluate(() => window.__app.setSetting('transition', 0.5));
  },
};

try {
  const page = await open();
  for (const name of args.cases) {
    if (!cases[name]) throw new Error(`Unknown case ${name}`);
    current = name;
    console.log(name);
    try {
      await cases[name](page);
    } catch (error) {
      check(false, 'threw', error.message);
    }
  }
} finally {
  await app?.close();
}
for (const p of app?.problems ?? []) problems.push(p);
if (failures.length) {
  console.log(`${failures.length} failure(s):\n  ${failures.join('\n  ')}`);
  process.exitCode = 1;
}
if (problems.length) {
  console.log(`${problems.length} page error(s):\n  ${[...new Set(problems)].join('\n  ')}`);
  process.exitCode = 1;
}
if (!failures.length && !problems.length) console.log(`all checks passed → ${out}`);
