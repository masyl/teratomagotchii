#!/usr/bin/env node
/**
 * Swapping hands end to end (double-tap Ctrl: src/ui/HandSwapKeys.js, src/anim/HandSwap.js,
 * HandSprite.setHandedness), with real keyboard and mouse input in headless Chrome (real GPU), like
 * scripts/pointer.mjs. Every case checks what it should and saves its frames to shots/swap/:
 *
 *   detect   the double tap: two taps swap; Ctrl+C, a held Ctrl (auto-repeat), Ctrl then another
 *            key, a click or the wheel in between, slow taps never do; a triple tap swaps once; the
 *            right Ctrl and a focused text field count
 *   mirror   the hand cursor mirroring the main model: after the swap it is that picture's mirror
 *            image (a left hand), pinned on the pointer through the turn
 *   limp     the main model limp (Escape): a right-handed cursor mirrors it, a left-handed one hangs
 *            limp on its own rig (its flaps lag the pointer the right way round)
 *   talk     the helping hand talking (its clock frozen on a word): the bubble stays and glides round
 *            with it (no jump), the same word is read, the beak turns to point at the cursor from the
 *            other side, the line finishes
 *   emote    a reaction (bye bye, frozen half way) and a quick tap in flight both go on and finish
 *   drag     mid-drag (pinch): still pinched, pinned on the pointer, released as ever
 *   select   over a select box: still pointing the same way (Point left → its partner on a left
 *            hand), pinned on the pointer through the turn
 *   reverse  a swap during a swap turns back cleanly (no jump, back where it was)
 *   duet     a duet each way completes; a swap asked for during one waits for its end
 *   persist  remembered across a reload; the URL (hand=) wins; anim=0 swaps at once; no pointer
 *            (touch): the panel switch works and the helper talks from its own corner
 *
 *   node scripts/hand-swap.mjs                    # every case
 *   node scripts/hand-swap.mjs --case talk,select # some
 *
 * Options: --case (comma-separated), --size WxH (1280x800), --dpr N (1), --out (shots/swap). Exit
 * code 1 on a failed check or a page error.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mirrorDiff, openApp, runSteps } from './pointer.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CASES = ['detect', 'mirror', 'limp', 'talk', 'emote', 'drag', 'select', 'reverse', 'duet', 'persist'];

function parseArgs(argv) {
  const args = { cases: CASES, size: '1280x800', dpr: 1, out: 'shots/swap' };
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

/** In-page helpers: a swap counter and a per-frame sampler of both hands. */
const SETUP = () => {
  const app = window.__app;
  window.__swaps = 0;
  app.on('settings', ({ key }) => {
    if (key === 'dominant') window.__swaps++;
  });
  const THREE = app.THREE;
  const v = new THREE.Vector3();
  /** Client px of the cursor's wrist and index fingertip, as drawn now. */
  window.__aim = () => {
    const c = app.handCursor;
    const rig = c.mode === 'mirror' ? null : c.rig;
    if (!rig) return null;
    return { tip: c.markerClient('index_tip'), wrist: c.project(rig.object.getWorldPosition(v)) };
  };
  /** Per animation frame, n frames: both hands' state as drawn. */
  window.__sample = async (n) => {
    const rows = [];
    for (let i = 0; i < n; i++) {
      await new Promise((r) => requestAnimationFrame(r));
      const c = app.handCursor;
      const hh = app.helpingHand;
      const p = c.pointer;
      const d = c.visible && p ? c.drawnHotspot() : null;
      rows.push({
        err: d ? Math.hypot(d.x - p.x, d.y - p.y) : null,
        mode: c.mode,
        ctx: c.context?.source ?? null,
        pose: c.poseController.pose?.id ?? null,
        mirrored: c.mirrored,
        flipping: c.flipping,
        angle: (c._flipAngle() * 180) / Math.PI,
        helper: hh?.position ? { x: hh.position.x, y: hh.position.y } : null,
        helperMirrored: hh?.mirrored,
        helperAngle: hh ? (hh._flipAngle() * 180) / Math.PI : 0,
        talking: hh?.talking,
        bubble: hh?.bubble.shown,
        bubbleAt: hh?.bubble.shown ? (({ left, top }) => ({ x: left, y: top }))(hh.bubble.el.getBoundingClientRect()) : null,
        word: hh?.talk.word,
        emote: hh?.motion.emotes.playing ?? null,
        cursorEmote: c.motion.emotes.playing ?? null,
      });
    }
    return rows;
  };
};

let app = null;
async function open(query = '') {
  if (app) await app.close();
  app = await openApp({ size: args.size, dpr: args.dpr, query, ui: true, helper: true });
  await app.page.evaluate(SETUP);
  await app.page.evaluate(() => {
    const hh = window.__app.helpingHand;
    if (hh) hh.bob = false; // repeatable shots
  });
  return app.page;
}

const steps = (page, list) => runSteps(page, list, { out, log: () => {} });
const tap = (page, key = 'Control', hold = 30) => page.keyboard.press(key, { delay: hold });
async function doubleTap(page, { gap = 80, keys = ['Control', 'Control'] } = {}) {
  await tap(page, keys[0]);
  await page.waitForTimeout(gap);
  await tap(page, keys[1]);
}
const swaps = (page) => page.evaluate(() => window.__swaps);
const state = (page) =>
  page.evaluate(() => {
    const a = window.__app;
    const c = a.handCursor;
    const hh = a.helpingHand;
    return {
      dominant: a.settings.dominant,
      cursor: c.handedness,
      cursorMirrored: c.mirrored,
      helper: hh?.handedness,
      helperMirrored: hh?.mirrored,
      side: hh?.side,
      helperX: hh?.position?.x ?? null,
      pointer: c.pointer,
      mode: c.mode,
      ctx: c.context?.source ?? null,
      pose: c.poseController.pose?.id ?? null,
    };
  });
async function reset(page, hand = 'right') {
  await page.evaluate((hand) => {
    const a = window.__app;
    a.stopDuet();
    a.helpingHand?.hush();
    a.setSetting('dominant', hand);
  }, hand);
  await steps(page, 'settle');
}

/** The largest pin error and the largest per-frame helper step over sampled frames. */
function summarise(rows) {
  let err = 0;
  let step = 0;
  let turn = 0;
  let bubble = 0;
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].err != null) err = Math.max(err, rows[i].err);
    if (i && rows[i].helper && rows[i - 1].helper) step = Math.max(step, Math.hypot(rows[i].helper.x - rows[i - 1].helper.x, rows[i].helper.y - rows[i - 1].helper.y));
    if (i) turn = Math.max(turn, Math.abs(rows[i].angle - rows[i - 1].angle), Math.abs(rows[i].helperAngle - rows[i - 1].helperAngle));
    const [a, b] = [rows[i - 1]?.bubbleAt, rows[i].bubbleAt];
    if (a && b) bubble = Math.max(bubble, Math.hypot(b.x - a.x, b.y - a.y));
  }
  return { err, step, turn, bubble, flipped: rows.some((r) => r.flipping) };
}

// ── cases ─────────────────────────────────────────────────────────────────────────────────────

const cases = {
  async detect(page) {
    await steps(page, 'move 640 420; wait 60; move 650 420; settle');
    const run = async (what, fn, expect) => {
      const before = await swaps(page);
      await fn();
      await page.waitForTimeout(450); // past any double tap's window
      const n = (await swaps(page)) - before;
      check(n === expect, what, `${n} swap(s), expected ${expect}`);
    };
    await run('double tap swaps', () => doubleTap(page), 1);
    check((await state(page)).cursor === 'left', 'the hand cursor is the left hand');
    await run('double tap again swaps back', () => doubleTap(page), 1);
    await run('right Ctrl counts', () => doubleTap(page, { keys: ['ControlRight', 'ControlRight'] }), 1);
    await run('left then right Ctrl counts', () => doubleTap(page, { keys: ['Control', 'ControlRight'] }), 1);
    await run('Ctrl+C twice does not', async () => {
      await page.keyboard.press('Control+c');
      await page.waitForTimeout(60);
      await page.keyboard.press('Control+c');
    }, 0);
    await run('tap, then Ctrl+C does not', async () => {
      await tap(page);
      await page.waitForTimeout(60);
      await page.keyboard.down('Control');
      await page.keyboard.press('c');
      await page.keyboard.up('Control');
    }, 0);
    await run('Ctrl held (auto-repeat), then a tap, does not', async () => {
      await page.keyboard.down('Control');
      for (let i = 0; i < 6; i++) {
        await page.waitForTimeout(80);
        await page.keyboard.down('Control'); // auto-repeat
      }
      await page.keyboard.up('Control');
      await page.waitForTimeout(60);
      await tap(page);
    }, 0);
    await run('Ctrl then another key then Ctrl does not', async () => {
      await tap(page);
      await page.waitForTimeout(40);
      await tap(page, 'Shift');
      await page.waitForTimeout(40);
      await tap(page);
    }, 0);
    await run('Ctrl, a click, Ctrl does not', async () => {
      await tap(page);
      await page.mouse.down();
      await page.mouse.up();
      await tap(page);
    }, 0);
    await run('Ctrl, the wheel, Ctrl does not', async () => {
      await tap(page);
      await page.mouse.wheel(0, 40);
      await tap(page);
    }, 0);
    await page.evaluate(() => window.__app.resetView()); // the wheel zoomed the stage
    await run('slow taps (450 ms apart) do not', () => doubleTap(page, { gap: 450 }), 0);
    await run('a long second press does not', async () => {
      await tap(page);
      await page.waitForTimeout(60);
      await tap(page, 'Control', 500);
    }, 0);
    await run('a triple tap swaps once', async () => {
      await tap(page);
      await page.waitForTimeout(70);
      await tap(page);
      await page.waitForTimeout(70);
      await tap(page);
    }, 1);
    await reset(page);
    // Focus in a text field: still swaps, and types nothing.
    await steps(page, ['eval document.querySelector(".bb-talk-text").scrollIntoView({ block: "center" })']);
    await page.focus('.bb-talk-text');
    const text = await page.inputValue('.bb-talk-text');
    await run('focus in a text field: swaps', () => doubleTap(page), 1);
    check((await page.inputValue('.bb-talk-text')) === text, 'the text field is unchanged');
    check(await page.evaluate(() => document.activeElement?.classList.contains('bb-talk-text')), 'the text field keeps the focus');
    await page.evaluate(() => document.activeElement?.blur());
    await reset(page);
    // The panel switch.
    await steps(page, ['eval document.querySelector(".bb-helper").scrollIntoView({ block: "center" })']);
    await steps(page, 'hover ".bb-helper [data-hand=left]" 0 0 8; click; settle');
    const s = await state(page);
    check(s.dominant === 'left' && s.cursor === 'left' && s.helper === 'right', 'the panel switch makes you the left hand', JSON.stringify(s));
    const pressed = await page.evaluate(() => [...document.querySelectorAll('.bb-helper [data-hand]')].map((b) => `${b.dataset.hand}:${b.getAttribute('aria-pressed')}`).join(' '));
    check(pressed === 'right:false left:true', 'the switch shows it', pressed);
    const box = await page.locator('.bb-helper').boundingBox();
    await steps(page, `shot panel-helper ${box.x - 8} ${box.y - 8} ${box.width + 16} 200 2`);
    await reset(page);
  },

  async mirror(page) {
    // The cursor alone (helper off) over the plain stage, the main model small and far, mirroring it.
    // A big cursor (112 px): a line missing or a face turned inside out would be many pixels.
    await page.evaluate(() => {
      window.__app.setSetting('helper', false);
      window.__app.setSetting('zoom', 25);
      window.__app.setSetting('tiles', false);
      window.__app.setSetting('cursorSize', 112);
    });
    for (const pose of ['pointer', 'peace', 'fist', 'ok-hand']) {
      await page.evaluate((pose) => window.__app.setPose(pose, { animate: false }), pose);
      await steps(page, 'move 230 590; wait 60; move 240 600; wait 200; settle'); // past a control's grace
      const clip = { x: 240 - 120, y: 600 - 120, width: 240, height: 240 };
      const before = await page.screenshot({ clip });
      await doubleTap(page);
      const rows = await page.evaluate(() => window.__sample(30));
      await steps(page, 'settle');
      const after = await page.screenshot({ clip });
      const s = summarise(rows);
      check(s.flipped, `${pose}: it turned`);
      check(s.err < 0.6, `${pose}: pinned on the pointer through the turn`, `max ${s.err.toFixed(2)} px`);
      const off = rows.find((r) => r.mode !== 'mirror' || r.ctx !== null);
      check(!off, `${pose}: still mirroring the main model`, off ? JSON.stringify(off) : '');
      const cmp = await mirrorDiff(page, before, after);
      check(cmp.inked > 500 && cmp.pct < 0.5, `${pose}: the left hand is the mirror image of the right`, `${cmp.pct.toFixed(2)} % of ${cmp.inked} ink px off`);
      writeFileSync(resolve(out, `mirror-${pose}.png`), Buffer.from(cmp.sheet, 'base64'));
      await reset(page);
    }
    await page.evaluate(() => {
      window.__app.setSetting('helper', true);
      window.__app.setSetting('zoom', 'auto');
      window.__app.setSetting('cursorSize', 48);
      window.__app.setSetting('tiles', true);
      window.__app.setPose('pointer', { animate: false });
    });
    await steps(page, 'move 640 420; wait 60; move 650 420; settle');
  },

  async limp(page) {
    await steps(page, 'move 300 600; wait 60; move 310 610; settle');
    await page.evaluate(() => window.__app.setSetting('ragdoll', true));
    await steps(page, 'frames 20');
    let s = await state(page);
    check(s.mode === 'mirror' && s.ctx === null, 'right hand: mirrors the limp main model', JSON.stringify(s));
    await doubleTap(page);
    await steps(page, 'move 400 600 8; move 300 600 8; frames 20');
    s = await state(page);
    const limp = await page.evaluate(() => window.__app.handCursor.ragdoll);
    check(s.ctx === 'limp' && s.mode === 'own' && limp && s.cursorMirrored, 'left hand: limp on its own rig', JSON.stringify(s));
    await steps(page, 'cursor limp-left 40 3');
    await page.evaluate(() => window.__app.setSetting('ragdoll', false));
    await steps(page, 'settle');
    s = await state(page);
    check(s.ctx === null && s.mode === 'mirror', 'firm again: back to mirroring', JSON.stringify(s));
    await reset(page);
  },

  async talk(page) {
    await steps(page, 'move 700 380; wait 60; move 710 380; settle');
    await page.evaluate(() => {
      const hh = window.__app.helpingHand;
      hh.say('Point at anything, and I will tag along with you all day.').then((r) => (window.__said = r));
    });
    await page.waitForFunction(() => window.__app.helpingHand.talk.phase === 'reading', null, { timeout: 5000 });
    // Freeze on the third word's first opening (the beak open).
    await page.evaluate(() => {
      const t = window.__app.helpingHand.talk;
      t.timeScale = 0;
      t.seek(t.readStart + t.timeline.words[2].peak);
    });
    await steps(page, 'settle');
    const beak = () =>
      page.evaluate(() => {
        const hh = window.__app.helpingHand;
        const tip = hh.markerClient('index_tip');
        const back = hh.markerClient('back_center');
        return { dx: tip.x - back.x, word: hh.talk.word, phase: hh.talk.phase, open: hh.talk.open, bubble: hh.bubble.shown, x: hh.position.x, pointer: hh.cursor.pointer.x };
      });
    const b0 = await beak();
    check(b0.dx > 0 && b0.x < b0.pointer, 'before: the left helper beside the cursor, its beak pointing right', JSON.stringify(b0));
    const clip = '480 220 460 320 2';
    await steps(page, `shot talk-before ${clip}`);
    await doubleTap(page);
    await steps(page, 'frames 8');
    await steps(page, `shot talk-mid ${clip}`);
    const rows = await page.evaluate(() => window.__sample(80));
    await steps(page, 'settle');
    await steps(page, `shot talk-after ${clip}`);
    const b1 = await beak();
    const s = summarise(rows);
    check(rows.every((r) => r.talking && r.bubble), 'the bubble stays all along');
    check(rows.every((r) => r.word === b0.word), 'the same word is read all along', `word ${b0.word}`);
    check(b1.dx < 0 && b1.x > b1.pointer, 'after: the right helper on the cursor\'s right, its beak pointing left at it', JSON.stringify(b1));
    check(Math.abs(b1.open - b0.open) < 1e-6, 'the jaw holds its opening', `${b0.open} → ${b1.open}`);
    check(s.step < 40, 'the helper glides round (no jump)', `max ${s.step.toFixed(1)} px a frame`);
    // Its placement changes on the way round (below the cursor's hand, then spread away on the other
    // side): the bubble glides there (a cut would be one frame of ~300 px).
    check(s.bubble < 80, 'the bubble glides round with it (no jump)', `max ${s.bubble.toFixed(1)} px a frame`);
    // Let the line finish.
    await page.evaluate(() => (window.__app.helpingHand.talk.timeScale = 1));
    await page.waitForFunction(() => window.__said, null, { timeout: 15000 });
    check((await page.evaluate(() => window.__said)) === 'done', 'the line finishes');
    await reset(page);
  },

  async emote(page) {
    await steps(page, 'move 700 380; wait 60; move 710 380; settle');
    // A reaction frozen half way.
    await page.evaluate(() => {
      const hh = window.__app.helpingHand;
      window.__wave = null;
      hh.playEmote('bye-bye').then((r) => (window.__wave = r));
      hh.motion.emotes.timeScale = 0;
      hh.motion.emotes.seek(0.6);
    });
    await steps(page, 'frames 3; shot emote-before 480 220 460 320 2');
    await doubleTap(page);
    const rows = await page.evaluate(() => window.__sample(40));
    check(rows.every((r) => r.emote === 'bye-bye'), 'the helper\'s wave goes on through the swap');
    await steps(page, 'shot emote-after 480 220 460 320 2');
    await page.evaluate(() => (window.__app.helpingHand.motion.emotes.timeScale = 1));
    await page.waitForFunction(() => window.__wave, null, { timeout: 8000 });
    check((await page.evaluate(() => window.__wave)) === 'completed', 'the wave completes');
    await reset(page);

    // A quick tap in flight (slowed down), then a swap.
    await steps(page, 'move 300 600; wait 60; move 310 610; settle');
    await page.evaluate(() => (window.__app.handCursor.motion.emotes.timeScale = 0.3));
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(40);
    await doubleTap(page, { gap: 50 });
    const taps = await page.evaluate(() => window.__sample(30));
    check(taps.some((r) => r.cursorEmote === 'quick-tap' && r.mirrored) && taps.some((r) => r.flipping), 'the quick tap goes on while the hand turns');
    await page.waitForFunction(() => !window.__app.handCursor.getContext('tap'), null, { timeout: 8000 });
    check(true, 'the tap finishes and its context clears');
    await page.evaluate(() => (window.__app.handCursor.motion.emotes.timeScale = 1));
    await reset(page);
  },

  async drag(page) {
    await steps(page, 'move 300 600; wait 60; move 310 610; settle; down; move 340 600 6; settle');
    let s = await state(page);
    check(s.ctx === 'drag' && s.pose === 'pinch-drag', 'pinched while dragging', JSON.stringify(s));
    await steps(page, 'cursor drag-before 40 3');
    await doubleTap(page);
    await steps(page, 'frames 8; cursor drag-mid 40 3');
    const rows = await page.evaluate(() => window.__sample(30));
    await steps(page, 'settle; cursor drag-after 40 3');
    const sum = summarise(rows);
    s = await state(page);
    check(rows.every((r) => r.ctx === 'drag' && r.pose === 'pinch-drag'), 'still pinched all through the swap');
    check(sum.err < 0.6, 'the pinch stays on the pointer', `max ${sum.err.toFixed(2)} px`);
    check(s.cursor === 'left' && s.cursorMirrored, 'a left hand now');
    await steps(page, 'move 360 590 4; up; settle');
    s = await state(page);
    check(s.ctx === null, 'released as ever', JSON.stringify(s));
    await page.evaluate(() => window.__app.resetView());
    await reset(page);
  },

  async select(page) {
    await steps(page, ['eval document.querySelector(".bb-helper-select").scrollIntoView({ block: "center" })']);
    // The right part of the colour select: Point left, the body over the arrow and past the box.
    await steps(page, 'hover .bb-helper-select 60 0 6; settle');
    const aim = () => page.evaluate(() => window.__aim());
    let s = await state(page);
    let a = await aim();
    check(s.ctx === 'select' && s.pose === 'point-left' && a && a.tip.x < a.wrist.x, 'before: pointing left at the select', JSON.stringify({ pose: s.pose, a }));
    await steps(page, 'cursor select-before 40 3');
    await doubleTap(page);
    await steps(page, 'frames 9; cursor select-mid 40 3');
    const rows = await page.evaluate(() => window.__sample(30));
    await steps(page, 'settle; cursor select-after 40 3');
    const sum = summarise(rows);
    s = await state(page);
    a = await aim();
    check(s.ctx === 'select' && s.pose === 'point-right' && s.cursorMirrored, 'a left hand in Point right\'s mirror', JSON.stringify(s));
    check(a && a.tip.x < a.wrist.x, 'after: still pointing left at the select', JSON.stringify(a));
    check(sum.err < 0.6, 'the fingertip stays on the pointer', `max ${sum.err.toFixed(2)} px`);
    check(sum.turn < 30, 'the turn never jumps', `max ${sum.turn.toFixed(1)}° a frame`);
    // A move over the box re-chooses for the left hand: still the same way.
    await steps(page, 'hover .bb-helper-select 50 0 3; settle');
    s = await state(page);
    check(s.pose === 'point-right', 'moving over it keeps it', s.pose);
    await doubleTap(page);
    await steps(page, 'settle');
    s = await state(page);
    a = await aim();
    check(s.pose === 'point-left' && !s.cursorMirrored && a.tip.x < a.wrist.x, 'swapped back: the right hand points left again', JSON.stringify({ pose: s.pose, a }));
    await steps(page, 'move 640 420 6; settle');
    await reset(page);
  },

  async reverse(page) {
    await steps(page, 'move 700 380; wait 60; move 710 380; settle');
    const before = await state(page);
    await tap(page, 'Control', 20);
    await page.waitForTimeout(40);
    await tap(page, 'Control', 20); // swaps
    await page.waitForTimeout(30);
    await tap(page, 'Control', 20);
    await page.waitForTimeout(40);
    await tap(page, 'Control', 20); // swaps back, mid-turn
    const rows = await page.evaluate(() => window.__sample(40));
    await steps(page, 'settle; cursor reverse-after 40 3');
    const s = await state(page);
    const sum = summarise(rows);
    check(s.dominant === 'right' && s.cursor === 'right' && !s.cursorMirrored && s.helper === 'left' && s.helperMirrored, 'back to the right hand', JSON.stringify(s));
    check(sum.err < 0.6, 'pinned on the pointer through it', `max ${sum.err.toFixed(2)} px`);
    check(sum.turn < 30, 'the turn reverses without a jump', `max ${sum.turn.toFixed(1)}° a frame`);
    check(s.side === before.side && s.helperX < s.pointer.x, 'the helper back on the left');
  },

  async duet(page) {
    await steps(page, 'move 700 420; wait 60; move 710 420; settle');
    for (const hand of ['left', 'right']) {
      await reset(page, hand);
      const result = await page.evaluate(async () => {
        const a = window.__app;
        const events = [];
        const off = a.on('duet', (d) => d.phase === 'event' && events.push(d.type));
        const r = await a.playDuet('high-five');
        off();
        return { r, events, cursor: a.handCursor.handedness, mx: a.handCursor.mirrored };
      });
      check(result.r === 'completed' && result.events.includes('contact'), `high five as the ${hand} hand completes with its contact`, JSON.stringify(result));
    }
    await reset(page);
    // A swap during a duet waits for its end.
    await page.evaluate(() => {
      window.__duet = null;
      window.__app.playDuet('fist-bump').then((r) => (window.__duet = r));
    });
    await page.waitForTimeout(200);
    await doubleTap(page);
    await page.waitForTimeout(100);
    let s = await state(page);
    check(s.dominant === 'left' && s.cursor === 'right', 'asked during the duet: the setting changes, the hands wait', JSON.stringify(s));
    await page.waitForFunction(() => window.__duet, null, { timeout: 10000 });
    await steps(page, 'settle');
    s = await state(page);
    check(s.cursor === 'left' && s.helper === 'right', 'and swap once it is over', JSON.stringify(s));
    await reset(page);
  },

  async persist(page) {
    await steps(page, 'move 700 420; wait 60; move 710 420; settle');
    await doubleTap(page);
    await steps(page, 'settle');
    await page.reload();
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });
    let s = await state(page);
    check(s.dominant === 'left' && s.cursor === 'left' && s.helper === 'right', 'remembered across a reload', JSON.stringify(s));
    const url = new URL(page.url());
    url.searchParams.set('hand', 'right');
    await page.goto(url.href);
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });
    s = await state(page);
    check(s.dominant === 'right' && s.cursor === 'right', 'the URL (hand=right) wins', JSON.stringify(s));

    // Reduced motion: at once.
    url.searchParams.set('hand', 'left');
    url.searchParams.set('anim', '0');
    await page.goto(url.href);
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });
    await page.evaluate(SETUP);
    await steps(page, 'move 700 420; wait 60; move 710 420; settle');
    s = await state(page);
    check(s.cursor === 'left' && s.helper === 'right' && s.helperX > s.pointer.x, 'hand=left: you are the left hand, the helper on your right', JSON.stringify(s));
    await steps(page, 'cursor start-left 60 3');
    await doubleTap(page);
    const rows = await page.evaluate(() => window.__sample(2));
    check(rows.every((r) => !r.flipping && !r.mirrored), 'anim=0: swapped at once, no turn');
    s = await state(page);
    check(s.helperX < s.pointer.x, 'anim=0: the helper at its side at once', JSON.stringify(s));

    // No pointer (touch): the panel switch, from the keyboard, and the helper's corner.
    url.searchParams.delete('anim');
    url.searchParams.set('hand', 'right');
    await page.goto(url.href);
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });
    await page.focus('.bb-helper [data-hand=left]');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(100);
    s = await state(page);
    check(s.dominant === 'left' && s.cursor === 'left' && s.cursorMirrored && s.helper === 'right', 'no pointer: the switch works, at once', JSON.stringify(s));
    const corner = await page.evaluate(async () => {
      const a = window.__app;
      a.helpingHand.say('Hello there.');
      await new Promise((r) => setTimeout(r, 400));
      const r = a.container.getBoundingClientRect();
      return { x: a.helpingHand.position.x, mid: (r.left + r.right) / 2, visible: a.handCursor.visible };
    });
    check(corner.x > corner.mid && !corner.visible, 'the right helper talks from the stage\'s lower right corner', JSON.stringify(corner));
    await steps(page, 'shot touch-corner');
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
