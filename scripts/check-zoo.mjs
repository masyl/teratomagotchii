#!/usr/bin/env bun
/**
 * The zoo (docs/VIEWS.md part 16, zoo): every row of docs/SCENES.md 5.1 and 5.2 is on a stage or named with the reason it is not; each stage opens with its objects and nothing else, one thing that
 * can be tried on it really happens, "Start again" puts it back; and the saved game is the same afterwards. At 1280 × 800, and two stages with a finger at 390 × 844. → shots/zoo-*.png
 *   --all           every row that can be tried, not one of each stage
 *   --try wash,nest these only
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STAGES } from '../src/views/zoo/stages.js';
import { STRINGS } from '../src/views/zoo/strings.js';
import { TRIES, WAITS, hasOf as idsOf, triesWith } from '../src/views/zoo/tries.js';
import { launch } from './lib/harness.mjs';

const isAll = process.argv.includes('--all');
const only = process.argv.includes('--try') ? process.argv[process.argv.indexOf('--try') + 1].split(',') : null;
async function check(name, fn) {
  const note = await fn();
  console.log(`ok  ${name}${note ? `  ${note}` : ''}`);
}

await check('its words, its stages and what can be tried have both languages', () => {
  assert.deepEqual(Object.keys(STRINGS.en), Object.keys(STRINGS.fr));
  for (const { id, name } of STAGES) assert(name.en && name.fr, id);
  for (const { id, en, fr } of TRIES) assert(en && fr, id);
  assert.equal(new Set(TRIES.map(({ id }) => id)).size, TRIES.length);
});
await check('every row of SCENES.md 5.1 and 5.2 is on a stage, or says why not; every row that can be tried is on one', () => {
  const part = readFileSync('docs/SCENES.md', 'utf8').split('### 5.1')[1].split('### 5.3')[0];
  const rows = [...part.matchAll(/^\| ([^|]+?) \|/gm)].map(([, name]) => name).filter((name) => !['Object', 'Pair', '---'].includes(name));
  assert(rows.length > 40, `${rows.length} rows`);
  const on = new Set(STAGES.flatMap((stage) => triesWith(idsOf(stage))).map(({ id }) => id));
  assert.deepEqual(TRIES.filter(({ id }) => !on.has(id)).map(({ id }) => id), [], 'on no stage');
  const known = new Set([...TRIES, ...Object.values(WAITS)].map(({ of }) => of));
  assert.deepEqual(rows.filter((row) => !known.has(row)), [], 'neither on a stage nor said why not');
  assert.deepEqual([...known].filter((of) => of && !rows.includes(of)), [], 'no such row in SCENES.md');
  return `${rows.length} rows, ${TRIES.length} to try on ${STAGES.length} stages, waiting: ${Object.keys(WAITS).length}`;
});

/** Every record of the saved game and the settings, as text. Read by a connection of its own. */
const saved = (p) =>
  p.page.evaluate(async () => {
    const done = (request) => new Promise((yes, no) => ((request.onsuccess = () => yes(request.result)), (request.onerror = () => no(request.error))));
    const db = await done(indexedDB.open('ttg'));
    const all = await done(db.transaction('state').objectStore('state').getAll());
    db.close();
    return Object.fromEntries([...all.map((record) => [record.key, JSON.stringify(record)]), ['settings', localStorage.getItem('ttg:settings')]]);
  });

/** In the page: what a hand does, by the pointer, as window.play. */
const install = (view) => {
  const { game } = view;
  const at = (target) => game.debug.screenOf(target);
  const wait = (s) => game.time.advance(s);
  const him = () => game.gotchii.center().toArray();
  const press = (type, x, y) => game.debug.pointer(type, x, y);
  const play = {
    wait, him,
    mode: (mode) => game.controls.setMode(mode),
    move(target, s = 0.6) { const { x, y } = at(target); press('move', x, y); wait(s); },
    /** Down and up there. */
    tap(target, s = 0.8) { play.move(target); const { x, y } = at(target); press('down', x, y); wait(0.1); press('up', x, y); wait(s); },
    /** Down there and to and fro. */
    rub(target, s, reach = 26) {
      play.move(target);
      const { x, y } = at(target);
      press('down', x, y);
      for (let t = 0; t < s; t += 1 / 60) { press('move', x + Math.sin(t * 14) * reach, y + Math.cos(t * 9) * reach * 0.4); wait(1 / 60); }
      press('up', x, y);
      wait(0.2);
    },
    hold(target, s) { play.move(target); const { x, y } = at(target); press('down', x, y); wait(s); press('up', x, y); wait(0.2); },
    drag(from, to, s = 0.4) {
      play.move(from);
      const [a, b] = [at(from), at(to)];
      press('down', a.x, a.y);
      wait(0.1);
      for (let i = 1; i <= 24; i++) { press('move', a.x + ((b.x - a.x) * i) / 24, a.y + ((b.y - a.y) * i) / 24); wait(s / 24); }
      press('up', b.x, b.y);
      wait(0.8);
    },
    /** It comes into the hand: by a press on it. */
    take(id, mode = 'right') { play.mode(mode); play.tap(id, 0.9); if (!game.objects.get(id).heldBy.length) { game.controls.give(game.objects.get(id), mode); wait(0.6); } },
    act(s = 0.5) { game.controls.action(); wait(s); },
    say: (text) => (game.link.control('set', text), wait(0.1)),
    inside() { play.say('Gotchii is Inside Out.'); wait(3); },
    beside: (side = 1, far = 13) => [side * far, 0, -1],
  };
  window.play = play;
};

/** What a hand does for each row, in the page: (play, game). A stage is tried with the first of its rows that is here. */
const PLAYS = {
  soak: (play) => { play.take('sponge'); play.hold('basin', 0.6); },
  wash: (play) => { play.take('sponge'); play.hold('basin', 0.6); play.rub('gotchii', 2.5); },
  dry: (play) => { play.say('Gotchii has Wetness 1.'); play.take('towel'); play.rub('gotchii', 2.5); },
  float: (play) => { play.take('ball'); play.tap('basin', 1.5); },
  scoop: (play) => { play.take('spoon'); play.hold('bowl', 0.6); },
  feed: (play, game) => { play.take('spoon'); play.hold('bowl', 0.6); play.move('gotchii'); play.hold(game.gotchii.mouthWorld().toArray(), 1.5); },
  treat: (play, game) => { PLAYS.spill(play); game.controls.drop('all'); play.wait(1.5); play.mode('right'); for (const { id } of game.objects.list.filter((it) => it.id.startsWith('candy'))) { if (window.__ttg.views[0].done.has('treat')) break; play.tap(id); play.move(game.gotchii.mouthWorld().toArray(), 1.2); play.tap(game.gotchii.mouthWorld().toArray(), 1); } },
  spill: (play) => { play.take('jar', 'both'); play.act(3); },
  brush: (play) => { play.take('brush'); play.rub([0, 12, -2], 3); },
  shave: (play, game) => { game.objects.hairTools.take('razor'); play.wait(0.6); play.rub([0, 12, -2], 3); },
  cream: (play, game) => { game.objects.hairTools.take('cream'); play.wait(0.6); play.rub('gotchii', 4); play.wait(4); },
  remover: (play, game) => { game.objects.hairTools.take('remover'); play.wait(0.6); play.rub([0, 12, -2], 4); play.wait(6); },
  cape: (play) => { play.take('blanket'); play.tap('gotchii', 1.5); },
  tuck: (play, game) => { play.take('blanket'); play.tap('gotchii', 1.5); for (const side of [-1, 1]) { const { x, y, z } = game.gotchii.center(); play.tap([x + side * 5, y - 2, z + 4], 1); } },
  cover: (play) => { play.take('blanket', 'both'); play.tap('gotchii', 1.5); },
  whisk: (play) => { play.take('blanket'); play.tap('gotchii', 1.5); play.drag('blanket', [20, 0, 14], 0.15); },
  sit: (play) => { play.mode('both'); play.tap('gotchii', 1); play.tap('pillow', 2); },
  wall: (play) => { play.take('pillow'); play.act(0.5); play.tap(play.beside(-1), 1.5); },
  squash: (play) => { play.take('pillow'); play.hold('gotchii', 1); play.wait(1); },
  warm: (play) => { play.take('bottle'); play.hold('gotchii', 1.5); },
  sweat: (play) => { play.take('bottle'); play.hold('gotchii', 25); },
  company: (play) => { play.take('rabbit'); play.tap(play.beside(-1), 1.5); },
  wiggle: (play) => { play.take('rabbit'); play.rub([10, 6, 6], 3, 60); },
  sulk: (play) => { play.take('rabbit'); play.tap('gotchii', 6); },
  lull: (play) => { play.take('musicbox'); for (let i = 0; i < 6; i++) play.act(0.6); play.tap([14, 0, 8], 3); },
  crank: (play, game) => { game.objects.get('musicbox').run({ wound: 1, stopped: false }); play.wait(0.5); play.tap('crank', 1); },
  squint: (play) => { play.take('flashlight'); play.act(); play.move('gotchii', 1.5); },
  glow: (play, game) => { game.objects.get('flashlight').light(true); play.take('flashlight'); play.tap([0, 0, -17], 2); },
  damp: (play) => { play.take('mister'); play.hold('gotchii', 1.2); },
  pores: (play) => { play.take('magnifier'); play.move('gotchii', 1.5); },
  found: (play, game) => { play.take('magnifier'); const him = game.debug.screenOf('gotchii'); for (let dy = 0; dy < 170 && !window.__ttg.views[0].done.has('found'); dy += 12) for (let dx = -40; dx < 130 && !window.__ttg.views[0].done.has('found'); dx += 10) { game.debug.pointer('move', him.x + dx, him.y + dy); play.wait(0.5); } },
  fan: (play) => { play.take('handfan'); play.act(); play.move('gotchii', 2); },
  snow: (play) => { play.take('globe'); play.rub([8, 6, 8], 2, 70); play.move([8, 6, 8], 2); },
  hat: (play) => { play.take('hat', 'both'); play.tap([0, 12, -2], 1.5); },
  eyes: (play) => { play.take('hat'); play.tap([0, 12, -2], 1.5); play.wait(6); },
  costume: (play) => { play.take('sock'); play.tap('gotchii', 1.5); },
  bag: (play) => { play.inside(); play.take('sock'); play.tap('gotchii', 1.5); },
  style: (play) => { play.say('Gotchii has Tangle 0.'); play.take('comb'); play.rub([-3, 11, 0], 6, 40); },
  snag: (play) => { play.say('Gotchii has Tangle 1.'); play.take('comb'); play.rub([0, 12, -2], 4); },
  trim: (play) => { play.take('scissors'); play.rub([0, 13, -2], 3); },
  sweep: (play, game) => { play.take('scissors'); play.rub([0, 13, -2], 3); game.controls.drop('all'); play.wait(1.5); for (const z of [6, 9, 12]) play.drag([-14, 0, z], [14, 0, z], 1); },
  photo: (play) => { play.take('camera', 'both'); play.move('gotchii', 1); play.act(1); },
  ink: (play) => { play.take('markers'); play.rub('gotchii', 1.5, 20); },
  bump: (play) => { play.take('ball'); play.move([12, 0, 10]); play.act(2); },
  bounce: (play) => { play.take('ball'); play.move('gotchii', 1); play.hold('gotchii', 1); play.wait(1); },
  nest: (play, game) => { play.say('Toma does not hold Pillow. Gotchii is on Pillow.'); play.wait(1.5); play.take('blanket', 'both'); play.tap('gotchii', 1.5); },
  fort: (play) => { PLAYS.wall(play); play.take('blanket', 'both'); play.tap('gotchii', 1.5); },
  tent: (play, game) => { PLAYS.cover(play); game.objects.get('flashlight').light(true); play.take('flashlight'); play.tap('gotchii', 1.5); },
  figures: (play) => { play.take('blanket', 'both'); play.tap('gotchii', 2); play.take('flashlight'); play.act(); play.move([18, 0, 14], 1); play.mode('left'); play.move([0, 2, 12], 1); play.tap([0, 2, 12], 1); play.move([2, 2, 12], 2); },
  keeps: (play) => { PLAYS.cover(play); play.take('bottle'); play.tap('gotchii', 1.5); },
  pocket: (play, game) => { PLAYS.bag(play); play.take('bottle'); for (const at of [[5, 6, 2], [7, 8, 0], [0, 10, 0], [6, 3, 4]]) { play.move(at, 0.8); if (game.controls.landing('right')?.slot === 'gotchii.pocket') { play.tap(at, 1.5); break; } } },
  muffled: (play, game) => { game.objects.get('musicbox').run({ wound: 1, stopped: false }); play.take('musicbox'); play.tap('pillow', 3); },
  holds: (play) => { play.say('Gotchii has Tangle 0.'); PLAYS.damp(play); game.controls.drop('all'); play.take('comb'); play.rub([0, 12, -2], 3); },
  mistwind: (play, game) => { play.take('handfan', 'left'); play.act(); play.move('gotchii', 1); play.mode('right'); play.take('mister'); play.hold('gotchii', 1.5); },
  flutter: (play) => { play.take('handfan'); play.act(); play.move('paper', 3); },
  blizzard: (play) => { play.take('handfan'); play.act(); play.move('globe', 3); },
  outfit: (play) => { PLAYS.costume(play); PLAYS.hat(play); },
  holes: (play) => { play.take('scissors'); play.hold('hat', 1); },
  doodle: (play, game) => { play.take('camera', 'both'); play.move('gotchii', 1); play.act(4); game.controls.drop('all'); play.wait(8); play.take('photo-1'); play.tap([0, 0, 10], 1); play.wait(20); play.take('markers'); play.rub('photo-1', 1.5, 12); },
  puppet: (play) => { play.take('sock'); play.act(1); play.move([10, 6, 8], 12); },
  tattoo: (play, game) => {
    game.tattooing.open();
    play.wait(0.5);
    document.querySelector('[data-ui^="folder-take-"]:not([disabled])').click();
    play.wait(1.5);
    play.tap('gotchii', 1);
    for (let i = 0; i < 6 && game.tattooing.now?.step === 'wet'; i++) play.rub('gotchii', 2, 20 + 14 * i);
    play.wait(1);
    play.drag([-3, 10, 5], [9, 0, 5], 3);
    play.wait(1.5);
  },
  sheet: (play) => { play.take('markers'); play.rub('paper', 1.5, 20); },
  fog: (play, game) => { play.take('mister'); play.hold(game.interactables.get('pane').point(innerWidth < 500 ? 62 : 70, 18), 1.5); },
  finger: (play, game) => { PLAYS.fog(play); game.controls.drop('all'); play.wait(1); play.rub(game.interactables.get('pane').point(innerWidth < 500 ? 62 : 70, 18), 1); },
  drop: (play, game) => { play.take('mister'); play.hold(game.interactables.get('pane').point(70, 18), 9); play.wait(2); },
  plant: (play) => { play.take('mister'); for (let i = 0; i < 6; i++) play.hold('plant', 1); play.wait(3); },
  sun: (play, game, on = window.sunOn) => { play.take('magnifier'); for (let y = innerHeight * 0.38; y < innerHeight * 0.86; y += innerHeight * 0.03) for (let x = innerWidth * 0.02; x < innerWidth * 0.8; x += innerWidth * 0.035) { game.debug.pointer('move', x, y); play.wait(0.3); const now = game.objects.get('magnifier').shows(); if (now.heat > 0.5 && now.on === on) return void play.wait(5); } },
  burn: (play) => { window.sunOn = 'gotchii'; PLAYS.sun(play); },
  scorch: (play) => { window.sunOn = 'paper'; PLAYS.sun(play); },
  mirror: (play) => { PLAYS.photo(play); },
  gap: (play, game) => { play.take('ball'); play.tap(game.room.group.getObjectByName('door').localToWorld(game.camera.position.clone().set(10, 3, 1.4)).toArray(), 3); },
  back: (play) => { PLAYS.gap(play); play.wait(90); },
  telly: (play, game) => { play.tap(game.interactables.get('telly').pickCenter(game.camera.position.clone()).toArray(), 1); },
  mash: (play) => { play.take('controller-2'); play.tap([0, 0, 11], 8); },
  game: (play) => { PLAYS.telly(play); play.take('controller-2'); play.tap([0, 0, 11], 2); play.take('controller'); play.act(3); play.act(3); },
  scrub: (play, game) => { PLAYS.ink(play); game.controls.drop('all'); play.wait(0.8); PLAYS.wash(play); },
};
/** The one that is tried of each stage, and what has to be so then: (before, after) of his numbers and more. */
const ONE = {
  wash: ['wash', (a, b) => b.dirt < a.dirt && b.wet > a.wet], feed: ['feed', (a, b) => b.hunger < a.hunger], hair: ['brush', (a, b) => b.tangle < a.tangle], wind: ['fan', (a, b) => b.wet < a.wet],
  clothes: ['hat', (a, b) => b.slots.hat === 'gotchii.hat'], bed: ['cape', (a, b) => b.slots.blanket === 'gotchii.top'], warm: ['warm', (a, b) => b.heat > a.heat + 0.05], lull: ['muffled', (a, b) => b.slots.musicbox === 'pillow.under'],
  light: ['squint', () => true], toys: ['company', () => true], draw: ['ink', (a, b) => b.ink > 0 && b.dirt > a.dirt], look: ['photo', (a, b) => 'photo-1' in b.slots],
  window: ['fog', () => true], mirror: ['mirror', (a, b) => 'photo-1' in b.slots], floor: ['telly', () => true],
};
const LIST = Object.fromEntries(Object.entries(PLAYS).map(([id, fn]) => [id, String(fn)]));

for (const size of [[1280, 800], [390, 844]]) {
  const phone = size[0] < size[1];
  const tag = phone ? ' (390x844)' : '';
  const p = await launch({ size, phone, query: 'fresh=1&lang=en' });
  const view = (fn, arg) => p.page.evaluate(({ source, arg }) => (0, eval)(`(${source})`)(window.__ttg.views[0], arg), { source: String(fn), arg });
  const press = (ui) => p.page.locator(`[data-ui="${ui}"]`)[phone ? 'tap' : 'click']();
  const open = async (query) => {
    await p.page.goto(`${new URL(p.page.url()).origin}/?view=zoo&paused=1&lang=en&${query}`);
    await p.ready();
    await view(install);
  };
  const look = () => view(({ game, stage, done }) => ({
    ...Object.fromEntries(Object.entries(game.gotchii.care).map(([key, much]) => [key, +much.toFixed(4)])), wet: +game.gotchii.wet.toFixed(4), heat: game.gotchii.heat, ink: game.gotchii.ink, flipped: game.gotchii.flipped, done: [...done], held: game.objects.list.filter(({ heldBy }) => heldBy.length).length,
    slots: Object.fromEntries(game.objects.list.map(({ id, slot }) => [id, slot])), here: game.objects.list.map(({ id }) => id).sort(), want: Object.keys(stage.things).sort(),
    spots: game.objects.list.map(({ id, spot }) => `${id} ${spot && [spot.x, spot.z].map((n) => n.toFixed(1))}`).sort(), him: game.interactables.get('gotchii').object3D.position.toArray().map((n) => +n.toFixed(1)),
  }));
  const go = (id) => view((v, id) => (v.go(id), v.game.time.advance(0.3), v.draw()), id);
  const act = (id) => view(({ game }, [id, list]) => {
    // (They call each other.)
    const PLAYS = (0, eval)(`(() => { const PLAYS = {}; ${Object.entries(list).map(([key, source]) => `PLAYS[${JSON.stringify(key)}] = (play, game = window.__ttg.views[0].game) => (${source})(play, game);`).join('\n')} window.PLAYS = PLAYS; return PLAYS; })()`);
    globalThis.game = game;
    PLAYS[id](window.play, game);
    game.time.advance(0.3);
  }, [id, LIST]);
  try {
    let before;
    await check(`a game was played and is kept${tag}`, async () => {
      await p.game((game) => {
        game.link.control('set', 'Sponge is Wet, has Water 3. Jar has Candies 7.');
        game.sound.setVolume(0.35);
        game.time.advance(1);
      });
      await p.ttg((ttg) => ttg.own.store.save().then(() => null));
      await p.page.goto(`${new URL(p.page.url()).origin}/?view=told&paused=1&lang=en`);
      await p.page.waitForFunction(() => window.__ttg?.ready);
      await p.ttg((ttg) => ttg.ready.then(() => null));
      await p.ttg((ttg) => ttg.own.store.save().then(() => null));
      before = await saved(p);
      assert.match(before.game, /Sponge has Water 3.*Jar has Candies 7/);
      assert.match(before.settings, /0\.35/);
    });
    const same = async (when) => assert.deepEqual(await saved(p), before, when);

    if (only || isAll) {
      if (phone) continue;
      await open('');
      const bad = [];
      for (const { id } of TRIES.filter(({ id }) => !only || only.includes(id))) {
        const stage = STAGES.find((each) => triesWith(idsOf(each)).some((row) => row.id === id));
        await go(stage.id);
        if (!PLAYS[id]) { bad.push(id); console.log(`--  ${stage.id} ${id}: nothing here plays it`); continue; }
        await act(id);
        const now = await look();
        if (only) await p.shot(`zoo-try-${id}`);
        if (!now.done.includes(id)) bad.push(id);
        console.log(`${now.done.includes(id) ? 'ok' : 'NO'}  ${stage.id} ${id}: ${now.done.join(' ')}${now.done.includes(id) ? '' : `  ${JSON.stringify(now)}`}`);
      }
      console.log(bad.length ? `did not happen: ${bad.join(', ')}` : 'all happened');
      assert.deepEqual(await view((v) => v.game.debug.errors), []);
      continue;
    }

    await open('stage=feed');
    if (!phone) await check('every object of the game that is no piece of another is on a stage, or waits for one', async () => {
      const all = await view((v) => v.game.objects.all.filter(({ def }) => !def.of && !def.made).map(({ id }) => id));
      const on = new Set(STAGES.flatMap((stage) => idsOf(stage)));
      assert.deepEqual(all.filter((id) => !on.has(id) && !WAITS[id.replace(/-\d+$/, '')]), [], 'on no stage');
      return `${all.length} objects`;
    });
    for (const { id } of phone ? STAGES.filter(({ id }) => ['wash', 'clothes'].includes(id)) : STAGES) {
      await check(`${id}: its objects and nothing else, ${ONE[id] ? `"${ONE[id][0]}" happens` : 'its tools'}, and "Start again" puts it back${tag}`, async () => {
        await go(id);
        const first = await look();
        assert.deepEqual(first.here, first.want);
        assert.deepEqual(first.done, []);
        await p.shot(`zoo-${id}${phone ? '-390x844' : ''}`);
        if (ONE[id]) {
          const [one, isSo] = ONE[id];
          await act(one);
          const after = await look();
          assert(after.done.includes(one) && isSo(first, after), `${one}: ${JSON.stringify([first, after])}`);
          await view((v) => v.draw());
          assert.equal(await p.page.locator(`[data-try="${one}"][data-done]`).count(), 1, 'its tick');
        } else {
          await press('zoo-more');
          await press('zoo-tool-tattoo');
          await view((v) => v.game.time.advance(0.5));
          assert(await p.page.locator('[data-ui="folder-close"]').isVisible(), 'the folder');
          await press('folder-close');
          await press('zoo-more');
        }
        await press('zoo-again');
        await view((v) => v.game.time.advance(0.3));
        const { heat, ...again } = await look();
        const { heat: was, ...begun } = first;
        assert.deepEqual(again, begun);
        assert(Math.abs(heat - was) < 0.02, `${heat}`);
      });
    }
    await check(`the bar: next, the list, a shut box; wet, inside out, dark, one added and one taken away${tag}`, async () => {
      await go('wash');
      await press('zoo-next');
      assert.equal(await view((v) => v.stage.id), STAGES[1].id);
      assert.equal(new URL(p.page.url()).searchParams.get('stage'), STAGES[1].id);
      await p.page.locator('[data-ui="zoo-stages"]').selectOption('wash');
      assert.equal(await view((v) => v.stage.id), 'wash');
      await press('zoo-more');
      assert.equal(await p.page.locator('[data-ui="zoo-tries-box"]').isVisible(), false);
      await press('zoo-wet');
      await press('zoo-inside');
      await press('zoo-light-dark');
      await press('zoo-away-ball');
      await p.page.locator('[data-ui="zoo-add"]').selectOption('hat');
      await view((v) => (v.game.time.advance(3), v.draw()));
      const now = await look();
      assert.deepEqual([now.wet > 0.8, now.flipped, now.here], [true, true, ['basin', 'hat', 'sponge', 'towel']]);
      const url = new URL(p.page.url()).searchParams;
      assert.deepEqual([url.get('stagelight'), url.has('light'), url.has('lit')], ['dark', false, false]);
      await p.shot(`zoo-more${phone ? '-390x844' : ''}`);
      const out = await p.page.evaluate(() => [...document.querySelectorAll('.zoo button, .zoo select, #hud .hands button, #hud .tools button')].filter((node) => node.checkVisibility() && !node.closest('.box')).map((node) => [node.dataset.ui ?? node.className, node.getBoundingClientRect()]).filter(([, r]) => r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || r.height < 36).map(([ui]) => ui));
      assert.deepEqual(out, []);
      assert.equal(await p.page.evaluate(() => document.activeElement === document.body), true, 'no control keeps the keys');
      await press('zoo-again');
      assert.deepEqual((await look()).here, ['ball', 'basin', 'sponge', 'towel']);
    });
    if (!phone) await check('his condition: the selector of the game is that of the game in memory, and the saved one hears nothing of it', async () => {
      await go('wash');
      await press('condition');
      await press('condition-neglected');
      await view((v) => v.game.time.advance(0.3));
      const now = await look();
      assert.deepEqual([now.hunger, now.dirt, now.tangle, now.fatigue].map((much) => Math.round(much * 20) / 20), [0.6, 0.75, 0.75, 0.6]);
      await press('condition-close');
      await same('after the selector');
    });
    if (!phone) await check('3D realism: the same things at the same places, played by the same hands; what it lacks is named; another stage and back to the pixels', async () => {
      await open('stage=wash&zooreal=1&graphics=lowest');
      const real = (id) => view(async (v, id) => {
        if (v.stage.id !== id) v.go(id);
        await v.realism(true);
        v.game.time.advance(0.3);
        await v.real.settle();
        v.draw();
        v.game.pipeline.render();
        const pen = Object.assign(document.createElement('canvas'), { width: 64, height: 40 }).getContext('2d');
        pen.drawImage(v.real.canvas, 0, 0, 64, 40);
        const { data } = pen.getImageData(0, 0, 64, 40);
        return { ...v.real.look(), colours: new Set(Array.from({ length: 2560 }, (_, i) => data.slice(i * 4, i * 4 + 3).join())).size, place: v.real.place };
      }, id);
      const wash = await real('wash');
      assert.deepEqual([wash.things.sort(), wash.cards, wash.place], [['ball', 'basin', 'sponge', 'towel'], [], null]);
      assert(wash.colours > 200, `${wash.colours} colours`);
      await act('wash');
      assert((await look()).done.includes('wash'), 'the sponge washes him there too');
      await p.shot('zoo-real');
      await view((v) => v.add('jar'));
      await act('spill');
      await view((v) => v.game.pipeline.render());
      assert((await view((v) => v.real.look())).cards.some((id) => id.startsWith('candy')), 'the candies are named');
      assert.deepEqual((await real('window')).place, 'window');
      assert.equal(new URL(p.page.url()).searchParams.get('zooreal'), '1');
      await press('zoo-real');
      assert.equal(await p.page.locator('.zoo-real').isVisible(), false);
      assert.equal(new URL(p.page.url()).searchParams.has('zooreal'), false);
    });
    if (!phone) await check('his shape and model: the shared one, slumped, and the old one again', async () => {
      const model = () => view((v) => [v.body, v.game.gotchii.isShared, v.game.link.state.body !== null]);
      assert.deepEqual(await model(), ['own', false, false]);
      const choose = async (id) => {
        await Promise.all([p.page.waitForEvent('load'), p.page.locator('[data-ui="zoo-body"]').selectOption(id)]);
        await p.ready();
        await view(install);
      };
      await press('zoo-more');
      await choose('slumps');
      assert.deepEqual(await model(), ['slumps', true, true]);
      await go('wash');
      await p.shot('zoo-slumps');
      await act('wash');
      assert((await look()).done.includes('wash'));
      await press('zoo-more');
      await choose('own');
      assert.deepEqual(await model(), ['own', false, false]);
    });
    await check(`the saved game is as it was, in the zoo and after it${tag}`, async () => {
      await same('in the zoo');
      assert.deepEqual(await view((v) => v.game.debug.errors), []);
      await p.page.goto(`${new URL(p.page.url()).origin}/?view=3d&paused=1&lang=en`);
      await p.ready();
      await same('after it');
    });
  } finally {
    await p.close();
  }
}
