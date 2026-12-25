import * as THREE from 'three';
import { pass, picture } from '../../world/gpu.js';
import { SEEN } from '../../world/shadows.js';

/**
 * What the panes throw back of the room (docs/REALROOM.md part 8, window): by night glass before the dark is a mirror, and the base's cube is too coarse for it.
 *
 * One picture of the empty room, seen from where the camera of the place stands in the mirror, through the opening of the window. It is made anew when a light or a
 * thing has changed, never in a frame by itself; each of its spots knows how far away it is, so that it holds for a camera that has moved as well. Neither Gotchii
 * nor a person is in it: only the room and what stands in it.
 */
/** The place's frame, cm: the glass; the eye in the mirror; what part of the glass is in the picture: [x, y, w, h]. */
export const GLASS_Z = -17.5;
const EYE = [0, 29, 2 * GLASS_Z - 47];
const PART = [-66, 2, 92, 66];
const NEAR = GLASS_Z - EYE[2];
/** What in it is so bright, 1 being white to the eye, is held back by half, and what is brighter by more. */
const MUCH = 3;
const SIZE = { 1: [1200, 860], 2: [800, 574], 4: [480, 344] };

export const MIRROR_GLSL = /* glsl */ `
uniform sampler2D uRoomSeen; uniform vec4 uHere; // where the place's middle is; w: 0 when there is no picture, else the light in it that is much for the eye
/** From p on the glass in the direction d into the room, world space. */
vec3 roomSeen(vec3 p, vec3 d, float dull) {
  vec3 q = p + uHere.xyz, eye = vec3(${EYE.map((v) => v.toFixed(1)).join()});
  vec2 uv = vec2(0.5); float far = 150.0;
  for (int i = 0; i < 3; i++) {
    vec3 e = q + d * (far / max(d.z, 0.05)) - eye;
    vec2 s = eye.xy + e.xy * (${NEAR.toFixed(1)} / e.z);
    uv = vec2(${(PART[0] + PART[2]).toFixed(1)} - s.x, s.y - ${PART[1].toFixed(1)}) / vec2(${PART[2].toFixed(1)}, ${PART[3].toFixed(1)});
    if (i < 2) far = clamp(textureLod(uRoomSeen, uv, 1.0).a - ${NEAR.toFixed(1)}, 4.0, 500.0);
  }
  vec2 e = min(uv, 1.0 - uv);
  return textureLod(uRoomSeen, clamp(uv, 0.0, 1.0), dull).rgb * smoothstep(-0.02, 0.04, min(e.x, e.y));
}`;

/** hidden: () → what must not be in it. → { uniforms } */
export function createMirror(kit, world, hidden) {
  const { gpu, scene, root, roomRoot, shadows, light, sources, stale, work } = world;
  const { renderer } = gpu;
  const [w, h] = SIZE[kit.level.tiles] ?? SIZE[2];
  const seen = picture(w, h, { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true });
  const both = pass({ uShine: { value: null }, uDepth: { value: null }, uClip: { value: [1, 2] } }, `uniform sampler2D uShine; uniform highp sampler2D uDepth; uniform vec2 uClip; out vec4 o;
    void main() { float d = textureLod(uDepth, vUv, 0.0).r; o = vec4(min(textureLod(uShine, vUv, 0.0).rgb, vec3(60.0)), 2.0 * uClip.x * uClip.y / (uClip.y + uClip.x - (d * 2.0 - 1.0) * (uClip.y - uClip.x))); }`);
  const eye = new THREE.PerspectiveCamera();
  Object.assign(eye, { near: NEAR + 0.4, far: 700, fov: THREE.MathUtils.radToDeg(2 * Math.atan(PART[3] / 2 / NEAR)) });
  eye.rotation.y = Math.PI;
  const k = eye.near / NEAR;
  // It looks into the room: what is right there is left here.
  eye.projectionMatrix.makePerspective(-(PART[0] + PART[2] - EYE[0]) * k, -(PART[0] - EYE[0]) * k, (PART[1] + PART[3] - EYE[1]) * k, (PART[1] - EYE[1]) * k, eye.near, eye.far);
  eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
  const uniforms = { uRoomSeen: { value: seen.texture }, uHere: { value: new THREE.Vector4() } };

  function* look() {
    const kept = { target: renderer.getRenderTarget(), clear: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), him: shadows.uniforms.uHim.value, ball: light.uHimAt.value.w };
    const view = shadows.view(w, h);
    const target = picture(w, h, { count: 2, depthBuffer: true });
    const gone = [...scene.children.filter((one) => one !== root), ...hidden()].filter((one) => one.visible);
    try {
      eye.position.set(...EYE).add(root.position);
      eye.updateMatrixWorld();
      for (const one of gone) one.visible = false;
      shadows.uniforms.uHim.value = light.uHimAt.value.w = 0;
      renderer.setClearColor(0x000000, 0);
      eye.layers.set(SEEN);
      scene.overrideMaterial = shadows.looks;
      renderer.setRenderTarget(view.looks);
      renderer.clear(true, true, false);
      renderer.render(scene, eye);
      scene.overrideMaterial = null;
      shadows.veil(eye, view);
      light.uVeil.value = view.veil.texture;
      light.uVeilDepth.value = view.looks.depthTexture;
      light.uVeilSize.value = [view.looks.width, view.looks.height, 1 / w, 1 / h];
      light.uClip.value = [eye.near, eye.far];
      light.uVeiled.value = 1;
      eye.layers.set(0);
      roomRoot.userData.seenBy?.(new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse)));
      renderer.setRenderTarget(target);
      renderer.clear(true, true, false);
      renderer.render(scene, eye);
      Object.assign(both.uniforms.uShine, { value: target.textures[1] });
      Object.assign(both.uniforms.uDepth, { value: view.looks.depthTexture });
      both.uniforms.uClip.value = [eye.near, eye.far];
      gpu.draw(both, seen);
    } finally {
      scene.overrideMaterial = null;
      light.uVeiled.value = 0;
      light.uVeil.value = light.uVeilDepth.value = null;
      shadows.uniforms.uHim.value = kept.him;
      light.uHimAt.value.w = kept.ball;
      for (const one of gone) one.visible = true;
      renderer.setRenderTarget(kept.target);
      renderer.setClearColor(kept.clear, kept.alpha);
      view.dispose();
      target.dispose();
    }
  }
  let old = true;
  // The stage asks this before every frame, and once more when the light is another.
  world.roomKit.every(() => {
    if (stale.sum || stale.still.size) old = true;
    // By day the pane shows the town and no more.
    const dark = sources.sky.day < 0.45;
    uniforms.uHere.value.set(-root.position.x, -root.position.y, -root.position.z, dark ? MUCH / world.eye.exposure : 0);
    if (!dark || !old || stale.sum || stale.probe || !sources.settled || work.some(({ name }) => name === 'mirror' || name === 'probe')) return;
    old = false;
    work.unshift({ name: 'mirror', steps: look() });
  });
  return { uniforms, dispose: () => [seen, both].forEach((one) => one.dispose()) };
}
