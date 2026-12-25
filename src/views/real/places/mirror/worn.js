import * as THREE from 'three';
import { POSE_GLSL } from '../../common.js';

/**
 * Cloth that Gotchii wears: a net over the shape he has, whatever that is, a little out of his skin; it breathes and is squashed with him (docs/BODY.md part 3.4).
 * As src/objects/worn.js has it: `axis`, the direction its middle is over; `rings` { at: degrees from it, out: cm, v: cm along it }, `at` and `out` may be functions.
 */
const MIDDLE = 6;

/** How far his skin is from his middle, in every direction: from the corners of his mesh. */
function reach(position) {
  const [rows, columns] = [36, 72];
  const far = new Float32Array(rows * columns);
  const cell = (x, y, z) => {
    const l = Math.hypot(x, y, z) || 1;
    const row = Math.min(rows - 1, Math.floor((Math.acos(y / l) / Math.PI) * rows));
    const column = ((Math.floor(((Math.atan2(x, z) / Math.PI) * 0.5 + 0.5) * columns) % columns) + columns) % columns;
    return [row, column, l];
  };
  for (let i = 0; i < position.length; i += 3) {
    const [r, c, l] = cell(position[i], position[i + 1] - MIDDLE, position[i + 2]);
    far[r * columns + c] = Math.max(far[r * columns + c], l);
  }
  // Where no corner fell, what is beside it; then a cloth lies over small hollows.
  for (let turn = 0; turn < 6; turn++) {
    const old = far.slice();
    for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) {
      let [sum, n, most] = [0, 0, 0];
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const v = old[Math.min(rows - 1, Math.max(0, r + a)) * columns + ((c + b + columns) % columns)];
        if (v) (sum += v), n++, (most = Math.max(most, v));
      }
      const v = old[r * columns + c];
      if (n) far[r * columns + c] = v ? Math.max(v, 0.6 * v + 0.4 * (sum / n)) : sum / n;
    }
  }
  return (d) => {
    const u = ((Math.atan2(d.x, d.z) / Math.PI) * 0.5 + 0.5) * columns - 0.5;
    const v = (Math.acos(THREE.MathUtils.clamp(d.y, -1, 1)) / Math.PI) * rows - 0.5;
    const [c, r, fu, fv] = [Math.floor(u), Math.floor(v), u - Math.floor(u), v - Math.floor(v)];
    const at = (a, b) => far[Math.min(rows - 1, Math.max(0, r + a)) * columns + ((c + b + columns) % columns)];
    return (at(0, 0) * (1 - fu) + at(0, 1) * fu) * (1 - fv) + (at(1, 0) * (1 - fu) + at(1, 1) * fu) * fv;
  };
}

const known = new WeakMap();
export function skinOf(world) {
  const position = world.mesh?.position;
  if (!position) return null;
  if (!known.has(position)) known.set(position, reach(position));
  return known.get(position);
}

export function over(far, { axis, rings, sides = 96, keeps = null, lump = null }) {
  const e1 = new THREE.Vector3(1, 0, 0).addScaledVector(axis, -axis.x).normalize();
  const e2 = new THREE.Vector3().crossVectors(axis, e1);
  const [position, uv, index, dirs] = [[], [], [], []];
  const ask = (value, ...how) => (typeof value === 'function' ? value(...how) : value);
  for (const { at, out, v } of rings) for (let s = 0; s <= sides; s++) {
    const turn = ((s % sides) / sides) * Math.PI * 2;
    const angle = THREE.MathUtils.degToRad(ask(at, turn));
    const dir = new THREE.Vector3().addScaledVector(e1, Math.cos(turn)).addScaledVector(e2, Math.sin(turn)).multiplyScalar(Math.sin(angle)).addScaledVector(axis, Math.cos(angle)).normalize();
    const p = dir.clone().multiplyScalar(far(dir) + ask(out, turn, dir) + (lump?.(dir) ?? 0));
    p.y = Math.max(p.y + MIDDLE, 0.03 + 0.2 * Math.max(0, ask(out, turn, dir)));
    position.push(p.x, p.y, p.z);
    uv.push((s / sides) * 40, v);
    dirs.push(dir);
  }
  const row = sides + 1;
  for (let r = 0; r + 1 < rings.length; r++) for (let s = 0; s < sides; s++) {
    const [a, b, c, d] = [r * row + s, r * row + s + 1, (r + 1) * row + s, (r + 1) * row + s + 1];
    for (const three of [[a, b, c], [b, d, c]]) if (!keeps || three.every((i) => keeps(dirs[i]))) index.push(...three);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const { normal } = geometry.attributes;
  // The seam is no fold.
  for (let r = 0; r < rings.length; r++) {
    const [a, b] = [r * row, r * row + sides];
    const n = new THREE.Vector3(normal.getX(a) + normal.getX(b), normal.getY(a) + normal.getY(b), normal.getZ(a) + normal.getZ(b)).normalize();
    for (const i of [a, b]) normal.setXYZ(i, n.x, n.y, n.z);
  }
  return geometry;
}

/** For `kit.make`: it goes with his flesh. */
export const goesWithHim = ({ uPoseScale, uPoseLean, uPoseDents }) => ({ before: POSE_GLSL, shape: 'here = poseBody(here);', uniforms: { uPoseScale, uPoseLean, uPoseDents }, side: THREE.DoubleSide });

/** A group at his spot, wherever that is. */
export function atHim(kit, world) {
  const one = kit.group();
  one.name = 'worn';
  kit.every(() => one.position.copy(world.root.position).negate());
  one.position.copy(world.root.position).negate();
  return one;
}
