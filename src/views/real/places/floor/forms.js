import * as THREE from 'three';
import { soften } from '../../world/shapes.js';

/** Shapes that this place needs and world/shapes.js has not: mouldings that go round a field, and slabs with an outline of their own. uv in cm, `edge` as there. */

/** How finely round things are cut at this level: a number of pieces for `full`, fewer for the others. */
export const cuts = (kit, n) => Math.max(4, Math.round(n * (kit.level.dense > 0.8 ? 1 : kit.level.dense > 0.5 ? 0.66 : 0.55)));

const build = ({ position, uv, edge, index }) => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 1));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
};

/** The outline of a rectangle with round corners, counter-clockwise from its lower right. */
export function rounded(w, h, r, corner = 6) {
  const out = [];
  for (const [i, [sx, sy]] of [[1, -1], [1, 1], [-1, 1], [-1, -1]].entries()) {
    for (let k = 0; k <= corner; k++) {
      const a = ((i - 1 + k / corner) * Math.PI) / 2;
      out.push([sx * (w / 2 - r) + r * Math.cos(a), sy * (h / 2 - r) + r * Math.sin(a)]);
    }
  }
  return out;
}

/**
 * A moulding round a rectangle [w, h] that looks to +Z: `profile` [[how far in, height, round], …] from outside inwards. r: its round corners; 0: mitred ones, each side
 * by itself. fill: the field inside is shut.
 */
export function ring(w, h, r, profile, { corner = 6, parts = 4, fill = false } = {}) {
  const line = soften(profile, parts);
  const out = { position: [], uv: [], edge: [], index: [] };
  const loopAt = (inset) => (r ? rounded(w - 2 * inset, h - 2 * inset, Math.max(0.02, r - inset), corner) : [[1, -1], [1, 1], [-1, 1], [-1, -1]].map(([x, y]) => [x * (w / 2 - inset), y * (h / 2 - inset)]));
  const sides = r ? [null] : [0, 1, 2, 3];
  for (const side of sides) {
    let along = 0;
    const start = out.position.length / 3;
    let many = 0;
    line.forEach(([inset, z, e], j) => {
      if (j) along += Math.hypot(inset - line[j - 1][0], z - line[j - 1][1]);
      const loop = loopAt(inset);
      const points = r ? [...loop, loop[0]] : [loop[side], loop[(side + 1) % 4]];
      many = points.length;
      let run = 0;
      points.forEach(([x, y], i) => {
        if (i) run += Math.hypot(x - points[i - 1][0], y - points[i - 1][1]);
        out.position.push(x, y, z);
        out.uv.push(run + (r ? 0 : inset + side * 31), along);
        out.edge.push(e);
      });
      if (!j) return;
      const [a, b] = [start + (j - 1) * many, start + j * many];
      for (let i = 0; i < many - 1; i++) out.index.push(a + i, a + i + 1, b + i, a + i + 1, b + i + 1, b + i);
    });
  }
  if (fill) cap(out, loopAt(line.at(-1)[0]).map(([x, y]) => [x, y, line.at(-1)[1]]));
  return build(out);
}

/** A flat lid on a loop of points [x, y, z], which looks to +Z. */
function cap(out, points, back = false) {
  const start = out.position.length / 3;
  for (const [x, y, z] of points) {
    out.position.push(x, y, z);
    out.uv.push(x + 40, y + 40);
    out.edge.push(0);
  }
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(points.map(([x, y]) => new THREE.Vector2(x, y)), [])) out.index.push(...(back ? [start + a, start + c, start + b] : [start + a, start + b, start + c]));
}

/**
 * A slab of any outline [[x, y], …] (counter-clockwise), with a profile round its edge: [[how far in, z, round], …] from its back to its front. Both sides are shut.
 */
export function slab(outline, profile, { parts = 4 } = {}) {
  const line = soften(profile, parts);
  const n = outline.length;
  const ways = outline.map((_, i) => {
    const [a, b] = [outline[(i + n - 1) % n], outline[(i + 1) % n]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
  });
  const loopAt = (inset) => outline.map(([x, y], i) => [x - ways[i][0] * inset, y - ways[i][1] * inset]);
  const out = { position: [], uv: [], edge: [], index: [] };
  let along = 0;
  line.forEach(([inset, z, e], j) => {
    if (j) along += Math.hypot(inset - line[j - 1][0], z - line[j - 1][1]);
    const loop = loopAt(inset);
    let run = 0;
    [...loop, loop[0]].forEach(([x, y], i, all) => {
      if (i) run += Math.hypot(x - all[i - 1][0], y - all[i - 1][1]);
      out.position.push(x, y, z);
      out.uv.push(run, along);
      out.edge.push(e);
    });
    if (!j) return;
    const [a, b] = [(j - 1) * (n + 1), j * (n + 1)];
    for (let i = 0; i < n; i++) out.index.push(a + i, a + i + 1, b + i, a + i + 1, b + i + 1, b + i);
  });
  const [first, last] = [line[0], line.at(-1)];
  cap(out, loopAt(first[0]).map(([x, y]) => [x, y, first[1]]), true);
  cap(out, loopAt(last[0]).map(([x, y]) => [x, y, last[1]]));
  return build(out);
}

/** A closed line through points, `n` pieces: an outline for `slab`. */
export function through(points, n = 96) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal');
  return curve.getSpacedPoints(n).slice(0, n).map(({ x, y }) => [x, y]);
}
