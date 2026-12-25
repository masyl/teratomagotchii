import * as THREE from 'three';

/**
 * Rays through the still things of the room, on the graphics card (docs/REALROOM.md part 4.2): triangles in a tree of boxes, both in one texture of floats.
 * They are for the light that goes from wall to wall, not for the picture: a few thousand triangles are enough.
 */
const WIDE = 1024;
const MOST = 4; // triangles in a leaf

/**
 * triangles: Float32Array, nine numbers each, world space; tints: three each, 0..1 linear. A tint of −1: it does not stop light (a pane).
 * → { texture, nodes, count, dispose() }
 */
export function createTree(triangles, tints) {
  const count = triangles.length / 9;
  const order = Uint32Array.from({ length: count }, (_, i) => i);
  const middle = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) for (let a = 0; a < 3; a++) middle[i * 3 + a] = (triangles[i * 9 + a] + triangles[i * 9 + 3 + a] + triangles[i * 9 + 6 + a]) / 3;
  /** Depth first: a node that is missed is skipped with all that is in it. { box, first, count, skip } */
  const nodes = [];
  (function split(from, to) {
    const node = { least: [1e9, 1e9, 1e9], most: [-1e9, -1e9, -1e9], first: from, count: 0, skip: 0 };
    const [low, high] = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]];
    for (let k = from; k < to; k++) for (let a = 0; a < 3; a++) {
      const t = order[k];
      for (let c = 0; c < 3; c++) {
        const v = triangles[t * 9 + c * 3 + a];
        node.least[a] = Math.min(node.least[a], v);
        node.most[a] = Math.max(node.most[a], v);
      }
      low[a] = Math.min(low[a], middle[t * 3 + a]);
      high[a] = Math.max(high[a], middle[t * 3 + a]);
    }
    nodes.push(node);
    if (to - from <= MOST) node.count = to - from;
    else {
      // Where the two boxes are smallest for what is in them.
      let [best, half, chosen] = [Infinity, (from + to) >> 1, null];
      const n = to - from;
      for (let axis = 0; axis < 3; axis++) {
        if (high[axis] - low[axis] < 1e-6) continue;
        const sorted = order.slice(from, to).sort((a, b) => middle[a * 3 + axis] - middle[b * 3 + axis]);
        const sweep = (back) => {
          const [l, m, out] = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9], new Float32Array(n)];
          for (let i = 0; i < n; i++) {
            const t = sorted[back ? n - 1 - i : i];
            for (let c = 0; c < 9; c++) {
              l[c % 3] = Math.min(l[c % 3], triangles[t * 9 + c]);
              m[c % 3] = Math.max(m[c % 3], triangles[t * 9 + c]);
            }
            const [x, y, z] = m.map((v, a) => v - l[a]);
            out[i] = x * y + y * z + z * x;
          }
          return out;
        };
        const [a, b] = [sweep(false), sweep(true)];
        for (let i = 1; i < n; i++) {
          const cost = a[i - 1] * i + b[n - i - 1] * (n - i);
          if (cost < best) [best, half, chosen] = [cost, from + i, sorted];
        }
      }
      if (chosen) order.set(chosen, from);
      split(from, half);
      split(half, to);
    }
    node.skip = nodes.length;
  })(0, count);

  const texels = nodes.length * 2 + count * 3;
  const high = Math.ceil(texels / WIDE);
  const data = new Float32Array(WIDE * high * 4);
  const start = nodes.length * 2;
  nodes.forEach((n, i) => {
    data.set([...n.least, n.count ? -(start + n.first * 3) : 0], i * 8);
    data.set([...n.most, n.count ? n.count + n.skip * 8 : n.skip * 8], i * 8 + 4);
  });
  order.forEach((t, i) => {
    const o = (start + i * 3) * 4;
    for (let c = 0; c < 3; c++) {
      for (let a = 0; a < 3; a++) data[o + c * 4 + a] = triangles[t * 9 + c * 3 + a];
      data[o + c * 4 + 3] = tints[t * 3 + c];
    }
  });
  const texture = new THREE.DataTexture(data, WIDE, high, THREE.RGBAFormat, THREE.FloatType);
  texture.needsUpdate = true;
  return { texture, nodes: nodes.length, count, dispose: () => texture.dispose() };
}

/** `bool trace(from, way, most, any, out Hit)`: the first thing on a ray, or with `any` whether there is one. */
export const TRACE_GLSL = /* glsl */ `
uniform highp sampler2D uTree;
uniform int uNodes;
struct Hit { float far; vec3 n; vec3 tint; bool back; };
vec4 leafOf(int i) { return texelFetch(uTree, ivec2(i & ${WIDE - 1}, i / ${WIDE}), 0); }
bool trace(vec3 from, vec3 way, float most, bool any, out Hit hit) {
  vec3 inv = 1.0 / (way + vec3(equal(way, vec3(0.0))) * 1e-8);
  hit.far = most;
  bool found = false;
  int i = 0;
  for (int guard = 0; guard < 4096 && i < uNodes; guard++) {
    vec4 a = leafOf(i * 2), b = leafOf(i * 2 + 1);
    vec3 t0 = (a.xyz - from) * inv, t1 = (b.xyz - from) * inv;
    vec3 lo = min(t0, t1), hi = max(t0, t1);
    int w = int(b.w);
    if (max(max(lo.x, lo.y), max(lo.z, 0.0)) > min(min(hi.x, hi.y), min(hi.z, hit.far))) { i = w >> 3; continue; }
    if (a.w < 0.0) {
      int first = int(-a.w), n = w & 7;
      for (int k = 0; k < n; k++) {
        vec4 p = leafOf(first + k * 3), q = leafOf(first + k * 3 + 1), r = leafOf(first + k * 3 + 2);
        vec3 e = q.xyz - p.xyz, f = r.xyz - p.xyz;
        vec3 c = cross(way, f);
        float d = dot(e, c);
        if (abs(d) < 1e-9) continue;
        vec3 s = from - p.xyz;
        float u = dot(s, c) / d;
        if (u < 0.0 || u > 1.0) continue;
        vec3 g = cross(s, e);
        float v = dot(way, g) / d;
        if (v < 0.0 || u + v > 1.0) continue;
        float t = dot(f, g) / d;
        if (t < 1e-3 || t >= hit.far) continue;
        found = true;
        if (any) return true;
        hit.far = t;
        hit.back = d < 0.0;
        hit.n = normalize(cross(e, f)) * (hit.back ? -1.0 : 1.0);
        hit.tint = vec3(p.w, q.w, r.w);
      }
      i = w >> 3;
    } else i++;
  }
  return found;
}
`;

/**
 * The triangles of what stands still under `root`: every mesh with `userData.still`. `userData.still.shape`: a simpler geometry in its place; `.tint`: its colour
 * on the whole, linear; `.shuts: false`: light goes through.
 */
export function gather(root) {
  const [points, tints] = [[], []];
  const v = new THREE.Vector3();
  const heavy = [];
  root.updateWorldMatrix(true, true);
  root.traverse((mesh) => {
    const still = mesh.userData.still;
    if (!mesh.isMesh || !still || still.shuts === false) return;
    const { position } = (still.shape ?? mesh.geometry).attributes;
    const { index } = still.shape ?? mesh.geometry;
    const n = index ? index.count : position.count;
    heavy.push([mesh.name || mesh.parent.name, n / 3]);
    const turned = mesh.matrixWorld.determinant() < 0;
    for (let i = 0; i < n; i += 3) {
      for (const k of turned ? [0, 2, 1] : [0, 1, 2]) {
        v.fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld);
        points.push(v.x, v.y, v.z);
      }
      tints.push(...still.tint);
    }
  });
  return Object.assign(createTree(new Float32Array(points), new Float32Array(tints)), { heavy: heavy.sort((a, b) => b[1] - a[1]) });
}
