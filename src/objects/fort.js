import * as THREE from 'three';
import { ConvexHull } from 'three/examples/jsm/math/ConvexHull.js';

/**
 * The blanket over Gotchii and the pillow that stands against him (ARCHITECTURE §9.7): a sheet pulled tight over both, down to the floor. Its shape is
 * their convex hull, with a sag between the two.
 */

/** The standing pillow with some room, cm: half its length, half its thickness, its top. */
const PILLOW = { long: 7.9, thick: 3.1, top: 13.7 };
const SIDES = 36;
/** From the top down, degrees above the floor as seen from the middle of it. */
const RINGS = [90, 78, 66, 56, 47, 39, 31, 23, 15, 7, 0];
const FLOOR = 0.1;
const SAG = 0.8;

/** `rings`: { r, y } of the blanket over him alone; the pillow's middle is at (x, z) from his, its length along x (`lies`) or along z. */
export function fortGeometry(rings, { x, z, lies }) {
  const points = [];
  for (const [r, y] of rings) for (let i = 0; i < 24; i++) points.push(new THREE.Vector3(r * Math.cos((i / 12) * Math.PI), y, r * Math.sin((i / 12) * Math.PI)));
  const [hx, hz] = lies ? [PILLOW.long, PILLOW.thick] : [PILLOW.thick, PILLOW.long];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [FLOOR, PILLOW.top]) points.push(new THREE.Vector3(x + sx * hx, y, z + sz * hz));
  const { faces } = new ConvexHull().setFromPoints(points);
  const from = new THREE.Vector3(x * 0.45, FLOOR, z * 0.45);
  const far = Math.hypot(x, z);
  const dir = new THREE.Vector3();
  const position = [];
  const uv = [];
  const index = [];
  for (let side = 0; side <= SIDES; side++) {
    const a = (side / SIDES) * Math.PI * 2;
    let along = 0;
    let last = null;
    RINGS.forEach((degrees, ring) => {
      const up = (degrees / 180) * Math.PI;
      dir.set(Math.sin(a) * Math.cos(up), Math.sin(up), Math.cos(a) * Math.cos(up));
      let t = Infinity;
      for (const { normal, constant } of faces) {
        const facing = normal.dot(dir);
        if (facing > 1e-4) t = Math.min(t, (constant - normal.dot(from)) / facing);
      }
      const p = dir.clone().multiplyScalar(t).add(from);
      // Between the two it hangs a little, and lower down it has shallow folds; at the floor it stands out again.
      const between = ((p.x * x + p.z * z) / far - 3) / (far - PILLOW.thick - 3);
      if (between > 0 && between < 1) p.y -= SAG * Math.sin(between * Math.PI) * (p.y / PILLOW.top);
      const fold = 0.3 * Math.sin(Math.min(1, p.y / 9) * Math.PI) * (1 + Math.sin(a * 11));
      p.x -= Math.sin(a) * fold;
      p.z -= Math.cos(a) * fold;
      if (last) along += p.distanceTo(last);
      last = p;
      position.push(p.x, p.y, p.z);
      uv.push((Math.sin(a) * along) / 11, (Math.cos(a) * along) / 11);
      if (side < SIDES && ring < RINGS.length - 1) {
        const i = side * RINGS.length + ring;
        const next = i + RINGS.length;
        if (ring) index.push(i, i + 1, next);
        index.push(i + 1, next + 1, next);
      }
    });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
