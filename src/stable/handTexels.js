import * as THREE from 'three';
import { replaced } from './texels.js';

/**
 * Texel-space light for the hands (ARCHITECTURE §15.2). A hand is a smooth mesh whose triangles are as small
 * as a texel, so its texels are laid out once on the hand at rest: patches of skin that face the same way,
 * side by side in an atlas. Every frame the skin under the middle of each texel is read off the posed mesh
 * (a point and a normal), and the shader lights that: a texel has one light, wherever the fingers go.
 */

const AXES = [[2, 1], [0, 2], [0, 1]];
/** Widest row of the atlas, texels. */
const WIDTH = 128;

/** Six ways to face, evened out so that a patch is not cut to ribbons where the skin faces between two. */
function facings(index, normals, positions) {
  const count = index.length / 3;
  const face = new Int8Array(count);
  const score = new Float32Array(count * 3);
  for (let f = 0; f < count; f++) {
    for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) score[f * 3 + c] += normals[index[f * 3 + k] * 3 + c] / 3;
  }
  // Neighbours over an edge.
  const edges = new Map();
  const beside = Array.from({ length: count }, () => []);
  for (let f = 0; f < count; f++) {
    for (let k = 0; k < 3; k++) {
      const [a, b] = [index[f * 3 + k], index[f * 3 + ((k + 1) % 3)]];
      const key = Math.min(a, b) * positions.length + Math.max(a, b);
      if (edges.has(key)) {
        const g = edges.get(key);
        beside[f].push(g);
        beside[g].push(f);
      } else edges.set(key, f);
    }
  }
  const pick = (f, bonus) => {
    let best = -Infinity;
    let found = 0;
    for (let side = 0; side < 6; side++) {
      const c = side >> 1;
      const v = (side & 1 ? -1 : 1) * score[f * 3 + c] + bonus(side);
      if (v > best) [best, found] = [v, side];
    }
    return found;
  };
  for (let f = 0; f < count; f++) face[f] = pick(f, () => 0);
  for (let pass = 0; pass < 8; pass++) {
    for (let f = 0; f < count; f++) face[f] = pick(f, (side) => 0.12 * beside[f].filter((g) => face[g] === side).length);
  }
  return { face, beside };
}

/** `rest`: { index, positions, normals }, in the rig's units; `cm` per unit; `texel`: cm. */
export function layTexels({ index, positions, normals }, cm, texel, { face, beside } = facings(index, normals, positions)) {
  const count = index.length / 3;
  const patch = new Int32Array(count).fill(-1);
  const patches = [];
  for (let f = 0; f < count; f++) {
    if (patch[f] >= 0) continue;
    const mine = [f];
    patch[f] = patches.length;
    for (let i = 0; i < mine.length; i++) {
      for (const g of beside[mine[i]]) {
        if (patch[g] >= 0 || face[g] !== face[f]) continue;
        patch[g] = patches.length;
        mine.push(g);
      }
    }
    const [s, t] = AXES[face[f] >> 1];
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    for (const g of mine) {
      for (let k = 0; k < 3; k++) {
        const v = index[g * 3 + k] * 3;
        const [x, y] = [(positions[v + s] * cm) / texel, (positions[v + t] * cm) / texel];
        box[0] = Math.min(box[0], x);
        box[1] = Math.min(box[1], y);
        box[2] = Math.max(box[2], x);
        box[3] = Math.max(box[3], y);
      }
    }
    const from = [Math.floor(box[0]), Math.floor(box[1])];
    patches.push({ faces: mine, s, t, from, size: [Math.floor(box[2]) - from[0] + 1, Math.floor(box[3]) - from[1] + 1] });
  }
  // Rows of patches, the tallest first.
  const width = Math.max(WIDTH, ...patches.map((p) => p.size[0]));
  let [x, y, row] = [0, 0, 0];
  for (const p of [...patches].sort((a, b) => b.size[1] - a.size[1])) {
    if (x + p.size[0] > width) [x, y, row] = [0, y + row, 0];
    p.at = [x, y];
    x += p.size[0];
    row = Math.max(row, p.size[1]);
  }
  const height = y + row;

  // The mesh again, with a vertex per patch it belongs to; and what lies under the middle of each texel.
  const from = [];
  const atlas = [];
  const ownIndex = new Uint32Array(index.length);
  const near = new Float32Array(width * height).fill(Infinity);
  const under = new Int32Array(width * height * 3).fill(-1);
  const weights = new Float32Array(width * height * 3);
  for (const { faces, s, t, from: corner, at } of patches) {
    const copies = new Map();
    for (const f of faces) {
      const v = [0, 1, 2].map((k) => index[f * 3 + k]);
      const q = v.map((i) => [(positions[i * 3 + s] * cm) / texel - corner[0] + at[0], (positions[i * 3 + t] * cm) / texel - corner[1] + at[1]]);
      v.forEach((i, k) => {
        if (!copies.has(i)) {
          copies.set(i, from.length);
          from.push(i);
          atlas.push(...q[k]);
        }
        ownIndex[f * 3 + k] = copies.get(i);
      });
      const [a, b, c] = q;
      const det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
      for (let j = Math.floor(Math.min(a[1], b[1], c[1])); j <= Math.floor(Math.max(a[1], b[1], c[1])); j++) {
        for (let i = Math.floor(Math.min(a[0], b[0], c[0])); i <= Math.floor(Math.max(a[0], b[0], c[0])); i++) {
          if (i >= width || j >= height) continue;
          const [px, py] = [i + 0.5 - a[0], j + 0.5 - a[1]];
          let u = Math.abs(det) < 1e-9 ? 0 : (px * (c[1] - a[1]) - py * (c[0] - a[0])) / det;
          let w = Math.abs(det) < 1e-9 ? 0 : (py * (b[0] - a[0]) - px * (b[1] - a[1])) / det;
          // Off the triangle: its nearest point, more or less.
          u = Math.max(0, u);
          w = Math.max(0, w);
          const sum = Math.max(1, u + w);
          u /= sum;
          w /= sum;
          const [dx, dy] = [(b[0] - a[0]) * u + (c[0] - a[0]) * w - px, (b[1] - a[1]) * u + (c[1] - a[1]) * w - py];
          const k = j * width + i;
          const d = dx * dx + dy * dy;
          if (d >= near[k]) continue;
          near[k] = d;
          under.set(v, k * 3);
          weights.set([1 - u - w, u, w], k * 3);
        }
      }
    }
  }
  const used = [];
  for (let k = 0; k < width * height; k++) if (under[k * 3] >= 0) used.push(k);
  return { width, height, from: Uint32Array.from(from), atlas: new Float32Array(atlas), index: ownIndex, under, weights, used: Uint32Array.from(used), patches: patches.length };
}

const HEAD = /* glsl */ `uniform sampler2D tTexels; // per texel: its normal, then (upper half) its place, in the mesh's frame
uniform mat4 modelMatrix;
uniform float uTexelDither, uTexelHeight;
in vec2 vAtlas;
void main() {
  ivec2 texelCell = ivec2(floor(vAtlas));
  vec3 texelNormal = texelFetch(tTexels, texelCell, 0).xyz;
  vec3 texelPlace = texelFetch(tTexels, texelCell + ivec2(0, int(uTexelHeight)), 0).xyz;
  vec3 texelToEye = cameraPosition - (modelMatrix * vec4(texelPlace, 1.0)).xyz;`;

/** The 4×4 dither of a cell, −0.5 to 0.5; the same table as the composite's. */
const DITHER = /* glsl */ `
float texelBayer(vec2 p) {
  ivec2 q = ivec2(mod(floor(p), 4.0));
  int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(m[q.y * 4 + q.x]) + 0.5) / 16.0 - 0.5;
}
`;

const LIGHT_LINE = 'outHand = vec4(light, solid, depth, uSide + 0.4 * glow);';

/** The forearm, whose tones the composite no longer dithers either: `source` with its own dither, per pixel. */
export const armDither = (source) =>
  replaced(replaced(source, 'void main() {', `uniform float uTexelDither;\n${DITHER}\nvoid main() {`), LIGHT_LINE, `light += texelBayer(gl_FragCoord.xy + vec2(2.0, 1.0)) * uTexelDither;\n  ${LIGHT_LINE}`);

/**
 * The texel dress of a hand: `fit(texel)` lays its texels for a size in cm, `wear()` and `off()` go around
 * the drawing of its tile. `uTexelDither`: a uniform, the width of the dither per texel (0: hard bands).
 */
export function dressHand(hand, uTexelDither) {
  const { mesh, skinner } = hand.rig;
  const source = mesh.geometry;
  const original = mesh.material;
  const cm = hand.rig.object.scale.x;
  const rest = { index: source.index.array, positions: skinner.restPositions, normals: skinner.restNormals };
  const faces = facings(rest.index, rest.normals, rest.positions);
  const uniforms = { ...original.uniforms, uTexelDither, tTexels: { value: null }, uTexelHeight: { value: 0 } };
  let vertex = replaced(original.vertexShader, 'void main() {', 'in vec2 atlasAt;\nout vec2 vAtlas;\nvoid main() {\n  vAtlas = atlasAt;');
  let fragment = replaced(original.fragmentShader, 'void main() {', `${DITHER}${HEAD}`);
  fragment = replaced(fragment, 'vec3 n = normalize(vNormal);', 'vec3 n = normalize(transpose(inverse(mat3(modelMatrix))) * texelNormal);');
  fragment = replaced(fragment, 'normalize(vToEye)', 'normalize(texelToEye)');
  fragment = replaced(fragment, 'uLampAt - (cameraPosition - vToEye)', 'uLampAt - (cameraPosition - texelToEye)');
  fragment = replaced(fragment, LIGHT_LINE, `light += texelBayer(vec2(texelCell)) * uTexelDither;\n  ${LIGHT_LINE}`);
  const material = new THREE.ShaderMaterial({
    name: 'hand-texels',
    glslVersion: original.glslVersion,
    vertexShader: vertex,
    fragmentShader: fragment,
    defines: { ...original.defines },
    blending: original.blending,
  });
  material.uniforms = uniforms;

  let layout = null;
  let geometry = null;
  let laid = 0;

  function drop() {
    geometry?.dispose();
    uniforms.tTexels.value?.dispose();
  }

  /** The posed skin → the copy's vertices, and the texels' normals and places. */
  function follow() {
    const [p, n] = [source.attributes.position.array, source.attributes.normal.array];
    const { from, under, weights, used, width, height } = layout;
    const [op, on] = [geometry.attributes.position.array, geometry.attributes.normal.array];
    for (let i = 0; i < from.length; i++) {
      const [a, b] = [i * 3, from[i] * 3];
      op[a] = p[b];
      op[a + 1] = p[b + 1];
      op[a + 2] = p[b + 2];
      on[a] = n[b];
      on[a + 1] = n[b + 1];
      on[a + 2] = n[b + 2];
    }
    const { data } = uniforms.tTexels.value.image;
    const places = width * height * 4;
    for (let i = 0; i < used.length; i++) {
      const k = used[i];
      const [a, b, c] = [under[k * 3] * 3, under[k * 3 + 1] * 3, under[k * 3 + 2] * 3];
      const [u, v, w] = [weights[k * 3], weights[k * 3 + 1], weights[k * 3 + 2]];
      for (let e = 0; e < 3; e++) {
        data[k * 4 + e] = u * n[a + e] + v * n[b + e] + w * n[c + e];
        data[places + k * 4 + e] = u * p[a + e] + v * p[b + e] + w * p[c + e];
      }
    }
    uniforms.tTexels.value.needsUpdate = true;
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.normal.needsUpdate = true;
  }

  return {
    get layout() {
      return layout;
    },
    fit(texel) {
      if (texel === laid) return;
      laid = texel;
      drop();
      layout = layTexels(rest, cm, texel, faces);
      const { width, height, from } = layout;
      const live = (size) => new THREE.BufferAttribute(new Float32Array(from.length * size), size).setUsage(THREE.DynamicDrawUsage);
      geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', live(3));
      geometry.setAttribute('normal', live(3));
      geometry.setAttribute('atlasAt', new THREE.BufferAttribute(layout.atlas, 2));
      geometry.setIndex(new THREE.BufferAttribute(layout.index, 1));
      uniforms.tTexels.value = new THREE.DataTexture(new Float32Array(width * height * 8), width, height * 2, THREE.RGBAFormat, THREE.FloatType);
      uniforms.uTexelHeight.value = height;
    },
    wear() {
      follow();
      mesh.geometry = geometry;
      mesh.material = material;
    },
    off() {
      mesh.geometry = source;
      mesh.material = original;
    },
    dispose() {
      drop();
      material.dispose();
    },
  };
}
