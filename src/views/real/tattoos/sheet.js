import * as THREE from 'three';
import { SPOTS } from '../../../game/tattoos.js';
import { tattoo } from '../../../tattoos/index.js';
import { LIGHT_GLSL, ORDER, OUT_GLSL, POSE_GLSL, SHADE_FRAGMENT, blendsOver, definesFor } from '../common.js';
import { NOISE_GLSL } from '../skin/noise.js';
import { HIGH, REACH, softened } from './frame.js';

/**
 * What lies on him while a tattoo is put on (docs/TATTOOS.md part 6): the paper, which follows his curves, lets the picture through where it is wet and curls up
 * where it is peeled; and the wet sponge. A maker as in BODY.md part 8: `look.paper` and `look.sponge` say all, without them there is nothing to see.
 *
 * look.paper: { design, frame, high: heightsOf(), size, wet: Uint8Array(SPOTS²) from its lower left corner, kept: the same: what of the print is still on it where it is off him, corner: [x, y] of −1 and 1: where it is peeled from,
 *               front: cm that it is peeled, across it, gone: 0 … 1 it flies off, count: another number whenever anything of it changed }
 * look.sponge: { spot: { position, out, up }, down: 0 … 1 }
 */
const MANY = 40;
/** Radius of the curl, cm, and how far round it goes, rad. */
const CURL = 0.42;
const ROUND = 2.45;

const PAPER_VERTEX = /* glsl */ `
${POSE_GLSL}
uniform highp sampler2D uHigh;
uniform vec3 uPaperAt, uPaperRight, uPaperUp, uPaperOut;
uniform float uPaperWide, uPaperShown, uPaperFront, uPaperGone;
uniform vec4 uPaperFrom; // the corner, cm, and the way across from it
out vec3 vPoint; out vec3 vOut; out vec2 vAt; out float vUp;
vec2 curve(vec2 a, vec2 b, vec2 c, vec2 d, float t) { return b + 0.5 * t * (c - a + t * (2.0 * a - 5.0 * b + 4.0 * c - d + t * (3.0 * (b - c) + d - a))); }
/** How high he is over the flat sheet: a smooth curve through what was measured. y: without what is small on him, a tooth. */
vec2 high(vec2 q) {
  vec2 x = clamp((q / (uPaperWide * ${REACH}) * 0.5 + 0.5) * ${HIGH - 1}.0, 0.0, ${HIGH - 1}.0 - 0.001);
  ivec2 i = ivec2(x);
  vec2 f = x - vec2(i);
  vec2 r[4];
  #define H(a, b) texelFetch(uHigh, clamp(i + ivec2(a, b), ivec2(0), ivec2(${HIGH - 1})), 0).rg
  for (int b = 0; b < 4; b++) r[b] = curve(H(-1, b - 1), H(0, b - 1), H(1, b - 1), H(2, b - 1), f.x);
  return curve(r[0], r[1], r[2], r[3], f.y);
}
vec3 ground(vec2 q, float soft) { vec2 h = high(q); return poseBody(uPaperAt + uPaperRight * q.x + uPaperUp * q.y + uPaperOut * (mix(h.x, h.y, soft) + 0.035)); }
vec3 sheet(vec2 q) {
  vec2 e = uPaperFrom.zw;
  float t = uPaperFront - dot(q - uPaperFrom.xy, e);
  if (t <= 0.0) return ground(q, 0.0);
  // Beyond the line where it still sticks it goes round a small roll and then straight on, back over itself.
  vec2 foot = q + e * t;
  // Off him it is stiff: it does not keep the shape of a tooth.
  vec3 at = ground(foot, smoothstep(0.0, 0.5, t));
  vec3 along = normalize(ground(foot + e * 0.08, 1.0) - ground(foot - e * 0.08, 1.0));
  vec2 s = vec2(-e.y, e.x);
  vec3 n = normalize(cross(along, ground(foot + s * 0.08, 1.0) - ground(foot - s * 0.08, 1.0)));
  float a = min(t / ${CURL}, ${ROUND});
  float rest = t - a * ${CURL};
  return at + along * (-${CURL} * sin(a) - rest * cos(a)) + n * (${CURL} * (1.0 - cos(a)) + rest * sin(a)) + (n * 5.0 + along * 3.0) * uPaperGone * uPaperGone;
}
void main() {
  vec2 q = position.xy * uPaperWide;
  vPoint = sheet(q);
  vec3 a = sheet(q + vec2(0.03, 0.0)) - sheet(q - vec2(0.03, 0.0));
  vec3 b = sheet(q + vec2(0.0, 0.03)) - sheet(q - vec2(0.0, 0.03));
  vOut = normalize(cross(a, b));
  vAt = position.xy;
  vUp = clamp((uPaperFront - dot(q - uPaperFrom.xy, uPaperFrom.zw)) * 4.0, 0.0, 1.0);
  gl_Position = uPaperShown > 0.0 ? projectionMatrix * viewMatrix * vec4(vPoint, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;

const PAPER_FRAGMENT = /* glsl */ `
${LIGHT_GLSL}${OUT_GLSL}${NOISE_GLSL}
in vec3 vPoint; in vec3 vOut; in vec2 vAt; in float vUp;
uniform sampler2D uPaperPrint;
uniform sampler2D uPaperWet;
uniform float uPaperGone;
void main() {
  vec3 V = normalize(cameraPosition - vPoint);
  vec3 N = normalize(vOut);
  bool isUnder = dot(N, V) < 0.0;
  vec3 n = isUnder ? -N : N;
  // Cut by hand: its corners are round.
  vec2 r = abs(vAt) - 0.90;
  float edge = length(max(r, 0.0)) - 0.10;
  float soft = fwidth(edge) + 1e-4;
  float cut = 1.0 - smoothstep(-soft, soft, edge);
  if (cut < 0.01) discard;
  vec3 x = vec3(vAt * 9.0, 3.0);
  float fibre = 0.5 * wave(x * vec3(6.0, 1.6, 1.0)) + 0.5 * wave(x * 2.3 + 20.0);
  vec2 known = texture(uPaperWet, vAt * 0.5 + 0.5).rg;
  float wet = known.r;
  wet = smoothstep(0.30, 0.72, wet + 0.16 * wave(x * 0.7) + 0.05 * fibre);
  vec4 ink = texture(uPaperPrint, vAt * vec2(0.5, -0.5) + 0.5);
  vec3 dry = vec3(0.83, 0.80, 0.73) * (1.0 + 0.07 * fibre);
  // Dry, the print shows through it only faintly.
  dry = mix(dry, dry * mix(vec3(1.0), ink.rgb, 0.42) * 0.97, ink.a);
  vec3 soaked = vec3(0.60, 0.59, 0.56) * (1.0 + 0.10 * fibre);
  vec3 paper = mix(dry, soaked, wet);
  float cover = mix(0.985, 0.27 + 0.10 * fibre, wet);
  if (isUnder || vUp > 0.0) cover = mix(cover, 0.90, vUp);
  // The print has stayed on him: what one sees of the other side is white and a little shiny.
  if (vUp > 0.0) paper = mix(paper, vec3(0.80, 0.79, 0.76) * (1.0 + 0.05 * fibre) * (isUnder ? 1.0 : 0.94), vUp);
  // What did not let go of the paper is still on it.
  float kept = vUp * ink.a * smoothstep(0.42, 0.58, known.g + 0.22 * wave(x * 1.7 + 5.0) + 0.08 * fibre);
  paper = mix(paper, ink.rgb * (isUnder ? 1.0 : 0.5) + (isUnder ? 0.0 : 0.38), kept);
  vec3 L = lampFrom(vPoint);
  float reach = lampReaches(vPoint, n);
  vec3 lamp = lampLight(vPoint);
  float nl = max(0.0, dot(n, L));
  // Lifted it lets some light through from behind.
  vec3 light = 0.46 * paper * (lamp * (nl * reach + 0.28 * vUp * max(0.0, -dot(n, L))) + roomLight(n));
  vec3 bent = normalize(n + 0.05 * vec3(wave(x * 1.2), wave(x * 1.2 + 9.0), wave(x * 1.2 + 31.0)) * wet);
  vec3 H = normalize(L + V);
  float gloss = mix(18.0, 260.0, wet);
  float k = 0.03 + 0.97 * pow(1.0 - clamp(dot(bent, V), 0.0, 1.0), 5.0);
  vec3 shine = lamp * reach * step(0.0, dot(n, L)) * pow(max(0.0, dot(bent, H)), gloss) * mix(0.02, 0.55, wet);
  shine += k * mix(0.12, 0.9, wet) * roomShine(vPoint, reflect(-V, bent), mix(0.6, 0.08, wet));
  // Its edge has a thickness.
  float rim = smoothstep(-0.035, 0.0, edge);
  light *= 1.0 - 0.25 * rim * (1.0 - wet);
  cover = min(1.0, cover + 0.25 * rim * wet);
  float left = cut * (1.0 - smoothstep(0.35, 1.0, uPaperGone));
  oLight = vec4(0.0);
  oShine = vec4((light * cover + shine) * left, cover * left);
}`;

const SPONGE_VERTEX = /* glsl */ `
${POSE_GLSL}
uniform vec3 uSpongeAt, uSpongeOut, uSpongeUp;
uniform float uSpongeDown, uSpongeShown;
in vec3 out_;
out vec3 vPoint; out vec3 vOut; out vec3 vOwn;
void main() {
  vec3 o = poseTurn(uSpongeAt, uSpongeOut);
  vec3 u = poseTurn(uSpongeAt, uSpongeUp);
  vec3 r = normalize(cross(u, o));
  u = cross(o, r);
  vec3 p = position;
  // Pressed it is flatter and wider, and it bends round him.
  float d = uSpongeDown;
  float round_ = dot(p.xy, p.xy);
  p.z = p.z * (1.0 - 0.34 * d) - 0.055 * round_ * d;
  p.xy *= 1.0 + 0.10 * d;
  float off = mix(1.15, 0.36, d);
  vOwn = position;
  vPoint = poseBody(uSpongeAt) + r * p.x + u * p.y + o * (p.z + off);
  vOut = normalize(r * out_.x + u * out_.y + o * out_.z);
  gl_Position = uSpongeShown > 0.0 ? projectionMatrix * viewMatrix * vec4(vPoint, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;
const SPONGE_FRAGMENT = /* glsl */ `
${LIGHT_GLSL}${OUT_GLSL}${NOISE_GLSL}
in vec3 vPoint; in vec3 vOut; in vec3 vOwn;
/** How deep a hole of the sponge is: large ones and small ones. */
float holes(vec3 x) {
  vec3 a = points(x * 2.7), b = points(x * 6.5 + 7.0);
  return max((1.0 - smoothstep(0.10, 0.34 + 0.16 * a.z, a.x)) * step(0.25, a.z), 0.75 * (1.0 - smoothstep(0.12, 0.40, b.x)) * step(0.3, b.z));
}
void main() {
  vec3 V = normalize(cameraPosition - vPoint);
  vec3 n = normalize(vOut);
  float h = holes(vOwn);
  vec3 dx = dFdx(vPoint), dy = dFdy(vPoint);
  vec3 r1 = cross(dy, n), r2 = cross(n, dx);
  float det = dot(dx, r1);
  vec3 bump = (dFdx(-h) * r1 + dFdy(-h) * r2) * 0.10 / (abs(det) < 1e-9 ? 1e-9 : det);
  n = normalize(n - bump * min(1.0, 1.2 / max(1.2, length(bump))) + 0.18 * waves(vOwn * 9.0).yzw);
  vec3 L = lampFrom(vPoint);
  vec3 lamp = lampLight(vPoint);
  float reach = lampReaches(vPoint, normalize(vOut));
  vec3 colour = mix(vec3(0.86, 0.50, 0.075), vec3(0.70, 0.33, 0.04), 0.5 + 0.5 * wave(vOwn * 1.4));
  colour *= 1.0 - 0.82 * h;
  float nl = clamp((dot(n, L) + 0.25) / 1.25, 0.0, 1.0);
  vec3 light = 0.46 * colour * (lamp * nl * reach + roomLight(n));
  // Soaked: it shines.
  float k = 0.03 + 0.97 * pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 5.0);
  light += (1.0 - h) * (lamp * reach * pow(max(0.0, dot(n, normalize(L + V))), 90.0) * 0.28 + 0.6 * k * roomShine(vPoint, reflect(-V, n), 0.2));
  oLight = vec4(0.0);
  oShine = vec4(light, 1.0);
}`;

/** A block with round edges, its middle at 0: 2.3 across, 1.6 up, 1 high. */
function block() {
  const [wide, tall, high, round] = [1.15, 0.8, 0.5, 0.3];
  const geometry = new THREE.BoxGeometry(2, 2, 2, 16, 12, 8);
  const { position } = geometry.attributes;
  const out = new Float32Array(position.count * 3);
  const [p, inner] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).multiply(new THREE.Vector3(wide, tall, high));
    inner.set(...[[p.x, wide], [p.y, tall], [p.z, high]].map(([v, most]) => THREE.MathUtils.clamp(v, round - most, most - round)));
    const n = p.clone().sub(inner).normalize();
    out.set(n.toArray(), i * 3);
    // Not cut quite straight.
    const more = 1 + 0.035 * Math.sin(p.x * 3.1 + 1) * Math.cos(p.y * 4.3) + 0.03 * Math.sin(p.z * 5 + p.x * 2);
    p.copy(inner).addScaledVector(n, round).multiplyScalar(more);
    position.setXYZ(i, p.x, p.y, p.z);
  }
  geometry.setAttribute('out_', new THREE.BufferAttribute(out, 3));
  return geometry;
}

export function createSheet(at) {
  const { shared, level } = at;
  const vector = () => ({ value: new THREE.Vector3() });
  const number = (value = 0) => ({ value });
  const high = new THREE.DataTexture(new Float32Array(HIGH * HIGH * 2), HIGH, HIGH, THREE.RGFormat, THREE.FloatType);
  const wet = new THREE.DataTexture(new Uint8Array(SPOTS * SPOTS * 2), SPOTS, SPOTS, THREE.RGFormat, THREE.UnsignedByteType);
  Object.assign(wet, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, unpackAlignment: 1 });
  high.needsUpdate = wet.needsUpdate = true;
  const nothing = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  nothing.needsUpdate = true;
  let print = null;
  const paper = {
    uHigh: { value: high }, uPaperAt: vector(), uPaperRight: vector(), uPaperUp: vector(), uPaperOut: vector(), uPaperWide: number(1), uPaperShown: number(),
    uPaperFront: number(), uPaperGone: number(), uPaperFrom: { value: new THREE.Vector4(0, 0, 1, 0) }, uPaperPrint: { value: nothing }, uPaperWet: { value: wet }, uSeed: number(7),
  };
  const sponge = { uSpongeAt: vector(), uSpongeOut: vector(), uSpongeUp: vector(), uSpongeDown: number(), uSpongeShown: number(), uSeed: number(7) };
  const make = (uniforms, vertexShader, fragmentShader, more) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...shared, ...uniforms }, defines: definesFor(level), vertexShader, fragmentShader, side: THREE.DoubleSide, ...more });
  const object = new THREE.Group();
  const put = (geometry, renderOrder, ...given) => {
    const one = new THREE.Mesh(geometry, make(...given));
    one.frustumCulled = false;
    one.renderOrder = renderOrder;
    one.userData.shade = make(given[0], given[1], SHADE_FRAGMENT);
    object.add(one);
    return one;
  };
  // It hides what is under it, hair too; what is wet of it is seen through.
  const sheets = put(new THREE.PlaneGeometry(2, 2, MANY, MANY), ORDER.parts + 0.4, paper, PAPER_VERTEX, PAPER_FRAGMENT, { ...blendsOver(THREE), depthWrite: true });
  const block_ = put(block(), ORDER.parts, sponge, SPONGE_VERTEX, SPONGE_FRAGMENT);

  let known = null;
  let design = null;
  let measured = null;
  function update(_, look) {
    const [sheet, wiper] = [at.body.inside ? null : look.paper, at.body.inside ? null : look.sponge];
    [sheets.visible, block_.visible] = [!!sheet, !!wiper];
    paper.uPaperShown.value = sheet ? 1 : 0;
    sponge.uSpongeShown.value = wiper ? 1 : 0;
    if (wiper) {
      sponge.uSpongeAt.value.fromArray(wiper.spot.position);
      sponge.uSpongeOut.value.fromArray(wiper.spot.out);
      sponge.uSpongeUp.value.fromArray(wiper.spot.up);
      sponge.uSpongeDown.value = wiper.down;
    }
    if (!sheet || sheet.count === known) return;
    known = sheet.count;
    if (sheet.design !== design) {
      design = sheet.design;
      print?.dispose();
      print = new THREE.CanvasTexture(tattoo(design, 512).print);
      Object.assign(print, { colorSpace: THREE.SRGBColorSpace, flipY: false, premultiplyAlpha: false, anisotropy: 4 });
      paper.uPaperPrint.value = print;
    }
    for (const [key, name] of [['uPaperAt', 'position'], ['uPaperRight', 'right'], ['uPaperUp', 'up'], ['uPaperOut', 'out']]) paper[key].value.fromArray(sheet.frame[name]);
    paper.uPaperWide.value = sheet.size;
    if (measured !== sheet.high) {
      measured = sheet.high;
      const soft = softened(measured);
      measured.forEach((v, i) => high.image.data.set([v, soft[i]], i * 2));
    }
    sheet.wet.forEach((v, i) => wet.image.data.set([v, sheet.kept[i]], i * 2));
    high.needsUpdate = wet.needsUpdate = true;
    const [x, y] = sheet.corner;
    paper.uPaperFrom.value.set(x * sheet.size, y * sheet.size, -x * Math.SQRT1_2, -y * Math.SQRT1_2);
    paper.uPaperFront.value = sheet.front;
    paper.uPaperGone.value = sheet.gone;
  }
  update(0, at.look);
  return {
    object, update,
    dispose: () => [high, wet, nothing, print, ...[sheets, block_].flatMap((one) => [one.geometry, one.material, one.userData.shade])].forEach((one) => one?.dispose()),
  };
}
