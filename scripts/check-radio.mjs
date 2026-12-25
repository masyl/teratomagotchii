#!/usr/bin/env bun
/**
 * The desk radio (ARCHITECTURE §10, §11): what its stations make up, first as bare notes, an hour of each,
 * then through the real speaker offline on the audio clock; and the radio in the game, in its close-up by mouse and by finger
 * (more of that: check-closeups.mjs), from the menu, after a reload and a reset. Nobody listens here: it measures. Shots: shots/radio-*.png.
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { createStation } from '../src/sound/radio/station.js';
import { STYLES } from '../src/sound/radio/styles/index.js';
import { pressBar } from './lib/bar.mjs';

let count = 0;
async function check(name, fn) {
  const note = await fn();
  count++;
  console.log(`ok  ${name}${note ? `  ${typeof note === 'string' ? note : JSON.stringify(note)}` : ''}`);
}
const IDS = STYLES.map(({ id }) => id);
const db = (x) => +(20 * Math.log10(x)).toFixed(1);

/** One text per bar: every note's instrument, place in the bar and pitch. */
function barTexts(notes) {
  const bars = new Map();
  for (const { piece, beat, inst, midi } of notes) {
    const key = `${piece} ${Math.floor(beat / 4)}`;
    bars.set(key, [...(bars.get(key) ?? []), `${inst} ${beat % 4} ${midi}`]);
  }
  return [...bars.values()].map((bar) => bar.sort().join(','));
}
/** The tempo that the times of the notes have: the slope of time over beats, by least squares, for each piece. */
function tempos(notes, time) {
  const pieces = Map.groupBy(notes, ({ piece }) => piece);
  return [...pieces.values()].filter((list) => list.at(-1).beat - list[0].beat > 8).map((list) => {
    const mean = (of) => list.reduce((sum, n) => sum + of(n), 0) / list.length;
    const [t, b] = [mean(time), mean((n) => n.beat)];
    return 60 / (list.reduce((sum, n) => sum + (time(n) - t) * (n.beat - b), 0) / list.reduce((sum, n) => sum + (n.beat - b) ** 2, 0));
  });
}
/** Four steps of a line in a row, wherever they are. */
const runs = (list, n) => list.slice(0, Math.max(0, list.length - n + 1)).map((_, i) => list.slice(i, i + n).join('|'));

for (const style of STYLES) {
  await check(`${style.id}: an hour of notes, nothing comes twice, the tempo is the style's`, () => {
    const notes = createStation(style, 7).notes(500, 4100);
    for (const n of notes) assert([n.at, n.midi, n.long, n.loud].every(Number.isFinite) && n.long > 0 && n.loud > 0 && n.loud <= 1.01, JSON.stringify(n));
    const bars = barTexts(notes);
    const four = runs(bars, 4);
    assert.equal(new Set(four).size, four.length, 'four bars that were played before');
    const found = tempos(notes, (n) => n.at);
    for (const bpm of found) assert(bpm > style.bpm[0] * 0.995 && bpm < style.bpm[1] * 1.005, `${bpm} bpm`);
    assert(new Set(found.map(Math.round)).size > 3, 'pieces have tempos of their own');
    // Another game has another music, and one station is the same whether it was heard all the time or not.
    assert.notDeepEqual(barTexts(createStation(style, 8).notes(500, 560)), barTexts(createStation(style, 7).notes(500, 560)));
    const [a, b] = [createStation(style, 9), createStation(style, 9)];
    a.notes(0, 1);
    b.notes(0, 1);
    for (let t = 1; t < 200; t += 0.5) a.notes(t, t + 0.5);
    assert.deepEqual(a.notes(200, 220), b.notes(200, 220));
    return `${notes.length} notes, ${bars.length} bars (${new Set(bars).size} different), ${found.length} pieces at ${Math.min(...found).toFixed(0)} to ${Math.max(...found).toFixed(0)} bpm`;
  });
}

// --- Through the speaker, on the audio clock, faster than it plays ---
const h = await launch({ query: 'mode=right&lang=en&footsteps=0' });
const g = h.game;
/** Each of `ids` (stations and ambiences), all at once, for so many seconds at volume 1. */
const measure = (ids, seconds) =>
  g(async (_, [ids, seconds]) => {
    const [{ AMBIENCES }, { createVoice }, { createMaster }, { STYLES }, { createStation }, { radio }] = await Promise.all(['ambiences', 'voice', 'engine', 'radio/styles/index', 'radio/station', 'radio/set'].map((name) => import(`/src/sound/${name}.js`)));
    const rate = 48000;
    const ctx = new OfflineAudioContext(4, seconds * rate, rate);
    const master = createMaster(ctx);
    master.volume.value = 1;
    const ears = new ChannelSplitterNode(ctx, { numberOfOutputs: 2 });
    const out = new ChannelMergerNode(ctx, { numberOfInputs: 4 });
    master.output.connect(ears);
    ears.connect(out, 0, 0);
    ears.connect(out, 1, 1);
    // What the ear weighs, roughly, and what a small speaker should not give.
    master.output.connect(new BiquadFilterNode(ctx, { type: 'highpass', frequency: 60 })).connect(new BiquadFilterNode(ctx, { type: 'highshelf', frequency: 1500, gain: 4 })).connect(out, 0, 2);
    master.output.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 130 })).connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 130 })).connect(out, 0, 3);
    out.connect(ctx.destination);
    const notes = [];
    const recipes = [
      ...AMBIENCES.filter((a) => ids.includes(a.id)),
      ...STYLES.filter((s) => ids.includes(s.id)).map((s) => ({ gain: s.gain, build: radio(createStation(s, 1000 * Math.random()), { clock: () => 5000, heard: (n) => notes.push(n) }) })),
    ];
    const voices = recipes.map(({ build, gain }) => {
      const voice = createVoice(ctx, build, gain);
      voice.output.connect(master.input);
      voice.schedule(0, 3);
      for (let t = 3; t < seconds; t += 11) voice.cue('thunder', t, { near: 1 }); // the storm's, as near as they come
      return voice;
    });
    // As the engine does: a few seconds ahead, again and again.
    for (let t = 1; t < seconds; t++) {
      ctx.suspend(t).then(() => {
        for (const voice of voices) voice.schedule(ctx.currentTime, Math.min(seconds, t + 3));
        ctx.resume();
      });
    }
    const started = performance.now();
    const buffer = await ctx.startRendering();
    const [left, right, ear, low] = [0, 1, 2, 3].map((c) => buffer.getChannelData(c));
    const rms = (data) => Math.sqrt(data.reduce((sum, x) => sum + x * x, 0) / data.length);
    const peak = (data) => data.reduce((max, x) => Math.max(max, Math.abs(x)), 0);
    return { notes, took: (performance.now() - started) / 1000 / seconds, peak: Math.max(peak(left), peak(right)), left: rms(left), right: rms(right), loud: rms(ear), low: rms(low) };
  }, [ids, seconds]);

try {
  const loud = {};
  for (const style of STYLES) {
    await check(`${style.id}: two spans of 60 s on the audio clock differ; it stays clear of the ceiling`, async () => {
      const m = await measure([style.id], 120);
      const spans = [0, 60].map((from) => m.notes.filter(({ t }) => t >= from && t < from + 60));
      // As melodies and as whole bars, whenever they come.
      const drums = ['kick', 'snare', 'brush', 'rim', 'hat', 'open', 'ride', 'tom', 'shaker', 'crash', 'crackle'];
      const tune = (span) => span.filter(({ inst }) => !drums.includes(inst)).map(({ inst, midi, beat }) => `${inst} ${midi} ${beat % 4}`);
      const [one, two] = spans.map(tune);
      assert(one.length > 60 && two.length > 60, `${one.length}, ${two.length} notes`);
      assert.notDeepEqual(one, two);
      // A riff may come back, as in any song; four bars of the whole band do not.
      const seen = new Set(runs(barTexts(spans[0]), 4));
      const again = runs(barTexts(spans[1]), 4).filter((run) => seen.has(run)).length;
      assert.equal(again, 0, 'no four bars of the first minute come back in the second');
      for (const span of spans) for (const bpm of tempos(span, (n) => n.t)) assert(bpm > style.bpm[0] * 0.99 && bpm < style.bpm[1] * 1.01, `${bpm} bpm`);
      assert(m.peak < 0.7 && m.loud > 0.04, JSON.stringify({ peak: m.peak, loud: m.loud }));
      assert(m.right > m.left * 1.2, `it stands on the right: ${m.left}, ${m.right}`);
      assert(m.low < m.loud * 0.4, `no real bass from it: ${db(m.low)} of ${db(m.loud)}`);
      loud[style.id] = db(m.loud);
      return { notes: spans.map((s) => s.length), loud: db(m.loud), peak: db(m.peak), low: db(m.low), cpu: +m.took.toFixed(3) };
    });
  }
  await check('the stations are about as loud as each other', () => {
    assert(Math.max(...Object.values(loud)) - Math.min(...Object.values(loud)) < 3, JSON.stringify(loud));
    return loud;
  });
  for (const id of IDS) {
    await check(`${id} with every ambience on leaves headroom`, async () => {
      const m = await measure(['rain', 'storm', 'birds', 'tv', 'fan', id], 30);
      assert(m.peak < 0.93, `peak ${m.peak}`);
      return `${db(m.peak)} dB`;
    });
  }
} finally {
  await h.close();
}

// --- In the game ---
for (const size of [[1280, 800], [390, 844]]) {
  const narrow = size[0] < size[1];
  const tag = narrow ? '-390x844' : '';
  const say = (name) => `${name} (${size.join('x')}, ${narrow ? 'finger' : 'mouse'})`;
  const p = await launch({ size, query: 'mode=right&footsteps=0&volume=1' });
  const ui = (name) => p.page.locator(`[data-ui="${name}"]`);
  const state = () => p.game((game) => { const { on, station } = game.state().radio; return { on, station }; });
  const level = () => p.game((game) => game.sound.state().level);
  const rises = () => p.page.waitForFunction(() => window.__game.sound.state().level > 5e-3, null, { timeout: 5000 });
  const falls = () => p.page.waitForFunction(() => window.__game.sound.state().level < 1e-5, null, { timeout: 5000 });
  /** A thing in the room, or a part of the close-up that is open. */
  const touch = async (id) => {
    const { x, y } = await p.game((game, id) => game.debug.screenOf(game.closeups.current ? game.closeups.at(id) : id), id);
    const at = (type) => p.game((game, [type, x, y]) => game.debug.pointer(type, x, y, { pointerType: 'touch', pointerId: 5 }), [type, x, y]);
    if (narrow) await at('down');
    else {
      await p.page.mouse.move(x, y);
      await p.page.mouse.down();
    }
    await p.page.waitForTimeout(120);
    if (narrow) await at('up');
    else await p.page.mouse.up();
    await p.page.waitForTimeout(350);
  };
  const reload = async (query = '') => {
    await p.page.goto(`${new URL(p.page.url()).origin}/?paused=1&mode=right&footsteps=0&volume=1${query}`);
    await p.page.waitForFunction(() => window.__game?.ready);
    await p.game((game) => game.ready.then(() => game.time.resume()));
  };
  try {
    await p.game((game) => game.time.resume());

    await check(say('a touch opens its close-up; the switch there turns it on and off, and the sound follows'), async () => {
      assert.deepEqual(await state(), { on: false, station: IDS[0] });
      await touch('radio');
      await ui('closeup-close').waitFor();
      assert.deepEqual([await p.game((game) => game.state().closeup), (await state()).on], ['radio', false]);
      await touch('power');
      assert.equal((await state()).on, true);
      assert.equal(await p.game((game) => game.sound.played.at(-1)), 'radio.on');
      await rises();
      const heard = await level();
      assert(await p.game((game) => game.sound.radio.notes.length > 10));
      await p.shot(`radio-lit${tag}`);
      await touch('power');
      assert.equal((await state()).on, false);
      await falls();
      await p.game((game) => game.closeups.close({ now: true }));
      return { level: db(heard), holding: (await p.game((game) => game.state().controls.holding)).right };
    });

    await check(say('with an ambience, only the radio goes silent when it is switched off'), async () => {
      await p.game((game) => (game.sound.set('fan', true), game.sound.radio.set(true)));
      await rises();
      await p.game((game) => game.sound.radio.set(false));
      await p.page.waitForTimeout(600);
      assert((await level()) > 1e-3);
      await p.game((game) => game.sound.set('fan', false));
      await falls();
    });

    if (IDS.length > 1) {
      await check(say('from station to station; each goes on while another one plays'), async () => {
        await touch('radio');
        await ui('closeup-close').waitFor();
        await touch('power');
        const before = await p.game((game, id) => game.sound.radio.now(id), IDS[0]);
        const since = Date.now();
        const seen = [];
        for (let i = 0; i < IDS.length; i++) {
          await p.game((game) => game.closeups.current.parts.find(({ id }) => id === 'tuning').act());
          seen.push((await state()).station);
          await p.page.waitForFunction((id) => window.__game.sound.radio.notes.at(-1)?.station === id, (await state()).station, { timeout: 4000 });
          await rises();
          await p.shot(`radio-${(await state()).station}${tag}`);
        }
        assert.deepEqual(seen, [...IDS.slice(1), IDS[0]]);
        await p.page.waitForTimeout(3000);
        const after = await p.game((game, id) => game.sound.radio.now(id), IDS[0]);
        const passed = (Date.now() - since) / 1000;
        if (after.piece === before.piece) {
          const bars = (passed * before.bpm) / 240;
          assert(Math.abs(after.bar - before.bar - bars) < 1.6, `${JSON.stringify([before, after])} after ${bars} bars`);
        } else assert(after.piece > before.piece);
        // Many turns at once leave one station and no pile of sounds.
        await p.game((game) => { for (let i = 0; i < 23; i++) game.sound.radio.next(); });
        await rises();
        assert(await p.game((game) => game.sound.peak() < 1));
        assert.equal((await state()).station, IDS[23 % IDS.length]);
        await touch('power');
        await falls();
        // Off, the dial still turns, in silence.
        await p.game((game) => game.sound.setEffects(false));
        await p.game((game) => (game.closeups.close({ now: true }), game.sound.radio.next()));
        assert.equal((await state()).station, IDS[24 % IDS.length]);
        assert((await level()) < 1e-5);
        await p.game((game) => (game.sound.setEffects(true), game.sound.radio.tune(game.sound.radio.stations[0])));
        return seen;
      });
    }

    await check(say('the knob turned by hand is one deed for the station it is let go at, or slips to; the menu is none; what the text does, the needle does'), async () => {
      await p.game((game) => {
        game.sound.radio.reset();
        window.turns = [];
        game.link.on(({ kind, ok, sentence, arg }) => window.turns.push(`${kind} ${ok ? '' : '(no) '}${sentence}${kind === 'control' ? ` ${arg}` : ''}`));
      });
      const turns = () => p.game(() => window.turns.splice(0).filter((each) => !/pulse|^report/.test(each)));
      const fact = () => p.game((game) => game.link.state.facts.find((each) => each.startsWith('Radio has')));
      await p.page.waitForTimeout(100);
      await turns();
      await touch('radio');
      await ui('closeup-close').waitFor();
      // The hand draws a circle round the knob, a turn and a bit: from the first station past the second to near the third.
      const { x, y } = await p.game((game) => game.debug.screenOf(game.closeups.at('tuning')));
      const reach = narrow ? 34 : 60;
      const cdp = narrow ? await p.page.context().newCDPSession(p.page) : null;
      const to = (type, angle) => {
        const at = { x: x + Math.sin(angle) * reach, y: y - Math.cos(angle) * reach };
        if (narrow) return cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [at] });
        return type === 'touchEnd' ? p.page.mouse.up() : p.page.mouse.move(at.x, at.y).then(() => type === 'touchStart' && p.page.mouse.down());
      };
      const goal = () => p.game((game) => game.sound.radio.dial);
      await to('touchStart', 0);
      await p.page.waitForTimeout(150);
      let angle = 0;
      while ((await goal()) < 0.47 && angle < 9) await to('touchMove', (angle += 0.12));
      await to('touchEnd', angle);
      await p.page.waitForFunction(() => window.__game.link.state.facts.includes('Radio has Station "bossa".'), null, { timeout: 4000 });
      assert.deepEqual([await turns(), await state(), await goal()], [[`do Toma tunes Radio "bossa".`], { on: false, station: 'bossa' }, 0.5]);
      await p.shot(`radio-tuned${tag}`);
      // From elsewhere: the needle goes there, and nothing is said back.
      await p.game((game) => game.link.do('Toma tunes the Radio.').then(() => null));
      assert.deepEqual([await state(), await turns()], [{ on: false, station: 'funk' }, ['do Toma tunes Radio.']]);
      await p.page.waitForTimeout(500);
      assert.deepEqual(await turns(), []);
      await p.game((game) => game.closeups.close({ now: true }));
      await pressBar(p.page, 'sound');
      await ui('sound-station').click();
      await pressBar(p.page, 'sound');
      assert.deepEqual([await fact(), await turns()], ['Radio has Station "lofi".', ['control set Radio has Station "lofi".']]);
      await p.game((game) => game.sound.radio.reset());
      await p.page.waitForTimeout(100);
      assert.equal(await fact(), `Radio has Station "${IDS[0]}".`);
    });

    await check(say('from the menu; it is found again after a reload, and starts at the first press; the address wins'), async () => {
      await pressBar(p.page, 'sound');
      const [menu, bar, station] = [await ui('sound-menu').boundingBox(), await ui('sound').boundingBox(), await ui('sound-station').boundingBox()];
      assert(menu.x >= 0 && menu.x + menu.width <= size[0] && menu.y >= bar.y + bar.height && menu.y + menu.height <= size[1] && station.x + station.width <= menu.x + menu.width, JSON.stringify([menu, station]));
      await ui('sound-radio').click();
      await ui('sound-station').click();
      assert.equal(await p.page.evaluate(() => document.activeElement === document.body), true, 'the focus stays with the hands');
      const kept = { on: true, station: IDS[1 % IDS.length] };
      assert.deepEqual(await state(), kept);
      assert.equal(await ui('sound-radio').getAttribute('aria-pressed'), 'true');
      await p.shot(`radio-menu${tag}`);
      await rises();
      await p.page.waitForTimeout(1200);
      await reload();
      assert.deepEqual([await state(), await level()], [kept, 0]);
      await p.page.mouse.click(size[0] / 2, size[1] * 0.93);
      await rises();
      await reload('&radio=0');
      assert.deepEqual(await state(), { ...kept, on: false });
      await reload(`&radio=1&station=${IDS.at(-1)}`);
      assert.deepEqual(await state(), { on: true, station: IDS.at(-1) });
    });

    await check(say('a tool in the hand does not touch it; the scene’s reset turns it off, at the first station'), async () => {
      await p.game((game) => (game.controls.drop('all'), game.debug.click('sponge'), game.time.advance(0.6)));
      const on = (await state()).on;
      await touch('radio');
      const { holding, targets } = await p.game((game) => game.state().controls);
      assert.deepEqual([(await state()).on, await p.game((game) => game.state().closeup), holding.right, targets.right], [on, null, 'sponge', null]);
      await p.game((game) => game.reset.scene());
      assert.deepEqual(await state(), { on: false, station: IDS[0] });
      await falls();
    });
  } finally {
    await p.close();
  }
}
console.log(`radio ok, ${count} checks`);
