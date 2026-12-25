import * as THREE from 'three';
import { LIGHT_GLSL, ORDER, OUT_GLSL, POSE_GLSL, definesFor } from '../common.js';
import { hem, laidOn, sheet, some, trickle, waterMaterial } from './flesh.js';
import { NOISE_GLSL, colour } from './glsl.js';
import { dice } from './life.js';
import { nearOf } from './near.js';
import { createStain } from './stain.js';

/**
 * What is hard on him (docs/BODY.md part 10, body-parts): teeth, nails, bones, and small things that were put on him. Each is one closed sheet in the frame of
 * its part, cm: x across, y up, z out of him; the skin stands round it, and createStain() puts its shadow and the blood of the gum there.
 */
const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const ramp = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

const VERTEX = `${POSE_GLSL}
in float hollow; in vec3 local;
uniform vec3 uOntoAt; uniform vec3 uOnto; flat out vec3 vOnto;
out vec3 vPoint; out vec3 vNormal; out vec3 vLocal; out float vAway; out float vHollow;
void main() {
  vPoint = poseBody(position);
  vNormal = poseNormal(position, normal);
  vOnto = poseTurn(uOntoAt, uOnto);
  vLocal = local;
  vHollow = hollow;
  vec4 seen = viewMatrix * vec4(vPoint, 1.0);
  vAway = -seen.z;
  gl_Position = projectionMatrix * seen;
}`;

/**
 * look: GLSL that sets `base` (its colour), `bump` (a bend of its normal), `rough` 0 … 1, `soft` 0 … 1 (how far light goes round in it), `clear` 0 … 1 (how much
 * comes through where it is thin), `mirror` (what it sends back straight on: 0.04, a metal 0.6) and `inFlesh` 0 … 1 (how much of its light spreads as the skin's).
 */
const hard = (at, part, keep, uniforms, look) => new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3, uniforms: { ...at.shared, uTone: keep.tone, uWet: keep.wet, uOntoAt: { value: part.surface ?? part.position }, uOnto: { value: part.out }, ...uniforms }, defines: definesFor(at.level), vertexShader: VERTEX,
  fragmentShader: `${LIGHT_GLSL}${OUT_GLSL}${NOISE_GLSL}
flat in vec3 vOnto; in vec3 vPoint; in vec3 vNormal; in vec3 vLocal; in float vAway; in float vHollow;
const float SHOWN = 0.62;
uniform vec3 uTone; uniform float uWet; ${Object.entries(uniforms).map(([key, { type = 'float' }]) => `uniform ${type} ${key};`).join(' ')}
void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(cameraPosition - vPoint);
  vec3 base = vec3(0.6), bump = vec3(0.0);
  float rough = 0.2, soft = 0.2, clear = 0.0, mirror = 0.04, inFlesh = 0.0, high_ = smoothstep(0.0, 0.5, vLocal.z);
  vec3 q = vLocal;
  ${look}
  vec3 m = normalize(n + bump);
  vec3 to = lampFrom(vPoint);
  // Where the light only grazes, the picture of the shadows is too coarse to be asked alone.
  vec3 aside = normalize(cross(n, vec3(0.31, 0.9, 0.2))) * 0.07, along = cross(n, aside);
  // The picture of the shadows is coarser than these things are: it is asked at five places, for what lies low a little above the skin.
  vec3 there = vPoint + normalize(vOnto) * 0.14 * (1.0 - high_);
  float reach = 0.2 * (lampReaches(there, n) + lampReaches(there + aside, n) + lampReaches(there - aside, n) + lampReaches(there + along, n) + lampReaches(there - along, n));
  float deep = 0.2 * (lampDepth(there) + lampDepth(there + aside) + lampDepth(there - aside) + lampDepth(there + along) + lampDepth(there - along));
  // Where it only grazes the skin, it does not reach what lies low on it.
  reach *= smoothstep(-0.12, 0.22, dot(n, to)) * mix(smoothstep(-0.02, 0.3, dot(normalize(vOnto), to)), 1.0, high_);
  float lit = clamp((dot(m, to) + soft) / (1.0 + soft), 0.0, 1.0);
  vec3 lamp = lampLight(vPoint);
  // Close to the desk he keeps its light from what is on him, as from his skin.
  float below = clamp(0.5 - 0.5 * normalize(vOnto).y, 0.0, 1.0);
  float room = vHollow * (1.0 - below * 0.8 * exp(-max(0.0, vPoint.y) * 0.35)) * mix(0.55, 1.0, high_);
  vec3 light = lamp * lit * reach * mix(1.0, vHollow, 0.5) + roomLight(m) * room;
  // What comes in on the far side and out on this one, yellower the farther it went.
  light += lamp * lampComes(vPoint) * clear * exp(-vec3(1.6, 2.3, 3.6) * max(deep, 0.12)) * clamp(0.45 - 0.55 * dot(n, to), 0.0, 1.0);
  // As bright as the skin is shown, or it would glow beside it in the shade.
  light *= SHOWN;
  rough = mix(rough, 0.02, uWet * 0.8);
  float k = mirror + (1.0 - mirror) * pow(1.0 - clamp(dot(m, v), 0.0, 1.0), 5.0) * (1.0 - 0.6 * rough);
  vec3 shine = k * roomShine(vPoint, reflect(-v, m), rough) * mix(0.3, 1.0, reach) * room * 1.6;
  oLight = inFlesh > 0.05 ? vec4(base * light * inFlesh, vAway) : vec4(0.0);
  oShine = vec4(base * light * (1.0 - inFlesh) + shine * (mirror > 0.3 ? base : vec3(1.0)), 1.0);
}`,
});

/** All of a part that its own shape is made of. */
const wordOf = ({ body }, { id, kind, size, shape, grown, what }) => [body.recipe.seed, id, kind, size, shape, grown, what];
/** What stands on him is as hard when he is another shape: the newest of them, in the frame of their part. Its word → { spots, normals, local, hollow, index, … }. */
const stood = new Map();
const KEPT = 24;
/**
 * Points in the frame of the part, [x, y, z] cm, → a mesh on him. lean: [aside, up] degrees that it stands out of the straight.
 * word: all that its points are made of beside the frame: with the same one they are not worked out again.
 */
function stand(part, rows, columns, point, { hollow, points = [], lean = [0, 0], flip = false, word } = {}) {
  const name = JSON.stringify([word, rows, columns, some(100).length, lean, flip]);
  let its = stood.get(name);
  const axes = [part.across, part.up, part.out];
  if (!its) {
    const [a, b] = lean.map((v) => (v * Math.PI) / 180);
    const [local, spots] = [[], []];
    const made = sheet(rows, columns, (i, j) => {
      const [x, y, z] = point(i, j);
      local.push(x, y, z);
      const [x1, z1] = [x * Math.cos(a) + z * Math.sin(a), z * Math.cos(a) - x * Math.sin(a)];
      const [y1, z2] = [y * Math.cos(b) + z1 * Math.sin(b), z1 * Math.cos(b) - y * Math.sin(b)];
      spots.push(x1, y1, z2);
      return part.position.map((v, k) => v + part.across[k] * x1 + part.up[k] * y1 + part.out[k] * z2);
    }, hollow, { round: true, flip, points });
    const normal = made.attributes.normal.array;
    const normals = normal.map((_, i) => { const o = i - (i % 3); return axes[i % 3].reduce((sum, v, k) => sum + v * normal[o + k], 0); });
    its = { spots: Float32Array.from(spots), normals, local: Float32Array.from(local), hollow: made.attributes.hollow.array, index: made.index.array, shape: made.userData };
    made.dispose();
  } else stood.delete(name);
  stood.set(name, its);
  if (stood.size > KEPT) stood.delete(stood.keys().next().value);
  const [position, normal] = [new Float32Array(its.spots.length), new Float32Array(its.spots.length)];
  for (let o = 0; o < position.length; o += 3) for (let k = 0; k < 3; k++) {
    position[o + k] = part.position[k] + axes[0][k] * its.spots[o] + axes[1][k] * its.spots[o + 1] + axes[2][k] * its.spots[o + 2];
    normal[o + k] = axes[0][k] * its.normals[o] + axes[1][k] * its.normals[o + 1] + axes[2][k] * its.normals[o + 2];
  }
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(position, 3)).setAttribute('hollow', new THREE.BufferAttribute(its.hollow, 1)).setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setIndex(new THREE.BufferAttribute(its.index, 1));
  geometry.userData = { ...its.shape };
  return geometry.setAttribute('local', new THREE.BufferAttribute(its.local, 3));
}

// ─── Teeth ───

const ENAMEL = `
  float high = clamp((q.z - uGum) / uSize, 0.0, 1.0);
  float thin = smoothstep(0.72, 1.0, high);
  float cloud = noise3s(q * 5.0 + uSeed);
  // Under the enamel the yellow of the tooth itself; toward the edge there is only enamel, grey and clear.
  base = mix(${colour('#b98f52')}, ${colour('#d8c9a8')}, smoothstep(-0.05, 0.62, high + 0.16 * (cloud - 0.5)));
  base = mix(base, ${colour('#b8b6a8')}, thin * 0.55);
  // Chalky patches of one that is not ready.
  base = mix(base, ${colour('#ece6d8')}, uYoung * smoothstep(0.5, 0.75, noise3s(q * 7.0 + uSeed + 4.0)) * 0.8);
  base = mix(base, ${colour('#7d5730')}, clamp((1.0 - vHollow) * 0.85 + 0.3 * (1.0 - smoothstep(-0.06, 0.07, q.z - uGum + 0.04 * cloud)), 0.0, 0.8));
  // Hair cracks that go up it, and the fine rings it grew in.
  float crack = smoothstep(0.02, 0.0, abs(noise3(vec3(q.xy * 5.0, q.z * 0.9 + uSeed)) - 0.5)) * smoothstep(0.55, 0.75, noise3(q * 3.0 + uSeed)) * smoothstep(0.1, 0.3, high);
  base *= 1.0 - 0.13 * crack;
  // Clouds in the depth of it, and the small pits of its face.
  base *= 0.9 + 0.2 * noise3s(q * 9.0 + 2.0 * uSeed);
  vec3 rings = vec3(0.0, 0.0, 1.0) * sin(q.z * 210.0 / (0.6 + uSize) + 3.0 * cloud);
  bump = (vec3(noise3(q * 16.0), noise3(q * 16.0 + 9.0), noise3(q * 16.0 + 21.0)) - 0.5) * 0.13;
  bump += 0.012 * rings;
  rough = 0.24 + 0.14 * cloud + 0.12 * uYoung;
  soft = 0.5;
  clear = 0.10 + 0.9 * thin;
  mirror = 0.042;
  inFlesh = 0.3;`;

/** Its outline and its crown: wide(a, z01) → how far from its axis; top(x, y) → how high the crown stands there. s: its size. */
const TEETH = {
  peg: (s, r) => ({
    lean: [6, -9],
    wide: (a, t) => s * (0.61 + 0.06 * Math.sin(t * 3.1)) * (1 - 0.3 * t ** 1.8) / Math.hypot(Math.cos(a), Math.sin(a) / 0.86) * (1 + 0.025 * Math.sin(a * 3 + r)),
    top: (x, y) => s * (1.02 + 0.1 * (x / s) - 0.75 * ((x / s) ** 2 + (y / s) ** 2) - 0.05 * Math.exp(-(((x / s - 0.08) / 0.05) ** 2)) * (1 + Math.sin(r))),
    round: 2.7,
  }),
  molar: (s, r) => ({
    lean: [-5, 7],
    wide: (a, t) => s * (0.56 + 0.12 * Math.sin(Math.min(1, t * 1.25) * 2.2)) * (1 + 0.055 * Math.cos(a * 4 + 0.5) + 0.03 * Math.sin(a * 2 + r)),
    top: (x, y) => {
      const [u, v] = [x / s, y / s];
      const cusps = [[0.3, 0.29, 0.26], [-0.31, 0.27, 0.21], [-0.27, -0.32, 0.24], [0.33, -0.26, 0.18], [0.02, -0.42, 0.1]];
      const high = cusps.reduce((sum, [cx, cy, h]) => sum + h * Math.exp(-((u - cx) ** 2 + (v - cy) ** 2) / 0.035), 0);
      const groove = 0.05 * Math.exp(-((u + 0.12 * Math.sin(v * 7)) ** 2) / 0.0016) + 0.04 * Math.exp(-((v + 0.1 * Math.sin(u * 6 + 1)) ** 2) / 0.0014);
      return s * (0.42 + high - groove);
    },
    round: 5,
  }),
  shard: (s, r) => ({
    lean: [0, -3],
    wide: (a, t) => s * (0.54 + 0.05 * t) / Math.hypot(Math.cos(a), Math.sin(a) / (0.92 - 0.16 * t)) * (1 + 0.02 * Math.sin(a * 4 + r)),
    // Broken off aslant.
    top: (x, y) => {
      const u = x / s;
      return s * (0.78 + 0.26 * u + 0.035 * Math.sin(u * 9 + r) + 0.012 * Math.sin(u * 17 + (y / s) * 5) - 0.12 * (y / s));
    },
    round: 9,
  }),
};

/** A blunt tooth in a mouth: `place` is where it comes out of the gum, { id, position, out: along it, up: its face, across, surface, wide: half of that, long }, cm. */
export function crownIn(at, place, keep) {
  const random = dice(at.body.recipe.seed, place.id);
  const { wide, long } = place;
  const [ROWS, COLUMNS] = [40, 72];
  const point = (i, j) => {
    const a = (j / COLUMNS) * TAU;
    const turn = (i / (ROWS - 1)) ** 0.9 * (Math.PI / 2);
    const t = Math.min(1, Math.sin(turn) ** (2 / 6));
    const r = (wide * (0.92 + 0.1 * t) * Math.max(0, Math.cos(turn)) ** (2 / 6)) / (Math.abs(Math.cos(a)) ** 3.4 + Math.abs(Math.sin(a) / 0.55) ** 3.4) ** (1 / 3.4);
    const [x, y] = [r * Math.cos(a), r * Math.sin(a)];
    return [x, y, mix(-0.4, long * (1 + 0.07 * (x / wide) - 0.08 * (x / wide) ** 2), t)];
  };
  const geometry = stand(place, ROWS, COLUMNS, point, { points: [ROWS - 1], lean: [6, 4], hollow: (i, j) => 0.55 + 0.45 * ramp(-0.1, 0.35, point(i, j)[2]), word: [at.body.recipe.seed, place.id, wide, long] });
  keep.put(geometry, hard(at, place, keep, { uSize: { value: long }, uGum: { value: -0.25 }, uYoung: { value: 0 }, uSeed: { value: random() * 20 } }, ENAMEL), { shade: keep.stillShade(), name: place.id });
}

function tooth(at, part, keep) {
  const grown = part.grown ?? 1;
  const random = dice(at.body.recipe.seed, part.id);
  const s = part.size;
  const shape = TEETH[part.shape ?? 'peg'](s, random() * 6);
  const [ROWS, COLUMNS] = [46, 84];
  const root = -0.75 * s;
  const crown = 0.55 + 0.45 * grown;
  /** One rounded sheet from the root to the middle of the crown: the larger `round`, the squarer its shoulder. */
  const point = (i, j) => {
    const a = (j / COLUMNS) * TAU;
    const turn = (i / (ROWS - 1)) ** 0.9 * (Math.PI / 2);
    const t = Math.min(1, Math.sin(turn) ** (2 / shape.round));
    const r = shape.wide(a, t) * Math.max(0, Math.cos(turn)) ** (2 / shape.round);
    const [x, y] = [r * Math.cos(a), r * Math.sin(a)];
    return [x, y, mix(root, shape.top(x, y) * crown, t)];
  };
  // Hollows of the crown see less of the room.
  const hollow = (i, j) => {
    const [x, y, z] = point(i, j);
    const about = [0, 1, 2, 3, 4, 5].reduce((sum, k) => sum + shape.top(x + 0.14 * s * Math.cos(k * 1.047), y + 0.14 * s * Math.sin(k * 1.047)) * crown, 0) / 6;
    return 1 - Math.min(0.6, Math.max(0, (about - shape.top(x, y) * crown) / s) * 4) * ramp(0.7, 1, (z - root) / (shape.top(x, y) * crown - root));
  };
  const lean = shape.lean.map((v) => v * (0.7 + 0.6 * random()));
  const geometry = stand(part, ROWS, COLUMNS, point, { hollow, points: [ROWS - 1], lean, word: wordOf(at, part) });
  const gumWave = random() * 6;
  const gum = part.sunk + 0.24 * s;
  keep.put(geometry, hard(at, part, keep, { uSize: { value: s }, uGum: { value: gum }, uYoung: { value: 1 - grown }, uSeed: { value: random() * 20 } }, ENAMEL), { shade: keep.stillShade(), name: part.id });

  // How far it stands out, and how wide it is where the skin meets it.
  const [level, end] = [Math.max(0, part.sunk) + 0.05, shape.top(0, 0) * crown];
  const proud = end - level;
  const neck = Math.min(0.8, (level - root) / (end - root));
  if (proud > 0.02) hem(at, part, keep, {
    count: 84, name: `${part.id} gum`, high: 0.14 * s + 0.03, wide: 0.19 * s + 0.05, colour: colour('#c4726a'), blood: colour('#a04a46'), own: 0.55, stays: 0.3, grain: 12, bumps: 0.07, wet: 0.65, rough: 0.2,
    outline: (j) => { const a = (j / 84) * TAU; const r = shape.wide(a, neck) * 0.96; return [r * Math.cos(a), r * Math.sin(a)]; }, much: (j) => ramp(0, 0.3, proud) * (0.85 + 0.15 * Math.sin((j / 84) * TAU * 3 + gumWave) - 0.1 * Math.cos((j / 84) * TAU * 2)),
  });
  // Where it comes through, it is wet.
  const [lay, skin] = [laidOn(at.body, part), nearOf(at.body, part)];
  const path = Array.from({ length: 72 }, (_, j) => {
    const a = (j / 72) * TAU;
    const r = shape.wide(a, neck) * 0.96;
    const here = skin(r * Math.cos(a), r * Math.sin(a));
    here.position = lay(r * Math.cos(a), r * Math.sin(a), 0.06 * s + 0.016);
    const inward = here.position.map((v, k) => part.position[k] - v);
    const n = here.normal.map((v, k) => v - (inward[k] / r) * 0.5);
    const long = Math.hypot(...n);
    return { at: here.position, normal: n.map((v) => v / long) };
  });
  const waves = random() * 6;
  const much = (j) => 0.65 + 0.35 * Math.sin((j / 72) * TAU * 2 + waves) * Math.sin((j / 72) * TAU * 5 + waves);
  if (proud > 0.1) keep.put(trickle(path, (j) => 0.034 * much(j), (j) => 0.02 * much(j), { closed: true }), waterMaterial(at, keep.live), { order: ORDER.wet, name: `${part.id} wet` });
  createStain(at, part, keep, { kind: 'gum', wide: shape.wide(0, neck), high: shape.wide(Math.PI / 2, neck), much: ramp(0, 0.3, proud) });
}

// ─── A bit of nail ───

function nail(at, part, keep) {
  const { body } = at;
  const grown = part.grown ?? 1;
  const s = part.size;
  const curl = part.shape === 'curl' ? 1 : 0;
  const random = dice(body.recipe.seed, part.id);
  const [r1, r2, r3] = [random() * 6, random() * 6, random() * 6];
  // How far the skin is drawn out there: the nail is as large as it says.
  const skin = nearOf(body, part);
  const middle = skin(0, 0).position;
  const [kx, ky] = [[0.3, 0], [0, 0.3]].map(([x, y]) => Math.hypot(...skin(x, y).position.map((v, a) => v - middle[a])) / 0.3);
  const [wide, long] = [s * 0.74, s];
  const [ROWS, HALF] = [some(44).length, some(30).length];
  const thick = 0.012 + 0.012 * grown;
  const local = [];
  const lift = Math.max(0, -part.sunk) * 0.5;
  /** u −1 … 1 across, v −1 (its root) … 1 (its free edge) → how it lies over the skin there. */
  const point = (i, j) => {
    const v = (i / (ROWS - 1)) * 2 - 1;
    const top = j < HALF;
    const u = top ? (j / (HALF - 1)) * 2 - 1 : 1 - ((j - HALF) / (HALF - 1)) * 2;
    // Rounded at the root, uneven at the free edge.
    const narrow = v < -0.2 ? Math.sqrt(Math.max(0, 1 - ((-0.2 - v) / 0.8) ** 2.6)) : 1 - 0.1 * ramp(0.1, 1.2, v);
    const x = u * wide * narrow;
    const ragged = v > 0.5 ? ((v - 0.5) / 0.5) * (0.03 * Math.sin(u * 2.3 + r1) + 0.004 * Math.sin(u * 9 + r2)) * s : 0;
    // Its free edge is a bow, with no corners.
    let y = v * long + ragged - (0.42 * u ** 4 + 0.12 * u * u) * s * ramp(0.1, 1, v);
    let h = 0.012 + lift + 0.07 * (1 - u * u) * narrow - 0.15 * ramp(0.55, 1, Math.abs(u)) * (1 - 0.3 * ramp(0.4, 1, v)) - 0.2 * ramp(-0.4, -1, v) - 0.03 * ramp(0.35, 1, v);
    h += 0.012 * Math.sin(u * 2.4 + v * 2 + r3);
    if (curl) {
      // The free end turns up and over.
      const c = ramp(0.15, 1, v);
      h += 0.3 * s * c * c;
      y -= 0.24 * s * c * c;
    }
    const end = Math.max(ramp(0.97, 1, v), ramp(0.94, 1, Math.abs(u)));
    h -= top ? thick * 0.5 * end : thick * (1 - 0.5 * end);
    const here = skin(x / kx, y / ky);
    local.push(u, v, top ? 1 : 0);
    return here.position.map((p, a) => p + here.normal[a] * h);
  };
  const geometry = sheet(ROWS, HALF * 2, point, () => 1, { round: true, all: true });
  geometry.setAttribute('local', new THREE.Float32BufferAttribute(local, 3));
  // It throws no shadow of its own: so flat on him it would only throw it on itself, in steps. The stain has that shadow.
  keep.put(geometry, hard(at, part, keep, { uYoung: { value: 1 - grown }, uSeed: { value: random() * 20 }, uFree: { value: curl ? 0.3 : 0.84 } }, `
  float free = smoothstep(-0.05, 0.05, q.y - uFree - 0.07 * (1.0 - q.x * q.x) + 0.05 * (noise3(vec3(q.x * 4.0, uSeed, 0.0)) - 0.5));
  float moon = 1.0 - smoothstep(-0.03, 0.09, q.y + 0.68 + 0.5 * q.x * q.x);
  // The flesh under it shows: pink, paler where it was pressed, the pale moon at its root.
  vec3 bed = mix(uTone * vec3(1.0, 0.62, 0.56), ${colour('#c98a7c')}, 0.45);
  bed *= 0.9 + 0.2 * noise3s(vec3(q.x * 3.0, q.y * 2.0, uSeed));
  bed = mix(bed, mix(uTone, ${colour('#e2cfc0')}, 0.75), moon * 0.85);
  vec3 plate = mix(uTone, ${colour('#d9c4a4')}, 0.5) * (0.86 + 0.2 * noise3s(vec3(q.x * 6.0, q.y * 2.0, uSeed + 3.0)));
  base = mix(bed, plate, free);
  // The line where it leaves the flesh, and what gathers under it.
  base *= 1.0 - 0.34 * exp(-pow((q.y - uFree - 0.07 * (1.0 - q.x * q.x) - 0.02) / 0.05, 2.0)) * (0.6 + 0.6 * noise3(vec3(q.x * 9.0, uSeed, 1.0)));
  base = mix(base, base * vec3(0.8, 0.62, 0.55), smoothstep(0.78, 1.0, abs(q.x)) * (1.0 - free) * 0.7);
  if (q.z < 0.5) base *= 0.6;
  // Ridges along it, and a wave or two across from when it stopped growing.
  float ridge = noise3(vec3(q.x * 26.0, q.y * 0.7, uSeed)) - 0.5 + 0.5 * (noise3(vec3(q.x * 60.0, q.y * 0.8, uSeed)) - 0.5);
  bump = normalize(cross(n, vec3(0.31, 0.9, 0.2))) * ridge * 0.11 + n.zxy * 0.05 * sin(q.y * 15.0 + 2.0 * q.x * q.x + uSeed) * smoothstep(0.3, 0.7, noise3(vec3(q.y * 3.0, uSeed, 5.0)));
  rough = 0.2 + 0.1 * uYoung;
  soft = 0.35;
  clear = 0.2 + 0.6 * free;
  mirror = 0.04;
  high_ = 0.0;
  inFlesh = 0.75 - 0.35 * free;`), { name: part.id });
  // The fold of skin that it comes out of: over its root and along its sides, none at its free edge.
  hem(at, part, keep, {
    count: 96, closed: false, name: `${part.id} fold`, high: 0.055 + 0.10 * s, wide: 0.1 + 0.17 * s, colour: colour('#c07466'), blood: colour('#a3544a'), own: 0.16, like: [0.50, 0.39, 0.35], stays: 0.1, grain: 24, bumps: 0.14, wet: 0.4, rough: 0.4,
    outline: (j) => {
      const a = 0.42 - (j / 95) * (Math.PI + 0.84);
      const one = (v) => Math.sign(v) * Math.abs(v) ** (2 / 2.9);
      return [wide * 0.93 * one(Math.cos(a)), long * 0.93 * one(Math.sin(a))];
    },
    much: (j) => ramp(0, 0.36, Math.min(j, 95 - j) / 95) * (1 + 0.1 * Math.sin(j * 0.21 + r2)),
  });
  createStain(at, part, keep, { kind: 'nail', wide: wide * 0.88, high: long * 0.88 });
}

// ─── Bones ───

const BONES = {
  knob: (s, r) => ({ rows: 34, columns: 64, point: (t, a) => {
    // Two heads with a valley between them, on a shaft.
    const z = mix(-1, 0.8, t);
    const head = ramp(-0.25, 0.3, z);
    const cap = Math.sqrt(Math.max(0, 1 - ramp(0.25, 0.8, z) ** 2 * 1));
    const w = s * mix(0.4, 0.78, head) * cap;
    const x = w * Math.cos(a);
    return [x * 1.12, w * Math.sin(a) * mix(1, 0.72, head), s * (z - 0.17 * head * Math.exp(-(((x / s) / 0.26) ** 2)) * ramp(-0.1, 0.5, z)) + 0.04 * w * Math.sin(a * 3 + r)];
  } }),
  splinter: (s, r) => ({ rows: 40, columns: 40, point: (t, a) => {
    const w = s * 0.24 * (1 - t) ** 0.7 * (1 + 0.24 * Math.cos(a * 3 + r) + 0.1 * Math.sin(t * 23 + a * 2));
    return [w * Math.cos(a) * 1.5 + s * 0.12 * t * t, w * Math.sin(a), s * mix(-0.9, 1, t)];
  } }),
  rib: (s, r) => ({ rows: 48, columns: 40, point: (t, a) => {
    // A bow that comes out of him and goes back in.
    const b = mix(-0.25, Math.PI + 0.25, t);
    const w = s * 0.17 * (1 + 0.08 * Math.sin(t * 9 + r));
    const out = 0.78 * s + w * Math.sin(a) * 0.6;
    return [out * Math.cos(b) * 1.15, w * Math.cos(a) * 1.15, out * Math.sin(b) - 0.25 * s];
  } }),
};

function bone(at, part, keep) {
  const random = dice(at.body.recipe.seed, part.id);
  const { rows, columns, point } = BONES[part.shape ?? 'knob'](part.size, random() * 6);
  const one = (i, j) => point(i / (rows - 1), (j / columns) * TAU);
  keep.put(stand(part, rows, columns, one, { points: part.shape === 'rib' ? [] : [rows - 1], flip: part.shape === 'rib', word: wordOf(at, part) }), hard(at, part, keep, { uSize: { value: part.size }, uSeed: { value: random() * 20 }, uYoung: { value: 1 - (part.grown ?? 1) } }, `
  float cloud = noise3s(q * 3.0 + uSeed);
  float pores = smoothstep(0.55, 0.95, noise3s(q * 46.0 + uSeed) + 0.25 * noise3(q * 5.0));
  base = mix(${colour('#cdb68c')}, ${colour('#ddd0b4')}, cloud) * (1.0 - 0.6 * pores);
  // Young bone is half gristle: bluish, smooth. Near the skin blood has soaked in.
  base = mix(base, ${colour('#bfc3bd')}, uYoung * smoothstep(0.2, 0.7, q.z / uSize) * 0.7);
  base = mix(base, ${colour('#8a4334')}, 0.55 * (1.0 - smoothstep(-0.1, 0.4, q.z / uSize + 0.3 * (cloud - 0.5))));
  bump = (vec3(noise3(q * 22.0), noise3(q * 22.0 + 9.0), noise3(q * 22.0 + 17.0)) - 0.5) * 0.22;
  rough = 0.24;
  soft = 0.4;
  clear = 0.2 + 0.3 * uYoung;
  inFlesh = 0.2;`), { shade: keep.stillShade(), name: part.id });
  const wide = part.size * { knob: 0.42, splinter: 0.24, rib: 0.9 }[part.shape ?? 'knob'];
  createStain(at, part, keep, { kind: 'gum', wide, high: part.shape === 'rib' ? part.size * 0.22 : wide });
}

// ─── Small things ───

/** Profiles that are turned round the axis: [how far from it, how high], of its size; and what it is made of. */
const plastic = (hex) => `base = ${colour(hex)} * (0.95 + 0.1 * noise3s(q * 9.0)); rough = 0.07; soft = 0.12; clear = 0.1;`;
const THINGS = {
  button: { turned: [[0, 0.1], [0.62, 0.1], [0.72, 0.2], [0.9, 0.2], [1, 0.1], [1, -0.06], [0.9, -0.12], [0, -0.12]], look: `${plastic('#7d2f2a')} vec2 hole = abs(q.xy / uSize) - 0.2; float in_ = length(hole); base *= smoothstep(0.09, 0.13, in_) * 0.95 + 0.05; mirror *= smoothstep(0.09, 0.13, in_);` },
  bead: { turned: [[0.24, 0.4], [0.45, 0.62], [0.75, 0.5], [0.95, 0.15], [0.95, -0.15], [0.75, -0.5], [0.45, -0.62], [0.24, -0.4], [0.24, 0.4]], look: plastic('#2f6f86') },
  coin: { turned: [[0, 0.2], [0.84, 0.2], [0.88, 0.24], [0.98, 0.24], [1, 0.2], [1, -0.05], [0.98, -0.09], [0, -0.09]], look: `float r = length(q.xy) / uSize; base = ${colour('#b9854a')}; mirror = 0.55; rough = 0.16 + 0.1 * noise3s(q * 11.0); base *= 0.7 + 0.3 * smoothstep(0.35, 0.6, noise3s(q * 7.0)); bump = (vec3(noise3(q * 13.0), noise3(q * 13.0 + 5.0), 0.0) - 0.5) * 0.16 * step(r, 0.82);` },
  pea: { ball: 1, look: `base = ${colour('#7d8f3a')} * (0.85 + 0.3 * noise3s(q * 6.0)); rough = 0.3; soft = 0.35; clear = 0.3; bump = (vec3(noise3(q * 15.0), noise3(q * 15.0 + 5.0), noise3(q * 15.0 + 8.0)) - 0.5) * 0.12;` },
  marble: { ball: 1, look: `float swirl = noise3s(vec3(q.xy * mat2(cos(q.z * 5.0), sin(q.z * 5.0), -sin(q.z * 5.0), cos(q.z * 5.0)) * 4.0, uSeed)); base = mix(${colour('#26403a')}, ${colour('#c9d2c4')}, smoothstep(0.5, 0.62, swirl)); rough = 0.005; clear = 1.0; soft = 0.6; mirror = 0.05;` },
  screw: { turned: [[0, 0.5], [0.45, 0.46], [0.9, 0.24], [1, 0.1], [0.96, 0], [0.42, -0.1], [0.4, -1], [0, -1.2]], look: `vec2 c = abs(q.xy) / uSize; float slot = min(max(c.x - 0.11, c.y - 0.52), max(c.y - 0.11, c.x - 0.52)); float in_ = smoothstep(0.03, -0.01, slot) * step(0.0, q.z); base = ${colour('#9a9a96')} * (1.0 - 0.88 * in_); mirror = 0.5 * (1.0 - in_); rough = 0.13; bump = 0.02 * vec3(sin(length(q.xy) * 160.0));` },
  ear: { shell: [0.72, 1, 0.34], look: `${plastic('#d98a6a')} float dish = length(q.xy / uSize - vec2(0.0, 0.05)); base *= 1.0 - 0.35 * smoothstep(0.55, 0.3, dish);` },
  hat: { turned: [[0, 1.05], [0.45, 1.02], [0.58, 0.9], [0.56, 0.12], [0.62, 0.05], [1, 0.03], [1.02, -0.02], [0.98, -0.07], [0, -0.07]], look: plastic('#1d1d22') },
  nose: { shell: [0.62, 0.8, 0.95], look: plastic('#c9563f') },
};

function thing(at, part, keep) {
  const random = dice(at.body.recipe.seed, part.id);
  const { turned, ball, shell, look } = THINGS[part.what ?? 'bead'];
  const s = part.size;
  const COLUMNS = 72;
  let [rows, point, points] = [36, null, [0, 35]];
  if (turned) {
    // The profile with its corners a little rounded.
    const line = [];
    for (let i = 0; i < turned.length - 1; i++) for (let k = 0; k < 6; k++) {
      const [a, b] = [turned[i], turned[i + 1]];
      const t = (1 - Math.cos((k / 6) * Math.PI)) / 2;
      line.push([mix(a[0], b[0], t) * s, mix(a[1], b[1], t) * s]);
    }
    line.push(turned.at(-1).map((v) => v * s));
    rows = line.length;
    points = [0, rows - 1].filter((i) => line[i][0] === 0);
    point = (i, j) => [line[i][0] * Math.cos((j / COLUMNS) * TAU), line[i][0] * Math.sin((j / COLUMNS) * TAU), line[i][1]];
  } else {
    const [x, y, z] = ball ? [ball, ball, ball] : shell;
    point = (i, j) => {
      const [far, a] = [(i / 35) * Math.PI, (j / COLUMNS) * TAU];
      return [s * x * Math.sin(far) * Math.cos(a), s * y * Math.sin(far) * Math.sin(a), s * z * Math.cos(far)];
    };
  }
  keep.put(stand(part, rows, COLUMNS, point, { points, lean: [(random() - 0.5) * 12, (random() - 0.5) * 12], flip: true, word: wordOf(at, part) }), hard(at, part, keep, { uSize: { value: s }, uSeed: { value: random() * 20 } }, look), { shade: keep.stillShade(), name: part.id });
  createStain(at, part, keep, { kind: 'thing', wide: s * 0.9, high: s * 0.9 });
}

export const HARD = { tooth, nail, bone, thing };
