import * as THREE from 'three';
import { strip as backwards, turned as wheel } from '../../world/shapes.js';

/**
 * Shapes of the window that the base's do not give yet (docs/REALROOM.md part 8, window).
 *
 * `turned` of world/shapes.js begins and ends before the camera, and where its two ends meet everything that is looked up by cm jumps (clouds, grime, wear: none of
 * them repeats after so many cm), and with it the shine. Here the cm run from one side over the front to the other side and back again behind: nothing jumps, and
 * front and back meet at the sides, where a mould has its seam.
 */
export function turned(line, { sides = 64, ...more } = {}) {
  return folded(wheel(line, { sides: Math.ceil(sides / 4) * 4, ...more }));
}
/** uv.x once round → there and back; front: a quarter of the way round, at the middle. */
export function folded(geometry, turns = 1) {
  const { uv } = geometry.attributes;
  let long = 0;
  for (let i = 0; i < uv.count; i++) long = Math.max(long, uv.getX(i));
  for (let i = 0; i < uv.count; i++) {
    const g = (((uv.getX(i) / long) * turns + 0.25) % 1 + 1) % 1;
    uv.setX(i, Math.min(g, 1 - g) * long);
  }
  return geometry;
}

/** `strip` of world/shapes.js, whose faces look to its back: turned about. */
export function strip(...own) {
  const geometry = backwards(...own);
  const { array } = geometry.index;
  for (let i = 0; i < array.length; i += 3) [array[i + 1], array[i + 2]] = [array[i + 2], array[i + 1]];
  geometry.computeVertexNormals();
  return geometry;
}

/** A skin over a grid of n × m cells: at(s, t) → [x, y, z, u, v, edge], s and t 0..1. Seen from where s runs to the right and t up. */
export function skin([n, m], at) {
  const [position, uv, edge, index] = [[], [], [], []];
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
    const [x, y, z, u, v, e = 0] = at(i / n, j / m);
    position.push(x, y, z);
    uv.push(u, v);
    edge.push(e);
    if (i < n && j < m) {
      const o = j * (n + 1) + i;
      index.push(o, o + 1, o + n + 1, o + 1, o + n + 2, o + n + 1);
    }
  }
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    .setAttribute('edge', new THREE.Float32BufferAttribute(edge, 1)).setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
