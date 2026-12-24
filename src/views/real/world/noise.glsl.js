/**
 * Noise for everything that is painted in code (docs/REALROOM.md part 5). All of it repeats: `per` is how many cells there are across a tile, so that no
 * tile has a seam. p is in cells. No textures: a tile is painted once, when a place loads.
 */
export const NOISE_GLSL = /* glsl */ `
uvec3 scramble(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
/** Three random numbers 0..1 for a cell. */
vec3 rand(ivec2 c, int seed) {
  return vec3(scramble(uvec3(c.x + 32768, c.y + 32768, seed)) >> 8u) / 16777216.0;
}
ivec2 wrap(ivec2 c, ivec2 per) {
  return ((c % per) + per) % per;
}
/** Soft bumps, −1..1. */
float bumps(vec2 p, ivec2 per, int seed) {
  ivec2 c = ivec2(floor(p));
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float v[4];
  for (int i = 0; i < 4; i++) {
    ivec2 o = ivec2(i & 1, i >> 1);
    float a = rand(wrap(c + o, per), seed).x * 6.2831853;
    v[i] = dot(vec2(cos(a), sin(a)), f - vec2(o));
  }
  return 1.5 * mix(mix(v[0], v[1], u.x), mix(v[2], v[3], u.x), u.y);
}
/** Bumps on bumps, −1..1, twice as fine each time. */
float rough(vec2 p, ivec2 per, int times, int seed) {
  float sum = 0.0, a = 0.5;
  for (int i = 0; i < times; i++) {
    sum += a * bumps(p, per, seed + i * 17);
    p *= 2.0; per *= 2; a *= 0.5;
  }
  return sum;
}
/** Cells: x, how far the nearest point is; y, the second nearest; z, a random number of the nearest cell; w, how far the edge between them is. */
vec4 cells(vec2 p, ivec2 per, int seed, float loose) {
  ivec2 c = ivec2(floor(p));
  vec2 f = fract(p);
  vec2 best = vec2(0.0);
  vec4 r = vec4(9.0, 9.0, 0.0, 9.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec3 h = rand(wrap(c + ivec2(i, j), per), seed);
    vec2 d = vec2(i, j) + 0.5 + (h.xy - 0.5) * loose - f;
    float l = length(d);
    if (l < r.x) { r.y = r.x; r.x = l; r.z = h.z; best = d; }
    else if (l < r.y) r.y = l;
  }
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    vec3 h = rand(wrap(c + ivec2(i, j), per), seed);
    vec2 d = vec2(i, j) + 0.5 + (h.xy - 0.5) * loose - f;
    if (dot(d - best, d - best) > 1e-4) r.w = min(r.w, dot(0.5 * (best + d), normalize(d - best)));
  }
  return r;
}
/**
 * Scratches: short straight strokes, 0..1. One to a cell of p at the most (share: in how many cells). turn: which way they run, radians; spread: how much that
 * varies; thin: half the width of one, in cells.
 */
float scratches(vec2 p, ivec2 per, int seed, float share, float turn, float spread, float thin) {
  ivec2 c = ivec2(floor(p));
  float most = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    ivec2 o = c + ivec2(i, j);
    vec3 h = rand(wrap(o, per), seed);
    vec3 g = rand(wrap(o, per), seed + 5);
    if (g.x > share) continue;
    float a = turn + (h.z - 0.5) * spread;
    vec2 way = vec2(cos(a), sin(a));
    vec2 d = p - vec2(o) - 0.25 - 0.5 * h.xy;
    float along = dot(d, way);
    float off = dot(d, vec2(-way.y, way.x)) + (g.z - 0.5) * 0.25 * along * along;
    float half_ = 0.25 + 0.55 * g.y;
    float w = thin * (0.5 + g.z) * (1.0 - smoothstep(0.3, 1.0, abs(along) / half_));
    most = max(most, (1.0 - smoothstep(w * 0.5, w + 1e-5, abs(off))) * step(abs(along), half_) * (0.35 + 0.65 * g.z));
  }
  return most;
}
/** A colour as it is written in code (sRGB) → linear. */
vec3 hex(int c) {
  vec3 v = vec3((c >> 16) & 255, (c >> 8) & 255, c & 255) / 255.0;
  return mix(v / 12.92, pow((v + 0.055) / 1.055, vec3(2.4)), step(0.04045, v));
}
float within(float a, float b, float v) { return clamp((v - a) / (b - a), 0.0, 1.0); }
`;

/** The same bumps in three directions, for shapes that are carved in JS: −1..1. */
export function bumps3(x, y, z, seed = 0) {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [f, g, h] = [x - i, y - j, z - k];
  const soft = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const [u, v, w] = [soft(f), soft(g), soft(h)];
  let sum = 0;
  for (let c = 0; c < 8; c++) {
    const [a, b, d] = [c & 1, (c >> 1) & 1, c >> 2];
    const n = random3(i + a, j + b, k + d, seed);
    const way = Math.floor(n * 12);
    const [p, q, r] = [f - a, g - b, h - d];
    const s = way & 1 ? -1 : 1;
    const t = way & 2 ? -1 : 1;
    const dot = way < 4 ? s * p + t * q : way < 8 ? s * p + t * r : s * q + t * r;
    sum += dot * (a ? u : 1 - u) * (b ? v : 1 - v) * (d ? w : 1 - w);
  }
  return sum;
}
/** A random number 0..1 for a cell. */
export function random3(x, y, z, seed = 0) {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ Math.imul(seed + 1, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n = Math.imul(n ^ (n >>> 16), 1911520717);
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
}
/** Cells in three directions → [how far the nearest point is, the second nearest], in cells. */
export function cells3(x, y, z, seed = 0) {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  let [one, two] = [9, 9];
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
    const [p, q, r] = [i + a, j + b, k + c];
    const d = Math.hypot(p + random3(p, q, r, seed) - x, q + random3(p, q, r, seed + 1) - y, r + random3(p, q, r, seed + 2) - z);
    if (d < one) [one, two] = [d, one];
    else if (d < two) two = d;
  }
  return [one, two];
}
