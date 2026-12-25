import * as THREE from 'three';
import { pass } from './gpu.js';
import { KEYS, LIGHT_READ, LIGHT_UNIFORMS, SIGHT_GLSL, MAP_UNIFORMS, STRAIGHT_GLSL, SURFACE_GLSL } from './light.glsl.js';
import { NOISE_GLSL } from './noise.glsl.js';

/**
 * The materials of the room (docs/REALROOM.md part 5): one shader, and a list of what things are made of. Every shape gives `uv` in cm; the tiles know their size,
 * so a thread is as thick on a towel as on a curtain.
 */

/** The two things a fragment shader of the picture writes (docs/BODY.md 8.3): nothing of the room lives, so all of it is in the second. */
export const OUT_GLSL = 'layout(location = 0) out vec4 oLight;\nlayout(location = 1) out vec4 oShine;\n';

const VERTEX = /* glsl */ `
in float edge;            // a shape without it: 0
uniform float uEdges;
out vec3 vPoint; out vec3 vNormal; out vec2 vUv; out vec3 vLocal; out float vEdge; out float vAway;
#ifdef FIBRES
in vec3 skin;             // which way the skin looks there
in vec2 root;             // uv where it grows, so that a print goes on through it
uniform vec4 uFibre;      // length, half its width, how much it bends, how dark its root is
uniform float uPixel;     // cm that a spot of the picture is wide, at 1 cm
out float vCover; out float vAlong; out vec3 vRoot; out vec3 vLean;
#endif
uniform float uUnderWater; // what lies under this height (world y) is seen higher than it is; −1e4: no water
//BEFORE
void main() {
  mat4 at = modelMatrix;
#ifdef USE_INSTANCING
  at = at * instanceMatrix;
#endif
  vec3 here = position, out_ = normal;
  vEdge = edge * uEdges;
#ifdef FIBRES
  // A hair: position.y runs along it, position.x is ±1. Its y axis is the way it stands, its x axis the way it bends.
  float t = position.y;
  vec3 a = (at * vec4(uFibre.z * t * t, t * uFibre.x, 0.0, 1.0)).xyz;
  vec3 way = mat3(at) * vec3(2.0 * uFibre.z * t, uFibre.x, 0.0);
  float far = distance(cameraPosition, a);
  float half_ = uFibre.y * (1.0 - 0.75 * t);
  float shown = max(half_, 0.55 * far * uPixel);
  vCover = clamp(half_ / shown, 0.0, 1.0);
  vAlong = t;
  a += normalize(cross(way, cameraPosition - a)) * position.x * shown;
  vec4 p = vec4(a, 1.0);
  // The veil knows the skin it grows on, not the hair.
  vec4 foot = viewMatrix * at * vec4(0.0, 0.0, 0.0, 1.0);
  float footFar = -foot.z;
  foot = projectionMatrix * foot;
  vRoot = vec3(foot.xy / foot.w * 0.5 + 0.5, footFar);
  out_ = vec3(0.0);
#else
  //SHAPE
  vec4 p = at * vec4(here, 1.0);
#endif
  if (p.y < uUnderWater) p.y = uUnderWater - (uUnderWater - p.y) * 0.72;
  vPoint = p.xyz;
#ifdef FIBRES
  vNormal = mat3(modelMatrix) * skin; vLean = normalize(way);
#else
  vNormal = mat3(at) * out_;
#endif
#ifdef FIBRES
  vUv = root; vLocal = vec3(0.0);
#else
  vUv = uv; vLocal = here;
#endif
  vec4 seen = viewMatrix * p;
  vAway = -seen.z;
  gl_Position = projectionMatrix * seen;
}`;

const HEAD = /* glsl */ `
${LIGHT_UNIFORMS}
${SIGHT_GLSL}
${OUT_GLSL}
${NOISE_GLSL}
in vec3 vPoint; in vec3 vNormal; in vec2 vUv; in vec3 vLocal; in float vEdge; in float vAway;
#ifdef FIBRES
in float vCover; in float vAlong; in vec3 vRoot; in vec3 vLean; uniform vec4 uFibre;
#endif
uniform sampler2D uTint; uniform sampler2D uForm; uniform vec2 uTile; uniform sampler2D uClouds;
uniform vec3 uColour, uUnder, uFuzz, uThrough, uGlow;
uniform vec4 uLook;     // rough: times, plus; shine; metal
uniform vec4 uMore;     // bumps: times; coat; its rough; soft
uniform vec4 uAge;      // worn edges, dust, grime, yellowing: 0..1
uniform vec4 uWet;      // wet all over, 0..1; how far up it is wet (world y, cm), over how many cm; how much it drinks
uniform vec2 uShift;
uniform float uEdges, uGrain; // whether the shape knows its edges; whether it is wood
`;

const READ = /* glsl */ `
${LIGHT_READ}
#ifdef STRAIGHT
${MAP_UNIFORMS}
${STRAIGHT_GLSL}
vec4 veil(float away) {
#ifdef FIBRES
  vec3 n = normalize(vNormal);
#else
  vec3 n = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
#endif
  return keysOpen(vPoint, n);
}
#endif
${SURFACE_GLSL}
/** Slow light and dark over a whole thing, so that no two spots of a tile look the same. */
vec4 clouds(vec2 cm, float size) { return texture(uClouds, cm / size); }
struct Spot { vec3 p; vec3 local; vec2 cm; float edge; vec4 cloud; vec4 fine; vec4 form; };
`;
const BODY = /* glsl */ `
//OWN
void main() {
  if (isInTheWay(vPoint)) discard;
  Spot at;
  at.p = vPoint; at.local = vLocal; at.cm = vUv + uShift; at.edge = vEdge;
  //POINT
  vec2 uv = at.cm / uTile;
  vec4 tint = texture(uTint, uv);
  at.form = texture(uForm, uv);
  at.cloud = clouds(at.cm + vLocal.yy * 0.37, 61.0);
  at.fine = clouds(at.cm + vLocal.yy * 0.21, 7.3);
  Surf s;
  vec3 flat_ = normalize(vNormal);
#ifndef FIBRES
  flat_ *= gl_FrontFacing ? 1.0 : -1.0;
#endif
  s.flat_ = flat_;
  s.tint = tint.rgb * uColour;
  s.rough = clamp(tint.a * uLook.x + uLook.y + 0.10 * (at.cloud.r - 0.5), 0.03, 1.0);
  s.shine = uLook.z; s.metal = uLook.w; s.deep = at.form.b;
  s.coat = uMore.y; s.coatRough = uMore.z; s.soft = uMore.w;
  s.fuzz = uFuzz; s.through = uThrough; s.glow = uGlow;
  s.tint *= 0.94 + 0.12 * at.cloud.g;
  vec2 tilt = (at.form.rg * 2.0 - 1.0) * uMore.x;
  // Old plastic and paper turn yellow where the light got to them.
  s.tint *= mix(vec3(1.0), vec3(0.93, 0.78, 0.50), uAge.w * (0.45 + 0.55 * at.cloud.b) * (0.7 + 0.3 * flat_.y));
  // What is on top wears off where a thing is touched: at its edges, in patches.
  float bare = 0.0; // a thing may ask for it in its surface
  if (uEdges > 0.5) {
    vec4 where = clouds(at.cm * vec2(1.0, 0.83) + vLocal.zx * 0.43, 23.7);
    float worn = uAge.x * (0.25 + 1.15 * vEdge) - 0.30 - 0.30 * at.fine.r - 0.75 * (where.r - 0.22) - 0.12 * where.a;
    bare = smoothstep(0.0, 0.06, worn);
    float rim = smoothstep(-0.08, 0.0, worn) - bare;
    s.tint = mix(s.tint, uUnder * (0.75 + 0.5 * at.fine.g), bare);
    s.tint *= 1.0 - 0.28 * rim;
    s.rough = mix(s.rough, 0.62, bare); s.metal *= 1.0 - bare; s.coat *= 1.0 - bare;
  }
  // Hands leave grease, and dirt stays in the corners and pores.
  s.rough += uAge.z * 0.16 * (at.cloud.a - 0.35);
  s.tint *= 1.0 - uAge.z * (0.30 * (1.0 - at.form.b) + 0.22 * smoothstep(0.55, 0.85, at.cloud.b));
  // Dust lies on what looks up.
  float dust = uAge.y * smoothstep(0.35, 0.95, flat_.y) * (0.35 + 0.65 * at.fine.b) * (0.5 + 0.5 * at.cloud.a);
  s.tint = mix(s.tint, vec3(0.42, 0.39, 0.35), dust * 0.55);
  s.rough = mix(s.rough, 0.95, dust); s.coat *= 1.0 - 0.8 * dust; s.metal *= 1.0 - 0.7 * dust;
  float wet = max(uWet.x, 1.0 - smoothstep(0.0, max(uWet.z, 0.01), vPoint.y - uWet.y - 0.5 * uWet.z * (at.fine.r - 0.5)));
  // Close to: the fibres of the wood, finer than its picture.
  if (uGrain > 0.5) {
    vec4 fibre = clouds(at.cm * vec2(0.06, 1.0), 2.3), long_ = clouds(at.cm * vec2(0.03, 0.31) + 3.7, 2.9);
    float grain_ = (fibre.r + long_.g - 1.0) * smoothstep(90.0, 25.0, vAway);
    s.tint *= 1.0 + 0.34 * grain_; s.rough += 0.10 * grain_;
    tilt.y += 0.16 * (fibre.b - 0.5) * smoothstep(60.0, 20.0, vAway);
  }
  //SURFACE
  if (wet > 0.0) {
    // Water fills the pores: darker, deeper in colour, and with a skin of its own.
    s.tint = mix(s.tint, s.tint * s.tint * 0.5 + s.tint * 0.28, wet * uWet.w);
    s.rough = mix(s.rough, max(0.12, s.rough * 0.45), wet);
    s.fuzz *= 1.0 - 0.85 * wet;
    s.coat = max(s.coat, wet * 0.85); s.coatRough = mix(s.coatRough, 0.10, wet);
    tilt *= 1.0 - 0.45 * wet;
  }
  // From the slopes of the tile to a direction, by how the cm run over the surface.
  vec3 dx = dFdx(vPoint), dy = dFdy(vPoint);
  vec2 ux = dFdx(at.cm), uy = dFdy(at.cm);
  vec3 a = cross(dy, flat_), b = cross(flat_, dx);
  vec3 across = a * ux.x + b * uy.x, up = a * ux.y + b * uy.y;
  float size = inversesqrt(max(max(dot(across, across), dot(up, up)), 1e-20));
  s.n = normalize(flat_ * sqrt(max(0.05, 1.0 - dot(tilt, tilt))) * (gl_FrontFacing ? 1.0 : 1.0) + (across * tilt.x + up * tilt.y) * size);
  // Bumps finer than a spot of the picture make it duller instead of making it glitter.
  vec3 nx = dFdx(s.n), ny = dFdy(s.n);
  float rough2 = s.rough * s.rough;
  s.rough = sqrt(sqrt(clamp(rough2 * rough2 + min(0.6 * (dot(nx, nx) + dot(ny, ny)), 0.18), 0.0, 1.0)));
  float cover = 1.0;
#ifdef FIBRES
  s.n = normalize(flat_ + 0.7 * vLean); s.rough = 0.8; s.coat = 0.0;
  s.tint *= mix(1.0 - uFibre.w, 1.0, vAlong);
  s.deep = mix(1.0 - 0.7 * uFibre.w, 1.0, vAlong);
  cover = vCover;
#endif
#if defined(FIBRES) && !defined(STRAIGHT)
  vec4 seen = veilOf(vRoot.xy / uVeilSize.zw, vRoot.z);
#else
  vec4 seen = veil(vAway);
#endif
  vec3 light = surfaceLight(s, vPoint, seen);
  //LAST
#ifdef BLENDED
  oLight = vec4(0.0);
  oShine = vec4(light, cover);
#else
  oLight = vec4(0.0, 0.0, 0.0, cover < 1.0 ? cover : 0.0);
  oShine = vec4(light, 1.0);
#endif
#ifdef FIBRES
  oLight.a = cover;
#endif
}`;

/** What is seen through: a skin of glass. It covers what it throws back, and the dirt on it. */
const PANE = /* glsl */ `
//OWN
void main() {
  if (isInTheWay(vPoint)) discard;
  Spot at;
  at.p = vPoint; at.local = vLocal; at.cm = vUv + uShift; at.edge = vEdge; at.form = vec4(0.5, 0.5, 1.0, 0.0);
  at.cloud = clouds(at.cm + vLocal.yy * 0.37, 61.0);
  at.fine = clouds(at.cm + vLocal.yy * 0.21, 7.3);
  vec3 flat_ = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 v = normalize(cameraPosition - vPoint);
  // Old glass was drawn, not poured: what it shows swims.
  vec3 n = normalize(flat_ + uMore.x * 0.02 * (at.cloud.rgb - 0.5));
  float nv = clamp(dot(n, v), 0.02, 1.0);
  float f = 0.04 + 0.96 * pow(1.0 - nv, 5.0);
  if (uMore.y > 0.5) f = f * 2.0 / (1.0 + f);
  float dirt = clamp(uAge.y * 0.10 * at.fine.b + uAge.z * 0.35 * smoothstep(0.55, 0.9, at.cloud.a * 0.6 + at.fine.r * 0.5), 0.0, 1.0);
  vec3 tint = uColour;
  float cover = 0.0; vec3 light = vec3(0.0); float rough_ = uLook.y;
  //SURFACE
  light += f * roomMirror(vPoint, reflect(-v, n), rough_);
  light += dirt * vec3(0.5) * roomDiffuse(vPoint, flat_);
  vec4 seen = veil(vAway);
  for (int i = 0; i < ${KEYS}; i++) {
    if (uKeyColour[i].w < 0.5) continue;
    vec3 to; float wide;
    vec3 key = keyLight(i, vPoint, to, wide);
    float in_ = i == 0 ? seen.y : i == 1 ? seen.z : seen.w;
    light += key * in_ * ((0.04 + 0.96 * pow(1.0 - clamp(dot(v, normalize(v + to)), 0.0, 1.0), 5.0)) * glint(n, v, to, wide, max(rough_, 0.05), nv) + dirt * 0.5 * max(0.0, dot(flat_, to)));
  }
  // At its edge one looks through more of it.
  float thick = clamp(uLook.x * pow(1.0 - nv, 2.5), 0.0, 1.0);
  light += tint * thick * 0.35 * roomDiffuse(vPoint, flat_);
  cover = clamp(cover + f + dirt + thick, 0.0, 1.0);
  //LAST
  oLight = vec4(0.0);
  oShine = vec4(light, cover);
}`;

/** What shines by itself: a bulb, the inside of a lampshade. It is not in the cube: the lights are discs there. */
const GLOW = /* glsl */ `
//OWN
void main() {
  if (isInTheWay(vPoint)) discard;
  vec3 n = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0), v = normalize(cameraPosition - vPoint);
  float nv = clamp(dot(n, v), 0.0, 1.0);
  vec3 light = uGlow * mix(uLook.x, 1.0, nv) * (1.0 - uProbing);
  light += uColour * roomDiffuse(vPoint, n);
  light += (0.04 + 0.96 * pow(1.0 - nv, 5.0)) * roomMirror(vPoint, reflect(-v, n), 0.05);
  //SURFACE
  oLight = vec4(0.0); oShine = vec4(light, 1.0);
}`;

/** What throws light back and covers what lies behind, as body's `blendsOver`. */
export const BLENDS = {
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
};

/**
 * What a thing can be made of. tile: of TILES. colour, under (what shows where it is worn off): sRGB. rough: [times, plus]. bump: times. shine: 0.04 for most things.
 * age: [worn edges, dust, grime, yellowing]. drinks: how much darker water makes it. fuzz, through: times its colour. A sheet that lies on something: through 0.
 */
export const MADE_OF = {
  planks: { tile: 'planks', coat: 0.35, coatRough: 0.36, age: [0, 0.25, 0.5, 0], drinks: 0.9 },
  wood: { tile: 'wood', colour: '#9a6a45', coat: 0.35, coatRough: 0.34, age: [0.55, 0.3, 0.4, 0], under: '#c39a6b', drinks: 0.9 },
  boards: { tile: 'boards', coat: 0.3, coatRough: 0.42, age: [0, 0.5, 0.5, 0], drinks: 0.9 },
  paint: { tile: 'paint', colour: '#e2dbe2', shine: 0.045, age: [0.75, 0.4, 0.4, 0.12], under: '#a9834f', drinks: 0.1 },
  iron: { tile: 'paint', colour: '#3a3340', shine: 0.05, rough: [1, 0.12], age: [0.7, 0.4, 0.4, 0], under: '#6d5a50', drinks: 0.1 },
  wallpaper: { tile: 'wallpaper', raw: true, bump: 1, age: [0, 0, 0.2, 0], drinks: 0.8 },
  plaster: { tile: 'plaster', colour: '#d9d3dc', age: [0, 0, 0.3, 0.05], drinks: 0.8 },
  enamel: { tile: 'enamel', colour: '#e6e9ea', shine: 0.055, age: [0.62, 0.12, 0.35, 0], under: '#2a2430', edgeRough: 0.6, drinks: 0 },
  glaze: { tile: 'glaze', colour: '#4d74a8', shine: 0.055, age: [0.35, 0.1, 0.25, 0], under: '#c9a98a', drinks: 0 },
  steel: { tile: 'steel', colour: '#c9ccd0', metal: 1, bump: 1, age: [0, 0.08, 0.6, 0], drinks: 0 },
  brass: { tile: 'steel', colour: '#c79a4a', metal: 1, rough: [1, 0.12], age: [0, 0.25, 1, 0], drinks: 0 },
  plastic: { tile: 'plastic', colour: '#efe4c4', age: [0, 0.3, 0.6, 0.65], drinks: 0 },
  newPlastic: { tile: 'plastic', colour: '#7d559c', rough: [0.8, -0.04], age: [0, 0.12, 0.35, 0.05], drinks: 0 },
  rubber: { tile: 'rubber', colour: '#a5403c', soft: 0.05, age: [0, 0.35, 0.5, 0.1], drinks: 0.3 },
  paper: { tile: 'paper', colour: '#e8dfc6', through: 0.18, age: [0, 0.05, 0.2, 0.25], drinks: 0.9 },
  cardboard: { tile: 'cardboard', colour: '#b08b60', age: [0, 0.3, 0.5, 0], drinks: 1 },
  tape: { tile: 'plastic', colour: '#d9c48a', bump: 0.6, rough: [0.7, 0], through: 0.3, age: [0, 0.1, 0.8, 0.5], drinks: 0 },
  cotton: { tile: 'cotton', colour: '#cfc6d4', fuzz: 0.35, soft: 0.25, shine: 0.02, age: [0, 0.05, 0.3, 0.05], drinks: 1 },
  /** The patchwork of the bed: its colours are the tile's. */
  quilt: { tile: 'quilt', fuzz: 0.25, soft: 0.25, shine: 0.02, tint: [0.2, 0.26, 0.42], age: [0, 0.05, 0.3, 0.05], drinks: 1 },
  curtain: { tile: 'cotton', colour: '#4d7f83', fuzz: 0.3, soft: 0.3, shine: 0.02, through: 0.32, age: [0, 0.2, 0.3, 0.1], drinks: 1 },
  terry: { tile: 'terry', colour: '#e3cf9d', fuzz: 0.6, soft: 0.45, shine: 0.015, age: [0, 0, 0.25, 0.05], drinks: 1 },
  wool: { tile: 'wool', colour: '#8c3f4b', fuzz: 0.6, soft: 0.45, shine: 0.015, age: [0, 0.05, 0.3, 0], drinks: 1 },
  plush: { tile: 'terry', colour: '#b9a48c', fuzz: 0.9, soft: 0.6, shine: 0.015, age: [0, 0.05, 0.6, 0.1], drinks: 1 },
  leather: { tile: 'leather', scale: 0.42, bump: 0.4, colour: '#7a4a30', shine: 0.045, coat: 0.25, coatRough: 0.4, age: [0.55, 0.2, 0.6, 0], under: '#b98f68', drinks: 0.8 },
  foam: { tile: 'foam', colour: '#edc64a', soft: 0.5, shine: 0.02, fuzz: 0.25, through: 0.10, age: [0, 0, 0.25, 0.1], drinks: 0.9 },
  /** Old piano-white and tortoise bristles, cane, and what grows. */
  bristle: { tile: 'plastic', colour: '#cbb48a', soft: 0.3, through: 0.15, rough: [0.4, 0.2], age: [0, 0, 0, 0], drinks: 0.6 },
  cane: { tile: 'wood', scale: 0.32, colour: '#b98f58', bump: 0.7, coat: 0.15, coatRough: 0.4, soft: 0.1, age: [0, 0.3, 0.5, 0.2], drinks: 0.8 },
  leaf: { tile: 'paper', colour: '#4a6e3c', bump: 0.6, shine: 0.05, rough: [0.55, 0.05], through: 0.35, soft: 0.2, age: [0, 0.25, 0.1, 0], side: THREE.DoubleSide, drinks: 0.2 },
  soil: { tile: 'soil', bump: 1.4, age: [0, 0, 0, 0], drinks: 1 },
  /** Seen through; coat 1: one flat piece for a pane that has two sides; 0: a vessel, whose every side is a shape. rough: [how much its edge darkens, roughness]. */
  glass: { kind: 'pane', tile: null, colour: '#cfe0d8', coat: 1, rough: [0.3, 0.02], age: [0, 0.3, 0.3, 0] },
  /** The skin of water, and its colour by its depth: soft.js `water`. */
  water: {
    kind: 'pane', tile: null, colour: '#8fb0a8', rough: [0, 0.03], bump: 0, age: [0, 0.12, 0, 0], own: `
      uniform vec2 uDeep; uniform float uTime, uRipple;
      vec2 swell(vec2 q) { vec2 s = vec2(0.0); for (int i = 0; i < 5; i++) { float a = float(i) * 2.4 + 0.4, k = 1.3 + 0.7 * float(i); vec2 w = vec2(cos(a), sin(a)); s += w * cos(dot(q, w) * k + uTime * (1.6 + 0.5 * float(i))) / (1.0 + float(i) * 0.6); } return s; }`,
    surface: `
      vec2 lean = swell(vPoint.xz) * uRipple * 0.12;
      n = normalize(flat_ + vec3(-lean.x, 0.0, -lean.y)); nv = clamp(dot(n, v), 0.02, 1.0);
      f = 0.02 + 0.98 * pow(1.0 - nv, 5.0);
      float far = uDeep.x / max(0.35, sqrt(1.0 - (1.0 - nv * nv) / 1.77));
      float dim = 1.0 - exp(-far * uDeep.y);
      light += tint * dim * roomDiffuse(vPoint, vec3(0.0, 1.0, 0.0)); cover = dim;`,
  },
  /** Shines by itself; rough: [how bright its rim is]. */
  glow: { kind: 'glow', tile: null, colour: '#d8cfc0', rough: [0.8, 0] },
};

const linear = (colour) => new THREE.Color(colour ?? '#ffffff');

/**
 * → { make(name, more), clouds, dispose() }
 * make: name of MADE_OF, `more` in its place: all of the above, and
 *   own      GLSL before main: functions, uniforms. point: GLSL that moves `at` before the tile is read. surface: GLSL inside main that changes `s` (a Surf), `tilt` and `wet` from `at` (a Spot)
 *   uniforms for them. glow: its own light [r, g, b]. wet: 0..1. wetTo: [world y, over cm]. edges: the shape has the attribute `edge`
 *   side, blend: as three.js has them. raw: its tile is no colour before `surface` has made one of it, so it is never shown without. unseen: nor is it shown before
 * Two things without GLSL of their own have the same shader, whatever they are made of: a shader is what a first visit waits for.
 * The material has `set({ wet, wetTo, glow, colour, age })`.
 */
/** defines: of a room that is drawn more simply: STRAIGHT, DULL (light.glsl.js). */
export function createMaterials(gpu, tiles, room, defines = {}) {
  /** How wide a spot of the picture is at 1 cm: the stage tells it. */
  const pixel = { value: 0.001 };
  // Four slow clouds in one picture, and it repeats.
  const clouds = tiles.get('clouds', {
    cm: [1, 1], px: [512, 512],
    glsl: `void paint(vec2 p, inout Paint s) {
      s.tint = 0.5 + vec3(rough(p * 5.0, ivec2(5), 6, 3), rough(p * 7.0, ivec2(7), 6, 5), rough(p * 3.0, ivec2(3), 7, 7)) * 1.1;
      s.rough = clamp(0.5 + 1.1 * rough(p * 9.0, ivec2(9), 6, 9), 0.03, 1.0);
    }`,
  }).tint;
  const made = new Set();
  function make(name, more = {}) {
    const m = { ...MADE_OF[name], ...more };
    if (!MADE_OF[name]) throw new Error(`no material "${name}"`);
    const tile = !m.tile ? { tint: clouds, form: clouds, cm: [1, 1] } : typeof m.tile === 'string' ? tiles.get(m.tile) : tiles.get(m.tile.name, m.tile);
    const colour = linear(m.colour);
    const uniforms = {
      ...room,
      uTint: { value: tile.tint }, uForm: { value: tile.form }, uTile: { value: [...tile.cm].map((v) => v * (m.scale ?? 1)) }, uClouds: { value: clouds },
      uColour: { value: colour }, uUnder: { value: linear(m.under) },
      uFuzz: { value: colour.clone().multiplyScalar(m.fuzz ?? 0) }, uThrough: { value: colour.clone().multiplyScalar(m.through ?? 0) },
      uGlow: { value: new THREE.Vector3(...(m.glow ?? [0, 0, 0])) },
      uLook: { value: new THREE.Vector4(...(m.rough ?? [1, 0]), m.shine ?? 0.04, m.metal ?? 0) },
      uMore: { value: new THREE.Vector4(m.bump ?? 1, m.coat ?? 0, m.coatRough ?? 0.3, m.soft ?? 0) },
      uAge: { value: new THREE.Vector4(...(m.age ?? [0, 0, 0, 0])) },
      uWet: { value: new THREE.Vector4(m.wet ?? 0, ...(m.wetTo ?? [-1e4, 0.5]), m.drinks ?? 0.5) },
      uShift: { value: m.shift ?? [0, 0] },
      uEdges: { value: m.edges ? 1 : 0 }, uGrain: { value: ['planks', 'wood'].includes(m.tile) ? 1 : 0 },
      uUnderWater: { value: m.water ?? -1e4 },
      ...(m.fibre && { uFibre: { value: m.fibre }, uPixel: pixel }),
      ...m.uniforms,
    };
    const shader = (own) => new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms, side: m.side ?? (m.fibre ? THREE.DoubleSide : THREE.FrontSide),
      defines: { ...defines, ...(m.fibre && { FIBRES: 1 }), ...(m.blended && { BLENDED: 1 }) },
      vertexShader: VERTEX.replace('//BEFORE', () => own.before ?? '').replace('//SHAPE', () => own.shape ?? ''),
      fragmentShader: HEAD + (m.kind === 'pane' ? READ + PANE : m.kind === 'glow' ? READ + GLOW : READ + BODY).replace('//OWN', () => own.own ?? '').replace('//POINT', () => own.point ?? '').replace('//SURFACE', () => own.surface ?? '').replace('//LAST', () => own.last ?? ''),
      ...(m.fibre && { alphaToCoverage: true }), ...((m.kind === 'pane' || m.blended) && BLENDS), ...m.blend,
    });
    const material = shader(m);
    material.name = name;
    /** For the rays: its colour on the whole (trace.js). */
    material.userData.tint = m.tint ?? colour.toArray().map((v) => v * (TONE[m.tile] ?? 0.85));
    const { uFuzz, uThrough } = uniforms;
    if (m.kind !== 'pane' && m.kind !== 'glow' && !m.colour) uFuzz.value.setScalar(0.45 * (m.fuzz ?? 0)), uThrough.value.setScalar(0.45 * (m.through ?? 0));
    material.set = (change) => {
      if (change.water !== undefined) uniforms.uUnderWater.value = change.water;
      if (change.wet !== undefined) uniforms.uWet.value.x = change.wet;
      if (change.wetTo) [uniforms.uWet.value.y, uniforms.uWet.value.z] = change.wetTo;
      if (change.glow) uniforms.uGlow.value.set(...change.glow);
      if (change.colour) uniforms.uColour.value.copy(linear(change.colour));
      if (change.age) uniforms.uAge.value.set(...change.age);
    };
    // Until its shader is ready (first.js): the same without anything of its own, which many things share, or nothing where that would be another shape.
    const isSeen = m.kind === 'glow' || !['before', 'shape', 'unseen', 'fibre', 'blended', 'blend'].some((key) => m[key]) && m.kind !== 'pane';
    if (m.kind !== 'glow' && !m.raw && (!isSeen || m.own || m.surface || m.last || m.point)) {
      const first = isSeen ? shader({}) : null;
      if (first) Object.assign(first, { name, set: material.set });
      material.userData.first = first;
    }
    for (const one of [material, material.userData.first]) {
      one?.addEventListener('dispose', () => made.delete(one));
      if (one) made.add(one);
    }
    return material;
  }
  const passes = {
    /** The light at a spot (o: on what looks up, on what looks to the front, aside; w: how much of key 0 comes there), for the eye. */
    meter: (maps) => pass({ ...room, ...maps, uSpot: { value: [0, 0, 0] } }, `${LIGHT_UNIFORMS} uniform vec3 uSpot; uniform highp sampler2DArray uStill; uniform mat4 uStillView[${KEYS}]; uniform vec3 uSunFrom; out vec4 told; ${LIGHT_READ}
      float lum(vec3 c) { return dot(c, vec3(0.25, 0.6, 0.15)); }
      vec4 o = vec4(0.0);
      void measure(bool isColour) {
        // Its colour too, for the eye gets used to that.
        if (isColour) {
          vec3 c = roomDiffuse(uSpot, vec3(0.0, 1.0, 0.0)) + roomDiffuse(uSpot, vec3(0.0, 0.0, 1.0)); vec3 to; float wide;
          for (int k = 0; k < ${KEYS}; k++) if (uKeyColour[k].w > 0.5) c += keyLight(k, uSpot, to, wide) * max(0.0, to.y) * (uKeyColour[k].w > 3.5 ? 0.35 : 1.0);
          o = vec4(c, 1.0); return;
        }
        vec3 up = vec3(0.0, 1.0, 0.0), on = vec3(0.0, 0.0, 1.0), side = vec3(-1.0, 0.0, 0.0);
        o = vec4(lum(roomDiffuse(uSpot, up)), lum(roomDiffuse(uSpot, on)), lum(roomDiffuse(uSpot, side)), 0.0);
        for (int k = 0; k < ${KEYS}; k++) {
          if (uKeyColour[k].w < 0.5) continue;
          vec3 to; float wide; float l = lum(keyLight(k, uSpot, to, wide)), in_ = 0.0;
          for (int i = 0; i < 16; i++) {
            vec3 p = uSpot + 5.0 * vec3(float(i & 3) - 1.5, 0.0, float(i >> 2) - 1.5);
            vec4 q = uStillView[k] * vec4(p, 1.0);
            float far = uKeyColour[k].w > 3.5 ? dot(to, uSunFrom - p) : distance(uKeyAt[k].xyz, p);
            // The sun's map is as wide as the window lets it in: beside it is shade.
            if (uKeyColour[k].w > 3.5 && any(greaterThan(abs(q.xy), vec2(q.w)))) continue;
            in_ += step(far - 1.0, textureLod(uStill, vec3(q.xy / q.w * 0.5 + 0.5, float(k)), 0.0).r) / 16.0;
          }
          if (k == 0) o.w = in_;
          o.xyz += l * in_ * max(vec3(dot(to, up), dot(to, on), dot(to, side)), 0.0);
        }
      }
      /** One number a spot, over the bytes of it: every device can read those (READ_METER). */
      void main() {
        int i = int(gl_FragCoord.x);
        measure(i > 3);
        float v = clamp((log2(max(o[i & 3], 1e-6)) + 20.0) / 40.0, 0.0, 1.0) * 65535.0;
        told = vec4(floor(v / 256.0) / 255.0, mod(floor(v), 256.0) / 255.0, 0.0, 1.0);
      }`),
    join: () => pass({ uA: { value: null }, uB: { value: null } }, 'uniform sampler2D uA, uB; out vec4 o; void main() { o = vec4(texture(uA, vUv).rgb + texture(uB, vUv).rgb, 1.0); }'),
  };
  return { make, clouds, pixel, ...passes, dispose: (give = (material) => material.dispose()) => [...made].forEach((one) => (made.delete(one), give(one))) };
}
/** The bytes of the meter's picture → its eight numbers. */
export const READ_METER = (bytes) => Array.from({ length: 8 }, (_, i) => { const v = bytes[i * 4] * 256 + bytes[i * 4 + 1]; return v ? 2 ** ((v / 65535) * 40 - 20) : 0; });
/** How light a tile is on the whole, for the rays. */
const TONE = { planks: 0.24, boards: 0.12, wood: 0.72, terry: 0.75, wool: 0.7, soil: 0.05, cotton: 0.85 };
