/** Veneer and planed ash: long soft streaks, a slow figure, short open pores; no ring stands out like a line. The grain runs along x. */
const TILE = {
  name: 'mirror-veneer', cm: [60, 30], px: [1024, 512],
  glsl: /* glsl */ `
void paint(vec2 p, inout Paint s) {
  vec2 q = p / vec2(60.0, 30.0);
  float bend = 0.9 * bumps(q * vec2(2.0, 3.0), ivec2(2, 3), 3) + 0.35 * bumps(q * vec2(5.0, 7.0), ivec2(5, 7), 4);
  float figure = rough(vec2(q.x * 2.0, q.y * 16.0 + bend), ivec2(2, 16), 3, 5);
  float ring = rough(vec2(q.x * 3.0, q.y * 70.0 + 4.4 * bend), ivec2(3, 70), 3, 7);
  float streak = rough(vec2(q.x * 9.0, q.y * 190.0 + 12.0 * bend), ivec2(9, 190), 2, 9);
  float pore = smoothstep(0.25, 0.7, rough(vec2(q.x * 80.0, q.y * 330.0 + 20.0 * bend), ivec2(80, 330), 2, 11)) * smoothstep(-0.2, 0.35, ring + 0.5 * figure);
  float mid = rough(q * vec2(12.0, 6.0), ivec2(12, 6), 4, 13);
  float fine = scratches(q * vec2(34.0, 17.0), ivec2(34, 17), 43, 0.45, 0.0, 6.28, 0.012);
  float v = 0.90 + 0.34 * figure + 0.30 * ring + 0.16 * streak + 0.10 * mid;
  s.tint = v * mix(vec3(1.06, 1.0, 0.90), vec3(0.94, 1.0, 1.05), clamp(0.5 + figure, 0.0, 1.0));
  s.tint = mix(s.tint, vec3(0.30, 0.23, 0.17), 0.42 * pore); s.tint = mix(s.tint, vec3(1.15), 0.16 * fine);
  s.rough = 0.48 + 0.10 * mid + 0.12 * pore + 0.10 * fine;
  s.high = -0.007 * pore + 0.002 * streak - 0.003 * fine;
  s.deep = 1.0 - 0.3 * pore; s.other = 0.5 + 0.5 * mid;
}`,
};
export const VENEER = { tile: TILE, edges: true, coat: 0.42, coatRough: 0.34, age: [0.34, 0.35, 0.6, 0], under: '#a5835d',
  // Close to: its fibres, finer than the picture.
  surface: 'vec4 fibre_ = clouds(at.cm * vec2(0.06, 1.0), 2.3), long_ = clouds(at.cm * vec2(0.03, 0.31) + 3.7, 2.9); float grain_ = (fibre_.r + long_.g - 1.0) * smoothstep(95.0, 30.0, vAway); s.tint *= 1.0 + 0.30 * grain_; s.rough += 0.10 * grain_; tilt.y += 0.14 * (fibre_.b - 0.5) * smoothstep(60.0, 20.0, vAway);' };
