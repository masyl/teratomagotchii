import { RADIUS } from '../../../body/globe.js';
import { LIGHT_GLSL, OUT_GLSL, POSE_GLSL } from '../common.js';
import { INK_GLSL } from '../tattoos/ink.js';
import { NOISE_GLSL } from './noise.js';
import { SKY_ALL, STEEP } from './bake.js';

/** The skin as it is lit in every frame. What is baked: bake.js. Lengths are cm, light is linear. */

/** So many hidden things can darken the light that goes through him. */
export const INNER = 12;

export const VERTEX = /* glsl */ `
${POSE_GLSL}
uniform sampler2D uSky;
uniform sampler2D uSkyNext;
uniform float uSkyMix;
uniform vec4 uFlushed[4];
uniform vec4 uFlushedWide;
in vec3 globe; in vec2 stretch; in float thickness; in float wall; in float rim;
out vec3 vPoint; out vec3 vNormal; out float vAway; out vec3 vGlobe; out vec2 vStretch; out float vThick; out float vWall; out float vRim; out vec4 vSky; out vec2 vPressed; out vec3 vRest; out float vPulled;
void main() {
  vPoint = poseBody(position);
  vNormal = poseNormal(position, normal);
  vGlobe = globe;
  // The pose draws it wide, too.
  vec3 s = uPoseScale.xyz;
  float more = length(vec3(s.y * s.z, s.x * s.z, s.x * s.y) * normal);
  vStretch = stretch * sqrt(more);
  // What he keeps in size he loses across: so the way in which he is drawn out most counts by itself.
  vec3 along = mix(vec3(1.0), s, sqrt(max(vec3(0.0), 1.0 - normal * normal)));
  vPulled = max(along.x, max(along.y, along.z));
  vThick = abs(thickness);
  vRest = position;
  vWall = wall;
  vRim = rim;
  ivec2 at = ivec2(gl_VertexID % textureSize(uSky, 0).x, gl_VertexID / textureSize(uSky, 0).x);
  // A spot that came out from under a hole while he changes: nobody has looked yet what it sees; all of the sky, then.
  vec4 was = thickness < 0.0 ? vec4(normal * 0.667, 1.0) * ${SKY_ALL.toFixed(1)} : texelFetch(uSky, at, 0);
  vec4 sky = mix(was, texelFetch(uSkyNext, at, 0), uSkyMix) / ${SKY_ALL.toFixed(1)};
  vSky = vec4(sky.xyz * 1.5, sky.w);
  // Under a finger the blood goes out of it, stands round it, and comes back as more.
  vPressed = vec2(0.0);
  for (int i = 0; i < 4; i++) {
    vec4 a = uPoseDents[i * 2];
    vec3 d = position - a.xyz;
    float w = uPoseDents[i * 2 + 1].w;
    float k = dot(d, d) / (w * w);
    vPressed.x += a.w * (1.15 - k) * exp(-k);
    vec3 f = position - uFlushed[i].xyz;
    vPressed.y += uFlushed[i].w * exp(-0.8 * dot(f, f) / max(0.01, uFlushedWide[i] * uFlushedWide[i]));
  }
  vec4 seen = viewMatrix * vec4(vPoint, 1.0);
  vAway = -seen.z;
  gl_Position = projectionMatrix * seen;
}`;

export const FRAGMENT = /* glsl */ `
${LIGHT_GLSL}${OUT_GLSL}${NOISE_GLSL}${INK_GLSL}
in vec3 vPoint; in vec3 vNormal; in float vAway; in vec3 vGlobe; in vec2 vStretch; in float vThick; in float vWall; in float vRim; in vec4 vSky; in vec2 vPressed; in vec3 vRest; in float vPulled;
uniform samplerCube uRelief;
uniform samplerCube uFlesh;
#ifdef MARKED
uniform samplerCube uMarks;
#endif
uniform vec3 uTone;
uniform float uCalm;
uniform float uDirt; uniform float uWet; uniform float uDry; uniform float uFlush;
uniform int uInner;
uniform vec3 uInnerAt[${INNER}];
uniform mat3 uInnerTo[${INNER}];
uniform float uInnerDark[${INNER}];
uniform vec3 uTorchAt;
uniform vec3 uTorchColour;

/** How fast light dies in flesh, a cm: red goes furthest. */
const vec3 DIES = vec3(0.8, 2.2, 3.0);
/** What takes light out of the skin: blood, pigment, a vein seen through it. */
const vec3 BLOOD = vec3(0.10, 0.86, 0.60);
/** Where it has less than elsewhere it is paler, not yellow. */
const vec3 BLOODLESS = vec3(0.10, 0.62, 0.95);
const vec3 PIGMENT = vec3(0.6, 1.0, 1.4);
const vec3 VEIN = vec3(0.62, 0.30, 0.22);

/** The share of light from \`to\` that hidden things leave, for flesh at p: a sharp edge close under the skin, a blur further in. */
float past(vec3 p, vec3 to, float far) {
  float left = 1.0;
  for (int i = 0; i < uInner; i++) {
    vec3 o = uInnerTo[i] * (p - uInnerAt[i]);
    vec3 d = uInnerTo[i] * to;
    float t = clamp(-dot(o, d) / dot(d, d), 0.0, far);
    float r = length(o + d * t);
    float soft = clamp(0.06 + 0.42 * t, 0.0, 1.6);
    left *= 1.0 - uInnerDark[i] * (1.0 - smoothstep(1.0 - soft * 0.55, 1.0 + soft, r)) / (1.0 + 1.2 * soft * soft);
  }
  return left;
}
float ggx(float nh, float a) {
  float a2 = a * a;
  float d = nh * nh * (a2 - 1.0) + 1.0;
  return a2 / (d * d);
}
float smith(float nl, float nv, float a) {
  float k = a * 0.5;
  return 0.25 / ((nl * (1.0 - k) + k) * (nv * (1.0 - k) + k));
}
/** Red, green, blue: where it turns away from the light, red still comes; and red knows least of the pores. */
vec3 turned(vec3 soft, vec3 fine, vec3 to) {
  float a = dot(soft, to), b = dot(fine, to);
  vec3 nl = vec3(mix(a, b, 0.35), mix(a, b, 0.7), mix(a, b, 0.85));
  vec3 w = vec3(0.07, 0.03, 0.015);
  return max(vec3(0.0), (nl + w) / (1.0 + w));
}

/** The drop that lies at x: xyz how steep it is there, w 1 in its middle … 0 at its edge and beside it. */
vec4 drops(vec3 x, float many) {
  vec3 i = floor(x - 0.5);
  vec4 best = vec4(0.0);
  for (int c = 0; c < 8; c++) {
    vec3 at = i + vec3(c & 1, (c >> 1) & 1, c >> 2);
    // No drop reaches further than this from the middle of its cell.
    vec3 d = x - at - 0.5;
    if (dot(d, d) > 0.8) continue;
    vec3 r = random3(at);
    if (r.z > many) continue;
    d -= (r - 0.5) * 0.5;
    float wide = 0.16 + 0.30 * fract(r.x * 37.0) * fract(r.y * 23.0);
    float k = 1.0 - dot(d, d) / (wide * wide);
    if (k > best.w) best = vec4(-d / wide * 1.05 / (0.35 + 0.65 * sqrt(k)), k);
  }
  return best;
}

void main() {
  vec3 g = normalize(vGlobe);
  vec3 N = normalize(vNormal);
  vec3 view = cameraPosition - vPoint;
  float away = length(view);
  vec3 V = view / away;
  vec3 q = g * ${RADIUS.toFixed(1)};

  // ─── Its shape, down to the pores: slopes on the globe become slopes on him, so that drawn skin is smooth ───
  vec3 px = dFdx(vPoint), py = dFdy(vPoint);
  vec3 gx = dFdx(vGlobe) * ${RADIUS.toFixed(1)}, gy = dFdy(vGlobe) * ${RADIUS.toFixed(1)};
  vec3 r1 = cross(py, N), r2 = cross(N, px);
  float det = dot(px, r1);
  det = abs(det) < 1e-12 ? 1e-12 : det;
  float fine = length(px) + length(py);
  vec4 relief = texture(uRelief, g);
  vec3 slope = (relief.xyz * 2.0 - 1.0) * ${STEEP.toFixed(2)};
  vec3 slopeSoft = (texture(uRelief, g, 2.6).xyz * 2.0 - 1.0) * ${STEEP.toFixed(2)};
  float pit = max(0.0, relief.w * 2.0 - 1.0);
  float hill = max(0.0, 1.0 - relief.w * 2.0);
  float drawn = sqrt(max(0.01, vStretch.x * vStretch.y));
  // Breath alone (some 2 %) is not felt as a pull.
  float pulled = clamp(max(0.0, vPulled - 1.05) * 2.6 + smoothstep(2.0, 3.4, drawn), 0.0, 1.0);
  float taut = max(clamp((drawn - 1.05) * 1.6, 0.0, 1.0), pulled);
  slope *= 1.0 - 0.72 * pulled;
  pit *= 1.0 - 0.6 * pulled;
  // Closer than the cube is fine: furrows of a tenth of a millimetre, and the grain in them. They go by where he is, not by the globe.
  float near = (1.0 - smoothstep(0.004, 0.013, fine)) * (1.0 - vWall * 0.85) * (1.0 - 0.9 * taut);
  vec3 grain = vec3(0.0);
  float furrow = 0.0;
  if (near > 0.0) {
    vec4 b = waves(vRest * 61.0 + 11.0);
    float c = (texture(uFlesh, g, 1.0).a - 0.5) * 2.0;
    // Lines that run on and cross here and there, no closed net: one way more than the other, and in places hardly any.
    vec4 one = waves(vRest * vec3(31.0, 11.0, 27.0) + 0.10 * b.yzw), two = waves(vRest * vec3(12.0, 29.0, 14.0) + 31.0 + 0.10 * b.yzw);
    vec2 shows = clamp(vec2(0.42 + 0.9 * c, 0.34 - 0.8 * c) + 0.35 * b.x, 0.0, 0.9) * (1.0 - 0.8 * vRim) * (0.55 + 0.45 * smoothstep(1.1, 0.8, vStretch.y));
    vec2 in_ = vec2(one.x, two.x) / 0.075;
    vec2 cut = shows * exp(-in_ * in_);
    furrow = near * max(cut.x, cut.y);
    grain = near * (0.055 * (cut.x * in_.x * normalize(one.yzw + 1e-4) + cut.y * in_.y * normalize(two.yzw + 1e-4)) + 0.040 * b.yzw * (1.0 - smoothstep(0.003, 0.008, fine)));
    #ifdef SPREADS
    if (fine < 0.0045) grain += 0.045 * near * waves(vRest * 170.0).yzw * (1.0 - smoothstep(0.002, 0.0045, fine));
    #endif
    grain -= N * dot(grain, N);
  }
  // Triangles seen from the side know no slope: never steeper than this.
  #define TILT(s) ((dot(s, gx) * r1 + dot(s, gy) * r2) / det)
  #define BENT(s) normalize(N - TILT(s) * min(1.0, 1.4 / max(1.4, length(TILT(s)))))
  vec3 n = normalize(BENT(slope) - grain);
  vec3 soft = BENT(slopeSoft);
  float nv = clamp(dot(n, V), 0.02, 1.0);
  float edge = clamp(dot(N, V), 0.0, 1.0);
  // Lines too small for a pixel make it rougher instead.
  float lost = 0.030 * smoothstep(0.004, 0.05, fine);

  // ─── What colour it has ───
  vec4 flesh = texture(uFlesh, g);
  vec4 fleshSoft = texture(uFlesh, g, 2.6);
  float slack = clamp((0.95 - vStretch.y) * 1.5, 0.0, 1.0);
  float light_ = dot(uTone, vec3(0.3, 0.5, 0.2));
  float lined = smoothstep(0.12, 0.7, vWall);
  // Dark skin is as mottled as any, but by its pigment.
  float mottled = 1.8 + 2.4 * (1.0 - smoothstep(0.03, 0.30, light_));
  float open = clamp(vSky.w, 0.0, 1.0);
  float folded = 1.0 - smoothstep(0.25, 0.85, open);
  float thin = exp(-vThick * 0.9);
  float pale = clamp(vPressed.x * 0.9, 0.0, 1.0);
  float red = clamp(-vPressed.x * 1.4, 0.0, 0.5) + clamp(vPressed.y, 0.0, 1.0) * 0.8;
  // Never an even blush: it comes in blotches, and leaves pale skin between them.
  float blotch = 0.25 + 1.35 * smoothstep(0.38, 0.78, flesh.a);
  float more = 0.20 + (0.17 * folded + 0.17 * thin + 0.15 * slack) * blotch - 0.22 * taut - 0.24 * pulled - 0.3 * pale + 0.75 * red + 0.45 * uFlush;
  float fat = 0.10 * smoothstep(2.0, 6.0, vThick) + 0.12 * taut;
  #define BLOODY(f) ((f.r - 0.5) * 2.0 * (1.0 - 0.8 * pale) + more)
  #define COLOUR(f) uTone * exp(-((BLOODY(f) > 0.0 ? BLOOD : BLOODLESS) * BLOODY(f) + PIGMENT * (min(f.g, 0.64) - 0.5) * mottled + VEIN * f.b * (3.3 - 0.6 * pale) * (0.35 + 0.65 * light_) + vec3(-0.02, 0.01, 0.12) * fat))
  // A vein lies in the depth: it has no edge.
  flesh.b = mix(flesh.b, fleshSoft.b, 0.7 * (1.0 - lined));
  #ifndef SPREADS
  // Nothing spreads its light here: so it is drawn softer.
  flesh.b = 0.32 * fleshSoft.b;
  #endif
  vec3 colour = COLOUR(flesh);
  vec3 colourSoft = COLOUR(fleshSoft);
  // Drawn thin it lets more of the pale under it through.
  colour = mix(colour, sqrt(colour) * sqrt(dot(colour, vec3(0.34))) , 0.35 * pulled) * (1.0 + 0.10 * pulled);
  colourSoft = mix(colourSoft, sqrt(colourSoft) * sqrt(dot(colourSoft, vec3(0.34))), 0.35 * pulled) * (1.0 + 0.10 * pulled);
  // Pressed out of blood it is waxen.
  colour = mix(colour, dot(colour, vec3(0.4, 0.4, 0.2)) * vec3(1.24, 1.02, 0.84), 0.6 * pale);
  colourSoft = mix(colourSoft, dot(colourSoft, vec3(0.4, 0.4, 0.2)) * vec3(1.24, 1.02, 0.84), 0.6 * pale);
  colour *= 1.0 + 0.10 * uCalm;
  colourSoft *= 1.0 + 0.10 * uCalm;
  // What is dark on top (a mole, the grain of a pore) hides the light under it, and is not spread with it.
  colour *= exp(-vec3(0.62, 1.1, 1.4) * 11.0 * pow(max(0.0, flesh.g - 0.62), 1.5));
  colour *= (1.0 - 0.28 * pit) * (1.0 - 0.10 * furrow);
  // The lining: wet and pink in everybody, a little of the skin's own tone in it.
  vec3 pink = vec3(0.72, 0.265, 0.235) * mix(vec3(0.62, 0.52, 0.50), vec3(1.0), smoothstep(0.02, 0.5, light_));
  #define LINING(f) pink * exp(-(vec3(0.22, 0.95, 0.80) * (f.r - 0.45) * 3.0 + vec3(0.75, 0.55, 0.30) * f.b * 1.1 + 0.25 * folded))
  colour = mix(colour, LINING(flesh) * (1.0 - 0.15 * pit), lined);
  colourSoft = mix(colourSoft, LINING(fleshSoft), lined);
  // The edge of a lid, of a lip: thin, wet, more blood.
  float lip = vRim * sqrt(max(0.0, vRim)) * (1.0 - 0.7 * lined);
  vec3 lipped = mix(uTone, pink, 0.62 - 0.37 * uCalm);
  lipped *= mix(vec3(0.88, 0.74, 0.74), vec3(1.0), uCalm);
  float lipShare = lip * mix(0.92, 0.7, uCalm);
  colour = mix(colour, lipped * exp(-BLOOD * (flesh.r - 0.5)), lipShare);
  colourSoft = mix(colourSoft, lipped, lipShare);
  #ifdef MARKED
  vec4 ink = texture(uMarks, g);
  colour = colour * (1.0 - ink.a) + colour * ink.rgb * 1.2 + ink.rgb * 0.12 * ink.a;
  #endif

  // A water tattoo: a thin film of ink on it, that the pores and furrows still show through (../tattoos/ink.js).
  float inkKind, inkShines, inkWorn;
  vec4 tattoo_ = inkOn(vRest, inkKind, inkShines, inkWorn);
  float film_ = tattoo_.a * (1.0 - lined) * (1.0 - 0.8 * lip);
  vec3 glow_ = vec3(0.0);
  if (film_ > 0.0) {
    // Old, or drawn wide, it cracks: here a lot, there not at all; and where he is slack it lies in creases.
    float old = clamp(1.3 * inkWorn + 0.9 * pulled, 0.0, 1.0);
    float cracks = 0.0;
    if (old > 0.05) {
      vec4 bent_ = waves(vRest * 5.0);
      vec4 plate_ = fields(vRest * 6.0 + 0.10 * bent_.yzw + 0.02 * waves(vRest * 23.0).yzw);
      cracks = old * smoothstep(0.75 - old, 1.05 - 0.55 * old, 0.5 + 0.5 * waves(vRest * 1.1 + 7.0).x) * exp(-plate_.x * mix(34.0, 13.0, old));
      cracks = smoothstep(0.18, 0.55, cracks);
    }
    film_ *= (1.0 - 0.92 * cracks) * (1.0 - 0.16 * pulled);
    inkShines *= (1.0 - cracks) * (1.0 - 0.5 * inkWorn);
    vec3 ink_ = tattoo_.rgb * (1.0 - 0.45 * pit) * (1.0 - (0.18 + 0.45 * slack) * furrow) * (0.96 + 0.10 * hill);
    if (inkKind > 2.5) glow_ = 0.06 * vec3(0.42, 1.0, 0.30) * dot(tattoo_.rgb, vec3(0.3, 0.6, 0.1)) * inkShines * film_ * (1.0 - 0.7 * uDirt * flesh.a);
    // Metal has no colour but what it mirrors.
    if (inkKind > 0.5 && inkKind < 1.5) ink_ *= 1.0 - 0.72 * inkShines;
    ink_ = mix(ink_, mix(vec3(dot(ink_, vec3(0.3, 0.55, 0.15))), uTone, 0.35), 0.5 * inkWorn);
    colour = mix(colour, ink_, film_ * (0.95 - 0.15 * inkWorn));
    // The light under it is dimmer and takes some of its colour: it is spread, and has no edge.
    colourSoft = mix(colourSoft, colourSoft * mix(vec3(1.0), ink_, 0.5) , film_);
  }

  // ─── Dirt, dryness, wet ───
  float settle = flesh.a + 0.35 * pit + 0.22 * folded - 0.2 * hill;
  float dirty = uDirt * smoothstep(0.92 - 0.75 * uDirt, 1.25 - 0.62 * uDirt, settle + 0.12) * (1.0 - lined * 0.7);
  float grime = smoothstep(0.55, 0.85, settle) * dirty;
  colour = mix(colour, colour * vec3(0.50, 0.40, 0.30), dirty * 0.85);
  colour = mix(colour, vec3(0.075, 0.052, 0.034), grime * 0.7);
  colourSoft *= 1.0 - 0.35 * dirty;
  float dry = uDry * (1.0 - uWet) * (1.0 - lined);
  float flake = dry * smoothstep(0.50, 0.72, flesh.a + 0.25 * hill);
  colour = mix(colour, mix(colour, vec3(dot(colour, vec3(0.33))), 0.4) * 1.25 + 0.035, flake * 0.5);

  // ─── Light that goes in and comes out ───
  vec3 L = lampFrom(vPoint);
  vec3 lamp = lampLight(vPoint);
  float facing = dot(N, L);
  // It dies away before the skin has turned its side to the lamp, and what is turned away needs no look at the shadows.
  float reach = facing > -0.1 ? lampReaches(vPoint, N) * smoothstep(-0.1, 0.09, facing) : 0.0;
  #ifdef SPREADS
  vec3 reached = vec3(reach);
  #else
  vec3 reached = pow(vec3(reach), vec3(0.78, 1.0, 1.08));
  #endif
  vec3 bent = length(vSky.xyz) > 1e-3 ? normalize(vSky.xyz) : N;
  vec3 near_ = max(vec3(open), ((open * (2.04 * colourSoft - 0.33) + (-4.8 * colourSoft + 0.64)) * open + (2.76 * colourSoft + 0.69)) * open);
  // Close to the desk he keeps its light from himself.
  float down = clamp(0.5 - 0.5 * N.y, 0.0, 1.0);
  near_ *= (1.0 - down * 0.8 * exp(-max(0.0, vPoint.y) * 0.7)) * (1.0 - 0.85 * smoothstep(0.1, 0.6, down) * exp(-max(0.0, vPoint.y) * 3.0));
  vec3 around = roomLight(normalize(mix(bent, soft, 0.6))) * near_ * vec3(1.27, 1.06, 0.90);
  // In a hole it is never black: light goes from wall to wall there, and comes out red.
  around += lined * (1.0 - open) * 0.75 * roomLight(soft) * vec3(1.0, 0.5, 0.42);
  // Through him: from the lamp, by how much of him is in the way.
  float turn = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  // It begins on the lit side: so the light goes over into the shade through red, and has no end that one could draw.
  // Narrow where he is thick, wide where he is thin: a lid, a lip.
  float slim = exp(-clamp(vThick, 0.0, 20.0) * 0.55);
  float behind = mix(0.42, 0.55, slim) * smoothstep(mix(-0.12, -0.28, slim), 0.6, -facing);
  vec3 through = vec3(0.0);
  if (behind > 0.0) {
    vec3 side = normalize(cross(N, abs(N.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
    vec3 o = (side * cos(turn) + cross(N, side) * sin(turn)) * 0.16;
    vec3 in_ = vPoint - N * 0.03;
    float deep = 0.5 * (lampDepth(in_ + o) + lampDepth(in_ - o));
    // Beside what goes straight through there is what wanders in him, further and redder.
    if (deep < 9.0) through = lamp * behind * (exp(-deep * mix(vec3(1.7, 2.8, 3.5), DIES, slim)) + mix(0.035, 0.09, slim) * exp(-deep * vec3(0.24, 0.62, 0.86))) * past(vPoint, L, deep) * (1.0 - smoothstep(6.0, 9.0, deep)) * lampComes(vPoint + L * (deep + 0.1));
  }
  // A flashlight held against him: it fills the flesh round it with light.
  if (uTorchColour.r + uTorchColour.g + uTorchColour.b > 0.0) {
    vec3 t = uTorchAt - vPoint;
    float d = length(t);
    through += uTorchColour * exp(-d * vec3(0.34, 1.5, 2.6)) / (0.6 + d * d * 0.15) * past(vPoint, t / max(d, 1e-4), d);
  }
  vec3 inside = through * mix(vec3(1.0, 0.80, 0.70), vec3(0.5, 0.28, 0.24), lined);
  vec3 lit = lamp * turned(soft, soft, L) * reached + around;
  vec3 litFine = lamp * turned(soft, n, L) * reached + around * (1.0 - 0.35 * pit) * (1.0 + 0.6 * dot(n - soft, bent));
  const float SHOWN = 0.46;
  vec3 deepLight = SHOWN * colourSoft * (lit + inside);
  vec3 topLight = SHOWN * colour * (litFine + inside);

  // ─── What shines on it ───
  vec3 H = normalize(L + V + N * 1e-3);
  float nl = max(0.0, dot(n, L));
  float vh = clamp(dot(V, H), 0.0, 1.0);
  float nh = clamp(dot(n, H), 0.0, 1.0);
  float wideLamp = uLampWide / length(uLampAt - vPoint) * 0.5;
  float grease = clamp(0.35 + 0.9 * (fleshSoft.a - 0.35) + 0.25 * taut + 0.5 * uDirt - 0.7 * dry - 0.4 * dirty, 0.05, 1.0);
  float rough1 = clamp(0.56 - 0.08 * taut - 0.06 * pulled + 0.16 * dry + 0.1 * dirty, 0.3, 0.9);
  float rough2 = clamp(0.34 - 0.06 * taut - 0.04 * pulled + 0.06 * (1.0 - grease), 0.15, 0.7);
  // The film is smoother than skin.
  grease = mix(grease, max(grease, 0.85 - 0.5 * inkWorn), film_);
  rough2 = mix(rough2, 0.27 + 0.12 * inkWorn, film_ * 0.8);
  float a1 = sqrt(rough1 * rough1 * rough1 * rough1 + lost + wideLamp * wideLamp * 0.25);
  float a2 = sqrt(rough2 * rough2 * rough2 * rough2 + lost + wideLamp * wideLamp * 0.25);
  float mirror = 0.028 + 0.972 * pow(1.0 - vh, 5.0);
  float hide = (1.0 - 0.6 * pit) * (1.0 - 0.75 * grime);
  float s1 = ggx(nh, a1) * smith(nl, nv, a1);
  float s2 = ggx(nh, a2) * smith(nl, nv, a2);
  vec3 shine = lamp * reach * nl * mirror * (1.0 * s1 + 0.7 * grease * s2) * (1.0 + 0.6 * pulled) * hide;
  vec3 R = reflect(-V, n);
  float grazing = 0.028 + (1.0 - 0.028) * pow(1.0 - nv, 5.0) * 0.45;
  #define FREE(d) (smoothstep(-0.25, 0.55, dot(d, bent) - 0.75 + open) * mix(1.0, reach, smoothstep(0.75, 0.97, dot(d, L))))
  // The lamp is in it already.
  shine += grazing * hide * FREE(R) * roomShine(vPoint, R, 0.45) * (1.0 - 0.9 * smoothstep(0.55, 0.9, dot(R, L)));

  // Foil: every colour, another one from every side. Glitter: grains that lie each its own way, and flash.
  if (inkShines > 0.01 && inkKind > 0.5 && inkKind < 2.5) {
    vec3 m = normalize(mix(soft, n, 0.45));
    vec3 to_ = reflect(-V, m);
    float mh = clamp(dot(m, H), 0.0, 1.0);
    if (inkKind < 1.5) {
      vec3 hue = 0.52 + 0.48 * cos(6.2832 * (dot(vRest, vec3(0.21, 0.32, 0.17)) + 1.3 * nv + vec3(0.02, 0.36, 0.68)));
      hue = mix(hue, vec3(0.92), 0.22);
      shine = mix(shine, hue * (lamp * reach * nl * (0.30 * ggx(mh, 0.16) + 0.10 * ggx(mh, 0.45)) + 1.15 * FREE(to_) * roomShine(vPoint, to_, 0.16)) * hide, 0.9 * inkShines * film_);
    } else {
      for (int k = 0; k < 2; k++) {
        vec3 x = vRest * (k == 0 ? 21.0 : 38.0);
        vec3 cell = floor(x);
        vec3 r = random3(cell + 300.0);
        vec3 lies = normalize(m + (r - 0.5) * 1.15);
        float grain_ = 1.0 - smoothstep(0.30, 0.46, length(x - cell - 0.5));
        grain_ = mix(grain_, 0.35, smoothstep(0.02, 0.05, fine * (k == 0 ? 1.0 : 1.8)));
        vec3 tint_ = mix(vec3(1.0), 0.5 + 0.5 * cos(6.2832 * (r.x + vec3(0.0, 0.33, 0.67))), 0.55);
        shine += inkShines * film_ * grain_ * tint_ * (lamp * reach * step(0.0, dot(m, L)) * 0.55 * pow(max(0.0, dot(lies, H)), 260.0) * 3.0 + 0.35 * roomShine(vPoint, reflect(-V, lies), 0.1) * FREE(to_));
      }
    }
  }

  // Drops, when he was washed: each a small lens.
  vec4 drop = vec4(0.0);
  if (uWet > 0.02 && lined < 0.5) {
    drop = drops(vRest * 2.3, uWet * 0.75);
    if (drop.w <= 0.0) drop = drops(vRest * 5.1 + 40.0, uWet * 0.6);
    if (drop.w <= 0.0 && fine < 0.013) drop = drops(vRest * 11.0 + 80.0, uWet * 0.45);
  }
  // The wet film: it fills the pores, and shines sharp.
  float moist = clamp(max(max(lined, 0.75 * vRim * vRim), uWet * smoothstep(0.75 - 0.7 * uWet, 1.1 - 0.7 * uWet, flesh.a + 0.35)), 0.0, 1.0);
  if (moist > 0.01) {
    vec3 film = normalize(mix(n, soft, max(mix(0.55, 0.25, lined), 0.92 * min(1.0, 1.6 * vRim) * (1.0 - lined))));
    if (drop.w > 0.0) {
      film = normalize(N - drop.xyz + N * dot(drop.xyz, N));
      // The lamp is gathered on its far side, and its edge is dark.
      float far_ = dot(film - N, L);
      float bend = (1.0 - 0.9 * far_) * (1.0 - 0.30 * smoothstep(0.55, 1.0, 1.0 - drop.w));
      topLight *= bend;
      moist = 1.0;
    }
    vec3 F = reflect(-V, film);
    float k = 0.022 + 0.978 * pow(1.0 - clamp(dot(film, V), 0.12, 1.0), 5.0);
    float fh = clamp(dot(film, H), 0.0, 1.0);
    float af = sqrt(0.0009 + lost * 0.4 + wideLamp * wideLamp * 0.08);
    vec3 glint = lamp * reach * max(0.0, dot(film, L)) * mirror * ggx(fh, af) * 0.2;
    shine = mix(shine, shine * 0.5 + glint + k * roomShine(vPoint, F, mix(0.05, 0.16, lined)) * FREE(F), moist);
    topLight *= 1.0 - 0.12 * moist * (1.0 - lined);
    deepLight *= 1.0 - 0.12 * moist * (1.0 - lined);
  }

  // Down too fine to be seen one by one: it catches light at the edge of him.
  float fuzz = pow(1.0 - edge, 3.2) * (1.0 - lined) * (1.0 - 0.7 * moist);
  float past_ = pow(max(0.0, dot(-L, V)), 3.0);
  shine += fuzz * 0.12 * (lamp * reach * (0.35 + 0.65 * max(0.0, dot(N, L))) * (1.0 + 2.5 * past_) + around) * (uTone * 0.9 + 0.12);

  // One bad pixel would be spread over many.
  vec3 rest = shine + glow_ + topLight - deepLight;
  oLight = vec4(any(isnan(deepLight)) ? vec3(0.0) : clamp(deepLight, 0.0, 8.0), vAway);
  oShine = vec4(any(isnan(rest)) ? vec3(0.0) : clamp(rest, -8.0, 30.0), 1.0);
}`;
