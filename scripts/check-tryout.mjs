#!/usr/bin/env bun
/**
 * Objects whose own place is not built yet, tried on the desk (ARCHITECTURE §9.5): `spawn=…`, the list in the debug panel, no room,
 * the saved game, both resets. Every package real, at both sizes.
 *
 * It runs with two stand-ins beside the objects of the bed, made of the builders of the desk's objects;
 * then with a long list of them, for the panel.
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { installOverlap } from './lib/overlap.mjs';

const passed = (what, note) => console.log(`ok  ${what}${note ? `  ${JSON.stringify(note)}` : ''}`);
const DESK = ['sponge', 'basin', 'towel', 'brush', 'spoon', 'bowl', 'jar'];
const ui = (name) => `[data-ui="${name}"]`;
/** As many more as make a list longer than it will get. */
const LONG = 14;
const standIns = (many) => `
import { buildSponge as sponge, buildTowel as towel } from './builders.js';
const NAMES = ['camera', 'controller-2', 'bottle', 'ball', 'plate'];
const thing = (id, build, desk, name = 'towel') => ({
  id, nameKey: 'object.' + name, category: 'comfort', home: 'attic', desk, build,
  grab: { hands: 'one', pose: { one: 'grip' }, hold: { one: { offset: [-3, 3, -4], rotation: [90, 0, 0] } } },
  pickRadius: 5, rest: 2.2, footprint: { half: [5.6, 3.6] }, tip: null, tipRadius: 0, needs: null, takes: null, gives: null, use: null,
});
BED_DEFS.push(thing('one', sponge, { x: 0, z: 11 }), thing('two', towel, { x: 14, z: 0 }),
  ...Array.from({ length: ${many} }, (_, i) => thing('more-' + i, sponge, { x: 0, z: 0 }, NAMES[i % NAMES.length])));
`;

async function suite(size) {
  const tag = size.join('x');
  const suffix = size[0] < 500 ? `-${tag}` : '';
  const h = await launch({ query: 'footsteps=0', size });
  const open = async (query = '') => {
    await h.page.goto(`${new URL(h.page.url()).origin}/?paused=1&footsteps=0${query}`);
    await h.page.waitForFunction(() => window.__game?.ready);
    await h.game((game) => game.ready.then(() => null));
    await h.game(installOverlap);
  };
  const read = () => h.game((game) => ({
    here: game.objects.list.map((it) => it.id),
    toTry: Object.fromEntries(game.objects.toTry.map(({ id, here }) => [id, here])),
    things: game.interactables.list().filter((it) => it.kind === 'object').length,
    at: Object.fromEntries(game.objects.list.map((it) => [it.id, it.spot && [it.spot.x, it.spot.z].map((v) => +v.toFixed(2))])),
    faults: solid.faults(),
  }));
  /** A click, and the frame in which the panel shows what it did. */
  const click = async (id) => {
    await h.page.click(ui(id));
    await h.page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  };
  try {
    let many = 0;
    await h.page.route('**/src/objects/bed.js*', async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, body: (await response.text()) + standIns(many) });
    });
    await open('&fresh=1');
    let s = await read();
    const [a, b] = Object.keys(s.toTry);
    assert.deepEqual([s.here, s.things, Object.values(s.toTry).some(Boolean)], [DESK, DESK.length, false], JSON.stringify(s));
    passed(`${tag}: at the start none of them is there`, Object.keys(s.toTry));

    // From the address.
    await open(`&spawn=${a}`);
    s = await read();
    assert.deepEqual([s.here, s.toTry[a], s.toTry[b], s.faults], [[...DESK, a], true, false, []], JSON.stringify(s));
    const first = s.at[a];
    const seen = await h.game((game, a) => {
      const { x, y } = game.debug.screenOf(a);
      return { x: x / innerWidth, y: y / innerHeight, hit: game.interactables.pick(game.pointer.ray((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2))?.it.id };
    }, a);
    assert(seen.x > 0 && seen.x < 1 && seen.y > 0 && seen.y < 1, JSON.stringify(seen));
    assert.equal(seen.hit, a);
    await h.shot(`tryout-address${suffix}`);
    passed(`${tag}: spawn=${a} puts it on free squares, in view`, first);

    // From the debug panel, on and off, without keeping the focus.
    await h.page.keyboard.press('h');
    await click(`spawn-${b}`);
    s = await read();
    assert.deepEqual([s.here, s.faults, await h.page.getAttribute(ui(`spawn-${b}`), 'aria-pressed')], [[...DESK, a, b], [], 'true'], JSON.stringify(s));
    assert.equal(await h.game(() => document.activeElement === document.body), true);
    await h.shot(`tryout-panel${suffix}`);
    await click(`spawn-${a}`);
    s = await read();
    assert.deepEqual([s.here, s.things, await h.page.getAttribute(ui(`spawn-${a}`), 'aria-pressed')], [[...DESK, b], DESK.length + 1, 'false']);
    await click(`spawn-${a}`);
    await h.page.keyboard.press('h');
    passed(`${tag}: the debug panel puts them there and takes them away`);

    // Kept over a reload, also without the address; moved, then both resets.
    await h.game(async (game, a) => {
      const it = game.objects.get(a);
      const [x, , z] = game.scenes.current.spawns.towel;
      const towel = game.objects.get('towel');
      const near = { ...it.spot };
      it.spot = null; // out of the way
      towel.onRelease({ spot: game.placement.find(towel, near) });
      it.onRelease({ spot: game.placement.find(it, { x, z, yaw: 0 }) });
      game.time.advance(1);
      await game.store.save();
    }, a);
    const before = await read();
    await open();
    s = await read();
    assert.deepEqual([s.here, s.at, s.faults], [[...DESK, a, b], before.at, []]);
    await h.game((game) => game.reset.scene());
    s = await read();
    assert.deepEqual([s.here, s.faults], [[...DESK, a, b], []]);
    const homes = await h.game((game, ids) => Math.max(...ids.map((id) => { const seat = game.scenes.current.seats[id]; if (seat) return game.objects.get(id).slot === seat ? 0 : 99; const [x, , z] = game.scenes.current.spawns[id]; const p = game.objects.get(id).object3D.position; return Math.hypot(p.x - x, p.z - z); })), DESK);
    assert(homes < 0.01, `the desk's own things are back: ${homes}`);
    await h.game((game) => (game.reset.gotchii(), game.time.advance(1)));
    s = await read();
    assert.deepEqual([s.here.length, s.faults], [9, []]);
    passed(`${tag}: a reload keeps them where they were left; both resets keep them there`);

    // Held while it is taken away; an unknown one; no room.
    const odd = await h.game((game, a) => {
      const it = game.objects.get(a);
      const { x, y } = game.debug.screenOf(a);
      game.debug.pointer('move', x, y);
      game.time.advance(0.5);
      game.debug.click(a);
      game.time.advance(0.5);
      const held = [...it.heldBy];
      game.objects.unspawn(a);
      game.time.advance(0.5);
      const gone = [game.controls.holding('right'), game.objects.get(a) ?? null, game.controls.forced];
      const unknown = [game.objects.spawn('nothing'), game.objects.spawn('sponge')];
      game.objects.unspawn('sponge');
      game.interactables.add({ id: 'block', kind: 'fixture', footprint: { half: [60, 60] }, object3D: game.scenes.current.group, pickRadius: 0, pickCenter: (t) => t.set(0, -500, 0), grab: null, touch: null });
      const full = game.objects.spawn(a);
      return { held, gone, unknown, full, sponge: !!game.objects.get('sponge') };
    }, a);
    assert(odd.held.length > 0, JSON.stringify(odd));
    assert.deepEqual([odd.gone, odd.unknown, odd.full, odd.sponge], [[null, null, null], [false, false], false, true], JSON.stringify(odd));
    await h.page.keyboard.press('h');
    await click(`spawn-${a}`);
    assert.match(await h.page.locator(ui('debug')).innerText(), /No room left/);
    await h.game((game) => game.interactables.remove('block'));
    await click(`spawn-${a}`);
    assert.doesNotMatch(await h.page.locator(ui('debug')).innerText(), /No room left/);
    await h.page.keyboard.press('h');
    passed(`${tag}: taken away out of the hand; an unknown name and a full desk do nothing`);

    // A long list stays inside the panel, in both languages: every button whole, none over another, nothing to scroll sideways.
    many = LONG;
    for (const lang of ['en', 'fr']) {
      await open(`&fresh=1&lang=${lang}&hud=1`);
      await h.page.locator(ui('spawn-one')).scrollIntoViewIfNeeded();
      await h.shot(`tryout-long-${lang}${suffix}`);
      const row = await h.page.evaluate(() => {
        const box = (el) => el.getBoundingClientRect();
        const scroll = document.querySelector('[data-ui="debug"] .scroll');
        const { paddingLeft, paddingRight } = getComputedStyle(scroll);
        const [left, right] = [box(scroll).left + parseFloat(paddingLeft), box(scroll).left + scroll.clientWidth - parseFloat(paddingRight)];
        const buttons = [...scroll.querySelectorAll('[data-ui^="spawn-"]')];
        const boxes = buttons.map(box);
        return {
          count: buttons.length,
          out: buttons.filter((el, i) => boxes[i].left < left - 0.5 || boxes[i].right > right + 0.5 || el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent),
          over: boxes.some((a, i) => boxes.some((b, k) => k > i && a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5)),
          sideways: scroll.scrollWidth > scroll.clientWidth,
        };
      });
      assert(row.count >= LONG + 2, JSON.stringify(row));
      assert.deepEqual([row.out, row.over, row.sideways], [[], false, false], JSON.stringify(row));
    }
    passed(`${tag}: a long list stays inside the panel`);
  } catch (err) {
    h.errors.push(err.stack);
  } finally {
    await h.close();
  }
}

await suite([1280, 800]);
await suite([390, 844]);
console.log('tryout ok');
