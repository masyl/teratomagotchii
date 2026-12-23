#!/usr/bin/env bun
/**
 * Photos stuck on the wardrobe mirror (ARCHITECTURE §9.8, docs/SCENES.md 5.2), every package real, at both sizes: each place on the glass
 * takes one, right where it is and in the picture, and gives it back; nothing else points at the places; a photo there is drawn on; it stays over
 * a trip, a reload and both resets; both renderers. → shots/onglass-*.png
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { installOverlap } from './lib/overlap.mjs';

const passed = (what, note) => console.log(`ok  ${what}${note ? `  ${JSON.stringify(note)}` : ''}`);
const install = (game) => {
  const { debug, time, objects, controls } = game;
  const V = game.camera.position.constructor;
  const it = (id) => game.interactables.get(id);
  const log = [];
  for (const name of ['act', 'land', 'refuse', 'draw']) game.events.on(name, (e) => log.push({ name, ...e }));
  window.play = {
    log,
    it,
    glass: () => game.interactables.list().filter(({ id }) => id.startsWith('glass-')),
    at: (id) => it(id).pickCenter(new V()).toArray(),
    on: () => objects.list.filter((o) => o.slot?.startsWith('glass-')).map((o) => [o.id, o.slot]),
    said: (what) => log.filter((e) => e.what === what).length,
    clear() {
      controls.drop('all', { force: true });
      for (let i = 1; i <= 12; i++) objects.discard(`photo-${i}`);
    },
    fresh() {
      play.clear();
      controls.setMode('right');
      game.gotchii.reset();
      objects.reset();
      debug.moveTo([8, 0, 14]);
      time.advance(1.5);
      log.length = 0;
    },
    /** A photo taken by the camera itself, all there, on the trunk. */
    async photo() {
      const { takePicture } = await import('/src/render/snapshot.js');
      const lens = game.camera.clone();
      lens.position.set(0, 11, 20);
      lens.lookAt(0, 6, -6);
      lens.updateMatrixWorld();
      const picture = takePicture(game, { matrix: lens.matrixWorld, fov: 56, size: 32, hide: [it('camera').object3D] });
      const p = objects.produce('photo', { slot: 'camera.out', own: { picture, seen: 1 } });
      objects.setAside(p, { x: innerWidth < 500 ? 5 : 14, z: 12 });
      time.advance(1.5);
      return p.id;
    },
    click(x, y, settle = 1.2) {
      debug.pointer('move', x, y);
      time.advance(0.5);
      debug.pointer('down', x, y);
      time.advance(0.12);
      debug.pointer('up', x, y);
      time.advance(settle);
    },
    tap(target, settle) {
      const { x, y } = debug.screenOf(target);
      play.click(x, y, settle);
    },
    held: () => controls.holding('right')?.id ?? controls.holding('left')?.id ?? null,
    picked(target) {
      const { x, y } = debug.screenOf(target);
      return game.interactables.pick(game.pointer.ray((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), (t) => !t.heldBy.length)?.it.id ?? null;
    },
    async go(id) {
      const there = game.scenes.goTo(id, { fade: 0 });
      time.advance(0.1);
      await there;
      time.advance(0.5);
    },
  };
  return null;
};

async function suite(size) {
  const tag = size[0] < 500 ? '-390x844' : '';
  const h = await launch({ query: 'footsteps=0&mode=right&scene=mirror&vision=full&clock=2026-12-23T10:00', size });
  const g = h.game;
  const ready = async () => {
    await g(installOverlap);
    await g(install);
  };
  try {
    await ready();

    // --- With no photo in the hand the places are not there; with one, the nearest free place ---
    let s = await g(async (game) => {
      play.fresh();
      const places = play.glass().map(({ id }) => id);
      const points = places.map(play.at);
      window.points = points;
      const bar = Math.max(...[...document.querySelectorAll('[data-ui="place"], [data-ui="reset"], [data-ui="time"]')].map((b) => b.getBoundingClientRect().bottom));
      const out = { places, bar, seen: points.map((p) => game.debug.screenOf(p)), before: points.map(play.picked) };
      const empty = play.log.length;
      play.tap(points[3]);
      out.nothing = [play.held(), play.log.length - empty];
      const id = await play.photo();
      play.tap(id);
      out.held = play.held();
      out.with = points.map(play.picked);
      out.him = play.picked('gotchii');
      out.camera = play.picked('camera');
      return out;
    });
    assert.deepEqual([s.places.length, s.before, s.nothing, s.held, s.with, s.him, s.camera], [7, Array(7).fill(null), [null, 0], 'photo-1', s.places, 'gotchii', 'camera'], JSON.stringify(s));
    assert(s.seen.every(({ x, y }) => x > 20 && x < size[0] - 20 && y > s.bar + 10 && y < size[1] - 60), JSON.stringify(s));
    passed(`only a photo in the hand finds the places${tag}`);

    // --- Stuck, looked at closely, peeled off, at each place ---
    s = await g((game) => {
      const { debug, time } = game;
      const out = { slots: [], off: [], taken: [], over: [] };
      for (const p of window.points) {
        play.tap(p);
        const it = play.it('photo-1');
        out.slots.push(it.slot);
        const face = it.object3D.localToWorld(it.object3D.position.clone().set(0, 1, 0)).sub(it.object3D.position);
        out.off.push([it.object3D.position.distanceTo(play.it(it.slot.split('.')[0]).pickCenter(face.clone())), face.z]);
        out.over.push(game.slots.open(play.it('camera'), 'photo-1.over') || it.slots.over.open());
        out.faults = solid.faults();
        play.tap('photo-1');
        out.taken.push([play.held(), it.slot]);
      }
      Object.assign(out, { stick: play.said('stick'), peel: play.said('peel'), refused: play.log.filter((e) => e.name === 'refuse').length });
      debug.moveTo(window.points[1]);
      time.advance(1);
      return out;
    });
    await h.shot(`onglass-hold${tag}`);
    assert.deepEqual(s.slots, s.slots.map((_, i) => `glass-${i + 1}.photo`));
    assert(s.off.every(([d, z]) => d < 0.1 && z > 0.99) && s.over.every((o) => !o), JSON.stringify(s));
    assert.deepEqual([s.taken, s.stick, s.peel, s.refused, s.faults], [Array(7).fill(['photo-1', null]), 7, 7, 0, []], JSON.stringify(s));
    passed(`stuck and peeled off at each place${tag}`, { off: s.off.map(([d]) => +d.toFixed(3)) });

    // --- All of them, then no more: the next one goes on the trunk, never into the camera's or a stuck photo's slot ---
    s = await g(async (game) => {
      play.tap(window.points[0]);
      for (let i = 1; i < 7; i++) {
        const id = await play.photo();
        play.tap(id);
        play.tap(window.points[i]);
      }
      const id = await play.photo();
      play.tap(id);
      const spare = play.picked(window.points[1]);
      const middle = game.debug.screenOf([0, 26, -29]);
      play.click(middle.x, middle.y, 1.5);
      const out = { on: play.on(), id, spare, held: play.held(), spot: !!play.it(id).spot, slot: play.it(id).slot, faults: solid.faults() };
      game.objects.discard(id);
      game.debug.moveTo([innerWidth < 500 ? 9 : 20, 0, 16]);
      game.time.advance(1.5);
      return out;
    });
    assert.deepEqual([s.on.length, s.held, s.spot, s.slot, s.faults], [7, null, true, null, []], JSON.stringify(s));
    assert(/^photo-/.test(s.spare), s.spare);
    for (const renderer of ['stable', 'classic']) {
      await g((game, renderer) => (game.pipeline.setRenderer(renderer), game.time.advance(0.2)), renderer);
      await h.shot(`onglass-all-${renderer}${tag}`);
    }
    await g((game) => (game.pipeline.setRenderer('stable'), game.clock.setTime(22), game.vision.set?.('toma'), game.time.advance(0.5)));
    await h.shot(`onglass-night${tag}`);
    passed(`seven on the glass; an eighth goes on the trunk${tag}`, s.on);

    // --- The markers write on one that is stuck ---
    s = await g(async (game) => {
      await play.go('desk');
      const away = play.on().length;
      game.objects.spawn('markers');
      game.time.advance(0.5);
      play.tap('markers');
      const held = play.held();
      await play.go('mirror');
      const out = { away, held, back: play.on().length, carried: play.held() };
      const it = play.it('photo-3');
      const [a, b] = [-2.4, 2.4].map((x) => game.debug.screenOf(it.body.localToWorld(it.object3D.position.clone().set(x, 0.2, 2.9)).toArray()));
      game.debug.pointer('move', a.x, a.y);
      game.time.advance(0.6);
      game.debug.pointer('down', a.x, a.y);
      game.time.advance(0.3);
      for (let k = 1; k <= 30; k++) {
        game.debug.pointer('move', a.x + ((b.x - a.x) * k) / 30, a.y + ((b.y - a.y) * k) / 30);
        game.time.advance(1 / 60);
      }
      return Object.assign(out, { marks: [...(it.own.save().marks ?? '')].filter((c) => c !== '.').length, slot: it.slot });
    });
    await h.shot(`onglass-draw${tag}`);
    assert.deepEqual([s.away, s.held, s.back, s.carried, s.slot], [0, 'markers', 7, 'markers', 'glass-3.photo'], JSON.stringify(s));
    assert(s.marks > 15, JSON.stringify(s));
    passed(`written on while it hangs there${tag}`, s);

    // --- Kept: both resets, a reload there, a reload from the desk ---
    const all = async (what) => {
      const now = await g(() => ({ on: play.on(), own: JSON.stringify(play.it('photo-3')?.own.save()), off: solid.guestFaults() }));
      assert.deepEqual([now.on.length, now.own, now.off], [7, kept, []], `${what}: ${JSON.stringify(now.on)} ${now.off}`);
    };
    const kept = await g((game) => {
      game.debug.pointer('up', 0, 0);
      game.time.advance(0.3);
      game.controls.drop('all', { force: true });
      game.objects.unspawn('markers');
      game.time.advance(1);
      return JSON.stringify(play.it('photo-3').own.save());
    });
    const reload = async (query) => {
      await g((game) => (game.store.save(), null));
      await h.page.goto(`${new URL(h.page.url()).origin}/?paused=1&footsteps=0${query}`);
      await h.page.waitForFunction(() => window.__game?.ready);
      await g((game) => game.ready.then(() => null));
      await ready();
    };
    await g((game) => (game.gotchii.reset(), game.objects.reset(), game.time.advance(0.5)));
    await all('reset');
    await g((game) => (game.reset.scene(), game.time.advance(0.5)));
    await all('Reset › Scene');
    await reload('');
    await all('a reload');
    await g(() => play.go('desk'));
    await reload('');
    await g(() => play.go('mirror'));
    await all('a reload at the desk');
    s = await g((game) => ({ errors: game.debug.errors, camera: game.objects.get('camera').spot && true }));
    assert.deepEqual(s, { errors: [], camera: true });
    passed(`they stay over resets, trips and reloads${tag}`);
    await g(() => (play.clear(), null));
  } finally {
    await h.close();
  }
}

await suite([1280, 800]);
await suite([390, 844]);
console.log('onglass ok');
