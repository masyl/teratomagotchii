import * as THREE from 'three';
import { LIGHT_GLSL, ORDER, OUT_GLSL, blendsInto, blendsOver, definesFor } from '../common.js';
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
 * `hollow` of a point: how much of the room reaches it, 0 … 1; or, with `fades`, how much of it there is: it goes over into the skin without an edge; over 1, up to 2, it is all there and lies in the dark.
 * grain: how fine its bumps are, per cm. tone: { value: the colour of the skin }, and `own`: how much of its colour is not the skin's; like: what blood makes of the skin's colour there.
 * stays: how much of its light does not spread, so that what is small keeps its own colour. onto: { at, out }: the skin that it lies on is turned that way.
 */
export function fleshMaterial(at, live, { colour: pale, blood, grain = 14, bumps = 0.35, tone, own = 0.8, like = [0.95, 0.5, 0.44], fades = false, wet = 1, rough = 0.05, stays = 0, onto = null }) {
  const { uniforms, defines } = living(at, live);
  // What one is not like the other in are numbers: all of them are one shader, or two with those that fade, and a first visit waits for two (docs/REALROOM.md 2.4).
  const numbers = (glsl) => glsl.match(/[-\d.]+/g).slice(1).map(Number);
  const look = {
    uTone: tone, uPale: { value: numbers(pale) }, uBlood: { value: numbers(blood) }, uLike: { value: like }, uFlesh: { value: [grain, bumps * 3, own, stays] }, uFilm: { value: [wet, rough] },
    uOntoAt: { value: onto?.at ?? [0, 0, 0] }, uOnto: { value: onto?.out ?? [0, 0, 0] },
  };
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: { ...uniforms, ...look }, defines: { ...defines, ...(fades && { FADES: 1 }), ...(at.level.samples && { BUMPS: 1 }) }, ...(fades && { ...blendsInto(THREE), side: THREE.DoubleSide }),
    vertexShader: VERTEX.replace('void main() {', 'uniform vec3 uOntoAt; uniform vec3 uOnto; flat out vec3 vOnto;\nvoid main() {\n  vOnto = uOnto == vec3(0.0) ? uOnto : poseTurn(uOntoAt, uOnto);'),
    fragmentShader: `${LIGHT_GLSL}${OUT_GLSL}${NOISE_GLSL}
uniform vec3 uTone, uPale, uBlood, uLike;
uniform vec4 uFlesh; // how fine and how high its bumps are, how much of its colour is its own, how much of its light stays where it is
uniform vec2 uFilm;  // how wet, how rough
flat in vec3 vOnto;
in vec3 vPoint; in vec3 vNormal; in vec3 vRest; in float vAway; in float vHollow;
void main() {
#ifdef FADES
  // Most of a sheet that ends in nothing is next to nothing.
  if (vHollow < 0.05) discard;
  float open_ = 1.0 - 0.8 * max(vHollow - 1.0, 0.0), cover = smoothstep(0.0, 1.0, vHollow);
#else
  float open_ = vHollow, cover = 1.0;
#endif
  vec3 n = normalize(vNormal);
  vec3 v = normalize(cameraPosition - vPoint);
  vec3 m = n;
#ifdef BUMPS
  float g = uFlesh.x;
  float here = noise3s(vRest * g);
  vec3 up = vec3(noise3s((vRest + vec3(0.02, 0.0, 0.0)) * g), noise3s((vRest + vec3(0.0, 0.02, 0.0)) * g), noise3s((vRest + vec3(0.0, 0.0, 0.02)) * g)) - here;
  m = normalize(n - up * uFlesh.y);
#endif
  vec3 base = mix(uPale, uBlood, smoothstep(0.3, 0.75, noise3s(vRest * 4.0 + 5.0)));
  base = mix(uTone * uLike, base, uFlesh.z);
  vec3 to = lampFrom(vPoint);
  float reach = lampReaches(vPoint, n) * open_;
  // Where the lamp only grazes the skin it does not reach what lies on it either.
  if (vOnto != vec3(0.0)) reach *= smoothstep(-0.02, 0.3, dot(normalize(vOnto), to));
  vec3 room = roomLight(n);
  vec3 light = lampLight(vPoint) * clamp((dot(m, to) + 0.15) / 1.15, 0.0, 1.0) * reach + room * open_;
  // In a hole light goes from wall to wall, and comes out red.
  light += 0.8 * (1.0 - open_) * room * vec3(1.0, 0.5, 0.42);
#ifdef FADES
  oLight = vec4((1.0 - uFlesh.w) * base * light * cover, cover);
#else
  oLight = vec4((1.0 - uFlesh.w) * base * light, vAway);
#endif
  float k = film(dot(m, v));
  oShine = vec4((uFlesh.w * base * light + k * roomShine(vPoint, reflect(-v, m), uFilm.y) * open_ * uFilm.x) * cover, cover);
}`,
  });
}

/** Clear water with an edge as thin as nothing: attribute `hollow` is how thick it lies, 0 … 1. */
export function waterMaterial(at, live, { cloudy = 0 } = {}) {
  const { uniforms, defines } = living(at, live);
  return new THREE.ShaderMaterial({
    userData: { first: null }, // on a device that does not know its shader he comes first, and then this (../world/first.js)
    glslVersion: THREE.GLSL3, uniforms, defines, vertexShader: VERTEX, side: THREE.DoubleSide, ...blendsOver(THREE),
    fragmentShader: `${LIGHT_GLSL}${OUT_GLSL}${NOISE_GLSL}
in vec3 vPoint; in vec3 vNormal; in vec3 vRest; in float vAway; in float vHollow;
void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(cameraPosition - vPoint);
  if (dot(n, v) < 0.0) n = -n;
  float thick = smoothstep(0.0, 0.35, vHollow);
  float k = film(dot(n, v));
  // Water in a corner turns every way: some of it always catches the lamp and the window.
  vec3 glow = 0.05 * roomShine(vPoint, reflect(-v, n), 0.2);
  float reach = lampReaches(vPoint, n);
  vec3 to = lampFrom(vPoint);
  // What the lamp throws through it comes together on the side turned away from the lamp.
  float through = pow(clamp(0.5 - 0.5 * dot(n, to), 0.0, 1.0), 3.0);
  vec3 light = k * roomShine(vPoint, reflect(-v, n), 0.012) * mix(0.35, 1.0, reach) + glow * mix(0.25, 1.0, reach) + (0.05 * through + ${cloudy.toFixed(3)}) * (lampLight(vPoint) * reach + roomLight(n));
  float cover = clamp(k + ${(0.05 + cloudy).toFixed(3)}, 0.0, 1.0) * thick;
  oLight = vec4(0.0);
  oShine = vec4(light * thick, cover);
}`,
  });
}

/** The share of the rows and columns that a sheet keeps, for the parts that are made right now: createParts sets it, and all of them are made in one go. */
let share = 1;
export function atShare(k, make) {
  share = k ?? 1;
  try {
    return make();
  } finally {
    share = 1;
  }
}
/** So many of n lines, spread evenly, the first and the last among them; in a ring there is no last. */
export function some(n, isRing = false) {
  const many = Math.min(n, Math.max(isRing ? 6 : 3, Math.round(n * share)));
  return Array.from({ length: many }, (_, i) => (isRing ? Math.floor((i * n) / many) : Math.round((i * (n - 1)) / (many - 1))));
}

/** A sheet of rows × columns points given by point(i, j) → [x, y, z] (the shape at rest), hollow(i, j) → 0 … 1. round: the last column is the first again; points: the rows, first or last or both, that are one point. Fewer are made where the level has fewer (`some`); all: every one, or 'rows'. */
export function sheet(rowsAsked, columnsAsked, pointOf, hollowOf = () => 1, { round = false, flip = false, points: ends = [], all = false } = {}) {
  const every = (n) => Array.from({ length: n }, (_, i) => i);
  const [is, js] = [all ? every(rowsAsked) : some(rowsAsked), all === true ? every(columnsAsked) : some(columnsAsked, round)];
  const [rows, columns] = [is.length, js.length];
  const [point, hollow] = [pointOf, hollowOf].map((of) => (i, j) => of(is[i], js[j]));
  const points = ends.map((i) => is.indexOf(i));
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
  geometry.userData = { rows, columns };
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
  // Odd: one of them is its crest.
  const ACROSS = Math.max(3, 2 * Math.round(4 * share) + 1);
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
  }, (j) => 1 - Math.abs((j / (ACROSS - 1)) * 2 - 1), { round: closed, all: 'rows' });
}

/** Some of the rows of a sheet, with the normals that they had in the whole of it: two that meet do not show it. */
export function rowsOf(geometry, columns, from, to, hollow, { flip = false } = {}) {
  const cut = (name) => geometry.attributes[name].array.slice(from * columns * 3, to * columns * 3);
  const [position, normal] = [cut('position'), cut('normal')];
  const part = sheet(to - from, columns, (i, j) => position.slice((i * columns + j) * 3, (i * columns + j) * 3 + 3), hollow, { round: true, flip, all: true });
  part.attributes.normal.array.set(normal);
  return part;
}

/** A place beside the middle of a part, on the skin → (x, y, h) → the point, x and y in cm of the skin as it lies there now, h cm above it. */
export function laidOn(body, part) {
  const middle = body.at(body.beside(part.id, 0, 0)).position;
  const [kx, ky] = [[0.3, 0], [0, 0.3]].map(([x, y]) => Math.hypot(...body.at(body.beside(part.id, x, y)).position.map((v, a) => v - middle[a])) / 0.3 || 1);
  return (x, y, h) => {
    const here = body.at(body.beside(part.id, x / kx, y / ky));
    return here.position.map((v, a) => v + here.normal[a] * h);
  };
}

/**
 * The hem of flesh that lies against something hard: a gum round a tooth, the fold round a nail. It comes up from under the edge of it, goes over in a round, and
 * goes over into the skin without an end. outline(j) → [x, y] cm; much(j) 0 … 1: how much of it there is there; high, wide: cm.
 */
const HEM = [[-0.22, -0.5, 1.95], [-0.16, 0.25, 1.75], [-0.08, 0.72, 1.4], [0, 0.95, 1.12], [0.09, 1, 1], [0.2, 0.86, 1], [0.34, 0.6, 0.88], [0.5, 0.34, 0.62], [0.68, 0.16, 0.34], [0.85, 0.07, 0.12], [1, 0.03, 0]];
export function hem(at, part, keep, { outline, count, closed = true, much = () => 1, high = 0.07, wide = 0.3, name, ...flesh }) {
  const lay = laidOn(at.body, part);
  const line = Array.from({ length: count }, (_, j) => outline(j));
  const out = line.map((_, j) => {
    const [a, b] = [line[closed ? (j + count - 1) % count : Math.max(0, j - 1)], line[closed ? (j + 1) % count : Math.min(count - 1, j + 1)]];
    const [x, y] = [b[1] - a[1], a[0] - b[0]];
    const long = Math.hypot(x, y) || 1;
    return [x / long, y / long];
  });
  const geometry = sheet(HEM.length, count, (i, j) => {
    const [d, h] = HEM[i];
    return lay(line[j][0] + out[j][0] * d * wide, line[j][1] + out[j][1] * d * wide, 0.004 + h * high * much(j));
  }, (i, j) => HEM[i][2] * Math.min(1, much(j) * 1.6), { round: closed, flip: true });
  keep.put(geometry, fleshMaterial(at, keep.live, { tone: keep.tone, onto: { at: part.surface ?? part.position, out: part.out }, ...flesh, fades: true }), { order: ORDER.parts + 0.2, name });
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
  const lives = at.was?.lives ?? new Map();
  return {
    /** How each of them lives on, by its name: from the ones before, when he is made again while one looks (`at.was`). */
    lives,
    lifeOf(id, make) {
      if (!lives.has(id)) lives.set(id, make());
      return lives.get(id);
    },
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
