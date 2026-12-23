import * as THREE from 'three';
import { INKS } from '../util/inks.js';

/** A flat thing that markers draw on (the paper, a photo): where it is pointed at, and lines on it (ARCHITECTURE §9.6). */

/** Marks as text: one character for each texel, row by row from the top left: '.' or the place of the colour in INKS. */
export const blank = ([w, h]) => '.'.repeat(w * h);
export const isMarks = (marks, size) => new RegExp(`^[.0-${INKS.length - 1}]{${size[0] * size[1]}}$`).test(marks);

/**
 * `it`: the thing, lying in the plane y = `top` of its body. half: half its size, cm; texels: how many on it; pen: how many wide a
 * line is; reach: how far beside it still counts as on it, cm.
 */
export function flatSheet(it, { half, texels, top, pen = 1, reach = 0.4 }) {
  const [w, h] = texels;
  const size = (2 * half[0]) / w;
  const plane = new THREE.Plane();
  const up = new THREE.Vector3();
  const at = new THREE.Vector3();
  const middle = (target) => (it.object3D.updateMatrixWorld(true), it.body.localToWorld(target.set(0, top, 0)));

  /** Where the ray meets its plane, in its own frame, or null. */
  function meet(ray) {
    middle(at);
    up.set(0, 1, 0).transformDirection(it.body.matrixWorld);
    if (!ray.intersectPlane(plane.setFromNormalAndCoplanarPoint(up, at), at)) return null;
    return it.body.worldToLocal(at);
  }
  const inside = ({ x, z }, more = 0) => Math.abs(x) <= half[0] + more && Math.abs(z) <= half[1] + more;

  return {
    /** For the interactable: it is flat, so the ray has to meet the sheet itself. */
    meets(ray) {
      const p = meet(ray);
      return !!p && inside(p, reach);
    },
    surfacePoint(ray, target) {
      const p = meet(ray);
      if (!p) return middle(target);
      target.set(THREE.MathUtils.clamp(p.x, -half[0], half[0]), top, THREE.MathUtils.clamp(p.z, -half[1], half[1]));
      return it.body.localToWorld(target);
    },
    /** The colour drawn at a world point of it, or null. */
    inkAt(marks, point) {
      it.object3D.updateMatrixWorld(true);
      const p = it.body.worldToLocal(at.copy(point));
      const [x, y] = [Math.floor(((p.x + half[0]) / (2 * half[0])) * w), Math.floor(((p.z + half[1]) / (2 * half[1])) * h)];
      return (inside(p) && INKS[marks[y * w + x]]) || null;
    },
    /** `marks` with a line between two world points, or a dot; null when the pen was not on it (`near`: how near it has to be, cm). */
    line(marks, from, to, colour, near) {
      it.object3D.updateMatrixWorld(true);
      const b = it.body.worldToLocal(to.clone());
      if (Math.abs(b.y - top) > near || !inside(b)) return null;
      const a = from ? it.body.worldToLocal(from.clone()) : b;
      const steps = Math.max(1, Math.ceil(a.distanceTo(b) / (size / 2)));
      const next = [...marks];
      for (let s = 0; s <= steps; s++) {
        at.lerpVectors(a, b, s / steps);
        const x0 = Math.floor(((at.x + half[0]) / (2 * half[0])) * w - (pen - 1) / 2);
        const y0 = Math.floor(((at.z + half[1]) / (2 * half[1])) * h - (pen - 1) / 2);
        for (let y = y0; y < y0 + pen; y++) for (let x = x0; x < x0 + pen; x++) if (x >= 0 && y >= 0 && x < w && y < h) next[y * w + x] = colour;
      }
      return next.join('');
    },
  };
}
