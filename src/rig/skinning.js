/**
 * Skin weights for the polygonised glove, and CPU dual-quaternion skinning.
 *
 * Weights: every vertex belongs to one part (nearest primitive, see HandSDF.part). A finger's
 * vertices are weighted along that finger's own chain only (<f>_cmc → mcp → pip → dip), the
 * thumb's along hand → thumb_cmc → mcp → ip, with smooth blends across each joint. Palm vertices
 * take hand + the four <f>_cmc bones (so ring/pinky cmc flex cups the palm), and fade into a
 * finger's chain right next to its root (knuckles). The thumb, fused into the palm along its
 * metacarpal, cross-fades with the palm by distance along the surface: wide over the thenar so a
 * swinging thumb stretches a smooth web instead of folding. Both sides of that seam mix in the same
 * palm field, so it stays closed whatever the metacarpals do. No weight ever crosses from one digit
 * to another.
 */
import * as THREE from 'three';
import { BONES, BONE_MAP, FINGERS, THUMB_SPEC, FINGER_SPECS } from './spec.js';
import { GLOVE } from './sdf.js';

/** Joint blend half-width as a fraction of the local radius. */
const JOINT_BLEND = 0.6;
/** Thenar blend (hand → thumb_cmc) around the CMC: [below, above] as fractions of its radius. */
const THENAR_BLEND = [1.0, 0.8];
/** How much less the back of the hand follows the thumb than the palm side does. */
const THENAR_BACK = 0.6;
/** Palm: hand → <f>_cmc ramp above the metacarpal bases (u), and lateral falloff (u). */
const CMC_RAMP = [-4, 16];
const CMC_SIGMA = 7.5;
/** Palm vertices follow a finger chain when this close to it (multiple of the finger blend k). */
const NEAR_FINGER = 1.25;
/**
 * Thumb/palm seam cross-fade, as distances along the surface (u): on the palm side, [around the
 * thenar, beside the phalanges (crotch)]; on the thumb side.
 */
const THUMB_SEAM = { palmSide: [32, 18], thumbSide: 10 };

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const boneIndex = new Map(BONES.map((b, i) => [b.name, i]));

function makeChain(names, origin, dir, joints, radii, blendLo, blendHi) {
  return {
    bones: names.map((n) => boneIndex.get(n)),
    origin,
    dir,
    joints,
    lo: joints.map((j, i) => j - radii[i] * blendLo[i]),
    hi: joints.map((j, i) => j + radii[i] * blendHi[i]),
    dist: new Float64Array(names.length),
  };
}

function buildChains() {
  const fingers = FINGERS.map((f) => {
    const s = FINGER_SPECS[f];
    const mcp = BONE_MAP.get(`${f}_mcp`);
    const b = JOINT_BLEND;
    return makeChain(
      [`${f}_cmc`, `${f}_mcp`, `${f}_pip`, `${f}_dip`],
      mcp.head,
      mcp.dir,
      [0, s.lengths[0], s.lengths[0] + s.lengths[1]],
      [s.radii[0], s.radii[1], s.radii[2]],
      [b, b, b],
      [b, b, b],
    );
  });
  const t = THUMB_SPEC;
  const cmc = BONE_MAP.get('thumb_cmc');
  const b = JOINT_BLEND;
  const thumb = makeChain(
    ['hand', 'thumb_cmc', 'thumb_mcp', 'thumb_ip'],
    cmc.head,
    cmc.dir,
    [0, t.lengths[0], t.lengths[0] + t.lengths[1]],
    [t.radii[0], t.radii[1], t.radii[2]],
    [THENAR_BLEND[0], b, b],
    [THENAR_BLEND[1], b, b],
  );
  return { fingers, thumb };
}

/** Distribution over a chain's bones at a point (layered blends across each joint). */
function chainAt(chain, x, y, z) {
  const o = chain.origin;
  const d = chain.dir;
  const s = (x - o[0]) * d[0] + (y - o[1]) * d[1] + (z - o[2]) * d[2];
  const dist = chain.dist;
  dist.fill(0);
  dist[0] = 1;
  for (let j = 0; j < chain.joints.length; j++) {
    const t = smoothstep(chain.lo[j], chain.hi[j], s);
    if (t <= 0) break;
    for (let m = 0; m <= j; m++) dist[m] *= 1 - t;
    dist[j + 1] = t;
  }
  return dist;
}

function addChain(w, chain, amount, x, y, z) {
  if (amount <= 0) return;
  const dist = chainAt(chain, x, y, z);
  for (let m = 0; m < dist.length; m++) w[chain.bones[m]] += amount * dist[m];
}

/** XY distance from (x, y) to the segment a→b. */
function segmentDistance2D(x, y, a, b) {
  const bx = b[0] - a[0];
  const by = b[1] - a[1];
  const t = Math.min(1, Math.max(0, ((x - a[0]) * bx + (y - a[1]) * by) / (bx * bx + by * by)));
  return Math.hypot(x - a[0] - bx * t, y - a[1] - by * t);
}

/** Vertex adjacency (CSR) with edge lengths, from a triangle index. */
function buildAdjacency(positions, indices, count) {
  const offset = new Uint32Array(count + 1);
  for (let i = 0; i < indices.length; i++) offset[indices[i] + 1] += 2;
  for (let v = 0; v < count; v++) offset[v + 1] += offset[v];
  const fill = offset.slice(0, count);
  const next = new Uint32Array(offset[count]);
  const length = new Float32Array(offset[count]);
  const link = (a, b) => {
    const dx = positions[a * 3] - positions[b * 3];
    const dy = positions[a * 3 + 1] - positions[b * 3 + 1];
    const dz = positions[a * 3 + 2] - positions[b * 3 + 2];
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    next[fill[a]] = b;
    length[fill[a]++] = d;
    next[fill[b]] = a;
    length[fill[b]++] = d;
  };
  for (let t = 0; t < indices.length; t += 3) {
    link(indices[t], indices[t + 1]);
    link(indices[t + 1], indices[t + 2]);
    link(indices[t + 2], indices[t]);
  }
  return { offset, next, length };
}

/** Distance along the surface (mesh edges) from every vertex to the nearest source, up to maxDist. */
function geodesic(adj, isSource, maxDist) {
  const count = isSource.length;
  const dist = new Float32Array(count).fill(Infinity);
  // Binary min-heap of (distance, vertex) with lazy deletion.
  let heapD = new Float32Array(1024);
  let heapV = new Uint32Array(1024);
  let size = 0;
  const push = (d, v) => {
    if (size === heapD.length) {
      const nd = new Float32Array(size * 2);
      nd.set(heapD);
      heapD = nd;
      const nv = new Uint32Array(size * 2);
      nv.set(heapV);
      heapV = nv;
    }
    let i = size++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapD[p] <= d) break;
      heapD[i] = heapD[p];
      heapV[i] = heapV[p];
      i = p;
    }
    heapD[i] = d;
    heapV[i] = v;
  };
  const pop = () => {
    const top = heapV[0];
    const d = heapD[--size];
    const v = heapV[size];
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= size) break;
      if (c + 1 < size && heapD[c + 1] < heapD[c]) c++;
      if (heapD[c] >= d) break;
      heapD[i] = heapD[c];
      heapV[i] = heapV[c];
      i = c;
    }
    heapD[i] = d;
    heapV[i] = v;
    return top;
  };
  for (let v = 0; v < count; v++) {
    if (isSource[v]) {
      dist[v] = 0;
      push(0, v);
    }
  }
  while (size > 0) {
    const d0 = heapD[0];
    const v = pop();
    if (d0 > dist[v]) continue;
    for (let e = adj.offset[v]; e < adj.offset[v + 1]; e++) {
      const u = adj.next[e];
      const d = d0 + adj.length[e];
      if (d < dist[u] && d <= maxDist) {
        dist[u] = d;
        push(d, u);
      }
    }
  }
  return dist;
}

/**
 * Part ids and 4-influence skin weights for every vertex.
 * @param {import('./sdf.js').HandSDF} sdf
 * @param {Float32Array} positions rest positions (hand frame)
 * @param {Uint32Array} indices triangles (for distances along the surface across the thumb seam)
 */
export function computeSkin(sdf, positions, indices) {
  const count = positions.length / 3;
  const partId = new Float32Array(count);
  const skinIndex = new Uint16Array(count * 4);
  const skinWeight = new Float32Array(count * 4);
  const { fingers, thumb } = buildChains();
  const hand = boneIndex.get('hand');
  const cmcBones = FINGERS.map((f) => boneIndex.get(`${f}_cmc`));
  const metacarpals = FINGERS.map((f) => [FINGER_SPECS[f].base, FINGER_SPECS[f].mcp]);
  const baseY = FINGERS.reduce((sum, f) => sum + FINGER_SPECS[f].base[1], 0) / FINGERS.length;
  const nearFinger = GLOVE.k.finger * NEAR_FINGER;

  for (let v = 0; v < count; v++) partId[v] = sdf.part(positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2]);

  // Thumb ↔ palm: cross-fade by distance along the surface, so palm facing the thumb across the
  // open crotch is not dragged along (distance through the air would call it close).
  const adj = buildAdjacency(positions, indices, count);
  const isThumb = new Uint8Array(count);
  const isPalm = new Uint8Array(count);
  for (let v = 0; v < count; v++) {
    isThumb[v] = partId[v] === 1 ? 1 : 0;
    isPalm[v] = partId[v] === 0 ? 1 : 0;
  }
  const toThumb = geodesic(adj, isThumb, THUMB_SEAM.palmSide[0]);
  const toPalm = geodesic(adj, isPalm, THUMB_SEAM.thumbSide);

  const w = new Float64Array(BONES.length);
  const tmp = new Float64Array(BONES.length);
  const lateral = new Float64Array(FINGERS.length);
  const near = new Float64Array(FINGERS.length);
  const order = Array.from(BONES, (_, i) => i);

  /** The palm field: hand at the heel, metacarpals (cmc) above, finger chains at the knuckles. */
  const palmWeights = (out, x, y, z) => {
    out.fill(0);
    const ramp = smoothstep(baseY + CMC_RAMP[0], baseY + CMC_RAMP[1], y);
    let sum = 0;
    for (let f = 0; f < FINGERS.length; f++) {
      const d = segmentDistance2D(x, y, metacarpals[f][0], metacarpals[f][1]) / CMC_SIGMA;
      lateral[f] = Math.exp(-d * d);
      sum += lateral[f];
    }
    out[hand] = 1 - ramp;
    for (let f = 0; f < FINGERS.length; f++) out[cmcBones[f]] += (ramp * lateral[f]) / sum;

    // Next to a finger root, follow that finger's chain. Proximity is how much farther the finger
    // is than the palm, so it is exactly 1 on the part boundary.
    sdf.distance(x, y, z);
    const P = sdf.partDistance(0);
    let total = 0;
    for (let f = 0; f < FINGERS.length; f++) {
      near[f] = 1 - smoothstep(0, nearFinger, Math.max(0, sdf.partDistance(f + 2) - P));
      total += near[f];
    }
    if (total > 0) {
      const scale = total > 1 ? 1 / total : 1;
      tmp.fill(0);
      for (let f = 0; f < FINGERS.length; f++) addChain(tmp, fingers[f], near[f] * scale, x, y, z);
      const keep = 1 - total * scale;
      for (let b = 0; b < out.length; b++) out[b] = out[b] * keep + tmp[b];
    }
  };

  for (let v = 0; v < count; v++) {
    const x = positions[v * 3];
    const y = positions[v * 3 + 1];
    const z = positions[v * 3 + 2];
    const part = partId[v];

    if (part >= 2) {
      w.fill(0);
      addChain(w, fingers[part - 2], 1, x, y, z);
    } else {
      palmWeights(w, x, y, z);
      // Across the thumb/palm seam the two fields cross-fade (half and half on the seam itself):
      // widely over the fleshy thenar, narrowly at the crotch beside the phalanges, and less on
      // the back of the hand, which should stay flat when the thumb swings across the palm.
      const dist = chainAt(thumb, x, y, z);
      let lambda;
      if (part === 1) {
        // The thumb side mixes in the very same palm field as the palm side (metacarpals
        // included), so the weights agree across the seam and a cupping palm carries the edge of
        // the thenar with it instead of tearing away from it.
        lambda = 0.5 + 0.5 * smoothstep(0, THUMB_SEAM.thumbSide, toPalm[v]);
      } else {
        const phalanx = dist[2] + dist[3];
        const range = THUMB_SEAM.palmSide[0] + (THUMB_SEAM.palmSide[1] - THUMB_SEAM.palmSide[0]) * phalanx;
        const u = smoothstep(0, range, toThumb[v]);
        lambda = 0.5 * (1 - u) * (1 - THENAR_BACK * u * smoothstep(2, 12, z - thumb.origin[2]));
      }
      if (lambda > 0) {
        for (let b = 0; b < w.length; b++) w[b] *= 1 - lambda;
        for (let m = 0; m < dist.length; m++) w[thumb.bones[m]] += lambda * dist[m];
      }
    }

    // Keep the four strongest influences (strongest first), renormalised. The fifth strongest is
    // subtracted from them first, so a bone leaves the top four with zero weight: where two
    // neighbouring vertices keep different sets, their weights still agree (no seam).
    order.sort((a, b) => w[b] - w[a]);
    let fifth = w[order[4]];
    if (w[order[0]] - fifth < 1e-3) fifth = 0; // five equal influences: plain truncation
    let total = 0;
    for (let m = 0; m < 4; m++) if (w[order[m]] - fifth > 1e-4) total += w[order[m]] - fifth;
    for (let m = 0; m < 4; m++) {
      const b = order[m];
      const keep = w[b] - fifth > 1e-4;
      skinIndex[v * 4 + m] = keep ? b : 0;
      skinWeight[v * 4 + m] = keep ? (w[b] - fifth) / total : 0;
    }
  }
  return { partId, skinIndex, skinWeight };
}

/** Marker cast onto the glove: step and reach (u) from the bone axis along the marker normal. */
const MARKER_STEP = 0.25;
const MARKER_REACH = 40;

/**
 * Binds every marker of `skeleton` (at bind) to the glove surface, so it moves exactly like the
 * surface under it. Each one is cast from its bone axis along its outward `normal` onto the
 * surface (the glove's knuckles and palm are fuller than the primitives the offsets sit on), then
 * takes the skin weights of the mesh there: the barycentric blend of the nearest triangle's vertex
 * weights. The marker's rigid offset is moved onto the surface too (skeleton.getMarker fallback).
 * @param {import('./sdf.js').HandSDF} sdf
 * @param {import('./skeleton.js').HandSkeleton} skeleton
 * @param {Float32Array} positions rest positions (hand frame)
 * @param {Uint32Array} indices
 * @param {Uint16Array} skinIndex
 * @param {Float32Array} skinWeight
 * @returns {Map<string, { position: Float64Array, bones: Uint16Array, weights: Float64Array }>}
 */
export function computeMarkerSkin(sdf, skeleton, positions, indices, skinIndex, skinWeight) {
  const count = positions.length / 3;
  const origin = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const p = new THREE.Vector3();
  const field = (t) => sdf.distance(origin.x + dir.x * t, origin.y + dir.y * t, origin.z + dir.z * t);

  // Surface point of each marker, and its nearest vertex.
  const points = new Map();
  for (const [name, marker] of Object.entries(skeleton.markers)) {
    if (marker.between) continue; // derived: the midpoint of two bound markers
    const bind = skeleton.bindMatrices.get(marker.bone);
    const [ox, oy, oz] = marker.offset;
    const [nx, ny, nz] = marker.normal;
    const along = ox * nx + oy * ny + oz * nz;
    origin.set(ox - nx * along, oy - ny * along, oz - nz * along).applyMatrix4(bind);
    dir.set(nx, ny, nz).transformDirection(bind);
    let lo = 0;
    let hi = -1;
    if (field(0) < 0) {
      for (let t = MARKER_STEP; t <= MARKER_REACH; t += MARKER_STEP) {
        if (field(t) >= 0) {
          hi = t;
          break;
        }
        lo = t;
      }
    }
    if (hi < 0) {
      // Axis not inside the glove: keep the rigid point.
      skeleton.getMarker(name, p);
    } else {
      for (let i = 0; i < 40; i++) {
        const mid = (lo + hi) / 2;
        if (field(mid) < 0) lo = mid;
        else hi = mid;
      }
      p.copy(origin).addScaledVector(dir, (lo + hi) / 2);
    }
    let nearest = 0;
    let best = Infinity;
    for (let v = 0; v < count; v++) {
      const dx = positions[v * 3] - p.x;
      const dy = positions[v * 3 + 1] - p.y;
      const dz = positions[v * 3 + 2] - p.z;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < best) {
        best = d;
        nearest = v;
      }
    }
    points.set(name, { point: p.clone(), nearest, triangles: [] });
  }

  // Triangles around each nearest vertex.
  const byVertex = new Map();
  for (const entry of points.values()) {
    if (!byVertex.has(entry.nearest)) byVertex.set(entry.nearest, []);
    byVertex.get(entry.nearest).push(entry);
  }
  for (let t = 0; t < indices.length; t += 3) {
    for (let k = 0; k < 3; k++) {
      const entries = byVertex.get(indices[t + k]);
      if (entries) for (const entry of entries) entry.triangles.push(t);
    }
  }

  const tri = new THREE.Triangle();
  const closest = new THREE.Vector3();
  const bary = new THREE.Vector3();
  const w = new Float64Array(BONES.length);
  const result = new Map();
  for (const [name, { point, nearest, triangles }] of points) {
    // Closest point on the mesh (around the nearest vertex) and its barycentric coordinates.
    let best = Infinity;
    let bestTri = -1;
    const bestPoint = new THREE.Vector3().fromArray(positions, nearest * 3);
    for (const t of triangles) {
      tri.a.fromArray(positions, indices[t] * 3);
      tri.b.fromArray(positions, indices[t + 1] * 3);
      tri.c.fromArray(positions, indices[t + 2] * 3);
      tri.closestPointToPoint(point, closest);
      const d = closest.distanceToSquared(point);
      if (d < best) {
        best = d;
        bestTri = t;
        bestPoint.copy(closest);
      }
    }
    w.fill(0);
    if (bestTri < 0) {
      for (let m = 0; m < 4; m++) w[skinIndex[nearest * 4 + m]] += skinWeight[nearest * 4 + m];
    } else {
      tri.a.fromArray(positions, indices[bestTri] * 3);
      tri.b.fromArray(positions, indices[bestTri + 1] * 3);
      tri.c.fromArray(positions, indices[bestTri + 2] * 3);
      tri.getBarycoord(bestPoint, bary);
      const lambda = [bary.x, bary.y, bary.z];
      for (let k = 0; k < 3; k++) {
        const v = indices[bestTri + k];
        for (let m = 0; m < 4; m++) w[skinIndex[v * 4 + m]] += lambda[k] * skinWeight[v * 4 + m];
      }
    }
    const bones = [];
    let total = 0;
    for (let b = 0; b < w.length; b++) {
      if (w[b] > 1e-4) {
        bones.push(b);
        total += w[b];
      }
    }
    bones.sort((a, b) => w[b] - w[a]);
    result.set(name, {
      position: Float64Array.of(bestPoint.x, bestPoint.y, bestPoint.z),
      bones: Uint16Array.from(bones),
      weights: Float64Array.from(bones, (b) => w[b] / total),
    });
    const marker = skeleton.markers[name];
    marker.offset = bestPoint.clone().applyMatrix4(skeleton.inverseBindMatrices.get(marker.bone)).toArray();
  }
  return result;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();

/**
 * Dual-quaternion skinning on the CPU: rigid bone transforms are blended as unit dual
 * quaternions (with the antipodality fix), so bent joints keep their volume and stay round.
 */
export class DualQuaternionSkinner {
  /**
   * @param {Float32Array} restPositions
   * @param {Float32Array} restNormals
   * @param {Uint16Array} skinIndex 4 per vertex, strongest first
   * @param {Float32Array} skinWeight 4 per vertex
   */
  constructor(restPositions, restNormals, skinIndex, skinWeight) {
    this.restPositions = restPositions;
    this.restNormals = restNormals;
    this.skinIndex = skinIndex;
    this.skinWeight = skinWeight;
    this.boneNames = BONES.map((b) => b.name);
    /** 8 floats per bone: real (x, y, z, w), dual (x, y, z, w). */
    this.dq = new Float64Array(BONES.length * 8);
  }

  /** Per-bone dual quaternions from the skeleton's current skin matrices. */
  updateBones(skeleton) {
    const dq = this.dq;
    for (let b = 0; b < this.boneNames.length; b++) {
      skeleton.getSkinMatrix(this.boneNames[b], _m);
      _q.setFromRotationMatrix(_m);
      const e = _m.elements;
      const tx = e[12];
      const ty = e[13];
      const tz = e[14];
      const qx = _q.x;
      const qy = _q.y;
      const qz = _q.z;
      const qw = _q.w;
      const o = b * 8;
      dq[o] = qx;
      dq[o + 1] = qy;
      dq[o + 2] = qz;
      dq[o + 3] = qw;
      dq[o + 4] = 0.5 * (tx * qw + ty * qz - tz * qy);
      dq[o + 5] = 0.5 * (-tx * qz + ty * qw + tz * qx);
      dq[o + 6] = 0.5 * (tx * qy - ty * qx + tz * qw);
      dq[o + 7] = -0.5 * (tx * qx + ty * qy + tz * qz);
    }
  }

  /**
   * Skin one rest point (hand frame) with any number of influences, strongest first, exactly as
   * apply() skins a vertex: for markers bound with computeMarkerSkin.
   * @param {ArrayLike<number>} bones
   * @param {ArrayLike<number>} weights
   * @param {ArrayLike<number>} p rest position
   * @param {THREE.Vector3} target
   */
  transformPoint(bones, weights, p, target) {
    const dq = this.dq;
    const o = bones[0] * 8;
    const r0x = dq[o];
    const r0y = dq[o + 1];
    const r0z = dq[o + 2];
    const r0w = dq[o + 3];
    let rx = 0;
    let ry = 0;
    let rz = 0;
    let rw = 0;
    let dx = 0;
    let dy = 0;
    let dz = 0;
    let dw = 0;
    for (let m = 0; m < bones.length; m++) {
      const b = bones[m] * 8;
      let w = weights[m];
      if (dq[b] * r0x + dq[b + 1] * r0y + dq[b + 2] * r0z + dq[b + 3] * r0w < 0) w = -w;
      rx += dq[b] * w;
      ry += dq[b + 1] * w;
      rz += dq[b + 2] * w;
      rw += dq[b + 3] * w;
      dx += dq[b + 4] * w;
      dy += dq[b + 5] * w;
      dz += dq[b + 6] * w;
      dw += dq[b + 7] * w;
    }
    const inv = 1 / Math.sqrt(rx * rx + ry * ry + rz * rz + rw * rw);
    rx *= inv;
    ry *= inv;
    rz *= inv;
    rw *= inv;
    dx *= inv;
    dy *= inv;
    dz *= inv;
    dw *= inv;
    const tx = 2 * (rw * dx - dw * rx + ry * dz - rz * dy);
    const ty = 2 * (rw * dy - dw * ry + rz * dx - rx * dz);
    const tz = 2 * (rw * dz - dw * rz + rx * dy - ry * dx);
    const px = p[0];
    const py = p[1];
    const pz = p[2];
    const cx = ry * pz - rz * py + rw * px;
    const cy = rz * px - rx * pz + rw * py;
    const cz = rx * py - ry * px + rw * pz;
    return target.set(px + 2 * (ry * cz - rz * cy) + tx, py + 2 * (rz * cx - rx * cz) + ty, pz + 2 * (rx * cy - ry * cx) + tz);
  }

  /** Skin every vertex into `outPositions` / `outNormals`. */
  apply(outPositions, outNormals) {
    const dq = this.dq;
    const P = this.restPositions;
    const N = this.restNormals;
    const I = this.skinIndex;
    const W = this.skinWeight;
    const count = P.length / 3;
    for (let v = 0; v < count; v++) {
      const o4 = v * 4;
      let b = I[o4] * 8;
      let w = W[o4];
      const r0x = dq[b];
      const r0y = dq[b + 1];
      const r0z = dq[b + 2];
      const r0w = dq[b + 3];
      let rx = r0x * w;
      let ry = r0y * w;
      let rz = r0z * w;
      let rw = r0w * w;
      let dx = dq[b + 4] * w;
      let dy = dq[b + 5] * w;
      let dz = dq[b + 6] * w;
      let dw = dq[b + 7] * w;
      for (let m = 1; m < 4; m++) {
        w = W[o4 + m];
        if (w === 0) break;
        b = I[o4 + m] * 8;
        if (dq[b] * r0x + dq[b + 1] * r0y + dq[b + 2] * r0z + dq[b + 3] * r0w < 0) w = -w;
        rx += dq[b] * w;
        ry += dq[b + 1] * w;
        rz += dq[b + 2] * w;
        rw += dq[b + 3] * w;
        dx += dq[b + 4] * w;
        dy += dq[b + 5] * w;
        dz += dq[b + 6] * w;
        dw += dq[b + 7] * w;
      }
      const inv = 1 / Math.sqrt(rx * rx + ry * ry + rz * rz + rw * rw);
      rx *= inv;
      ry *= inv;
      rz *= inv;
      rw *= inv;
      dx *= inv;
      dy *= inv;
      dz *= inv;
      dw *= inv;

      // Translation: 2 (rw d - dw r + r × d).
      const tx = 2 * (rw * dx - dw * rx + ry * dz - rz * dy);
      const ty = 2 * (rw * dy - dw * ry + rz * dx - rx * dz);
      const tz = 2 * (rw * dz - dw * rz + rx * dy - ry * dx);

      const o3 = v * 3;
      // Rotate p: p + 2 r × (r × p + rw p).
      let px = P[o3];
      let py = P[o3 + 1];
      let pz = P[o3 + 2];
      let cx = ry * pz - rz * py + rw * px;
      let cy = rz * px - rx * pz + rw * py;
      let cz = rx * py - ry * px + rw * pz;
      outPositions[o3] = px + 2 * (ry * cz - rz * cy) + tx;
      outPositions[o3 + 1] = py + 2 * (rz * cx - rx * cz) + ty;
      outPositions[o3 + 2] = pz + 2 * (rx * cy - ry * cx) + tz;

      px = N[o3];
      py = N[o3 + 1];
      pz = N[o3 + 2];
      cx = ry * pz - rz * py + rw * px;
      cy = rz * px - rx * pz + rw * py;
      cz = rx * py - ry * px + rw * pz;
      outNormals[o3] = px + 2 * (ry * cz - rz * cy);
      outNormals[o3 + 1] = py + 2 * (rz * cx - rx * cz);
      outNormals[o3 + 2] = pz + 2 * (rx * cy - ry * cx);
    }
  }
}
