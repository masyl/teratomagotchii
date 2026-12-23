#!/usr/bin/env bun
/**
 * The place on the bed (ARCHITECTURE §10.3), every package real, at 1280x800 and 390x844: its surface, its layout, its looks, how it reads at night and
 * by day in every way it can be drawn, and that an object which is made for the bed later finds room there. → shots/bedplace-*.png
 * What the objects do is check-bed.mjs.
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { installOverlap } from './lib/overlap.mjs';
import { installSeen } from './lib/seen.mjs';

const passed = (what, note) => console.log(`ok  ${what}${note ? `  ${JSON.stringify(note)}` : ''}`);
const BED = ['blanket', 'pillow', 'bottle', 'rabbit', 'musicbox', 'flashlight'];

for (const size of [[1280, 800], [390, 844]]) {
  const tag = size[0] < 720 ? '-390x844' : '';
  const say = (what) => `${size.join('x')} ${what}`;
  const h = await launch({ size, query: 'scene=bed&mode=right&footsteps=0' });
  const { game: g } = h;
  const install = async () => (await g(installOverlap), await g(installSeen));
  try {
    await install();
    // The surface is the duvet, flat wherever something may be put; around it the bed and the room go on.
    const ground = await g((game) => {
      const { bounds: b } = game.scenes.current;
      const out = { off: 0, other: {} };
      for (let i = 0; i <= 20; i++) for (let j = 0; j <= 12; j++) {
        const { y, names } = look.below(b.minX + ((b.maxX - b.minX) * i) / 20, b.minZ + ((b.maxZ - b.minZ) * j) / 12);
        out.off = Math.max(out.off, Math.abs(y));
        if (!names.includes('duvet')) out.other[names[0]] = true;
      }
      return out;
    });
    assert(ground.off < 0.01, JSON.stringify(ground));
    assert.deepEqual(ground.other, {});
    passed(say('the duvet is flat and bare where things are put'));

    // Everything of the bed is there, where the layout says, clear of the bar, and each can be pointed at.
    const at = await g((game) => {
      game.debug.moveTo([0, 0, 26]);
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
        warm: game.gotchii.heat, company: game.gotchii.company,
      };
    });
    assert.deepEqual([at.here, at.spawns, at.away, at.faults, at.hidden], [[...BED].sort(), [...BED, 'gotchii'].sort(), [], [], []], JSON.stringify(at));
    passed(say('all of its objects are at their places, and each can be pointed at'));

    // The looks: the foot board and the desk in front, the window to the left, the nightstand to the right, no hole anywhere.
    const views = await g(async () => {
      const out = {};
      for (const name of ['front', 'left', 'right']) {
        await look.to(name);
        out[name] = look.seen();
      }
      await look.to('front');
      return out;
    });
    for (const [name, seen] of Object.entries(views)) assert(!seen.nothing, `${name}: ${JSON.stringify(seen)}`);
    assert(views.front.duvet > 300 && views.front.desk && !views.front.nightstand, JSON.stringify(views.front));
    assert(views.left.window > 25 && views.left.outside > 4 && views.left.bed > 25 && !views.left.nightstand, JSON.stringify(views.left));
    assert(views.right.nightstand > 60 && !views.right.window && !views.right.desk, JSON.stringify(views.right));
    passed(say('the looks'), { outside: views.left.outside, nightstand: views.right.nightstand });

    // It reads: Gotchii and each thing stand out from the duvet, at the finest and the coarsest pixels, in both renderers and both visions.
    const least = {};
    for (const [time, hour] of [['night', 22.5], ['noon', 12]]) for (const renderer of ['stable', 'classic']) for (const vision of ['toma', 'full']) for (const step of [0, 1, 2, 3, 4]) {
      const s = await g((game, [hour, renderer, vision, step]) => {
        game.clock.setTime(Math.floor(hour), (hour % 1) * 60);
        game.pipeline.setRenderer(renderer);
        game.vision.set(vision);
        game.pipeline.setDensity(step);
        game.debug.moveTo([0, 0, 26]);
        game.time.advance(0.6);
        const { w: width, h: height, data } = game.debug.pixels(); // from the bottom up
        /** The mean colour at some places of the picture. */
        const of = (inside) => {
          const sum = [0, 0, 0, 0];
          for (const [x, y] of inside) {
            const i = 4 * (Math.min(height - 1, Math.max(0, Math.round((1 - y) * height))) * width + Math.min(width - 1, Math.max(0, Math.round(x * width))));
            for (let k = 0; k < 3; k++) sum[k] += data[i + k];
            sum[3]++;
          }
          return sum.slice(0, 3).map((v) => v / sum[3]);
        };
        const out = {};
        const grid = [];
        for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) if (Math.hypot(i, j) < 7.5) grid.push([i / 7, j / 7]);
        // The bare duvet beside him, over whole patches.
        const bare = [];
        const V = game.camera.position.constructor;
        for (let x = -7; x <= 7; x += 0.7) for (let z = 7.5; z <= 13.5; z += 0.7) { const p = game.debug.screenOf(new V(x, 0, z).toArray()); bare.push([p.x / innerWidth, p.y / innerHeight]); }
        const cloth = of(bare);
        const px = innerHeight / (2 * Math.tan((game.camera.fov * Math.PI) / 360));
        for (const id of ['gotchii', ...game.objects.list.map((it) => it.id)]) {
          const { x, y } = game.debug.screenOf(id);
          const it = game.interactables.get(id);
          const r = (0.6 * Math.min(it.pickRadius, it.footprint.half[1]) * px) / it.pickCenter(new V()).distanceTo(game.camera.position);
          const c = of(grid.map(([a, b]) => [(x + a * r) / innerWidth, (y + b * r) / innerHeight]));
          out[id] = Math.hypot(...c.map((v, k) => v - cloth[k]));
        }
        return { out, light: cloth.reduce((a, b) => a + b) / 3 };
      }, [hour, renderer, vision, step]);
      for (const [id, d] of Object.entries(s.out)) if (!(least[`${time} ${id}`]?.[0] <= d)) least[`${time} ${id}`] = [+d.toFixed(1), renderer, vision, step];
      if (!(least[`${time} duvet`]?.[0] <= s.light)) least[`${time} duvet`] = [+s.light.toFixed(1), renderer, vision, step];
      if (step === 1 || (renderer === 'stable' && vision === 'toma')) await h.shot(`bedplace-${time}-${renderer}-${vision}${step === 1 ? '' : `-px${step + 1}`}${tag}`);
    }
    console.log('    the least difference from the duvet', JSON.stringify(least));
    for (const [what, [d]] of Object.entries(least)) assert(d > (what.endsWith('duvet') ? 40 : 9), `${what}: ${d}`);
    passed(say('it reads at every pixel size, night and day'));

    await g((game) => {
      game.pipeline.setRenderer('stable');
      game.pipeline.setDensity(1);
      game.vision.set('full');
    });
    for (const [name, hour] of [['dawn', 6.2], ['dusk', 18]]) {
      await g((game, hour) => (game.clock.setTime(Math.floor(hour), (hour % 1) * 60), game.time.advance(0.3)), hour);
      await h.shot(`bedplace-${name}${tag}`);
    }
    for (const [time, hour] of [['noon', 12], ['night', 22.5]]) for (const name of ['left', 'right']) {
      await g(async (game, [name, hour]) => (game.clock.setTime(Math.floor(hour), (hour % 1) * 60), await look.to(name)), [name, hour]);
      await h.shot(`bedplace-${name}-${time}${tag}`);
    }
    // The night with the lights off: the room's own switches, and him still to be made out.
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
    await h.shot(`bedplace-lights-off${tag}`);
    assert(dark.dark < dark.lit - 4 && dark.dark > 15, JSON.stringify(dark));
    // The world's brightness is the place's: at the desk it is as before.
    const gain = await g(async (game) => {
      game.reset.scene();
      const out = [game.scenes.params.gain];
      await game.scenes.goTo('desk', { fade: 0 });
      return [...out, game.scenes.params.gain];
    });
    assert(gain[0] > gain[1] && gain[1] === 0.94, JSON.stringify(gain));
    passed(say('the lights off; the eye gets used to the bed only'), dark);

    // One more object with the bed for its home, unknown to the layout.
    await h.page.route('**/src/objects/floor.js*', (route) => route.fulfill({ contentType: 'text/javascript', body: `
      import { buildSponge } from './builders.js';
      export const FLOOR_DEFS = [{ id: 'later', nameKey: 'object.towel', category: 'comfort', home: 'bed', build: buildSponge,
        grab: { hands: 'one', pose: { one: 'grip' }, hold: { one: { offset: [-3, 3, -4], rotation: [90, 0, 0] } } },
        pickRadius: 4, rest: 2.2, footprint: { half: [5.6, 3.6] }, tip: null, tipRadius: 0, needs: null, takes: null, gives: null, use: null }];` }));
    await h.page.goto(`${new URL(h.page.url()).origin}/?paused=1&footsteps=0&fresh=1&scene=bed`);
    await h.page.waitForFunction(() => window.__game?.ready);
    await g((game) => game.ready.then(() => null));
    await install();
    const later = await g((game) => ({ spot: game.objects.get('later')?.spot, faults: solid.faults(), count: game.objects.list.length }));
    assert(later.spot && later.count === BED.length + 1, JSON.stringify(later));
    assert.deepEqual(later.faults, []);
    passed(say('a later object of the bed is there by itself'), later.spot);
  } finally {
    await h.close();
  }
}
console.log('check-bedplace ok');
