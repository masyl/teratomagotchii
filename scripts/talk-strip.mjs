#!/usr/bin/env node
/**
 * Frame strips of the helping hand talking, word by word, and a check of the word sync. The talk
 * clock is frozen (talk.timeScale 0) and each frame is seeked exactly on the word timeline; what runs
 * on real time is held or waited for (the helper's bob held with helper.bob = false, its beak, size,
 * place and lean settled and then snapped, the bubble's pop and highlight fades finished), so the
 * strip is repeatable, pixel for pixel: for every word, a frame at its start (the mouth still shut)
 * and at its first opening's peak (the beak open). Each frame checks that the bubble highlights that
 * word, in view (a bubble cut to fit a small window scrolls to it) and inside the window, and that the
 * jaw is shut at the start and open at the peak; any mismatch (or a page error) makes the exit code 1.
 * Without animation (anim=0, or reduced motion) the jaw holds still while reading, so each frame
 * checks the highlight and that the jaw is the same held opening instead.
 *
 *   node scripts/talk-strip.mjs                                       # → shots/strips/talk.png
 *   node scripts/talk-strip.mjs --line "Hello there, friend. How are you?" --wpm 220
 *   node scripts/talk-strip.mjs --at start,peak,gap --cursor 96 --cols 4 --out shots/strips/talk-gaps.png
 *
 * A silent word (no letter or digit: an emoji, a lone dash) has no peak: its 'peak' frame checks the
 * jaw stays shut in the middle of it instead.
 *
 * Options: --line, --wpm (80–320), --at (start | peak | gap: between the word's last syllable and the
 * next word), --cursor (hand size, CSS px), --size WxH (page), --cols, --out, --query (more URL params).
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openApp } from './pointer.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
  const args = {
    line: "Hi! I'm your helping hand. Point at anything, and I'll tag along.",
    wpm: 160,
    at: ['start', 'peak'],
    cursor: 112,
    size: '1280x800',
    cols: 6,
    out: 'shots/strips/talk.png',
    query: '',
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === '--line') args.line = next();
    else if (a === '--wpm') args.wpm = Number(next());
    else if (a === '--at') args.at = next().split(',');
    else if (a === '--cursor') args.cursor = Number(next());
    else if (a === '--size') args.size = next();
    else if (a === '--cols') args.cols = Number(next());
    else if (a === '--out') args.out = next();
    else if (a === '--query') args.query = next();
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
for (const [key, value] of Object.entries({ ui: '0', tiles: '0', details: '0', hotspot: '0', zoom: '30', cursorSize: String(args.cursor), wpm: String(args.wpm) })) {
  if (!query.has(key)) query.set(key, value);
}
const { page, problems, close } = await openApp({ size: args.size, query: query.toString(), ui: false });
const failures = [];
try {
  // The helper appears beside the pointer (and waves): park the pointer where the stage is empty.
  await page.mouse.move(Math.round(width * 0.62), Math.round(height * 0.7));
  await page.waitForFunction(() => {
    const hh = window.__app.helpingHand;
    return hh?.visible && hh.settled;
  }, null, { timeout: 15000 });

  const timeline = await page.evaluate((line) => {
    const hh = window.__app.helpingHand;
    hh.bob = false; // the bob runs on real time
    hh.say(line);
    hh.talk.timeScale = 0;
    const { words, duration, wpm } = hh.talk.timeline;
    return { readStart: hh.talk.readStart, still: hh.settings.animate === false, duration, wpm, words: words.map(({ text, start, peak, voiceEnd, end, syllables }) => ({ text, start, peak, voiceEnd, end, voiced: syllables.length > 0 })) };
  }, args.line);

  const frames = [];
  timeline.words.forEach((word, i) => {
    for (const at of args.at) {
      if (at === 'start') frames.push({ i, at, t: word.start + 0.001 });
      else if (at === 'peak') frames.push(word.voiced ? { i, at, t: word.peak } : { i, at: 'silent', t: (word.start + word.end) / 2 });
      else if (at === 'gap' && word.end - word.voiceEnd > 0.02) frames.push({ i, at, t: (word.voiceEnd + word.end) / 2 });
    }
  });

  let clip = null;
  /** Without animation: the jaw's held opening (the first frame's). */
  let held = null;
  const tiles = [];
  for (const [n, frame] of frames.entries()) {
    const state = await page.evaluate(async ({ t, first }) => {
      const hh = window.__app.helpingHand;
      hh.talk.seek(hh.talk.readStart + t);
      // The first frame waits for the beak, the size, the place and the lean to settle (they run on
      // real time), then snaps them exactly; every frame waits for the bubble's animations (its pop,
      // the highlight's fade).
      const raf = () => new Promise((r) => requestAnimationFrame(r));
      if (first) {
        for (let k = 0; k < 600 && !hh.settled; k++) await raf();
        hh.snap();
      }
      for (let k = 0; k < 3; k++) await raf();
      await Promise.all(hh.bubble.el.getAnimations({ subtree: true }).map((a) => a.finished));
      await raf();
      const bubble = hh.bubble.el.getBoundingClientRect();
      const body = hh.bubble.body.getBoundingClientRect();
      const canvas = hh.canvas.getBoundingClientRect();
      const span = hh.bubble.el.querySelector('.bb-word.is-reading');
      const text = hh.bubble.text.getBoundingClientRect();
      const at = span?.getBoundingClientRect();
      return {
        word: hh.talk.word,
        highlighted: span?.textContent ?? null,
        // In view: all of it, or (a word wrapped over more lines than the cut shows) its first lines.
        inView: !!at && at.top >= text.top - 1 && (at.bottom <= text.bottom + 1 || (at.height > text.height && at.top <= text.top + 4)),
        inWindow: body.left >= 0 && body.top >= 0 && body.right <= innerWidth && body.bottom <= innerHeight,
        open: hh.talk.open,
        box: {
          x0: Math.min(bubble.left, canvas.left),
          y0: Math.min(bubble.top, canvas.top),
          x1: Math.max(bubble.right, canvas.right),
          y1: Math.max(bubble.bottom, canvas.bottom),
        },
      };
    }, { t: frame.t, first: n === 0 });
    if (!clip) {
      const pad = 16;
      const x = Math.max(0, Math.floor(state.box.x0 - pad));
      const y = Math.max(0, Math.floor(state.box.y0 - pad));
      clip = { x, y, width: Math.min(width - x, Math.ceil(state.box.x1 - state.box.x0 + 2 * pad)), height: Math.min(height - y, Math.ceil(state.box.y1 - state.box.y0 + 2 * pad)) };
    }
    const expected = timeline.words[frame.i].text;
    const problemsHere = [];
    if (state.word !== frame.i || state.highlighted !== expected) problemsHere.push(`highlight "${state.highlighted}" (word ${state.word}), expected "${expected}" (word ${frame.i})`);
    else if (!state.inView) problemsHere.push(`the highlighted word is scrolled out of view`);
    if (!state.inWindow) problemsHere.push('the bubble is not inside the window');
    if (timeline.still) {
      // No flapping without animation: the jaw holds the same opening for the whole reading.
      held ??= state.open;
      if (!(state.open > 0) || Math.abs(state.open - held) > 1e-6) problemsHere.push(`jaw ${state.open.toFixed(2)} (expected held still at ${held.toFixed(2)})`);
    } else {
      if (frame.at === 'start' && state.open > 0.15) problemsHere.push(`jaw ${state.open.toFixed(2)} at the word's start (expected shut)`);
      if (frame.at === 'peak' && state.open < 0.3) problemsHere.push(`jaw ${state.open.toFixed(2)} at the word's peak (expected open)`);
      if (frame.at === 'silent' && state.open > 0.02) problemsHere.push(`jaw ${state.open.toFixed(2)} on a silent word (an emoji, a dash: expected shut)`);
      if (frame.at === 'gap' && state.open > 0.02) problemsHere.push(`jaw ${state.open.toFixed(2)} between words (expected shut)`);
    }
    const ok = problemsHere.length === 0;
    if (!ok) failures.push(`#${frame.i} ${frame.at}: ${problemsHere.join('; ')}`);
    const label = `${ok ? '✓' : '✗'} #${frame.i} "${expected}" ${frame.at} · ${(timeline.readStart + frame.t).toFixed(2)} s · jaw ${state.open.toFixed(2)}`;
    console.log(label);
    tiles.push({ buffer: await page.screenshot({ clip }), label });
  }

  const out = resolve(root, args.out);
  mkdirSync(dirname(out), { recursive: true });
  await sheet(page, tiles, Math.min(args.cols, tiles.length), clip, out);
  console.log(`${out}  (${timeline.words.length} words, ${timeline.duration.toFixed(2)} s at ${timeline.wpm} wpm)`);
} finally {
  await close();
}
if (failures.length) {
  console.log(`${failures.length} sync failure(s):\n  ${failures.join('\n  ')}`);
  process.exitCode = 1;
}
if (problems.length) {
  console.log(`${problems.length} page error(s)`);
  process.exitCode = 1;
}

/** The frames as one labelled contact sheet (ink background, a label row over each frame). */
async function sheet(page, tiles, cols, clip, file) {
  const label = 24;
  const tw = clip.width;
  const th = clip.height + label;
  const rows = Math.ceil(tiles.length / cols);
  const sheetPage = await page.context().browser().newPage({ viewport: { width: cols * tw, height: rows * th } });
  await sheetPage.setContent('<body style="margin:0;background:#16141C"><canvas id="c"></canvas></body>');
  await sheetPage.evaluate(
    async ({ items, cols, tw, th, label }) => {
      const c = document.getElementById('c');
      c.width = cols * tw;
      c.height = Math.ceil(items.length / cols) * th;
      const g = c.getContext('2d');
      g.fillStyle = '#16141C';
      g.fillRect(0, 0, c.width, c.height);
      for (const [i, it] of items.entries()) {
        const img = new Image();
        img.src = `data:image/png;base64,${it.b64}`;
        await img.decode();
        const x = (i % cols) * tw;
        const y = Math.floor(i / cols) * th;
        g.drawImage(img, x, y + label);
        g.strokeStyle = '#16141C';
        g.lineWidth = 2;
        g.strokeRect(x + 1, y + label, tw - 2, th - label);
        g.fillStyle = it.label.startsWith('✓') ? '#FFFFFF' : '#FF4F9A';
        g.font = '500 12px ui-monospace, monospace';
        g.fillText(it.label, x + 8, y + 16, tw - 16);
      }
    },
    { items: tiles.map((t) => ({ b64: t.buffer.toString('base64'), label: t.label })), cols, tw, th, label },
  );
  await sheetPage.locator('#c').screenshot({ path: file });
  await sheetPage.close();
}
