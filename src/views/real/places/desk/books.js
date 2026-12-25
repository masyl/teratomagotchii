import * as THREE from 'three';
import { block, cut, merge } from '../../world/shapes.js';
import { backOf, ontoBy } from './print.js';

/** Normals of a shape of single triangles: smooth where it bends by less than `most` degrees, sharp elsewhere. */
export function creased(geometry, most = 38) {
  const { position } = geometry.attributes;
  const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3());
  const [faces, at] = [[], new Map()];
  const key = (i) => `${Math.round(position.getX(i) * 500)},${Math.round(position.getY(i) * 500)},${Math.round(position.getZ(i) * 500)}`;
  for (let i = 0; i < position.count; i += 3) {
    const n = b.fromBufferAttribute(position, i + 1).sub(a.fromBufferAttribute(position, i)).cross(c.fromBufferAttribute(position, i + 2).sub(a)).clone();
    faces.push(n);
    for (let k = 0; k < 3; k++) at.set(key(i + k), [...(at.get(key(i + k)) ?? []), n]);
  }
  const least = Math.cos(THREE.MathUtils.degToRad(most));
  const { normal } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const own = faces[Math.floor(i / 3)];
    a.set(0, 0, 0);
    for (const n of at.get(key(i))) if (n.dot(own) >= least * n.length() * own.length()) a.add(n);
    a.normalize();
    normal.setXYZ(i, a.x, a.y, a.z);
  }
  return geometry;
}

/**
 * A bound book, upright, its back to +Z, its foot at y = 0: boards and back in one, a groove where they turn, and the paper between them, a little smaller. `i`: which back
 * of the printed sheet it has. thick, high, deep: cm. gape: how far it has fallen open over the years, cm. → one shape for the printed material.
 */
export function book(i, [thick, high, deep], { gape = 0.12, fine = 1 } = {}) {
  const [w, d, t] = [thick / 2, deep / 2, 0.24];
  const bow = Math.min(0.45, thick * 0.16);
  const outline = new THREE.Shape();
  outline.moveTo(-w - gape, -d).lineTo(-w, d - 1.0).quadraticCurveTo(-w + 0.16, d - 0.72, -w, d - 0.45).bezierCurveTo(-w, d + bow, w, d + bow, w, d - 0.45)
    .quadraticCurveTo(w - 0.16, d - 0.72, w, d - 1.0).lineTo(w + gape, -d).lineTo(w + gape - t, -d).lineTo(w - t, d - 0.6).bezierCurveTo(w - t, d + bow - t, -w + t, d + bow - t, -w + t, d - 0.6).lineTo(-w - gape + t, -d).closePath();
  const cover = cut(outline, high, 0.05, { parts: fine > 0.8 ? 2 : 1, curve: fine > 0.8 ? 9 : fine > 0.5 ? 6 : 3 }).rotateX(-Math.PI / 2).scale(1, 1, -1);
  // Turned over by the scale: the other way round again.
  const { position, normal, uv } = cover.attributes;
  for (const one of [position, normal, uv]) for (let k = 0; k < one.count; k += 3) for (let c = 0; c < one.itemSize; c++) {
    const v = one.array[(k + 1) * one.itemSize + c];
    one.array[(k + 1) * one.itemSize + c] = one.array[(k + 2) * one.itemSize + c];
    one.array[(k + 2) * one.itemSize + c] = v;
  }
  creased(cover);
  cover.setAttribute('edge', new THREE.Float32BufferAttribute(Array.from({ length: position.count }, (_, k) => (Math.min(position.getY(k), high - position.getY(k)) < 0.06 || position.getZ(k) < 0.06 - d ? 1 : 0)), 1));
  ontoBy(cover, backOf(i), (p) => [(p.x + w) / thick, 1 - p.y / high]);
  const paper = block([thick - 2 * t - 0.02, high - 0.5, deep - 0.55], 0.06, { parts: 1, seams: [2, 2, 3] }).translate(0, high / 2, -0.02);
  // The cut of the paper swells between the boards.
  ontoBy(paper, 'sheets', (p, n) => [Math.abs(n.y) > 0.5 ? (p.z + d) / 32 + 0.31 * (i % 3) : p.y / 32 + 0.29 * (i % 3), 0.5 + (p.x / thick) * Math.min(1, thick / 3.4)]);
  return merge([[cover], [paper]]);
}
