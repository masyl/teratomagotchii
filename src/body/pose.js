import { RADIUS, VOLUME, along, clamp, cross, dot, length, unit } from './globe.js';

/**
 * What changes from one frame to the next (docs/BODY.md part 3.4): breath, squash, lean, dents. A closed form over the shape as it lies there, the same in JS
 * and in GLSL, so that skin, hair and parts all go through it on the graphics card, and nothing has to be made anew.
 * Points are in the body's frame, cm: the surface he lies on is y = 0.
 *
 * breath 0..1: in. tall, wide: 1 at rest; the depth follows, so that the volume stays. leanX, leanZ: how far his top goes, of his height. table: he lies on one.
 * dents: up to four, { at: [x, y, z], normal: [x, y, z], deep: cm, wide: cm }, on the shape at rest. What is pressed in comes up in a ring round it: no flesh is lost.
 */
export const DENTS = 4;
export const REST = Object.freeze({ breath: 0, tall: 1, wide: 1, leanX: 0, leanZ: 0, table: true, dents: Object.freeze([]) });
/** How much larger he is with a full breath; the least that a dent is wide for its depth: narrower it would fold; and how much flesh goes on down into a table. */
const BREATH = 0.012;
const STEEP = 1.75;
const TABLE = 0.05;

/** The pose as numbers for the graphics card: `scale` vec4 (x, y, z, table), `lean` vec3 (x, z, his height), `dents` vec4 × 8 (at, deep; normal, wide). */
export function poseNumbers(pose = REST, height = 10) {
  const { breath, tall, wide, leanX, leanZ, table, dents } = { ...REST, ...pose };
  const y = clamp(tall, 0.55, 1.6);
  const x = clamp(wide, 0.45, 1.5);
  const list = new Float32Array(DENTS * 8);
  const some = dents.slice(0, DENTS).map(({ at, normal, deep, wide: w }) => ({ at, normal: unit(normal), deep, wide: Math.max(w, Math.abs(deep) * STEEP, 0.2) }));
  let lost = 0;
  some.forEach(({ at, normal, deep, wide: w }, i) => {
    // Side by side they add up: together no steeper than one alone.
    const steep = some.reduce((sum, b) => sum + (Math.abs(b.deep) / b.wide) * Math.exp(-0.5 * (length(along(at, b.at, -1)) / Math.max(w, b.wide)) ** 2), 0);
    const into = deep * Math.min(1, 1 / (STEEP * steep || 1));
    list.set([...at, into, ...normal, w], i * 8);
    // On a round body the ring takes up less than the dent gives: the rest swells all of him.
    lost += (into * Math.PI * w ** 4) / (2 * RADIUS * RADIUS);
  });
  for (let i = some.length; i < DENTS; i++) list[i * 8 + 7] = 1;
  const air = (1 + BREATH * clamp(breath)) * Math.cbrt(1 + lost / VOLUME);
  return {
    scale: [(x / Math.sqrt(y)) * air, (y / Math.sqrt(x)) * air, air / Math.sqrt(x * y), table ? TABLE : 1],
    lean: [clamp(leanX, -0.6, 0.6), clamp(leanZ, -0.6, 0.6), height],
    dents: list,
  };
}

/** How far the dents move a point: into `out`. */
function dents(p, list, out) {
  out[0] = out[1] = out[2] = 0;
  for (let o = 0; o < list.length; o += 8) {
    const deep = list[o + 3];
    if (!deep) continue;
    const s = ((p[0] - list[o]) ** 2 + (p[1] - list[o + 1]) ** 2 + (p[2] - list[o + 2]) ** 2) / list[o + 7] ** 2;
    const k = deep * (1 - s) * Math.exp(-s);
    out[0] -= list[o + 4] * k;
    out[1] -= list[o + 5] * k;
    out[2] -= list[o + 6] * k;
  }
  return out;
}

/** Moves `p` in place. `numbers`: poseNumbers(). */
export function applyPose(p, { scale, lean, dents: list }) {
  const d = dents(p, list, [0, 0, 0]);
  const [x, y, z] = [p[0] + d[0], p[1] + d[1], p[2] + d[2]];
  // The lean grows toward his top, and nothing moves on the table.
  const up = clamp(y / lean[2], 0, 1.5);
  p[0] = x * scale[0] + lean[0] * up * y;
  p[1] = y * (y > 0 ? scale[1] : scale[3]);
  p[2] = z * scale[2] + lean[1] * up * y;
  return p;
}

/** The reverse of applyPose, in place. */
export function unpose(p, { scale, lean, dents: list }) {
  const y = p[1] / (p[1] > 0 ? scale[1] : scale[3]);
  const up = clamp(y / lean[2], 0, 1.5);
  const want = [(p[0] - lean[0] * up * y) / scale[0], y, (p[2] - lean[1] * up * y) / scale[2]];
  const now = [...want];
  const d = [0, 0, 0];
  for (let i = 0; i < 80; i++) {
    dents(now, list, d);
    let far = 0;
    for (let a = 0; a < 3; a++) {
      const next = want[a] - d[a];
      far = Math.max(far, Math.abs(next - now[a]));
      now[a] = next;
    }
    if (far < 1e-7) break;
  }
  p[0] = now[0];
  p[1] = now[1];
  p[2] = now[2];
  return p;
}

/** A thing that sits in him, { position, out, up }, after the pose → the same with `across`: it goes and turns with the flesh, and keeps its own shape. */
export function poseFrame({ position, out, up }, numbers) {
  const step = (v) => {
    const [a, b] = [applyPose(along(position, v, 0.02), numbers), applyPose(along(position, v, -0.02), numbers)];
    return along(a, b, -1);
  };
  const [x, y] = [step(cross(up, out)), step(up)];
  const o = unit(cross(x, y));
  const u = unit(along(y, o, -dot(y, o)));
  return { position: applyPose([...position], numbers), out: o, up: u, across: cross(u, o) };
}

/**
 * The same for a vertex shader (WebGL2). `poseBody(p)`: a point; `poseTurn(p, v)`: a direction that sticks to the flesh there, a hair's or a tangent's;
 * `poseNormal(p, n)`: the skin's normal.
 */
export const POSE_GLSL = /* glsl */ `
uniform vec4 uPoseScale;
uniform vec3 uPoseLean;
uniform vec4 uPoseDents[${DENTS * 2}];
vec3 poseBody(vec3 p) {
  vec3 q = p;
  for (int i = 0; i < ${DENTS}; i++) {
    vec4 a = uPoseDents[i * 2];
    vec4 n = uPoseDents[i * 2 + 1];
    vec3 d = p - a.xyz;
    float s = dot(d, d) / (n.w * n.w);
    q -= n.xyz * (a.w * (1.0 - s) * exp(-s));
  }
  float up = clamp(q.y / uPoseLean.z, 0.0, 1.5);
  return vec3(
    q.x * uPoseScale.x + uPoseLean.x * up * q.y,
    q.y * (q.y > 0.0 ? uPoseScale.y : uPoseScale.w),
    q.z * uPoseScale.z + uPoseLean.y * up * q.y
  );
}
vec3 poseTurn(vec3 p, vec3 v) {
  return normalize(poseBody(p + v * 0.02) - poseBody(p - v * 0.02));
}
vec3 poseNormal(vec3 p, vec3 n) {
  vec3 a = normalize(abs(n.y) < 0.9 ? cross(n, vec3(0.0, 1.0, 0.0)) : cross(n, vec3(1.0, 0.0, 0.0)));
  vec3 b = cross(n, a);
  return normalize(cross(poseBody(p + a * 0.02) - poseBody(p - a * 0.02), poseBody(p + b * 0.02) - poseBody(p - b * 0.02)));
}
`;

/** How much a spot of the shape at rest is pressed in (above 0) or swells (under 0), cm: for the blood that leaves the skin there. `numbers`: poseNumbers(). */
export function pressedAt(p, numbers) {
  const d = dents(p, numbers.dents, [0, 0, 0]);
  let into = 0;
  for (let o = 0; o < numbers.dents.length; o += 8) if (numbers.dents[o + 3]) into -= dot(d, Array.from(numbers.dents.subarray(o + 4, o + 7)));
  return into;
}

/**
 * applyPose for a whole mesh in JS, for a view that cannot have the pose in all of its shaders: `count` spots, three numbers each, `from` and their normals →
 * `to` and `toNormals`; `into`: pressedAt of each, near enough. Nothing is made anew.
 */
export function poseAll({ from, normals, to, toNormals, into, count }, { scale, lean, dents: list }) {
  const [sx, sy, sz, st] = scale;
  const [lx, lz, high] = lean;
  let many = 0;
  for (let o = 0; o < list.length; o += 8) if (list[o + 3]) many = o + 8;
  for (let i = 0; i < count * 3; i += 3) {
    let [x, y, z] = [from[i], from[i + 1], from[i + 2]];
    let [nx, ny, nz] = [normals[i], normals[i + 1], normals[i + 2]];
    let pressed = 0;
    if (many) {
      const [px, py, pz, ax, ay, az] = [x, y, z, nx, ny, nz];
      for (let o = 0; o < many; o += 8) {
        const deep = list[o + 3];
        if (!deep) continue;
        const [dx, dy, dz, w] = [px - list[o], py - list[o + 1], pz - list[o + 2], list[o + 7]];
        const s = (dx * dx + dy * dy + dz * dz) / (w * w);
        if (s > 12) continue;
        const [ox, oy, oz] = [list[o + 4], list[o + 5], list[o + 6]];
        const e = deep * Math.exp(-s);
        const k = e * (1 - s);
        x -= ox * k;
        y -= oy * k;
        z -= oz * k;
        pressed += k;
        const g = (e * (2 - s) * 2) / (w * w);
        const turn = (g * (ax * ox + ay * oy + az * oz)) / Math.max(0.2, 1 + g * (dx * ox + dy * oy + dz * oz));
        nx -= dx * turn;
        ny -= dy * turn;
        nz -= dz * turn;
      }
    }
    const up = y / high;
    const isIn = up > 0 && up < 1.5;
    const by = up < 0 ? 0 : isIn ? up : 1.5;
    const slope = isIn ? 2 * up : by;
    nx /= sx;
    nz /= sz;
    const k = y > 0 ? sy : st;
    ny = (ny - lx * slope * nx - lz * slope * nz) / k;
    const long = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
    to[i] = x * sx + lx * by * y;
    to[i + 1] = y * k;
    to[i + 2] = z * sz + lz * by * y;
    toNormals[i] = nx * long;
    toNormals[i + 1] = ny * long;
    toNormals[i + 2] = nz * long;
    into[i / 3] = pressed;
  }
}

/** Only for what is drawn without a pose. */
export const AT_REST = Object.freeze(poseNumbers(REST));
