import { KEYS, LIGHT_READ, LIGHT_UNIFORMS } from './light.glsl.js';

/**
 * Gotchii in the light of the room (docs/REALROOM.md part 4.6): the same names as `LIGHT_GLSL` of ../common.js, for the same shaders, but the light is that of the
 * place. His materials keep their code; the stage puts this text in the place of that one. The strongest light at his spot is "the lamp"; the others, with their
 * shadows, are in roomLight and roomShine.
 */
export const HIS_LIGHT_GLSL = /* glsl */ `
${LIGHT_UNIFORMS}
uniform int uMain;
uniform highp sampler2DArray uStill, uHis;
uniform mat4 uStillView[${KEYS}]; uniform mat4 uHisView[${KEYS}];
uniform vec4 uSpan[${KEYS}];
uniform vec3 uSunFrom, uSunHis;
uniform float uHim;
uniform mat4 uBack;
${LIGHT_READ}
/** Where this fragment is in the room, and how far away. */
vec3 hereAt() { vec4 q = uBack * vec4(vec3(gl_FragCoord.xy * uVeilSize.zw, gl_FragCoord.z) * 2.0 - 1.0, 1.0); return q.xyz / q.w; }
float hereFar() { return farOf(gl_FragCoord.z); }
bool isSun(int k) { return uKeyColour[k].w > 3.5; }
vec3 lampFrom(vec3 p) { return isSun(uMain) ? uKeyAt[uMain].xyz : normalize(uKeyAt[uMain].xyz - p); }
vec3 lampLight(vec3 p) { if (uKeyColour[uMain].w < 0.5) return vec3(0.0); vec3 to; float wide; return keyLight(uMain, p, to, wide); }
vec3 windowFrom() { return normalize(vec3(-1.0, 0.45, 0.1)); }
float hisDepth(int k, vec3 p, vec2 off, out float far) {
  vec4 q = uHisView[k] * vec4(p, 1.0);
  far = distance(isSun(k) ? uSunHis : uKeyAt[k].xyz, p);
  return textureLod(uHis, vec3(q.xy / q.w * 0.5 + 0.5 + off, float(k)), 0.0).r;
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
    for (int i = 0; i < SHADE_TAPS; i++) {
      float r = sqrt((float(i) + 0.5) / float(SHADE_TAPS)) * reach, a = float(i) * 2.39996 + turn, far;
      float d = hisDepth(uMain, q, r * vec2(cos(a), sin(a)), far);
      sum += smoothstep(-0.25, 0.0, d - far + 0.12);
    }
    sum /= float(SHADE_TAPS);
  }
  // What stands between him and the light: his own veil knows, but it is of his front alone; four looks at the map of the still room.
  vec4 q = uStillView[uMain] * vec4(p + n * 0.1, 1.0);
  vec2 uv = q.xy / q.w * 0.5 + 0.5;
  if (all(greaterThan(uv, vec2(0.0))) && all(lessThan(uv, vec2(1.0)))) {
    float far = isSun(uMain) ? dot(uKeyAt[uMain].xyz, uSunFrom - p) : distance(uKeyAt[uMain].xyz, p), in_ = 0.0;
    float reach = 0.35 / (uSpan[uMain].x * (isSun(uMain) ? 1.0 : far));
    for (int i = 0; i < 6; i++) {
      float r = sqrt((float(i) + 0.5) / 6.0) * reach, a = float(i) * 2.39996 + turn;
      in_ += step(far - 0.4, textureLod(uStill, vec3(uv + r * vec2(cos(a), sin(a)), float(uMain)), 0.0).r);
    }
    sum *= in_ / 6.0;
  } else if (isSun(uMain)) sum = 0.0;
  return sum;
}
float lampDepth(vec3 p) {
  if (uHim < 0.5) return 0.0;
  float far, d = hisDepth(uMain, p, vec2(0.0), far);
  return max(0.0, far - d);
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
  return sum;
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
    sum += light * mix(1.0, seen[k + 1], 0.8) * (1.0 - smoothstep(wide - soft, wide + soft, off)) / (wide * wide + soft * soft);
  }
  return min(sum, vec3(60.0));
}
`;
