import * as THREE from 'three';
import { pixelTexture, worldMaterial } from '../util/pixelTexture.js';

/** Small builders for low-poly scenery. Texture density is given in cm per texel (coarse on purpose). */

/** A flat colour with scattered marks of others: `marks` is [[colour, count, maxWidth, maxHeight], …]. */
export const speckle = (base, marks = [], { size = [16, 16], seed = 1 } = {}) =>
  pixelTexture({
    size,
    seed,
    draw(put, rng) {
      put(0, 0, base, ...size);
      for (const [color, count, w = 1, h = 1] of marks) {
        for (let i = 0; i < count; i++) put(rng() * size[0], rng() * size[1], color, 1 + Math.floor(rng() * w), 1 + Math.floor(rng() * h));
      }
    },
  });

/** Repeat the texture of a plane or a box so that one texel is `cm` wide on every face. */
function fitUV(geometry, faces, map, cm) {
  const { width, height } = map.image;
  const uv = geometry.attributes.uv;
  faces.forEach(([w, h], face) => {
    for (let i = face * 4; i < face * 4 + 4; i++) uv.setXY(i, (uv.getX(i) * w) / (width * cm), (uv.getY(i) * h) / (height * cm));
  });
}

const materialOf = (look) => (look.isMaterial ? look : worldMaterial(typeof look === 'string' ? { color: look } : { map: look }));

/** Its own light only: a bulb, a dial. */
export const glowing = (emissive) => worldMaterial({ color: '#000000', emissive });

/** `look`: a colour, a texture (spread at `cm` per texel) or a material. The origin is the centre. */
export function box([w, h, d], look, { at = [0, 0, 0], turn = [0, 0, 0], cm = 1 } = {}) {
  const geometry = new THREE.BoxGeometry(w, h, d);
  if (look.isTexture) fitUV(geometry, [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]], look, cm);
  return place(new THREE.Mesh(geometry, materialOf(look)), at, turn);
}

/** A wall-like rectangle in the XY plane, facing +Z. */
export function panel([w, h], look, { at = [0, 0, 0], turn = [0, 0, 0], cm = 1 } = {}) {
  const geometry = new THREE.PlaneGeometry(w, h);
  if (look.isTexture) fitUV(geometry, [[w, h]], look, cm);
  return place(new THREE.Mesh(geometry, materialOf(look)), at, turn);
}

/** A tapered prism standing on its base: the origin is the centre of its foot. */
export function prism([top, bottom, height], look, { at = [0, 0, 0], turn = [0, 0, 0], sides = 8, open = false } = {}) {
  const geometry = new THREE.CylinderGeometry(top, bottom, height, sides, 1, open).translate(0, height / 2, 0);
  return place(new THREE.Mesh(geometry, materialOf(look)), at, turn);
}

/** A bar between two points. */
export function bar(from, to, thickness, look) {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(thickness, a.distanceTo(b), thickness), materialOf(look));
  mesh.position.lerpVectors(a, b, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
  return mesh;
}

/** Cloth hanging in folds: a zigzag sheet whose top is at y = 0. `flare` widens it toward the hem. */
export function folds({ width, height, count, depth, flare = 1 }, look) {
  const n = count * 2;
  const geometry = new THREE.PlaneGeometry(width, height, n, 1).translate(0, -height / 2, 0);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const hem = i > n;
    p.setZ(i, (i % (n + 1)) % 2 ? depth : 0);
    if (hem) p.setX(i, p.getX(i) * flare);
  }
  const material = materialOf(look);
  material.side = THREE.DoubleSide;
  return new THREE.Mesh(geometry, material);
}

/** A leaf that bends down: two flat pieces, from its foot outward, along +X. `look` as for a box. */
export function leaf(long, wide, look, bend) {
  const geometry = new THREE.BufferGeometry();
  const [a, b] = [long * 0.55, long];
  const drop = Math.sin(bend) * (b - a);
  const out = a + Math.cos(bend) * (b - a);
  const p = [[0, 0, 0], [a, 0.25 * a, wide / 2], [a, 0.25 * a, -wide / 2], [out, 0.25 * a - drop, 0]];
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 1, 3, 2].flatMap((i) => p[i]), 3));
  geometry.computeVertexNormals();
  const material = materialOf(look);
  material.side = THREE.DoubleSide;
  return new THREE.Mesh(geometry, material);
}

export function group(name, ...children) {
  const g = new THREE.Group();
  g.name = name;
  if (children.length) g.add(...children);
  return g;
}

/** Position and turn (degrees) of any object; returns it. */
export function place(object, [x, y, z], [rx, ry, rz] = [0, 0, 0]) {
  object.position.set(x, y, z);
  object.rotation.set(...[rx, ry, rz].map(THREE.MathUtils.degToRad));
  return object;
}
