import { LIGHT_GLSL as LIGHT, OUT_GLSL, POSE_GLSL as POSE } from '../common.js';

/**
 * GLSL of the hair. A strand's points are in a picture (`uLines`), its numbers in another (`uAbout`), which one comes when in a third (`uOrder`: from the back to
 * the front). Everything is worked out in the shape at rest and goes through the pose at the end.
 */

/** Pictures as lists: number i of a picture so wide. */
export const WIDE = 2048;
const LIST = /* glsl */ `
ivec2 spotAt(int i) { return ivec2(i % ${WIDE}, i / ${WIDE}); }
`;

/** The one pose, without the walk over the dents when he has none: hair asks it for every point. */
const POSE_GLSL = `uniform bool uDented;${POSE.replace('for (int i = 0;', 'if (uDented) for (int i = 0;')}`;

/** The shared light for a vertex shader: hair is lit at its points, not at its pixels. `lampReaches` goes by the pixel, and is left out. */
const VERTEX_LIGHT = /* glsl */ `
${LIGHT.replace(/float lampReaches\([\s\S]*?\n}\n/, '')}
/** How much of the lamp comes to p through the hair before it, 0 … 1; behind his body none. thick: how much a cm of hair takes away. */
float lampThrough(vec3 p, float thick, float turn) {
  if (uShaded < 0.5) return 1.0;
  vec4 q = uShadeView * vec4(p, 1.0);
  vec2 uv = q.xy / q.w * 0.5 + 0.5;
  float far = distance(uLampAt, p);
  float sum = 0.0;
  for (int i = 0; i < 3; i++) {
    float a = float(i) * 2.0944 + turn;
    vec2 to = vec2(cos(a), sin(a)) * (0.3 + 0.35 * float(i)) * 0.0011 * uLampWide;
    sum += exp(-thick * max(0.0, far - textureLod(uShade, uv + to, 0.0).r - 0.05));
  }
  return sum / 3.0;
}
`;

const STRAND = /* glsl */ `
uniform highp sampler2D uLines;
uniform highp sampler2D uAbout;
uniform highp sampler2D uSway;
uniform int uCount;
uniform float uTangle;
#ifndef RIBBON
uniform float uWet;
uniform float uGrease;
#endif
vec4 about(int hair, int k) { return texelFetch(uAbout, spotAt(hair * 4 + k), 0); }
vec4 lineAt(int hair, int k) {
  int i = hair * NODES + clamp(k, 0, NODES - 1);
  vec4 p = texelFetch(uLines, spotAt(i), 0);
  if (uTangle > 0.0) p = mix(p, texelFetch(uLines, spotAt(i + uCount * NODES), 0), uTangle);
  float wet = max(uWet, 0.42 * uGrease);
  if (wet > 0.0) p = mix(p, texelFetch(uLines, spotAt(i + 2 * uCount * NODES), 0), wet);
  return p;
}
/** The strand at t: its place (w: how high over the skin) and the way it goes. */
vec4 strandAt(int hair, float t, out vec3 way) {
  float u = t * float(NODES - 1);
  int k = min(int(u), NODES - 2);
  float f = u - float(k);
  vec4 b = lineAt(hair, k), c = lineAt(hair, k + 1);
  vec4 a = k > 0 ? lineAt(hair, k - 1) : 2.0 * b - c;
  vec4 d = k < NODES - 2 ? lineAt(hair, k + 2) : 2.0 * c - b;
  vec4 m = 0.5 * (c - a), n = 0.5 * (d - b);
  float f2 = f * f, f3 = f2 * f;
  way = ((6.0 * f2 - 6.0 * f) * (b - c) + (3.0 * f2 - 4.0 * f + 1.0) * m + (3.0 * f2 - 2.0 * f) * n).xyz;
  return (2.0 * f3 - 3.0 * f2 + 1.0) * b + (f3 - 2.0 * f2 + f) * m + (3.0 * f2 - 2.0 * f3) * c + (f3 - f2) * n;
}
/** Not every hair, but one in so many, and all the single ones, which come first. */
uniform int uSingle;
int someHair(float every) { return gl_InstanceID < uSingle ? gl_InstanceID : min(uCount - 1, uSingle + int(float(gl_InstanceID - uSingle) * every)); }
/** What the lag of its lock does to it; never through the skin. */
vec3 swayed(vec3 p, float high, vec3 n, int lock, float give, float t) {
  vec3 off = texelFetch(uSway, spotAt(lock), 0).xyz * give * t * sqrt(t);
  float up = dot(off, n);
  return p + off + n * (max(up, -0.7 * high) - up);
}
/** Its thickness from the root to a tip that was never cut. */
float taper(float t) { return mix(0.1, 1.0, pow(max(0.0, 1.0 - t), 0.55)) * mix(0.8, 1.0, smoothstep(0.0, 0.12, t)); }
`;

/**
 * What a hair along T sends from the light at L to the eye at V: the white shine off its outside, nearer to the root; what goes through it, forward, with its colour;
 * what goes in and comes back from its far side, coloured twice, nearer to the tip; and what is scattered from hair to hair.
 */
const LIT = /* glsl */ `
float bell(float x, float w) { return exp(-0.5 * x * x / (w * w)) / (w * 2.5066); }
struct Hair { vec3 through; vec3 many; float rough; float shine; float open; float own; };
vec3 hairLit(vec3 T, vec3 V, vec3 L, Hair h) {
  float sl = clamp(dot(T, L), -1.0, 1.0), sv = clamp(dot(T, V), -1.0, 1.0);
  float cd = cos(0.5 * abs(asin(sl) - asin(sv)));
  vec3 lp = L - sl * T, vp = V - sv * T;
  float turn = dot(lp, vp) * inversesqrt(max(1e-5, dot(lp, lp) * dot(vp, vp)));
  float halfway = sqrt(clamp(0.5 + 0.5 * turn, 0.0, 1.0));
  float sum = sl + sv + h.own;
  float fr = 0.0465 + 0.9535 * pow(1.0 - sqrt(clamp(0.5 + 0.5 * dot(L, V), 0.0, 1.0)), 5.0);
  vec3 lit = vec3(0.25 * halfway * fr * bell(sum + 0.07, h.rough * 0.75)) * h.shine;
  float forward = exp(-3.65 * turn - 3.98) * (1.0 - fr) * (1.0 - fr);
  lit += forward * pow(h.through, vec3(0.62 / cd)) * bell(sum - 0.035, h.rough * 0.55);
  float back = exp(17.0 * turn - 16.78) * fr * (1.0 - fr) * (1.0 - fr) * 1.1;
  lit += back * pow(h.through, vec3(1.1 / cd)) * bell(sum - 0.14, h.rough * 1.4 + 0.08) * (0.4 + 0.6 * min(h.shine, 1.5));
  lit += h.many * 0.085 * sqrt(max(0.0, 1.0 - sl * sl)) * (0.7 + 0.3 * turn) * h.open;
  return lit * 3.1416;
}
`;

/**
 * Ribbons as wide as the hair and a pixel and a half more on each side; the fragment says how much of its pixel the hair covers. The light on it is worked out here.
 * uPigment: how much a hair takes away on the way through it; x: the brown one, y: the red one.
 */
const RIBBON = /* glsl */ `
#define RIBBON
uniform float uPixel;
uniform float uSoft;
uniform float uWet;
uniform float uGrease;
uniform vec3 uTone;
uniform vec2 uPigment;
out vec3 vLight;
out vec4 vSide;
void nothing() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vLight = vec3(0.0); vSide = vec4(0.0); }
void ribbon(vec3 p, vec3 way, float r, float side, float luck) {
  vec3 across = normalize(cross(way, cameraPosition - p));
  float px = uPixel * max(0.1, -(viewMatrix * vec4(p, 1.0)).z);
  // And a third of a pixel where nothing is: so that every sample of a pixel that the hair touches is in the ribbon, and the cover is counted once.
  float wide = r + (uSoft + 0.35) * px;
  vSide = vec4(side * wide, r, uSoft * px, luck);
  gl_Position = projectionMatrix * viewMatrix * vec4(p + across * side * wide, 1.0);
}
const vec3 GREY = vec3(0.3, 0.5, 0.2);
/** through: how much of the lamp reaches it. open: how much of the room. n: out of the skin under it. */
vec3 lightOn(vec3 p, vec3 T, vec3 n, float t, float luck, float dark, float through, float open, bool down) {
  vec3 V = normalize(cameraPosition - p);
  vec3 L = lampFrom(p);
  vec3 N = normalize(V - T * dot(T, V));
  vec2 pigment = down ? vec2(uPigment.x * (dark * 0.6 + 0.12) - 0.15, 0.05) : uPigment * mix(0.45, 1.6, dark) * mix(1.0, 0.75, t * t);
  Hair h;
  h.through = exp(-(pigment.x * vec3(0.419, 0.697, 1.37) + pigment.y * vec3(0.187, 0.4, 1.05)) * (1.0 + 0.7 * uWet + 0.35 * uGrease));
  // From hair to hair the light loses its colour as well as its strength.
  h.many = sqrt(h.through) * h.through;
  h.many = mix(vec3(dot(h.many, GREY)), h.many, 0.62);
  h.rough = mix(mix(0.3, 0.24, uGrease), 0.15, uWet) * mix(1.12, 0.9, luck);
  // Fine hair is no mirror: some hairs carry the light and others not. Wet, or greasy, a few carry it, brighter, and the others are dark.
  float glint = 3.4 * pow(fract(luck * 91.7), 5.0) * smoothstep(-0.2, 0.9, sin(t * 9.0 + luck * 63.0));
  h.shine = (1.0 + 0.5 * uGrease) * mix(1.0, glint, max(max(uWet, 0.5 * uGrease), 0.55)) * (down ? 0.25 : mix(0.42, 1.35, max(uWet, 0.6 * uGrease)));
  h.open = open;
  // No two hairs shine at the same place.
  h.own = (fract(luck * 37.0) - 0.5) * mix(0.22, 0.42, uWet) + 0.06 * sin(t * 14.0 + luck * 40.0);

  vec3 lamp = lampLight(p) * through;
  vec3 light = hairLit(T, V, L, h) * lamp * (0.8 + 0.2 * dot(N, L));
  h.rough += 0.12;
  light += hairLit(T, V, windowFrom(), h) * uWindowColour * (down ? 0.5 : 0.9) * smoothstep(-0.45, 0.25, dot(n, windowFrom())) * open;
  // The room, and the lit skin under it. Down has no colour: in the shade it is as the skin is.
  vec3 body = down ? uTone * mix(1.0, 0.45, dark) : mix(vec3(dot(h.many, GREY)), h.many, 1.0) * 0.55;
  light += body * roomLight(normalize(N + n)) * open;
  light += (down ? 0.5 : 1.0) * body * uTone * lamp * max(0.0, dot(n, L)) * 0.28 * (0.5 - 0.5 * dot(N, n));
  // Wet: a film with the lamp in it.
  if (uWet > 0.0) light += uWet * (down ? 0.3 : 1.0) * 0.022 * glint * roomShine(p, reflect(-V, normalize(N + 0.6 * n)), 0.1) * through;
  // On dark skin it hardly shows: it is as clear there, and there is less light under it.
  if (down) light *= mix(0.45, 1.0, fract(luck * 53.0)) * mix(0.5, 1.0, smoothstep(0.03, 0.4, dot(uTone, GREY)));
  return light;
}
`;

export const HAIR_VERTEX = `${POSE_GLSL}${LIST}${VERTEX_LIGHT}${LIT}${RIBBON}${STRAND}
uniform highp sampler2D uOrder;
void main() {
  int hair = int(texelFetch(uOrder, spotAt(gl_InstanceID), 0).r + 0.5);
  vec4 a = about(hair, 0), b = about(hair, 1);
  vec3 root = poseBody(lineAt(hair, 0).xyz);
  vec3 eye = normalize(cameraPosition - root);
  // On his far side: he is before it.
  if (max(dot(a.xyz, eye), dot(b.xyz, eye)) < -0.5) { nothing(); return; }
  vec4 c = about(hair, 2), d = about(hair, 3);
  float t = position.y;
  vec3 way;
  vec4 line = strandAt(hair, t, way);
  vec3 n = normalize(mix(a.xyz, b.xyz, t));
  vec3 rest = swayed(line.xyz, line.w, n, int(c.x + 0.5), c.w, t);
  vec3 p = poseBody(rest);
  way = poseTurn(rest, normalize(way));
  ribbon(p, way, 0.5 * a.w * taper(t) * (1.0 + 0.25 * uWet), position.x, c.y);
  // Hair before it, toward the lamp, and hair over it, toward the room.
  float through = lampThrough(p, mix(1.5, 7.0, d.x) * (1.0 + 0.8 * uWet), c.y * 6.28);
  float open = mix(1.0, smoothstep(-0.35, 1.0, line.w / max(d.y, 0.02)), 0.75 * d.x);
  vLight = lightOn(p, way, n, t, c.y, c.z, through, open, false);
}`;

/** Down: four numbers to a root, no picture. */
export const DOWN_VERTEX = `${POSE_GLSL}${VERTEX_LIGHT}${LIT}${RIBBON}
in vec4 aRoot; in vec4 aOut; in vec4 aWay; in float aDark;
void main() {
  vec3 eye = normalize(cameraPosition - poseBody(aRoot.xyz));
  if (dot(aOut.xyz, eye) < -0.3) { nothing(); return; }
  float t = position.y;
  float lift = mix(0.28, 0.62, fract(aRoot.w * 7.3)) * (1.0 - 0.9 * uWet);
  float l = aOut.w;
  vec3 aside = cross(aOut.xyz, aWay.xyz) * (aRoot.w - 0.5) * 0.5;
  vec3 rest = aRoot.xyz + l * (aWay.xyz * t * (0.75 + 0.25 * t) + aside * t * t + aOut.xyz * (lift * t * (1.0 - 0.5 * t) + 0.01));
  vec3 way = normalize(aWay.xyz * (0.75 + 0.5 * t) + aside * 2.0 * t + aOut.xyz * lift * (1.0 - t));
  vec3 p = poseBody(rest);
  way = poseTurn(rest, way);
  // Nearly clear: it covers less than it is wide, and no two the same.
  ribbon(p, way, 0.5 * aWay.w * mix(0.25, 0.85, fract(aRoot.w * 17.0)) * mix(0.15, 1.0, pow(max(0.0, 1.0 - t), 0.6)), position.x, aRoot.w);
  vLight = lightOn(p, way, aOut.xyz, t, aRoot.w, aDark, lampThrough(p + aOut.xyz * 0.04, 3.0, aRoot.w * 6.28), 1.0, true);
}`;

export const HAIR_FRAGMENT = `${OUT_GLSL}
in vec3 vLight; in vec4 vSide;
/** 1: it covers the light that comes out of the flesh behind it at once, in this pass; 0: the stage does it after the spread (docs/BODY.md part 10, body-hair). */
uniform float uCovers;
/** The share of a pixel up to x, with a pixel that weighs most in its middle and nothing a pixel away: wherever a thin line runs, its pixels add up to the same. */
float upTo(float x) { x = clamp(x, -1.0, 1.0); return 0.5 + x - 0.5 * x * abs(x); }
void main() {
  float a = abs(vSide.x), r = vSide.y, px = vSide.z;
  float cover = upTo((a + r) / px) - upTo((a - r) / px);
  // A sliver of a ribbon can give what is no number: one of them would go all over the picture with the spread.
  if (!(cover > 0.004 && dot(vLight, vLight) < 1e6)) discard;
  // Wide enough to be seen, it is round: darker to its sides.
  float x = min(a / max(r, 1e-5), 1.0);
  float broad = smoothstep(1.2, 4.0, 2.0 * r / px);
  vec3 light = vLight * (1.0 + broad * (0.22 - 0.6 * x * x));
  oLight = vec4(0.0, 0.0, 0.0, cover * uCovers);
  oShine = vec4(light * cover, cover);
}`;

/** The shadow map: a hair is thinner than what the map can draw, so it is drawn as wide as that, and only so many of them. */
export const SHADE_VERTEX = `${POSE_GLSL}${LIST}${STRAND}
uniform float uTexel;
uniform float uEveryShade;
uniform vec3 uLampAt;
out vec3 vPoint;
void main() {
  int hair = someHair(uEveryShade);
  vec4 a = about(hair, 0), b = about(hair, 1), c = about(hair, 2);
  float t = position.y;
  float wide = max(a.w, 1.2 * uTexel * -(viewMatrix * vec4(poseBody(lineAt(hair, 0).xyz), 1.0)).z);
  vec3 way;
  vec4 line = strandAt(hair, t, way);
  vec3 rest = swayed(line.xyz, line.w, normalize(mix(a.xyz, b.xyz, t)), int(c.x + 0.5), c.w, t);
  vPoint = poseBody(rest);
  vec3 across = normalize(cross(poseTurn(rest, normalize(way)), uLampAt - vPoint));
  gl_Position = projectionMatrix * viewMatrix * vec4(vPoint + across * position.x * 0.5 * wide * mix(1.0, 0.3, t * t), 1.0);
}`;

/**
 * The shadow that a hair throws on the skin close under it, where the map of the shadows is too coarse: a dark line on the skin, wider and paler the higher the hair
 * is, as the lamp is a disc. It takes away the lamp's share and leaves the room's.
 */
export const CAST_VERTEX = `${POSE_GLSL}${LIST}${VERTEX_LIGHT}${STRAND}
uniform float uPixel;
uniform float uEveryCast;
out vec3 vCast;
void main() {
  int hair = someHair(uEveryCast);
  vec4 a = about(hair, 0), b = about(hair, 1), c = about(hair, 2), d = about(hair, 3);
  float many = gl_InstanceID < uSingle ? 1.0 : uEveryCast;
  if (dot(a.xyz, cameraPosition - a.xyz * 7.0) < -3.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vCast = vec3(0.0); return; }
  float t = position.y;
  vec3 way;
  vec4 line = strandAt(hair, t, way);
  vec3 n0 = normalize(mix(a.xyz, b.xyz, t));
  vec3 rest = swayed(line.xyz, line.w, n0, int(c.x + 0.5), c.w, t);
  float high = max(0.0, line.w + dot(rest - line.xyz, n0));
  vec3 foot = rest - n0 * high;
  vec3 p = poseBody(foot), n = uDented ? poseNormal(foot, n0) : n0;
  vec3 L = normalize(uLampAt - p);
  float up = dot(L, n);
  float path = high / max(up, 0.15);
  // A little under the plane that touches him there: he is round.
  vec3 at = p - (L - n * up) * path + n * (0.004 - 0.06 * path * path);
  vec3 go = poseTurn(foot, normalize(way - n0 * dot(way, n0) + b.xyz * 1e-4));
  float r = 0.5 * a.w * taper(t);
  float soft = path * uLampWide / distance(uLampAt, p);
  float px = uPixel * -(viewMatrix * vec4(at, 1.0)).z;
  float wide = r + 0.75 * soft + 0.8 * px;
  float gone = 1.0 - smoothstep(0.05, 0.22, path);
  vCast = vec3(position.x, min(1.0, 1.5 * many * r / wide) * gone * smoothstep(0.02, 0.3, up) * step(d.z, 1.5) * lampThrough(at + n * 0.12, 1.2, 0.0), t);
  // Where it is as good as gone, no pixels are asked.
  if (vCast.y < 0.012) wide = 0.0;
  gl_Position = projectionMatrix * viewMatrix * vec4(at + normalize(cross(go, n)) * position.x * wide, 1.0);
}`;
export const CAST_FRAGMENT = `${OUT_GLSL} in vec3 vCast;
void main() {
  float k = 1.0 - vCast.x * vCast.x;
  float cover = 0.66 * vCast.y * k * k * (1.0 - smoothstep(0.9, 1.0, vCast.z));
  if (!(cover > 0.001 && cover < 1.0)) discard;
  oLight = vec4(0.0, 0.0, 0.0, cover);
  oShine = vec4(0.0, 0.0, 0.0, cover);
}`;

/** Where a hair comes out: a small dark mouth in the skin, and the hair seen faintly on its way under it. */
export const ROOT_VERTEX = `${POSE_GLSL}${LIST}${STRAND}
uniform float uPixel;
out vec4 vSpot;
void main() {
  int hair = gl_InstanceID;
  vec4 a = about(hair, 0), c = about(hair, 2), d = about(hair, 3);
  vec3 foot = lineAt(hair, 0).xyz;
  vec3 way = lineAt(hair, 1).xyz - foot;
  vec3 n = a.xyz;
  vec3 back = normalize(-(way - n * dot(way, n)) + 1e-4);
  vec3 side = cross(n, back);
  float size = 0.006 + 0.75 * a.w;
  float px = uPixel * -(viewMatrix * vec4(poseBody(foot), 1.0)).z;
  float wide = max(size, 0.8 * px);
  float tail = 0.05 + 0.04 * c.y;
  float v = position.y * (tail + 2.0 * wide) - wide;
  vec3 rest = foot + n * 0.0035 + side * position.x * wide + back * v;
  vSpot = vec4(position.x, v / wide, tail / wide, (size / wide) * (size / wide) * step(d.z, 1.5) * (0.6 + 0.4 * c.z));
  gl_Position = projectionMatrix * viewMatrix * vec4(poseBody(rest), 1.0);
}`;
export const ROOT_FRAGMENT = `${OUT_GLSL} in vec4 vSpot;
void main() {
  float mouth = exp(-4.0 * dot(vSpot.xy, vSpot.xy));
  float under = exp(-7.0 * vSpot.x * vSpot.x) * smoothstep(0.0, 0.4, vSpot.y) * (1.0 - smoothstep(0.2, 1.0, vSpot.y / vSpot.z)) * 0.42;
  float cover = 0.62 * max(mouth, under) * vSpot.w;
  if (!(cover > 0.001 && cover < 1.0)) discard;
  oLight = vec4(0.0, 0.0, 0.0, cover);
  oShine = vec4(0.0, 0.0, 0.0, cover * 0.6);
}`;
