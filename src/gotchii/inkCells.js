import * as THREE from 'three';
import { worldMaterial } from '../util/pixelTexture.js';
import { CELL_CORNERS } from './ink.js';

/**
 * Ink finer than the triangles of his skin (ink.js): a thin layer on the skin with only the cells that have some, which follows the triangles they are in.
 * `bag`: { anchors, cornerOf } of the skin (body.js).
 */
const OVER = 0.02; // cm

export function createInkCells({ anchors, cornerOf }) {
  const most = (cornerOf.length / 3) * CELL_CORNERS.length;
  const attribute = () => new THREE.BufferAttribute(new Float32Array(most * 9), 3).setUsage(THREE.DynamicDrawUsage);
  const [position, color] = [attribute(), attribute()];
  const geometry = new THREE.BufferGeometry().setAttribute('position', position).setAttribute('color', color);
  geometry.setDrawRange(0, 0);
  const material = worldMaterial();
  Object.assign(material, { vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'ink';
  mesh.frustumCulled = false;
  /** [triangle, cell, r, g, b] of each, one after the other. */
  const list = [];

  return {
    mesh,
    clear: () => void (list.length = 0),
    add: (face, cell, { r, g, b }) => void list.push(face, cell, r, g, b),
    /** After the anchors moved. */
    update(shown) {
      const count = list.length / 5;
      mesh.visible = shown && count > 0;
      if (!mesh.visible) return;
      const [p, c] = [position.array, color.array];
      for (let n = 0, o = 0; n < list.length; n += 5) {
        const corners = [0, 1, 2].map((k) => anchors[cornerOf[list[n] * 3 + k]]);
        for (const shares of CELL_CORNERS[list[n + 1]]) {
          let [x, y, z, shade] = [0, 0, 0, 0];
          for (let k = 0; k < 3; k++) {
            const { position: at, normal, shade: lit } = corners[k];
            const share = shares[k];
            x += (at.x + normal.x * OVER) * share;
            y += (at.y + normal.y * OVER) * share;
            z += (at.z + normal.z * OVER) * share;
            shade += lit * share;
          }
          p[o] = x;
          p[o + 1] = y;
          p[o + 2] = z;
          for (let k = 0; k < 3; k++) c[o + k] = list[n + 2 + k] * shade;
          o += 3;
        }
      }
      geometry.setDrawRange(0, count * 3);
      for (const attribute of [position, color]) {
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(0, count * 9);
        attribute.needsUpdate = true;
      }
    },
  };
}
