import * as THREE from 'three';
import { REST, poseNumbers } from '../../body/index.js';
import { LIGHT_GLSL, OUT_GLSL, POSE_GLSL, SHADE_FRAGMENT, createShared, definesFor, setPose } from './common.js';

/**
 * The picture of the view `real` (docs/BODY.md 7.4): the desk, the camera, and the four passes: the shadows as the lamp sees them; the picture with its samples,
 * the light in the flesh apart from the shine; that light spread under the skin; both together, on the screen's scale. It knows skin, hair and parts by part 8 alone.
 *
 * createStage({ canvas, body, level, look, makers }) → { frame(seconds), pose(pose), look(change), camera: { turn, rise, away }, size(w, h, ratio), swap(body), dispose(), kinds, mesh }
 * swap(body, mesh = null): another body in the same picture.
 * makers: [create, …], each as in part 8. canvas: null makes one. turn, rise: degrees round him; away: 1 is all of him.
 */
export function createStage({ canvas = null, body, level, look, makers, mesh = null, seeds = {} }) {
  const renderer = new THREE.WebGLRenderer({ ...(canvas && { canvas }), antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.autoClear = false;
  renderer.setPixelRatio(1);
  const gl = renderer.getContext();
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('no half-float pictures here');
  const shared = createShared();
  const now = { ...look };
  const view = { turn: 0, rise: 12, away: 1 };
  let numbers = poseNumbers(REST, body.box.most[1]);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 1, 400);
  const lamp = new THREE.PerspectiveCamera(40, 1, 4, 120);
  let shaded = false;
  let kinds = [];
  let web = mesh;

  const half = (w, h, more) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...more });
  const shade = half(level.shade, level.shade, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RedFormat, depthBuffer: true });
  let [picture, across] = [null, null];

  // ─── The desk ───
  const desk = new THREE.Mesh(new THREE.CircleGeometry(60, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: shared, defines: definesFor(level),
    vertexShader: 'out vec3 vPoint; void main() { vPoint = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: `${LIGHT_GLSL}${OUT_GLSL} in vec3 vPoint;
      void main() {
        vec3 n = vec3(0.0, 1.0, 0.0);
        float grain = 0.5 + 0.5 * sin(vPoint.z * 5.0 + 1.5 * sin(vPoint.x * 0.13) + 0.6 * sin(vPoint.x * 0.6 + vPoint.z));
        vec3 wood = mix(vec3(0.13, 0.066, 0.034), vec3(0.19, 0.105, 0.056), grain * 0.35);
        oLight = vec4(0.0);
        oShine = vec4(wood * (lampLight(vPoint) * lampFrom(vPoint).y * lampReaches(vPoint, n) + roomLight(n)) * exp(-0.0012 * dot(vPoint.xz, vPoint.xz)), 1.0);
      }`,
  }));
  desk.frustumCulled = false;
  scene.add(desk);

  // ─── Passes over the whole picture ───
  const whole = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)));
  whole.frustumCulled = false;
  const flat = new THREE.Scene();
  flat.add(whole);
  const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, fragmentShader, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', depthTest: false, depthWrite: false });
  /** uWide: cm for red, green, blue. Two of them, one after the other, across and up. */
  const spread = pass({ uFrom: { value: null }, uStep: { value: new THREE.Vector2() }, uWide: { value: [0, 0, 0] } }, `uniform sampler2D uFrom; uniform vec2 uStep; uniform vec3 uWide; out vec4 oLight;
    void main() {
      vec2 size = vec2(textureSize(uFrom, 0));
      vec4 here = texture(uFrom, gl_FragCoord.xy / size);
      if (here.a < 1.0) { oLight = here; return; }
      vec3 sum = here.rgb, all = vec3(1.0);
      float most = 2.2 * max(uWide.r, max(uWide.g, uWide.b));
      for (int i = 1; i <= 8; i++) for (int side = -1; side <= 1; side += 2) {
        float cm = most * pow(float(i) / 8.0, 1.5) * float(side);
        vec4 there = texture(uFrom, (gl_FragCoord.xy + uStep * cm / here.a) / size);
        float gap = (there.a - here.a) * 1.5;
        vec3 k = exp(-0.5 * (cm * cm + gap * gap) / max(uWide * uWide, vec3(1e-6))) * step(1.0, there.a) * sqrt(float(i) / 8.0);
        sum += there.rgb * k;
        all += k;
      }
      oLight = vec4(sum / all, here.a);
    }`);
  /** Linear light → the screen: the exposure, a shoulder that keeps the hue, sRGB, and a grain finer than a step of the screen against bands. */
  const show = pass({ uLight: { value: null }, uShine: { value: null } }, `uniform sampler2D uLight; uniform sampler2D uShine; out vec4 oColour;
    void main() {
      ivec2 at = ivec2(gl_FragCoord.xy);
      vec3 c = max(texelFetch(uLight, at, 0).rgb + texelFetch(uShine, at, 0).rgb, 0.0);
      float peak = max(c.r, max(c.g, c.b));
      const float FROM = 0.72;
      if (peak > FROM) {
        float to = 1.0 - (1.0 - FROM) * (1.0 - FROM) / (peak + 1.0 - 2.0 * FROM);
        c = mix(c * (to / peak), vec3(to), 1.0 - 1.0 / (0.12 * (peak - to) + 1.0));
      }
      c = mix(c * 12.92, 1.055 * pow(max(c, 1e-6), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
      float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
      oColour = vec4(c + grain / 255.0, 1.0);
    }`);
  const over = (material, target) => {
    whole.material = material;
    renderer.setRenderTarget(target);
    renderer.render(flat, camera);
  };

  // ─── What is drawn ───
  function fill() {
    web ??= body.mesh({ edge: level.edge });
    kinds = makers.map((make) => make({ body, mesh: web, shared, level, look: { ...now }, seeds }));
    for (const kind of kinds) scene.add(kind.object);
  }
  function empty() {
    for (const kind of kinds) {
      scene.remove(kind.object);
      kind.dispose();
    }
    kinds = [];
    web = null;
  }
  fill();

  const stage = {
    renderer, shared,
    get kinds() { return kinds; },
    get mesh() { return web; },
    camera: view,
    size(w, h, ratio = 1) {
      const k = Math.min(ratio, level.scale);
      const [x, y] = [Math.round(w * k), Math.round(h * k)];
      renderer.setSize(x, y, false);
      Object.assign(renderer.domElement.style, { width: `${w}px`, height: `${h}px` });
      picture?.dispose();
      across?.dispose();
      picture = half(x, y, { count: 2, samples: level.samples, depthBuffer: true });
      across = [half(x, y), half(x, y)];
      across.dispose = () => across.forEach((one) => one.dispose());
      camera.aspect = x / y;
      shaded = false;
    },
    /** A pose as src/body/ has it; what a motion gives. */
    pose(pose) {
      numbers = poseNumbers(pose, body.box.most[1]);
      setPose(shared, numbers);
      shaded = false;
      return numbers;
    },
    look(change) {
      Object.assign(now, change);
      for (const kind of kinds) kind.update(0, { ...now });
    },
    swap(next, mesh = null) {
      empty();
      body = next;
      web = mesh;
      fill();
      stage.pose(REST);
    },
    frame(seconds = 0) {
      shared.uSeconds.value += seconds;
      for (const kind of kinds) kind.update(seconds, now);
      const { least, most } = body.box;
      const middle = new THREE.Vector3(0, most[1] * 0.47, 0);
      const wide = Math.max(Math.hypot(most[0], most[2]), Math.hypot(least[0], least[2]), most[1] * 0.5);

      if (!shaded) {
        // The lamp sees him, whole, with the longest hair.
        lamp.position.fromArray(shared.uLampAt.value);
        lamp.fov = (2 * Math.atan((wide + 3) / lamp.position.distanceTo(middle)) * 180) / Math.PI;
        lamp.lookAt(middle);
        lamp.updateProjectionMatrix();
        lamp.updateMatrixWorld();
        shared.uShadeView.value = new THREE.Matrix4().multiplyMatrices(lamp.projectionMatrix, lamp.matrixWorldInverse).elements;
        shared.uShade.value = null;
        const put = [];
        scene.traverse((one) => {
          if (!one.material) return;
          put.push([one, one.material, one.visible]);
          if (one.userData.shade) one.material = one.userData.shade;
          else one.visible = false;
        });
        renderer.setRenderTarget(shade);
        renderer.setClearColor(new THREE.Color(1000, 1000, 1000), 1);
        renderer.clear();
        renderer.render(scene, lamp);
        for (const [one, material, visible] of put) Object.assign(one, { material, visible });
        shared.uShade.value = shade.texture;
        shared.uShaded.value = 1;
        shaded = true;
      }

      const [turn, rise] = [view.turn, view.rise].map((v) => (v * Math.PI) / 180);
      const narrow = Math.tan((camera.fov * Math.PI) / 360) * Math.min(1, camera.aspect);
      const far = (wide * 1.28 * view.away) / narrow + (view.away < 1 ? wide * (1 - view.away) : 0);
      camera.position.set(Math.sin(turn) * Math.cos(rise), Math.sin(rise), Math.cos(turn) * Math.cos(rise)).multiplyScalar(far).add(middle);
      camera.lookAt(middle);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      renderer.setRenderTarget(picture);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(scene, camera);

      const wideOf = kinds.find((kind) => kind.spread)?.spread;
      let light = picture.textures[0];
      if (level.spread && wideOf) {
        spread.uniforms.uWide.value = wideOf;
        const pixels = picture.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
        [[1, 0], [0, 1]].forEach(([x, y], i) => {
          spread.uniforms.uFrom.value = light;
          spread.uniforms.uStep.value.set(x * pixels, y * pixels);
          over(spread, across[i]);
          light = across[i].texture;
        });
      }
      Object.assign(show.uniforms.uLight, { value: light });
      Object.assign(show.uniforms.uShine, { value: picture.textures[1] });
      over(show, null);
    },
    dispose() {
      empty();
      for (const one of [shade, picture, across, desk.geometry, desk.material, whole.geometry, spread, show]) one?.dispose();
      renderer.dispose();
    },
  };
  stage.pose(REST);
  return stage;
}

/** The material that a mesh of THREE throws its shadow with, when its points are the shape at rest: `mesh.userData.shade`. */
export const shadeOf = (shared) => new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3, uniforms: shared, side: THREE.DoubleSide,
  vertexShader: `${POSE_GLSL} out vec3 vPoint; void main() { vPoint = poseBody(position); gl_Position = projectionMatrix * viewMatrix * vec4(vPoint, 1.0); }`,
  fragmentShader: SHADE_FRAGMENT,
});
