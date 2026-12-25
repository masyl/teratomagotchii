/**
 * The handLook chunk (ARCHITECTURE §5): from the tHands data to flat pixels. Edges are
 * found on what is covered and not hidden by the scene, never on the dither, so the holes of a
 * dissolving wrist get no outline of their own.
 */
export const HAND_LOOK_GLSL = /* glsl */ `
uniform vec3 uHandLit, uHandShade, uHandDark, uHandInk, uHandTint;
uniform vec4 uHandTones;     // light below x: shade, below y: dark; z: width of the dither band; w: tint amount
uniform vec4 uHandLines;     // depth step (cm), crease depth (cm), occlusion slack (cm), outline on/off
uniform vec2 uHandContact;   // strength, radius (cm)
uniform vec3 uHandLampTint;
uniform float uHandRoom;     // brightness of the hands out of the lamp's light
uniform float uHandPixel;    // size of a pixel at 1 cm from the camera, cm

bool handShows(vec4 h, float sceneDepth) {
  return h.a > 0.5 && h.b <= sceneDepth + uHandLines.z;
}

// How much nearer things around a pixel stand over it: fingers darken the palm under them.
float handContact(vec2 px, float depth, float solidEnough) {
  float r = clamp(uHandContact.y / (uHandPixel * depth), 1.0, 12.0);
  float sum = 0.0;
  for (int i = 0; i < 8; i++) {
    float a = (float(i) + 0.5) * 0.7853982;
    vec4 q = handTexel(px + round(vec2(cos(a), sin(a)) * r));
    if (q.a > 0.5 && q.g > solidEnough) {
      float over = depth - q.b;
      sum += smoothstep(0.35, 1.2, over) * (1.0 - smoothstep(4.0, 7.0, over));
    }
  }
  return sum / 8.0;
}

vec4 handLook(vec2 handPx, float sceneDepth) {
  const vec2 SIDE[4] = vec2[4](vec2(1.0, 0.0), vec2(-1.0, 0.0), vec2(0.0, 1.0), vec2(0.0, -1.0));
  vec4 h = handTexel(handPx);
  vec4 n[4];
  for (int i = 0; i < 4; i++) n[i] = handTexel(handPx + SIDE[i]);
  float dissolve = bayer4(handPx);
  float solidEnough = min(dissolve + 0.1, 0.98); // clearly more solid than a hole here
  bool outline = uHandLines.w > 0.5;

  if (h.a < 0.5) {
    // Outside: the outline, one pixel around the hand, unless the scene stands before it.
    float solid = 0.0;
    for (int i = 0; i < 4; i++) {
      if (handShows(n[i], sceneDepth) && handShows(n[i], sceneDepthAt(handPx + SIDE[i]))) solid = max(solid, n[i].g);
    }
    return outline && solid > dissolve ? vec4(uHandInk, 1.0) : vec4(0.0);
  }
  if (!handShows(h, sceneDepth) || h.g <= dissolve) return vec4(0.0);

  // Lines inside the silhouette: where the scene cuts the hand, on the far side of a depth step (a
  // finger over the palm), and in the groove between two fingers.
  bool line = false;
  float drop[4];
  for (int i = 0; i < 4; i++) {
    // Seen through the hole of a dissolving wrist, the wrist beside this pixel is no edge.
    drop[i] = n[i].a > 0.5 && n[i].g > solidEnough ? h.b - n[i].b : 0.0;
    if (n[i].a > 0.5 && !handShows(h, sceneDepthAt(handPx + SIDE[i]))) line = true;
  }
  float texel = uHandPixel * h.b;
  float slack = texel * 1.5; // a larger pixel sees a larger step on the same slope
  for (int i = 0; i < 4; i++) {
    // The slope that goes on behind this pixel is not a step.
    float slope = max(0.0, -drop[i ^ 1]);
    if (drop[i] - slope > uHandLines.x + slack) line = true;
  }
  // Where the two hands touch, the farther one draws the line between them.
  for (int i = 0; i < 4; i++) {
    if (n[i].a < 0.5 || abs(n[i].a - h.a) < 0.5 || n[i].g <= solidEnough) continue;
    if (h.b > n[i].b + 0.05 || (h.b > n[i].b - 0.05 && h.a > n[i].a)) line = true;
  }
  float groove = max(min(drop[0], drop[1]), min(drop[2], drop[3]));
  if (groove > uHandLines.y + texel * 0.5) line = true;
  if (outline && line) return vec4(uHandInk, 1.0);

  // Tones: flat, with an ordered dither where one turns into the next. Another phase of the
  // pattern than the dissolve's, or a fading wrist would keep only its dark pixels.
  float light = h.r - uHandContact.x * handContact(handPx, h.b, solidEnough);
  light += (bayer4(handPx + vec2(2.0, 1.0)) - 0.5) * uHandTones.z;
  vec3 tone = light > uHandTones.x ? uHandLit : light > uHandTones.y ? uHandShade : uHandDark;
  float tint = light > uHandTones.x ? uHandTones.w : min(1.0, uHandTones.w * 1.6);
  // The lamp's pool on the hand: four levels with an ordered dither, as on the table.
  float pool = floor((h.a - floor(h.a)) / 0.4 * 3.0 + bayer4(handPx + vec2(1.0, 3.0))) / 3.0;
  tone *= mix(uHandRoom, 1.0, pool);
  return vec4(tone * mix(vec3(1.0), mix(uHandTint, uHandLampTint, pool), tint), 1.0);
}`;
