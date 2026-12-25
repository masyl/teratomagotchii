import * as THREE from 'three';
import { assembleComposite } from '../render/compositeShader.js';
import { addShade, SHADED_LIGHTS } from '../room/shade.js';

/**
 * Texel-space shading for the world's flat-shaded materials (ARCHITECTURE §15.2). Nothing here has an
 * authored texture, so each surface is given a grid of texels: the thing's own coordinates in cm, seen along
 * the axis its face looks at. Colour, light, bands, dither and grain are worked out once per texel, at its
 * middle, and turn with the surface. The middle is found exactly (every triangle carries the plane of its
 * texels), not from screen derivatives, which go wrong at the edges of small triangles.
 */

const AXES = [[2, 1], [0, 2], [0, 1]];

/** Triangles of their own, with where their texels lie: `toCm` takes the geometry's points to cm on the thing. */
export function bakeTexels(geometry, toCm) {
  const source = geometry.index ? geometry.toNonIndexed() : geometry;
  const { position, uv } = source.attributes;
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', position);
  out.setAttribute('normal', source.attributes.normal);
  if (uv) out.setAttribute('uv', uv);
  if (source.attributes.color) out.setAttribute('color', source.attributes.color); // shared: it may change
  const n = position.count;
  const attribute = (name, size) => {
    const array = new Float32Array(n * size);
    out.setAttribute(name, new THREE.BufferAttribute(array, size));
    return array;
  };
  const at = attribute('texelAt', 3);
  const [origin, alongS, alongT] = ['texelO', 'texelS', 'texelT'].map((name) => attribute(name, 3));
  const uvAxes = attribute('texelUv', 4);
  const uvOrigin = attribute('texelUv0', 2);
  const p = [0, 1, 2].map(() => new THREE.Vector3());
  const q = [0, 1, 2].map(() => new THREE.Vector3());
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  for (let i = 0; i < n; i += 3) {
    for (let k = 0; k < 3; k++) q[k].copy(p[k].fromBufferAttribute(position, i + k)).applyMatrix4(toCm);
    const face = e1.subVectors(q[1], q[0]).cross(e2.subVectors(q[2], q[0])).toArray().map(Math.abs);
    const axis = face.indexOf(Math.max(...face));
    const st = q.map((v) => AXES[axis].map((c) => v.getComponent(c)));
    const [a, b] = [st[1][0] - st[0][0], st[1][1] - st[0][1]];
    const [c, d] = [st[2][0] - st[0][0], st[2][1] - st[0][1]];
    const det = a * d - b * c || 1e-9;
    /** The slopes of a value over s and t, and its value at (0, 0), from the three corners. */
    const affine = (v0, v1, v2) => {
      const s = ((v1 - v0) * d - (v2 - v0) * b) / det;
      const t = ((v2 - v0) * a - (v1 - v0) * c) / det;
      return [v0 - s * st[0][0] - t * st[0][1], s, t];
    };
    const place = ['x', 'y', 'z'].map((key) => affine(...p.map((v) => v[key])));
    const paint = uv ? [0, 1].map((c) => affine(...[0, 1, 2].map((k) => uv.array[(i + k) * 2 + c]))) : [[0, 0, 0], [0, 0, 0]];
    for (let k = i; k < i + 3; k++) {
      at.set([...st[k - i], axis], k * 3);
      for (let c = 0; c < 3; c++) [origin[k * 3 + c], alongS[k * 3 + c], alongT[k * 3 + c]] = place[c];
      uvOrigin.set([paint[0][0], paint[1][0]], k * 2);
      uvAxes.set([paint[0][1], paint[1][1], paint[0][2], paint[1][2]], k * 4);
    }
  }
  return out;
}

/** One function of the composite, as text. */
function take(source, name) {
  const start = source.indexOf(name);
  const end = source.indexOf('\n}', start);
  if (start < 0 || end < 0) throw new Error(`stable texels: the composite has no "${name}"`);
  return source.slice(start, end + 2);
}

const VERTEX_HEAD = /* glsl */ `
attribute vec3 texelAt;
varying vec3 vTexelAt;
#ifdef TEXEL_PLANE
attribute vec3 texelO, texelS, texelT;
attribute vec4 texelUv;
attribute vec2 texelUv0;
flat varying vec3 vTexelO, vTexelS, vTexelT;
flat varying vec4 vTexelUv;
flat varying vec2 vTexelUv0;
#else
flat varying vec3 vTexelP, vTexelFlat;
flat varying vec3 vTexelColor;
#endif
`;

const VERTEX_END = /* glsl */ `
vTexelAt = texelAt;
#ifdef TEXEL_PLANE
vTexelO = (modelViewMatrix * vec4(texelO, 1.0)).xyz;
vTexelS = mat3(modelViewMatrix) * texelS;
vTexelT = mat3(modelViewMatrix) * texelT;
vTexelUv = texelUv;
vTexelUv0 = texelUv0;
#else
vTexelP = mvPosition.xyz;
vTexelFlat = texelAt;
vTexelColor = vec3(1.0);
#ifdef USE_COLOR
vTexelColor = color.rgb;
#endif
#endif
}`;

const FRAGMENT_HEAD = /* glsl */ `
uniform float uTexel; // cm
uniform float uFine;
#ifdef USE_MAP
uniform mat3 mapTransform;
#endif
varying vec3 vTexelAt;
#ifdef TEXEL_PLANE
flat varying vec3 vTexelO, vTexelS, vTexelT;
flat varying vec4 vTexelUv;
flat varying vec2 vTexelUv0;
#else
flat varying vec3 vTexelP, vTexelFlat;
flat varying vec3 vTexelColor;
#endif
`;

const FRAGMENT_START = /* glsl */ `void main() {
#ifdef TEXEL_FACET
vec2 texelCell = vTexelFlat.xy; // the whole facet is one texel
#else
vec2 texelCell = floor(vTexelAt.xy / uTexel);
#endif
vec2 texelMid = (texelCell + 0.5) * uTexel;
#ifdef TEXEL_PLANE
vec3 texelView = -(vTexelO + vTexelS * texelMid.x + vTexelT * texelMid.y);
#else
vec3 texelView = -vTexelP; // a facet that bends is lit as one
#endif
`;

const MAP = /* glsl */ `
#ifdef USE_MAP
#ifdef TEXEL_PLANE
vec2 texelMapUv = vTexelUv0 + vTexelUv.xy * texelMid.x + vTexelUv.zw * texelMid.y;
texelMapUv = clamp(texelMapUv, 0.001, 0.999); // a middle over the edge of its face stays on it
#else
vec2 texelMapUv = texelMid * uTexelMap;
#endif
diffuseColor *= texture2D(map, (mapTransform * vec3(texelMapUv, 1.0)).xy);
#endif
`;

const NORMAL = /* glsl */ `
#ifdef TEXEL_PLANE
float faceDirection = 1.0;
vec3 normal = normalize(cross(vTexelS, vTexelT));
if (dot(normal, texelView) < 0.0) normal = -normal; // as flat shading does: a face looks at the eye
vec3 nonPerturbedNormal = normal;
#else
#include <normal_fragment_begin>
#endif
`;

const TONE = /* glsl */ `
// Display colour, done: alpha 0 tells the composite.
// (Rounded as the 8 bits of a target round it: the look's darkest tones depend on it.)
vec3 texelShade = clamp(gl_FragColor.rgb, 0.0, 1.0);
if (uFine < 0.5) texelShade = floor(texelShade * 255.0 + 0.5) / 255.0;
gl_FragColor = vec4(sceneLook(toDisplay(texelShade), texelCell + vTexelAt.z * vec2(36.0, 16.0), texelView.z), 0.0);
}`;

/** `from` → `to`, once; a shader that no longer has it is an error. */
export function replaced(source, from, to) {
  if (!source.includes(from)) throw new Error(`stable texels: the shader has no "${from}"`);
  return source.replace(from, () => to);
}

const replacedLast = (source, to) => source.slice(0, source.lastIndexOf('}')) + to;

/**
 * Texel materials out of the world's own. `shared`: uniforms by reference: uTexel, uFine, uTime, and
 * those that take the place of the scene look's own (its dither and grain: the pixels' are not the texels').
 * `kind`: 'plane' (baked geometry), 'bent' (a surface that deforms: `texelAt` only) or 'facet' (each facet one texel).
 */
export function createTexelMaterials(chunks, shared) {
  const composite = assembleComposite(chunks).fragmentShader;
  const look = [
    'uniform float uTime;',
    ...['float bayer4(vec2 p) {', 'float luma(vec3 c) {', 'vec3 toDisplay(vec3 c) {'].map((name) => take(composite, name)),
    chunks.scene.glsl,
  ].join('\n');
  const made = [];
  return {
    /** → { material, sync }: sync() copies what the game changes on the original. */
    of(original, kind, mapScale = 1) {
      const material = original.clone();
      material.defines = { ...material.defines, [`TEXEL_${kind.toUpperCase()}`]: '' };
      material.customProgramCacheKey = () => `stable-texel-${kind}${original.dress ? '-dressed' : ''}`;
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, chunks.scene.uniforms, shared, { uTexelMap: { value: mapScale } });
        shader.vertexShader = replacedLast(replaced(shader.vertexShader, 'void main() {', `${VERTEX_HEAD}\nvoid main() {`), VERTEX_END);
        let f = replaced(shader.fragmentShader, 'void main() {', `${FRAGMENT_HEAD}\nuniform float uTexelMap;\n${look}\n${FRAGMENT_START}`);
        f = replaced(f, '#include <map_fragment>', MAP);
        if (kind !== 'plane') f = replaced(f, '#include <color_fragment>', 'diffuseColor.rgb *= vTexelColor;');
        f = replaced(f, '#include <normal_fragment_begin>', NORMAL);
        f = replaced(f, '#include <lights_fragment_begin>', SHADED_LIGHTS.replaceAll('vViewPosition', 'texelView'));
        shader.fragmentShader = replacedLast(f, TONE);
        addShade(shader);
        original.dress?.(shader); // what the game put into the shader besides (his tattoos)
      };
      made.push(material);
      return {
        material,
        sync() {
          material.color.copy(original.color);
          material.emissive.copy(original.emissive);
        },
      };
    },
    dispose() {
      for (const material of made) material.dispose();
    },
  };
}

const _cm = new THREE.Matrix4();
const isLive = ({ attributes }) => attributes.position.usage === THREE.DynamicDrawUsage;

/** The texel dress of a thing: `wear()` before its tile is drawn, `off()` after. */
export function dressThing(root, materials) {
  const worn = new Map();
  const parts = [];
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  root.traverse((mesh) => {
    if (!mesh.isMesh || !mesh.material.isMeshLambertMaterial) return;
    if (!worn.has(mesh.material)) worn.set(mesh.material, materials.of(mesh.material, 'plane'));
    parts.push({ mesh, original: [mesh.geometry, mesh.material], own: [bakeTexels(mesh.geometry, _cm.multiplyMatrices(toRoot, mesh.matrixWorld)), worn.get(mesh.material).material] });
  });
  return dress(parts, [...worn.values()]);
}

/**
 * The same for a thing that deforms (Gotchii). What anchors a texel there is not a place but a spot of his
 * skin, and his skin already has coordinates that do not move: those of its texture. They squash, stretch
 * and turn inside-out with him (`geometry.userData.cmPerRepeat` gives their size), and each facet is lit as one. Hair and drool have none: a facet is a texel. His stiff parts
 * (eyes, lids, mouth, tooth) are baked like the objects.
 */
export function dressSoft(root, materials) {
  const looks = [];
  const parts = [];
  const worn = new Map();
  const wear = (mesh, geometry, kind, mapScale) => {
    const key = `${mesh.material.uuid} ${kind}`;
    if (!worn.has(key)) {
      worn.set(key, materials.of(mesh.material, kind, mapScale));
      looks.push(worn.get(key));
    }
    parts.push({ mesh, original: [mesh.geometry, mesh.material], own: [geometry, worn.get(key).material] });
  };
  root.traverse((mesh) => {
    if (!mesh.isMesh || !mesh.material.isMeshLambertMaterial) return;
    const { geometry } = mesh;
    if (!isLive(geometry)) {
      // (Something that swells from nothing has no size yet.)
      const scale = mesh.scale.toArray().map((k) => (k < 0.05 ? 1 : k));
      wear(mesh, bakeTexels(geometry, _cm.makeScale(...scale)), 'plane');
      return;
    }
    // The game goes on moving the vertices: the copy shares them and adds where the texels lie.
    const own = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(geometry.attributes)) own.setAttribute(name, attribute);
    own.setIndex(geometry.index);
    own.drawRange = geometry.drawRange; // the same one: it may change
    const { uv, position } = geometry.attributes;
    const at = new Float32Array(position.count * 3);
    const cm = geometry.userData.cmPerRepeat ?? 1;
    for (let i = 0; i < position.count; i++) at.set(uv ? [uv.getX(i) * cm, uv.getY(i) * cm, 0] : [i, i * 7, 0], i * 3);
    own.setAttribute('texelAt', new THREE.BufferAttribute(at, 3));
    wear(mesh, own, uv ? 'bent' : 'facet', 1 / cm);
  });
  return dress(parts, looks);
}

function dress(parts, looks) {
  const put = (key) => {
    for (const part of parts) [part.mesh.geometry, part.mesh.material] = part[key];
  };
  return {
    wear() {
      for (const look of looks) look.sync();
      put('own');
    },
    off: () => put('original'),
    dispose() {
      // (The shared vertices are the game's: only the wrapper goes, three re-makes what it still needs.)
      for (const { own } of parts) own[0].dispose();
    },
  };
}
