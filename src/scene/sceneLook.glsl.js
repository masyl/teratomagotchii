/** The world's look: darker with depth, grain, then few levels with an ordered dither (ARCHITECTURE §5). */

/** Live numbers, on display colour (0..1). */
export const SCENE_LOOK = {
  /** Steps of brightness, dithered (2 or more). */
  levels: 9,
  /** The darkest shade, in steps: above 0, so shadows keep their colour (but for the last trace of it, see below). */
  floor: 0.35,
  /** Steps of each colour channel after that, not dithered: a dither per channel speckles the hues. */
  channelLevels: 14,
  /** Width of the dither between two steps: 0 = hard bands, 1 = dithered everywhere. */
  dither: 0.55,
  /** Grain amplitude, and how many times per second it changes (0: it stays still). */
  grain: 0.012,
  grainRate: 0,
  /** Overall brightness: below 1, so the hands read brighter than the world. */
  gain: 0.94,
  /** Darkening with distance: none before `darkNear` cm, `darken` of the light gone at `darkFar` cm. */
  darken: 0.32,
  darkNear: 66,
  darkFar: 135,
};

const uniformName = (key) => `uScene${key[0].toUpperCase()}${key.slice(1)}`;

/** `params` → { chunk, sync }: sync() copies the numbers into the uniforms. */
export function createSceneLook(params) {
  const keys = Object.keys(SCENE_LOOK);
  const uniforms = Object.fromEntries(keys.map((key) => [uniformName(key), { value: params[key] }]));
  return {
    chunk: { uniforms, glsl: `uniform float ${keys.map(uniformName).join(', ')};\n${GLSL}` },
    sync() {
      for (const key of keys) uniforms[uniformName(key)].value = params[key];
    },
  };
}

const GLSL = /* glsl */ `
float sceneHash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

vec3 sceneLook(vec3 color, vec2 px, float depth) {
  color *= uSceneGain * (1.0 - uSceneDarken * smoothstep(uSceneDarkNear, uSceneDarkFar, depth));
  color += (sceneHash(vec3(px, floor(uTime * uSceneGrainRate))) - 0.5) * 2.0 * uSceneGrain;
  color = max(color, 0.0);
  float steps = max(uSceneLevels, 2.0) - 1.0;
  float threshold = 0.5 + (bayer4(px) - 0.5) * uSceneDither;
  float light = max(luma(color), 0.001);
  float wanted = max(floor(light * steps + threshold), uSceneFloor) / steps;
  // Near black the hue is only noise: raise it with grey, or single pixels turn bright blue or red.
  float raise = min(wanted / light, 4.0);
  color = color * raise + max(0.0, wanted - light * raise);
  steps = max(uSceneChannelLevels, 2.0) - 1.0;
  return clamp(floor(color * steps + 0.5) / steps, 0.0, 1.0);
}`;
