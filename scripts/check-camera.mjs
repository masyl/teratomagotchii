#!/usr/bin/env bun
/**
 * The instant camera and its photos (ARCHITECTURE §9.8), tried on a desk that is the only place (at home it is in check-mirror.mjs), every package real, at both sizes: both hands, he is framed, the flash and his
 * blink, a photo that shows him as he is, how it develops, written on, thrown away, piled, and never lost.
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { installOverlap } from './lib/overlap.mjs';
import { withoutJar } from './lib/withoutJar.mjs';

const passed = (what, note) => console.log(`ok  ${what}${note ? `  ${JSON.stringify(note)}` : ''}`);
const install = async (game) => {
  const { debug, time, placement, objects } = game;
  const { pixelsOf } = await import('/src/render/snapshot.js');
  const it = (id) => game.interactables.get(id);
  const log = [];
  for (const name of ['act', 'felt', 'refuse', 'draw', 'land']) game.events.on(name, (e) => log.push({ name, ...e }));
  const PHOTOS = Array.from({ length: 12 }, (_, i) => `photo-${i + 1}`);
  window.play = {
    log,
    it,
    saw: (what) => log.filter((e) => e.what === what || e.how === what).length,
    /** Those on the desk or in the camera. */
    photos: () => PHOTOS.filter((id) => objects.list.some((o) => o.id === id)),
    clear() {
      game.controls.drop('all', { force: true });
      for (const id of PHOTOS) objects.discard(id);
    },
    fresh(care = {}, mode = 'right') {
      play.clear();
      game.controls.setMode(mode);
      game.scenes.setLamp(true);
      game.gotchii.reset();
      objects.spawn('camera');
      objects.reset();
      debug.moveTo([4, 0, 17]);
      time.advance(2);
      game.gotchii.setCare({ hunger: 0, dirt: 0, tangle: 0, fatigue: 0, wet: 0, ...care });
      time.advance(0.5);
      log.length = 0;
    },
    tap(target, settle = 1) {
      debug.moveTo(target);
      time.advance(0.35);
      const { x, y } = debug.screenOf(target);
      debug.pointer('down', x, y);
      time.advance(0.12);
      debug.pointer('up', x, y);
      time.advance(settle);
    },
    /** Held before him. */
    raise() {
      if (game.controls.holding('left')?.id !== 'camera') play.tap('camera', 0.4);
      debug.moveTo('gotchii');
      time.advance(1);
    },
    /** The camera down where there is room: beside its own place. */
    down() {
      play.tap(innerWidth < 500 ? [5, 0, 9] : [-19, 0, 6], 1.5);
    },
    lay(id, spot) {
      const o = it(id);
      o.slot = null;
      o.onRelease({ spot: placement.find(o, spot) });
      time.advance(1);
    },
    hands: () => game.state().controls.holding,
    button: () => document.querySelector('[data-ui=action]').textContent,
    picture: (id) => it(id).own.save().picture,
    /** Mean difference of two pictures, 0..255. */
    apart(a, b) {
      const [p, q] = [pixelsOf(a), pixelsOf(b)];
      return p.reduce((sum, c, i) => sum + Math.abs(c[0] - q[i][0]) + Math.abs(c[1] - q[i][1]) + Math.abs(c[2] - q[i][2]), 0) / (p.length * 3);
    },
    /** Mean colour of the middle of a picture. */
    middle(a) {
      const p = pixelsOf(a).filter((_, i) => i % 32 > 9 && i % 32 < 22 && i > 32 * 10 && i < 32 * 20);
      return [0, 1, 2].map((k) => Math.round(p.reduce((sum, c) => sum + c[k], 0) / p.length));
    },
  };
  return null;
};

async function suite(size) {
  const tag = size[0] < 500 ? '-390x844' : '';
  const h = await launch({ query: 'footsteps=0&mode=right', size, places: ['desk'] });
  const g = h.game;
  try {
    await g(withoutJar);
    await g(installOverlap);
    await g(install);

    // --- He is framed, with both hands ---
    let s = await g((game) => {
      play.fresh();
      const out = { faults: solid.faults() };
      play.raise();
      const { forced, holding } = game.state().controls;
      const [cam, him] = [play.it('camera').object3D.position, game.gotchii.center()];
      const lens = play.it('camera').body.localToWorld(cam.clone().set(0, 0, -100)).sub(cam).normalize();
      return Object.assign(out, { forced: forced?.mode, holding, button: play.button(), above: cam.y - him.y, before: cam.z - him.z, aims: lens.angleTo(him.clone().sub(cam)), quiet: play.log.length, heldBack: game.state().controls.heldBack });
    });
    await h.shot(`camera-frame${tag}`);
    assert.deepEqual([s.faults, s.forced, s.holding, s.button, s.quiet], [[], 'both', { left: 'camera', right: 'camera' }, 'Take the picture', 0], JSON.stringify(s));
    assert(s.above > 4 && s.before > 14 && s.aims < 0.12 && s.heldBack.right < 1, JSON.stringify(s));
    passed(`he is framed with both hands${tag}`, s);

    // --- The flash, his blink, the photo ---
    s = await g((game) => {
      const flash = game.world.getObjectByName('camera-flash');
      const out = { dark: flash.intensity };
      const { x, y } = game.debug.screenOf('gotchii');
      game.debug.pointer('down', x, y);
      for (let i = 0; i < 60 && !play.saw('shutter'); i++) game.time.advance(1 / 60);
      out.lit = flash.intensity;
      return out;
    });
    await h.shot(`camera-flash${tag}`);
    Object.assign(s, await g((game) => {
      game.time.advance(0.12);
      const { x, y } = game.debug.screenOf('gotchii');
      game.debug.pointer('up', x, y);
      return { blink: play.saw('dazzle'), photos: play.photos(), slot: play.it('photo-1').slot, seen: play.it('photo-1').own.save().seen };
    }));
    await h.shot(`camera-blink${tag}`);
    Object.assign(s, await g((game) => {
      game.time.advance(1.6);
      return { after: game.world.getObjectByName('camera-flash').intensity, out: play.it('photo-1').own.view().inside, motor: play.saw('eject'), only: play.saw('shutter') };
    }));
    await h.shot(`camera-out${tag}`);
    assert(s.dark === 0 && s.lit > 10 && s.after === 0, JSON.stringify(s));
    assert.deepEqual([s.blink, s.photos, s.slot, s.out, s.motor, s.only], [1, ['photo-1'], 'camera.out', 0, 1, 1], JSON.stringify(s));
    assert(s.seen < 0.1, JSON.stringify(s));
    passed(`a flash, he blinks, a photo comes out${tag}`, s);

    // --- It develops; taken out, shaken, laid down ---
    s = await g((game) => {
      game.time.advance(4);
      const out = { half: play.it('photo-1').own.save().seen };
      play.down();
      out.down = [play.hands().right, play.it('photo-1').slot, solid.faults()];
      play.tap('photo-1');
      Object.assign(out, { held: play.hands().right, button: play.button() });
      const before = play.it('photo-1').own.view().seen;
      game.controls.action();
      game.time.advance(0.1);
      out.shaken = play.it('photo-1').own.view().seen - before;
      return out;
    });
    await h.shot(`camera-shake${tag}`);
    assert(s.half > 0.25 && s.half < 0.6 && s.shaken > 0.13, JSON.stringify(s));
    assert.deepEqual([s.down, s.held, s.button], [[null, 'camera.out', []], 'photo-1', 'Shake it'], JSON.stringify(s));
    s = await g((game) => {
      game.time.advance(12);
      return { seen: play.it('photo-1').own.save().seen, button: play.button(), sheet: play.it('photo-1').drawable };
    });
    await h.shot(`camera-photo${tag}`);
    assert.deepEqual(s, { seen: 1, button: 'Throw it away', sheet: true });
    s = await g((game) => {
      play.tap(innerWidth < 500 ? [2, 0, 15] : [-4, 0, 13], 1.5);
      const out = { hands: play.hands().right, spot: play.it('photo-1').spot, faults: solid.faults() };
      play.tap('photo-1');
      out.taken = play.hands().right;
      play.tap(innerWidth < 500 ? [2, 0, 15] : [-4, 0, 13], 1.5);
      game.debug.moveTo([innerWidth < 500 ? 15 : 34, 0, 19]);
      game.time.advance(0.8);
      return out;
    });
    await h.shot(`camera-desk${tag}`);
    assert(!s.hands && s.taken === 'photo-1' && s.spot && !s.faults.length, JSON.stringify(s));
    passed(`it develops, is shaken and laid down${tag}`, s);

    // --- It shows him as he is ---
    s = await g((game) => {
      const shoot = (care, more) => {
        play.fresh(care);
        more?.();
        game.time.advance(1);
        play.raise();
        game.controls.action();
        game.time.advance(1.2);
        return play.picture('photo-1');
      };
      const clean = shoot({});
      const again = shoot({});
      const dirty = shoot({ dirt: 1 });
      const dazzled = play.saw('dazzle');
      const inside = shoot({}, () => { game.gotchii.flip(true); game.time.advance(3); });
      const blind = play.saw('dazzle');
      const dark = shoot({}, () => game.scenes.setLamp(false));
      const out = { same: play.apart(clean, again), dirty: play.apart(clean, dirty), inside: play.apart(clean, inside), middles: [clean, dirty, inside, dark].map(play.middle), dazzled, blind };
      // Side by side for the eye.
      const place = innerWidth < 500 ? [[-9, 14], [-1, 14], [7, 14], [15, 14]] : [[-12, 14], [-4, 14], [4, 14], [12, 14]];
      play.clear();
      [clean, dirty, inside, dark].forEach((picture, i) => {
        const o = game.objects.produce('photo', { slot: 'camera.out', own: { picture, seen: 1 } });
        play.lay(o.id, { x: place[i][0], z: place[i][1], yaw: 0 });
      });
      game.debug.moveTo([innerWidth < 500 ? 15 : 36, 0, 21]);
      game.time.advance(1);
      return out;
    });
    await h.shot(`camera-pictures${tag}`);
    assert(s.same < 9 && s.dirty > s.same * 1.7 && s.inside > s.same * 1.7, JSON.stringify(s));
    assert(s.middles.every((c) => c[0] > 60), JSON.stringify(s)); // the flash lights him in the dark too
    assert.deepEqual([s.dazzled, s.blind], [1, 0], JSON.stringify(s));
    passed(`the picture is him, as he is${tag}`, s);

    // --- Written on, saved, kept by both resets ---
    s = await g((game) => {
      play.fresh();
      play.raise();
      game.controls.action();
      game.time.advance(16);
      play.down();
      game.objects.spawn('markers');
      play.it('towel').onRelease({ spot: { slot: 'basin.edge' } });
      play.it('photo-1').slot = null;
      play.lay('photo-1', innerWidth < 500 ? { x: -10, z: 9, yaw: 0 } : { x: -4, z: 13, yaw: 0 });
      play.tap('markers');
      const { x, z } = play.it('photo-1').spot;
      const at = [[-2.5, 2.9], [2, 2.9]].map(([dx, dz]) => game.debug.screenOf([x + dx, 0.3, z + dz]));
      game.debug.pointer('move', at[0].x, at[0].y);
      game.time.advance(0.6);
      game.debug.pointer('down', at[0].x, at[0].y);
      game.time.advance(0.25);
      for (let k = 1; k <= 30; k++) {
        game.debug.pointer('move', at[0].x + ((at[1].x - at[0].x) * k) / 30, at[0].y);
        game.time.advance(1 / 60);
      }
      game.debug.pointer('up', 0, 0);
      game.time.advance(0.3);
      const own = play.it('photo-1').own.save();
      window.kept = own;
      const out = { held: play.hands().right, marks: [...(own.marks ?? '')].filter((c) => c === '0').length, events: play.log.filter((e) => e.name === 'draw' && e.on === 'photo-1').length };
      game.objects.unspawn('markers');
      game.debug.moveTo([innerWidth < 500 ? 15 : 34, 0, 19]);
      game.time.advance(0.8);
      return out;
    });
    await h.shot(`camera-written${tag}`);
    assert(s.held === 'markers' && s.marks > 20 && s.marks < 160 && s.events > 5, JSON.stringify(s));
    const kept = await g(() => window.kept);
    s = await g((game) => {
      const spot = { ...play.it('photo-1').spot };
      game.gotchii.reset();
      game.objects.reset();
      game.time.advance(1);
      return { spot, now: { ...play.it('photo-1').spot }, own: play.it('photo-1').own.save(), camera: play.it('camera').spot, faults: solid.faults() };
    });
    assert.deepEqual([s.own, s.faults], [kept, []]);
    // On an upright screen the towel wants its place back.
    assert(Number.isFinite(s.now.x) && (tag || (s.now.x === s.spot.x && s.now.z === s.spot.z)), JSON.stringify([s.now, s.spot]));
    const reload = async () => {
      await g((game) => (game.store.save(), null));
      await h.page.reload();
      await h.page.waitForFunction(() => window.__game?.ready);
      await g((game) => game.ready.then(() => null));
      await g(withoutJar);
      if (size[0] < 500) await g((game) => game.store.restore()); // as it was kept, without the jar in between
      await g(installOverlap);
      await g(install);
    };
    await reload();
    s = await g((game) => ({ own: play.it('photo-1')?.own.save(), spot: { ...play.it('photo-1')?.spot }, camera: !!play.it('camera') }));
    assert.deepEqual([s.own, s.camera], [kept, true]);
    // One in the camera, still coming, across a reload.
    s = await g((game) => {
      play.raise();
      game.controls.action();
      game.time.advance(3);
      game.controls.drop('all', { force: true });
      game.time.advance(1.5);
      return { slot: play.it('photo-2').slot, seen: play.it('photo-2').own.save().seen };
    });
    await reload();
    const now = await g(() => ({ slot: play.it('photo-2')?.slot, seen: play.it('photo-2')?.own.save().seen }));
    assert.deepEqual([s.slot, now.slot], ['camera.out', 'camera.out'], JSON.stringify([s, now]));
    assert(s.seen < 0.5 && Math.abs(now.seen - s.seen) < 0.05, JSON.stringify([s, now]));
    passed(`written on; saved, and kept by both resets${tag}`, { marks: kept.marks.length, now });

    // --- Thrown away: only when it is said twice ---
    s = await g((game) => {
      play.lay('camera', innerWidth < 500 ? { x: 10, z: 13, yaw: 0 } : { x: -19, z: 6, yaw: 0 });
      const out = {};
      play.tap('photo-1');
      out.held = play.hands().right;
      game.controls.action();
      game.time.advance(0.2);
      out.sure = play.button();
      out.still = play.photos().length;
      game.time.advance(3.2);
      out.again = play.button();
      game.controls.action();
      game.controls.action();
      game.time.advance(0.5);
      return { ...out, left: play.photos(), hands: play.hands().right, tear: play.saw('tear') };
    });
    assert.deepEqual(s, { held: 'photo-1', sure: 'Really? It is gone for good', still: 2, again: 'Throw it away', left: ['photo-2'], hands: null, tear: 1 });
    passed(`thrown away${tag}`);

    // --- Twelve, in a pile; then no film ---
    s = await g((game) => {
      play.fresh();
      play.raise();
      const slow = [];
      for (let i = 0; i < 12; i++) {
        const t = performance.now();
        game.controls.action();
        game.time.advance(0.8);
        slow.push(Math.round(performance.now() - t));
        game.time.advance(1.4);
      }
      const out = { slow, photos: play.photos().length, shots: play.saw('shutter'), empty: play.saw('empty'), button: play.button() };
      game.controls.action();
      game.time.advance(1);
      Object.assign(out, { photos13: play.photos().length, empty13: play.saw('empty') });
      return out;
    });
    await h.shot(`camera-no-film${tag}`);
    Object.assign(s, await g((game) => {
      play.down();
      const pile = play.photos().filter((id) => /over$/.test(play.it(id).slot ?? '')).length;
      const base = play.photos().find((id) => play.it(id).spot);
      const out = { pile, base, faults: solid.faults(), size: JSON.stringify(game.objects.list.map((o) => o.own.save?.())).length };
      game.debug.moveTo(base);
      game.time.advance(0.6);
      return out;
    }));
    await h.shot(`camera-pile${tag}`);
    assert.deepEqual([s.photos, s.shots, s.empty, s.button, s.photos13, s.empty13, s.pile, s.faults], [12, 12, 0, 'No film left: throw a photo away', 12, 1, 10, []], JSON.stringify(s));
    // The one on top comes first.
    Object.assign(s, await g((game) => {
      const under = play.photos().map((id) => play.it(id).slot?.split('.')[0]);
      const top = play.photos().find((id) => /over$/.test(play.it(id).slot ?? '') && !under.includes(id));
      play.tap(top);
      const out = { top, held: play.hands().right };
      game.time.advance(14);
      game.controls.action();
      game.controls.action();
      game.time.advance(0.5);
      return { ...out, left: play.photos().length, film: game.objects.stock('photo').length };
    }));
    assert.deepEqual([s.held, s.left, s.film], [s.top, 11, 1], JSON.stringify(s));
    passed(`twelve in a pile, and no film${tag}`, s);

    // --- Never lost: a full desk, a reload, the camera taken away ---
    s = await g((game) => {
      const out = { before: play.photos().length };
      const all = game.objects.toTry.map((o) => o.id ?? o);
      for (const id of all) game.objects.spawn(id);
      game.time.advance(1);
      game.objects.reset();
      game.time.advance(1);
      out.full = play.photos().length;
      out.stock = game.objects.stock('photo').length;
      out.faults = solid.faults();
      game.objects.unspawn('camera');
      game.time.advance(1);
      out.noCamera = game.objects.stock('photo').length;
      return out;
    });
    await h.shot(`camera-full-desk${tag}`);
    await reload();
    s.reloaded = await g((game) => {
      for (const { id } of [...game.objects.toTry]) game.objects.unspawn(id);
      game.objects.reset();
      game.time.advance(1);
      return play.photos().length;
    });
    assert.deepEqual([s.before, s.stock, s.noCamera, s.faults, s.reloaded], [11, 1, 1, [], 11], JSON.stringify(s));
    passed(`none is lost${tag}`, s);
  } finally {
    await h.close();
  }
}

await suite([1280, 800]);
await suite([390, 844]);

// With several places (lib/places.js): photos wait where they were left, and one taken elsewhere stays there.
const h = await launch({ query: 'footsteps=0&mode=right', places: true });
try {
  await h.game(install);
  const s = await h.game(async (game) => {
    play.fresh();
    play.raise();
    for (let i = 0; i < 2; i++) {
      game.controls.action();
      game.time.advance(3);
    }
    play.down();
    const kept = play.photos().map(play.picture);
    const go = async (id) => {
      const there = game.scenes.goTo(id, { fade: 0 });
      game.time.advance(0.1);
      await there;
      game.time.advance(1);
    };
    // Away in the middle of a flash: the light goes with the camera.
    const flash = game.world.getObjectByName('camera-flash');
    game.objects.spawn('camera');
    flash.intensity = 5;
    await go('bed');
    const out = { away: play.photos(), film: game.objects.stock('photo').length, dark: flash.intensity };
    await go('desk');
    return { ...out, back: play.photos(), slot: play.it('photo-2').slot, same: play.photos().map(play.picture).every((p, i) => p === kept[i]), errors: game.debug.errors };
  });
  assert.deepEqual(s, { away: [], film: 10, dark: 0, back: ['photo-1', 'photo-2'], slot: 'camera.out', same: true, errors: [] });
  passed('they wait where they were left');
} finally {
  await h.close();
}
console.log('camera ok');
