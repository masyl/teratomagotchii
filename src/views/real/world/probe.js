import * as THREE from 'three';
import { pass, picture } from './gpu.js';

/**
 * What shining things show of the room (docs/REALROOM.md part 4.3): one cube of pictures from one point of the place, with ever duller copies of itself for
 * rougher surfaces. It has the room and its still things alone: neither Gotchii nor a hand, and never a person.
 */
const EDGE = 128;
const DULL = 5; // the last copy, for a surface like chalk

const SIDES = [[1, 0, 0, 0, -1, 0], [-1, 0, 0, 0, -1, 0], [0, 1, 0, 0, 0, 1], [0, -1, 0, 0, 0, -1], [0, 0, 1, 0, -1, 0], [0, 0, -1, 0, -1, 0]];
const WAY = /* glsl */ `
uniform int uSide;
vec3 wayOf(vec2 uv) {
  vec2 p = uv * 2.0 - 1.0;
  if (uSide == 0) return vec3(1.0, -p.y, -p.x);
  if (uSide == 1) return vec3(-1.0, -p.y, p.x);
  if (uSide == 2) return vec3(p.x, 1.0, p.y);
  if (uSide == 3) return vec3(p.x, -1.0, -p.y);
  if (uSide == 4) return vec3(p.x, -p.y, 1.0);
  return vec3(-p.x, -p.y, -1.0);
}`;

export function createProbe(gpu) {
  const levels = Math.log2(EDGE) + 1;
  const cube = () => new THREE.WebGLCubeRenderTarget(EDGE, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  const [raw, smooth] = [cube(), cube()];
  const copy = pass({ uFrom: { value: null } }, 'uniform sampler2D uFrom; out vec4 o; void main() { o = min(vec4(texture(uFrom, vUv).rgb, 1.0), vec4(200.0)); }');
  const dull = pass({ uRaw: { value: null }, uSide: { value: 0 }, uRough: { value: 0 } }, `${WAY}
    uniform samplerCube uRaw; uniform float uRough; out vec4 o;
    void main() {
      vec3 n = normalize(wayOf(vUv));
      if (uRough < 0.01) { o = textureLod(uRaw, n, 0.0); return; }
      vec3 x = normalize(abs(n.y) < 0.9 ? cross(vec3(0.0, 1.0, 0.0), n) : cross(vec3(1.0, 0.0, 0.0), n)), y = cross(n, x);
      float a = uRough * uRough; vec3 sum = vec3(0.0); float all = 0.0;
      const int N = 48;
      for (int i = 0; i < N; i++) {
        float u = (float(i) + 0.5) / float(N), f = float(i) * 2.39996;
        float c = sqrt((1.0 - u) / (1.0 + (a * a - 1.0) * u)), s = sqrt(1.0 - c * c);
        vec3 h = s * cos(f) * x + s * sin(f) * y + c * n;
        vec3 l = 2.0 * c * h - n;
        float nl = dot(n, l);
        if (nl <= 0.0) continue;
        float d = c * c * (a * a - 1.0) + 1.0;
        float share = a * a / (3.14159265 * d * d) * 0.25;
        float wide = 0.5 * log2(${(EDGE * EDGE * 6).toFixed(1)} / (4.0 * 3.14159265 * float(N) * share)) + 0.7;
        sum += textureLod(uRaw, l, max(wide, 0.0)).rgb * nl; all += nl;
      }
      o = vec4(sum / all, 1.0);
    }`);
  const eye = new THREE.PerspectiveCamera(90, 1, 1, 900);
  const face = picture(EDGE, EDGE);
  return {
    passes: [copy, dull], texture: smooth.texture, bytes: Math.round(EDGE * EDGE * 6 * 8 * (4 / 3)) * 2,
    /** One side a step. at: from where, world space; draw(camera, target): the picture of the room, all its light together, in one target. */
    *shoot(at, draw) {
      for (let side = 0; side < 6; side++) {
        const [x, y, z, a, b, c] = SIDES[side];
        eye.position.set(...at);
        eye.up.set(a, b, c);
        eye.lookAt(at[0] + x, at[1] + y, at[2] + z);
        eye.updateMatrixWorld();
        draw(eye, face);
        copy.uniforms.uFrom.value = face.texture;
        gpu.draw(copy, raw, side);
        yield;
      }
      dull.uniforms.uRaw.value = raw.texture;
      gpu.draw(copy, raw, 5); // its smaller copies once more, now that all sides are there
      for (let mip = 0; mip < levels; mip++) {
        // The scratch frame that three uses for a smaller copy keeps the size of the target: it is set here.
        const size = EDGE >> mip;
        smooth.viewport.set(0, 0, size, size);
        for (let side = 0; side < 6; side++) {
          dull.uniforms.uSide.value = side;
          dull.uniforms.uRough.value = Math.min(1, mip / DULL);
          smooth.texture.generateMipmaps = mip === 0 && side === 5;
          gpu.draw(dull, smooth, side, mip);
        }
        yield;
      }
      smooth.viewport.set(0, 0, EDGE, EDGE);
      smooth.texture.generateMipmaps = true;
    },
    dispose(give = (material) => material.dispose()) {
      [raw, smooth, face].forEach((one) => one.dispose());
      [copy, dull].forEach(give);
    },
  };
}
