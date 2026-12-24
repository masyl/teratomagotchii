/** Noise for the skin, GLSL 3. Whole numbers inside, so that every card gives the same skin. `uSeed`: an int. */
export const NOISE_GLSL = /* glsl */ `
uniform int uSeed;
/** pow() knows no number under 0. */
float square(float x) {
  return x * x;
}
uvec3 mixed(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
/** Three numbers, 0 … 1, of a cell. */
vec3 random3(vec3 cell) {
  return vec3(mixed(uvec3(ivec3(cell) + 65536 + uSeed))) * (1.0 / 4294967295.0);
}
/** Smooth noise with its slope: x −1 … 1, yzw its gradient. */
vec4 waves(vec3 x) {
  vec3 i = floor(x), f = x - i;
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec3 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  vec3 g[8];
  float v[8];
  for (int k = 0; k < 8; k++) {
    vec3 c = vec3(k & 1, (k >> 1) & 1, k >> 2);
    g[k] = random3(i + c) * 2.0 - 1.0;
    v[k] = dot(g[k], f - c);
  }
  float k1 = v[1] - v[0], k2 = v[2] - v[0], k3 = v[4] - v[0];
  float k4 = v[0] - v[1] - v[2] + v[3], k5 = v[0] - v[2] - v[4] + v[6], k6 = v[0] - v[1] - v[4] + v[5];
  float k7 = -v[0] + v[1] + v[2] - v[3] + v[4] - v[5] - v[6] + v[7];
  float value = v[0] + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z;
  vec3 slope = g[0] + u.x * (g[1] - g[0]) + u.y * (g[2] - g[0]) + u.z * (g[4] - g[0])
    + u.x * u.y * (g[0] - g[1] - g[2] + g[3]) + u.y * u.z * (g[0] - g[2] - g[4] + g[6]) + u.z * u.x * (g[0] - g[1] - g[4] + g[5])
    + u.x * u.y * u.z * (-g[0] + g[1] + g[2] - g[3] + g[4] - g[5] - g[6] + g[7])
    + du * (vec3(k1, k2, k3) + u.yzx * vec3(k4, k5, k6) + u.zxy * vec3(k6, k4, k5) + k7 * u.yzx * u.zxy);
  return vec4(value, slope);
}
float wave(vec3 x) {
  return waves(x).x;
}
/** Several sizes of it, each half as strong. */
float clouds(vec3 x, int sizes) {
  float sum = 0.0, k = 1.0;
  for (int i = 0; i < sizes; i++) {
    sum += k * wave(x);
    x = x * 2.03 + 17.3;
    k *= 0.5;
  }
  return sum;
}
/** Small fields with furrows between them: x how far from the furrow, yzw the way out of it. */
vec4 fields(vec3 x) {
  vec3 i = floor(x - 0.5), f = x - i;
  vec4 one = vec4(9.0), two = vec4(9.0);
  // Points that keep to the middle of their cell: the eight nearest are enough.
  for (int c = 0; c < 8; c++) {
    vec3 o = vec3(c & 1, (c >> 1) & 1, c >> 2);
    vec3 d = f - o - 0.16 - 0.68 * random3(i + o);
    float s = dot(d, d);
    if (s < one.w) {
      two = one;
      one = vec4(d, s);
    } else if (s < two.w) two = vec4(d, s);
  }
  float a = sqrt(one.w), b = sqrt(two.w);
  return vec4(b - a, two.xyz / b - one.xyz / a);
}
/** Loose points, one to a cell: x how far the nearest is, y the second, z a number of the nearest one's own. */
vec3 points(vec3 x) {
  vec3 i = floor(x), f = x - i;
  vec3 best = vec3(9.0, 9.0, 0.0);
  for (int c = 0; c < 27; c++) {
    vec3 o = vec3(c % 3, (c / 3) % 3, c / 9) - 1.0;
    vec3 r = random3(i + o);
    vec3 d = o + r - f;
    float s = dot(d, d);
    if (s < best.x) best = vec3(s, best.x, fract(r.x * 17.0 + r.y * 31.0));
    else if (s < best.y) best.y = s;
  }
  return vec3(sqrt(best.xy), best.z);
}
`;
