import * as THREE from 'three';
import { cross, dot, length, unit } from '../../../body/globe.js';
import { LIGHT_GLSL, ORDER, OUT_GLSL, POSE_GLSL, blendsOver, definesFor } from '../common.js';
import { dice } from './lines.js';

/** The down of a newborn: pale hairs of a millimetre, all over him, that one sees at his edge and against the light. Not the hair of the recipe: that is ../hair/. */

const SEGMENTS = 3;
const VERTEX = /* glsl */ `
${POSE_GLSL}
in vec3 root; in vec3 out_; in vec3 way; in vec3 own;
uniform float uPixel;
uniform float uWet;
out vec3 vPoint; out vec3 vAlong; out float vCover; out float vUp; out vec3 vOut;
void main() {
  float t = position.y;
  vec3 at = poseBody(root);
  vec3 n = poseTurn(root, out_);
  vec3 w = poseTurn(root, way);
  // It leaves the skin, and lies down along it; wet, it sticks.
  float up = mix(0.62, 0.05, uWet) * own.z;
  vec3 p = at + own.x * (w * (t * 0.75 + 0.12 * t * t) + n * up * (t - 0.42 * t * t));
  vAlong = normalize(w * (0.75 + 0.24 * t) + n * up * (1.0 - 0.84 * t));
  vec3 to = cameraPosition - p;
  float away = length(to);
  float pixel = away * uPixel;
  float wide = own.y * (1.0 - 0.75 * t);
  float edge = 1.0 - abs(dot(n, to / away));
  vCover = min(1.0, wide / pixel) * smoothstep(0.12, 0.85, edge) * (1.0 - 0.5 * t);
  vUp = t;
  vOut = n;
  p += normalize(cross(vAlong, to)) * position.x * 0.5 * max(wide, pixel * 1.1);
  vPoint = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const FRAGMENT = /* glsl */ `
${LIGHT_GLSL}${OUT_GLSL}
in vec3 vPoint; in vec3 vAlong; in float vCover; in float vUp; in vec3 vOut;
uniform vec3 uTone;
void main() {
  if (vCover < 0.004) discard;
  vec3 L = lampFrom(vPoint);
  vec3 V = normalize(cameraPosition - vPoint);
  vec3 T = normalize(vAlong);
  float tl = dot(T, L);
  float tv = dot(T, V);
  float reach = 1.0 - smoothstep(0.04, 0.5, lampDepth(vPoint + vOut * 0.03));
  if (reach > 0.0) reach *= lampComes(vPoint);
  // Seen against the light it glows; from the lamp's side it has a thin shine.
  float sine = sqrt(max(0.0, 1.0 - tl * tl));
  float ahead = pow(max(0.0, dot(-L, V)), 4.0);
  float shine = pow(max(0.0, sine * sqrt(max(0.0, 1.0 - tv * tv)) - tl * tv), 24.0);
  vec3 colour = mix(uTone, vec3(0.80, 0.66, 0.48), 0.35 + 0.4 * dot(uTone, vec3(0.33)));
  vec3 light = colour * (lampLight(vPoint) * reach * (0.24 * sine + 1.5 * ahead + 0.20 * shine) + roomLight(vOut) * 0.7);
  oLight = vec4(0.0);
  oShine = vec4(light * vCover, vCover);
}`;

/** mesh: the skin's own. count: how many hairs. tone: the uniform of the skin's colour. → { object, size(pixels to a radian), dispose() } */
export function createDown({ body, mesh, shared, level, count, own }) {
  const random = dice(body.recipe.seed + 311);
  const { position, normal, wall, rim, index } = mesh;
  // The more of him there is in a triangle, the more hairs.
  const faces = index.length / 3;
  const sum = new Float32Array(faces + 1);
  const at = (i) => [position[i * 3], position[i * 3 + 1], position[i * 3 + 2]];
  for (let f = 0; f < faces; f++) {
    const [a, b, c] = [index[f * 3], index[f * 3 + 1], index[f * 3 + 2]];
    let size = 0;
    if (wall[a] < 0.05 && wall[b] < 0.05 && wall[c] < 0.05 && rim[a] < 0.2) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = [...at(a), ...at(b), ...at(c)];
      size = Math.hypot((by - ay) * (cz - az) - (bz - az) * (cy - ay), (bz - az) * (cx - ax) - (bx - ax) * (cz - az), (bx - ax) * (cy - ay) - (by - ay) * (cx - ax));
    }
    sum[f + 1] = sum[f] + size;
  }
  /** Of each, to find it again on another shape of him: the corners of its triangle, where in it, and the wind over it. */
  const [on, inside, winds] = [new Uint32Array(count * 3), new Float32Array(count * 2), new Float32Array(count * 3)];
  const [root, out, way, one] = [new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count * 3)];
  for (let i = 0; i < count; i++) {
    const want = random() * sum[faces];
    let [lo, hi] = [0, faces];
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (sum[mid] <= want) lo = mid;
      else hi = mid;
    }
    let [u, v] = [random(), random()];
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    const corners = [0, 1, 2].map((k) => index[lo * 3 + k]);
    const between = (list) => [0, 1, 2].map((k) => list[corners[0] * 3 + k] * (1 - u - v) + list[corners[1] * 3 + k] * u + list[corners[2] * 3 + k] * v);
    const p = between(position);
    const n = unit(between(normal));
    // It lies in whorls that change slowly over him.
    const wind = [Math.sin(p[1] * 0.31 + 1) + 0.6 * (random() - 0.5), -0.9 + 0.8 * Math.sin(p[0] * 0.27) + 0.6 * (random() - 0.5), Math.sin(p[0] * 0.23 + p[2] * 0.2) + 0.6 * (random() - 0.5)];
    let w = [0, 1, 2].map((k) => wind[k] - n[k] * dot(wind, n));
    if (length(w) < 1e-3) w = cross(n, [0, 0, 1]);
    on.set(corners, i * 3);
    inside.set([u, v], i * 2);
    winds.set(wind, i * 3);
    root.set(p, i * 3);
    out.set(n, i * 3);
    way.set(unit(w), i * 3);
    one.set([0.05 + 0.13 * random() ** 1.6, 0.0012 + 0.0012 * random(), 0.4 + 1.1 * random()], i * 3);
  }
  const geometry = new THREE.InstancedBufferGeometry();
  const strip = [];
  const order = [];
  for (let k = 0; k <= SEGMENTS; k++) {
    strip.push(-1, k / SEGMENTS, 0, 1, k / SEGMENTS, 0);
    if (k) order.push(k * 2 - 2, k * 2 - 1, k * 2, k * 2 - 1, k * 2 + 1, k * 2);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(strip, 3));
  geometry.setIndex(order);
  for (const [key, list] of [['root', root], ['out_', out], ['way', way], ['own', one]]) geometry.setAttribute(key, new THREE.InstancedBufferAttribute(list, 3));
  geometry.instanceCount = count;
  const uPixel = { value: 0.0005 };
  const material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...shared, uTone: own.uTone, uWet: own.uWet, uPixel }, defines: definesFor(level), vertexShader: VERTEX, fragmentShader: FRAGMENT, ...blendsOver(THREE) });
  const object = new THREE.Mesh(geometry, material);
  object.frustumCulled = false;
  object.renderOrder = ORDER.hair;
  const size = new THREE.Vector4();
  object.onBeforeRender = (renderer, _, camera) => {
    // How wide a pixel is, a cm away.
    renderer.getCurrentViewport(size);
    uPixel.value = 2 / (camera.projectionMatrix.elements[5] * size.w);
    material.uniformsNeedUpdate = true;
  };
  /** The mesh has moved. */
  function follow() {
    for (let i = 0; i < count; i++) {
      const o = i * 3;
      const [a, b, c, u, v] = [on[o] * 3, on[o + 1] * 3, on[o + 2] * 3, inside[i * 2], inside[i * 2 + 1]];
      const t = 1 - u - v;
      // None in a hole that came there.
      if (wall[on[o]] >= 0.05 || rim[on[o]] >= 0.2) {
        root[o + 1] = -99;
        continue;
      }
      let [n, w] = [0, 0];
      for (let k = 0; k < 3; k++) {
        root[o + k] = position[a + k] * t + position[b + k] * u + position[c + k] * v;
        out[o + k] = normal[a + k] * t + normal[b + k] * u + normal[c + k] * v;
        n += out[o + k] ** 2;
      }
      n = Math.sqrt(n) || 1;
      let into = 0;
      for (let k = 0; k < 3; k++) into += winds[o + k] * (out[o + k] /= n);
      for (let k = 0; k < 3; k++) w += (way[o + k] = winds[o + k] - out[o + k] * into) ** 2;
      w = Math.sqrt(w) || 1;
      for (let k = 0; k < 3; k++) way[o + k] /= w;
    }
    for (const key of ['root', 'out_', 'way']) geometry.attributes[key].needsUpdate = true;
  }
  return { object, follow, dispose: () => [geometry, material].forEach((one) => one.dispose()) };
}
