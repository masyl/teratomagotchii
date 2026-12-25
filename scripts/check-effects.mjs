#!/usr/bin/env bun
/**
 * Checks of the sound effects (ARCHITECTURE §11): the real mouse does the real thing, in real time, and
 * the output must rise, then be silent again. Then each effect computed offline, for its loudness and
 * how high it lies. Chrome runs muted, on its real audio clock. What it sounds like, no check can say.
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';

const THINGS = ['sponge', 'towel', 'brush', 'spoon', 'bowl', 'basin', 'jar', 'gotchii'];
const FREE = [4, 0, 14];
const HEARD = 2e-3;

const h = await launch({ query: 'px=5&mode=right&footsteps=0' });
const g = h.game;
const wait = (ms) => h.page.waitForTimeout(ms);
const db = (x) => (20 * Math.log10(x + 1e-9)).toFixed(1);

/** Listens on the audio clock's side: the loudest moment and the names since the last start. */
const listen = () =>
  g((game) => {
    clearInterval(window.ear?.timer);
    window.ear = { max: 0, from: game.sound.played.length };
    window.ear.timer = setInterval(() => (window.ear.max = Math.max(window.ear.max, game.sound.state().level)), 15);
  });
const silent = () => h.page.waitForFunction(() => window.__game.sound.state().level === 0, null, { timeout: 8000 });
/** What was heard since listen(), once it is over. */
async function heard() {
  await wait(150);
  await silent();
  return g((game) => ({ max: window.ear.max, names: game.sound.played.slice(window.ear.from) }));
}
const point = (target) => g((game, target) => game.debug.screenOf(target), target);
async function move(target) {
  const { x, y } = await point(target);
  await h.page.mouse.move(x, y, { steps: 4 });
  await wait(300);
  return [x, y];
}
async function click(target) {
  await h.page.mouse.click(...(await move(target)), { delay: 60 });
  await wait(450);
}
/** Everything in its place, the hands empty; nothing of it is heard. */
async function fresh(mode, care = {}) {
  await g((game, [mode, care]) => {
    game.time.pause();
    game.sound.setEffects(false);
    game.controls.drop('all');
    game.controls.setMode(mode);
    game.objects.reset();
    game.gotchii.reset();
    game.time.advance(2);
    game.gotchii.setCare({ hunger: 0, dirt: 0, tangle: 0, fatigue: 0, wet: 0, ...care });
    game.sound.played.length = 0;
    game.sound.setEffects(true);
    game.time.resume();
  }, [mode, care]);
  await silent();
}
const one = (got, name, floor = HEARD) => {
  assert.deepEqual(got.names, [name]);
  assert(got.max > floor, `${name} is heard (${got.max})`);
  console.log(`ok    ${name}: level ${db(got.max)} dB, then silence`);
};

try {
  // --- Picked up and put down ---
  await h.page.mouse.click(640, 780);
  // The audio device may take longer to open than a sound may be late, on a busy machine.
  await h.page.waitForFunction(() => window.__game.sound.state().context === 'running');
  for (const id of THINGS) {
    await fresh(id === 'gotchii' ? 'both' : 'right');
    await listen();
    await click(id);
    one(await heard(), `${id}.grab`);
    await listen();
    await click(FREE);
    one(await heard(), `${id}.land`);
  }

  // Harder from higher, on the way the player drops things: let go with Q in the air.
  const drops = [];
  await g((game) => game.events.on('land', ({ speed }) => (window.landed = speed)));
  // Three of each: their level varies a little by design.
  for (const y of [1, 1, 1, 22, 22, 22]) {
    await fresh('right');
    await click('brush');
    await move([14, y, -20]); // over free squares
    await heard();
    await listen();
    await h.page.keyboard.press('q');
    await wait(500);
    const got = await heard();
    assert.deepEqual(got.names, ['brush.land']);
    drops.push([await g(() => window.landed), got.max]);
  }
  const mean = (list) => [0, 1].map((i) => list.reduce((sum, drop) => sum + drop[i], 0) / list.length);
  const [low, high] = [mean(drops.slice(0, 3)), mean(drops.slice(3))];
  assert(high[0] > low[0] * 1.3 && high[1] > low[1], `harder is louder: ${JSON.stringify(drops)}`);
  console.log(`ok    dropped at ${[low, high].map(([speed, max]) => `${speed.toFixed(0)} cm/s: ${db(max)} dB`).join(', ')}`);

  // Passing from two hands to one is no pick-up.
  await fresh('both');
  await listen();
  await click('towel');
  assert.deepEqual((await heard()).names, ['towel.grab']);
  await h.page.keyboard.press('2');
  await wait(300);
  assert.equal(await g((game) => game.controls.state().holding.left), null);
  assert.deepEqual(await g((game) => game.sound.played), ['towel.grab']);

  // A Scene reset takes the thing out of the hand in silence; the next pick-up sounds again.
  await fresh('right');
  await click('spoon');
  await heard();
  await listen();
  await g((game) => game.reset.scene());
  await wait(600);
  assert.deepEqual((await heard()).names, [], 'a reset is silent');
  await listen();
  await click('spoon');
  one(await heard(), 'spoon.grab');

  // --- One thing used with another ---
  for (const [tool, container] of [['sponge', 'basin'], ['spoon', 'bowl']]) {
    await fresh('right');
    await click(tool);
    await heard();
    await listen();
    await h.page.mouse.click(...(await move(container)), { delay: 500 });
    await move(FREE);
    const got = await heard();
    assert.deepEqual(got.names, [`${tool}.dip`, `${tool}.lift`]);
    assert(got.max > HEARD, `${tool} in the ${container} is heard (${got.max})`);
    console.log(`ok    ${tool} in and out of the ${container}: level ${db(got.max)} dB, then silence`);
    // Over something else it does nothing.
    await listen();
    await move('towel');
    await wait(400);
    assert.deepEqual((await heard()).names, []);
  }
  // A tool that trembles on the surface.
  await g((game) => {
    game.sound.played.length = 0;
    for (let i = 0; i < 20; i++) game.events.emit('dip', { id: 'sponge', into: 'basin', dipped: i % 2 === 0, speed: 20 });
  });
  assert((await heard()) && (await g((game) => game.sound.played.length)) <= 2);

  // --- On Gotchii: what goes on sounds as long as it goes on ---
  const level = () => g((game) => game.sound.state().level);
  /** Moves the pressed pointer around `at` for so long; → how much of that time something was heard. */
  async function rub(at, seconds, reach = 26) {
    const { x, y } = await point(at);
    const start = Date.now();
    const levels = [];
    while (Date.now() - start < seconds * 1000) {
      const a = (Date.now() - start) / 75;
      await h.page.mouse.move(x + Math.sin(a) * reach, y + Math.cos(a * 0.7) * reach * 0.5);
      if (Date.now() - start > 500) levels.push(await level());
    }
    return levels.filter((l) => l > HEARD / 4).length / levels.length;
  }
  /** Press at `at`, rub, rest there still pressed, let go. */
  async function rubbing(name, at, { also = [], reach } = {}) {
    await move(at);
    await listen();
    await h.page.mouse.down();
    const share = await rub(at, 2, reach);
    await wait(900);
    const resting = await level();
    await h.page.mouse.up();
    const got = await heard();
    assert(got.names.filter((n) => n === name).length > 6, `${name}: ${got.names}`);
    assert(got.names.every((n) => [name, ...also].includes(n)), `only ${name}: ${got.names}`);
    assert(got.max > HEARD && share > 0.9, `${name} is heard all along: ${got.max}, ${share}`);
    assert(resting < 1e-4, `${name}: silent while the hand rests on him (${resting})`);
    console.log(`ok    ${name}: level ${db(got.max)} dB, heard ${(share * 100).toFixed(0)} % of the time, silent at rest`);
  }
  const worn = { dirt: 0.8, tangle: 0.8, hunger: 0.8 };
  await fresh('right', worn);
  await click('sponge');
  await heard();
  await move('gotchii'); // where the sponge lay, a press would put it down again
  await listen();
  await h.page.mouse.down();
  await rub('gotchii', 1);
  await h.page.mouse.up();
  assert.deepEqual((await heard()).names, [], 'a dry sponge does nothing');
  await h.page.mouse.click(...(await move('basin')), { delay: 500 });
  await move([0, 14, 4]);
  await heard();
  await rubbing('gotchii.wash', 'gotchii');

  await fresh('right', { wet: 1 });
  await click('towel');
  await heard();
  await rubbing('gotchii.dry', 'gotchii');

  await fresh('right', worn);
  await click('brush');
  await heard();
  const hair = await g((game) => {
    const c = game.gotchii.center();
    return [c.x - 2.1, c.y + 6.4, c.z + 1.8];
  });
  await rubbing('gotchii.brush', hair, { reach: 12 });

  await fresh('right', worn);
  await click('spoon');
  await h.page.mouse.click(...(await move('bowl')), { delay: 500 });
  await move([12, 12, 6]);
  await heard();
  await listen();
  const mouth = await g((game) => game.gotchii.mouthWorld().toArray());
  await h.page.mouse.click(...(await move(mouth)), { delay: 300 });
  one(await heard(), 'gotchii.feed');
  await listen();
  await h.page.mouse.click(...(await move(mouth)), { delay: 300 });
  assert.deepEqual((await heard()).names, [], 'an empty spoon feeds nothing');

  await fresh('right');
  await listen();
  await click('gotchii');
  one(await heard(), 'gotchii.poke');
  await rubbing('gotchii.stroke', 'gotchii', { also: ['gotchii.coo', 'gotchii.press'], reach: 60 });

  // Pressed: as long as the hand presses.
  await move('gotchii');
  await listen();
  await h.page.mouse.down();
  await wait(3000);
  const pressed = await g((game) => game.sound.played.slice(window.ear.from));
  await h.page.mouse.up();
  const press = await heard();
  assert(pressed.length >= 3 && press.names.every((n) => n === 'gotchii.press') && press.names.length <= pressed.length + 1, `press: ${press.names}`);
  assert(press.max > HEARD);
  console.log(`ok    gotchii.press: level ${db(press.max)} dB, ${pressed.length} in 3 s, then silence`);

  // Squeezed between two hands with the wheel, then turned inside-out.
  await fresh('both');
  await click('gotchii');
  await heard();
  await listen();
  await h.page.mouse.wheel(0, 300);
  await wait(2500);
  assert((await g((game) => game.controls.state().spread)) < 0.7);
  await h.page.mouse.wheel(0, -600);
  const squeezed = await heard();
  assert(squeezed.names.length >= 3 && squeezed.names.every((n) => n === 'gotchii.squeeze') && squeezed.max > HEARD, `squeeze: ${JSON.stringify(squeezed)}`);
  console.log(`ok    gotchii.squeeze: level ${db(squeezed.max)} dB, ${squeezed.names.length} in 2.5 s, then silence`);
  for (const flipped of [true, false]) {
    await listen();
    await h.page.keyboard.press('f');
    await wait(1700);
    const got = await heard();
    assert.equal(await g((game) => game.gotchii.flipped), flipped);
    const last = got.names.pop();
    assert(last === 'gotchii.pop' && got.names.length > 8 && got.names.every((n) => n === 'gotchii.turn') && got.max > HEARD, `turn: ${got.names} ${last}`);
    console.log(`ok    turned ${flipped ? 'inside-out' : 'back'}: level ${db(got.max)} dB, ${got.names.length} creaks and a pop, then silence`);
  }
  // A reset in the middle of the turn cuts it, without the pop.
  await listen();
  await h.page.keyboard.press('f');
  await wait(500);
  await g((game) => game.reset.gotchii());
  await wait(1500);
  assert(!(await heard()).names.includes('gotchii.pop'));

  // The lamp; not when a reset lights it.
  await fresh('right');
  for (const name of ['lamp.off', 'lamp.on', 'lamp.off']) {
    await listen();
    await click('lamp');
    one(await heard(), name);
  }
  await listen();
  await g((game) => game.reset.scene());
  await wait(300);
  assert.deepEqual([await g((game) => game.scenes.lampOn), (await heard()).names], [true, []]);

  // A paused game goes on with nothing, even with a finger on him.
  await fresh('right');
  await move('gotchii');
  await h.page.mouse.down();
  await wait(700);
  await g((game) => game.time.pause());
  await silent();
  await g((game) => game.time.resume());
  await h.page.mouse.up();
  await heard();

  // His voice follows his state.
  const voices = await g(async (game) => {
    const { createFoley } = await import('/src/sound/foley.js');
    const said = [];
    const on = {};
    const foley = { ...game, events: { on: (name, fn) => (on[name] = fn) }, gotchii: { grossness: 0.8, flipped: true } };
    createFoley(foley, (name, params) => said.push(params));
    on.felt({ how: 'poke' });
    return said;
  });
  assert.deepEqual(voices, [{ rough: 0.8, muffled: true }]);

  // --- Off, volume, and a storm of effects ---
  await fresh('right');
  await g((game) => game.sound.setEffects(false));
  await listen();
  await click('spoon');
  assert.deepEqual(await heard(), { max: 0, names: [] });
  await g((game) => {
    game.sound.setEffects(true);
    for (let i = 0; i < 60; i++) game.events.emit('land', { id: 'basin', speed: 200 });
  });
  let peak = 0;
  for (let i = 0; i < 20; i++) {
    peak = Math.max(peak, await g((game) => game.sound.peak()));
    await wait(50);
  }
  const many = await g((game) => game.sound.played.length);
  assert(many <= 12 && peak < 1, `${many} at once, peak ${peak}`);
  await silent();
  console.log(`ok    ${many} of 60 effects at once, live peak ${peak.toFixed(2)}`);

  // Nothing at all before the first gesture, also with the spoon in the hand from before (it is put back there, not taken); then the first click wakes the sound.
  await h.page.reload();
  await h.page.waitForFunction(() => window.__game?.ready);
  await g((game) => game.ready.then(() => null));
  await wait(300);
  assert.deepEqual(await g((game) => [game.sound.state().context, game.sound.played, game.state().controls.holding.right]), ['none', [], 'spoon']);
  await h.page.mouse.click(640, 780);
  await h.page.waitForFunction(() => window.__game.sound.state().context === 'running', null, { timeout: 3000 });
  // The spoon is laid down, unheard, and the game waits. It rests after a longer silence.
  await fresh('right');
  await g((game) => game.time.pause());
  await h.page.waitForFunction(() => window.__game.sound.state().context === 'suspended', null, { timeout: 15000 });
  // And is awake in time for the next thing.
  await g((game) => game.time.resume());
  await listen();
  await click('bowl');
  one(await heard(), 'bowl.grab');

  // --- Offline ---
  const measure = (name, params) =>
    g(async (_, [name, params]) => {
      const [{ EFFECTS }, { playShot }, { createMaster }] = await Promise.all(['effects', 'voice', 'engine'].map((file) => import(`/src/sound/${file}.js`)));
      if (!name) return Object.keys(EFFECTS);
      const [seconds, rate] = [3, 48000];
      const ctx = new OfflineAudioContext(1, seconds * rate, rate);
      const master = createMaster(ctx);
      master.volume.value = 1;
      master.output.connect(ctx.destination);
      playShot(ctx, EFFECTS[name], { strength: 1, pitch: 1, ...params }, master.input, () => {});
      const data = (await ctx.startRendering()).getChannelData(0);
      const peak = data.reduce((max, x) => Math.max(max, Math.abs(x)), 0);
      // The loudest tenth of a second, and when it is over.
      const block = rate / 10;
      const blocks = Array.from({ length: data.length / block }, (_, i) => Math.sqrt(data.subarray(i * block, (i + 1) * block).reduce((sum, x) => sum + x * x, 0) / block));
      const loud = Math.max(...blocks);
      // The middle of its spectrum, on a scale of octaves: how high it lies.
      let [sum, weight] = [0, 0];
      for (let octave = 0; octave < 8; octave += 1 / 12) {
        const hertz = 60 * 2 ** octave;
        let [re, im] = [0, 0];
        for (let i = 0; i < rate; i++) {
          const a = (2 * Math.PI * hertz * i) / rate;
          re += data[i] * Math.cos(a);
          im += data[i] * Math.sin(a);
        }
        const power = (re * re + im * im) * hertz;
        sum += power * octave;
        weight += power;
      }
      return { peak, loud, ends: blocks.findLastIndex((x) => x > 1e-4) / 10, height: 60 * 2 ** (sum / weight), last: blocks.at(-1) };
    }, [name, params]);

  /** The lowest peak of ten: most sounds are a little different each time, and even the faintest one must be heard. */
  const faintest = (name) =>
    g(async (_, name) => {
      const [{ EFFECTS }, { playShot }, { createMaster }] = await Promise.all(['effects', 'voice', 'engine'].map((file) => import(`/src/sound/${file}.js`)));
      const peaks = [];
      for (let i = 0; i < 10; i++) {
        const ctx = new OfflineAudioContext(1, 48000, 48000);
        const master = createMaster(ctx);
        master.volume.value = 1;
        master.output.connect(ctx.destination);
        playShot(ctx, EFFECTS[name], { strength: 1, pitch: 1 }, master.input, () => {});
        peaks.push((await ctx.startRendering()).getChannelData(0).reduce((max, x) => Math.max(max, Math.abs(x)), 0));
      }
      return Math.min(...peaks);
    }, name);

  const names = await measure();
  const all = {};
  for (const name of names) {
    const m = (all[name] = await measure(name));
    console.log(`${name.padEnd(16)} peak ${m.peak.toFixed(2)}, loudest 0.1 s ${db(m.loud)} dB, middle ${m.height.toFixed(0)} Hz, over after ${m.ends.toFixed(1)} s`);
    assert(m.peak > 0.04 && m.peak < 0.75, `${name}: peak ${m.peak}`);
    assert(m.last < 1e-5, `${name} ends`);
    const least = await faintest(name);
    assert(least > 0.04, `${name}: the faintest of ten peaks at ${least}`);
  }
  for (const id of THINGS) {
    // Each time a little different (a towel's folds most of all): the mean of three.
    const mean = async (strength) => {
      let sum = 0;
      for (let i = 0; i < 3; i++) sum += (await measure(`${id}.land`, { strength })).loud / 3;
      return sum;
    };
    const [soft, hard] = [await mean(0), await mean(1)];
    assert(soft < hard * 0.75, `${id}: laid down (${db(soft)} dB) is softer than dropped (${db(hard)} dB)`);
  }
  const height = (name) => all[name].height;
  assert(height('spoon.grab') > 1.5 * height('bowl.grab') && height('bowl.grab') > 1.5 * height('basin.grab'), 'metal over enamel over a hollow basin');
  for (const name of ['gotchii.grab', 'gotchii.poke', 'gotchii.coo', 'gotchii.press', 'gotchii.squeeze']) {
    const rough = await measure(name, { rough: 1 });
    const inside = await measure(name, { muffled: true });
    console.log(`${name.padEnd(16)} neglected: loudest ${db(rough.loud)} dB, middle ${rough.height.toFixed(0)} Hz; inside-out: ${db(inside.loud)} dB, ${inside.height.toFixed(0)} Hz`);
    assert(rough.height < height(name) * 0.97 && rough.peak < 0.75, `${name}: lower when he is neglected`);
    assert(inside.height < height(name) && inside.loud < all[name].loud, `${name}: muffled inside-out`);
  }
  assert(height('lamp.off') < height('lamp.on'));
  assert(height('gotchii.brush') > height('gotchii.dry') && height('gotchii.dry') > height('gotchii.wash'), 'bristles over cloth over a wet sponge');
  assert(height('spoon.dip') < height('spoon.grab'), 'the mush is lower than bare metal');
  assert(height('towel.grab') > 1.5 * height('sponge.grab'), 'a rustle is higher than a squish');
} finally {
  await g(() => clearInterval(window.ear?.timer)).catch(() => {});
  await h.close();
}
console.log('check-effects ok');
