#!/usr/bin/env bun
/**
 * The care objects against the stub Gotchii and stub controls: pick up, drop, dip, use, reset, and
 * the shots objects-*.png. `bun scripts/check-objects.mjs`
 *
 * `bun scripts/check-objects.mjs --controls` instead plays every tool with the pointer alone, as a
 * player does, on the real controls (still the stub Gotchii): shots objects-play-*.png.
 */
import assert from 'node:assert/strict';
import pinching from '../src/poses/pinching.js';
import { launch } from './lib/harness.mjs';

const IDS = ['sponge', 'basin', 'towel', 'brush', 'spoon', 'bowl'];
const ONE_HAND = ['sponge', 'towel', 'brush', 'spoon', 'bowl'];

const PLAY = process.argv.includes('--controls');
const h = await launch({ only: PLAY ? ['objects', 'controls'] : ['objects'] });
const passed = (what) => console.log(`ok  ${what}`);

/** Helpers that live in the page as `game.check`. */
await h.game((game) => {
  const Vector3 = game.camera.position.constructor;
  const v = (p) => new Vector3(...p);
  const { controls, objects, gotchii, time } = game;
  const aims = { left: null, right: null };
  const away = { left: [-70, -20, 40], right: [70, -20, 40] };
  const script = (side) => controls.setSource(side, controls.sources.script(() => ({ active: true, point: v(aims[side] ?? away[side]) })));
  const careEvents = [];
  game.events.on('care', (e) => careEvents.push(e));

  const check = {
    careEvents,
    v,
    sideOf: (id) => objects.get(id).heldBy[0],
    /** Everything down and home, the hands out of the picture, Gotchii in need and not ageing. */
    fresh() {
      controls.drop('all');
      objects.reset();
      gotchii.flip(false);
      gotchii.timeScale = 0;
      gotchii.setCare({ hunger: 0.8, dirt: 0.8, tangle: 0.8, fatigue: 0, wet: 0 });
      careEvents.length = 0;
      check.away();
    },
    away() {
      for (const side of ['left', 'right']) {
        aims[side] = null;
        script(side);
        game.hands[side].setJoints(null);
        game.hands[side].setFacing(null);
      }
      time.advance(1);
    },
    /** A pointer click on it, then the hand that took it follows this script, the other is away. */
    take(id) {
      for (const side of ['left', 'right']) controls.setSource(side, null);
      time.advance(0.5);
      game.debug.click(id);
      const side = check.sideOf(id);
      if (!side) throw new Error(`${id} was not picked up`);
      for (const s of ['left', 'right']) script(s);
      aims[side] = [side === 'left' ? -9 : 9, 14, 10];
      time.advance(0.8);
      return side;
    },
    /** Moves the hand so that the object's working point comes to `target`. */
    tipTo(id, target, seconds = 0.5) {
      const side = check.sideOf(id);
      for (let i = 0; i < 3; i++) {
        const palm = game.hands[side].markerWorld('palm_center');
        const tip = objects.get(id).tipWorld();
        aims[side] = v(target).sub(tip).add(palm).toArray();
        time.advance(seconds / 3);
      }
      return objects.get(id).tipWorld().distanceTo(v(target));
    },
    /** Rubs the tip around `target` along `axis` for some seconds. */
    rub(id, target, axis = 'x', seconds = 1) {
      check.tipTo(id, target);
      const side = check.sideOf(id);
      const from = v(aims[side]);
      for (let t = 0; t < seconds; t += 0.05) {
        const p = from.clone();
        p[axis] += 3 * Math.sin(t * 12);
        aims[side] = p.toArray();
        time.advance(0.05);
      }
      check.tipTo(id, target);
    },
    care: () => ({ ...gotchii.care, wet: gotchii.wet }),
    /** What the grab system does for a two-hand hold. */
    holdTwo(id, position, { spread = 1, seconds = 0.5 } = {}) {
      const it = objects.get(id);
      if (!it.heldBy.length) {
        it.heldBy.push('left', 'right');
        it.onGrab?.({ sides: ['left', 'right'] });
      }
      for (const side of ['left', 'right']) {
        const sign = side === 'left' ? -1 : 1;
        const hand = game.hands[side];
        aims[side] = [position[0] + (sign * it.grab.width * spread) / 2, position[1], position[2]];
        hand.setFacing([-40, 0, 70]); // the palms toward each other
      }
      for (let t = 0; t < seconds; t += 0.05) {
        it.object3D.position.fromArray(position);
        it.object3D.quaternion.identity();
        it.onHeld?.({ dt: 0.05, sides: ['left', 'right'], squeeze: 0, spread });
        time.advance(0.05);
      }
    },
    letGo(id) {
      const it = objects.get(id);
      it.heldBy.length = 0;
      it.onRelease?.({ sides: ['left', 'right'], velocity: v([0, 0, 0]) });
    },
  };
  game.check = check;
});

const near = (a, b, tolerance = 0.05) => a.every((n, i) => Math.abs(n - b[i]) <= tolerance);
const positions = () => h.game((game) => Object.fromEntries(game.state().objects.map((o) => [o.id, o.position])));
const flagsOf = (id) => h.game((game, id) => game.objects.get(id).flags, id);

/** Checks that a dropped object lies on the table, upright, its footprint inside the bounds. */
async function assertLies(id) {
  const r = await h.game((game, id) => {
    const it = game.objects.get(id);
    const box = { minX: Infinity, maxX: -Infinity, minY: Infinity, minZ: Infinity, maxZ: -Infinity };
    it.object3D.updateMatrixWorld(true);
    it.object3D.traverseVisible((o) => {
      const p = o.geometry?.attributes.position;
      for (let i = 0; i < (p?.count ?? 0); i++) {
        const q = game.check.v([p.getX(i), p.getY(i), p.getZ(i)]).applyMatrix4(o.matrixWorld);
        box.minX = Math.min(box.minX, q.x);
        box.maxX = Math.max(box.maxX, q.x);
        box.minY = Math.min(box.minY, q.y);
        box.minZ = Math.min(box.minZ, q.z);
        box.maxZ = Math.max(box.maxZ, q.z);
      }
    });
    const up = game.check.v([0, 1, 0]).applyQuaternion(it.object3D.quaternion).y;
    return { box, up, heldBy: it.heldBy.length, bounds: game.scenes.current.bounds };
  }, id);
  assert.equal(r.heldBy, 0);
  assert.ok(r.up > 0.999, `${id} is upright (${r.up})`);
  assert.ok(Math.abs(r.box.minY) < 0.6, `${id} touches the table: lowest point ${r.box.minY}`);
  const { box, bounds } = r;
  const slack = 0.8;
  assert.ok(
    box.minX > bounds.minX - slack && box.maxX < bounds.maxX + slack && box.minZ > bounds.minZ - slack && box.maxZ < bounds.maxZ + slack,
    `${id} inside the bounds: ${JSON.stringify(box)}`,
  );
}

/** Every tool with the pointer alone, on the real controls. */
async function play() {
  for (const id of ['sponge', 'towel', 'brush', 'spoon', 'bowl', 'basin']) {
    const events = await h.game((game, id) => {
      const { debug, controls, objects, gotchii, time } = game;
      const run = (seconds) => time.advance(seconds);
      const press = (target) => {
        const { x, y } = debug.screenOf(target);
        debug.pointer('move', x, y);
        run(0.4);
        debug.pointer('down', x, y);
        run(0.5);
        debug.pointer('up', x, y);
        run(0.3);
      };
      game.check.fresh();
      gotchii.setCare({ wet: 0.8 });
      for (const side of ['left', 'right']) controls.setSource(side, null);
      controls.setMode('right');
      const it = objects.get(id);
      press(id);
      if (!it.heldBy.length) throw new Error(`${id} was not picked up`);
      const at = debug.screenOf('gotchii');
      debug.pointer('move', at.x + 190, at.y + 60);
      run(0.6);
      if (!it.def.use) return null;
      const { takes } = it.def;
      if (takes) {
        debug.moveTo(takes.from);
        run(0.6);
        if (it.flags[takes.flag]) throw new Error(`${id}: hovering over the ${takes.from} already dips it`);
        press(takes.from);
        if (!it.flags[takes.flag]) throw new Error(`${id}: a press on the ${takes.from} does not dip it`);
        debug.pointer('move', at.x + 190, at.y + 60);
        run(0.6);
      }
      return true;
    }, id);
    await h.shot(`objects-play-${id}`);
    if (!events) continue;
    const used = await h.game((game, id) => {
      const { debug, gotchii, time, check } = game;
      const target = { spoon: gotchii.mouthWorld(), brush: gotchii.center().add(check.v([0, 6, 2])) }[id] ?? gotchii.center();
      const at = debug.screenOf(target);
      // The closest the tip comes to the mouth: what use.reach has to tell apart.
      let closest;
      const wiggle = (seconds) => {
        closest = Infinity;
        for (let t = 0; t < seconds; t += 0.05) {
          debug.pointer('move', at.x + 40 * Math.sin(t * 9), at.y);
          time.advance(0.05);
          closest = Math.min(closest, game.objects.get(id).tipWorld().distanceTo(gotchii.mouthWorld()));
        }
        return Math.round(closest * 100) / 100;
      };
      debug.pointer('move', at.x, at.y);
      time.advance(0.5);
      check.careEvents.length = 0;
      const hoverGap = wiggle(1);
      const hovering = check.careEvents.length;
      debug.pointer('down', at.x, at.y);
      const pressGap = wiggle(1.5);
      return { ...(id === 'spoon' && { hoverGap, pressGap }), hovering, pressing: check.careEvents.length - hovering, care: check.care() };
    }, id);
    await h.shot(`objects-play-${id}-use`);
    await h.game((game) => {
      game.debug.pointer('up');
      game.time.advance(0.2);
    });
    console.log(`    ${id}: ${JSON.stringify(used)}`);
    assert.ok(used.pressing > 0, `${id} works with the pointer alone`);
  }
  passed('every tool works with the pointer alone, on the real controls');

  // Either hands: one in a one-hand mode (above), two in 'both' mode.
  for (const id of ['towel', 'bowl']) {
    const sides = await h.game((game, id) => {
      const { debug, controls, objects, time } = game;
      game.check.fresh();
      for (const side of ['left', 'right']) controls.setSource(side, null);
      controls.setMode('both');
      debug.moveTo(id);
      time.advance(0.5);
      debug.click(id);
      time.advance(0.5);
      debug.pointer('move', 640, 520);
      time.advance(0.6);
      return [...objects.get(id).heldBy];
    }, id);
    await h.shot(`objects-play-${id}-two`);
    if (id === 'towel') {
      // Reported, not asserted: how a pair of hands brings a thing to Gotchii is the controls' business.
      const events = await h.game((game) => {
        const { debug, time, check } = game;
        const at = debug.screenOf('gotchii');
        const count = () => {
          check.careEvents.length = 0;
          for (let t = 0; t < 1.5; t += 0.05) {
            debug.pointer('move', at.x + 40 * Math.sin(t * 9), at.y);
            time.advance(0.05);
          }
          return check.careEvents.length;
        };
        debug.pointer('move', at.x, at.y);
        time.advance(0.5);
        const hovering = count();
        debug.pointer('down', at.x, at.y);
        const pressing = count();
        const distance = game.objects.get('towel').tipWorld().distanceTo(game.gotchii.center());
        debug.pointer('up');
        return { hovering, pressing, distance };
      });
      console.log(`    towel in two hands over him: ${JSON.stringify(events)}`);
    }
    assert.deepEqual(sides.sort(), ['left', 'right'], `${id} in two hands`);
  }
  passed('towel and bowl are taken with two hands in the both mode');
}

async function check() {
  // The table.
  await h.game((game) => game.check.fresh());
  const spawns = await positions();
  assert.deepEqual(Object.keys(spawns), [...IDS, 'jar']);
  for (const id of IDS) await assertLies(id);
  await h.shot('objects-table');
  passed('six objects on their spawns');

  // Pick up, look, drop: in the middle, then past the table's edge.
  for (const id of ONE_HAND) {
    await h.game((game) => game.check.fresh());
    await h.game((game, id) => game.check.take(id), id);
    await h.shot(`objects-held-${id}`);
    for (const to of [[-14, 18, 4], [60, 20, -50]]) {
      await h.game((game, { id, to }) => {
        game.check.fresh();
        game.check.take(id);
        game.check.tipTo(id, to, 1);
        const it = game.objects.get(id);
        if (it.object3D.position.y < 8) throw new Error(`${id} was not carried`);
        game.controls.drop('all');
        game.check.away();
      }, { id, to });
      await assertLies(id);
    }
  }
  passed('one-hand objects are picked up, carried and dropped on the table, inside the bounds');

  for (const id of ['basin', 'towel', 'bowl']) {
    await h.game((game, id) => {
      game.check.fresh();
      game.check.holdTwo(id, [0, 14, 12]);
    }, id);
    await h.shot(`objects-two-hands-${id}`);
    await h.game((game, id) => {
      game.check.letGo(id);
      game.check.away();
    }, id);
    await assertLies(id);
  }
  const refused = await h.game((game) => {
    const refusals = [];
    const off = game.events.on('refuse', (e) => refusals.push(e.id));
    game.check.fresh();
    game.controls.setSource('right', null);
    game.debug.click('basin');
    off();
    return [refusals, game.check.sideOf('basin') ?? null];
  });
  assert.deepEqual(refused, [['basin'], null]);
  passed('basin, towel and bowl in two hands; the basin refuses one');

  // Washing.
  const SIDE = [0, 7, 5.5]; // the front of Gotchii (a 7 cm ball at [0, 7, -2])
  const TOP = [0, 14.5, -2];
  let before = await h.game((game, SIDE) => {
    game.check.fresh();
    game.check.take('sponge');
    const before = game.check.care();
    game.check.rub('sponge', SIDE);
    return before;
  }, SIDE);
  assert.deepEqual(await h.game((game) => game.check.care()), before);
  assert.equal(await h.game((game) => game.check.careEvents.length), 0);
  passed('a dry sponge does nothing');

  await h.game((game) => {
    const { x, z } = game.objects.get('basin').object3D.position;
    game.check.tipTo('sponge', [x, 5, z], 1);
  });
  assert.equal((await flagsOf('sponge')).wet, true);
  await h.shot('objects-sponge-dip');
  await h.game((game) => {
    game.check.tipTo('sponge', [-12, 17, 6], 1);
    game.time.advance(0.35);
  });
  await h.shot('objects-sponge-wet');
  await h.game((game, SIDE) => {
    // Touching without moving is not rubbing.
    game.check.tipTo('sponge', SIDE, 1);
    game.time.advance(1);
    game.check.careEvents.length = 0;
    game.time.advance(1);
    if (game.check.careEvents.length) throw new Error('a still sponge washes');
    game.check.rub('sponge', SIDE);
  }, SIDE);
  await h.shot('objects-sponge-rub');
  let after = await h.game((game) => game.check.care());
  assert.ok(after.dirt < before.dirt - 0.1 && after.wet > 0.1, JSON.stringify(after));
  assert.deepEqual([after.hunger, after.tangle], [before.hunger, before.tangle]);
  const washes = await h.game((game, SIDE) => {
    game.check.careEvents.length = 0;
    for (let i = 0; i < 20 && game.objects.get('sponge').flags.wet; i++) game.check.rub('sponge', SIDE);
    return game.check.careEvents.length;
  }, SIDE);
  assert.ok(washes > 100 && !(await flagsOf('sponge')).wet, 'the sponge dries out while washing');
  passed(`the wet sponge washes: ${JSON.stringify(after)}, then runs dry`);

  // Drying, in one hand and in two.
  for (const hands of ['one', 'two']) {
    after = await h.game((game, { SIDE, hands }) => {
      game.check.fresh();
      game.gotchii.setCare({ wet: 0.8 });
      if (hands === 'one') {
        game.check.take('towel');
        game.check.rub('towel', SIDE);
      } else {
        for (let i = 0; i < 12; i++) game.check.holdTwo('towel', [i % 2 ? 2 : -2, SIDE[1], SIDE[2] + 1], { seconds: 0.1 });
      }
      return game.check.care();
    }, { SIDE, hands });
    await h.shot(`objects-towel-rub-${hands}`);
    assert.ok(after.wet < 0.75 && after.dirt === 0.8, `${hands}: ${JSON.stringify(after)}`);
    await h.game((game) => {
      if (game.check.sideOf('towel') && !game.controls.state().holding[game.check.sideOf('towel')]) game.check.letGo('towel');
    });
  }
  passed('the towel dries, in one hand and in an emulated two-hand hold');

  // Brushing.
  after = await h.game((game, SIDE) => {
    game.check.fresh();
    game.check.take('brush');
    const front = [SIDE[0], SIDE[1] - 1, SIDE[2]];
    game.check.tipTo('brush', [0, 6, 14], 1);
    game.check.tipTo('brush', front, 1);
    game.gotchii.setCare({ tangle: 0.8 }); // it may have crossed the hair on the way
    game.check.rub('brush', front);
    return game.check.care();
  }, SIDE);
  assert.equal(after.tangle, 0.8);
  after = await h.game((game, TOP) => {
    game.check.rub('brush', TOP);
    return game.check.care();
  }, TOP);
  await h.shot('objects-brush-rub');
  assert.ok(after.tangle < 0.7 && after.dirt === 0.8, JSON.stringify(after));
  passed('the brush untangles hair only');

  // Feeding.
  const atMouth = (game) => {
    game.check.tipTo('spoon', game.gotchii.mouthWorld().toArray(), 1);
    return game.check.care();
  };
  after = await h.game((game) => {
    game.check.fresh();
    game.check.take('spoon');
  }).then(() => h.game(atMouth));
  assert.equal(after.hunger, 0.8);
  const load = (game) => {
    game.check.tipTo('spoon', [game.check.sideOf('spoon') === 'left' ? -10 : 10, 16, 6], 1);
    const { x, z } = game.objects.get('bowl').object3D.position;
    game.check.tipTo('spoon', [x, 3.8, z], 1);
    game.check.tipTo('spoon', [game.check.sideOf('spoon') === 'left' ? -10 : 10, 16, 6], 1);
  };
  await h.game(load);
  assert.equal((await flagsOf('spoon')).loaded, true);
  await h.shot('objects-spoon-loaded');
  await h.game((game, joints) => {
    game.hands[game.check.sideOf('spoon')].setJoints(joints);
    game.time.advance(0.5);
  }, pinching.joints);
  await h.shot('objects-spoon-loaded-pose');
  after = await h.game(atMouth);
  await h.shot('objects-spoon-feed');
  await h.game((game) => game.time.advance(1));
  const later = await h.game((game) => game.check.care());
  assert.ok(Math.abs(after.hunger - 0.6) < 1e-6 && later.hunger === after.hunger, JSON.stringify([after, later]));
  assert.equal((await flagsOf('spoon')).loaded, false);
  await h.game(load);
  after = await h.game((game) => {
    game.gotchii.flip(true);
    game.check.tipTo('spoon', game.gotchii.mouthWorld().toArray(), 1);
    return { hunger: game.check.care().hunger, loaded: game.objects.get('spoon').flags.loaded, fed: game.check.careEvents.length };
  });
  assert.deepEqual([after.hunger, after.loaded], [later.hunger, true]);
  passed('an empty spoon feeds nothing, a loaded one feeds once, and stays full when he takes nothing');

  // The bowl in the other hand.
  after = await h.game((game) => {
    game.check.fresh();
    game.check.take('bowl');
    const bowl = game.check.sideOf('bowl');
    const other = bowl === 'left' ? 'right' : 'left';
    // The stub gives the nearer free hand: the only one left.
    const spoon = game.objects.get('spoon');
    game.controls.setSource(other, null);
    game.time.advance(0.5);
    game.debug.click('spoon');
    if (spoon.heldBy[0] !== other) throw new Error('the spoon is not in the other hand');
    game.controls.setSource(other, game.controls.sources.script(() => ({ active: true, point: game.check.aim })));
    game.check.aim = game.check.v([8, 14, 8]);
    game.time.advance(1);
    for (let i = 0; i < 4; i++) {
      const target = game.objects.get('bowl').object3D.position.clone();
      target.y += 1.4;
      game.check.aim = target.sub(spoon.tipWorld()).add(game.hands[other].markerWorld('palm_center'));
      game.time.advance(0.4);
    }
    return spoon.flags.loaded;
  });
  await h.shot('objects-bowl-and-spoon');
  assert.equal(after, true);
  passed('the spoon is loaded in a bowl held by the other hand');

  // Reset, with something still in a hand.
  await h.game((game) => {
    game.check.fresh();
    for (const it of game.objects.list) for (const flag of Object.keys(it.flags)) it.flags[flag] = true;
    game.check.take('brush');
    game.objects.reset();
    game.time.advance(0.5);
  });
  const home = await positions();
  for (const id of IDS) assert.ok(near(home[id], spawns[id]), `${id} is home`);
  assert.deepEqual([(await flagsOf('sponge')).wet, (await flagsOf('spoon')).loaded], [false, false]);
  passed('reset puts everything back');
}

try {
  await (PLAY ? play() : check());
} catch (err) {
  h.errors.push(err.stack); // close() reports it, with the page's own errors
} finally {
  await h.close();
}
console.log('objects ok');
