import * as THREE from 'three';
import { RADIUS, REST_HEIGHT, makeAnchor } from '../gotchii/shape.js';

/**
 * Cloth that Gotchii wears (ARCHITECTURE §9.11): a net of points over his skin, each a little out from it, so it follows every squash,
 * lean, dent and breath of him and never lets him through. Its origin is the crown of him at rest: the frame of the slots `hat`, `eyes`,
 * `sock` and `bag`.
 */

/**
 * `axis`: the direction its middle is over, unit. `rings`, from the edge to the middle or back: { at, out, v }: degrees from the axis, cm out
 * of the skin, how far along the texture; `at` and `out` may be functions of the turn around the axis (radians) and `out` of the direction too.
 * `around`: repeats of the texture. `keeps(dir)`: false for a corner of a triangle that is left out.
 * `lump(dir)`: how much farther out it goes when all of what is in there with him is in, cm.
 */
export function createWorn({ axis, rings, sides = 26, material, around = 6, keeps = null, lump = null }) {
  const e1 = new THREE.Vector3(1, 0, 0).addScaledVector(axis, -axis.x).normalize();
  const e2 = new THREE.Vector3().crossVectors(axis, e1);
  const anchors = [];
  const uv = [];
  const ask = (value, ...how) => (typeof value === 'function' ? value(...how) : value);
  for (const { at, out, v } of rings) {
    for (let s = 0; s <= sides; s++) {
      const turn = ((s % sides) / sides) * Math.PI * 2;
      const angle = THREE.MathUtils.degToRad(ask(at, turn));
      const dir = new THREE.Vector3().addScaledVector(e1, Math.cos(turn)).addScaledVector(e2, Math.sin(turn)).multiplyScalar(Math.sin(angle)).addScaledVector(axis, Math.cos(angle)).normalize();
      const anchor = makeAnchor(dir);
      anchor.radius = Math.max(anchor.radius, RADIUS) + ask(out, turn, dir);
      anchor.empty = anchor.radius;
      anchor.more = lump?.(dir) ?? 0;
      anchors.push(anchor);
      uv.push((s / sides) * around, v);
    }
  }
  const index = [];
  const row = sides + 1;
  for (let r = 0; r + 1 < rings.length; r++) {
    for (let s = 0; s < sides; s++) {
      const [a, b, c, d] = [r * row + s, r * row + s + 1, (r + 1) * row + s, (r + 1) * row + s + 1];
      for (const three of [[a, b, c], [b, d, c]]) if (!keeps || three.every((i) => keeps(anchors[i].dir))) index.push(...three);
    }
  }
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(anchors.length * 3), 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', position);
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  material.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;

  /** `surface`: what fills an anchor with where that spot of him is now (`gotchii.surface`); without it, he is at rest. `full`: how much of the lump. */
  function fit(surface = null, full = 0) {
    anchors.forEach((anchor, i) => {
      anchor.radius = anchor.empty + anchor.more * full;
      if (surface) surface(anchor);
      else {
        anchor.position.copy(anchor.dir).multiplyScalar(anchor.radius);
        anchor.position.y = Math.max(anchor.position.y, -REST_HEIGHT);
      }
      position.setXYZ(i, anchor.position.x, anchor.position.y - RADIUS, anchor.position.z);
    });
    position.needsUpdate = true;
  }
  fit();
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius *= 1.4; // he stretches
  return {
    mesh,
    fit,
    /** Where a direction of him is on it, `out` cm out of his skin: for what hangs on it. */
    place(anchor, surface, target) {
      if (surface) surface(anchor);
      else anchor.position.copy(anchor.dir).multiplyScalar(anchor.radius);
      return target.copy(anchor.position).setY(anchor.position.y - RADIUS);
    },
  };
}

/** What an object that is worn does each frame, after he has moved: exactly where he is now, fitted to him. */
export function wear(game, it, parts) {
  const matrix = new THREE.Matrix4();
  const one = new THREE.Vector3();
  return () => {
    if (!it.lying || !it.slot) return;
    game.slots.matrix(it, it.slot, matrix).decompose(it.object3D.position, it.object3D.quaternion, one);
    parts().fit(game.gotchii.surface);
    it.object3D.updateMatrixWorld(true);
  };
}
