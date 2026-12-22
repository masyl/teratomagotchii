/** The visionLook chunk of the composite (ARCHITECTURE §5): colour matrix, then saturation. */
export const VISION_LOOK_GLSL = /* glsl */ `
uniform mat3 uVisionMatrix;
uniform float uVisionSaturation;

vec3 visionLook(vec3 color) {
  vec3 seen = clamp(uVisionMatrix * color, 0.0, 1.0);
  return mix(vec3(luma(seen)), seen, uVisionSaturation);
}`;
