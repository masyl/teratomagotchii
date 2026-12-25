import * as THREE from 'three';
import { corners, loose, needed, turns } from './loose.js';

/**
 * Shapes with the cm of their surface as `uv`, and an attribute `edge` (0..1: how much of an edge a spot is) for what wears off there. +Y is up, lengths are cm.
 * How fine one is made: as it is asked for, or less where the level lets it be (loose.js).
 */

const finish = (geometry, edge) => {
  if (edge) geometry.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 1));
  return geometry;
};

/** A block with round edges: `size` [w, h, d], `round` cm. `parts`: how many flat pieces each edge has at the most. Its uv run along the longest side of each face when `grain`. */
export function block([w, h, d], round = 0.3, { parts: asked = 3, seams = [1, 1, 1] } = {}) {
  const parts = corners(asked, round);
  if (loose.cm > 0.04) seams = [1, 1, 1];
  if (parts === 1 && Math.max(...seams) === 1) return bevelled([w, h, d], Math.min(round, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));
  // Too small to be seen round: a plain box, its faces a little apart in light.
  const r = parts ? Math.min(round, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3) : 0;
  const [points, normals, uvs, edges, index] = [[], [], [], [], []];
  const half = [w / 2, h / 2, d / 2];
  const line = (long, seam) => {
    const out = [];
    if (!parts) return Array.from({ length: seam + 1 }, (_, i) => [-long + (2 * long * i) / seam, 0]);
    for (let i = 0; i <= parts; i++) out.push([-long + r * (1 - Math.cos((i / parts) * Math.PI * 0.5)), 1 - i / parts]);
    for (let i = 1; i < seam; i++) out.push([-long + r + ((2 * long - 2 * r) * i) / seam, 0]);
    for (let i = parts; i >= 0; i--) out.push([long - r * (1 - Math.cos((i / parts) * Math.PI * 0.5)), 1 - i / parts]);
    return out;
  };
  for (let axis = 0; axis < 3; axis++) for (const side of [-1, 1]) {
    // The two directions along the face: u the longer one.
    let [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    if (half[u] < half[v]) [u, v] = [v, u];
    const [us, vs] = [line(half[u], seams[u]), line(half[v], seams[v])];
    const start = points.length / 3;
    for (const [b, eb] of vs) for (const [a, ea] of us) {
      const p = [0, 0, 0];
      p[axis] = side * half[axis];
      p[u] = a;
      p[v] = b;
      const core = p.map((x, i) => Math.max(-half[i] + r, Math.min(half[i] - r, x)));
      const n = new THREE.Vector3(...p.map((x, i) => x - core[i]));
      if (n.lengthSq() < 1e-12) n.setComponent(axis, side);
      n.normalize();
      points.push(...core.map((x, i) => x + n.getComponent(i) * r));
      normals.push(n.x, n.y, n.z);
      uvs.push(a + half[u], b + half[v] + axis * 7.3 + side * 3.1);
      edges.push(Math.max(ea, eb));
    }
    const wide = us.length;
    const up = new THREE.Vector3().setComponent(u, 1).cross(new THREE.Vector3().setComponent(v, 1)).getComponent(axis) * side > 0;
    for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < wide - 1; i++) {
      const o = start + j * wide + i;
      index.push(...(up ? [o, o + 1, o + wide, o + 1, o + wide + 1, o + wide] : [o, o + wide, o + 1, o + 1, o + wide, o + wide + 1]));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return finish(geometry, edges);
}

/** A block whose edges are one flat piece each: 44 triangles. The light goes round them all the same, as each corner has the normal of its face. */
function bevelled(size, r) {
  const half = size.map((v) => v / 2);
  const [points, normals, uvs, edges, index] = [[], [], [], [], []];
  /** The corner toward the signs `s`, as it is on the face `axis`. */
  const spot = (axis, s, e) => {
    const p = s.map((v, i) => v * (half[i] - (i === axis ? 0 : r)));
    let [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    if (half[u] < half[v]) [u, v] = [v, u];
    points.push(...p);
    normals.push(...s.map((one, i) => (i === axis ? one : 0)));
    uvs.push(p[u] + half[u], p[v] + half[v] + axis * 7.3 + s[axis] * 3.1);
    edges.push(e);
    return points.length / 3 - 1;
  };
  const three = (a, b, c) => {
    const at = (i) => points.slice(i * 3, i * 3 + 3);
    const [p, q, s] = [at(a), at(b), at(c)];
    const [u, v] = [[0, 1, 2].map((i) => q[i] - p[i]), [0, 1, 2].map((i) => s[i] - p[i])];
    const out = (u[1] * v[2] - u[2] * v[1]) * (p[0] + q[0] + s[0]) + (u[2] * v[0] - u[0] * v[2]) * (p[1] + q[1] + s[1]) + (u[0] * v[1] - u[1] * v[0]) * (p[2] + q[2] + s[2]);
    index.push(...(out > 0 ? [a, b, c] : [a, c, b]));
  };
  const four = (a, b, c, d) => (three(a, b, c), three(b, d, c));
  for (let a = 0; a < 3; a++) {
    const [b, c] = [(a + 1) % 3, (a + 2) % 3];
    const signs = (x, y, z) => { const s = [0, 0, 0]; s[a] = x; s[b] = y; s[c] = z; return s; };
    for (const x of [-1, 1]) {
      four(...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([y, z]) => spot(a, signs(x, y, z), 0)));
      // The edge between this face and the one along b.
      for (const y of [-1, 1]) four(spot(a, signs(x, y, -1), 0.6), spot(b, signs(x, y, -1), 0.6), spot(a, signs(x, y, 1), 0.6), spot(b, signs(x, y, 1), 0.6));
    }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) three(...[0, 1, 2].map((axis) => spot(axis, [x, y, z], 0.6)));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return finish(geometry, edges);
}

/** Round corners for a line of [r, y] points: [r, y, round]. → many points, with how much of an edge each is. */
export function soften(line, asked = 6) {
  const out = [];
  line.forEach(([x, y, round = 0], i) => {
    const [a, b] = [line[i - 1], line[i + 1]];
    const parts = round && a && b ? corners(asked, round) : 0;
    if (!parts) return void out.push([x, y, round && !loose.cm ? 1 : 0]);
    const [u, v] = [[a[0] - x, a[1] - y], [b[0] - x, b[1] - y]];
    const [lu, lv] = [Math.hypot(...u), Math.hypot(...v)];
    const k = Math.min(round, lu * 0.49, lv * 0.49);
    const [p, q] = [[x + (u[0] / lu) * k, y + (u[1] / lu) * k], [x + (v[0] / lv) * k, y + (v[1] / lv) * k]];
    for (let j = 0; j <= parts; j++) {
      const t = j / parts;
      out.push([(1 - t) ** 2 * p[0] + 2 * t * (1 - t) * x + t * t * q[0], (1 - t) ** 2 * p[1] + 2 * t * (1 - t) * y + t * t * q[1], 4 * t * (1 - t)]);
    }
  });
  return out;
}
/** At more than this a corner of a line is a corner, and light does not go round it. */
const SHARP = 0.72;
/**
 * The points of a soft line that are needed. Where it is made with fewer than were asked, one at a sharp corner is there twice, once for each side: `cuts` has the
 * number of the second. → { points, cuts }
 */
function lineOf(line, parts) {
  const all = soften(line, parts);
  if (!loose.cm) return { points: all, cuts: new Set() };
  // How much of an edge it is counts too: what wears off there must not run along the whole of it.
  const kept = needed([all.map(([x, y, e]) => [x, y, e * loose.cm])], loose.cm * 0.7).map((i) => all[i]).filter(([x, y], i, list) => !i || Math.hypot(x - list[i - 1][0], y - list[i - 1][1]) > 1e-5);
  const [points, cuts] = [[], new Set()];
  kept.forEach((p, i) => {
    points.push(p);
    const [a, b] = [kept[i - 1], kept[i + 1]];
    if (!a || !b) return;
    const [u, v] = [[p[0] - a[0], p[1] - a[1]], [b[0] - p[0], b[1] - p[1]]];
    if ((u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v)) < SHARP) cuts.add(points.push(p) - 1);
  });
  return { points, cuts };
}

/**
 * Turned on a wheel: `line` [[r, y, round], …] from the foot outside up and down again inside. `bend(p, angle, t)`: moves a point, for what is not quite round.
 * uv: cm round it (at its widest) and along the line.
 */
export function turned(line, { sides: asked = 64, bend = null, parts = 6 } = {}) {
  const { points, cuts } = lineOf(line, parts);
  const widest = Math.max(...points.map(([r]) => r));
  const sides = turns(asked, bend ? widest * 2 : widest, 6);
  // Whole cm round it, so that a tile of whole cm has no seam where the ends meet.
  const long = Math.round(2 * Math.PI * widest);
  const geometry = new THREE.BufferGeometry();
  const [position, uv, edge, index] = [[], [], [], []];
  let along = 0;
  points.forEach(([r, y, e], j) => {
    if (j) along += Math.hypot(r - points[j - 1][0], y - points[j - 1][1]);
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const p = new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r);
      bend?.(p, a, along);
      position.push(p.x, p.y, p.z);
      uv.push((i / sides) * long, along);
      edge.push(e);
    }
  });
  const wide = sides + 1;
  for (let j = 0; j < points.length - 1; j++) for (let i = 0; i < sides; i++) {
    if (cuts.has(j + 1)) break;
    const o = j * wide + i;
    // On the axis a side has one point only.
    if (!loose.cm || points[j][0] > 1e-4) index.push(o, o + 1, o + wide);
    if (!loose.cm || points[j + 1][0] > 1e-4) index.push(o + 1, o + wide + 1, o + wide);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  // The first and the last line of points are the same.
  const n = geometry.attributes.normal;
  for (let j = 0; j < points.length; j++) {
    const [a, b] = [j * wide, j * wide + sides];
    const v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    if (points[j][0] < 1e-4) v.set(0, Math.sign(v.y) || 1, 0);
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  }
  return finish(geometry, edge);
}

/** A pipe or a cord along points: `thick` cm of its half width, or a function of 0..1 along it. */
export function pipe(points, thick, { sides: asked = 12, steps = points.length * 8, closed = false, flat = 1 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed);
  const frames = curve.computeFrenetFrames(steps, closed);
  const long = curve.getLength();
  const [position, uv, index] = [[], [], []];
  const wideAt = typeof thick === 'function' ? thick : () => thick;
  const spots = Array.from({ length: steps + 1 }, (_, j) => curve.getPointAt(j / steps));
  const rows = loose.cm ? needed([spots.map((p, j) => [p.x, p.y, p.z, wideAt(j / steps)])]) : spots.map((_, j) => j);
  const sides = turns(asked, loose.cm ? Math.max(...rows.map((j) => wideAt(j / steps))) : 1);
  for (const j of rows) {
    const at = spots[j];
    const r = wideAt(j / steps);
    const [n, b] = [frames.normals[j], frames.binormals[j]];
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const [c, s] = [Math.cos(a) * r, Math.sin(a) * r * flat];
      position.push(at.x + n.x * c + b.x * s, at.y + n.y * c + b.y * s, at.z + n.z * c + b.z * s);
      uv.push((j / steps) * long, (i / sides) * 2 * Math.PI * wideAt(0.5));
    }
  }
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < sides; i++) {
    const o = j * (sides + 1) + i;
    index.push(o, o + 1, o + sides + 1, o + 1, o + sides + 2, o + sides + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** A flat outline (THREE.Shape), `thick` cm, its edges round. Lies in x and y, +Z in front. */
export function cut(shape, thick, round = 0.05, { parts: asked = 2, curve = 24 } = {}) {
  const parts = corners(asked, round);
  if (!parts) round = 0;
  if (loose.cm) curve = Math.max(3, Math.round(curve * Math.min(1, 0.02 / loose.cm + 0.12)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: Math.max(1e-3, thick - 2 * round), bevelEnabled: round > 0, bevelSize: round, bevelThickness: round, bevelOffset: -round, bevelSegments: parts, curveSegments: curve });
  geometry.translate(0, 0, round);
  return geometry;
}

/**
 * A sheet of cloth or paper with a thickness: `size` [w, d] cm, `cells` [n, m]; `at(u, v)` → [x, y, z] of its middle, u and v in cm from its middle. Both sides and a
 * round hem are one skin. `puff(u, v)`: more thickness there, cm. lies: on something, so that nobody sees its other side: on a phone it has none.
 */
export function sheet([w, d], [n, m], thick, at, { puff = null, hem: asked = 3, lies = false } = {}) {
  const hem = corners(asked, thick / 2) || 1;
  const [position, uv, index] = [[], [], []];
  const point = (u, v) => new THREE.Vector3(...at(u, v));
  const normal = (u, v) => {
    const e = 0.02;
    return point(u + e, v).sub(point(u - e, v)).cross(point(u, v + e).sub(point(u, v - e))).normalize().negate();
  };
  // Across: over the top from one hem to the other, then back underneath.
  const [us, vs] = [[w, n], [d, m]].map(([long, many]) => Array.from({ length: many + 1 }, (_, i) => -long / 2 + (long * i) / many));
  const [across, along] = loose.cm ? threads(us, vs, at, puff) : [us, vs];
  const ring = [];
  for (const u of across) ring.push([u, 1]);
  for (let i = 1; i < hem; i++) ring.push([w / 2, Math.cos((i / hem) * Math.PI)]);
  const open = lies && loose.cm > 0.04;
  if (open) ring.push([w / 2, -1]), ring.unshift([-w / 2, -1]);
  else {
    for (const u of [...across].reverse()) ring.push([u, -1]);
    for (let i = 1; i < hem; i++) ring.push([-w / 2, -Math.cos((i / hem) * Math.PI)]);
  }
  const round = open ? ring : [...ring, ring[0]];
  const rows = [];
  for (let i = 1; i <= hem; i++) rows.push([-d / 2, Math.sin(((i - 1) / hem) * Math.PI * 0.5)]);
  for (const v of along) rows.push([v, 1]);
  for (let i = hem - 1; i >= 0; i--) rows.push([d / 2, Math.sin((i / hem) * Math.PI * 0.5)]);
  for (const [v, k] of rows) round.forEach(([u, side], i) => {
    const p = point(u, v);
    const up = normal(u, v);
    const t = (thick / 2 + (puff ? puff(u, v) : 0)) * k * side;
    const out = (Math.abs(u) >= w / 2 - 1e-6 ? Math.sqrt(Math.max(0, 1 - side * side)) * thick * 0.5 * Math.sign(u) : 0) * k;
    p.addScaledVector(up, t);
    if (out) p.addScaledVector(point(u + 0.02, v).sub(point(u - 0.02, v)).normalize(), out);
    position.push(p.x, p.y, p.z);
    uv.push(u + w / 2 + (side < 0 ? 0.37 : 0), v + d / 2);
  });
  const wide = round.length;
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < wide - 1; i++) {
    const o = j * wide + i;
    index.push(o, o + wide, o + 1, o + 1, o + wide, o + wide + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Which of the threads of a sheet are needed, each way. */
function threads(us, vs, at, puff) {
  const some = (list) => [0, 0.13, 0.29, 0.5, 0.64, 0.83, 1].map((k) => list[Math.round(k * (list.length - 1))]);
  const spot = (u, v) => (puff ? [...at(u, v), puff(u, v)] : at(u, v));
  return [
    needed(some(vs).map((v) => us.map((u) => spot(u, v)))).map((i) => us[i]),
    needed(some(us).map((u) => vs.map((v) => spot(u, v)))).map((i) => vs[i]),
  ];
}

/** Moves every point of a shape: `move(p, n)` changes p; points at one place move together. Then the shape is smooth again. */
export function carve(geometry, move, { smooth = true } = {}) {
  const { position, normal } = geometry.attributes;
  const [p, n] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    n.fromBufferAttribute(normal, i);
    move(p, n);
    position.setXYZ(i, p.x, p.y, p.z);
  }
  if (smooth) smoothen(geometry);
  return geometry;
}
/** Normals over the seams of a shape: points at one place get one. */
export function smoothen(geometry) {
  geometry.computeVertexNormals();
  const { position, normal } = geometry.attributes;
  const at = new Map();
  const keys = [];
  for (let i = 0; i < position.count; i++) {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 2000)).join();
    keys.push(key);
    const sum = at.get(key) ?? [0, 0, 0];
    sum[0] += normal.getX(i);
    sum[1] += normal.getY(i);
    sum[2] += normal.getZ(i);
    at.set(key, sum);
  }
  keys.forEach((key, i) => {
    const s = at.get(key);
    const l = Math.hypot(...s) || 1;
    normal.setXYZ(i, s[0] / l, s[1] / l, s[2] / l);
  });
  return geometry;
}

/** A moulding: `profile` [[out, up, round], …] along x, `long` cm, its ends shut. Its back is at z = 0. */
export function strip(profile, long, { parts = 3 } = {}) {
  const { points: line, cuts } = lineOf(profile, parts);
  const [position, uv, edge, index] = [[], [], [], []];
  let along = 0;
  line.forEach(([z, y, e], j) => {
    if (j) along += Math.hypot(z - line[j - 1][0], y - line[j - 1][1]);
    for (const x of [0, long]) {
      position.push(x - long / 2, y, z);
      uv.push(x, along);
      edge.push(e);
    }
    if (j && !cuts.has(j)) {
      const o = (j - 1) * 2;
      index.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return finish(geometry, edge);
}

/** A flat piece of [w, h] cm that looks to +Z, its middle at 0; uv from its lower left corner, plus `from`. cells: how often it is cut. */
export function flat([w, h], { from = [0, 0], cells = [1, 1] } = {}) {
  const geometry = new THREE.PlaneGeometry(w, h, ...cells);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) + w / 2 + from[0], position.getY(i) + h / 2 + from[1]);
  return geometry;
}

/** A ball, uv in cm: whole turns of a tile meet at its back. */
export function ball(r, { sides: asked = 48 } = {}) {
  const sides = turns(asked, r, 6);
  const geometry = new THREE.SphereGeometry(r, sides, Math.round(sides / 1.6));
  const { uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.round(2 * Math.PI * r), uv.getY(i) * Math.PI * r);
  return geometry;
}

/** three.js's own round shapes, no finer than is seen. One of radius 1 is made to be stretched: it says itself how large it gets. */
export const sphere = (r, wide, high, ...part) => {
  const n = turns(wide, r === 1 ? 4 : r, 5);
  return new THREE.SphereGeometry(r, n, Math.min(high, Math.max(3, Math.round((high * n) / wide))), ...part);
};
export const torus = (r, thick, sides, long, ...part) => new THREE.TorusGeometry(r, thick, turns(sides, thick, 4), turns(long, r, 6), ...part);
export const capsule = (r, long, caps, sides) => {
  const n = turns(sides, r, 6);
  return new THREE.CapsuleGeometry(r, long, loose.cm ? Math.min(caps, Math.max(2, Math.round(n / 4))) : caps, n);
};

/** A cushion, a sponge, a stone: a block cut finely enough to be carved. `round`: of its edges, cm; `cell`: how fine, cm; `move(p, n)`: as in `carve`. uv: cm of each side. */
export function lump([w, h, d], round, { cell = 0.25, move = null } = {}) {
  const wide = loose.cm ? Math.max(cell, 1.25 * Math.sqrt(8 * loose.cm * Math.min(round, 4))) : cell;
  const cells = [w, h, d].map((v) => Math.max(2, Math.round(v / wide)));
  const geometry = new THREE.BoxGeometry(w, h, d, ...cells);
  const { position, normal, uv } = geometry.attributes;
  const half = new THREE.Vector3(w, h, d).multiplyScalar(0.5);
  const within = half.clone().subScalar(round).max(new THREE.Vector3(1e-3, 1e-3, 1e-3));
  const [p, q] = [new THREE.Vector3(), new THREE.Vector3()];
  const edge = [];
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    const side = Math.abs(normal.getX(i)) > 0.5 ? [p.z, p.y] : Math.abs(normal.getY(i)) > 0.5 ? [p.x, p.z] : [p.x, p.y];
    uv.setXY(i, side[0] + w, side[1] + d + h);
    q.copy(p).clamp(within.clone().negate(), within);
    p.sub(q);
    const l = p.length();
    edge.push(Math.min(1, Math.max(0, (l / round - 1) * 2.6)));
    if (l > 1e-6) p.multiplyScalar(Math.min(1, round / l));
    p.add(q);
    position.setXYZ(i, p.x, p.y, p.z);
  }
  smoothen(geometry);
  if (move) carve(geometry, move);
  return finish(geometry, edge);
}

/**
 * How a cloth lies in folds, for `sheet`: `layers` of `run` cm on top of each other, `gap` between them. → { long, at(u, v), layer(v) }: `sheet([w, long], …, at)`.
 * sag(u, z, layer): cm that it lies higher or lower.
 */
export function folds({ run, layers = 2, gap = 1, sag = () => 0 }) {
  const r = gap / 2, bow = Math.PI * r, long = layers * run + (layers - 1) * bow;
  const layer = (v) => Math.min(layers - 1, Math.max(0, Math.floor((v + long / 2) / (run + bow))));
  return {
    long, layer,
    at(u, v) {
      const k = layer(v);
      const t = v + long / 2 - k * (run + bow), way = k % 2 ? -1 : 1;
      const [a, z] = t <= run ? [0, t - run / 2] : [(t - run) / r, run / 2 + r * Math.sin((t - run) / r)];
      const y = k * gap + r * (1 - Math.cos(a));
      return [u + 0.05 * Math.sin(v * 0.9 + k), y + sag(u, way * z, k + a / Math.PI), way * z];
    },
  };
}

const KEEP = { position: 3, normal: 3, uv: 2, edge: 1 };
/** Many shapes as one: [[geometry, { at, turn (degrees), size }], …]. The single ones are freed. */
export function merge(parts) {
  const out = Object.fromEntries(Object.keys(KEEP).map((key) => [key, []]));
  const index = [];
  let start = 0;
  for (const [geometry, { at = [0, 0, 0], turn = [0, 0, 0], size = 1, matrix = null } = {}] of parts) {
    const m = matrix ?? new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn.map((v) => THREE.MathUtils.degToRad(v)), 'YXZ')), new THREE.Vector3(...[size, size, size].map((v, i) => (Array.isArray(v) ? v[i] : v))));
    geometry.applyMatrix4(m);
    const n = geometry.attributes.position.count;
    for (const [key, size_] of Object.entries(KEEP)) {
      const one = geometry.attributes[key];
      for (let i = 0; i < n * size_; i++) out[key].push(one ? one.array[i] : 0);
    }
    const own = geometry.index ? geometry.index.array : Array.from({ length: n }, (_, i) => i);
    for (const i of own) index.push(i + start);
    start += n;
    geometry.dispose();
  }
  const all = new THREE.BufferGeometry();
  for (const [key, size] of Object.entries(KEEP)) all.setAttribute(key, new THREE.Float32BufferAttribute(out[key], size));
  all.setIndex(index);
  return all;
}
