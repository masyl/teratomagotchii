import * as THREE from 'three';
import { DEFAULT_SETTINGS, PALETTE } from '../config.js';
import { KEY_DIRECTION, SHADOW_DIRECTION, srgb } from './lighting.js';
import { NOISE_GLSL, SHADE_GLSL, textureUniforms } from './gloveTexture.js';
import { BONES } from '../rig/spec.js';

/** Darkest glove tone, reached at settings.shadow = 1 on the side facing away from the key light. */
const SHADE = '#E1E5EE';
/**
 * A coloured glove (a costume) shades toward a darker shade of its own fill: this much less
 * lightness (HSL), a touch more saturation, so the far side reads as the same colour in shadow,
 * never as grey.
 */
const FILL_SHADE = { lightness: 0.2, saturation: 1.1 };
/**
 * A muppet pile's roots (gloveTexture.js) go deeper still, toward this shade: the fill this much
 * darker again, a touch more saturated; white's is a cool light grey-blue (its own darker shade).
 */
const DEEP_SHADE = { lightness: 0.36, saturation: 1.15 };
/**
 * White's muppet shades: its icon shade (#E1E5EE) is all but the desk's colour, and a muppet has no
 * ink to read by, so a white pile shades toward a cool grey, its roots a deeper one.
 */
const WHITE_PILE = '#C8CFDC';
const WHITE_DEEP = '#9EA8BD';

const _hsl = { h: 0, s: 0, l: 0 };
const _color = new THREE.Color();
/** How much of the shadow light's soft self-shadow (fingers on the palm) shows, 0–1. */
const SELF_SHADOW = 0.55;

const vertexShader = /* glsl */ `
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
// Muppet looks (gloveTexture.js): the rest surface, the instance's shell (0: the surface itself),
// the skin (the motion's bend per bone).
attribute vec3 rest;
attribute vec3 tousle;
attribute float shell;
attribute vec4 skinIndex;
attribute vec4 skinWeight;
uniform float uTexture;
uniform float uPixel;
uniform float uShells;
uniform vec4 uFurShape;
uniform vec4 uFurLook;
uniform vec3 uGravity;
uniform float uFurLean;
uniform vec3 uSway[${BONES.length}];
uniform vec3 uComb[${BONES.length}];
uniform vec4 uSkinQ[${BONES.length}];
varying vec3 vWorldNormal;
varying vec3 vRest;
varying vec3 vStep;
varying float vShell;
varying float vFacing;
const float BEND_CURVE = 1.3;
// v turned by the unit quaternion q.
vec3 gtRotate(vec4 q, vec3 v) {
  return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
}

void main() {
  #include <beginnormal_vertex>
  #include <morphinstance_vertex>
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  vec3 viewNormal = normalize(transformedNormal);
  vShell = 0.0;
  vStep = vec3(0.0);
  if (uTexture > 0.5 && shell > 0.5) {
    // A shell: the surface pushed out along its normal by its height, the strands bending
    // sideways more toward their tips (brushed toward the wrist, gravity, a smooth tousle, the
    // hand's motion), never inward. The bend is worked out on the rest surface (where the strands
    // are rooted: the skin's rotation here undone), so the fragment knows how far a strand slants
    // between two shells.
    float f = shell / uShells;
    vShell = f;
    ivec4 bi = ivec4(skinIndex);
    vec4 q0 = uSkinQ[bi.x];
    vec4 sq = q0 * skinWeight.x + uSkinQ[bi.y] * (sign(dot(q0, uSkinQ[bi.y])) * skinWeight.y)
      + uSkinQ[bi.z] * (sign(dot(q0, uSkinQ[bi.z])) * skinWeight.z) + uSkinQ[bi.w] * (sign(dot(q0, uSkinQ[bi.w])) * skinWeight.w);
    sq = normalize(sq);
    vec4 back = vec4(-sq.xyz, sq.w);
    vec3 n = normalize(objectNormal);
    vec3 nRest = normalize(gtRotate(back, n));
    vec3 posed = uGravity + uSway[bi.x] * skinWeight.x + uSway[bi.y] * skinWeight.y + uSway[bi.z] * skinWeight.z + uSway[bi.w] * skinWeight.w;
    vec3 bend = gtRotate(back, posed) + uFurLook.w * tousle;
    vec3 comb = uComb[bi.x] * skinWeight.x + uComb[bi.y] * skinWeight.y + uComb[bi.z] * skinWeight.z + uComb[bi.w] * skinWeight.w;
    comb -= nRest * dot(comb, nRest);
    bend -= nRest * dot(bend, nRest);
    bend += comb;
    // Never standing straight up (seen end-on, a pile reads as dots) and never whorled where the
    // pulls cancel out: at least uFurLean of a bend, made up along the comb (else the tousle's side).
    float b = length(bend);
    if (b < uFurLean) {
      vec3 side = cross(nRest, tousle + vec3(0.3, 0.1, 0.2));
      vec3 way = length(comb) > 0.05 ? comb : side;
      bend += normalize(way + vec3(1e-4)) * (uFurLean - b);
      b = length(bend);
    }
    if (b > 0.9) bend *= 0.9 / b;
    float pile = uFurShape.x;
    // Lying down from the root (a long pile does not stand up like a pincushion), more toward the tip.
    float lie = pow(f, BEND_CURVE);
    transformed += pile * (n * f * sqrt(1.0 - 0.85 * dot(bend, bend)) + gtRotate(sq, bend) * lie);
    // The rest offset between this shell and the one under it, along the strand.
    vStep = pile * bend * (lie - pow(max(0.0, f - 1.0 / uShells), BEND_CURVE));
  }
  vRest = rest;
  vFacing = abs(viewNormal.z);
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  vWorldNormal = normalize(transformNormalByInverseViewMatrix(transformedNormal, viewMatrix));
}
`;

const fragmentShader = /* glsl */ `
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
uniform vec3 uKeyDirection;
uniform vec3 uShadowDirection;
uniform vec3 uLit;
uniform vec3 uShade;
uniform vec3 uPile;
uniform vec3 uDeep;
uniform float uShadow;
uniform float uSelfShadow;
uniform float uTexture;
uniform float uPixel;
uniform vec4 uFurShape;
uniform vec4 uFurLook;
varying vec3 vWorldNormal;
varying vec3 vRest;
varying vec3 vStep;
varying float vShell;
varying float vFacing;
${NOISE_GLSL}
${SHADE_GLSL}

void main() {
  vec3 n = normalize(vWorldNormal);
  if (!gl_FrontFacing) n = -n;

  // A soft ramp: white wherever the key light reaches, easing into the cool tone on the far side.
  float ndl = dot(n, uKeyDirection);
  float t = 1.0 - smoothstep(-0.55, 0.35, ndl);
  t *= t * (3.0 - 2.0 * t);

  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    DirectionalLightShadow ls = directionalLightShadows[ 0 ];
    float lit = getShadow( directionalShadowMap[ 0 ], ls.shadowMapSize, ls.shadowIntensity, ls.shadowBias,
      ls.shadowRadius, vDirectionalShadowCoord[ 0 ] );
    // Faded out where the shadow light grazes the surface (no VSM bands on the rims).
    float facing = smoothstep(0.15, 0.45, dot(n, uShadowDirection));
    t = max(t, (1.0 - lit) * uSelfShadow * facing);
  #endif

  if (uTexture > 0.5) {
    // A muppet: the costume's own shading, deeper than the icon's (the slider still scales it),
    // felt mottled, then the pile over it (its strands' soft edges blend: the shells are drawn
    // innermost first).
    vec3 lit = mix(uLit, uPile, t * clamp(0.45 + uShadow, 0.0, 1.0));
    if (uTexture < 1.5) lit = feltMottle(lit, uPile, vRest, uPixel);
    vec4 fur = furColor(lit, uLit, uPile, uDeep, vRest, vStep, vShell, clamp(vFacing, 0.0, 1.0), uPixel);
    if (fur.a <= 0.0) discard;
    gl_FragColor = fur;
    return;
  }
  // sRGB straight out: lit is exactly #FFFFFF.
  gl_FragColor = vec4(mix(uLit, uShade, t * uShadow), 1.0);
}
`;

/**
 * The glove: near-pure white, no gloss, a faint cool shadow tone on the side away from the key light
 * (strength settings.shadow, 0–1) and an even fainter soft self-shadow when settings.castShadow is on.
 * Plain attributes only, so it works on a mesh whose positions/normals are rewritten on the CPU.
 * `fill` (a '#RRGGBB' costume colour, default the white glove) is the lit colour; see setHandFill.
 */
export function createHandMaterial(settings = {}, { fill = PALETTE.glove } = {}) {
  const material = new THREE.ShaderMaterial({
    name: 'GloveMaterial',
    lights: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.lights,
      {
        uKeyDirection: { value: KEY_DIRECTION.clone() },
        uShadowDirection: { value: SHADOW_DIRECTION.clone() },
        uLit: { value: srgb(PALETTE.glove) },
        uShade: { value: srgb(SHADE) },
        uPile: { value: srgb(WHITE_PILE) },
        uDeep: { value: srgb(WHITE_DEEP) },
        uShadow: { value: DEFAULT_SETTINGS.shadow },
        uSelfShadow: { value: SELF_SHADOW },
        ...textureUniforms(),
      },
    ]),
    vertexShader,
    fragmentShader,
  });
  setHandFill(material, fill);
  updateHandMaterial(material, settings);
  return material;
}

/**
 * The glove's fill colour ('#RRGGBB'): lit parts are exactly that colour, the shading eases toward
 * a darker shade of it (shadeOf). The ink outline is not the material's: it stays ink. White (the
 * default) keeps the brand glove's faint cool shade.
 */
export function setHandFill(material, fill = PALETTE.glove) {
  const hex = normalizeHex(fill);
  srgb(hex, material.uniforms.uLit.value);
  srgb(shadeOf(hex), material.uniforms.uShade.value);
  srgb(pileShadeOf(hex), material.uniforms.uPile.value);
  srgb(deepShadeOf(hex), material.uniforms.uDeep.value);
  material.userData.fill = hex;
  return material;
}

const _from = new THREE.Vector3();
const _to = new THREE.Vector3();

/**
 * The glove `k` (0–1) of the way from fill `from` to fill `to`: its lit colour and its shade each
 * mixed, so white's cool shade eases into a colour's own shade (no jump at either end). Its fill
 * (`material.userData.fill`) is `to` once k reaches 1, `from` until then.
 */
export function mixHandFill(material, from, to, k) {
  const a = normalizeHex(from);
  const b = normalizeHex(to);
  const t = Math.min(1, Math.max(0, k));
  const u = material.uniforms;
  u.uLit.value.lerpVectors(srgb(a, _from), srgb(b, _to), t);
  u.uShade.value.lerpVectors(srgb(shadeOf(a), _from), srgb(shadeOf(b), _to), t);
  u.uPile.value.lerpVectors(srgb(pileShadeOf(a), _from), srgb(pileShadeOf(b), _to), t);
  u.uDeep.value.lerpVectors(srgb(deepShadeOf(a), _from), srgb(deepShadeOf(b), _to), t);
  material.userData.fill = t >= 1 ? b : a;
  return material;
}

/** The shade a glove of colour `fill` turns to away from the key light ('#RRGGBB'). */
export function shadeOf(fill) {
  const hex = normalizeHex(fill);
  return hex === PALETTE.glove ? SHADE : darker(hex, FILL_SHADE);
}

/** The shade a muppet pile of colour `fill` turns to away from the key light: shadeOf(fill), white's a cool grey. */
export function pileShadeOf(fill) {
  const hex = normalizeHex(fill);
  return hex === PALETTE.glove ? WHITE_PILE : darker(hex, FILL_SHADE);
}

/** The deeper shade a muppet pile of colour `fill` has at its roots ('#RRGGBB'). */
export function deepShadeOf(fill) {
  const hex = normalizeHex(fill);
  return hex === PALETTE.glove ? WHITE_DEEP : darker(hex, DEEP_SHADE);
}

function darker(hex, { lightness, saturation }) {
  _color.set(hex).getHSL(_hsl, THREE.SRGBColorSpace);
  _color.setHSL(_hsl.h, Math.min(1, _hsl.s * saturation), Math.max(0.06, _hsl.l - lightness), THREE.SRGBColorSpace);
  return `#${_color.getHexString(THREE.SRGBColorSpace).toUpperCase()}`;
}

/** '#rgb' / '#rrggbb' / 0xRRGGBB → '#RRGGBB' (anything else: the white glove). */
function normalizeHex(fill) {
  if (typeof fill === 'number') return `#${fill.toString(16).padStart(6, '0').toUpperCase()}`;
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(fill ?? '').trim());
  if (!m) return PALETTE.glove;
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
  return `#${h.toUpperCase()}`;
}

export function updateHandMaterial(material, settings = {}) {
  const u = material.uniforms;
  // Anything that is not a number (?shadow=abc, a stray string) keeps the default: NaN would turn
  // the whole glove black.
  const shadow = Number(settings.shadow ?? DEFAULT_SETTINGS.shadow);
  u.uShadow.value = Number.isFinite(shadow) ? THREE.MathUtils.clamp(shadow, 0, 1) : DEFAULT_SETTINGS.shadow;
  u.uSelfShadow.value = settings.castShadow === false ? 0 : SELF_SHADOW;
}
