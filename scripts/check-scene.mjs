#!/usr/bin/env bun
/** Package `scene` with every other package stubbed: contract checks, then shots/scene-*.png (ARCHITECTURE §10). */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';

const h = await launch({ only: ['scene'] });
const near = (a, b, eps = 1e-5) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < eps);

try {
  // The place and its support.
  const s = await h.game((game) => {
    const { current } = game.scenes;
    const { bounds } = current;
    const cast = (nx, ny) => current.raycastSupport(game.pointer.ray(nx, ny))?.toArray() ?? null;
    return {
      id: current.id,
      list: game.scenes.list(),
      bounds,
      middle: current.supportAt(0, 0),
      outside: [[bounds.maxX + 1, 0], [bounds.minX - 1, 0], [0, bounds.minZ - 1], [0, bounds.maxZ + 1]].map(([x, z]) => current.supportAt(x, z)),
      centre: cast(0, 0),
      // Up the middle of the screen in small steps: the aim must not jump at the back of the table.
      column: Array.from({ length: 81 }, (_, i) => cast(0, -0.95 + (i * 1.9) / 80)),
      corners: [cast(-0.98, 0.95), cast(0.98, 0.95)],
      spawns: Object.fromEntries(Object.entries(current.spawns).map(([key, at]) => [key, { at, screen: game.debug.screenOf(at), support: current.supportAt(at[0], at[2]) }])),
      lights: game.room.group.getObjectsByProperty('isLight', true).length,
      unplaced: game.room.group.getObjectsByProperty('isMesh', true).filter((m) => m.layers.mask !== 1).length,
    };
  });
  assert.equal(s.id, 'desk');
  assert.deepEqual(s.list, ['desk', 'bed', 'window', 'mirror', 'floor']);
  assert.equal(s.middle, 0);
  assert.deepEqual(s.outside, [null, null, null, null]);
  assert.ok(s.centre && Math.abs(s.centre[1]) < 1e-6, `screen centre: ${s.centre}`);
  assert.ok(s.centre[0] >= s.bounds.minX && s.centre[0] <= s.bounds.maxX && s.centre[2] >= s.bounds.minZ && s.centre[2] <= s.bounds.maxZ);
  assert.ok(s.column.every(Boolean), 'the middle column always has a support');
  s.column.slice(1).forEach((p, i) => assert.ok(Math.hypot(...p.map((v, k) => v - s.column[i][k])) < 4, `aim jumps at step ${i}`));
  assert.ok(s.corners.every((p) => p && p[1] >= 0), `upper corners: ${JSON.stringify(s.corners)}`);
  assert.deepEqual(Object.keys(s.spawns).sort(), ['basin', 'bowl', 'brush', 'gotchii', 'jar', 'sponge', 'spoon', 'towel']);
  for (const [key, { screen, support }] of Object.entries(s.spawns)) {
    assert.ok(screen.x > 0 && screen.x < 1280 && screen.y > 0 && screen.y < 800, `${key} is at ${JSON.stringify(screen)}`);
    assert.equal(support, 0, `${key} stands outside the bounds`);
  }
  assert.ok(s.lights >= 2 && s.unplaced === 0);

  await h.game((game) => {
    game.debug.pointer('move', 1080, 640); // the hands clear of the middle
    game.time.advance(1);
  });
  await h.shot('scene-front');

  // Scripted looks: orientation only, and back exactly.
  const view = (game) => ({ position: game.camera.position.toArray(), quaternion: game.camera.quaternion.toArray(), forward: game.camera.getWorldDirection(game.camera.position.clone()).toArray() });
  const look = async (name) => {
    await h.game(async (game, name) => {
      const done = game.scenes.look(name);
      game.time.advance(0.7);
      await done;
    }, name);
    return h.game(view);
  };
  const front = await h.game(view);
  await h.game((game) => game.debug.pointer('move', 1080, 700));
  const left = await look('left');
  assert.ok(left.forward[0] < -0.5, `look left faces ${left.forward}`);
  await h.shot('scene-left');
  await h.game((game) => game.debug.pointer('move', 250, 700));
  const right = await look('right');
  assert.ok(right.forward[0] > 0.5, `look right faces ${right.forward}`);
  await h.shot('scene-right');
  await h.game((game) => game.debug.pointer('move', 1080, 640));
  const again = await look('front');
  assert.ok(near(again.quaternion, front.quaternion), 'front restores the camera');
  for (const v of [left, right, again]) assert.ok(near(v.position, front.position), 'a look never moves the camera');

  // Interrupted and unknown requests never hang.
  assert.deepEqual(
    await h.game(async (game) => {
      const first = game.scenes.look('left');
      const second = game.scenes.look('front', { duration: 0 });
      await Promise.all([first, second]);
      const fails = (p) => p.then(() => false, () => true);
      return [await fails(game.scenes.look('nowhere')), await fails(game.scenes.goTo('nowhere'))];
    }),
    [true, true],
  );

  // A cut: out, swap in the dark, in.
  await h.game((game) => {
    const log = (game.cutLog = { fades: [], entered: [] });
    const { setFade } = game.pipeline;
    game.pipeline.setFade = function (amount, ...rest) {
      log.fades.push(amount);
      return setFade.call(this, amount, ...rest);
    };
    game.events.on('scene', ({ id }) => log.entered.push([id, log.fades.at(-1)]));
    log.done = game.scenes.goTo('desk').then(() => (log.ended = true));
    game.time.advance(0.2);
  });
  await h.shot('scene-midfade');
  const cut = await h.game(async (game) => {
    const log = game.cutLog;
    const early = log.ended ?? false;
    game.time.advance(0.8);
    await log.done;
    return { early, fades: log.fades, entered: log.entered, sets: game.world.children.filter((c) => c.name === 'room').length };
  });
  assert.equal(cut.early, false);
  assert.equal(Math.max(...cut.fades), 1);
  assert.equal(cut.fades.at(-1), 0);
  assert.ok(cut.fades.some((f) => f > 0.3 && f < 0.7));
  assert.deepEqual(cut.entered, [['desk', 1]], 'the event comes once, in the dark');
  assert.equal(cut.sets, 1, 'still one room');

  // The live numbers reach the shader.
  await h.game((game) => {
    game.scenes.params.levels = 3;
    game.scenes.update(0);
    if (game.scenes.chunk.uniforms.uSceneLevels.value !== 3) throw new Error('params are not live');
    game.scenes.params.levels = 9;
  });

  // The place reads at each of the five densities.
  for (const step of [0, 1, 2, 3, 4]) {
    const { sizes, size } = await h.game((game, step) => (game.pipeline.setDensity(step), { sizes: game.pipeline.sizes, size: game.pipeline.pixel.size }), step);
    assert.deepEqual(sizes.scene, [1280, 800].map((v) => Math.floor(v / size)));
    assert.deepEqual(sizes.hand, sizes.scene);
    await h.shot(`scene-density-${step + 1}`);
  }
  await h.game((game) => game.pipeline.setDensity(1));
} finally {
  await h.close();
}
console.log('check-scene ok');
