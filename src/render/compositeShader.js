/** The full-screen composite: scene look → outline → hands over it → vision → fade (ARCHITECTURE §5). */

export const COMPOSITE_VERTEX = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const HEAD = /* glsl */ `
precision highp float;
precision highp sampler2D;

uniform sampler2D tScene, tSceneDepth, tHands, tMarks, tBack, tBackDepth;
uniform vec2 uRes;
uniform float uNear, uFar, uTime;
uniform vec3 uFadeColor;
uniform float uFade;
uniform vec3 uMarkColor;
uniform float uMarkStrength; // 0: nothing is marked
uniform float uBack, uBackDim; // 1: a close-up is open and tBack holds the room behind it; how much of the room's light is gone

out vec4 outColor;

// 4x4 ordered-dither threshold, 0..1 (centred in its sixteenth); p in whole pixels.
float bayer4(vec2 p) {
  ivec2 q = ivec2(mod(floor(p), 4.0));
  int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(m[q.y * 4 + q.x]) + 0.5) / 16.0;
}

float luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

// tHands at a pixel; vec4(0) outside the target.
vec4 handTexel(vec2 px) {
  ivec2 p = ivec2(floor(px));
  if (any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p, ivec2(uRes)))) return vec4(0.0);
  return texelFetch(tHands, p, 0);
}

// Linear scene depth (cm from the camera plane) at a pixel, the nearest one outside the target; uFar
// where nothing is drawn.
float sceneDepthAt(vec2 px) {
  float d = texelFetch(tSceneDepth, clamp(ivec2(floor(px)), ivec2(0), ivec2(uRes) - 1), 0).r;
  return uNear * uFar / (uFar - d * (uFar - uNear));
}

vec3 toDisplay(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}
`;

const MAIN = /* glsl */ `
// tMarks at a pixel: view depth in r, which thing in a; vec4(0) outside the target.
vec4 markTexel(vec2 px) {
  ivec2 p = ivec2(floor(px));
  if (any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p, ivec2(uRes)))) return vec4(0.0);
  return texelFetch(tMarks, p, 0);
}

// Whether this pixel is on the outline: just outside a marked thing, next to a part of it that shows,
// and not on something clearly nearer. (The table before its foot is a little nearer.)
bool markOutline(vec2 px, float depth) {
  const vec2 SIDE[4] = vec2[4](vec2(1.0, 0.0), vec2(-1.0, 0.0), vec2(0.0, 1.0), vec2(0.0, -1.0));
  float own = markTexel(px).a;
  for (int i = 0; i < 4; i++) {
    vec4 m = markTexel(px + SIDE[i]);
    if (m.a > 0.5 && abs(m.a - own) > 0.5 && m.r <= sceneDepthAt(px + SIDE[i]) + 0.3 && m.r <= depth + 3.0) return true;
  }
  return false;
}

// The world at a pixel: tScene, or past an open close-up the room, dimmed.
vec3 worldLook(vec2 px, float depth) {
  if (uBack < 0.5 || depth < uFar * 0.99) return sceneLook(toDisplay(texelFetch(tScene, ivec2(px), 0).rgb), px, depth);
  float far = uNear * uFar / (uFar - texelFetch(tBackDepth, ivec2(px), 0).r * (uFar - uNear));
  return sceneLook(toDisplay(texelFetch(tBack, ivec2(px), 0).rgb), px, far) * (1.0 - uBackDim);
}

void main() {
  vec2 px = floor(gl_FragCoord.xy);
  float depth = sceneDepthAt(px);
  vec3 c = worldLook(px, depth);
  if (uMarkStrength > 0.0 && markOutline(px, depth)) c = mix(c, uMarkColor, uMarkStrength);
  vec4 h = handLook(px, depth);
  c = mix(c, h.rgb, h.a);
  c = visionLook(c);
  outColor = vec4(mix(c, uFadeColor, uFade), 1.0);
}`;

/** What stands in for a chunk that was not given. */
const DEFAULT_CHUNKS = {
  scene: { uniforms: {}, glsl: 'vec3 sceneLook(vec3 color, vec2 px, float depth) { return color; }' },
  hand: { uniforms: {}, glsl: 'vec4 handLook(vec2 px, float sceneDepth) { return vec4(0.0); }' },
  vision: { uniforms: {}, glsl: 'vec3 visionLook(vec3 color) { return color; }' },
};

/** { scene, hand, vision } look chunks → { fragmentShader, uniforms } (the uniform objects by reference). */
export function assembleComposite(chunks = {}) {
  const parts = ['scene', 'hand', 'vision'].map((name) => chunks[name] ?? DEFAULT_CHUNKS[name]);
  const uniforms = {};
  for (const { uniforms: own = {} } of parts) {
    for (const [name, uniform] of Object.entries(own)) {
      if (name in uniforms) throw new Error(`Composite: two chunks declare the uniform "${name}"`);
      uniforms[name] = uniform;
    }
  }
  return { fragmentShader: [HEAD, ...parts.map((p) => p.glsl), MAIN].join('\n'), uniforms };
}

/** Swap one function of the assembled shader for another (stable/shader.js, room/glass.js); a composite that no longer has it is an error. */
export function swap(source, name, body) {
  const start = source.indexOf(name);
  const end = source.indexOf('\n}', start);
  if (start < 0 || end < 0) throw new Error(`composite: it has no "${name}"`);
  return source.slice(0, start) + body + source.slice(end + 2);
}
