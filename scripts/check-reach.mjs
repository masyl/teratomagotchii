#!/usr/bin/env bun
/**
 * What a hand puts down it can take again (ARCHITECTURE §8.1): things of the other places are carried to the desk, with everything of the desk
 * out, until it is full. Each lies where the pointer finds some of it, or stays in the hands. Real places, every package real, at both sizes.
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { installOverlap } from './lib/overlap.mjs';

const LOADS = [
  [['floor', 'controller'], ['floor', 'controller-2']],
  [['mirror', 'camera'], ['floor', 'controller'], ['floor', 'paper']],
  [['bed', 'musicbox'], ['bed', 'rabbit'], ['window', 'globe']],
];

for (const size of [[1280, 800], [390, 844]]) {
  const phone = size[0] < 500;
  const tag = phone ? '-390x844' : '';
  const h = await launch({ query: 'footsteps=0&mode=right', size });
  try {
    await h.game(installOverlap);
    for (const [i, load] of LOADS.entries()) {
      const s = await h.game(async (game, load) => {
        const { debug, time } = game;
        const get = (id) => game.interactables.get(id);
        const go = async (place) => {
          const there = game.scenes.goTo(place, { fade: 0 });
          time.advance(0.1);
          await there;
          time.advance(0.8);
        };
        /** Where the pointer finds each thing, every 6 px: { id: [[x, y], …] }. */
        const seen = () => {
          const out = {};
          for (let x = 6; x < innerWidth; x += 6) {
            for (let y = 60; y < innerHeight; y += 6) {
              const ray = game.pointer.ray((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2);
              const id = game.interactables.pick(ray, (it) => !it.heldBy.length)?.it.id;
              if (id) (out[id] ??= []).push([x, y]);
            }
          }
          return out;
        };
        const click = (x, y) => {
          debug.pointer('move', x, y);
          time.advance(0.4);
          debug.pointer('down', x, y);
          time.advance(0.12);
          debug.pointer('up', x, y);
          time.advance(1.5);
        };
        game.controls.drop('all', { force: true });
        for (const place of ['floor', 'bed', 'window', 'mirror', 'desk']) {
          await go(place);
          game.reset.scene();
        }
        const out = [];
        for (const [place, id] of load) {
          await go(place);
          const at = seen()[id];
          click(...at[at.length >> 1]);
          if (!get(id).heldBy.length) throw new Error(`${id} was not taken`);
          await go('desk');
          const { x, y } = debug.screenOf([0, 0, 12]);
          click(x, y);
          const held = get(id).heldBy.length > 0;
          const found = seen();
          const lost = game.interactables.list().filter((it) => it.kind === 'object' && !it.slot && !it.heldBy.length && !found[it.id]).map((it) => it.id);
          out.push({ id, held, points: found[id]?.length ?? 0, lost, faults: solid.faults() });
          if (held) break;
        }
        return out;
      }, load);
      await h.shot(`reach-${i + 1}${tag}`);
      for (const one of s) assert(!one.lost.length && !one.faults.length && one.held === !one.points, JSON.stringify(s));
      if (!phone) assert(s.length === load.length && s.every(({ held }) => !held), `there is room for all: ${JSON.stringify(s)}`);
      else assert(s.length > 1 && !s[1].held, `there is room for two: ${JSON.stringify(s)}`);
      console.log(`ok  carried to the desk${tag}: ${s.map(({ id, held, points }) => `${id} ${held ? 'stays in the hands' : points}`).join(', ')}`);
    }
  } finally {
    await h.close();
  }
}
console.log('check-reach ok');
