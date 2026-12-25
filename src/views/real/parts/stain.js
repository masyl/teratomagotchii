import * as THREE from 'three';
import { LIGHT_GLSL, ORDER, OUT_GLSL, definesFor } from '../common.js';
import { NOISE_GLSL } from './glsl.js';
import { POSE_LIVING_GLSL } from './living.js';

/**
 * What a hard part does to the skin round it: its shadow where it touches, blood in the gum, the small swelling that the skin makes against it. It is laid on the
 * very triangles of the skin, and only multiplies what is there: so it holds for every colour of skin, and has no edge.
 */
export function createStain(at, part, keep, { kind, wide, high, much = 1 }) {
  if (!(much > 0)) return;
  const { mesh, level, shared } = at;
  const reach = Math.max(wide, high) + 0.7;
  const middle = part.seen === 'outside' ? part.surface : part.position;
  const kept = new Map();
  const index = [];
  const { position: all, index: faces } = mesh;
  const drawn = mesh.web?.drawn ?? faces.length;
  const near = new Uint8Array(mesh.count);
  for (let i = 0, o = 0; i < near.length; i++, o += 3) {
    const [x, y, z] = [all[o] - middle[0], all[o + 1] - middle[1], all[o + 2] - middle[2]];
    if (x * x + y * y + z * z < reach * reach) near[i] = 1;
  }
  for (let f = 0; f < drawn; f += 3) {
    // (One that a patch covers has the same spot three times.)
    if (!(near[faces[f]] | near[faces[f + 1]] | near[faces[f + 2]]) || faces[f] === faces[f + 1]) continue;
    for (let k = 0; k < 3; k++) {
      const i = faces[f + k];
      if (!kept.has(i)) kept.set(i, kept.size);
      index.push(kept.get(i));
    }
  }
  if (!index.length) return;
  const [position, normal] = [new Float32Array(kept.size * 3), new Float32Array(kept.size * 3)];
  for (const [from, to] of kept) for (let a = 0; a < 3; a++) {
    position[to * 3 + a] = mesh.position[from * 3 + a];
    normal[to * 3 + a] = mesh.normal[from * 3 + a];
  }
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(position, 3)).setAttribute('normal', new THREE.BufferAttribute(normal, 3)).setIndex(index);
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, defines: { ...definesFor(level), LIVING: keep.live.count },
    uniforms: {
      ...shared, uLiving: keep.live.uniform, uMiddle: { value: middle }, uAcross: { value: part.across }, uUp: { value: part.up }, uOut: { value: part.out },
      uSize: { value: [wide, high] }, uReach: { value: reach }, uMuch: { value: much },
    },
    vertexShader: `${POSE_LIVING_GLSL} out vec3 vPoint; out vec3 vNormal; out vec3 vRest; out vec3 vRestNormal;
void main() { vPoint = poseBody(position); vNormal = poseNormal(position, normal); vRest = position; vRestNormal = normal; gl_Position = projectionMatrix * viewMatrix * vec4(vPoint, 1.0); }`,
    fragmentShader: `${LIGHT_GLSL}${OUT_GLSL}${NOISE_GLSL}
in vec3 vPoint; in vec3 vNormal; in vec3 vRest; in vec3 vRestNormal;
uniform vec3 uMiddle; uniform vec3 uAcross; uniform vec3 uUp; uniform vec3 uOut; uniform vec2 uSize; uniform float uReach; uniform float uMuch;
/** How far from the outline of the part, cm; under 0 it is under it. */
float off(vec2 q) {
  ${kind === 'nail'
    ? 'float r = uSize.x * 0.8; vec2 b = uSize - r; vec2 d = abs(q) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;'
    : 'float k = length(q / uSize); return (k - 1.0) * min(uSize.x, uSize.y);'}
}
/** How high the skin swells there, cm. */
float swell(vec2 q) {
  float d = off(q);
  ${kind === 'nail'
    ? '// A wall along its sides and over its root, none before its free edge.\n  float free = smoothstep(0.25, 0.75, q.y / uSize.y);\n  float wall = 0.022 * exp(-pow((d - 0.10) / 0.09, 2.0)) * (1.0 - free);\n  return wall;'
    : kind === 'gum' ? '// A gum: a soft hem, drawn in fine folds toward the part.\n  float a = atan(q.y, q.x);\n  return 0.03 * exp(-pow((d - 0.09) / 0.08, 2.0)) * (1.0 + 0.5 * noise3(vec3(cos(a) * 6.0, sin(a) * 6.0, 2.0))) + 0.008 * noise3(vec3(cos(a) * 14.0, sin(a) * 14.0, d * 3.0)) * exp(-d * d / 0.03);'
      : 'return 0.02 * exp(-pow((d - 0.05) / 0.06, 2.0));'}
}
void main() {
  vec3 q3 = vRest - uMiddle;
  float fade = uMuch * (1.0 - smoothstep(uReach - 0.3, uReach, length(q3)));
  vec2 q = vec2(dot(q3, uAcross), dot(q3, uUp));
  float d = off(q);
  vec3 n = normalize(vNormal);
  // The swelling is not there; only the light on it is.
  vec2 e = vec2(0.012, 0.0);
  vec2 slope = vec2(swell(q + e.xy) - swell(q - e.xy), swell(q + e.yx) - swell(q - e.yx)) / 0.024;
  vec3 m = normalize(n - (uAcross * slope.x + uUp * slope.y));
  vec3 to = lampFrom(vPoint);
  float reach = lampReaches(vPoint, n);
  float ratio = (max(dot(m, to), 0.0) * reach + 0.16) / (max(dot(n, to), 0.0) * reach + 0.16);
  ratio = mix(1.0, clamp(ratio, 0.35, 1.7), fade);
  float touch = exp(-max(d, 0.0) / ${kind === 'nail' ? '0.022' : '0.035'}) * fade;
  float blood = exp(-pow(max(d, 0.0) / ${kind === 'gum' ? '0.3' : '0.14'}, 2.0)) * fade * ${kind === 'thing' ? '0.25' : kind === 'gum' ? '0.42' : '0.25'};
  vec3 tint = mix(vec3(1.0), vec3(0.94, 0.6, 0.56), blood) * mix(vec3(1.0), vec3(0.5, 0.3, 0.27), touch);
  oLight = vec4(tint * ratio, 1.0);
  oShine = vec4(vec3(mix(1.0, ratio, 0.6) * (1.0 - 0.6 * touch)), 1.0);
}`,
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
  keep.put(geometry, material, { order: ORDER.parts + 0.1, name: `${part.id} on the skin` });
}
