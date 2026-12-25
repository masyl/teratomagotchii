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
/** x the line of the scar, y the marks that its stitches left, z the holes of the thread, w how old, 0 … 1. */
vec4 scarAt(vec3 g, float wander) {
  vec4 all = vec4(0.0);
  for (int i = 0; i < uScars; i++) {
    if (dot(g, uScarDir[i].xyz) < 0.3) continue;
    float half_ = uScarDir[i].w;
    vec2 q = ${RADIUS.toFixed(1)} * vec2(dot(g, uScarEast[i]), dot(g, uScarNorth[i]));
    float x = q.x / half_;
    float y = q.y - uScarOwn[i].z * half_ * (x * x - 0.4) - wander * 0.05;
    float along = 1.0 - smoothstep(0.86, 1.0, abs(x));
    float wide = 0.075 + 0.035 * wander;
    float line = exp(-square(y / wide)) * along;
    float n = uScarOwn[i].x;
    float s = (x * 0.5 + 0.5) * n;
    float at = (floor(s) + 0.5 + 0.22 * sin(floor(s) * 5.1)) / max(n, 1.0) * 2.0 - 1.0;
    float reach = 0.24 + 0.07 * sin(floor(s) * 3.7);
    float dx = (x - at) * half_ - y * 0.12 * sin(floor(s) * 2.3);
    float tie = n > 0.5 ? exp(-square(dx / 0.022)) * (1.0 - smoothstep(reach - 0.03, reach + 0.02, abs(y))) : 0.0;
    float hole = n > 0.5 ? exp(-(dx * dx + square(abs(y) - reach)) / 0.0011) : 0.0;
    all = max(all, vec4(line, tie, hole, uScarOwn[i].y * step(0.001, line + tie + hole)));
  }
  return all;
}
/** x how much of a mole, y how high in it. */
vec2 moleAt(vec3 g, float wander) {
  vec2 all = vec2(0.0);
  for (int i = 0; i < uMoles; i++) {
    float r = ${RADIUS.toFixed(1)} * length(g - uMole[i].xyz) / uMole[i].w;
    if (r < 2.0) all = max(all, vec2(1.0 - smoothstep(0.72, 1.12, r + 0.22 * wander), max(0.0, 1.0 - r * r * 0.8)));
  }
  return all;
}
`;

/** How high the skin stands, cm, over the smooth shape of the mesh. `q`: cm. */
const HEIGHT = `${NOISE_GLSL}${PLACES}
out vec4 oHeight;
float outer(vec3 q) {
  // The fat right under it lies in soft pads.
  float h = 0.011 * wave(q * 1.15) + 0.006 * wave(q * 2.7);
  vec3 bent = q + 0.05 * vec3(wave(q * 4.0), wave(q * 4.0 + 31.0), wave(q * 4.0 + 67.0));
  // Fine lines that cross each other and leave small fields between them; and smaller ones in those.
  vec3 a = points(bent * 11.0);
  vec3 b = points(bent * 25.0 + 9.0);
  float strong = 0.65 + 0.5 * wave(q * 0.9 + 5.0);
  h -= 0.0020 * strong * (1.0 - smoothstep(0.0, 0.22, a.y - a.x));
  h -= 0.0011 * strong * (1.0 - smoothstep(0.0, 0.3, b.y - b.x));
  h += 0.0012 * wave(q * 17.0) + 0.0007 * wave(q * 41.0);
  // Pores: each of another width, some of them closed.
  vec3 p = points(q * 7.5 + 50.0);
  float wide = 0.06 + 0.13 * p.z * p.z;
  h -= 0.0075 * (0.25 + 0.75 * p.z) * (1.0 - smoothstep(0.0, wide, p.x));
  h += 0.0016 * exp(-square((p.x - wide * 1.5) / 0.09));
  // Goose-flesh in patches, and a few small white grains under the skin.
  float cold = smoothstep(0.12, 0.42, wave(q * 0.32 + 3.0));
  vec3 e = points(q * 3.3 + 20.0);
  h += 0.0058 * cold * (0.4 + 0.6 * e.z) * exp(-square(e.x / 0.27));
  vec3 m = points(q * 1.3 + 90.0);
  h += 0.009 * step(0.72, m.z) * exp(-square(m.x / 0.075));
  return h;
}
float lining(vec3 q) {
  vec3 bent = q + 0.5 * vec3(wave(q * 0.6), wave(q * 0.6 + 31.0), wave(q * 0.6 + 67.0));
  // Soft swells, and between them a few long folds.
  float fold = exp(-square(wave(bent * vec3(0.35, 0.7, 0.35)) / 0.10)) * smoothstep(-0.05, 0.3, wave(q * 0.5 + 77.0));
  float h = -0.04 * fold + 0.05 * wave(bent * 0.8) + 0.010 * wave(bent * 2.2);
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
      float turn = cap.t * 34.0 + 2.2 * wave(vec3(cap.round * 2.2, 3.0));
      h -= 0.0065 * edge * pow(0.5 + 0.5 * sin(turn), 5.0) * (0.5 + 0.8 * wave(vec3(cap.round * 3.0, cap.t * 4.0)) + 0.4);
    }
  }
  h -= 0.012 * vRim * (1.0 - smoothstep(0.3, 0.71, vRim)) * (cap.kind == 2 ? 0.0 : 1.0);
  float wander = wave(q * 3.0) + 0.5 * wave(q * 8.0);
  vec4 scar = scarAt(g, wander);
  float shine = scar.x;
  h = mix(h, h * 0.35, shine);
  h += scar.x * (0.010 * wave(q * 7.0) + mix(0.022, -0.020, scar.w)) - 0.012 * scar.z - 0.004 * scar.y;
  vec2 mole = moleAt(g, wander);
  h += 0.024 * sqrt(mole.y) * mole.x * (1.0 + 0.4 * wave(q * 22.0));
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
  blood += in_ * (cap.kind == 2 ? 0.17 : cap.kind == 1 ? 0.10 : 0.12) * (0.8 + 0.8 * wave(q * 2.0)) * (1.0 - (cap.kind == 0 ? 0.3 : 0.9) * uCalm);
  blood += 0.10 * vRim;
  // Pigment: slow, and in fine freckles.
  float pigment = 0.5 + 0.12 * clouds(q * 0.4 + 40.0, 4) + 0.035 * clouds(q * 9.0, 2);
  vec3 freckle = points(q * 2.6 + 33.0);
  pigment += 0.075 * step(0.7, freckle.z) * (1.0 - smoothstep(0.05, 0.17, freckle.x));
  float wander = wave(q * 3.0) + 0.5 * wave(q * 8.0);
  vec4 scar = scarAt(g, wander);
  blood += scar.x * mix(0.35, -0.14, smoothstep(0.1, 0.8, scar.w)) + 0.16 * smoothstep(0.03, 0.25, scar.x) * (1.0 - smoothstep(0.25, 0.6, scar.x)) + (scar.y * 0.16 + scar.z * 0.26) * (1.0 - 0.5 * scar.w);
  pigment -= 0.12 * scar.x * scar.w;
  float thread = scar.y * (1.0 - smoothstep(0.15, 0.35, scar.w));
  pigment = max(pigment, thread);
  vec2 mole = moleAt(g, wander);
  pigment = mix(pigment, 0.86 + 0.12 * wave(q * 9.0), mole.x);
  float settle = 0.5 + 0.55 * clouds(q * 0.55 + 21.0, 5) + 0.10 * wave(q * 26.0);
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

/** geometry: of the skin, with all its attributes. size: of one side of a cube, pixels. → { relief, flesh, marks, sky, run(renderer), dispose() } */
export function createBake({ geometry, body, size }) {
  const { surface = {}, seed } = body.recipe;
  const cube = (n, more = {}) => new THREE.WebGLCubeRenderTarget(n, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...more });
  const inked = (surface.marks ?? []).filter(({ line, left = 1 }) => line && left > 0);
  const relief = cube(size);
  const flesh = cube(size);
  const marks = inked.length ? cube(Math.min(size, 1024)) : null;
  for (const one of [relief, flesh, marks]) if (one) one.texture.anisotropy = 4;
  const count = geometry.attributes.position.count;
  const sky = new THREE.WebGLRenderTarget(SKY_WIDE, Math.ceil(count / SKY_WIDE), { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  // The spots alone, without the triangles. It has the skin's own lists: so it goes with it, not before.
  const cloud = new THREE.BufferGeometry();
  for (const key of ['position', 'normal']) cloud.setAttribute(key, geometry.attributes[key]);
  let done = false;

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
      uMole: { value: filled(MOLES, moles.map(([az, el, r]) => new THREE.Vector4(...dirOf([az, el]), r)), v4) },
    };
  }

  function run(renderer) {
    if (done) return;
    done = true;
    const own = [];
    const keep = (one) => (own.push(one), one);
    const uSide = { value: 0 };
    const flat = { glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, depthWrite: false };
    const places = placesOf();
    const material = (vertexShader, fragmentShader, uniforms, more = {}) => keep(new THREE.ShaderMaterial({ ...flat, vertexShader, fragmentShader, uniforms: { uSide, ...uniforms }, ...more }));
    const scene = new THREE.Scene();
    const camera = new THREE.Camera();
    const before = { target: renderer.getRenderTarget(), side: renderer.getActiveCubeFace(), level: renderer.getActiveMipmapLevel(), auto: renderer.autoClear, colour: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha() };
    renderer.autoClear = false;
    renderer.setClearColor(0x000000, 0);
    const show = (list) => {
      scene.clear();
      for (const one of list) {
        one.frustumCulled = false;
        scene.add(one);
      }
    };
    /** Draws the list on all six sides; what makes it smaller comes last. */
    const around = (target, ...list) => {
      const smaller = target.texture.generateMipmaps;
      list.forEach((one, i) => { one.renderOrder = i; });
      show(list);
      for (let side = 0; side < 6; side++) {
        uSide.value = side;
        target.texture.generateMipmaps = smaller && side === 5;
        renderer.setRenderTarget(target, side);
        renderer.clear();
        renderer.render(scene, camera);
      }
      target.texture.generateMipmaps = smaller;
    };
    const lines = (list, numbers, fragment, more) => {
      const made = strips(list, numbers);
      const one = keep(new THREE.BufferGeometry());
      for (const [key, n] of [['dir', 3], ['side', 1], ['own', 4]]) one.setAttribute(key, new THREE.BufferAttribute(made[key], n));
      one.setIndex(new THREE.BufferAttribute(made.index, 1));
      return new THREE.Mesh(one, material(DRAWN, fragment, { uSeed: places.uSeed }, { transparent: true, blending: THREE.CustomBlending, ...more }));
    };

    const height = keep(cube(size, { type: THREE.HalfFloatType, format: THREE.RedFormat, generateMipmaps: false, minFilter: THREE.LinearFilter }));
    around(height, new THREE.Mesh(geometry, material(OVER_GLOBE, HEIGHT, places)));
    around(relief, new THREE.Mesh(geometry, material(OVER_GLOBE, RELIEF, { uHeight: { value: height.texture }, uStep: { value: 2 / size } })));
    const most = { blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };
    around(flesh, new THREE.Mesh(geometry, material(OVER_GLOBE, FLESH, places)), lines(vessels(body), ({ deep, red }, wide) => [deep, red, red ? 1 : Math.min(1, wide / 0.07) ** 1.5, 0], VESSEL, most));
    if (marks) around(marks, ...inked.map((mark) => lines([{ points: penned(mark) }], () => [...new THREE.Color(mark.ink ?? '#000000').toArray(), mark.left ?? 1], PEN, { blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })));

    // From many sides, all round: which spots are seen from there.
    const nearest = keep(new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
    const uFrom = { value: new THREE.Matrix4() };
    const uTo = { value: new THREE.Vector3() };
    const him = new THREE.Mesh(geometry, keep(new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { uFrom }, ...LOOK })));
    const spots = new THREE.Points(cloud, material(SEEN.vertexShader, SEEN.fragmentShader, { uFrom, uTo, uSize: { value: [sky.width, sky.height] }, uNearest: { value: nearest.texture } }, { transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }));
    renderer.setRenderTarget(sky);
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
      renderer.setRenderTarget(sky);
      renderer.render(scene, camera);
    }
    scene.clear();
    renderer.setClearColor(before.colour, before.alpha);
    renderer.autoClear = before.auto;
    renderer.setRenderTarget(before.target, before.side, before.level);
    for (const one of own) one.dispose();
  }

  return {
    relief: relief.texture, flesh: flesh.texture, marks: marks?.texture ?? null, sky: sky.texture, run,
    dispose: () => [relief, flesh, marks, sky, cloud].forEach((one) => one?.dispose()),
  };
}
/** What `sky` adds up to for a spot that sees everything: the sum of its cosines. */
export const SKY_ALL = SIDES / 4;
