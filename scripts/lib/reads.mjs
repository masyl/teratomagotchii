import assert from 'node:assert/strict';

/**
 * That a place reads (ARCHITECTURE §10.3): Gotchii and each thing there stand out from the bare surface (`bare`: from x to x and from z to z, cm), at
 * the five pixel sizes, in both renderers and both visions, at night and at noon. `least`: the colour difference that is asked for. → shots/<shot>-*.png
 */
export async function reads(h, { shot, tag, bare: bareAt, least: low }) {
  const least = {};
  for (const [time, hour] of [['night', 22.5], ['noon', 12]]) for (const renderer of ['stable', 'classic']) for (const vision of ['toma', 'full']) for (const step of [0, 1, 2, 3, 4]) {
    const s = await h.game((game, [hour, renderer, vision, step, bareAt]) => {
      game.clock.setTime(Math.floor(hour), (hour % 1) * 60);
      game.pipeline.setRenderer(renderer);
      game.vision.set(vision);
      game.pipeline.setDensity(step);
      game.debug.moveTo([innerWidth < innerHeight ? 0 : 30, 0, 26]); // the hand is not over the bare surface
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
      // The bare surface beside him, over whole patches.
      const bare = [];
      const V = game.camera.position.constructor;
      for (let x = bareAt.x[0]; x <= bareAt.x[1]; x += 0.7) for (let z = bareAt.z[0]; z <= bareAt.z[1]; z += 0.7) { const p = game.debug.screenOf(new V(x, 0, z).toArray()); bare.push([p.x / innerWidth, p.y / innerHeight]); }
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
    }, [hour, renderer, vision, step, bareAt]);
    for (const [id, d] of Object.entries(s.out)) if (!(least[`${time} ${id}`]?.[0] <= d)) least[`${time} ${id}`] = [+d.toFixed(1), renderer, vision, step];
    if (!(least[`${time} surface`]?.[0] <= s.light)) least[`${time} surface`] = [+s.light.toFixed(1), renderer, vision, step];
    if (step === 1 || (renderer === 'stable' && vision === 'toma')) await h.shot(`${shot}-${time}-${renderer}-${vision}${step === 1 ? '' : `-px${step + 1}`}${tag}`);
  }
  console.log('    the least difference from the surface', JSON.stringify(least));
  for (const [what, [d]] of Object.entries(least)) assert(d > (what.endsWith('surface') ? 40 : low), `${what}: ${d}`);
}
