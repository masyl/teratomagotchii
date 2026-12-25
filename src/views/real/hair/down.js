import { along, dot, unit } from '../../../body/globe.js';
import { bareOf } from './grow.js';
import { randomOf } from './ground.js';

/**
 * The fine down over all of him: hairs of 1 to 4 mm without colour, lying the way skin has its hair, in streams that turn. From the skin's own triangles,
 * so that there are as many on every cm². Longer and a little darker round the patches of hair.
 *
 * growDown({ body, mesh, count }) → { count, root (4 each: position, a random number), out (4: normal, length cm), way (4: direction, thickness cm), dark (1) }
 */
export function growDown({ body, mesh, count }) {
  const random = randomOf(body.recipe.seed, 'down');
  const { position, normal, globe, wall, rim, index } = mesh;
  const faces = index.length / 3;
  const upTo = new Float32Array(faces);
  let all = 0;
  for (let f = 0; f < faces; f++) {
    const [a, b, c] = [index[f * 3], index[f * 3 + 1], index[f * 3 + 2]];
    // Not in a hole, not on an edge, not where he lies on the desk.
    if (Math.max(wall[a], wall[b], wall[c]) < 0.05 && Math.max(rim[a], rim[b], rim[c]) < 0.25 && !(normal[a * 3 + 1] < -0.6 && position[a * 3 + 1] < 0.5)) {
      const [ux, uy, uz] = [0, 1, 2].map((k) => position[b * 3 + k] - position[a * 3 + k]);
      const [vx, vy, vz] = [0, 1, 2].map((k) => position[c * 3 + k] - position[a * 3 + k]);
      all += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    }
    upTo[f] = all;
  }
  const [root, out, way, dark] = [new Float32Array(count * 4), new Float32Array(count * 4), new Float32Array(count * 4), new Float32Array(count)];
  if (!all) return { count: 0, root, out, way, dark };
  const bare = bareOf(body);
  const waves = Array.from({ length: 6 }, () => [unit([random() - 0.5, random() - 0.5, random() - 0.5]), unit([random() - 0.5, random() - 0.5, random() - 0.5]), 1.5 + 3 * random(), random() * 6.283]);
  const patches = body.parts.filter(({ kind, seen }) => kind === 'hair' && !['under', 'deep'].includes(seen));
  let n = 0;
  for (let i = 0; i < count; i++) {
    const want = ((i + random()) / count) * all;
    let [lo, hi] = [0, faces - 1];
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (upTo[m] < want) lo = m + 1;
      else hi = m;
    }
    let [u, v] = [random(), random()];
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    const corner = [0, 1, 2].map((k) => index[lo * 3 + k]);
    const mix = (list) => [0, 1, 2].map((a) => list[corner[0] * 3 + a] * (1 - u - v) + list[corner[1] * 3 + a] * u + list[corner[2] * 3 + a] * v);
    const [p, m, d] = [mix(position), unit(mix(normal)), unit(mix(globe))];
    if (bare(d)) continue;
    let flow = [0, -0.55, 0];
    for (const [k, to, f, phase] of waves) flow = along(flow, to, 0.75 * Math.sin(f * dot(k, d) + phase));
    const near = patches.reduce((most, part) => Math.max(most, Math.exp(-((Math.max(0, Math.acos(Math.min(1, dot(d, part.dir))) * 7 - part.size * 0.8) / 0.55) ** 2))), 0);
    flow = along(flow, m, -dot(flow, m));
    flow = unit(along(unit(flow), unit([random() - 0.5, random() - 0.5, random() - 0.5]), 0.35));
    flow = unit(along(flow, m, -dot(flow, m)));
    const grown = near * (random() < 0.3 ? 0.8 : 0.15);
    const length = (0.09 + 0.15 * random() * random() + (random() < 0.03 ? 0.14 : 0)) * (1 + 1.1 * grown);
    root.set([...p, random()], n * 4);
    out.set([...m, length], n * 4);
    way.set([...flow, (0.0009 + 0.0005 * random()) * (1 + 0.9 * grown)], n * 4);
    dark[n++] = grown * (0.35 + 0.3 * random());
  }
  return { count: n, root: root.slice(0, n * 4), out: out.slice(0, n * 4), way: way.slice(0, n * 4), dark: dark.slice(0, n) };
}
