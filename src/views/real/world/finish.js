import * as THREE from 'three';
import { pass, picture } from './gpu.js';

/**
 * From light to the screen (docs/REALROOM.md part 4.5): the light spread under living skin, as src/views/real/stage.js does it; what is out of focus; the glare of
 * a lamp in the eye; how wide the pupil is; and the one curve that both stages share. The curve and the spread are those of stage.js, copied: `CURVE_GLSL`
 * belongs in common.js, which is track body's.
 */
export const CURVE_GLSL = /* glsl */ `
vec3 curve(vec3 c) {
  float peak = max(c.r, max(c.g, c.b));
  const float FROM = 0.72;
  if (peak > FROM) {
    float to = 1.0 - (1.0 - FROM) * (1.0 - FROM) / (peak + 1.0 - 2.0 * FROM);
    c = mix(c * (to / peak), vec3(to), 1.0 - 1.0 / (0.12 * (peak - to) + 1.0));
  }
  return mix(c * 12.92, 1.055 * pow(max(c, 1e-6), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}`;

export function createFinish(gpu) {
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
  /** A quarter of the size, exposed: what shines too much for the eye, and what is far out of focus. */
  const small = pass({ uLight: { value: null }, uShine: { value: null }, uExposure: { value: [1, 1, 1] } }, `uniform sampler2D uLight, uShine; uniform vec3 uExposure; out vec4 o;
    void main() {
      vec2 px = 1.0 / vec2(textureSize(uShine, 0));
      vec3 sum = vec3(0.0); float all = 0.0;
      for (int i = 0; i < 4; i++) {
        vec2 at = vUv + px * (vec2(i & 1, i >> 1) * 2.0 - 1.0);
        vec3 c = max(texture(uLight, at).rgb * texture(uShine, at).a + texture(uShine, at).rgb, 0.0) * uExposure;
        float k = 1.0 / (1.0 + max(c.r, max(c.g, c.b)));
        sum += c * k; all += k;
      }
      o = vec4(sum / all, 1.0);
    }`);
  const down = pass({ uFrom: { value: null } }, `uniform sampler2D uFrom; out vec4 o;
    void main() {
      vec2 px = 1.0 / vec2(textureSize(uFrom, 0));
      vec3 c = texture(uFrom, vUv).rgb * 4.0;
      for (int i = 0; i < 4; i++) c += texture(uFrom, vUv + px * (vec2(i & 1, i >> 1) * 2.0 - 1.0)).rgb;
      o = vec4(c / 8.0, 1.0);
    }`);
  const up = pass({ uFrom: { value: null } }, `uniform sampler2D uFrom; out vec4 o;
    void main() {
      vec2 px = 0.5 / vec2(textureSize(uFrom, 0));
      vec3 c = vec3(0.0);
      for (int i = 0; i < 4; i++) {
        vec2 d = vec2(i & 1, i >> 1) * 2.0 - 1.0;
        c += texture(uFrom, vUv + px * d).rgb * 2.0 + texture(uFrom, vUv + px * 2.0 * (i < 2 ? vec2(d.x, 0.0) : vec2(0.0, d.x))).rgb;
      }
      o = vec4(c / 12.0, 1.0);
    }`, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true });
  const show = pass({ uLight: { value: null }, uShine: { value: null }, uGlare: { value: null }, uBlur: { value: null }, uDepth: { value: null }, uClip: { value: [1, 600] }, uExposure: { value: [1, 1, 1] }, uFocus: { value: [50, 0] }, uGlares: { value: 1 }, uSeed: { value: 0 }, uSees: { value: new THREE.Matrix3() }, uVivid: { value: 1 } }, `
    uniform sampler2D uLight, uShine, uGlare, uBlur; uniform highp sampler2D uDepth;
    uniform vec2 uClip, uFocus; uniform vec3 uExposure; uniform float uSeed, uVivid, uGlares; uniform mat3 uSees; out vec4 oColour;
    ${CURVE_GLSL}
    float farOf(float d) { return 2.0 * uClip.x * uClip.y / (uClip.y + uClip.x - (d * 2.0 - 1.0) * (uClip.y - uClip.x)); }
    void main() {
      ivec2 at = ivec2(gl_FragCoord.xy);
      vec3 c = max(texelFetch(uLight, at, 0).rgb * texelFetch(uShine, at, 0).a + texelFetch(uShine, at, 0).rgb, 0.0) * uExposure;
      if (uFocus.y > 0.0) {
        // Only what is behind him goes soft: the eye rests on him and on what lies about him.
        float away = farOf(texture(uDepth, vUv).r);
        float soft = uFocus.y * max(0.0, 1.0 - uFocus.x / away);
        if (soft > 0.35) {
          vec2 size = vec2(textureSize(uShine, 0));
          vec3 sum = vec3(0.0); float all = 0.0;
          for (int i = 0; i < 8; i++) {
            float r = sqrt((float(i) + 0.5) / 8.0) * soft, a = float(i) * 2.39996;
            vec2 q = vUv + r * vec2(cos(a), sin(a)) / size;
            float k = 0.02 + smoothstep(0.0, 1.0, uFocus.y * max(0.0, 1.0 - uFocus.x / farOf(texture(uDepth, q).r)) - r * 0.5 + 0.5);
            sum += texture(uBlur, q).rgb * k; all += k;
          }
          c = mix(c, sum / all, smoothstep(0.35, 2.0, soft));
        }
      }
      if (uGlares > 0.5) c = mix(c, texture(uGlare, vUv).rgb / 3.6, 0.055);
      vec2 q = vUv * 2.0 - 1.0;
      c *= 1.0 - 0.16 * dot(q, q) * 0.5;
      c = curve(c);
      c = clamp(uSees * c, 0.0, 1.0);
      c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, uVivid);
      float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy + uSeed * 5.588238, vec2(0.06711056, 0.00583715)))) - 0.5;
      oColour = vec4(c + grain / 255.0, 1.0);
    }`);
  let glare = [];
  let across = [];
  let shines = true;
  const free = () => {
    for (const one of [...glare, ...across]) one.dispose();
    glare = [];
    across = [];
  };
  return {
    passes: [spread, small, down, up, show],
    vision({ matrix, saturation }) {
      show.uniforms.uSees.value.set(...matrix.flat());
      show.uniforms.uVivid.value = saturation;
    },
    /** glare: the glow round what shines; blur: the first of its pictures is needed for what is out of focus too. */
    size(w, h, spreads, { glare: isOn = true, blur = true } = {}) {
      free();
      shines = isOn;
      for (let i = 1; i < (isOn ? 7 : blur ? 2 : 1) && Math.min(w, h) >> i > 8; i++) glare.push(picture(w >> i, h >> i));
      if (spreads) across = [picture(w, h), picture(w, h)];
    },
    /** picture: two outputs; depth: of the view, half its size; wide: cm of the spread, or null; box: the part of the picture that he is in [x, y, w, h]. */
    show({ picture: from, depth, clip, exposure, focus, seed = 0, wide = null, box = null, perCm = 1, into = null }) {
      let light = from.textures[0];
      if (wide && across.length) {
        spread.uniforms.uWide.value = wide;
        [[1, 0], [0, 1]].forEach(([x, y], i) => {
          spread.uniforms.uFrom.value = light;
          spread.uniforms.uStep.value.set(x * perCm, y * perCm);
          if (box) {
            // Outside of the box there is none of his light, nor what was left there when he stood elsewhere in the picture.
            across[i].scissorTest = false;
            gpu.renderer.setRenderTarget(across[i]);
            gpu.renderer.setClearColor(0x000000, 0);
            gpu.renderer.clear(true, false, false);
          }
          across[i].scissorTest = !!box;
          if (box) across[i].scissor.set(...box);
          gpu.draw(spread, across[i]);
          light = across[i].texture;
        });
      }
      small.uniforms.uLight.value = light;
      small.uniforms.uShine.value = from.textures[1];
      small.uniforms.uExposure.value = exposure;
      if (glare.length) gpu.draw(small, glare[0]);
      for (let i = 1; i < glare.length; i++) {
        down.uniforms.uFrom.value = glare[i - 1].texture;
        gpu.draw(down, glare[i]);
      }
      // From the smallest up, each on top of the next; the first one stays as it is, for what is out of focus.
      for (let i = glare.length - 1; i > 1; i--) {
        up.uniforms.uFrom.value = glare[i].texture;
        gpu.draw(up, glare[i - 1]);
      }
      const u = show.uniforms;
      u.uLight.value = light;
      u.uShine.value = from.textures[1];
      u.uGlares.value = shines && glare.length > 1 ? 1 : 0;
      u.uGlare.value = glare[1]?.texture ?? null;
      u.uBlur.value = glare[0]?.texture ?? null;
      u.uDepth.value = depth;
      u.uClip.value = clip;
      u.uExposure.value = exposure;
      u.uFocus.value = focus;
      u.uSeed.value = seed;
      gpu.draw(show, into);
    },
    get bytes() {
      return [...glare, ...across].reduce((sum, { width, height }) => sum + width * height * 8, 0);
    },
    dispose() {
      free();
      for (const one of [spread, small, down, up, show]) one.dispose();
    },
  };
}
