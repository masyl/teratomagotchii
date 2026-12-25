import * as THREE from 'three';
import { LIGHT_GLSL, ORDER, OUT_GLSL, POSE_GLSL, definesFor } from '../common.js';
import { shadeOf } from '../stage.js';
import { NOISE_GLSL, colour } from './glsl.js';

/** A plain skin to look at the parts in (scripts/check-real-parts.mjs): pores, blood, a wet lining. Never on the site: the skin is src/views/real/skin/. */
export function createProofSkin(at) {
  const { mesh, look, shared, level } = at;
  const geometry = new THREE.BufferGeometry();
  for (const [key, size] of [['position', 3], ['normal', 3], ['globe', 3], ['wall', 1], ['rim', 1], ['thickness', 1]]) geometry.setAttribute(key, new THREE.BufferAttribute(mesh[key], size));
  geometry.setIndex(new THREE.BufferAttribute(mesh.index, 1));
  const uniforms = { ...shared, uTone: { value: new THREE.Color(look.tone) } };
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms, defines: definesFor(level),
    vertexShader: `${POSE_GLSL} in vec3 globe; in float wall; in float rim; in float thickness; out vec3 vPoint; out vec3 vNormal; out vec3 vGlobe; out vec3 vMore; out float vAway;
void main() { vPoint = poseBody(position); vNormal = poseNormal(position, normal); vGlobe = globe * 7.0; vMore = vec3(wall, rim, thickness); vec4 seen = viewMatrix * vec4(vPoint, 1.0); vAway = -seen.z; gl_Position = projectionMatrix * seen; }`,
    fragmentShader: `${LIGHT_GLSL}${OUT_GLSL}${NOISE_GLSL} in vec3 vPoint; in vec3 vNormal; in vec3 vGlobe; in vec3 vMore; in float vAway; uniform vec3 uTone;
float grain(vec3 p) { return 0.6 * noise3(p * 24.0) + 0.4 * noise3(p * 51.0) + 0.7 * noise3(p * 7.0); }
void main() {
  vec3 n = normalize(vNormal), v = normalize(cameraPosition - vPoint);
  float wall = vMore.x, rim = vMore.y;
  float g = grain(vGlobe);
  vec3 up = vec3(grain(vGlobe + vec3(0.012, 0, 0)), grain(vGlobe + vec3(0, 0.012, 0)), grain(vGlobe + vec3(0, 0, 0.012))) - g;
  vec3 m = normalize(n - (up - n * dot(up, n)) * mix(0.45, 0.8, wall));
  float blood = noise3s(vGlobe * 0.7);
  vec3 skin = uTone * mix(vec3(1.0), vec3(1.02, 0.74, 0.7), clamp(0.7 * blood - 0.1 + 0.55 * rim, 0.0, 0.9)) * (0.9 + 0.12 * g);
  vec3 base = mix(skin, ${colour('#a84a48')} * (0.8 + 0.3 * g), smoothstep(0.1, 0.6, wall));
  vec3 to = lampFrom(vPoint);
  vec3 light = lampLight(vPoint) * max(0.0, dot(m, to)) * lampReaches(vPoint, n) + roomLight(n);
  light += lampLight(vPoint) * exp(-vec3(0.8, 2.4, 3.6) * max(lampDepth(vPoint), 0.35)) * 0.22 * max(0.0, 0.4 - dot(n, to));
  light *= mix(1.0, 0.55, wall);
  oLight = vec4(base * light, vAway);
  vec3 d = reflect(-v, m);
  oShine = vec4(film(dot(m, v)) * roomShine(vPoint, d, mix(0.34, 0.06, smoothstep(0.2, 0.7, wall))) * mix(0.8, 0.7, wall), 1.0);
}`,
  });
  const object = new THREE.Mesh(geometry, material);
  object.frustumCulled = false;
  object.renderOrder = ORDER.skin;
  object.userData.shade = shadeOf(shared);
  return {
    object, spread: [0.26, 0.1, 0.055],
    update: (_, { tone }) => uniforms.uTone.value.set(tone),
    dispose: () => [geometry, material, object.userData.shade].forEach((one) => one.dispose()),
  };
}
