#!/usr/bin/env bun
/** Pictures of the near view (ARCHITECTURE §10.7) for the eye, with the HUD: each tool before, near and after at each size; the way in as a strip. Shots: shots/near-look-*.png. */
import { launch } from './lib/harness.mjs';

const TOOLS = {
  brush: ['desk', [[-4, 6, 3], [2, 7, 3]]],
  comb: ['mirror', [[-4, 6, 3], [1, 7, 3]]],
  scissors: ['mirror', [[-2, 6, 3], [-2, 6, 3]]],
  markers: ['floor', [[-3.5, -1.5, 6], [0, -3, 6], [3.5, -1, 6]]],
};
for (const [size, phone] of [[[1280, 800], false], [[390, 844], true], [[844, 390], true]]) {
  for (const [light, clock] of [['lamp', 'T22:30'], ['day', 'T12:00']]) {
    if (light === 'day' && size[0] !== 1280) continue;
    const h = await launch({ near: true, size, phone, query: `mode=right&lang=en&footsteps=0&fresh=1&clock=2026-12-23${clock}` });
    try {
      for (const [id, [place, points]] of Object.entries(TOOLS)) {
        const name = `near-look-${id}-${light}-${size.join('x')}`;
        await h.game(async (game, [id, place, points, phone, strip]) => {
          const { debug, time } = game;
          const by = phone ? { pointerId: 7, pointerType: 'touch' } : {};
          const on = ([x, y, z]) => { const c = game.gotchii.center(); return [c.x + x, c.y + y, c.z + z]; };
          let at = [0, 0];
          const send = (type) => debug.pointer(type, ...at, by);
          const to = (target, s = 0.5) => { const p = debug.screenOf(target); at = [p.x, p.y]; send('move'); time.advance(s); };
          window.pic = {
            on, to, send,
            stroke() {
              to(on(points[0]));
              send('down');
              time.advance(0.35);
              for (const p of points.slice(1)) {
                const [a, b] = [at, Object.values(debug.screenOf(on(p)))];
                for (let k = 1; k <= 30; k++) { at = [0, 1].map((i) => a[i] + ((b[i] - a[i]) * k) / 30); send('move'); time.advance(1 / 60); }
              }
            },
          };
          game.controls.drop('all', { force: true });
          if (game.scenes.current.id !== place) { const done = game.scenes.goTo(place, { fade: 0 }); time.advance(0.5); await done; time.advance(1); }
          to(id);
          send('down');
          time.advance(0.12);
          send('up');
          time.advance(0.8);
          game.near.set(false);
          to(on(points[0]), 0.8);
        }, [id, place, points, phone]);
        await h.shot(`${name}-1-before`);
        if (id === 'brush' && light === 'lamp') {
          await h.game((game) => (game.near.set(true), null));
          for (let i = 0; i < 6; i++) {
            await h.game((game, i) => void game.time.advance(i ? 0.12 : 0.1), i);
            await h.shot(`near-look-in-${size.join('x')}-${i + 1}`);
          }
        }
        await h.game((game) => { game.near.set(true); game.near.closer(); game.time.advance(1); pic.stroke(); });
        await h.shot(`${name}-2-near`);
        await h.game((game) => { pic.send('up'); game.time.advance(0.5); game.near.stepBack(); game.time.advance(1); });
        await h.shot(`${name}-3-after`);
      }
    } finally {
      await h.close();
    }
  }
}
