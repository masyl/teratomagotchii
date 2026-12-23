#!/usr/bin/env bun
/**
 * The place on the rug by the door (ARCHITECTURE §10.5), every package real, at 1280x800 and 390x844: its surface, its layout, its looks, and how it
 * reads at night and by day in every way it can be drawn: the light under the door too. → shots/floor-*.png
 * What the objects do is check-ball, check-markers and check-controller.
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { installOverlap } from './lib/overlap.mjs';
import { installSeen } from './lib/seen.mjs';

const passed = (what, note) => console.log(`ok  ${what}${note ? `  ${JSON.stringify(note)}` : ''}`);
const FLOOR = ['ball', 'markers', 'paper', 'controller', 'controller-2'];

for (const size of [[1280, 800], [390, 844]]) {
  const tag = size[0] < 720 ? '-390x844' : '';
  const say = (what) => `${size.join('x')} ${what}`;
  const h = await launch({ size, query: 'scene=floor&mode=right&footsteps=0' });
  const { game: g } = h;
  try {
    await g(installOverlap);
    await g(installSeen);
    // The surface is the rug, flat wherever something may be put; before the door are boards.
    const ground = await g((game) => {
      const { bounds: b } = game.scenes.current;
      const out = { off: 0, other: {} };
      for (let i = 0; i <= 20; i++) for (let j = 0; j <= 12; j++) {
        const { y, names } = look.below(b.minX + ((b.maxX - b.minX) * i) / 20, b.minZ + ((b.maxZ - b.minZ) * j) / 12);
        out.off = Math.max(out.off, Math.abs(y));
        if (!names.includes('rug')) out.other[names[0]] = true;
      }
      out.boards = look.below(0, -36).names;
      return out;
    });
    assert(ground.off < 0.01 && !ground.boards.includes('rug'), JSON.stringify(ground));
    assert.deepEqual(ground.other, {});
    passed(say('the rug is flat and bare where things are put'));

    // Everything of the floor is there, where the layout says, clear of the bar, and each can be pointed at.
    const at = await g((game) => {
      game.debug.moveTo([18, 0, 14]);
      game.time.advance(1);
      const bar = Math.max(...[...document.querySelectorAll('#hud [data-ui]')].map((n) => n.getBoundingClientRect()).filter((b) => b.height && b.top < innerHeight / 4).map((b) => b.bottom));
      return {
        here: game.objects.list.map((it) => it.id).sort(),
        spawns: Object.keys(game.scenes.current.spawns).sort(),
        away: game.objects.list.filter((it) => { const [x, , z] = game.scenes.current.spawns[it.id] ?? [99, 0, 99]; return Math.hypot(it.spot.x - x, it.spot.z - z) > 0.01; }).map((it) => it.id),
        faults: solid.faults(),
        hidden: ['gotchii', ...game.objects.list.map((it) => it.id)].filter((id) => {
          const { x, y } = game.debug.screenOf(id);
          return y < bar + 20 || game.interactables.pick(game.pointer.ray((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2))?.it.id !== id;
        }),
      };
    });
    assert.deepEqual([at.here, at.spawns, at.away, at.faults, at.hidden], [[...FLOOR].sort(), [...FLOOR, 'gotchii'].sort(), [], [], []], JSON.stringify(at));
    passed(say('all of its objects are at their places, and each can be pointed at'));

    // The looks: the door and the TV in front, the door to the left, the TV and the cushion to the right; no hole anywhere, and never the glass of the wardrobe.
    const views = await g(async (game) => {
      const out = {};
      const mirror = [...game.pipeline.mirrors][0];
      for (const name of ['front', 'left', 'right']) {
        await look.to(name);
        out[name] = { ...look.seen(), glass: mirror.draw(game.camera) };
      }
      await look.to('front');
      return out;
    });
    for (const [name, seen] of Object.entries(views)) assert(!seen.nothing && !seen.glass, `${name}: ${JSON.stringify(seen)}`);
    assert(views.front.door > 150 && views.front.hallway > 8 && views.front['small-tv'] > 60 && views.front['tv-screen'] > 20, JSON.stringify(views.front));
    assert(views.left.door > views.front.door && views.left.hallway > 15, JSON.stringify(views.left));
    assert(views.right['small-tv'] > 60 && views.right['tv-screen'] > 25 && views.right.cushion > 20, JSON.stringify(views.right));
    passed(say('the looks'), { gap: [views.front.hallway, views.left.hallway], tv: [views.front['small-tv'], views.right['small-tv']] });

    // It reads: Gotchii and each thing stand out from the rug, and the light under the door from the door, at every pixel size, in both renderers and both visions.
    const least = {};
    for (const [time, hour] of [['night', 22.5], ['noon', 12]]) for (const renderer of ['stable', 'classic']) for (const vision of ['toma', 'full']) for (const step of [0, 1, 2, 3, 4]) {
      const s = await g((game, [hour, renderer, vision, step]) => {
        game.clock.setTime(Math.floor(hour), (hour % 1) * 60);
        game.pipeline.setRenderer(renderer);
        game.vision.set(vision);
        game.pipeline.setDensity(step);
        game.debug.moveTo([22, 0, 17]);
        game.time.advance(0.6);
        const { w: width, h: height, data } = game.debug.pixels(); // from the bottom up
        const of = (inside) => {
          const sum = [0, 0, 0, 0];
          for (const [x, y] of inside) {
            const i = 4 * (Math.min(height - 1, Math.max(0, Math.round((1 - y) * height))) * width + Math.min(width - 1, Math.max(0, Math.round(x * width))));
            for (let k = 0; k < 3; k++) sum[k] += data[i + k];
            sum[3]++;
          }
          return sum.slice(0, 3).map((v) => v / sum[3]);
        };
        const V = game.camera.position.constructor;
        const on = (p) => { const q = game.debug.screenOf(p); return [q.x / innerWidth, q.y / innerHeight]; };
        const patch = (xs, ys, make) => xs.flatMap((x) => ys.map((y) => on(make(x, y))));
        const line = (from, to, n) => Array.from({ length: n }, (_, i) => from + ((to - from) * i) / (n - 1));
        const out = {};
        const grid = [];
        for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) if (Math.hypot(i, j) < 7.5) grid.push([i / 7, j / 7]);
        const cloth = of(patch(line(-5, 5, 16), line(5, 11, 10), (x, z) => [x, 0, z])); // the bare rug before him
        const px = innerHeight / (2 * Math.tan((game.camera.fov * Math.PI) / 360));
        for (const id of ['gotchii', ...game.objects.list.map((it) => it.id)]) {
          const { x, y } = game.debug.screenOf(id);
          const it = game.interactables.get(id);
          const r = (0.6 * Math.min(it.pickRadius, it.footprint.half[1]) * px) / it.pickCenter(new V()).distanceTo(game.camera.position);
          const c = of(grid.map(([a, b]) => [(x + a * r) / innerWidth, (y + b * r) / innerHeight]));
          out[id] = Math.hypot(...c.map((v, k) => v - cloth[k]));
        }
        // The gap, left of him: the light in it against the leaf over it, by its brightness alone.
        const grey = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
        const xs = line(-22, -13, 24);
        out.line = grey(of(patch(xs, line(2.2, 5, 5), (x, y) => [x, y, -47]))) / grey(of(patch(xs, line(10, 14, 5), (x, y) => [x, y, -47])));
        return { out, light: grey(cloth) };
      }, [hour, renderer, vision, step]);
      const keep = (what, d) => { if (!(least[what]?.[0] <= d)) least[what] = [+d.toFixed(2), renderer, vision, step]; };
      for (const [id, d] of Object.entries(s.out)) if (time === 'night' || id !== 'line') keep(`${time} ${id}`, d);
      keep(`${time} rug`, s.light);
      if (step === 1 || (renderer === 'stable' && vision === 'toma')) await h.shot(`floor-${time}-${renderer}-${vision}${step === 1 ? '' : `-px${step + 1}`}${tag}`);
    }
    console.log('    the least difference from the rug', JSON.stringify(least));
    for (const [what, [d]] of Object.entries(least)) assert(d > (what.endsWith('rug') ? 28 : what.endsWith('line') ? 1.3 : 9), `${what}: ${d}`);
    passed(say('it reads at every pixel size, night and day; the light under the door too'));

    await g((game) => {
      game.pipeline.setRenderer('stable');
      game.pipeline.setDensity(1);
    });
    for (const [time, hour] of [['noon', 12], ['night', 22.5]]) for (const name of ['left', 'right']) {
      await g(async (game, [name, hour]) => (game.clock.setTime(Math.floor(hour), (hour % 1) * 60), await look.to(name)), [name, hour]);
      await h.shot(`floor-${name}-${time}${tag}`);
    }
    // The lights off: the hallway is lit all the same.
    const dark = await g(async (game) => {
      await look.to('front');
      const mean = () => { const { data } = game.debug.pixels(); let sum = 0; for (let i = 0; i < data.length; i += 4) sum += data[i] + data[i + 1] + data[i + 2]; return sum / (data.length / 4) / 3; };
      game.time.advance(0.2);
      const lit = mean();
      game.room.lights.set('bulb', false);
      game.room.lights.set('lamp', false);
      game.time.advance(0.2);
      return { lit, dark: mean() };
    });
    await h.shot(`floor-lights-off${tag}`);
    assert(dark.dark < dark.lit - 4 && dark.dark > 12, JSON.stringify(dark));
    passed(say('the lights off'), dark);
  } finally {
    await h.close();
  }
}
console.log('check-floor ok');
