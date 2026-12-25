import { AT_REST, POSE_GLSL } from '../../body/pose.js';

/**
 * What the skin, the hair, the parts and the stage of the view `real` share (docs/BODY.md parts 7 and 8): the light, the pose, the levels, the order of drawing.
 * No three.js in here: a ShaderMaterial takes `uniforms` and the GLSL as they are. Lengths are cm, light is linear.
 */

/** How much of it is drawn. scale: the most device pixels per CSS px. rows, fine: of the triangles of his skin (src/body/web.js). edge: how finely that is looked at, cm: the size of his maps goes by it. cut: the share of rows and columns that the shapes of his parts keep. hairs: at most. samples: of every edge. frame: ms that a picture may take on the owner's Mac, all together. */
export const LEVELS = {
  full: { scale: 2, rows: 110, fine: 4, edge: 0.12, hairs: 60000, segments: 12, shade: 2048, taps: 20, samples: 4, spread: true, frame: 16 },
  middle: { scale: 1.34, rows: 36, fine: 2, edge: 0.5, cut: 0.7, hairs: 25000, segments: 10, shade: 2048, taps: 16, samples: 4, spread: true, frame: 8 },
  light: { scale: 2, rows: 14, fine: 1, edge: 1.4, cut: 0.38, hairs: 8000, segments: 8, shade: 1024, taps: 9, samples: 0, spread: false, frame: 4 },
};

/** What of a level the mesh of his skin is made with. */
export const webOf = ({ rows, fine }) => ({ rows, fine });

/** `renderOrder`: what is behind something wet is there before it. */
export const ORDER = { skin: 0, parts: 1, hair: 2, wet: 3 };

/** `defines` of every material that asks for the light. */
export const definesFor = (level) => ({ SHADE_TAPS: level.taps });

/**
 * One object for all materials of a picture: the stage changes the values, never the object. The values are the desk at night: usable without a stage.
 * uShaded 0: there is no picture of the shadows yet, and everything is lit.
 */
export const createShared = () => ({
  uPoseScale: { value: [...AT_REST.scale] },
  uPoseLean: { value: [...AT_REST.lean] },
  uPoseDents: { value: Float32Array.from(AT_REST.dents) },
  uLampAt: { value: [-16, 26, 14] },
  uLampColour: { value: [2.5, 2.05, 1.5] },
  uLampWide: { value: 5 },
  uWindowTo: { value: [0.82, 0.38, -0.42] },
  uWindowColour: { value: [0.1, 0.14, 0.22] },
  uShaded: { value: 0 },
  uShade: { value: null },
  uShadeView: { value: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] },
  uSeconds: { value: 0 },
});

/** `numbers`: poseNumbers() of src/body/. */
export function setPose(shared, { scale, lean, dents }) {
  shared.uPoseScale.value = scale;
  shared.uPoseLean.value = lean;
  shared.uPoseDents.value = dents;
}

/** For a vertex shader: poseBody, poseNormal, poseTurn. */
export { POSE_GLSL };

/**
 * For a fragment shader. p: a point after the pose, n: a unit normal, in the body's frame, which is the world's.
 *   vec3  lampFrom(p)               the way from p to the middle of the lamp, a unit vector
 *   vec3  lampLight(p)              what falls on a surface at p that faces the lamp, before any shadow
 *   float lampReaches(p, n)         0 in its shadow … 1; soft, as the lamp is wide
 *   float lampComes(p)              0 where a wall or a thing of the room keeps the lamp from p … 1; he himself does not count. Alone on the simple desk: 1
 *   float lampDepth(p)              how much of him, cm, the lamp's light goes through to come to p: for ears, lids, thin flesh; 0 without a picture of the shadows
 *   vec3  roomLight(n)              what comes from everywhere else: the window at night, the desk, the dark of the room
 *   vec3  roomShine(p, d, rough)    what is seen in a wet or shining thing at p in the direction d: the lamp, a window of four panes, the lit desk. Never a person.
 *   vec3  windowFrom()              to the middle of the window
 */
export const LIGHT_GLSL = /* glsl */ `
uniform vec3 uLampAt;
uniform vec3 uLampColour;
uniform float uLampWide;
uniform vec3 uWindowTo;
uniform vec3 uWindowColour;
uniform float uShaded;
uniform highp sampler2D uShade;
uniform mat4 uShadeView;

vec3 lampFrom(vec3 p) {
  return normalize(uLampAt - p);
}
vec3 lampLight(vec3 p) {
  vec3 d = uLampAt - p;
  return uLampColour * (900.0 / dot(d, d));
}
vec3 windowFrom() {
  return normalize(uWindowTo);
}
/** The picture of the shadows holds the depth from the lamp, linear, cm. */
vec3 shadeAt(vec3 p) {
  vec4 q = uShadeView * vec4(p, 1.0);
  return vec3(q.xy / q.w * 0.5 + 0.5, distance(uLampAt, p));
}
float lampComes(vec3 p) { return 1.0; }
float lampReaches(vec3 p, vec3 n) {
  if (uShaded < 0.5) return 1.0;
  vec3 s = shadeAt(p + n * 0.06);
  float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832;
  float sum = 0.0;
  for (int i = 0; i < SHADE_TAPS; i++) {
    float r = sqrt((float(i) + 0.5) / float(SHADE_TAPS)) * 0.0024 * uLampWide;
    float a = float(i) * 2.39996 + turn;
    sum += smoothstep(-0.25, 0.0, texture(uShade, s.xy + r * vec2(cos(a), sin(a))).r - s.z + 0.12);
  }
  return sum / float(SHADE_TAPS);
}
float lampDepth(vec3 p) {
  if (uShaded < 0.5) return 0.0;
  vec3 s = shadeAt(p);
  return max(0.0, s.z - texture(uShade, s.xy).r);
}
vec3 roomLight(vec3 n) {
  vec3 dark = vec3(0.032, 0.027, 0.025);
  vec3 desk = uLampColour * vec3(0.100, 0.066, 0.041);
  return mix(desk, dark, smoothstep(-0.8, 0.65, n.y)) + uWindowColour * pow(0.5 + 0.5 * dot(n, windowFrom()), 2.0);
}
vec3 roomShine(vec3 p, vec3 d, float rough) {
  float soft = 0.015 + rough * 0.9;
  vec3 dark = vec3(0.012, 0.011, 0.013);
  vec3 desk = uLampColour * vec3(0.05, 0.034, 0.02);
  vec3 sum = mix(desk, dark, smoothstep(-0.25 - soft, 0.02 + soft, d.y));
  // The lamp: a disc, as wide as it is from there.
  vec3 to = uLampAt - p;
  float wide = uLampWide / length(to);
  float away = length(cross(d, normalize(to))) + step(dot(d, to), 0.0) * 4.0;
  // One so wide is the bright of a grey day, and no lamp: nothing mirrors it as a disc.
  sum += uLampColour * 6.0 * (1.0 - 0.94 * smoothstep(0.2, 0.3, wide)) * (1.0 - smoothstep(wide - soft, wide + soft, away)) * wide * wide / (wide * wide + soft * soft);
  // The window: two panes by two, a cross of wood between them.
  vec3 w = windowFrom();
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), w));
  float ahead = dot(d, w);
  vec2 q = vec2(dot(d, side), dot(d, cross(w, side))) / max(ahead, 0.05);
  vec2 edge = 1.0 - smoothstep(vec2(0.34, 0.46) - soft, vec2(0.34, 0.46) + soft, abs(q));
  vec2 wood = mix(vec2(1.0), smoothstep(vec2(0.012), vec2(0.03) + soft, abs(q)), 1.0 / (1.0 + 30.0 * soft));
  sum += uWindowColour * 5.0 * edge.x * edge.y * wood.x * wood.y * step(0.05, ahead) * (0.16 / (0.16 + soft * soft));
  return sum;
}
`;

/**
 * The two things a fragment shader of the picture writes, both linear. Every material writes both.
 * oLight: rgb, the light that comes back out of living flesh; a, how far from the camera it is, cm. The stage lets it spread under the skin. Everything else: vec4(0.0).
 * oShine: rgb, all that does not spread: shine, hair, teeth, glass; a: 1.0 (what is seen through: below).
 */
export const OUT_GLSL = /* glsl */ `
layout(location = 0) out vec4 oLight;
layout(location = 1) out vec4 oShine;
`;
/**
 * What is seen through and lies over him (a wet film, a hair) writes oLight = vec4(0.0), oShine = vec4(its light, already times how much it covers, how much it
 * covers) and spreads `blendsOver(THREE)` into its material. The light of the flesh behind it goes on spreading there as if it were not; what it covers of it is
 * taken away after the spread, by oShine.a: how much of the flesh is still seen. It does not write depth.
 */
export const blendsOver = (THREE) => ({
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
});
/**
 * What goes over into the flesh, before its light spreads: flesh of another colour without an edge, a shadow drawn on the skin. Both outputs carry in `a` how much
 * it covers; how far the flesh is and how much of it is seen stay as they were.
 */
export const blendsInto = (THREE) => ({ ...blendsOver(THREE), blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });

/** The fragment shader of what throws a shadow: `vPoint` is the point after the pose. The mesh carries such a material as `userData.shade`. */
export const SHADE_FRAGMENT = /* glsl */ `
uniform vec3 uLampAt;
in vec3 vPoint;
out vec4 oAway;
void main() { oAway = vec4(distance(uLampAt, vPoint)); }
`;
