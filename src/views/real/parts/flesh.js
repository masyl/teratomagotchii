import * as THREE from 'three';
import { LIGHT_GLSL, ORDER, OUT_GLSL, blendsOver, definesFor } from '../common.js';
import { shadeOf } from '../stage.js';
import { NOISE_GLSL } from './glsl.js';
import { POSE_LIVING_GLSL } from './living.js';

/** What is wet and living beside the skin: the bit of pink in the corner of an eye, the tongue and the ridge of a gum in the slit; and clear water on all of it. */

const living = (at, live) => ({ uniforms: { ...at.shared, uLiving: live.uniform }, defines: { ...definesFor(at.level), LIVING: live.count } });

const VERTEX = `${POSE_LIVING_GLSL}
in float hollow;
out vec3 vPoint; out vec3 vNormal; out vec3 vRest; out float vAway; out float vHollow;
void main() {
  vPoint = poseBody(position);
  vNormal = poseNormal(position, normal);
  vRest = position;
  vHollow = hollow;
  vec4 seen = viewMatrix * vec4(vPoint, 1.0);
  vAway = -seen.z;
  gl_Position = projectionMatrix * seen;
}`;

/**
 * `hollow` of a point: how much of the room reaches it, 0 … 1; or, with `fades`, how much of it there is: it goes over into the skin without an edge.
 * grain: how fine its bumps are, per cm. tone: { value: the colour of the skin }, and `own`: how much of its colour is not the skin's.
 */
export function fleshMaterial(at, live, { colour: pale, blood, grain = 14, bumps = 0.35, tone, own = 0.8, fades = false, wet = 1, rough = 0.05 }) {
  const { uniforms, defines } = living(at, live);
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: { ...uniforms, uTone: tone }, defines, vertexShader: VERTEX, ...(fades && { ...blendsOver(THREE), side: THREE.DoubleSide }),
    fragmentShader: `${LIGHT_GLSL}${OUT_GLSL}${NOISE_GLSL}
uniform vec3 uTone;
in vec3 vPoint; in vec3 vNormal; in vec3 vRest; in float vAway; in float vHollow;
void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(cameraPosition - vPoint);
  float g = ${grain.toFixed(1)};
  float here = noise3s(vRest * g);
  vec3 up = vec3(noise3s((vRest + vec3(0.02, 0.0, 0.0)) * g), noise3s((vRest + vec3(0.0, 0.02, 0.0)) * g), noise3s((vRest + vec3(0.0, 0.0, 0.02)) * g)) - here;
  vec3 m = normalize(n - up * ${(bumps * 3).toFixed(2)});
  vec3 base = mix(${pale}, ${blood}, smoothstep(0.3, 0.75, noise3s(vRest * 4.0 + 5.0)));
  base = mix(uTone * vec3(0.95, 0.5, 0.44), base, ${own.toFixed(2)});
  float open_ = ${fades ? '1.0' : 'vHollow'};
  float cover = ${fades ? 'smoothstep(0.0, 1.0, vHollow)' : '1.0'};
  vec3 to = lampFrom(vPoint);
  float reach = lampReaches(vPoint, n) * open_;
  vec3 light = lampLight(vPoint) * clamp((dot(m, to) + 0.15) / 1.15, 0.0, 1.0) * reach + roomLight(n) * open_;
  oLight = vec4(base * light * cover, ${fades ? 'cover' : 'vAway'});
  float k = film(dot(m, v));
  oShine = vec4(k * roomShine(vPoint, reflect(-v, m), ${rough.toFixed(3)}) * open_ * cover * ${wet.toFixed(2)}, cover);
}`,
  });
}

/** Clear water with an edge as thin as nothing: attribute `hollow` is how thick it lies, 0 … 1. */
export function waterMaterial(at, live, { cloudy = 0 } = {}) {
  const { uniforms, defines } = living(at, live);
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms, defines, vertexShader: VERTEX, side: THREE.DoubleSide, ...blendsOver(THREE),
    fragmentShader: `${LIGHT_GLSL}${OUT_GLSL}${NOISE_GLSL}
in vec3 vPoint; in vec3 vNormal; in vec3 vRest; in float vAway; in float vHollow;
void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(cameraPosition - vPoint);
  if (dot(n, v) < 0.0) n = -n;
  float thick = smoothstep(0.0, 0.35, vHollow);
  float k = film(dot(n, v));
  float reach = lampReaches(vPoint, n);
  vec3 to = lampFrom(vPoint);
  // What the lamp throws through it comes together on the side turned away from the lamp.
  float through = pow(clamp(0.5 - 0.5 * dot(n, to), 0.0, 1.0), 3.0);
  vec3 light = k * roomShine(vPoint, reflect(-v, n), 0.012) * mix(0.35, 1.0, reach) + (0.05 * through + ${cloudy.toFixed(3)}) * (lampLight(vPoint) * reach + roomLight(n));
  float cover = clamp(k + ${(0.05 + cloudy).toFixed(3)}, 0.0, 1.0) * thick;
  oLight = vec4(0.0, 0.0, 0.0, cover);
  oShine = vec4(light * thick, cover);
}`,
  });
}

/** A sheet of rows × columns points given by point(i, j) → [x, y, z] (the shape at rest), hollow(i, j) → 0 … 1. round: the last column is the first again; points: the rows, first or last or both, that are one point. */
export function sheet(rows, columns, point, hollow = () => 1, { round = false, flip = false, points = [] } = {}) {
  const position = new Float32Array(rows * columns * 3);
  const thick = new Float32Array(rows * columns);
  const index = [];
  for (let i = 0; i < rows; i++) for (let j = 0; j < columns; j++) {
    position.set(point(i, j), (i * columns + j) * 3);
    thick[i * columns + j] = hollow(i, j);
    if (i < rows - 1 && (round || j < columns - 1)) {
      const [a, b] = [i * columns + j, i * columns + ((j + 1) % columns)];
      const [c, d] = [a + columns, b + columns];
      index.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
    }
  }
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(position, 3)).setAttribute('hollow', new THREE.BufferAttribute(thick, 1)).setIndex(index);
  geometry.computeVertexNormals();
  const normal = geometry.attributes.normal.array;
  for (const i of points) {
    const sum = [0, 0, 0];
    for (let j = 0; j < columns; j++) for (let a = 0; a < 3; a++) sum[a] += normal[(i * columns + j) * 3 + a];
    const long = Math.hypot(...sum) || 1;
    for (let j = 0; j < columns; j++) normal.set(sum.map((v) => v / long), (i * columns + j) * 3);
  }
  return geometry;
}

/**
 * A drop or a trickle that lies on something: along `path` ([{ at, normal }, …], the shape at rest), so wide and so high at each of its points, cm.
 * Its edges are thin. closed: it goes round.
 */
export function trickle(path, wide, high, { closed = false } = {}) {
  const ACROSS = 9;
  const count = path.length;
  const side = path.map((_, i) => {
    const [a, b] = [path[closed ? (i + count - 1) % count : Math.max(0, i - 1)].at, path[closed ? (i + 1) % count : Math.min(count - 1, i + 1)].at];
    const t = [0, 1, 2].map((k) => b[k] - a[k]);
    const n = path[i].normal;
    const v = [t[1] * n[2] - t[2] * n[1], t[2] * n[0] - t[0] * n[2], t[0] * n[1] - t[1] * n[0]];
    const long = Math.hypot(...v) || 1;
    return v.map((x) => x / long);
  });
  return sheet(ACROSS, count, (j, i) => {
    const s = (j / (ACROSS - 1)) * 2 - 1;
    const h = high(i) * (1 - s * s) - 0.002;
    return path[i].at.map((v, k) => v + side[i][k] * s * wide(i) + path[i].normal[k] * h);
  }, (j) => 1 - Math.abs((j / (ACROSS - 1)) * 2 - 1), { round: closed });
}

/** What makes and forgets the meshes of one body: put(geometry, material, { order, shade }) */
export function keeper(at, live) {
  const group = new THREE.Group();
  /** The colour of his skin, for what goes over into it. */
  const tone = { value: new THREE.Color(at.look.tone) };
  const own = new Set();
  /** 1: all of him is wet, as his inside is. */
  const wet = { value: at.body.inside ? 1 : 0 };
  let still = null;
  return {
    group, own, tone, wet, live,
    /** What throws the shadow of a thing whose points only follow the pose. */
    stillShade() {
      if (!still) own.add((still = shadeOf(at.shared)));
      return still;
    },
    put(geometry, material, { order = ORDER.parts, shade: throws = null, name = '' } = {}) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      mesh.name = name;
      if (throws) mesh.userData.shade = throws;
      own.add(geometry).add(material);
      if (throws) own.add(throws);
      group.add(mesh);
      return mesh;
    },
    dispose() {
      for (const one of own) one.dispose();
      own.clear();
      group.clear();
    },
  };
}
