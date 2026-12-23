import * as THREE from 'three';

/**
 * The material of everything on HANDS_LAYER. It draws data, not colour: the tHands contract of
 * ARCHITECTURE §5 (R light, G solidity, B linear view depth in cm, A coverage: 1 the left hand, 2 the right one,
 * plus up to 0.4 for how much of the lamp falls on it). The colours are
 * chosen per pixel in the composite (handLook.glsl.js).
 */

const VERTEX = /* glsl */ `
#ifdef FOREARM
in float solidity, along;
out float vSolidity;
#endif
out float vDown; // cm from the wrist, + toward the elbow, - toward the fingers
uniform vec3 uLift; // cm nearer at the wrist, per cm toward the elbow, at most
out float vLift;
out vec3 vNormal;
out vec3 vToEye;
out vec4 vClip;
out float vDepth;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vec4 view = viewMatrix * world;
  // The inverse transpose keeps the normals pointing out under the left hand's mirror.
  vNormal = transpose(inverse(mat3(modelMatrix))) * normal;
  vToEye = cameraPosition - world.xyz;
  vDepth = -view.z;
  vClip = projectionMatrix * view;
  #ifdef FOREARM
  vSolidity = solidity;
  float down = along;
  #else
  float down = -position.y * length(modelMatrix[1].xyz); // the rig's origin is the wrist, +Y the fingertips
  #endif
  vDown = down;
  vLift = clamp(uLift.x + uLift.y * down, 0.0, uLift.z);
  gl_Position = vClip;
}`;

const FRAGMENT = /* glsl */ `
precision highp float;
uniform float uDepthBias, uSide;
uniform vec3 uLight;
uniform float uAmbient, uFacing;
uniform vec3 uLampAt, uLampDown; // world: a lamp over the table, and the way it points
uniform vec4 uLampCone; // cosines where its cone ends and where it is full; how strong it is (0: none); its distance to the table, cm
uniform vec3 uWristFade; // without forearms (z = 1): solid until x, gone at y, cm from the wrist
uniform vec3 uWrist, uWristDown; // world: the wrist; the way it leaves the hand as seen on the screen
uniform vec3 uWristFront; // the second front, along uWristDown: gone at x (cm), y long, by z (0..1)
#ifdef FOREARM
uniform vec2 uEdgeFade, uNearFade;
in float vSolidity;
#endif
in float vDown;
// The composite's bayer4: which pixels of a dissolving arm or wrist the chunk will show.
float handBayer(vec2 p) {
  ivec2 q = ivec2(mod(floor(p), 4.0));
  int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(m[q.y * 4 + q.x]) + 0.5) / 16.0;
}
in vec3 vNormal;
in vec3 vToEye;
in vec4 vClip;
in float vDepth;
in float vLift;
out vec4 outHand;
void main() {
  vec3 n = normalize(vNormal);
  float diffuse = clamp(dot(n, uLight) * 0.5 + 0.5, 0.0, 1.0);
  // Under the lamp its light takes over, on what is turned to it.
  vec3 toLamp = uLampAt - (cameraPosition - vToEye);
  float near = uLampCone.w / max(length(toLamp), 1.0);
  toLamp = normalize(toLamp);
  float lampSide = dot(n, toLamp) * 0.5 + 0.5;
  float cone = min(1.0, 1.6 * near * smoothstep(uLampCone.x, uLampCone.y, dot(-toLamp, uLampDown)));
  float glow = uLampCone.z * cone * smoothstep(0.05, 0.4, lampSide);
  diffuse = mix(diffuse, clamp(lampSide, 0.0, 1.0), glow * 0.7);
  // Surfaces that turn away from the eye darken a little: it rounds the fingers in flat light.
  float facing = clamp(dot(n, normalize(vToEye)), 0.0, 1.0);
  float light = mix(diffuse, facing, uFacing);
  light = mix(light, 1.0, uAmbient);
  float wrist = clamp((uWristFade.y - vDown) / (uWristFade.y - uWristFade.x), 0.0, 1.0);
  // A heel turned to the eye hides what is past it: there the fade is a front across the screen, which
  // spares the fingers.
  float front = clamp((uWristFront.x - dot(cameraPosition - vToEye - uWrist, uWristDown)) / uWristFront.y, 0.0, 1.0);
  wrist = min(wrist, mix(1.0, max(front, smoothstep(6.0, 11.0, -vDown)), uWristFront.z));
  float solid = mix(1.0, wrist, uWristFade.z);
  // A low wrist or arm is not cut in two by the table and what lies on it: it is drawn nearer than it is.
  float depth = vDepth - uDepthBias - vLift;
  #ifdef FOREARM
  // The last word on the dissolve, whatever the fade along the arm says: nothing at the edge of
  // the screen, nothing at the near plane.
  vec2 edge = 1.0 - abs(vClip.xy / vClip.w);
  float arm = vSolidity
    * smoothstep(uEdgeFade.x, uEdgeFade.y, min(edge.x, edge.y))
    * smoothstep(uNearFade.x, uNearFade.y, vDepth);
  solid = mix(arm, wrist, uWristFade.z); // the wrist alone leaves the screen as the hand does
  #endif
  if (solid < 0.03125) discard; // below the first dither threshold nothing shows
  // A hole of the dissolve goes to the back of the depth buffer: the other hand shows through it,
  // and where there is none the pixel still counts as covered, so holes get no outline.
  gl_FragDepth = solid > handBayer(gl_FragCoord.xy) ? gl_FragCoord.z : 0.99999;
  outHand = vec4(light, solid, depth, uSide + 0.4 * glow);
}`;

/** `shared`: uniforms used by reference (the light, the fades, this side's uDepthBias). */
export function createHandMaterial(shared, { forearm = false } = {}) {
  return new THREE.ShaderMaterial({
    name: forearm ? 'forearm' : 'hand',
    glslVersion: THREE.GLSL3,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: { ...shared },
    defines: forearm ? { FOREARM: '' } : {},
    blending: THREE.NoBlending, // the target holds data, not colour
  });
}
