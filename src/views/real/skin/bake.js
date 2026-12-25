import * as THREE from 'three';
import { RADIUS, dirOf, frameAt } from '../../../body/globe.js';
import { NOISE_GLSL } from './noise.js';
import { penned, strips, vessels } from './lines.js';

/**
 * What of the skin does not change from frame to frame, made once on the graphics card (docs/BODY.md part 10, body-skin):
 *
 *   relief  a cube over the globe: rgb the slope of the finest shape of the skin (pores, lines, folds, scar), a how deep in a pore or fold
 *   flesh   a cube over the globe: r blood, g pigment (both 0.5: as everywhere), b veins under it, a where dirt and grease settle
 *   marks   a cube over the globe: what was drawn on him, only when there is some
 *   sky     a number for each spot of the mesh: from where light still comes to it, past the rest of him
 *
 * A cube looked up by the globe's direction has no seam, follows the skin wherever it is stretched, and gets smaller by itself from afar.
 */

/** The steepest slope that `relief` holds. */
export const STEEP = 0.9;
const CAPS = 24;
const SCARS = 6;
const MOLES = 60;
/** From so many sides it is looked how much of the sky a spot sees. */
const SIDES = 56;
const SKY_WIDE = 512;

/** From a direction of the globe to its place on the side `uSide` of the cube, as WebGL has it. */
const ON_CUBE = /* glsl */ `
uniform int uSide;
vec4 onCube(vec3 d) {
  if (uSide == 0) return vec4(-d.z, -d.y, 0.0, d.x);
  if (uSide == 1) return vec4(d.z, -d.y, 0.0, -d.x);
  if (uSide == 2) return vec4(d.x, d.z, 0.0, d.y);
  if (uSide == 3) return vec4(d.x, -d.z, 0.0, -d.y);
  if (uSide == 4) return vec4(d.x, -d.y, 0.0, d.z);
  return vec4(-d.x, -d.y, 0.0, -d.z);
}`;
const OVER_GLOBE = `${ON_CUBE}
in vec3 globe; in float wall; in float rim; in vec2 stretch;
out vec3 vGlobe; out vec3 vRest; out float vWall; out float vRim; out vec2 vStretch;
void main() { vGlobe = globe; vRest = position; vWall = wall; vRim = rim; vStretch = stretch; gl_Position = onCube(globe); }`;

/** Where one is among the holes, lids, scars and moles. */
const PLACES = /* glsl */ `
in vec3 vGlobe; in vec3 vRest; in float vWall; in float vRim; in vec2 vStretch;
uniform int uCaps;
uniform vec4 uCapDir[${CAPS}];
uniform vec3 uCapEast[${CAPS}];
uniform vec3 uCapNorth[${CAPS}];
uniform vec4 uCapSize[${CAPS}];
uniform int uScars;
uniform vec4 uScarDir[${SCARS}];
uniform vec3 uScarEast[${SCARS}];
uniform vec3 uScarNorth[${SCARS}];
uniform vec3 uScarOwn[${SCARS}];
uniform int uMoles;
uniform vec4 uMole[${MOLES}];

/** The cap one is in. kind: −1 none, 0 a hole, 1 lids, 2 a collar; t as in holes.js; round: the way from its middle, a unit vector; open. */
struct Cap { int kind; float t; vec2 round; float open; float size; };
Cap capAt(vec3 g) {
  for (int i = 0; i < uCaps; i++) {
    if (dot(g, uCapDir[i].xyz) <= 0.0) continue;
    vec2 q = ${RADIUS.toFixed(1)} * vec2(dot(g, uCapEast[i]), dot(g, uCapNorth[i]));
    float r = length(q);
    if (r < uCapSize[i].x) return Cap(int(uCapDir[i].w), r / uCapSize[i].x, q / max(r, 1e-5), uCapSize[i].y, uCapSize[i].z);
  }
  return Cap(-1, 1.0, vec2(1.0, 0.0), 0.0, 1.0);
}
/** How much the skin beside a scar is drawn toward it, in small folds across it. Set by scarAt(). */
float gScarPull = 0.0;
/** x the line of the scar, y the marks that its stitches left, z the holes of the thread, w how old, 0 … 1. */
vec4 scarAt(vec3 g, float wander) {
  vec4 all = vec4(0.0);
  gScarPull = 0.0;
  for (int i = 0; i < uScars; i++) {
    if (dot(g, uScarDir[i].xyz) < 0.3) continue;
    float half_ = uScarDir[i].w, old = uScarOwn[i].y;
    vec2 q = ${RADIUS.toFixed(1)} * vec2(dot(g, uScarEast[i]), dot(g, uScarNorth[i]));
    float x = q.x / half_;
    // It was never cut straight, and it healed wide here and to a thread there.
    float bow = uScarOwn[i].z * half_ * (x * x - 0.4) + 0.055 * wave(vec3(q.x * 1.1, 3.0, float(i))) + 0.02 * wave(vec3(q.x * 4.0, 9.0, float(i)));
    float y = q.y - bow;
    if (abs(x) > 1.1 || abs(y) > 0.7) continue;
    float along = (1.0 - smoothstep(0.55, 1.0, abs(x) + 0.12 * wander)) * smoothstep(-0.55, 0.05, wave(vec3(q.x * 2.3, 5.0, float(i))) + 0.25);
    float wide = 0.026 + 0.026 * smoothstep(-0.2, 0.5, wave(vec3(q.x * 1.7, 21.0, float(i))));
    float line = exp(-square(y / wide)) * along;
    float fold = (0.5 + 0.5 * wave(vec3(q.x * 9.0, y * 1.5, 40.0)) + 0.4 * wave(vec3(q.x * 19.0, y * 2.5, 50.0))) * exp(-square(y / 0.13)) * (1.0 - smoothstep(0.7, 1.05, abs(x)));
    gScarPull = max(gScarPull, fold);
    float n = uScarOwn[i].x;
    float s = (x * 0.5 + 0.5) * n, k = floor(s);
    vec3 luck = random3(vec3(k, float(i), 77.0)), other = random3(vec3(k, float(i), step(0.0, y) + 88.0));
    float at = (k + 0.5 + 0.45 * (luck.x - 0.5)) / max(n, 1.0) * 2.0 - 1.0;
    float reach = 0.15 + 0.10 * other.x;
    float dx = (x - at) * half_ - y * 0.5 * (luck.y - 0.5) + 0.03 * (other.y - 0.5);
    float has = n > 0.5 ? smoothstep(0.0, 0.1, line + (1.0 - smoothstep(0.75, 0.95, abs(x)))) : 0.0;
    // Of the thread there is a faint pull left, and of its holes small uneven dots, some of them gone.
    float tie = has * exp(-square(dx / 0.018)) * (1.0 - smoothstep(reach - 0.06, reach, abs(y))) * mix(1.0, 0.22 * luck.z, smoothstep(0.2, 0.6, old));
    float hole = has * exp(-(dx * dx + square(abs(y) - reach)) / mix(0.0005, 0.0016, other.z)) * mix(1.0, 0.75 * smoothstep(0.15, 0.7, other.y), smoothstep(0.2, 0.6, old));
    all = max(all, vec4(line, tie, hole, old * step(0.001, line + tie + hole)));
  }
  return all;
}
/** x how much of a mole, y how high in it. */
vec2 moleAt(vec3 g, float wander) {
  vec2 all = vec2(0.0);
  for (int i = 0; i < uMoles; i++) {
    // Round on him as he is now, however far the skin was drawn there.
    float r = length(vRest - uMole[i].xyz) / uMole[i].w;
    if (r < 2.0) all = max(all, vec2(1.0 - smoothstep(0.30, 1.15, r + 0.34 * wander), square(max(0.0, 1.0 - r * r * 0.7))));
  }
  return all;
}
`;

/** How high the skin stands, cm, over the smooth shape of the mesh. `q`: cm. */
const HEIGHT = `${NOISE_GLSL}${PLACES}
uniform float uCalm;
out vec4 oHeight;
/** Which way the skin is drawn most there, on the globe, and how much more than the other way: from how the globe lies on him. */
vec4 drawnAt() {
  vec3 gx = dFdx(vGlobe), gy = dFdy(vGlobe), px = dFdx(vRest), py = dFdy(vRest);
  // A sliver of a triangle knows no direction, and what is no number would go into the map.
  if (!(dot(gx, gx) > 1e-14 && dot(px, px) > 1e-14 && dot(cross(gx, gy), cross(gx, gy)) > 1e-26)) return vec4(1.0, 0.0, 0.0, 0.0);
  vec3 a = normalize(gx), n = normalize(cross(gx, gy)), b = cross(n, a);
  // The two sides of the pixel, in that frame: what one step along a and one along b becomes on him.
  float by = dot(gy, b);
  vec3 ja = px / length(gx), jb = (py - ja * dot(gy, a)) / (abs(by) < 1e-9 ? 1e-9 : by);
  float aa = dot(ja, ja), bb = dot(jb, jb), ab = dot(ja, jb);
  if (!(abs(ab) + abs(aa - bb) > 1e-9 && aa + bb < 1e9)) return vec4(a, 0.0);
  float turn = 0.5 * atan(2.0 * ab, aa - bb);
  float root = sqrt(square((aa - bb) * 0.5) + ab * ab), mid = (aa + bb) * 0.5;
  return vec4(a * cos(turn) + b * sin(turn), sqrt((mid + root) / max(mid - root, 1e-6)) - 1.0);
}
/** Furrows that run along the way that is drawn: three sets of them, each long in another way of space, and of each as much as its way counts. */
float furrows(vec3 q, float fine, vec3 share) {
  float sum = 0.0;
  for (int i = 0; i < 3; i++) {
    if (share[i] < 0.02) continue;
    vec3 long_ = vec3(1.0);
    long_[i] = 0.24;
    vec3 p = points(q * fine * long_ + 13.0 * float(i));
    sum += share[i] * (1.0 - smoothstep(0.0, 0.10 + 0.22 * p.z, p.y - p.x));
  }
  return sum;
}
float outer(vec3 q) {
  // The fat right under it lies in soft pads.
  float h = 0.011 * wave(q * 1.15) + 0.006 * wave(q * 2.7);
  vec3 bent = q + 0.07 * vec3(wave(q * 3.0), wave(q * 3.0 + 31.0), wave(q * 3.0 + 67.0));
  // It is new skin: where it is drawn there is next to nothing on it; where it is slack or folds, lines come together, along the way it is drawn.
  vec4 drawn = drawnAt();
  vec3 wind = normalize(vec3(wave(q * 0.35), wave(q * 0.35 + 20.0), wave(q * 0.35 + 40.0)) + 1e-4);
  vec3 way = abs(normalize(mix(wind, drawn.xyz * sign(dot(wind, drawn.xyz) + 1e-6), smoothstep(0.05, 0.3, drawn.w)) + 1e-4));
  vec3 share = way * way * way * way;
  share /= share.x + share.y + share.z;
  float slack = smoothstep(1.12, 0.78, vStretch.y);
  float some_ = smoothstep(-0.25, 0.45, wave(q * 0.55 + 5.0));
  h -= 0.0016 * (0.05 + 0.13 * some_ + 0.8 * slack) * furrows(bent, 6.5, share);
  h -= 0.0009 * (0.08 + 0.22 * some_ + 0.6 * slack) * furrows(bent + 3.0, 15.0, share.yzx * 0.35 + share * 0.65);
  h += 0.0012 * wave(q * 17.0) + 0.0007 * wave(q * 41.0);
  // Pores: some patches have many and others next to none, each is of another width, and most are nearly closed.
  vec3 p = points(bent * 6.0 + 0.6 * wave(q * 1.3) + 50.0);
  float wide = 0.03 + 0.13 * p.z * p.z * p.z;
  float has = smoothstep(0.25, 0.75, p.z + 0.5 * wave(q * 0.8 + 15.0));
  h -= 0.0062 * has * (0.15 + 0.85 * p.z * p.z) * (1.0 - smoothstep(0.0, wide, p.x));
  // Goose-flesh in patches, and a few small white grains under the skin.
  float cold = smoothstep(0.12, 0.42, wave(q * 0.32 + 3.0));
  vec3 e = points(q * 3.3 + 20.0);
  h += 0.0046 * cold * (0.4 + 0.6 * e.z) * exp(-square(e.x / 0.27));
  vec3 m = points(q * 1.3 + 90.0);
  h += 0.006 * step(0.84, m.z) * exp(-square(m.x / 0.06));
  return h;
}
float lining(vec3 q) {
  vec3 bent = q + 0.5 * vec3(wave(q * 0.6), wave(q * 0.6 + 31.0), wave(q * 0.6 + 67.0));
  // Soft swells, and between them a few long folds.
  float fold = exp(-square(wave(bent * vec3(0.35, 0.7, 0.35)) / 0.10)) * smoothstep(-0.05, 0.3, wave(q * 0.5 + 77.0));
  float h = -0.075 * fold + 0.085 * wave(bent * 0.8) + 0.024 * wave(bent * 2.2) + 0.007 * wave(bent * 5.0);
  vec3 a = points(q * 4.2);
  h += 0.006 * exp(-square(a.x / 0.34)) * smoothstep(-0.2, 0.4, wave(q * 0.7 + 8.0));
  h += 0.0016 * wave(q * 13.0) + 0.0009 * wave(q * 31.0);
  return h;
}
void main() {
  vec3 g = normalize(vGlobe);
  vec3 q = g * ${RADIUS.toFixed(1)};
  Cap cap = capAt(g);
  float in_ = cap.kind < 0 ? 0.0 : 1.0 - smoothstep(0.82, 1.0, cap.t);
  float skin = 0.0, wet = 0.0;
  // In a cap the skin is drawn wide here and together there: its grain goes by where it is, not by where it came from.
  if (vWall < 0.99) skin = in_ < 0.01 ? outer(q) : in_ > 0.99 ? outer(vRest + 40.0) : mix(outer(q), outer(vRest + 40.0), in_);
  if (vWall > 0.01) wet = in_ < 0.01 ? lining(q) : mix(lining(q), lining(vRest + 40.0) * 0.55, in_);
  float h = mix(skin, wet, smoothstep(0.15, 0.6, vWall));
  float edge = cap.kind == 0 || cap.kind == 1 ? exp(-square((cap.t - 0.66) / 0.13)) * (1.0 - vWall) : 0.0;
  if (edge > 0.003) {
    // Toward the slit it lies in fine folds; over an eye they also run along its edge.
    vec3 r = vec3(cap.round * 7.0, cap.t * 5.0);
    float folds = wave(r) + 0.6 * wave(vec3(cap.round * 15.0, cap.t * 7.0));
    float way = cap.kind == 0 ? 1.0 : 0.35 + 0.65 * pow(abs(cap.round.x), 6.0);
    h += edge * way * 0.010 * folds;
    if (cap.kind == 1) {
      // One crease over the upper lid of an open eye, deepest over its middle and not of one depth; under the lower one hardly any.
      float opens = smoothstep(0.1, 0.3, cap.open), over_ = opens * smoothstep(0.05, 0.6, cap.round.y), below = opens * smoothstep(0.1, 0.7, -cap.round.y);
      float at_ = cap.t - 0.735 - 0.022 * wave(vec3(cap.round * 1.6, 3.0)) + 0.03 * abs(cap.round.x);
      h -= (0.030 * over_ * (0.8 + 0.5 * wave(vec3(cap.round * 2.6, 9.0))) + 0.006 * below) * exp(-square(at_ / 0.022)) * (1.0 - vWall) * (1.0 - 0.9 * uCalm);
      h += 0.010 * over_ * exp(-square((at_ - 0.055) / 0.040)) * (1.0 - uCalm);
    }
  }
  h -= 0.012 * vRim * (1.0 - smoothstep(0.3, 0.71, vRim)) * (cap.kind == 2 ? 0.0 : 1.0);
  float wander = wave(q * 3.0) + 0.5 * wave(q * 8.0);
  vec4 scar = scarAt(g, wander);
  float shine = scar.x;
  h = mix(h, h * 0.35, shine);
  h += scar.x * (0.005 * wave(q * 9.0) + mix(0.014, -0.010, scar.w)) - 0.007 * scar.z - 0.004 * scar.y + 0.0075 * (gScarPull - scar.x * 0.6);
  vec2 mole = moleAt(g, wander);
  h += 0.020 * mole.y * (1.0 + 0.2 * wave(vRest * 9.0));
  oHeight = vec4(h, 0.0, 0.0, 1.0);
}`;

/** The slope of it across the globe, and how deep a spot lies under what is round it. */
const RELIEF = /* glsl */ `
in vec3 vGlobe;
uniform samplerCube uHeight;
uniform float uStep;
out vec4 oRelief;
float h(vec3 d) { return textureLod(uHeight, d, 0.0).r; }
void main() {
  vec3 g = normalize(vGlobe);
  vec3 a = normalize(abs(g.y) < 0.9 ? cross(g, vec3(0.0, 1.0, 0.0)) : cross(g, vec3(1.0, 0.0, 0.0)));
  vec3 b = cross(g, a);
  float s = uStep;
  float dx = (h(g + a * s) - h(g - a * s)) / (2.0 * s * ${RADIUS.toFixed(1)});
  float dy = (h(g + b * s) - h(g - b * s)) / (2.0 * s * ${RADIUS.toFixed(1)});
  vec3 slope = a * dx + b * dy;
  float steep = length(slope);
  slope *= min(1.0, ${STEEP.toFixed(2)} / max(steep, 1e-6));
  float under = 0.0;
  for (int i = 0; i < 8; i++) {
    float w = float(i) * 0.7854;
    under += h(g + (a * cos(w) + b * sin(w)) * 0.006) / 8.0;
  }
  oRelief = vec4(slope / ${STEEP.toFixed(2)} * 0.5 + 0.5, clamp((under - h(g)) / 0.012 * 0.5 + 0.5, 0.0, 1.0));
}`;

const FLESH = `${NOISE_GLSL}${PLACES}
uniform float uMottle;
uniform float uCalm;
out vec4 oFlesh;
void main() {
  vec3 g = normalize(vGlobe);
  vec3 q = g * ${RADIUS.toFixed(1)};
  Cap cap = capAt(g);
  float in_ = cap.kind < 0 ? 0.0 : 1.0 - smoothstep(0.7, 1.0, cap.t);
  vec3 bent = q + 0.5 * vec3(wave(q * 0.9), wave(q * 0.9 + 31.0), wave(q * 0.9 + 67.0)) + 0.12 * vec3(wave(q * 3.1), wave(q * 3.1 + 31.0), wave(q * 3.1 + 67.0));
  // Blood: wide patches, the marbled net that a newborn has when it is cool, and grains of it.
  float patches = clouds(q * 0.28 + 4.0, 4);
  vec3 net = points(bent * 0.95);
  float marble = 1.0 - smoothstep(0.02, 0.42, net.y - net.x);
  float where_ = smoothstep(-0.25, 0.4, wave(q * 0.22 + 12.0));
  float grains = clouds(q * 5.0, 3);
  float blood = 0.5 + uMottle * (0.30 * patches + 0.16 * (marble - 0.3) * where_) + 0.055 * grains;
  vec3 spot = points(q * 1.9 + 70.0);
  blood += 0.30 * (1.0 - uCalm) * step(0.86, spot.z) * exp(-square(spot.x / 0.11));
  // Where the skin is opened, closed or lifted, it is a little sore.
  // In blotches, with pale skin between them, and grainy: never an even blush.
  float sore = smoothstep(-0.18, 0.42, clouds(q * 1.5 + 9.0, 4)) * (0.7 + 1.1 * smoothstep(0.0, 0.5, clouds(q * 6.0 + 2.0, 3)));
  blood += in_ * (cap.kind == 2 ? 0.20 : cap.kind == 1 ? 0.14 : 0.15) * sore * (1.0 - (cap.kind == 0 ? 0.3 : 0.9) * uCalm);
  blood += 0.07 * vRim;
  // Pigment: slow, and in fine freckles.
  float pigment = 0.5 + 0.12 * clouds(q * 0.4 + 40.0, 4) + 0.035 * clouds(q * 9.0, 2);
  vec3 freckle = points(q * 2.6 + 33.0);
  pigment += 0.075 * step(0.7, freckle.z) * (1.0 - smoothstep(0.05, 0.17, freckle.x));
  float wander = wave(q * 3.0) + 0.5 * wave(q * 8.0);
  vec4 scar = scarAt(g, wander);
  blood += scar.x * mix(0.35, -0.10, smoothstep(0.1, 0.8, scar.w)) + 0.10 * gScarPull * (1.0 - scar.x) * (0.5 + wave(q * 2.0)) + (scar.y * 0.16 + scar.z * 0.20) * (1.0 - 0.5 * scar.w);
  pigment -= 0.09 * scar.x * scar.w;
  float thread = scar.y * (1.0 - smoothstep(0.15, 0.35, scar.w));
  pigment = max(pigment, thread);
  vec2 mole = moleAt(g, wander);
  pigment = mix(pigment, 0.775 + 0.10 * wave(vRest * 11.0) + 0.05 * wave(vRest * 27.0), mole.x);
  float settle = 0.5 + 0.55 * clouds(q * 0.55 + 21.0, 5) + 0.10 * wave(q * 26.0) + 0.2 * scar.x;
  oFlesh = clamp(vec4(blood, pigment, 0.0, settle), 0.0, 1.0);
}`;

const DRAWN = `${ON_CUBE}
in vec3 dir; in float side; in vec4 own;
out float vSide; out vec4 vOwn; out vec3 vGlobe;
void main() { vSide = side; vOwn = own; vGlobe = dir; gl_Position = onCube(dir); }`;
/** own: how deep, how red, how much of it comes through the skin, − */
const VESSEL = `${NOISE_GLSL}
in float vSide; in vec4 vOwn; in vec3 vGlobe; out vec4 oFlesh;
void main() {
  float k = (exp(-vSide * vSide * mix(3.2, 2.4, vOwn.x)) - 0.04) * (1.0 - smoothstep(0.75, 1.0, abs(vSide)));
  float comes = 0.72 + 0.5 * wave(vGlobe * 9.0);
  oFlesh = vOwn.y > 0.0 ? vec4(0.5 + 0.34 * vOwn.y * max(0.0, k), 0.0, 0.0, 0.0) : vec4(0.0, 0.0, max(0.0, k) * comes * vOwn.z * mix(1.0, 0.9, vOwn.x), 0.0);
}`;
/** own: the ink, linear, and how much is left */
const PEN = `${NOISE_GLSL}
in float vSide; in vec4 vOwn; in vec3 vGlobe; out vec4 oInk;
void main() {
  vec3 q = normalize(vGlobe) * ${RADIUS.toFixed(1)};
  float worn = smoothstep(1.02 - vOwn.a, 1.32 - vOwn.a, 0.62 + 0.5 * clouds(q * 6.0, 3));
  float k = (1.0 - smoothstep(0.72, 1.0, abs(vSide) + 0.12 * wave(q * 24.0))) * (0.8 + 0.25 * wave(q * 13.0)) * worn;
  oInk = vec4(vOwn.rgb * k, k);
}`;

/** From one side: how far the nearest of him is. */
const LOOK = { vertexShader: 'uniform mat4 uFrom; void main() { gl_Position = uFrom * vec4(position, 1.0); }', fragmentShader: 'out vec4 o; void main() { o = vec4(gl_FragCoord.z); }' };
const SEEN = {
  vertexShader: `uniform mat4 uFrom; uniform vec3 uTo; uniform ivec2 uSize; uniform sampler2D uNearest; out vec4 vSeen;
  void main() {
    ivec2 at = ivec2(gl_VertexID % uSize.x, gl_VertexID / uSize.x);
    gl_Position = vec4((vec2(at) + 0.5) / vec2(uSize) * 2.0 - 1.0, 0.0, 1.0);
    gl_PointSize = 1.0;
    vec4 p = uFrom * vec4(position + normal * 0.07, 1.0);
    vec2 u = p.xy * 0.5 + 0.5;
    float free_ = 0.0;
    for (int i = 0; i < 4; i++) free_ += step(p.z * 0.5 + 0.5 - 0.0012, texture(uNearest, u + (vec2(i & 1, i >> 1) - 0.5) * 0.004).r) * 0.25;
    float k = max(0.0, dot(normal, uTo)) * free_;
    vSeen = vec4(uTo * k, k);
  }`,
  fragmentShader: 'in vec4 vSeen; out vec4 o; void main() { o = vSeen; }',
};

/** The square on a side of the cube that holds these spots of the globe ([{ dir, angle }]) → [x, y, wide, high] in pixels of `size`, or null: none of them is on it. */
function squareOf(side, spots, size) {
  let [x0, y0, x1, y1] = [1, 1, -1, -1];
  for (const { dir, angle } of spots) {
    const { east, north } = frameAt(dir);
    const box = [9, 9, -9, -9];
    for (let i = 0; i < 24; i++) {
      const [c, s] = [Math.cos((i / 12) * Math.PI) * Math.sin(angle), Math.sin((i / 12) * Math.PI) * Math.sin(angle)];
      const [x, y, z] = dir.map((v, a) => v * Math.cos(angle) + east[a] * c + north[a] * s);
      // As onCube() has it.
      const [u, v, w] = [[-z, -y, x], [z, -y, -x], [x, z, y], [x, -z, -y], [x, -y, z], [-x, -y, -z]][side];
      if (w < 0.05) continue;
      [box[0], box[1], box[2], box[3]] = [Math.min(box[0], u / w), Math.min(box[1], v / w), Math.max(box[2], u / w), Math.max(box[3], v / w)];
    }
    if (box[0] >= 1 || box[1] >= 1 || box[2] <= -1 || box[3] <= -1) continue;
    [x0, y0, x1, y1] = [Math.min(x0, box[0]), Math.min(y0, box[1]), Math.max(x1, box[2]), Math.max(y1, box[3])];
  }
  const [left, low, right, high] = [x0, y0, x1, y1].map((v, i) => Math.min(size, Math.max(0, Math.round((v * 0.5 + 0.5) * size) + (i < 2 ? -2 : 2))));
  return x1 > x0 && y1 > y0 && right > left && high > low ? [left, low, right - left, high - low] : null;
}

/** The same in pieces of so many pixels at most: he goes on following a hand meanwhile. */
const PIECE = 160000;
function stripsOf(square) {
  if (!square) return [];
  const [x, y, wide, high] = square;
  const n = Math.ceil((wide * high) / PIECE);
  const row = (i) => Math.round((i * high) / n);
  return Array.from({ length: n }, (_, i) => [x, y + row(i), wide, row(i + 1) - row(i)]).filter(([, , , high]) => high > 0);
}

/** The materials of the bakes before this one: renderer → Map(shader → material). */
const last = new WeakMap();

/** geometry: of the skin, with all its attributes. size: of one side of a cube, pixels. → { relief, flesh, marks, sky, run(renderer), again(), isDone, dispose() }
 * again(body): his flesh is another one, on the same spots: all of it is made once more, a few pieces at each `run(renderer, pieces)`, the maps where they are and `sky` in another
 * texture, when `isDone`. again(body, 'maps', spots): those maps only at these spots of the globe, [{ dir, angle }], which is a few pieces: for a part that is moved along. */
export function createBake({ geometry, body, size }) {
  const { seed } = body.recipe;
  let { surface = {} } = body.recipe;
  const cube = (n, more = {}) => new THREE.WebGLCubeRenderTarget(n, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...more });
  const inkedOf = () => (surface.marks ?? []).filter(({ line, left = 1 }) => line && left > 0);
  const relief = cube(size);
  const flesh = cube(size);
  const marks = inkedOf().length ? cube(Math.min(size, 1024)) : null;
  for (const one of [relief, flesh, marks]) if (one) one.texture.anisotropy = 4;
  const count = geometry.attributes.position.count;
  const skies = [];
  const skyAt = (i) => (skies[i] ??= new THREE.WebGLRenderTarget(SKY_WIDE, Math.ceil(count / SKY_WIDE), { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }));
  /** The one that was made last. */
  let sky = skyAt(0);
  // The spots alone, without the triangles. It has the skin's own lists: so it goes with it, not before.
  const cloud = new THREE.BufferGeometry();
  for (const key of ['position', 'normal']) cloud.setAttribute(key, geometry.attributes[key]);

  const three = (v) => new THREE.Vector3(...v);
  const filled = (n, list, none) => Array.from({ length: n }, (_, i) => list[i] ?? none.clone());
  function placesOf() {
    const kinds = { hole: 0, lids: 1, collar: 2 };
    const caps = body.caps.slice(0, CAPS);
    const scars = body.parts.filter(({ kind }) => kind === 'scar' && !body.inside).slice(0, SCARS).map((part) => ({ ...part, dir: dirOf(part.at), ...frameAt(dirOf(part.at), part.turn) }));
    const moles = body.inside ? [] : (surface.moles ?? []).slice(0, MOLES);
    const [v3, v4] = [new THREE.Vector3(), new THREE.Vector4()];
    return {
      uSeed: { value: seed % 50000 },
      uMottle: { value: surface.mottle ?? 0 },
      uCalm: { value: body.inside ? 0 : surface.calm ?? 0 },
      uCaps: { value: caps.length },
      uCapDir: { value: filled(CAPS, caps.map((c) => new THREE.Vector4(...c.dir, kinds[c.type])), v4) },
      uCapEast: { value: filled(CAPS, caps.map((c) => three(c.east)), v3) },
      uCapNorth: { value: filled(CAPS, caps.map((c) => three(c.north)), v3) },
      uCapSize: { value: filled(CAPS, caps.map((c) => new THREE.Vector4(c.reach, c.open, c.size, 0)), v4) },
      uScars: { value: scars.length },
      uScarDir: { value: filled(SCARS, scars.map((s) => new THREE.Vector4(...s.dir, s.size)), v4) },
      uScarEast: { value: filled(SCARS, scars.map((s) => three(s.east)), v3) },
      uScarNorth: { value: filled(SCARS, scars.map((s) => three(s.north)), v3) },
      uScarOwn: { value: filled(SCARS, scars.map((s) => new THREE.Vector3(s.stitches ?? 0, s.age ?? 1, s.bend ?? 0)), v3) },
      uMoles: { value: moles.length },
      uMole: { value: filled(MOLES, moles.map(([az, el, r]) => new THREE.Vector4(...body.at([az, el]).position, r)), v4) },
    };
  }

  /** What there is to do, one picture into a map after the other. */
  function* work(renderer) {
    const own = [];
    try {
    const keep = (one) => (own.push(one), one);
    const uSide = { value: 0 };
    const flat = { glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, depthWrite: false };
    const places = placesOf();
    const material = (vertexShader, fragmentShader, uniforms, more = {}) => keep(new THREE.ShaderMaterial({ ...flat, vertexShader, fragmentShader, uniforms: { uSide, ...uniforms }, ...more }));
    const scene = new THREE.Scene();
    const camera = new THREE.Camera();
    const show = (list) => {
      scene.clear();
      for (const one of list) {
        one.frustumCulled = false;
        scene.add(one);
      }
    };
    /** Draws the list on all six sides, or on what is asked for of them; what makes it smaller comes last. */
    function* around(target, ...list) {
      const smaller = target.texture.generateMipmaps;
      list.forEach((one, i) => { one.renderOrder = i; });
      const pieces = at ? [0, 1, 2, 3, 4, 5].flatMap((side) => stripsOf(squareOf(side, at, target.width)).map((cut) => ({ side, cut }))) : [0, 1, 2, 3, 4, 5].map((side) => ({ side }));
      for (const [i, { side, cut }] of pieces.entries()) {
        show(list);
        uSide.value = side;
        target.scissorTest = Boolean(cut);
        if (cut) target.scissor.set(...cut);
        target.texture.generateMipmaps = smaller && i === pieces.length - 1;
        renderer.setRenderTarget(target, side);
        renderer.clear();
        renderer.render(scene, camera);
        target.texture.generateMipmaps = smaller;
        target.scissorTest = false;
        yield;
      }
    }
    const lines = (made, fragment, more) => {
      const one = keep(new THREE.BufferGeometry());
      for (const [key, n] of [['dir', 3], ['side', 1], ['own', 4]]) one.setAttribute(key, new THREE.BufferAttribute(made[key], n));
      one.setIndex(new THREE.BufferAttribute(made.index, 1));
      return new THREE.Mesh(one, material(DRAWN, fragment, { uSeed: places.uSeed }, { transparent: true, blending: THREE.CustomBlending, ...more }));
    };

    const most = { blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };
    yield* around(flesh, new THREE.Mesh(geometry, material(OVER_GLOBE, FLESH, places)), lines(vessels(body), VESSEL, most));
    if (part === 'flesh') return;
    const height = at && high ? high : cube(size, { type: THREE.HalfFloatType, format: THREE.RedFormat, generateMipmaps: false, minFilter: THREE.LinearFilter });
    // While a part is moved along it is asked for with each picture.
    if (at) high = height;
    else keep(height);
    yield* around(height, new THREE.Mesh(geometry, material(OVER_GLOBE, HEIGHT, places)));
    yield* around(relief, new THREE.Mesh(geometry, material(OVER_GLOBE, RELIEF, { uHeight: { value: height.texture }, uStep: { value: 2 / size } })));
    if (marks) yield* around(marks, ...inkedOf().map((mark) => lines(strips([{ points: penned(mark) }], () => [...new THREE.Color(mark.ink ?? '#000000').toArray(), mark.left ?? 1]), PEN, { blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })));

    if (part === 'maps') return;

    // From many sides, all round: which spots are seen from there.
    const nearest = keep(new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
    const into = skyAt(begun && sky === skies[0] ? 1 : 0);
    const uFrom = { value: new THREE.Matrix4() };
    const uTo = { value: new THREE.Vector3() };
    const him = new THREE.Mesh(geometry, keep(new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { uFrom }, ...LOOK })));
    const spots = new THREE.Points(cloud, material(SEEN.vertexShader, SEEN.fragmentShader, { uFrom, uTo, uSize: { value: [into.width, into.height] }, uNearest: { value: nearest.texture } }, { transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }));
    renderer.setRenderTarget(into);
    renderer.clear();
    const { least, most: top } = body.box;
    const middle = three(least).add(three(top)).multiplyScalar(0.5);
    const wide = three(top).sub(three(least)).length() / 2 + 0.3;
    const eye = new THREE.OrthographicCamera(-wide, wide, wide, -wide, 1, 1 + 2 * wide);
    for (let i = 0; i < SIDES; i++) {
      const y = 1 - (2 * i + 1) / SIDES;
      const a = i * 2.399963;
      uTo.value.set(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y));
      eye.position.copy(middle).addScaledVector(uTo.value, 1 + wide);
      eye.up.set(0, 0, 1);
      eye.lookAt(middle);
      eye.updateMatrixWorld();
      uFrom.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);
      show([him]);
      renderer.setRenderTarget(nearest);
      renderer.setClearColor(0xffffff, 1);
      renderer.clear();
      renderer.render(scene, camera);
      show([spots]);
      renderer.setClearColor(0x000000, 0);
      renderer.setRenderTarget(into);
      renderer.render(scene, camera);
      if (i % 4 === 3) yield;
    }
    sky = into;
    } finally {
    // Its shaders stay on the card for the next one that is made in this picture: else they were made again each time, which takes longer than all the rest.
    if (!last.has(renderer)) last.set(renderer, new Map());
    for (const one of own) {
      if (one.isMaterial) {
        last.get(renderer).get(one.fragmentShader)?.dispose();
        last.get(renderer).set(one.fragmentShader, one);
      } else one.dispose();
    }
    }
  }

  /** What is still to be done, and whether anything ever was. */
  let [task, begun, isWanted, part] = [null, false, true, null];
  /** Where on the globe, when it is not everywhere; and the heights that were made for that. */
  let [at, high] = [null, null];
  /** pieces: so many of them now; what is not done goes on with the next picture. */
  function run(renderer, pieces = Infinity) {
    if (!isWanted) return;
    task ??= work(renderer);
    const before = { target: renderer.getRenderTarget(), side: renderer.getActiveCubeFace(), level: renderer.getActiveMipmapLevel(), auto: renderer.autoClear, colour: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha() };
    renderer.autoClear = false;
    renderer.setClearColor(0x000000, 0);
    for (let i = 0; isWanted && i < (begun ? pieces : Infinity); i++) isWanted = !task.next().done;
    begun = true;
    if (!isWanted) task = null;
    renderer.setClearColor(before.colour, before.alpha);
    renderer.autoClear = before.auto;
    renderer.setRenderTarget(before.target, before.side, before.level);
  }

  return {
    relief: relief.texture, flesh: flesh.texture, marks: marks?.texture ?? null, run,
    get sky() { return sky.texture; },
    get isMaps() { return isWanted && part !== null; },
    get isDone() { return !isWanted; },
    /** Without a body: what is being made is given up. only: 'flesh', what colours his skin and nothing else; 'maps': without the sky. */
    again(to, only = null, spots = null) {
      task?.return();
      task = null;
      isWanted = Boolean(to);
      part = only;
      at = spots;
      if (to && !at) high = void high?.dispose();
      if (to) ({ surface = {} } = (body = to).recipe);
    },
    dispose: () => [{ dispose: () => task?.return() }, relief, flesh, marks, ...skies, cloud, high].forEach((one) => one?.dispose()),
  };
}
/** What `sky` adds up to for a spot that sees everything: the sum of its cosines. */
export const SKY_ALL = SIDES / 4;
