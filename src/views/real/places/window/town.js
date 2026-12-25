import * as THREE from 'three';
import { pass, picture } from '../../world/gpu.js';
import { OUT_GLSL } from '../../world/materials.js';
import { NOISE_GLSL } from '../../world/noise.glsl.js';
import { townShapes } from './townShapes.js';

/**
 * What lies outside of the window (docs/REALROOM.md part 8, window): the sky of the hour and of the weather, wet roofs, chimneys, trees, the town down the slope. It
 * is painted into one picture when the hour or the weather has moved on, twelve times through an open lens, so that what is far lies as softly as behind a real one and
 * every lamp is a round spot; that picture stands 25 m behind the panes. Only the rain falls live. The glass (glass.js) is in it as well: what is seen swims a little.
 *
 * `VIEW`: the part of the outside that is painted, as slopes from `EYE`: to the left and right, down and up. Beside it there is only the sky.
 */
const EYE = [0, 28, 20];
const VIEW = { x: [-1.62, 1.62], y: [-0.56, 0.96] };
const AWAY = 2500;
/** For each level: the picture, the sky, the shadow of the sun, how often it is painted. */
const SIZE = { 1: [2048, 960, 2048, 1536, 12], 2: [1536, 720, 1024, 1024, 8], 4: [1024, 480, 1024, 768, 6] };
/** Half the width of a spot far away, in slopes: how open the lens is. */
const SOFT = 0.0016;

/** For everything that looks out: `townAt(way)`, and `skyIn(way)`: linear light. */
export const LOOK_GLSL = /* glsl */ `
uniform sampler2D uTown, uSky; uniform vec4 uTownView; uniform float uFlash;
vec3 skyIn(vec3 d) { return textureLod(uSky, vec2(atan(d.x, -d.z) / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 1.5707963 * 0.94 + 0.06), 0.0).rgb; }
vec3 townAt(vec3 d, float dull) {
  vec3 c = skyIn(normalize(vec3(d.x, max(d.y, 0.004), d.z)));
  if (d.z < -0.05) {
    vec2 q = (d.xy / -d.z - uTownView.xy) / uTownView.zw;
    vec2 e = min(q, 1.0 - q);
    c = mix(c * (d.y < 0.0 ? 0.35 : 1.0), textureLod(uTown, clamp(q, 0.0, 1.0), dull).rgb, smoothstep(0.0, 0.03, min(e.x, e.y)));
  } else if (d.y < 0.0) c *= 0.3;
  return c * (1.0 + uFlash);
}`;

const SKY = /* glsl */ `
uniform vec3 uTop, uMiddle, uLow, uSunTo, uSunColour; uniform float uStars, uRain, uStorm, uHour, uDay; out vec4 o;
${NOISE_GLSL}
float puff(vec2 p) { return rough(p, ivec2(1024), 7, 3); }
void main() {
  float az = (vUv.x - 0.5) * 6.2831853, el = (vUv.y - 0.06) / 0.94 * 1.5707963;
  vec3 d = vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el));
  float up = max(d.y, 0.0);
  vec3 c = mix(mix(uLow, uMiddle, smoothstep(0.0, 0.26, up)), uTop, smoothstep(0.20, 0.80, up));
  float near = max(0.0, dot(d, uSunTo)), low = 1.0 - smoothstep(0.0, 0.30, uSunTo.y);
  // Haze lights up round the sun, wide and close; low, it goes along the horizon.
  c += uSunColour * (0.012 * pow(near, 5.0) + 0.030 * pow(near, 32.0) + 0.09 * pow(near, 260.0)) * (1.0 + 0.8 * low * exp(-up * 9.0));
  float disc = smoothstep(0.99985, 0.99993, near);
  // The clouds lie on a ceiling: the further, the flatter. Heaps with a lit side, and above them torn veils.
  float ceiling = 1.0 / (up + 0.055);
  vec2 at = d.xz * ceiling * 0.62 + vec2(uHour * 0.21 + 60.0, 40.0);
  float form = puff(at * 1.15), big = rough(at * 0.42 + 9.0, ivec2(1024), 3, 8);
  float thick = form * 0.85 + big * 0.55;
  float cover = mix(0.13, -0.60, uRain);
  float heap = smoothstep(cover, cover + mix(0.16, 0.5, uRain), thick);
  vec2 aside = normalize(uSunTo.xz + 1e-4) * 0.16;
  float before = puff((at + aside) * 1.15) * 0.85 + rough((at + aside) * 0.42 + 9.0, ivec2(1024), 3, 8) * 0.55;
  float lit = clamp(0.55 + 1.9 * (thick - before) - 0.7 * smoothstep(cover + 0.1, cover + 0.7, thick), 0.0, 1.0);
  vec3 grey = mix(uMiddle, uLow, 0.55);
  float bright = dot(grey, vec3(0.3, 0.55, 0.15));
  vec3 dark = mix(grey * vec3(0.62, 0.62, 0.66), vec3(bright) * vec3(0.44, 0.47, 0.52), 0.5);
  vec3 light = mix(vec3(bright) * 1.25, grey * 1.15, 0.5) + uSunColour * (0.055 + 0.10 * pow(near, 6.0) + 0.05 * low);
  // Thin at their edges, where the sun gets through them.
  light += uSunColour * 0.10 * (1.0 - smoothstep(0.0, 0.25, thick - cover)) * pow(near, 3.0);
  vec3 cloud = mix(dark, light, lit);
  if (uRain > 0.0) {
    // One lid of cloud, in folds; under it rags.
    float fold = 0.5 + 0.55 * form + 0.45 * big;
    cloud = 0.62 * vec3(bright) * vec3(0.92, 0.97, 1.05) * mix(0.38, 1.18, smoothstep(0.05, 0.95, fold)) * (0.82 + 0.35 * smoothstep(0.30, 0.0, up));
    float rag = smoothstep(0.12, 0.42, puff(at * vec2(2.1, 3.0) + 77.0)) * smoothstep(0.02, 0.2, up);
    cloud *= (1.0 - 0.42 * rag) * mix(1.0, mix(0.42, 0.75, smoothstep(0.35, 0.0, up)), uStorm);
  }
  float far = smoothstep(0.012, 0.075, up);
  c = mix(c, cloud, heap * mix(0.35, 1.0, far) * mix(0.93, 1.0, uRain));
  float veil_ = smoothstep(0.05, 0.6, rough(at * vec2(0.8, 2.6) + 300.0, ivec2(1024), 6, 21) + 0.22) * smoothstep(0.05, 0.35, up) * (1.0 - uRain);
  c = mix(c, light * 0.9, veil_ * 0.28 * (1.0 - heap));
  float open = 1.0 - max(heap, uRain);
  c += uSunColour * 22.0 * disc * open;
  if (uStars > 0.0) {
    vec2 s = vec2(az * cos(el), el) * 150.0;
    vec3 h = rand(ivec2(floor(s)) + 900, 5);
    vec2 q = fract(s) - 0.25 - 0.5 * h.yz;
    c += 0.2 * uStars * open * step(0.955, h.x) * exp(-55.0 * dot(q, q)) * (0.02 + 0.55 * pow(h.y, 7.0)) * vec3(0.9, 0.95, 1.1) * smoothstep(0.02, 0.2, up);
    // The moon, where the 3D has it: high on the right.
    vec3 m = normalize(vec3(0.50, 0.42, -0.76));
    float moon = dot(d, m);
    c += 0.2 * uStars * (vec3(0.10, 0.11, 0.13) * pow(max(moon, 0.0), 900.0) + vec3(0.02, 0.022, 0.03) * pow(max(moon, 0.0), 30.0)) * (0.4 + 0.6 * open);
    vec3 side = normalize(cross(m, vec3(0.0, 1.0, 0.0))), over = cross(side, m);
    vec2 on = vec2(dot(d, side), dot(d, over)) / 0.0105;
    float face = smoothstep(1.0, 0.93, length(on)) * smoothstep(-0.25, 0.1, sqrt(max(0.0, 1.0 - on.y * on.y)) * 0.55 + on.x);
    c = mix(c, vec3(0.42, 0.40, 0.35) * (0.75 + 0.5 * bumps(on * 1.7 + 20.0, ivec2(64), 3)), face * uStars * (0.25 + 0.75 * open) * step(0.0, moon));
    // The town throws light at what hangs over it.
    c += 0.2 * uStars * vec3(0.020, 0.0125, 0.006) * exp(-up * 7.0) * (0.5 + 1.2 * heap);
  }
  o = vec4(max(c, 0.0), 1.0);
}`;

const VERTEX = 'out vec3 vAt; out vec3 vOut; out vec2 vCm; flat out vec3 vKind; in vec3 kind; void main() { vAt = position; vOut = normal; vCm = uv; vKind = kind; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';

const TOWN = /* glsl */ `
in vec3 vAt; in vec3 vOut; in vec2 vCm; flat in vec3 vKind; out vec4 o;
uniform vec3 uEye, uDayLight, uSunTo, uSunColour, uLow, uMiddle; uniform float uLit, uRain, uWet, uNight, uMist, uSpan, uHour;
uniform sampler2D uSky; uniform highp sampler2D uShade; uniform mat4 uSunView;
${NOISE_GLSL}
vec3 skyIn(vec3 d) { return textureLod(uSky, vec2(atan(d.x, -d.z) / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 1.5707963 * 0.94 + 0.06), 0.0).rgb; }
/** Bricks or blocks: x: 0 in the joint … 1; yzw: chance of this one. */
vec4 blocks(vec2 q, vec2 size, float joint, float turn, int seed) {
  float line = floor(q.y / size.y);
  q.x += size.x * turn * mod(line, 2.0);
  vec2 c = floor(q / size), m = q - c * size;
  vec2 e = min(m, size - m);
  float w = fwidth(q.y) * 0.8 + 0.01;
  return vec4(smoothstep(joint - w, joint + w, min(e.x, e.y)), rand(ivec2(c), seed));
}
float sunIn(vec3 p, vec3 n) {
  vec4 q = uSunView * vec4(p + n * 5.0, 1.0);
  vec3 s = q.xyz / q.w * 0.5 + 0.5;
  if (s.x < 0.0 || s.y < 0.0 || s.x > 1.0 || s.y > 1.0) return 1.0;
  return step(s.z - 0.0007, texture(uShade, s.xy).r);
}
void main() {
  vec3 n = normalize(vOut), v = normalize(uEye - vAt);
  if (dot(n, v) < 0.0) n = -n;
  int kind = int(vKind.x + 0.5), seed = int(vKind.y);
  float open = vKind.z, far = distance(uEye, vAt);
  vec3 h = rand(ivec2(seed, 3), 11), hh = rand(ivec2(seed, 9), 17);
  vec2 q = vCm; float wide = fwidth(q.x) + fwidth(q.y);
  float slow = rough(q / 260.0 + float(seed), ivec2(512), 5, seed), fine = rough(q / 23.0, ivec2(512), 4, seed + 1) * smoothstep(30.0, 4.0, wide);
  vec3 tint = vec3(0.3), glow = vec3(0.0); float shine = 0.0, dull = 0.6; vec3 lean = vec3(0.0);
  float wet = kind == 8 ? uWet * 0.12 : uWet;
  if (kind == 0 || kind == 2) {
    vec4 b = blocks(q, vec2(22.5, 7.5), 0.55, 0.5, seed);
    vec3 base = h.y < 0.5 ? hex(0x8a5342) : h.y < 0.8 ? hex(0x9a7a5e) : hex(0x7a4a40);
    tint = base * (0.72 + 0.55 * b.y) * mix(vec3(1.0), vec3(0.8, 0.78, 0.85), step(0.86, b.z));
    tint = mix(hex(0x8f877c) * 0.9, tint, mix(0.85, b.x, smoothstep(16.0, 5.0, wide)));
    tint *= 1.0 + 0.45 * slow + 0.25 * fine;
    if (kind == 2) tint *= mix(0.38, 0.95, smoothstep(190.0, 20.0, q.y - 40.0 * slow)); // soot
    shine = 0.10; wet *= 0.6;
  } else if (kind == 1) {
    // Slates: each a little other, some slipped, moss and lichen in the wet corners.
    float row = floor(q.y / 19.0); vec2 r = vec2(q.x + 13.0 * mod(row, 2.0), q.y);
    vec2 c = floor(r / vec2(26.0, 19.0)), m = r - c * vec2(26.0, 19.0);
    vec3 k = rand(ivec2(c), seed);
    float slip = step(0.985, k.x) * 5.0, detail = smoothstep(26.0, 6.0, wide);
    float under = 1.0 - smoothstep(0.0, 2.6 + wide * 0.5, m.y + slip), side = 1.0 - smoothstep(0.3, 0.8 + wide * 0.5, min(m.x, 26.0 - m.x));
    tint = mix(hex(0x565a66), hex(0x6b6468), h.x) * mix(1.0, 0.62 + 0.72 * k.y, detail);
    tint = mix(tint, hex(0x6a5a58), 0.6 * step(0.8, k.z) * detail);
    tint *= mix(0.80, 1.0 - (0.62 * under + 0.35 * side * (1.0 - under)), detail);
    float moss = smoothstep(0.12, 0.45, slow + 0.35 * fine + 0.25 * under + 0.10 * hh.x);
    tint = mix(tint, mix(hex(0x5c6238), hex(0x8b8a5c), 0.5 + fine), 0.62 * moss);
    tint = mix(tint, hex(0xa9a898), 0.45 * smoothstep(0.30, 0.42, rough(q / 31.0, ivec2(512), 3, seed + 4)) * detail);
    lean = vec3(k.x - 0.5, 0.0, k.y - 0.5) * 0.10 * detail;
    shine = 0.55 * (1.0 - 0.7 * moss); dull = 0.30 + 0.35 * k.z;
  } else if (kind == 11) {
    float row = floor(q.y / 30.0); vec2 r = vec2(q.x, q.y);
    vec2 c = floor(r / vec2(21.0, 30.0)), m = r - c * vec2(21.0, 30.0);
    vec3 k = rand(ivec2(c), seed);
    float detail = smoothstep(30.0, 7.0, wide), wave = sin(m.x / 21.0 * 6.2831853);
    float under = 1.0 - smoothstep(0.0, 4.0, m.y);
    tint = mix(hex(0xa3563c), hex(0x8a4a38), h.x) * mix(1.0, 0.66 + 0.6 * k.y, detail) * (1.0 + 0.4 * slow);
    tint *= mix(0.55, 1.0 + 0.34 * wave - 0.18 - 0.45 * under, detail);
    float moss = smoothstep(0.16, 0.5, slow + 0.4 * fine + 0.2 * under - 0.15 * wave * detail);
    tint = mix(tint, hex(0x5a5c3a), 0.62 * moss);
    tint = mix(tint, hex(0x4a3a36), 0.35 * smoothstep(0.1, 0.5, fine));
    lean = vec3(cos(m.x / 21.0 * 6.2831853) * 0.35, 0.0, 0.0) * detail; shine = 0.25 * (1.0 - moss); dull = 0.55;
  } else if (kind == 3) { tint = mix(hex(0xa05a40), hex(0x8a6a50), h.x) * (0.7 + 0.5 * h.y) * (1.0 + 0.5 * fine); shine = 0.15; }
  else if (kind == 4) { tint = mix(hex(0x7d828a), hex(0x5e626a), 0.5 + slow) * (1.0 + 0.3 * fine); shine = 0.4; dull = 0.45; }
  else if (kind == 5) { tint = mix(hex(0xc9c4b8), hex(0x8f9a94), step(0.6, h.x) * 0.7) * (0.9 + 0.3 * slow); shine = 0.12; wet *= 0.5; }
  else if (kind == 7) {
    tint = mix(hex(0x55603c), hex(0x3f3d3a), smoothstep(-0.05, 0.12, slow)) * (0.8 + 0.8 * fine + 0.4 * rough(q / 900.0, ivec2(512), 5, 6));
    if (seed == 1) tint = hex(0x514e4d) * (0.85 + 0.5 * slow + 0.3 * fine), shine = 0.3;
  } else if (kind == 8) { tint = mix(hex(0x4a5c2c), hex(0x7d7a38), h.y) * (0.7 + 0.6 * h.x); if (hh.z > 0.86) tint = hex(0x9a6a2c) * (0.7 + 0.5 * h.x); shine = 0.02; }
  else if (kind == 9) { tint = hex(0x6a5a4c) * (0.75 + 0.6 * rough(vec2(q.x / 2.0, q.y / 60.0), ivec2(512), 3, seed)); shine = 0.08; }
  else if (kind == 10) {
    tint = (h.y < 0.4 ? hex(0xc8bca6) : h.y < 0.7 ? hex(0xb9a98f) : hex(0xb7b2ac)) * (0.95 + 0.35 * slow + 0.12 * fine);
    tint *= 1.0 - 0.35 * smoothstep(0.0, 0.5, rough(vec2(q.x / 14.0, q.y / 260.0), ivec2(512), 4, seed + 2)); // where water ran down
    shine = 0.08; wet *= 0.7;
  } else if (kind == 12) { tint = mix(hex(0x5f6e4e), hex(0x4a5a48), 0.5 + slow); open = 1.0; }
  else if (kind == 13) { tint = hex(0x3a3634); shine = 0.3; }
  if (kind != 6) tint *= mix(1.0, 0.52, wet * 0.8);
  vec3 up = normalize(n + lean);
  // The light of the sky, less where walls stand round, a little green or red back from below.
  vec3 day = uDayLight * (0.52 + 0.48 * n.y) * open + uDayLight * vec3(0.16, 0.14, 0.11) * (0.5 - 0.5 * n.y);
  // Towards the sun the sky gives more.
  day *= 1.0 + 0.5 * dot(n, normalize(vec3(uSunTo.x, 0.0, uSunTo.z))) * (1.0 - uRain) * step(0.001, uSunColour.g);
  float sun_ = max(0.0, dot(up, uSunTo));
  float reaches = uSunColour.r > 0.01 ? sunIn(vAt, n) : 0.0;
  if (kind == 8) sun_ = 0.10 + 0.38 * max(0.0, dot(n, uSunTo)), sun_ += 0.22 * pow(max(0.0, dot(-v, uSunTo)), 3.0);
  vec3 light = day + uSunColour * sun_ * reaches * (kind == 8 ? open : 1.0);
  // At night: the lamps down in the streets, and the moon.
  float street = exp(-max(0.0, vAt.y + 420.0 + max(0.0, far - 2600.0) * 0.045) / 330.0);
  light += uNight * 0.045 * (vec3(0.34, 0.185, 0.065) * street * (0.35 + 0.65 * pow(0.5 + 0.5 * sin(vAt.x / 640.0 + 1.3 * sin(vAt.z / 1900.0)), 3.0)) * (n.y < 0.4 ? 1.0 : 0.25)
    + vec3(0.020, 0.025, 0.036) * max(0.0, dot(n, vec3(0.50, 0.55, 0.36))) + vec3(0.006, 0.006, 0.008));
  vec3 c = tint * light;
  float nv = clamp(dot(up, v), 0.02, 1.0);
  if (kind == 6) {
    // A pane: the sky behind us in it, darkness, a net curtain, or somebody's lamp.
    vec3 r = reflect(-v, normalize(n + 0.03 * (hh - 0.5)));
    r.y = abs(r.y) + 0.04;
    float f = 0.06 + 0.94 * pow(1.0 - nv, 5.0);
    c = vec3(0.02) * day;
    vec2 at = vec2(q.x / 78.0, q.y / 128.0) - 0.5;
    float net = smoothstep(0.18, 0.44, abs(at.x) + 0.03 * sin(q.x * 0.8));
    if (h.z > 0.4) c = mix(c, vec3(0.42, 0.40, 0.37) * day * 0.55 * (0.8 + 0.2 * sin(q.x * 1.3)), max(net, step(h.y, 0.3) * 0.8));
    if (h.x < uLit + 0.40 * uNight) {
      vec3 warm = mix(vec3(1.0, 0.50, 0.17), vec3(0.95, 0.68, 0.38), h.y);
      if (hh.x > 0.86) warm = vec3(0.35, 0.55, 1.0) * 0.6;
      float lamp = exp(-3.5 * length(at * vec2(0.9, 1.1) - vec2(hh.y - 0.5, 0.15) * 0.7));
      glow = warm * (0.16 + 0.9 * lamp) * (0.55 + 0.75 * hh.z) * (0.40 + 0.60 * (1.0 - net)) * mix(0.85, 0.22, uNight);
    }
    c += f * skyIn(normalize(r)) * open;
    if (open > 0.95) c += 0.25 * skyIn(normalize(r)) * f;
  } else {
    float film = max(shine, wet * 0.95);
    float rougher = mix(dull, 0.14, wet);
    vec3 r = reflect(-v, normalize(mix(n, up, 0.6)));
    float f = film * (0.035 + 0.965 * pow(1.0 - nv, 5.0));
    if (r.y > -0.1) c += f * open * mix(uDayLight * 0.5 + uNight * vec3(0.004), skyIn(normalize(vec3(r.x, max(r.y, 0.03), r.z))), 1.0 - 0.6 * rougher) * smoothstep(-0.1, 0.12, r.y);
    vec3 half_ = normalize(v + uSunTo);
    float a = rougher * rougher + 0.02, d = pow(max(dot(up, half_), 0.0), 2.0) * (a * a - 1.0) + 1.0;
    c += uSunColour * reaches * step(0.0, dot(n, uSunTo)) * film * (0.04 + 0.96 * pow(1.0 - max(dot(v, half_), 0.0), 5.0)) * min(a * a / (d * d) * 0.25 / max(nv, 0.15), 6.0);
  }
  c += glow;
  // Air: it takes the colour of the sky low down, and glows towards the sun.
  vec3 way = -v;
  float air = 1.0 - exp(-far * uMist * (1.0 + 0.9 * exp(-max(0.0, vAt.y + 500.0) / 500.0)));
  float near = max(0.0, dot(way, uSunTo));
  vec3 haze = mix(uLow, uMiddle, 0.15) * mix(0.92, 0.46, uRain) * mix(1.0, 0.45, uNight) + uSunColour * (0.010 * pow(near, 5.0) + 0.020 * pow(near, 32.0));
  c = mix(c, haze, clamp(air, 0.0, 1.0));
  o = vec4(max(c, 0.0), 1.0);
}`;

/** → { uniforms, now, sheet }: uniforms for LOOK_GLSL; the picture is made anew, a look a frame, when the hour or the weather has moved. */
export function createTown(kit, world) {
  const { gpu, sources, stale, work } = world;
  const { renderer } = gpu;
  const [w, h, skyWide, shade, times] = SIZE[kit.level.tiles] ?? SIZE[2];
  const many = { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true };
  let town = picture(8, 4);
  let sky = picture(8, 4, { wrapS: THREE.RepeatWrapping });
  const uniforms = {
    uTown: { value: town.texture }, uSky: { value: sky.texture }, uFlash: { value: 0 },
    uTownView: { value: [VIEW.x[0], VIEW.y[0], VIEW.x[1] - VIEW.x[0], VIEW.y[1] - VIEW.y[0]] },
  };
  const now = {
    uTop: { value: [1, 1, 1] }, uMiddle: { value: [1, 1, 1] }, uLow: { value: [1, 1, 1] }, uSunTo: { value: new THREE.Vector3(0, 1, 0) }, uSunColour: { value: new THREE.Vector3() }, uDayLight: { value: [1, 1, 1] },
    uStars: { value: 0 }, uRain: { value: 0 }, uStorm: { value: 0 }, uWet: { value: 0 }, uHour: { value: 12 }, uLit: { value: 0 }, uNight: { value: 0 }, uMist: { value: 1 / 40000 }, uDay: { value: 1 },
  };
  /** The same two for the picture that is being made. */
  const painted = { uSky: { value: null }, uTownView: { value: [...uniforms.uTownView.value] } };
  const skyPass = pass(now, SKY);
  const shapes = townShapes(kit.level.dense);
  const eye = new THREE.Camera();
  const scene = new THREE.Scene();
  const townPaint = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: VERTEX, fragmentShader: TOWN,
    uniforms: { ...now, uEye: { value: new THREE.Vector3(...EYE) }, uSky: painted.uSky, uShade: { value: null }, uSunView: { value: new THREE.Matrix4() }, uSpan: { value: 1 } },
  });
  const all = new THREE.Mesh(shapes, townPaint);
  all.frustumCulled = false;
  scene.add(all);
  const back = pass(painted, `uniform sampler2D uSky; uniform vec4 uTownView; out vec4 o; void main() { vec3 d = normalize(vec3(uTownView.xy + vUv * uTownView.zw, -1.0));
    o = vec4(textureLod(uSky, vec2(atan(d.x, -d.z) / 6.2831853 + 0.5, asin(d.y) / 1.5707963 * 0.94 + 0.06), 0.0).rgb, 1.0); }`);
  const add = pass({ uFrom: { value: null }, uShare: { value: 1 } }, 'uniform sampler2D uFrom; uniform float uShare; out vec4 o; void main() { o = vec4(min(texture(uFrom, vUv).rgb, vec3(400.0)) * uShare, 1.0); }', { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation });
  const depthOnly = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'void main() { gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }' });
  const fromSun = new THREE.OrthographicCamera(-3600, 3600, 2600, -2600, 10, 24000);

  function light() {
    const { sky: s } = sources;
    const { weather, hour } = kit.state;
    const [rain, storm] = [weather === 'fair' ? 0 : 1, weather === 'storm'];
    // Who is used to the dark of the room sees that it is darker still outside.
    const dim = THREE.MathUtils.lerp(1, 0.145, THREE.MathUtils.clamp(1 - s.day * 40, 0, 1));
    [now.uTop.value, now.uMiddle.value, now.uLow.value] = s.bands.map((band) => {
      // The 3D's colours of the evening, a third greyer: air is not paint.
      const grey = 0.3 * band[0] + 0.55 * band[1] + 0.15 * band[2];
      return band.map((v) => (v + (grey - v) * 0.30) * dim);
    });
    // From the plan of the room to the place's frame: the window's −x is −z here.
    const [x, y, z] = s.toSun;
    now.uSunTo.value.set(-z, y, x);
    now.uSunColour.value.set(...s.sun);
    now.uDayLight.value = s.sky.map((v) => v * dim);
    const night = THREE.MathUtils.clamp(s.stars + (rain ? 1 - Math.min(1, s.day * 8) : 0), 0, 1);
    Object.assign(now.uStars, { value: s.stars });
    now.uRain.value = rain;
    now.uStorm.value = storm ? 1 : 0;
    now.uWet.value = rain ? 1 : 0.22;
    now.uHour.value = hour;
    now.uLit.value = rain && s.day > 0.02 ? Math.max(s.lit, 0.3) : s.lit;
    now.uNight.value = night;
    now.uDay.value = s.day;
    const low = 1 - THREE.MathUtils.smoothstep(y, 0.1, 0.5);
    now.uMist.value = storm ? 1 / 17000 : rain ? 1 / 24000 : THREE.MathUtils.lerp(1 / 52000, 1 / 30000, low * (1 - night));
  }
  /** Between two of its steps the stage draws with the card as it finds it. */
  function leaving(draw) {
    const kept = { target: renderer.getRenderTarget(), clear: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha() };
    renderer.setClearColor(0x000000, 0);
    draw();
    renderer.setRenderTarget(kept.target);
    renderer.setClearColor(kept.clear, kept.alpha);
  }
  /** One look through the lens for every step: the old picture stays until the new one is done. */
  function* paint() {
    const [next, above] = [picture(w, h, many), picture(skyWide, Math.round(skyWide * 0.375), { wrapS: THREE.RepeatWrapping })];
    const depth = new THREE.DepthTexture(shade, shade, THREE.UnsignedIntType);
    const shadow = picture(shade, shade, { type: THREE.UnsignedByteType, depthBuffer: true, depthTexture: depth, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const one = picture(w, h, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const mine = [next, above];
    const u = townPaint.uniforms;
    try {
      light();
      leaving(() => {
        gpu.draw(skyPass, above);
        painted.uSky.value = above.texture;
        if (now.uSunColour.value.x > 0.01) {
          fromSun.position.set(0, -200, -3400).addScaledVector(now.uSunTo.value, 9000);
          fromSun.lookAt(0, -200, -3400);
          fromSun.updateMatrixWorld();
          fromSun.updateProjectionMatrix();
          scene.overrideMaterial = depthOnly;
          renderer.setRenderTarget(shadow);
          renderer.clear(true, true, false);
          renderer.render(scene, fromSun);
          scene.overrideMaterial = null;
          u.uSunView.value.multiplyMatrices(fromSun.projectionMatrix, fromSun.matrixWorldInverse);
        }
        renderer.setRenderTarget(next);
        renderer.clear(true, false, false);
      });
      yield;
      eye.position.set(...EYE);
      eye.updateMatrixWorld();
      eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
      add.uniforms.uShare.value = 1 / times;
      const n = 100;
      for (let i = 0; i < times; i++) {
        const [r, a] = [SOFT * Math.sqrt((i + 0.5) / times), i * 2.39996];
        const [dx, dy] = [r * Math.cos(a), r * Math.sin(a)];
        eye.projectionMatrix.makePerspective((VIEW.x[0] + dx) * n, (VIEW.x[1] + dx) * n, (VIEW.y[1] + dy) * n, (VIEW.y[0] + dy) * n, n, 120000);
        eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
        painted.uTownView.value[0] = VIEW.x[0] + dx;
        painted.uTownView.value[1] = VIEW.y[0] + dy;
        u.uShade.value = depth;
        leaving(() => {
          renderer.setRenderTarget(one);
          renderer.clear(true, true, false);
          gpu.draw(back, one);
          renderer.render(scene, eye);
          add.uniforms.uFrom.value = one.texture;
          // The small pictures of it are made once, with the last look.
          next.texture.generateMipmaps = i === times - 1;
          gpu.draw(add, next);
        });
        if (i < times - 1) yield;
      }
      [[town, next], [sky, above]].forEach(([old, fresh], i) => {
        old.dispose();
        mine[i] = null;
        if (i) sky = fresh;
        else town = fresh;
      });
      uniforms.uTown.value = town.texture;
      uniforms.uSky.value = sky.texture;
      stale.probe = true;
    } finally {
      u.uShade.value = null;
      for (const it of [depth, shadow, one, ...mine]) it?.dispose();
    }
  }
  let last = null;
  function repaint() {
    const key = [Math.round(kit.state.hour * 30), kit.state.weather, Math.max(...sources.sky.sky) > 0].join();
    if (key === last) return;
    last = key;
    const old = work.findIndex(({ name }) => name === 'town');
    if (old >= 0) work.splice(old, 1)[0].steps.return();
    work.push({ name: 'town', steps: paint() });
  }

  // The picture itself, far behind the panes; the rain falls before it, in three depths.
  const shown = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide,
    uniforms: { ...uniforms, uFrom: { value: new THREE.Vector3(...EYE) }, uPlace: { value: new THREE.Matrix4() }, uTime: { value: 0 }, uFalls: { value: 0 }, uFallLight: { value: [1, 1, 1] }, uSwims: { value: 0.0022 } },
    vertexShader: 'uniform mat4 uPlace; out vec3 vAt; out vec3 vSeen; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vAt = (uPlace * p).xyz; vSeen = (uPlace * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `${OUT_GLSL}${NOISE_GLSL}${LOOK_GLSL}
      uniform vec3 uFrom, uFallLight; uniform float uTime, uFalls, uSwims; in vec3 vAt; in vec3 vSeen;
      void main() {
        vec3 ray = normalize(vAt - vSeen);
        // Where it goes through the glass, which is old and not even.
        vec3 on = vSeen + ray * ((-17.5 - vSeen.z) / ray.z);
        vec2 g = on.xy;
        vec2 swim = vec2(sin(g.y * 0.31 + 1.7 * sin(g.x * 0.13)) + 0.5 * sin(g.y * 0.83 + g.x * 0.35), 0.7 * sin(g.x * 0.21 + 1.3 * sin(g.y * 0.17 + 2.0)) + 0.4 * sin(g.x * 0.71 - g.y * 0.2));
        vec3 d = normalize(vAt - uFrom);
        d.xy += swim * uSwims;
        vec3 c = townAt(d, 0.0);
        if (uFalls > 0.0) {
          float veil_ = 0.0;
          for (int i = 0; i < 3; i++) {
            float k = float(i), size = 26.0 * pow(1.75, k);
            vec2 q = d.xy / -d.z * size * vec2(1.0, 0.085);
            q.x += q.y * 0.55 * (1.0 + 0.2 * k);
            q.y += uTime * (2.4 - 0.45 * k) * uFalls;
            vec3 r = rand(ivec2(floor(vec2(q.x * 2.0, q.y + 7.31 * rand(ivec2(floor(q.x * 2.0), 3), i).x))), 40 + i);
            float along = fract(q.y + 7.31 * rand(ivec2(floor(q.x * 2.0), 3), i).x), side = abs(fract(q.x * 2.0) - 0.3 - 0.4 * r.y);
            veil_ += step(r.x, 0.42) * smoothstep(0.10 + 0.03 * k, 0.0, side) * smoothstep(0.0, 0.25, along) * smoothstep(0.62, 0.35, along) * (0.10 - 0.02 * k);
          }
          c = mix(c, uFallLight, min(veil_ * uFalls, 0.4));
        }
        oLight = vec4(0.0); oShine = vec4(c, 1.0);
      }`,
  });
  const sheet = kit.put(new THREE.PlaneGeometry(24000, 24000), shown, { at: [EYE[0], EYE[1], EYE[2] - AWAY], casts: false, seen: false, order: 2, name: 'outside' });
  sheet.frustumCulled = false;
  // What was made here goes with the place.
  sheet.dispose = () => [town, sky, skyPass, townPaint, back, add, depthOnly, shapes].forEach((it) => it.dispose());
  // The simple street of the room is not needed: its picture is kept as small as it can be, and is never drawn.
  const { roomRoot } = world;
  const street = roomRoot.getObjectByName('street');
  if (street) {
    street.layers.disableAll();
    street.material.uniforms.uFrom.value.renderTarget?.setSize(4, 4);
  }
  const place = new THREE.Matrix4();
  world.roomKit.every(repaint);
  kit.every((seconds) => {
    shown.uniforms.uPlace.value.copy(place.copy(world.root.matrixWorld).invert());
    shown.uniforms.uTime.value += seconds;
    const { weather, flags } = kit.state;
    shown.uniforms.uFalls.value = weather === 'storm' ? 1.5 : weather === 'rain' ? 1 : 0;
    const s = sources.sky.bands[2];
    shown.uniforms.uFallLight.value = s.map((v) => v * 0.9 + 0.002);
    uniforms.uFlash.value = (flags.sky?.flash ?? 0) * 2.5;
  });
  return { uniforms, now, sheet };
}
