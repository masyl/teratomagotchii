import { clamp, dot, unit } from './globe.js';

/**
 * What changes from one frame to the next (docs/BODY.md part 3): breath, squash, lean, dents. A closed form over the shape as it lies there,
 * the same in JS and in GLSL, so that skin, hair and parts all go through it, on the graphics card, and nothing has to be made anew.
 * Points are in the body's frame, cm: the surface he lies on is y = 0.
 *
 * breath 0..1: in. tall, wide: 1 at rest; the depth follows, so that the volume stays. leanX, leanZ: how far his top goes, of his height.
 * dents: up to four, { at: [x, y, z], normal: [x, y, z], deep: cm, wide: cm }, on the shape at rest.
 */
export const DENTS = 4;
export const REST = Object.freeze({ breath: 0, tall: 1, wide: 1, leanX: 0, leanZ: 0, dents: Object.freeze([]) });
/** How much larger he is with a full breath, and the least that a dent is wide for its depth: narrower it would fold. */
const BREATH = 0.012;
const STEEP = 1.25;

/** The pose as numbers for the graphics card: `scale` vec3, `lean` vec3 (x, z, height), `dents` vec4 × 8 (at, deep; normal, wide). */
export function poseNumbers(pose = REST, height = 10) {
  const { breath, tall, wide, leanX, leanZ, dents } = { ...REST, ...pose };
  const y = clamp(tall, 0.55, 1.6);
  const x = clamp(wide, 0.45, 1.5);
  const air = 1 + BREATH * clamp(breath);
  const list = new Float32Array(DENTS * 8);
  dents.slice(0, DENTS).forEach(({ at, normal, deep, wide: w }, i) => {
    list.set([...at, deep, ...unit(normal), Math.max(w, Math.abs(deep) * STEEP)], i * 8);
  });
  for (let i = dents.length; i < DENTS; i++) list[i * 8 + 7] = 1;
  return { scale: [(x / Math.sqrt(y)) * air, (y / Math.sqrt(x)) * air, air / Math.sqrt(x * y)], lean: [clamp(leanX, -0.6, 0.6), clamp(leanZ, -0.6, 0.6), height], dents: list };
}

/** Moves `p` in place. `numbers`: poseNumbers(). */
export function applyPose(p, { scale, lean, dents }) {
  let [x, y, z] = p;
  for (let i = 0; i < DENTS; i++) {
    const o = i * 8;
    const deep = dents[o + 3];
    if (!deep) continue;
    const away = ((p[0] - dents[o]) ** 2 + (p[1] - dents[o + 1]) ** 2 + (p[2] - dents[o + 2]) ** 2) / dents[o + 7] ** 2;
    const k = deep * Math.exp(-away);
    x -= dents[o + 4] * k;
    y -= dents[o + 5] * k;
    z -= dents[o + 6] * k;
  }
  // The lean grows toward his top, and nothing moves on the table.
  const up = clamp(y / lean[2], 0, 1.5);
  p[0] = x * scale[0] + lean[0] * up * y;
  p[1] = Math.max(y, 0) * scale[1] + Math.min(y, 0);
  p[2] = z * scale[2] + lean[1] * up * y;
  return p;
}

/** The same for a vertex shader. `poseBody(p)`: a point; `poseTurn(p, v)`: a direction that sticks to it (a normal: pass two tangents and take their cross product, or this and normalise: near enough for a breath). */
export const POSE_GLSL = /* glsl */ `
uniform vec3 uPoseScale;
uniform vec3 uPoseLean;
uniform vec4 uPoseDents[${DENTS * 2}];
vec3 poseBody(vec3 p) {
  vec3 q = p;
  for (int i = 0; i < ${DENTS}; i++) {
    vec4 a = uPoseDents[i * 2];
    vec4 n = uPoseDents[i * 2 + 1];
    vec3 d = p - a.xyz;
    q -= n.xyz * (a.w * exp(-dot(d, d) / (n.w * n.w)));
  }
  float up = clamp(q.y / uPoseLean.z, 0.0, 1.5);
  return vec3(
    q.x * uPoseScale.x + uPoseLean.x * up * q.y,
    max(q.y, 0.0) * uPoseScale.y + min(q.y, 0.0),
    q.z * uPoseScale.z + uPoseLean.y * up * q.y
  );
}
vec3 poseTurn(vec3 p, vec3 v) {
  return normalize(poseBody(p + v * 0.02) - poseBody(p - v * 0.02));
}
/** The normal after the pose. */
vec3 poseNormal(vec3 p, vec3 n) {
  vec3 a = normalize(abs(n.y) < 0.9 ? cross(n, vec3(0.0, 1.0, 0.0)) : cross(n, vec3(1.0, 0.0, 0.0)));
  vec3 b = cross(n, a);
  return normalize(cross(poseBody(p + a * 0.02) - poseBody(p - a * 0.02), poseBody(p + b * 0.02) - poseBody(p - b * 0.02)));
}
`;

/** Whether a spot of the shape at rest is pressed by a dent: 0..1. */
export const dented = (p, dents) => dents.reduce((most, { at, deep, wide }) => {
  const d = [p[0] - at[0], p[1] - at[1], p[2] - at[2]];
  return Math.max(most, clamp(deep) * Math.exp(-dot(d, d) / wide ** 2));
}, 0);
