import { KEYS, LIGHT_READ, LIGHT_UNIFORMS, STRAIGHT_GLSL } from './light.glsl.js';

/**
 * Gotchii in the light of the room (docs/REALROOM.md part 4.6): the same names as `LIGHT_GLSL` of ../common.js, for the same shaders, but the light is that of the
 * place. His materials keep their code; the stage puts this text in the place of that one. The strongest light at his spot is "the lamp"; the others, with their
 * shadows, are in roomLight and roomShine.
 */
export const HIS_LIGHT_GLSL = /* glsl */ `
${LIGHT_UNIFORMS}
uniform int uMain;
uniform float uHisUnit; // so many times brighter than a lamp it is there: his shaders are given that much less, and what they answer is made that much more
uniform vec4 uSilver; // a mirror behind him that looks along z: its z, half its width (0: there is none), from where up to where
uniform float uSilverAt; // and the x of its middle
uniform highp sampler2DArray uStill, uHis;
uniform mat4 uStillView[${KEYS}]; uniform mat4 uHisView[${KEYS}];
uniform vec4 uSpan[${KEYS}];
uniform vec3 uSunFrom, uSunHis;
uniform float uHim;
uniform mat4 uBack;
uniform vec3 uLampAt;
uniform float uLampWide;
${LIGHT_READ}
/** Where this fragment is in the room, and how far away. */
vec3 hereAt() { vec4 q = uBack * vec4(vec3(gl_FragCoord.xy * uVeilSize.zw, gl_FragCoord.z) * 2.0 - 1.0, 1.0); return q.xyz / q.w; }
float hereFar() { return farOf(gl_FragCoord.z); }
#ifdef STRAIGHT
${STRAIGHT_GLSL}
vec4 veil(float away) {
  vec3 p = hereAt(), n = normalize(cross(dFdx(p), dFdy(p)));
  return vec4(1.0, keyOpen(0, p, n), keyOpen(1, p, n), keyOpen(2, p, n));
}
#endif
bool isSun(int k) { return uKeyColour[k].w > 3.5; }
vec3 lampFrom(vec3 p) { return isSun(uMain) ? uKeyAt[uMain].xyz : normalize(uKeyAt[uMain].xyz - p); }
vec3 lampLight(vec3 p) { if (uKeyColour[uMain].w < 0.5) return vec3(0.0); vec3 to; float wide; return keyLight(uMain, p, to, wide) / uHisUnit; }
vec3 windowFrom() { return normalize(vec3(-1.0, 0.45, 0.1)); }
/** Where he is seen from the light at uv, against \`far\`: between the four nearest points of the map, or its points show up close as steps. */
float hisFree(int k, vec2 uv, float far) {
  vec2 size = vec2(textureSize(uHis, 0).xy), at = uv * size - 0.5, f = fract(at);
  ivec2 i = ivec2(floor(at)), top = ivec2(size) - 1;
  #define FREE_AT(x, y) smoothstep(-0.25, 0.0, texelFetch(uHis, ivec3(clamp(i + ivec2(x, y), ivec2(0), top), k), 0).r - far + 0.12)
  return mix(mix(FREE_AT(0, 0), FREE_AT(1, 0), f.x), mix(FREE_AT(0, 1), FREE_AT(1, 1), f.x), f.y);
}
float hisDepth(int k, vec3 p, vec2 off, out float far) {
  vec4 q = uHisView[k] * vec4(p, 1.0);
  far = distance(isSun(k) ? uSunHis : uKeyAt[k].xyz, p);
  return textureLod(uHis, vec3(q.xy / q.w * 0.5 + 0.5 + off, float(k)), 0.0).r;
}
/** What stands between him and the light: his own veil knows, but it is of his front alone; six looks at the map of the still room, and he is not in it. */
float lampComes(vec3 p) {
  if (uKeyColour[uMain].w < 0.5) return 0.0;
  vec4 q = uStillView[uMain] * vec4(p, 1.0);
  vec2 uv = q.xy / q.w * 0.5 + 0.5;
  if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return isSun(uMain) ? 0.0 : 1.0;
  float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832;
  float far = isSun(uMain) ? dot(uKeyAt[uMain].xyz, uSunFrom - p) : distance(uKeyAt[uMain].xyz, p), in_ = 0.0;
  float reach = 0.35 / (uSpan[uMain].x * (isSun(uMain) ? 1.0 : far));
  for (int i = 0; i < 6; i++) {
    float r = sqrt((float(i) + 0.5) / 6.0) * reach, a = float(i) * 2.39996 + turn;
    in_ += step(far - 0.4, textureLod(uStill, vec3(uv + r * vec2(cos(a), sin(a)), float(uMain)), 0.0).r);
  }
  return in_ / 6.0;
}
float lampReaches(vec3 p, vec3 n) {
  if (uKeyColour[uMain].w < 0.5) return 0.0;
  float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832;
  vec3 to; float wide;
  keyLight(uMain, p, to, wide);
  float sum = 1.0;
  if (uHim > 0.5) {
    sum = 0.0;
    vec3 q = p + n * 0.06;
    // Soft as from a lamp that is a hand away: his own bumps are a cm or two high.
    float reach = max(wide * 1.6, 0.035) / max(uSpan[uMain].y * (isSun(uMain) ? distance(uSunHis, p) : distance(uKeyAt[uMain].xyz, p)), 1e-3);
    vec4 seen = uHisView[uMain] * vec4(q, 1.0);
    vec2 uv = seen.xy / seen.w * 0.5 + 0.5;
    float far = distance(isSun(uMain) ? uSunHis : uKeyAt[uMain].xyz, q);
    for (int i = 0; i < SHADE_TAPS; i++) {
      float r = sqrt((float(i) + 0.5) / float(SHADE_TAPS)) * reach, a = float(i) * 2.39996 + turn;
      sum += hisFree(uMain, uv + r * vec2(cos(a), sin(a)), far);
    }
    sum /= float(SHADE_TAPS);
  }
  return sum * lampComes(p + n * 0.1);
}
float lampDepth(vec3 p) {
  if (uHim < 0.5) return 0.0;
  float far, d = hisDepth(uMain, p, vec2(0.0), far);
  return max(0.0, far - d);
}
/** What a mirror behind him throws back on him: each light once more, from where it stands in the glass, and the lit room. */
vec3 silverLight(vec3 p, vec3 n) {
  vec3 back = vec3(1.0, 1.0, -1.0), q = vec3(p.xy, 2.0 * uSilver.x - p.z);
  float off = p.z - uSilver.x;
  if (uSilver.y <= 0.0 || off <= 0.0) return vec3(0.0);
  vec3 sum = max(0.0, -n.z) * uSilver.y / length(vec2(uSilver.y, off)) * 1.1 * roomDiffuse(p, n * back);
  for (int k = 0; k < ${KEYS}; k++) {
    if (uKeyColour[k].w < 0.5) continue;
    vec3 to; float wide;
    vec3 light = keyLight(k, q, to, wide);
    float faces = dot(n, to * back);
    if (to.z < 0.01 || faces <= 0.0) continue;
    vec3 hit = q + to * off / to.z;
    float in_ = smoothstep(-1.5, 1.5, min(uSilver.y - abs(hit.x - uSilverAt), min(hit.y - uSilver.z, uSilver.w - hit.y)));
    if (in_ <= 0.0) continue;
    // Whether the light gets to the glass there.
    vec4 seen = uStillView[k] * vec4(hit + vec3(0.0, 0.0, 0.5), 1.0);
    vec2 uv = seen.xy / seen.w * 0.5 + 0.5;
    float far = isSun(k) ? dot(uKeyAt[k].xyz, uSunFrom - hit) : distance(uKeyAt[k].xyz, hit);
    float free = any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0))) ? (isSun(k) ? 0.0 : 1.0) : step(far - 1.5, textureLod(uStill, vec3(uv, float(k)), 0.0).r);
    sum += 0.95 * light * faces * in_ * free;
  }
  return sum;
}
vec3 roomLight(vec3 n) {
  vec3 p = hereAt();
  vec4 seen = veil(hereFar());
  vec3 sum = roomDiffuse(p, n) * seen.x;
  for (int k = 0; k < ${KEYS}; k++) {
    if (k == uMain || uKeyColour[k].w < 0.5) continue;
    vec3 to; float wide;
    vec3 light = keyLight(k, p, to, wide);
    sum += light * max(0.0, dot(n, to)) * seen[k + 1];
  }
  return (sum + silverLight(p, n)) / uHisUnit;
}
vec3 roomShine(vec3 p, vec3 d, float rough_) {
  vec3 sum = roomMirror(p, d, rough_);
  // What shines by itself is not in the cube: each light is a disc.
  float soft = 0.004 + rough_ * rough_ * 0.8;
  vec4 seen = veil(hereFar());
  for (int k = 0; k < ${KEYS}; k++) {
    if (uKeyColour[k].w < 0.5) continue;
    vec3 to; float wide;
    vec3 light = keyLight(k, p, to, wide);
    float off = length(cross(d, to)) + step(dot(d, to), 0.0) * 4.0;
    sum += light * (isSun(k) ? seen[k + 1] : mix(1.0, seen[k + 1], 0.8)) * (1.0 - smoothstep(wide - soft, wide + soft, off)) / (wide * wide + soft * soft);
  }
  return min(sum, vec3(60.0)) / uHisUnit;
}
`;

/**
 * His shaders hold what they answer under 8 for the flesh and 30 for its shine: enough for a lamp, but the sun is ten times that, and what is cut off at one height in
 * red, green and blue is no skin any more. So they work in a unit of their own, `uHisUnit` of the stage.
 */
export const inHisUnit = (fragment) => `${fragment.replace(/void main\(\s*\)/, 'void answers()')}
void main() { answers(); oLight.rgb *= uHisUnit; oShine.rgb *= uHisUnit; }`;

/**
 * The same for his hair, which is lit at its points and not at its pixels (`VERTEX_LIGHT` of ../hair/shaders.js): there is no veil to be asked, so what stands between
 * a hair and a light is asked of the map of the still room. `lampLight` and `lampThrough` come before `roomLight`, which has no point of its own.
 */
export const HAIR_LIGHT_GLSL = /* glsl */ `
${LIGHT_UNIFORMS}
uniform int uMain;
uniform highp sampler2DArray uStill, uHis;
uniform mat4 uStillView[${KEYS}]; uniform mat4 uHisView[${KEYS}];
uniform vec4 uSpan[${KEYS}];
uniform vec3 uSunFrom, uSunHis;
uniform vec3 uLampAt;
uniform float uLampWide;
${LIGHT_READ.replace(/vec4 veil\(float away\).*\n/, '')}
vec3 here_ = vec3(0.0);
bool isSun(int k) { return uKeyColour[k].w > 3.5; }
float freeOf(int k, vec3 p) {
  vec4 q = uStillView[k] * vec4(p, 1.0);
  vec2 uv = q.xy / q.w * 0.5 + 0.5;
  if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return isSun(k) ? 0.0 : 1.0;
  float far = isSun(k) ? dot(uKeyAt[k].xyz, uSunFrom - p) : distance(uKeyAt[k].xyz, p), in_ = 0.0;
  float reach = 0.3 / (uSpan[k].x * (isSun(k) ? 1.0 : far));
  for (int i = 0; i < 3; i++) in_ += step(far - 0.4, textureLod(uStill, vec3(uv + reach * vec2(cos(float(i) * 2.0944), sin(float(i) * 2.0944)), float(k)), 0.0).r);
  return in_ / 3.0;
}
vec3 lampFrom(vec3 p) { return isSun(uMain) ? uKeyAt[uMain].xyz : normalize(uKeyAt[uMain].xyz - p); }
vec3 lampLight(vec3 p) {
  here_ = p;
  if (uKeyColour[uMain].w < 0.5) return vec3(0.0);
  vec3 to; float wide;
  return keyLight(uMain, p, to, wide) * freeOf(uMain, p);
}
float lampThrough(vec3 p, float thick, float turn) {
  if (uKeyColour[uMain].w < 0.5) return 1.0;
  vec4 q = uHisView[uMain] * vec4(p, 1.0);
  float far = distance(isSun(uMain) ? uSunHis : uKeyAt[uMain].xyz, p), sum = 0.0;
  float reach = 0.12 / max(uSpan[uMain].y * far, 1e-3);
  for (int i = 0; i < 3; i++) {
    float a = float(i) * 2.0944 + turn;
    vec2 off = vec2(cos(a), sin(a)) * (0.3 + 0.35 * float(i)) * reach;
    sum += exp(-thick * max(0.0, far - textureLod(uHis, vec3(q.xy / q.w * 0.5 + 0.5 + off, float(uMain)), 0.0).r - 0.05));
  }
  return sum / 3.0;
}
vec3 windowFrom() { return normalize(vec3(-1.0, 0.45, 0.1)); }
vec3 roomLight(vec3 n) {
  vec3 sum = roomDiffuse(here_, n);
  for (int k = 0; k < ${KEYS}; k++) {
    if (k == uMain || uKeyColour[k].w < 0.5) continue;
    vec3 to; float wide;
    vec3 light = keyLight(k, here_, to, wide);
    float faces = dot(n, to);
    if (faces > 0.0) sum += light * faces * freeOf(k, here_);
  }
  return sum;
}
vec3 roomShine(vec3 p, vec3 d, float rough_) { return min(roomMirror(p, d, rough_), vec3(60.0)); }
/** What comes from the side of the window, for the shine of a hair. */
vec3 windowLight() { return 0.5 * roomDiffuse(here_, windowFrom()); }
#define uWindowColour windowLight()
`;
