import * as THREE from 'three';
import { pass, picture } from './gpu.js';
import { KEYS, SIGHT_GLSL } from './light.glsl.js';

/**
 * Shadows and hollows (docs/REALROOM.md part 4.4). Each key has two shadow maps: of the still room, made only when something in it was moved, and a small one of
 * Gotchii, made whenever he moves. Both hold how far the first thing is from the light, cm. From them, and from the depth of a picture half the size of the
 * screen, comes the veil: how open a spot is and how much of each key gets there, soft in proportion to how far away the thing is that throws the shadow.
 */

/** Layers of three.js: what is in the picture is on 0; what throws a shadow, and what the veil sees, are on these too. */
export const CASTS = 1;
export const SEEN = 2;

const DISTANCE = /* glsl */ `
uniform vec3 uFrom; uniform float uSun; uniform vec3 uTo;
in vec3 vPoint; out vec4 o;
void main() { o = vec4(uSun > 0.5 ? dot(uTo, uFrom - vPoint) : distance(uFrom, vPoint)); }`;
const POINT = `out vec3 vPoint; void main() { mat4 at = modelMatrix;
#ifdef USE_INSTANCING
  at = at * instanceMatrix;
#endif
  vec4 p = at * vec4(position, 1.0); vPoint = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`;
const LOOKS = `${SIGHT_GLSL}
in vec3 vPoint; out vec4 o; void main() { if (isInTheWay(vPoint)) discard; vec3 n = normalize(cross(dFdx(vPoint), dFdy(vPoint))); o = vec4(n * 0.5 + 0.5, 1.0); }`;

const VEIL = /* glsl */ `
layout(location = 0) out vec4 oVeil;
layout(location = 1) out vec4 oWide;
uniform sampler2D uLooks;
uniform highp sampler2D uDepth;
uniform mat4 uBack; uniform mat4 uView; uniform vec3 uEye;
uniform vec2 uSize; uniform float uPerCm;
uniform highp sampler2DArray uStill, uHis;
uniform mat4 uStillView[${KEYS}]; uniform mat4 uHisView[${KEYS}];
uniform vec4 uKeyAt[${KEYS}]; uniform vec4 uKeyColour[${KEYS}];
uniform vec3 uSunFrom, uSunHis; // where the sun's two maps are seen from
uniform vec4 uSpan[${KEYS}];     // width of a still map at 1 cm (the sun: anywhere), of his map; the edge of a spot of each
uniform float uHim; uniform vec4 uHisBall;
uniform float uReach; uniform float uCoarse;
vec3 pointAt(vec2 uv, float depth) { vec4 q = uBack * vec4(vec3(uv, depth) * 2.0 - 1.0, 1.0); return q.xyz / q.w; }

float mapLight(highp sampler2DArray map, int k, mat4 view, vec3 p, vec3 n, bool sun, bool his, float turn, inout float wide) {
  vec3 to = sun ? uKeyAt[k].xyz : normalize(uKeyAt[k].xyz - p);
  float slope = clamp(dot(n, to), 0.0, 1.0);
  float edge = his ? uSpan[k].w : uSpan[k].z;
  float far = sun ? (his ? distance(uSunHis, p) : dot(uKeyAt[k].xyz, uSunFrom - p)) : distance(uKeyAt[k].xyz, p);
  bool even = sun && !his;
  float texel = edge * (even ? 1.0 : far);
  p += n * (0.02 + texel * 1.2 * (1.0 - 0.7 * slope));
  far = sun ? (his ? distance(uSunHis, p) : dot(uKeyAt[k].xyz, uSunFrom - p)) : distance(uKeyAt[k].xyz, p);
  vec4 q = view * vec4(p, 1.0);
  if (q.w <= 0.0) return 1.0;
  vec2 uv = q.xy / q.w * 0.5 + 0.5;
  if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return even ? 0.0 : 1.0;
  float span = (his ? uSpan[k].y : uSpan[k].x) * (even ? 1.0 : far);   // cm that the map is wide here
  float half_ = uKeyAt[k].w;
  float slack = 0.05 + uCoarse * far + texel * (1.0 + 2.0 * (1.0 - slope));
  // How far away is what stands in the light?
  float look = (sun ? half_ * 60.0 : half_ * 0.9) / span;
  float sum = 0.0, many = 0.0;
  for (int i = 0; i < 8; i++) {
    float r = sqrt((float(i) + 0.5) / 8.0) * look, a = float(i) * 2.39996 + turn;
    float d = textureLod(map, vec3(uv + r * vec2(cos(a), sin(a)), float(k)), 0.0).r;
    if (d < far - slack) { sum += d; many += 1.0; }
  }
  if (many < 0.5) return 1.0;
  float gap = max(0.0, far - sum / many);
  float soft = sun ? half_ * gap : half_ * gap / max(sum / many, 1.0);   // cm, half the width of the soft edge
  wide = max(wide, soft);
  float reach = max(soft, texel * 0.9) / span;
  float in_ = 0.0;
  for (int i = 0; i < 10; i++) {
    float r = sqrt((float(i) + 0.5) / 10.0) * reach, a = float(i) * 2.39996 + turn;
    float d = textureLod(map, vec3(uv + r * vec2(cos(a), sin(a)), float(k)), 0.0).r;
    in_ += smoothstep(-slack * 1.5, -slack * 0.5, d - far);
  }
  return in_ / 10.0;
}
void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  float depth = texelFetch(uDepth, ivec2(gl_FragCoord.xy), 0).r;
  if (depth >= 1.0) { oVeil = vec4(1.0); oWide = vec4(0.0); return; }
  vec3 p = pointAt(uv, depth);
  vec3 n = normalize(texelFetch(uLooks, ivec2(gl_FragCoord.xy), 0).xyz * 2.0 - 1.0);
  float away = distance(uEye, p);
  float px = uPerCm / away;                                             // spots to a cm
  ivec2 c = ivec2(gl_FragCoord.xy) & 3;
  float turn = float(c.x * 4 + ((c.y * 5 + c.x * 3) & 3)) / 16.0;      // sixteen turns, which the next pass brings together

  // Hollows: how much of the sky over a spot is free, by the horizon to four sides.
  float open = 1.0;
#if HOLLOWS > 0
  vec3 v = normalize(uEye - p);
  float reach = min(uReach * px, 0.18 * uSize.y);
  float sum = 0.0;
  for (int s = 0; s < HOLLOWS; s++) {
    float a = 3.14159265 * (float(s) + turn) / float(HOLLOWS);
    vec2 way = vec2(cos(a), sin(a));
    vec3 side = pointAt(uv + way / uSize, depth) - pointAt(uv, depth);
    vec3 plane = normalize(cross(side, v));
    vec3 flat_ = n - plane * dot(n, plane);
    float long_ = max(length(flat_), 1e-4);
    vec3 along = normalize(cross(v, plane));
    float tilt = sign(dot(along, flat_)) * acos(clamp(dot(flat_, v) / long_, -1.0, 1.0));
    float h[2];
    for (int d = 0; d < 2; d++) {
      float most = cos(tilt + (d == 0 ? -1.5707963 : 1.5707963));
      for (int i = 0; i < 5; i++) {
        float r = (float(i) + fract(turn * 7.0 + float(s) * 0.5) * 0.9 + 0.15) / 5.0;
        vec2 at = uv + way * (d == 0 ? -1.0 : 1.0) * max(r * r * reach, float(i) + 1.0) / uSize;
        if (any(lessThan(at, vec2(0.0))) || any(greaterThan(at, vec2(1.0)))) continue;
        vec3 q = pointAt(at, textureLod(uDepth, at, 0.0).r) - p;
        float l = length(q);
        most = max(most, mix(cos(tilt + (d == 0 ? -1.5707963 : 1.5707963)), dot(q, v) / max(l, 1e-4), smoothstep(uReach, uReach * 0.35, l)));
      }
      h[d] = acos(clamp(most, -1.0, 1.0)) * (d == 0 ? -1.0 : 1.0);
    }
    float a0 = tilt + max(h[0] - tilt, -1.5707963), a1 = tilt + min(h[1] - tilt, 1.5707963);
    sum += long_ * 0.25 * ((-cos(2.0 * a0 - tilt) + cos(tilt) + 2.0 * a0 * sin(tilt)) + (-cos(2.0 * a1 - tilt) + cos(tilt) + 2.0 * a1 * sin(tilt)));
  }
  open = clamp(sum / float(HOLLOWS), 0.0, 1.0);
#endif
  vec4 through = vec4(open, 1.0, 1.0, 1.0), soft_ = vec4(0.5, 0.0, 0.0, 0.0);
  for (int k = 0; k < ${KEYS}; k++) {
    int kind = int(uKeyColour[k].w + 0.5);
    if (kind == 0) continue;
    bool sun = kind == 4;
    float wide = 0.0;
    float in_ = 1.0;
    vec3 to = sun ? uKeyAt[k].xyz : normalize(uKeyAt[k].xyz - p);
    // What looks away: is there light on the other side of it? Cloth, paper and leaves let some through.
    if (dot(n, to) < -0.05) in_ = mapLight(uStill, k, uStillView[k], p + to * 0.7, to, sun, false, turn * 6.2831853, wide);
    else {
      in_ = mapLight(uStill, k, uStillView[k], p, n, sun, false, turn * 6.2831853, wide);
      // His map only where his shadow can be: behind him as the light sees it.
      vec3 h = uHisBall.xyz - p;
      float t = dot(h, to);
      if (uHim > 0.5 && in_ > 0.0 && t > -uHisBall.w && length(h - to * t) < uHisBall.w * 1.6 + 1.0) in_ *= mapLight(uHis, k, uHisView[k], p, n, sun, true, turn * 6.2831853, wide);
    }
    through[k + 1] = in_;
    soft_[k + 1] = clamp(wide * px / 8.0, 0.0, 1.0);
  }
  oVeil = through; oWide = soft_;
}`;

/** The sixteen turns come together, over so many spots as the shadow is soft; never over an edge. */
const CALM = /* glsl */ `
uniform sampler2D uVeil, uWide; uniform highp sampler2D uDepth; uniform vec2 uClip; out vec4 o;
float farOf(float d) { return 2.0 * uClip.x * uClip.y / (uClip.y + uClip.x - (d * 2.0 - 1.0) * (uClip.y - uClip.x)); }
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy), most = textureSize(uVeil, 0) - 1;
  float here = farOf(texelFetch(uDepth, c, 0).r);
  float rise = max(abs(farOf(texelFetch(uDepth, min(c + ivec2(1, 0), most), 0).r) - here), abs(farOf(texelFetch(uDepth, min(c + ivec2(0, 1), most), 0).r) - here));
  vec4 w = texelFetch(uWide, c, 0);
  for (int i = 0; i < 4; i++) w = max(w, texelFetch(uWide, clamp(c + ivec2(i < 2 ? i * 4 - 2 : 0, i < 2 ? 0 : i * 4 - 10), ivec2(0), most), 0));
  vec4 s = clamp(w * 8.0 * 0.6, vec4(0.32), vec4(2.4));
  s.x = 2.4;
  vec4 k2 = -0.5 / (s * s);
  vec4 sum = vec4(0.0), all = vec4(0.0);
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    ivec2 t = clamp(c + ivec2(i, j), ivec2(0), most);
    float d2 = float(i * i + j * j);
    float gap = abs(farOf(texelFetch(uDepth, t, 0).r) - here);
    // Even over four by four, where the sixteen turns repeat, for what is soft.
    float all4 = (abs(i) == 2 ? 0.5 : 1.0) * (abs(j) == 2 ? 0.5 : 1.0);
    vec4 k = mix(exp(k2 * d2), vec4(all4), smoothstep(vec4(0.9), vec4(1.6), s)) * exp(-gap / (0.02 + 0.0015 * here + min(rise, 0.3) * 3.0));
    sum += texelFetch(uVeil, t, 0) * k; all += k;
  }
  o = sum / all;
}`;

/** shadows: false: every light goes through everything, but the sun still comes in by the window alone. */
export function createShadows(gpu, { still: stillEdge = 2048, his: hisEdge = 1024, hollows = 2, shadows: isOn = true } = {}) {
  const { renderer, floats } = gpu;
  const [still, his] = isOn ? [stillEdge, hisEdge] : [4, 4];
  const array = (edge) => {
    const target = new THREE.WebGLArrayRenderTarget(edge, edge, KEYS, { type: floats ? THREE.FloatType : THREE.HalfFloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
    return target;
  };
  const [room, him] = [array(still), array(his)];
  const distance = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { uFrom: { value: null }, uSun: { value: 0 }, uTo: { value: null } }, vertexShader: POINT, fragmentShader: DISTANCE, side: THREE.DoubleSide });
  const looks = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: POINT, fragmentShader: LOOKS, side: THREE.DoubleSide });
  const matrices = () => Array.from({ length: KEYS }, () => new THREE.Matrix4());
  const [views, hisViews] = [matrices(), matrices()];
  const uniforms = {
    uLooks: { value: null }, uDepth: { value: null }, uBack: { value: new THREE.Matrix4() }, uView: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() }, uSize: { value: [1, 1] }, uPerCm: { value: 1 },
    uStill: { value: room.texture }, uHis: { value: him.texture }, uStillView: { value: views }, uHisView: { value: hisViews }, uSunFrom: { value: new THREE.Vector3() }, uSunHis: { value: new THREE.Vector3() }, uSpan: { value: Array.from({ length: KEYS }, () => new THREE.Vector4(1, 1, 1, 1)) },
    uHim: { value: 0 }, uHisBall: { value: new THREE.Vector4(0, 6, 0, 10) }, uReach: { value: 7 },
    /** Of how far away something is, so much may be wrong with it: half floats have eleven digits of two. */
    uCoarse: { value: floats ? 0 : 0.0012 },
  };
  const veil = pass(uniforms, VEIL, { defines: { HOLLOWS: hollows } });
  const calm = pass({ uVeil: { value: null }, uWide: { value: null }, uDepth: { value: null }, uClip: { value: null } }, CALM);
  const [round, even] = [new THREE.PerspectiveCamera(), new THREE.OrthographicCamera()];
  const FAR = floats ? 1500 : 260;
  /** The camera that sees what key k lights. ball: [x, y, z, r], only that; else all the room in `box` (three.js Box3). */
  function eyeOf({ kind, at, axis, view: wide, window: opening, across, up }, box, ball) {
    const sun = kind === 4;
    if (sun && !ball) {
      const middle = box.getCenter(new THREE.Vector3());
      even.position.copy(middle).addScaledVector(new THREE.Vector3(...at), 400);
      even.up.set(0, 1, 0);
      even.lookAt(middle);
      even.updateMatrixWorld();
      const seen = new THREE.Box3();
      // Sun is only where it came through the window: the map is as wide as that, and all beside it is shade.
      for (let i = 0; i < 4; i++) seen.expandByPoint(new THREE.Vector3(...opening).addScaledVector(new THREE.Vector3(...across), i & 1 ? 1.12 : -1.12).addScaledVector(new THREE.Vector3(...up), i & 2 ? 1.1 : -1.1).applyMatrix4(even.matrixWorldInverse));
      const half = Math.max(seen.max.x - seen.min.x, seen.max.y - seen.min.y) / 2;
      const [cx, cy] = [(seen.max.x + seen.min.x) / 2, (seen.max.y + seen.min.y) / 2];
      Object.assign(even, { left: cx - half, right: cx + half, bottom: cy - half, top: cy + half, near: 1, far: 1200 });
      even.updateProjectionMatrix();
      return { eye: even, from: even.position.clone(), span: 2 * half };
    }
    const from = new THREE.Vector3(...at);
    if (sun) from.multiplyScalar(FAR).add(new THREE.Vector3(...ball));
    const to = ball ? new THREE.Vector3(...ball) : from.clone().add(new THREE.Vector3(...axis));
    const away = ball ? from.distanceTo(to) : 0;
    round.position.copy(from);
    const way = to.clone().sub(from).normalize();
    round.up.set(...(Math.abs(way.y) > 0.9 ? [0, 0, -1] : [0, 1, 0]));
    round.lookAt(to);
    Object.assign(round, { fov: ball ? Math.min(110, THREE.MathUtils.radToDeg(2 * Math.asin(Math.min(0.8, ball[3] / away)))) : wide, aspect: 1, near: sun ? FAR - 100 : 1.5, far: sun ? FAR + 200 : 700 });
    round.updateProjectionMatrix();
    round.updateMatrixWorld();
    return { eye: round, from, span: 2 * Math.tan(THREE.MathUtils.degToRad(round.fov / 2)) };
  }
  const white = new THREE.Color(1, 1, 1).multiplyScalar(floats ? 1e6 : 6e4);
  const see = (eye) => new THREE.Matrix4().multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);
  /** Without shadows the sun is still where the window lets it in: x and y are inside of ±1 for what sees it through the opening. */
  function through({ at, window: opening, across, up }) {
    const [to, a, b, w] = [at, across, up, opening].map((v) => new THREE.Vector3(...v));
    const wall = a.clone().cross(b);
    const [face, off] = [wall.dot(to), wall.dot(w)];
    // p + to · (off − wall·p) / face is where its way to the sun meets the wall.
    const row = (edge) => {
      const long = edge.lengthSq();
      const slant = edge.dot(to) / face;
      return [...edge.clone().addScaledVector(wall, -slant).divideScalar(long).toArray(), (slant * off - edge.dot(w)) / long];
    };
    return new THREE.Matrix4().set(...row(a), ...row(b), 0, 0, 0, 0, 0, 0, 0, 1);
  }
  const shadows = {
    uniforms, room, him,
    bytes: (still * still + his * his) * KEYS * (floats ? 4 : 2) + (still * still + his * his) * 4,
    /** The still room's shadow of key k. scene: with everything that is on the layer CASTS. */
    cast(k, key, scene, box) {
      const { eye, from, span } = eyeOf(key, box, null);
      eye.layers.set(CASTS);
      Object.assign(distance.uniforms.uFrom, { value: from });
      distance.uniforms.uSun.value = key.kind === 4 ? 1 : 0;
      distance.uniforms.uTo.value = key.at;
      views[k].copy(!isOn && key.kind === 4 && key.window ? through(key) : see(eye));
      const s = uniforms.uSpan.value[k];
      s.x = span;
      s.z = span / still;
      if (key.kind === 4) uniforms.uSunFrom.value.copy(from);
      renderer.setRenderTarget(room, k);
      renderer.setClearColor(white, 1);
      renderer.clear(true, true, false);
      if (!isOn) return;
      scene.overrideMaterial = distance;
      renderer.render(scene, eye);
      scene.overrideMaterial = null;
    },
    /** His. draw(eye, from): draws him with the material that throws his shadow, whose uLampAt is `from`. */
    castHim(k, key, ball, draw) {
      const { eye, from, span } = eyeOf(key, null, ball);
      eye.layers.set(0);
      hisViews[k].copy(see(eye));
      const s = uniforms.uSpan.value[k];
      s.y = span;
      s.w = span / his;
      if (key.kind === 4) uniforms.uSunHis.value.copy(from);
      uniforms.uHisBall.value.set(...ball);
      renderer.setRenderTarget(him, k);
      renderer.setClearColor(white, 1);
      renderer.clear(true, true, false);
      if (isOn) draw(eye, from);
    },
    /** For a view without a veil: what tells his materials where a spot of the picture is. */
    from(eye) {
      uniforms.uBack.value.copy(see(eye)).invert();
    },
    /** The veil for a view: { first, target, spare, depth } are pictures of the view (stage.js). */
    veil(eye, view) {
      const u = uniforms;
      u.uLooks.value = view.looks.texture;
      u.uDepth.value = view.looks.depthTexture;
      u.uBack.value.copy(see(eye)).invert();
      u.uEye.value.copy(eye.position);
      u.uSize.value = [view.looks.width, view.looks.height];
      u.uPerCm.value = view.looks.height / (2 * Math.tan(THREE.MathUtils.degToRad(eye.fov / 2)));
      gpu.draw(veil, view.rough);
      calm.uniforms.uVeil.value = view.rough.textures[0];
      calm.uniforms.uWide.value = view.rough.textures[1];
      calm.uniforms.uDepth.value = view.looks.depthTexture;
      calm.uniforms.uClip.value = [eye.near, eye.far];
      gpu.draw(calm, view.veil);
    },
    looks, distance, passes: [veil, calm],
    /** The pictures that a view needs: half the size of its own. */
    view(w, h) {
      const [x, y] = [w, h].map((n) => Math.max(8, Math.ceil(n / 2)));
      const flat = { type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
      const depthTexture = new THREE.DepthTexture(x, y, THREE.UnsignedIntType);
      const view = { w, h, looks: picture(x, y, { ...flat, depthBuffer: true, depthTexture }), rough: picture(x, y, { ...flat, count: 2 }), veil: picture(x, y, { type: THREE.UnsignedByteType }) };
      view.dispose = () => [view.looks, view.rough, view.veil, depthTexture].forEach((one) => one.dispose());
      view.bytes = x * y * 20;
      return view;
    },
    dispose: () => [room, him, distance, looks, veil, calm].forEach((one) => one.dispose()),
  };
  return shadows;
}
