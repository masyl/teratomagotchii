/** Small helpers of the shaders of the parts. */
export const NOISE_GLSL = /* glsl */ `
float hash31(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
float noise3(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash31(i), hash31(i + vec3(1, 0, 0)), f.x), mix(hash31(i + vec3(0, 1, 0)), hash31(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash31(i + vec3(0, 0, 1)), hash31(i + vec3(1, 0, 1)), f.x), mix(hash31(i + vec3(0, 1, 1)), hash31(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float noise3s(vec3 p) { return 0.55 * noise3(p) + 0.3 * noise3(p * 2.1 + 7.7) + 0.15 * noise3(p * 4.3 + 3.1); }
/** How much of the light a wet surface sends back, looked at along it: n · v → 0.03 … 1. */
float film(float nv) { return 0.028 + 0.972 * pow(1.0 - clamp(nv, 0.0, 1.0), 5.0); }
`;

/** sRGB hex → linear GLSL constant. */
export const colour = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return `vec3(${[16, 8, 0].map((s) => { const v = ((n >> s) & 255) / 255; return (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).toFixed(5); }).join(', ')})`;
};
