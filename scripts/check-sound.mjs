#!/usr/bin/env bun
/**
 * Checks of package sound (ARCHITECTURE §11): the live audio in real time, then each ambience
 * computed offline for its loudness and its spectrum. Chrome runs muted, on its real audio clock.
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';

const IDS = ['rain', 'storm', 'birds', 'tv', 'fan'];
/** Real time for a fade to be over and the context to follow, ms. */
const SETTLE = 1500;

// The effects and the footsteps have their own checks: here they are off, and stay so after the reload.
const h = await launch({ only: ['sound', 'hud'], query: 'effects=0&footsteps=0' });
const ui = (name) => h.page.locator(`[data-ui="${name}"]`);
const state = () => h.game((game) => game.sound.state());
const set = (id, on) => h.game((game, [id, on]) => game.sound.set(id, on), [id, on]);
const settle = () => h.page.waitForTimeout(SETTLE);
const rested = () => h.page.waitForFunction(() => window.__game.sound.state().context === 'suspended', null, { timeout: 3000 });
const db = (x) => `${(20 * Math.log10(x)).toFixed(1)} dB`;

try {
  // --- Before any gesture ---
  assert.deepEqual(await h.game((game) => game.sound.ambiences), IDS);
  assert.deepEqual(await state(), { context: 'none', active: [], effects: false, footsteps: false, volume: 0.6, level: 0 });
  // Playwright's evaluate itself counts as a gesture for Chrome, so say that there was none.
  await h.game(() => Object.defineProperty(navigator, 'userActivation', { value: { hasBeenActive: false }, configurable: true }) && null);
  await set('fan', true);
  assert.equal((await state()).context, 'none', 'no audio before a gesture');
  await set('fan', false);
  await h.game(() => delete navigator.userActivation);
  await h.game((game) => (game.sound.set('kazoo', true), game.sound.setVolume(NaN)));
  assert.deepEqual(await state(), { context: 'none', active: [], effects: false, footsteps: false, volume: 0.6, level: 0 });
  await h.page.mouse.click(640, 400);
  assert.equal((await state()).context, 'none', 'no audio while nothing is on');

  // --- Each alone, live, in real time ---
  for (const id of IDS) {
    await set(id, true);
    await settle();
    const on = await state();
    assert.equal(on.context, 'running', id);
    assert.deepEqual(on.active, [id]);
    assert(on.level > 0, `${id} is heard`);
    await set(id, false);
    await settle();
    const off = await state();
    assert(off.level < 1e-4, `${id} is silent again (${off.level})`);
    await rested();
    console.log(`${id}: level ${db(on.level)} after ${SETTLE} ms, ${off.level} once off`);
  }

  // --- On and off faster than the fade ---
  // From rest: resume() and suspend() in quick turns once left Chrome with a clock that stood still.
  for (let round = 0; round < 6; round++) {
    for (let i = 0; i < 7; i++) await set('fan', i % 2 === 0);
    await settle();
    assert.equal((await state()).context, 'running');
    assert((await state()).level > 3e-3, `on after many changes, round ${round}`);
    await set('fan', false);
    await rested();
  }

  // --- All five, and the volume ---
  for (const id of IDS) await set(id, true);
  await h.game((game) => game.sound.setVolume(1));
  await settle();
  let peak = 0;
  for (let i = 0; i < 40; i++) {
    peak = Math.max(peak, await h.game((game) => game.sound.peak()));
    await h.page.waitForTimeout(100);
  }
  assert((await state()).level > 0);
  assert(peak > 0 && peak < 1, `peak ${peak}`);
  console.log(`all five at volume 1: live peak ${db(peak)}`);
  await h.game((game) => game.sound.setVolume(0));
  await settle();
  assert.equal((await state()).context, 'running');
  assert.equal((await state()).level, 0, 'volume 0 is silence');
  await h.game((game) => game.sound.setVolume(0.6));
  for (const id of IDS) await set(id, false);
  await rested();

  // --- A lightning and its thunder: one event, the thunder on the audio clock a moment after; none without the storm ---
  const strike = () => h.game((game) => (game.events.emit('lightning', { near: 1, after: 0.9 }), game.sound.thunders));
  assert.deepEqual(await strike(), [], 'no context running');
  await set('rain', true);
  await settle();
  assert.deepEqual(await strike(), [], 'rain has none');
  await set('storm', true);
  await settle();
  const [[lit, heardAt], ...more] = await strike();
  assert(Math.abs(heardAt - lit - 0.9) < 1e-9 && !more.length);
  await set('storm', false);
  await set('rain', false);
  await rested();
  console.log('a lightning brings its thunder 0.9 s later, with the storm only');

  // --- The buttons ---
  await ui('sound').click();
  await ui('sound-rain').click();
  await settle();
  assert.deepEqual((await state()).active, ['rain']);
  assert((await state()).level > 0, 'the button starts the rain');
  await ui('sound-rain').click();
  await settle();
  assert.deepEqual((await state()).active, []);
  assert((await state()).level < 1e-4, 'and stops it');
  await rested();
  await ui('sound-rain').click();

  // --- A reload: what was on starts at the first gesture, a click or a key ---
  for (const gesture of [() => h.page.mouse.click(640, 400), () => h.page.keyboard.press('x')]) {
    await h.page.reload();
    await h.page.waitForFunction(() => window.__game?.ready);
    await h.page.evaluate(() => window.__game.ready.then(() => {}));
    await settle();
    assert.deepEqual(await state(), { context: 'none', active: ['rain'], effects: false, footsteps: false, volume: 0.6, level: 0 });
    await gesture();
    await settle();
    assert.equal((await state()).context, 'running');
    assert((await state()).level > 0, 'heard after the first gesture');
  }

  // --- Offline: 40 s of each at volume 1. RMS in dB of the whole and of bands, and the true peak per ear ---
  const measure = (ids, thunders = [3, 19, 35]) =>
    h.game(async (_, [ids, thunders]) => {
      const [{ AMBIENCES }, { createVoice }, { createMaster }] = await Promise.all(['ambiences', 'voice', 'engine'].map((name) => import(`/src/sound/${name}.js`)));
      const [seconds, rate] = [40, 48000];
      const ctx = new OfflineAudioContext(5, seconds * rate, rate);
      const master = createMaster(ctx);
      master.volume.value = 1;
      const ears = new ChannelSplitterNode(ctx, { numberOfOutputs: 2 });
      const out = new ChannelMergerNode(ctx, { numberOfInputs: 5 });
      master.output.connect(ears);
      ears.connect(out, 0, 0);
      ears.connect(out, 1, 1);
      // Roughly what the ear weighs (K-weighting), then what lies below 250 Hz and above 1500 Hz.
      const bands = [[['highpass', 60], ['highshelf', 1500, 4]], [['lowpass', 250], ['lowpass', 250]], [['highpass', 1500], ['highpass', 1500]]];
      bands.forEach((filters, i) => {
        const end = filters.reduce((from, [type, frequency, gain = 0]) => from.connect(new BiquadFilterNode(ctx, { type, frequency, gain })), master.output);
        end.connect(out, 0, 2 + i);
      });
      out.connect(ctx.destination);
      for (const { id, build, gain } of AMBIENCES.filter((a) => ids.includes(a.id))) {
        const voice = createVoice(ctx, build, gain);
        voice.output.connect(master.input);
        voice.schedule(0, seconds);
        for (const t of thunders) voice.cue('thunder', t, { near: 0.5 }); // as the lightning at the window does
      }
      const buffer = await ctx.startRendering();
      const channels = [0, 1, 2, 3, 4].map((c) => buffer.getChannelData(c));
      const rms = (data) => 10 * Math.log10(data.reduce((sum, x) => sum + x * x, 0) / data.length + 1e-12);
      const peak = Math.max(...channels.slice(0, 2).map((data) => data.reduce((max, x) => Math.max(max, Math.abs(x)), 0)));
      const lows = Array.from({ length: seconds }, (_, s) => rms(channels[3].subarray(s * rate, (s + 1) * rate)));
      return { peak, loud: rms(channels[2]), low: rms(channels[3]), high: rms(channels[4]), lows };
    }, [ids, thunders]);

  const heard = {};
  for (const id of IDS) {
    const m = (heard[id] = await measure([id]));
    console.log(`${id}: loudness ${m.loud.toFixed(1)} dB, below 250 Hz ${m.low.toFixed(1)}, above 1.5 kHz ${m.high.toFixed(1)}, peak ${db(m.peak)}`);
    assert(m.peak < 0.7, `${id} alone stays clear of the ceiling`);
  }
  const louds = ['rain', 'storm', 'tv', 'fan'].map((id) => heard[id].loud);
  assert(Math.max(...louds) - Math.min(...louds) < 9, 'the steady ambiences are of like loudness');
  assert(heard.birds.peak > 0.1, 'the birds are mostly silence: what counts is that their songs stand out');
  assert(heard.storm.loud > heard.rain.loud, 'a storm is heavier than rain');
  assert(heard.storm.low > heard.rain.low + 15, 'with thunder and wind below');
  // The thunder comes on its cue, and never by itself.
  const calm = await measure(['storm'], []);
  const one = await measure(['storm'], [20]);
  const loudest = (lows, from, to) => Math.max(...lows.slice(from, to));
  const thunder = { none: loudest(calm.lows, 1, 40), before: loudest(one.lows, 1, 20), after: loudest(one.lows, 20, 26) };
  console.log(`thunder on its cue: ${JSON.stringify(thunder)}`);
  assert(thunder.after > thunder.before + 6 && thunder.after > thunder.none + 6, JSON.stringify(thunder));
  assert(heard.birds.high > heard.birds.low + 15, 'birds are high');
  assert(heard.tv.high < heard.tv.loud - 25, 'the wall muffles the TV');
  assert(heard.fan.high < heard.fan.loud - 10, 'the fan is soft');
  const all = await measure(IDS);
  console.log(`all five: loudness ${all.loud.toFixed(1)} dB, peak ${db(all.peak)}`);
  assert(all.peak < 0.9, 'all five leave headroom');

  // The loops have no seam: the step from the end to the start is like any other.
  const seams = await h.game(async () => {
    const { noiseBuffer } = await import('/src/sound/buffers.js');
    return ['white', 'pink', 'brown'].map((colour) => {
      const data = noiseBuffer(new OfflineAudioContext(1, 1, 48000), colour).getChannelData(0);
      const largest = data.reduce((max, x, i) => (i ? Math.max(max, Math.abs(x - data[i - 1])) : max), 0);
      return { colour, seam: Math.abs(data[0] - data.at(-1)), largest };
    });
  });
  for (const { colour, seam, largest } of seams) assert(seam <= largest * 1.2, `${colour} noise loops without a click`);
} finally {
  await h.close();
}
console.log('check-sound ok');
