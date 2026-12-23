#!/usr/bin/env bun
/**
 * Checks of the footsteps in the house (ARCHITECTURE §11): the numbers of many walks and many waits, some walks
 * computed offline, then one walk live, its timer, and the switch. What it sounds like, no check can say.
 */
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/util/rng.js';
import { drawDelay, drawWalk } from '../src/sound/footsteps.js';
import { launch } from './lib/harness.mjs';

const db = (x) => +(20 * Math.log10(x + 1e-9)).toFixed(1);
const mean = (list) => list.reduce((sum, x) => sum + x, 0) / list.length;
const range = (list) => [Math.min(...list), Math.max(...list)].map((x) => +x.toFixed(2));
const ok = (name, note = '') => console.log(`ok    ${name}  ${typeof note === 'string' ? note : JSON.stringify(note)}`);

// --- The numbers ---
{
  const waits = Array.from({ length: 20000 }, () => drawDelay());
  const [least, most] = range(waits);
  assert(waits.every((s) => s >= 180 && s <= 420), `${least} to ${most}`);
  assert(least < 182 && most > 418 && Math.abs(mean(waits) - 300) < 3, 'evenly spread');
  ok('20000 waits', { least, most, mean: +mean(waits).toFixed(1) });

  const walks = Array.from({ length: 2000 }, (_, seed) => drawWalk(mulberry32(seed)));
  for (const { seconds, steps, creaks } of walks) {
    assert(seconds > 10 && seconds < 90, `a walk of ${seconds} s is over long before the next`);
    const loudest = steps.reduce((best, s, i) => (s.gain > steps[best].gain ? i : best), 0);
    assert(steps[0].gain < 0.05 && steps.at(-1).gain < 0.05, 'out of nothing and back');
    assert(steps[loudest].gain > 0.45 && loudest > 5 && loudest < steps.length - 6, 'near in between');
    assert(steps[loudest].cutoff > steps[0].cutoff * 1.7, 'duller far away');
    steps.slice(1).forEach((s, i) => assert(s.t - steps[i].t > 0.3 && s.t - steps[i].t < 7, `a gait: ${s.t - steps[i].t}`));
    assert([...steps, ...creaks].every((s) => s.t < seconds - 1 && Math.abs(s.pan) <= 0.8 && Object.values(s).every(Number.isFinite)));
  }
  assert.equal(new Set(walks.map(({ steps }) => steps.map(({ t }) => t.toFixed(2)).join())).size, walks.length, 'no two alike');
  const kinds = Object.fromEntries(['by', 'stops', 'back'].map((kind) => [kind, walks.filter((w) => w.kind === kind).length]));
  assert(Object.values(kinds).every((n) => n > 400), JSON.stringify(kinds));
  const crosses = walks.filter(({ steps }) => Math.sign(steps[0].pan) !== Math.sign(steps.at(-1).pan)).length;
  assert.equal(crosses, kinds.by + kinds.stops, 'across, or back to where it came from');
  assert(walks.some(({ steps }) => steps[0].pan > 0) && walks.some(({ steps }) => steps[0].pan < 0));
  // Human: the time from one step to the next is never quite the same.
  const uneven = walks.filter((w) => w.kind === 'by').map(({ steps }) => {
    const gaps = steps.slice(1).map((s, i) => s.t - steps[i].t);
    return Math.sqrt(mean(gaps.map((x) => (x - mean(gaps)) ** 2))) / mean(gaps);
  });
  assert(range(uneven)[0] > 0.01 && range(uneven)[1] < 0.15, `${range(uneven)}`);
  // Behind the bedroom door: each stops, for longer, and nearer.
  const visits = Array.from({ length: 1000 }, (_, seed) => drawWalk(mulberry32(seed), { door: true }));
  for (const { kind, stands: [from, until], seconds, steps } of visits) {
    assert(kind !== 'by' && until - from >= 4 && until - from <= 9.5 && until < seconds - 4, JSON.stringify([kind, from, until, seconds]));
    assert(steps.some(({ t, aside }) => t > from && t < until && aside === 0) && Math.abs(steps[0].aside) > 5 && Math.abs(steps.at(-1).aside) > 5);
  }
  assert(walks.every(({ kind, stands }) => (kind === 'by') === (stands === null)));
  ok('2000 walks', { kinds, seconds: range(walks.map((w) => w.seconds)), steps: range(walks.map((w) => w.steps.length)), creaks: +mean(walks.map((w) => w.creaks.length)).toFixed(1), uneven: range(uneven) });
}

const h = await launch({ query: 'px=5&mode=right&effects=0&volume=1' });
const g = h.game;
const state = () => g((game) => ({ ...game.sound.state(), walking: game.sound.footsteps.walking, next: game.sound.footsteps.next() }));
const silent = () => h.page.waitForFunction(() => window.__game.sound.state().level === 0, null, { timeout: 5000 });

try {
  // --- Offline, at volume 1 ---
  const measure = (seed, others = []) =>
    g(async (_, [seed, others]) => {
      const [{ AMBIENCES }, { createVoice }, { createMaster }, { drawWalk, buildWalk, GAIN }, { mulberry32 }] = await Promise.all(
        ['sound/ambiences', 'sound/voice', 'sound/engine', 'sound/footsteps', 'util/rng'].map((name) => import(`/src/${name}.js`)),
      );
      const walk = drawWalk(mulberry32(seed));
      const [seconds, rate] = [Math.ceil(walk.seconds) + 1, 48000];
      const ctx = new OfflineAudioContext(4, seconds * rate, rate);
      const master = createMaster(ctx);
      master.volume.value = 1;
      const ears = new ChannelSplitterNode(ctx, { numberOfOutputs: 2 });
      const out = new ChannelMergerNode(ctx, { numberOfInputs: 4 });
      master.output.connect(ears);
      ears.connect(out, 0, 0);
      ears.connect(out, 1, 1);
      const band = (i, ...filters) => filters.reduce((from, [type, frequency]) => from.connect(new BiquadFilterNode(ctx, { type, frequency })), master.output).connect(out, 0, i);
      band(2, ['highpass', 150], ['highpass', 150]); // what a small speaker can give back
      band(3, ['highpass', 1500], ['highpass', 1500]);
      out.connect(ctx.destination);
      const voices = [createVoice(ctx, buildWalk(walk, () => {}), GAIN), ...AMBIENCES.filter(({ id }) => others.includes(id)).map(({ build, gain }) => createVoice(ctx, build, gain))];
      for (const voice of voices) (voice.output.connect(master.input), voice.schedule(0, seconds));
      // The thunders of a storm, as near as they come.
      for (let t = 3; t < seconds; t += 16) for (const voice of voices) voice.cue('thunder', t, { near: 1 });
      const buffer = await ctx.startRendering();
      const [left, right, small, high] = [0, 1, 2, 3].map((c) => buffer.getChannelData(c));
      const rms = (data, from = 0, to = seconds) => {
        const part = data.subarray(Math.round(from * rate), Math.round(to * rate));
        return Math.sqrt(part.reduce((sum, x) => sum + x * x, 0) / part.length);
      };
      const spans = Array.from({ length: seconds }, (_, s) => rms(left, s, s + 1) + rms(right, s, s + 1));
      const peak = [left, right].reduce((max, data) => data.reduce((m, x) => Math.max(m, Math.abs(x)), max), 0);
      const top = spans.indexOf(Math.max(...spans));
      const side = (s) => { const [l, r] = [rms(left, s, s + 2), rms(right, s, s + 2)]; return (r - l) / (r + l); };
      const [first, last] = [walk.steps[4], walk.steps.at(-5)];
      return {
        kind: walk.kind, seconds: walk.seconds, peak, spans, top, end: spans[Math.floor(walk.steps.at(-1).t)], tail: rms(left, seconds - 0.5) + rms(right, seconds - 0.5),
        near: rms(left, top, top + 1) + rms(right, top, top + 1), small: 2 * rms(small, top, top + 1), high: 2 * rms(high, top, top + 1),
        sides: [[first.pan, side(first.t)], [last.pan, side(last.t - 1)]],
      };
    }, [seed, others]);

  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const m = await measure(seed);
    assert(m.spans[0] < m.near / 8 && m.end < m.near / 8 && m.tail < 1e-4, `it comes and goes: ${m.spans.map(db)}`);
    assert(m.top > 2 && m.top < m.spans.length - 4);
    assert(m.peak > 0.05 && m.peak < 0.6, `peak ${m.peak}`);
    assert(m.small > m.near * 0.25, `a small speaker gives it back: ${db(m.small)} of ${db(m.near)}`);
    assert(m.high < m.near * 0.03, `muffled: ${db(m.high)} of ${db(m.near)}`);
    for (const [pan, heard] of m.sides) assert(Math.sign(pan) === Math.sign(heard), `${m.sides}`);
    ok(`walk ${seed}: ${m.kind}`, { seconds: +m.seconds.toFixed(1), near: db(m.near), first: db(m.spans[0]), last: db(m.end), above150: db(m.small), above1500: db(m.high), peak: db(m.peak) });
  }
  const crowd = await measure(1, ['rain', 'storm', 'birds', 'tv', 'fan']);
  assert(crowd.peak < 0.93, `peak ${crowd.peak}`);
  ok('with every ambience on it leaves headroom', `${db(crowd.peak)} dB`);

  // --- Live ---
  // Long waits are kept here instead of running, so that the check can let them pass.
  await g(() => {
    window.waits = [];
    const real = window.setTimeout;
    window.setTimeout = (fn, ms, ...rest) => {
      if (!(ms >= 60000)) return real(fn, ms, ...rest);
      window.waits.push({ fn, ms });
      return real(() => {}, ms);
    };
    Object.defineProperty(navigator, 'userActivation', { value: { hasBeenActive: false }, configurable: true });
    return null;
  });
  let s = await state();
  assert.deepEqual([s.context, s.footsteps, s.walking, s.next], ['none', true, false, null]);
  assert.equal(await g((game) => game.sound.footsteps.walk()), null, 'not before the first gesture');
  await g(() => void delete navigator.userActivation);
  await h.page.mouse.click(640, 780);
  s = await state();
  assert(s.next > 175 && s.next <= 420 && !s.walking, `${s.next} s after the first gesture`);
  await h.page.mouse.click(640, 780);
  assert.equal(await g(() => window.waits.length), 1, 'a second gesture does not draw again');
  ok('the first gesture draws the first wait', `${s.next.toFixed(1)} s`);
  await h.page.waitForFunction(() => window.__game.sound.state().context === 'suspended', null, { timeout: 5000 });

  // The wait is over: the walk comes by itself, once, from a context at rest.
  await g(() => {
    window.ear = { max: 0, late: 0 };
    setInterval(() => (window.ear.max = Math.max(window.ear.max, window.__game.sound.state().level)), 40);
    window.waits.at(-1).fn();
    return null;
  });
  s = await state();
  assert(s.walking && s.next > 175 && s.next <= 420);
  assert.equal(await g((game) => game.sound.footsteps.walk()), null, 'no second one on top');
  assert.equal(await g((game) => (window.waits.at(-1).fn(), window.waits.at(-1).ms >= 180000 && game.sound.footsteps.playing().length)), 1, 'nor from the timer');
  const began = Date.now();
  await h.page.waitForFunction(() => !window.__game.sound.footsteps.walking, null, { timeout: 95000 });
  const took = (Date.now() - began) / 1000;
  await silent();
  const max = await g(() => window.ear.max);
  assert(max > 5e-3, `heard: ${max}`);
  assert(took > 9, `${took} s`);
  ok('a walk comes by itself, is heard, ends, and there is silence', { took: +took.toFixed(1), level: db(max) });
  await h.page.waitForFunction(() => window.__game.sound.state().context === 'suspended', null, { timeout: 5000 });

  // Many draws of the running game, through the switch.
  const waits = await g((game) => {
    const from = window.waits.length;
    const next = [];
    for (let i = 0; i < 300; i++) {
      game.sound.footsteps.set(false);
      if (game.sound.footsteps.next() !== null) throw new Error('a wait while it is off');
      game.sound.footsteps.set(true);
      next.push(game.sound.footsteps.next());
    }
    return [...window.waits.slice(from).map(({ ms }) => ms / 1000), ...next];
  });
  assert.equal(waits.length, 600);
  assert(waits.every((x) => x > 179.9 && x <= 420), `${range(waits)}`);
  assert.equal(new Set(waits.slice(0, 300)).size, 300, 'drawn anew');
  ok('300 draws of the game', range(waits));

  // Switched off in the middle, it is gone at once and stays away; the choice is kept, and a reset undoes it.
  const plan = await g((game) => game.sound.footsteps.walk());
  await h.page.waitForTimeout(Math.min(9000, plan.steps.reduce((a, b) => (b.gain > a.gain ? b : a)).t * 1000));
  await g((game) => game.sound.footsteps.toggle());
  await silent();
  assert.deepEqual(await g((game) => [game.sound.footsteps.walking, game.sound.footsteps.walk(), game.sound.footsteps.next(), JSON.parse(localStorage.getItem('ttg:settings')).footsteps]), [false, null, null, false]);
  await h.page.reload();
  await h.page.waitForFunction(() => window.__game?.ready);
  await h.page.mouse.click(640, 780);
  s = await state();
  assert.deepEqual([s.footsteps, s.next], [false, null]);
  await g((game) => game.reset.scene());
  s = await state();
  assert(s.footsteps && s.next > 175);
  ok('the switch, a reload and the reset');
} finally {
  await h.close();
}
console.log('check-footsteps ok');
