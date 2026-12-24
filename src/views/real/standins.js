import * as THREE from 'three';
import { LIGHT_GLSL, ORDER, OUT_GLSL, POSE_GLSL, blendsOver, definesFor } from './common.js';
import { shadeOf } from './stage.js';

/**
 * Skin, hair and parts in their plainest form, by the interface of docs/BODY.md part 8: each of the three tracks looks at its own work beside the other two.
 * They are never on the site. What they show of the interface: both outputs, the pose, the shadow, what is seen through.
 */

const VERTEX = `${POSE_GLSL} in float wall; out vec3 vPoint; out vec3 vNormal; out float vAway; out float vWall;
void main() { vPoint = poseBody(position); vNormal = poseNormal(position, normal); vWall = wall; vec4 seen = viewMatrix * vec4(vPoint, 1.0); vAway = -seen.z; gl_Position = projectionMatrix * seen; }`;
const HEAD = `${LIGHT_GLSL}${OUT_GLSL} in vec3 vPoint; in vec3 vNormal; in float vAway; in float vWall; uniform vec3 uColour;`;
const solid = ({ shared, level }, colour, body) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...shared, uColour: { value: new THREE.Color(colour) } }, defines: definesFor(level), vertexShader: VERTEX, fragmentShader: `${HEAD} void main() { vec3 n = normalize(vNormal); vec3 light = lampLight(vPoint) * max(0.0, dot(n, lampFrom(vPoint))) * lampReaches(vPoint, n) + roomLight(n); ${body} }` });

export function createSkin(at) {
  const { mesh, look, shared } = at;
  const geometry = new THREE.BufferGeometry();
  for (const [key, size] of [['position', 3], ['normal', 3], ['wall', 1]]) geometry.setAttribute(key, new THREE.BufferAttribute(mesh[key], size));
  geometry.setIndex(new THREE.BufferAttribute(mesh.index, 1));
  const material = solid(at, look.tone, 'oLight = vec4(mix(uColour, vec3(0.45, 0.09, 0.08), vWall) * light, vAway); oShine = vec4(0.03 * roomShine(vPoint, reflect(normalize(vPoint - cameraPosition), n), 0.35), 1.0);');
  const object = new THREE.Mesh(geometry, material);
  object.frustumCulled = false;
  object.renderOrder = ORDER.skin;
  object.userData.shade = shadeOf(shared);
  return {
    object, spread: [0.32, 0.13, 0.07],
    update: (_, { tone }) => material.uniforms.uColour.value.set(tone),
    dispose: () => [geometry, material, object.userData.shade].forEach((one) => one.dispose()),
  };
}

export function createParts(at) {
  const object = new THREE.Group();
  const shade = shadeOf(at.shared);
  const own = [shade];
  const put = (geometry, material, part, order = ORDER.parts) => {
    const matrix = new THREE.Matrix4().makeBasis(...[part.across, part.up, part.out].map((v) => new THREE.Vector3(...v))).setPosition(...part.position);
    geometry.applyMatrix4(matrix).setAttribute('wall', new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count), 1));
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    if (order !== ORDER.wet) mesh.userData.shade = shade;
    object.add(mesh);
    own.push(geometry, material);
  };
  for (const part of at.body.parts) {
    if (['under', 'deep'].includes(part.seen) || ['hair', 'scar', 'mouth', 'orifice'].includes(part.kind) || part.open === 0) continue;
    if (part.kind === 'eye') {
      const ball = new THREE.SphereGeometry(part.size, 48, 32);
      put(ball, solid(at, '#e8e0d4', 'oLight = vec4(0.0); oShine = vec4(uColour * light, 1.0);'), part);
      const [x, y] = [part.aimX ?? 0, part.aimY ?? 0].map((v) => (v * Math.PI) / 180);
      put(new THREE.SphereGeometry(part.size * 1.004, 32, 12, 0, Math.PI * 2, 0, 0.45).rotateX(Math.PI / 2).rotateX(-y).rotateY(x), solid(at, '#4b5a60', 'oLight = vec4(0.0); oShine = vec4(uColour * light * smoothstep(0.1, 0.3, 1.0), 1.0);'), part);
      const wet = solid(at, '#ffffff', 'vec3 d = reflect(normalize(vPoint - cameraPosition), n); float k = 0.03 + 0.97 * pow(1.0 - max(0.0, dot(n, normalize(cameraPosition - vPoint))), 5.0); oLight = vec4(0.0, 0.0, 0.0, k); oShine = vec4(k * roomShine(vPoint, d, 0.02), k);');
      put(new THREE.SphereGeometry(part.size * 1.012, 48, 32), Object.assign(wet, blendsOver(THREE)), part, ORDER.wet);
    } else put(part.kind === 'nail' ? new THREE.SphereGeometry(part.size, 24, 12).scale(0.8, 1, 0.16) : new THREE.SphereGeometry(part.size, 24, 16).scale(0.6, 0.6, 1), solid(at, '#d9caa6', 'oLight = vec4(0.0); oShine = vec4(uColour * light + 0.05 * roomShine(vPoint, reflect(normalize(vPoint - cameraPosition), n), 0.15), 1.0);'), part);
  }
  return { object, update() {}, dispose: () => own.forEach((one) => one.dispose()) };
}

export function createHair(at) {
  const { body, level, shared } = at;
  const [points, index] = [[], []];
  let seed = body.recipe.seed;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const part of body.parts.filter(({ kind, seen }) => kind === 'hair' && !['under', 'deep'].includes(seen))) for (let i = 0; i < 300; i++) {
    const [r, a] = [part.size * Math.sqrt(random()), random() * Math.PI * 2];
    const root = body.at(body.beside(part.id, r * Math.cos(a), r * Math.sin(a)));
    for (let k = 0; k <= level.segments; k++) {
      const t = k / level.segments;
      points.push(...root.position.map((v, c) => v + part.length * t * (root.normal[c] * (1 - 0.6 * t) + part.up[c] * t * 0.6)));
      if (k) index.push(points.length / 3 - 2, points.length / 3 - 1);
    }
  }
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3)).setIndex(index);
  const material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: shared, vertexShader: `${POSE_GLSL} void main() { gl_Position = projectionMatrix * viewMatrix * vec4(poseBody(position), 1.0); }`, fragmentShader: `${OUT_GLSL} void main() { oLight = vec4(0.0, 0.0, 0.0, 0.5); oShine = vec4(vec3(0.05, 0.03, 0.02) * 0.5, 0.5); }`, ...blendsOver(THREE) });
  const object = new THREE.LineSegments(geometry, material);
  object.frustumCulled = false;
  object.renderOrder = ORDER.hair;
  return { object, update() {}, dispose: () => [geometry, material].forEach((one) => one.dispose()) };
}
