import * as THREE from 'three';
import { REST, poseNumbers } from '../../body/index.js';
import { POSE_GLSL, SHADE_FRAGMENT, createShared, setPose, webOf } from './common.js';
import { createDesk } from './desk.js';
import { createSoftContact, followKinds } from './follow.js';
import { LIGHTS } from './lights.js';
import { watchShaders } from './world/gpu.js';

/**
 * The picture of the view `real` (docs/BODY.md 7.4): the desk (desk.js), the lights (lights.js), the camera, and the four passes: the shadows as the lamp sees them; the
 * picture with its samples, the light in the flesh apart from the shine; that light spread under the skin; both together, on the screen's scale. It knows skin, hair and parts by part 8 alone.
 *
 * createStage({ canvas, body, level, look, makers, light }) → { frame(seconds), pose(pose), look(change), light(name), fine(k), camera, size(w, h, ratio), swap(body), aim(x, y), dispose(), kinds, mesh }
 * makers: [create, …], each as in part 8. canvas: null makes one. swap(body, mesh = null, seeds = {}): another body in the same picture.
 * follow(body, seeds, isStill): the same mesh, that body.fit() has moved → false: it has to be swap(). rest({ thickness, contact, isHurried }): he stays like that; what was found out beside the page comes in softly, or at once.
 * camera: { turn, rise: degrees round him; away: 1 is all of him; spot: null, or the point that it looks at when it is close, cm }.
 *   frame: null, or the box { least, most } that the picture is laid round in the place of his own.
 * mesh: what body.mesh() gives, when it was made elsewhere; seeds: { hair } from growHair(), the same (weaver.js).
 * light(name, dim = 1): one of lights.js, or one's own values; dim: 0 … 1, how much of it there is. fine(k): the picture has so many spots to one of the screen's, 0 … 1, and is made as large as the screen at the end.
 * ground(at) → as createDesk() of desk.js: another ground than the desk.
 * aim(x, y): the ray that goes through a point of the picture, 0 … 1 from its top left corner → { from, way }; see(point) → [x, y]: the other way.
 */
export function createStage({ canvas = null, body, level, look, makers, mesh = null, seeds = {}, light: lit = 'lamp', ground = createDesk }) {
  const renderer = new THREE.WebGLRenderer({ ...(canvas && { canvas }), antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.autoClear = false;
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the last pass encodes
  watchShaders(renderer);
  const gl = renderer.getContext();
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('no half-float pictures here');
  const shared = createShared();
  const now = { ...look };
  const view = { turn: 0, rise: 12, away: 1, spot: null, frame: null };
  let numbers = poseNumbers(REST, body.box.most[1]);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.5, 400);
  const lamp = new THREE.PerspectiveCamera(40, 1, 4, 120);
  let shaded = false;
  let kinds = [];
  let web = mesh;

  const half = (w, h, more) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...more });
  const shade = half(level.shade, level.shade, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RedFormat, depthBuffer: true });
  let [picture, across] = [null, null];

  const desk = ground({ renderer, shared, level });
  scene.add(desk.object);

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
  /**
   * Linear light → the screen: what lies over the flesh takes its light away now that it is spread; the exposure, a shoulder that keeps the hue, sRGB, and a grain
   * finer than a step of the screen against bands. A picture with fewer spots than the screen is made larger with a curve through sixteen of them, not a blur.
   */
  const show = pass({ uLight: { value: null }, uShine: { value: null }, uExposure: { value: 1 }, uOf: { value: new THREE.Vector2() }, uSees: { value: new THREE.Matrix3() }, uVivid: { value: 1 } }, `uniform sampler2D uLight; uniform sampler2D uShine; uniform float uExposure; uniform vec2 uOf; uniform mat3 uSees; uniform float uVivid; out vec4 oColour;
    vec3 seen(vec3 c) {
      c = max(c, 0.0) * uExposure;
      float peak = max(c.r, max(c.g, c.b));
      const float FROM = 0.72;
      if (peak > FROM) {
        float to = 1.0 - (1.0 - FROM) * (1.0 - FROM) / (peak + 1.0 - 2.0 * FROM);
        c = mix(c * (to / peak), vec3(to), 1.0 - 1.0 / (0.12 * (peak - to) + 1.0));
      }
      return mix(c * 12.92, 1.055 * pow(max(c, 1e-6), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
    }
    vec3 at(vec2 uv) {
      vec4 shine = textureLod(uShine, uv, 0.0);
      return seen(textureLod(uLight, uv, 0.0).rgb * shine.a + shine.rgb);
    }
    void main() {
      vec2 size = vec2(textureSize(uShine, 0));
      vec3 c;
      if (uOf.x <= size.x) c = at(gl_FragCoord.xy / size);
      else {
        // Catmull and Rom's curve, in five looks between the spots.
        vec2 p = gl_FragCoord.xy / uOf * size, mid = floor(p - 0.5) + 0.5, f = p - mid;
        vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f);
        vec2 w12 = w1 + w2, p0 = (mid - 1.0) / size, p3 = (mid + 2.0) / size, p12 = (mid + w2 / w12) / size;
        float a = w12.x * w0.y, b = w0.x * w12.y, m = w12.x * w12.y, d = w3.x * w12.y, e = w12.x * w3.y;
        c = (at(vec2(p12.x, p0.y)) * a + at(vec2(p0.x, p12.y)) * b + at(p12) * m + at(vec2(p3.x, p12.y)) * d + at(vec2(p12.x, p3.y)) * e) / (a + b + m + d + e);
      }
      c = clamp(uSees * c, 0.0, 1.0);
      c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, uVivid);
      float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
      oColour = vec4(c + grain / 255.0, 1.0);
    }`);
  const over = (material, target) => {
    whole.material = material;
    renderer.setRenderTarget(target);
    renderer.render(flat, camera);
  };

  // ─── What is drawn ───
  const contact = createSoftContact();
  function fill() {
    web ??= body.mesh(webOf(level));
    kinds = makers.map((make) => make({ body, mesh: web, shared, level, look: { ...now }, seeds }));
    for (const kind of kinds) scene.add(kind.object);
    desk.under(body, { ...web, contact: contact.of(web, body.box) });
    desk.tone(now.tone);
  }
  function empty(old = kinds) {
    for (const kind of old) {
      scene.remove(kind.object);
      kind.dispose();
    }
  }
  /** Who is not shown any more: they go when the new ones were drawn, who have their shaders from them. */
  const gone = [];
  fill();

  let [wide_, high_, fine] = [1, 1, 1];
  /** The pictures that are drawn into, as large as they have to be. */
  function sheets() {
    const [x, y] = [Math.max(1, Math.round(wide_ * fine)), Math.max(1, Math.round(high_ * fine))];
    picture?.dispose();
    across?.dispose();
    picture = half(x, y, { count: 2, samples: level.samples, depthBuffer: true });
    across = [half(x, y), half(x, y)];
    across.dispose = () => across.forEach((one) => one.dispose());
    camera.aspect = wide_ / high_;
  }
  const whereabouts = ({ least, most } = body.box) => {
    return { middle: new THREE.Vector3(0, most[1] * 0.47, 0), wide: Math.max(Math.hypot(most[0], most[2]), Math.hypot(least[0], least[2]), most[1] * 0.5) };
  };
  /** The camera, where `view` says. */
  function place() {
    const box = view.frame ?? body.box;
    const { middle, wide } = whereabouts(box);
    const [turn, rise] = [view.turn, view.rise].map((v) => (v * Math.PI) / 180);
    // Close to a spot the way is measured from there; without one, or from afar, from his middle, and he is as wide as he is.
    const t = view.spot ? Math.min(1, Math.max(0, (1 - view.away) / 0.55)) : 0;
    const near = t * t * (3 - 2 * t);
    // On a wide picture it is his height that has to go in, on a high one his width.
    const whole = Math.max((wide * 1.2) / (Math.tan((camera.fov * Math.PI) / 360) * camera.aspect), (Math.max(box.most[1] * 0.5, wide * 0.62) * 1.62) / Math.tan((camera.fov * Math.PI) / 360));
    const far = whole * view.away + (view.away < 1 ? wide * (1 - view.away) * (1 - near) : 0);
    if (near > 0) middle.lerp(new THREE.Vector3(...view.spot), near);
    camera.position.set(Math.sin(turn) * Math.cos(rise), Math.sin(rise), Math.cos(turn) * Math.cos(rise)).multiplyScalar(far).add(middle);
    camera.position.y = Math.max(0.7, camera.position.y);
    camera.lookAt(middle);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    desk.focus(Math.max(1, far - (near < 1 ? wide * 0.6 * (1 - near) : 0)));
  }

  const stage = {
    renderer, shared,
    get kinds() { return kinds; },
    get mesh() { return web; },
    camera: view,
    size(w, h, ratio = 1) {
      const k = Math.min(ratio, level.scale);
      [wide_, high_] = [Math.round(w * k), Math.round(h * k)];
      renderer.setSize(wide_, high_, false);
      Object.assign(renderer.domElement.style, { width: `${w}px`, height: `${h}px` });
      show.uniforms.uOf.value.set(wide_, high_);
      sheets();
    },
    fine(k) {
      if (k === fine) return;
      fine = k;
      sheets();
    },
    light(name, dim = 1) {
      const { exposure = 1, wall = LIGHTS.lamp.wall, panes = 0.5, ...values } = typeof name === 'string' ? LIGHTS[name] : name;
      for (const [key, value] of Object.entries(values)) shared[key].value = key.endsWith('Colour') ? value.map((v) => v * dim) : value;
      show.uniforms.uExposure.value = exposure;
      desk.light({ wall: wall.map((colour) => colour.map((v) => v * (0.25 + 0.75 * dim))), panes });
      shaded = false;
    },
    aim(x, y) {
      place();
      const way = new THREE.Vector3(x * 2 - 1, 1 - y * 2, 0.5).unproject(camera).sub(camera.position).normalize();
      return { from: camera.position.toArray(), way: way.toArray() };
    },
    /** A pose as src/body/ has it; what a motion gives. */
    pose(pose) {
      numbers = poseNumbers(pose, body.box.most[1]);
      setPose(shared, numbers);
      shaded = false;
      return numbers;
    },
    /** The other way: where a point is in the picture. */
    see(point) {
      place();
      const at = new THREE.Vector3(...point).project(camera);
      return [at.x * 0.5 + 0.5, 0.5 - at.y * 0.5];
    },
    look(change) {
      Object.assign(now, change);
      if (change.tone) desk.tone(change.tone);
      for (const kind of kinds) kind.update(0, { ...now });
    },
    /** Who was there goes with the first picture of the new one: they share their shaders, which are not made again then. */
    swap(next, mesh = null, ready = {}) {
      const old = kinds;
      body = next;
      web = mesh;
      seeds = ready;
      fill();
      for (const { object } of old) scene.remove(object);
      gone.push(...old);
      stage.pose(REST);
    },
    follow(next, ready = {}, isStill = false) {
      const swap = (old, made) => {
        scene.remove(old.object);
        scene.add(made.object);
        gone.push(old);
      };
      const all = followKinds({ kinds, makers, from: body, isStill, at: { body: next, mesh: web, shared, level, look: { ...now }, seeds: ready }, swap });
      if (!all) return false;
      [kinds, body, seeds, shaded] = [all, next, ready, false];
      return true;
    },
    rest({ thickness, contact: kept, isHurried = false }) {
      for (const kind of kinds) kind.rest?.({ thickness, isHurried });
      contact.to(kept, isHurried);
    },
    /** Makes all that the card needs before the first picture, without holding the page up. */
    async ready() {
      renderer.setRenderTarget(picture);
      await renderer.compileAsync(scene, camera);
    },
    /** The colours as Toma sees them: one of src/vision/modes.js. */
    vision({ matrix, saturation }) {
      show.uniforms.uSees.value.set(...matrix.flat());
      show.uniforms.uVivid.value = saturation;
    },
    frame(seconds = 0) {
      shared.uSeconds.value += seconds;
      for (const kind of kinds) kind.update(seconds, now);
      const kept = contact.step(seconds);
      if (kept) desk.under(body, { contact: kept });
      const { middle, wide } = whereabouts();

      if (!shaded && level.shadows !== false) {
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

      // Who throws a shadow is drawn only where there is no picture of them.
      shared.uShade.value = shade.texture;
      place();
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
      if (gone.length) empty(gone.splice(0));
    },
    dispose() {
      empty([...kinds, ...gone]);
      for (const one of [shade, picture, across, desk, whole.geometry, spread, show]) one?.dispose();
      renderer.dispose();
    },
  };
  stage.pose(REST);
  stage.light(lit);
  return stage;
}

/** The material that a mesh of THREE throws its shadow with, when its points are the shape at rest: `mesh.userData.shade`. */
export const shadeOf = (shared) => new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3, uniforms: shared, side: THREE.DoubleSide,
  vertexShader: `${POSE_GLSL} out vec3 vPoint; void main() { vPoint = poseBody(position); gl_Position = projectionMatrix * viewMatrix * vec4(vPoint, 1.0); }`,
  fragmentShader: SHADE_FRAGMENT,
});
