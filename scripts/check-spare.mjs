#!/usr/bin/env bun
/**
 * Room for what is carried to a place (ARCHITECTURE §8.1), with everything at home: each object of every other place finds free squares where it can
 * be taken again, on the desk two of them do, in any order; and by hand, on a phone, two are put down on the desk and one on the bed and on the sill. Every package real, at
 * 1280x800 and 390x844. → shots/spare-*.png
 *
 * What a place has no room for is listed by name (NONE, PAIRS): a new thing or another layout that takes room away fails here.
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { installOverlap } from './lib/overlap.mjs';

/** One thing that finds no room: the basin is as deep as what is free before him, and the sill is 27 cm deep. */
const NONE = {
  1280: { bed: ['basin'], window: ['basin', 'bowl', 'paper', 'pillow', 'towel'], floor: ['basin'] },
  390: { bed: ['basin'], window: ['basin'], mirror: ['basin'] },
};
/** Two that do not find room on the desk together. */
const PAIRS = { 1280: [], 390: ['magnifier+pillow', 'paper+pillow'] };
/** Two that are put there at once by `spawn` (the page chooses the place): the second is out of the pointer's way or behind him. */
const TRIED = { 1280: [], 390: ['magnifier+paper', 'magnifier+pillow', 'paper+pillow'] };

const measure = async (game) => {
  const go = async (id) => {
    const there = game.scenes.goTo(id, { fade: 0 });
    game.time.advance(0.1);
    await there;
    game.reset.scene();
    game.reset.gotchii();
    game.time.advance(0.5);
  };
  const { placement } = game;
  const places = game.scenes.list();
  const things = {};
  for (const id of places) {
    await go(id);
    things[id] = game.objects.list.filter((it) => !it.def.of && !it.def.made);
  }
  const out = {};
  for (const id of places) {
    await go(id);
    const { grid, taken } = placement.squares();
    let free = 0;
    taken.forEach((who, i) => {
      const x = grid.x + ((i % grid.cols) + 0.5) * grid.cell;
      free += !who && placement.open(x, grid.z + (Math.floor(i / grid.cols) + 0.5) * grid.cell);
    });
    const others = places.filter((place) => place !== id).flatMap((place) => things[place]);
    const at = (it, x, z, also) => placement.find(it, { x, z }, { reach: true, also });
    const none = others.filter((it) => !at(it, 0, 8)).map((it) => it.id).sort();
    const pairs = new Set();
    // Wherever the first one is put down, the second may have to be put elsewhere: no room only when no first place leaves any.
    if (id === 'desk') for (const a of others) for (const b of others) {
      const aims = [[-10, 12], [0, 8], [10, 12], [-10, -10], [10, -10]];
      if (a !== b && !aims.some(([x, z]) => { const spot = at(a, x, z); return spot && at(b, x, z, [{ it: a, spot }]); })) pairs.add([a.id, b.id].sort().join('+'));
    }
    out[id] = { free, none, pairs: [...pairs].sort() };
  }
  await go('desk');
  return out;
};

/** For the page: to go, to tap, to bring. */
const hands = (game) => {
  window.hand = {
    async go(id) {
      const there = game.scenes.goTo(id, { fade: 0 });
      game.time.advance(0.3);
      await there;
    },
    tap(target, settle = 0.8) {
      game.debug.moveTo(target);
      game.time.advance(0.4);
      game.debug.click(target);
      game.time.advance(settle);
    },
    held: () => game.controls.holding('right')?.id ?? null,
    /** From its place to another one, and down there with a click. */
    async bring(id, from, to, at) {
      await hand.go(from);
      game.controls.setMode('right');
      hand.tap(id);
      const took = hand.held();
      await hand.go(to);
      hand.tap(at, 1.2);
      return [took, hand.held(), !!game.objects.get(id)?.spot];
    },
  };
};

/** Every two things of the other places, tried out on the desk while it is the only place. → the pairs of which one cannot be pointed at */
const tried = (game) => {
  const all = ['pillow', 'paper', 'magnifier', 'camera', 'controller', 'globe', 'bottle', 'musicbox', 'ball', 'rabbit', 'markers', 'mister', 'handfan', 'flashlight'].filter((id) => game.objects.spawn(id) && (game.objects.unspawn(id), true));
  const found = (id) => {
    for (let x = 6; x < innerWidth; x += 8) for (let y = 160; y < innerHeight - 60; y += 8) if (game.interactables.pick(game.pointer.ray((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2))?.it.id === id) return true;
    return false;
  };
  const bad = [];
  all.forEach((a, i) => all.slice(i + 1).forEach((b) => {
    for (const id of [a, b]) game.objects.spawn(id);
    game.reset.scene();
    game.time.advance(0.05);
    if (![a, b].every((id) => game.objects.get(id) && found(id))) bad.push([a, b].sort().join('+'));
    for (const id of [a, b]) game.objects.unspawn(id);
  }));
  return { all: all.length, bad: bad.sort() };
};

for (const size of [[1280, 800], [390, 844]]) {
  const alone = await launch({ size, places: ['desk'], query: 'mode=right&footsteps=0&fresh=1' });
  const pairs = await alone.game(tried);
  await alone.close();
  assert.deepEqual(pairs, { all: 14, bad: TRIED[size[0]] });
  console.log(`ok  ${size.join('x')} two tried out at once, of ${pairs.all} things: both can be pointed at${pairs.bad.length ? `, but not ${pairs.bad.join(', ')}` : ''}`);
  const [width] = size;
  const tag = width < 500 ? '-390x844' : '';
  const h = await launch({ size, query: 'mode=right&footsteps=0&fresh=1' });
  const g = h.game;
  try {
    await g(installOverlap);
    const s = await g(measure);
    console.log(`    ${size.join('x')} free squares: ${Object.entries(s).map(([id, { free, none }]) => `${id} ${free}${none.length ? ` (no room: ${none.join(', ')})` : ''}`).join('; ')}; not together on the desk: ${s.desk.pairs.join(', ') || 'none'}`);
    for (const [id, { none }] of Object.entries(s)) assert.deepEqual(none, NONE[width][id] ?? [], id);
    assert.deepEqual(s.desk.pairs, PAIRS[width]);
    console.log(`ok  ${size.join('x')} one of any other place finds room at each, two on the desk`);

    // The spoon at home.
    const home = await g(async (game) => {
      const it = game.objects.get('spoon');
      const before = [it.slot, it.flags.loaded, solid.faults()];
      await game.store.save();
      return before;
    });
    assert.deepEqual(home, [tag ? 'bowl.rim' : null, false, []]);
    await h.page.goto(`${new URL(h.page.url()).origin}/?paused=1&footsteps=0&mode=right`);
    await h.page.waitForFunction(() => window.__game?.ready);
    await g((game) => game.ready.then(() => null));
    await g(installOverlap);
    assert.equal(await g((game) => game.objects.get('spoon').slot), tag ? 'bowl.rim' : null, 'after a reload');
    await g(hands);
    if (tag) {
      const fed = await g((game) => {
        game.gotchii.setCare({ hunger: 0.8 });
        hand.tap('spoon');
        const out = [hand.held(), game.objects.get('spoon').flags.loaded];
        hand.tap('bowl');
        out.push(game.objects.get('spoon').flags.loaded);
        hand.tap(game.gotchii.mouthWorld().toArray());
        return [...out, game.gotchii.care.hunger < 0.7, game.objects.get('spoon').flags.loaded];
      });
      assert.deepEqual(fed, ['spoon', false, true, true, false], 'taken off the bowl it is empty, dipped it is full, and he eats from it');
      const away = await g(async (game) => {
        game.controls.drop('all');
        game.time.advance(1);
        game.reset.scene();
        game.time.advance(0.5);
        game.controls.setMode('right');
        hand.tap('spoon');
        hand.tap([0, 0, 13], 1);
        const lies = game.objects.get('spoon').spot && hand.held() === null;
        hand.tap('bowl');
        const took = hand.held();
        await hand.go('bed');
        hand.tap([0, 0, 10], 1.2);
        const bowl = [hand.held(), !!game.objects.get('bowl')?.spot, solid.faults()];
        await hand.go('desk');
        return { lies: !!lies, took, bowl, spoon: !!game.objects.get('spoon').spot, faults: solid.faults() };
      });
      assert.deepEqual(away, { lies: true, took: 'bowl', bowl: [null, true, []], spoon: true, faults: [] }, 'the bowl finds room on the bed; the spoon that was taken out stays on the desk');
      await g(() => hand.go('bed'));
      await h.shot('spare-bed-390x844');
      const back = await g(async (game) => {
        await hand.go('desk');
        game.reset.scene();
        game.time.advance(0.5);
        return [game.objects.get('spoon').slot, game.objects.get('spoon').flags.loaded, !!game.objects.get('bowl')];
      });
      assert.deepEqual(back, ['bowl.rim', false, true], 'the reset lays it across the bowl again');
    }

    // What was wetted and lies at home, never moved, is still wet after a reload.
    const wet = await g(async (game) => {
      game.reset.scene();
      const it = game.objects.get('sponge');
      game.link.control('set', 'Sponge is Wet, has Water 4.');
      const out = [it.moved];
      await game.store.save();
      return out;
    });
    await h.page.reload();
    await h.page.waitForFunction(() => window.__game?.ready);
    await g((game) => game.ready.then(() => null));
    assert.deepEqual([...wet, await g((game) => game.objects.get('sponge').flags.wet)], [false, true], 'wet after a reload');
    await g(installOverlap);
    await g(hands);
    await g((game) => (game.reset.scene(), game.time.advance(0.5)));

    // By hand: two on the desk.
    for (const pair of [['pillow', 'bed', 'controller', 'floor'], ['rabbit', 'bed', 'paper', 'floor'], ['bottle', 'bed', 'camera', 'mirror']]) {
      const s = await g(async (game, [a, from, b, other]) => {
        const out = [await hand.bring(a, from, 'desk', [-2, 0, 13]), await hand.bring(b, other, 'desk', [8, 0, 4])];
        return { out, both: !!game.objects.get(a)?.spot && !!game.objects.get(b)?.spot, faults: solid.faults() };
      }, pair);
      assert.deepEqual(s, { out: [[pair[0], null, true], [pair[2], null, true]], both: true, faults: [] }, pair.join());
      await h.shot(`spare-desk-${pair[0]}${tag}`);
      if (tag && pair[0] === 'pillow') {
        await g((game) => (game.pipeline.setRenderer('classic'), game.time.advance(0.1)));
        await h.shot(`spare-desk-classic${tag}`);
        await g((game) => (game.pipeline.setRenderer('stable'), game.time.advance(0.1)));
      }
      await g((game) => (game.reset.scene(), game.time.advance(0.5)));
    }
    // One on the bed and one on the sill, the largest that find room there.
    for (const [id, from, to, at] of [['towel', 'desk', 'bed', [0, 0, 10]], ...(tag ? [['pillow', 'bed', 'window', [-12, 0, 4]], ['bowl', 'desk', 'window', [-12, 0, 4]]] : [['sponge', 'desk', 'window', [-8, 0, 7]]])]) {
      const s = await g(async (game, [id, from, to, at]) => [...await hand.bring(id, from, to, at), solid.faults()], [id, from, to, at]);
      assert.deepEqual(s, [id, null, true, []], `${id} on the ${to}`);
      await h.shot(`spare-${to}-${id}${tag}`);
      await g((game) => (game.reset.scene(), game.time.advance(0.5)));
    }
    console.log(`ok  ${size.join('x')} put down by hand: two on the desk, one on the bed, one on the sill`);
  } catch (err) {
    h.errors.push(err.stack);
  } finally {
    await h.close();
  }
}
console.log('spare ok');
