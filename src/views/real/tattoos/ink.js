import * as THREE from 'three';
import { MOST, SPOTS } from '../../../game/tattoos.js';
import { SHINES, tattoo } from '../../../tattoos/index.js';
import { frameOf, under } from './frame.js';

/**
 * The tattoos in his skin (docs/TATTOOS.md part 6): a picture for each, one layer of one texture, and where it lies. The skin's shader (../skin/shader.js) asks
 * `inkOn()` for each of its spots; so they move, are lit, get dirty and wet as the skin does.
 */
const KINDS = { foil: 1, glitter: 2, glow: 3 };
/** Where it is special stands in a layer of its own; a layer counts so much beside the kind. */
const BESIDE = 4;

export const INK_GLSL = /* glsl */ `
uniform highp sampler2DArray uInks;
uniform int uInkMany;
uniform vec4 uInkAt[${MOST}];    // where, and half its width
uniform vec4 uInkRight[${MOST}]; // its right, and how worn
uniform vec4 uInkUp[${MOST}];    // its up, and what is special about its ink: KINDS + ${BESIDE} × the layer that says where
/** p: the spot at rest. rgb: the ink, linear; a: how much of it covers. kind: of the topmost one, and shines: how much of that is here. */
vec4 inkOn(vec3 p, out float kind, out float shines, out float worn) {
  vec4 all = vec4(0.0);
  kind = shines = worn = 0.0;
  if (uInkMany == 0) return all;
  vec3 px = dFdx(p), py = dFdy(p);
  for (int i = 0; i < uInkMany; i++) {
    vec4 at = uInkAt[i];
    vec3 d = p - at.xyz;
    if (dot(d, d) > at.w * at.w * 3.2) continue;
    vec3 r = uInkRight[i].xyz, u = uInkUp[i].xyz;
    vec2 q = vec2(dot(d, r), dot(d, u)) / at.w;
    if (max(abs(q.x), abs(q.y)) > 1.0 || abs(dot(d, cross(r, u))) > at.w * 1.2) continue;
    vec2 k = vec2(0.5, -0.5) / at.w;
    vec2 x = q * vec2(0.5, -0.5) + 0.5, dx = vec2(dot(px, r), dot(px, u)) * k, dy = vec2(dot(py, r), dot(py, u)) * k;
    vec4 one = textureGrad(uInks, vec3(x, float(i)), dx, dy);
    all = vec4(mix(all.rgb, one.rgb, one.a), 1.0 - (1.0 - all.a) * (1.0 - one.a));
    float own = uInkUp[i].w;
    shines *= 1.0 - one.a;
    if (one.a > 0.5) {
      worn = uInkRight[i].w;
      kind = mod(own, ${BESIDE}.0);
      if (kind > 0.5) shines = one.a * textureGrad(uInks, vec3(x, floor(own / ${BESIDE}.0)), dx, dy).r;
    }
  }
  if (all.a > 0.0) all.rgb /= all.a;
  return all;
}`;

/** body → its hairs as growHair() gives them; the hair is made after the skin, so it tells them here. */
const hairs = new WeakMap();
export const tellHairs = (body, grown) => hairs.set(body, grown);
/**
 * Where his hairs keep the paper off him: a canvas with a line for each, or null when none lies in its square. Only their lower part: the tips give way.
 * frame: of frame.js.
 */
function hairsIn(body, { position, right, up, out }, wide, size) {
  const { lines, count, nodes } = hairs.get(body) ?? { count: 0 };
  let g = null;
  const at = (o, axis) => (lines[o] - position[0]) * axis[0] + (lines[o + 1] - position[1]) * axis[1] + (lines[o + 2] - position[2]) * axis[2];
  for (let hair = 0; hair < count; hair++) {
    const root = hair * nodes * 4;
    if (Math.abs(at(root, out)) > wide * 1.2 || Math.max(Math.abs(at(root, right)), Math.abs(at(root, up))) > wide * 1.3) continue;
    if (!g) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      g = canvas.getContext('2d', { willReadFrequently: true });
      Object.assign(g, { lineWidth: (0.034 / wide / 2) * size, lineCap: 'round', strokeStyle: 'rgb(0 0 0 / 0.75)' });
    }
    g.beginPath();
    for (let k = 0; k < Math.ceil(nodes * 0.7); k++) g.lineTo((at(root + k * 4, right) / wide / 2 + 0.5) * size, (0.5 - at(root + k * 4, up) / wide / 2) * size);
    g.stroke();
  }
  return g?.canvas ?? null;
}

/** Flakes: which spot goes first, 0 … 1, as many of each; the same for all of them. */
const flakes = new Map();
function flakesOf(size) {
  if (flakes.has(size)) return flakes.get(size);
  let a = 9173;
  const next = () => (a = (a * 16807) % 2147483647) / 2147483647;
  const out = new Float32Array(size * size);
  // Small fields with cracks between them, some larger, each with a time of its own.
  for (const [many, share] of [[13, 0.62], [34, 0.38]]) {
    const points = Array.from({ length: (many + 2) ** 2 }, () => [next(), next(), next()]);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const [u, v] = [(x / size) * many, (y / size) * many];
        const [i, j] = [Math.floor(u), Math.floor(v)];
        let [one, two, own] = [9, 9, 0];
        for (let n = -1; n <= 1; n++) for (let m = -1; m <= 1; m++) {
          const p = points[(j + n + 1) * (many + 2) + i + m + 1];
          const d = (i + m + p[0] - u) ** 2 + (j + n + p[1] - v) ** 2;
          if (d < one) [two, one, own] = [one, d, p[2]];
          else if (d < two) two = d;
        }
        // It lets go at the edge of a flake first.
        out[y * size + x] += share * (own * 0.8 + 0.2 * Math.max(0, 1 - (Math.sqrt(two) - Math.sqrt(one)) * 4));
      }
    }
  }
  const order = Float32Array.from(out).sort();
  // As many spots go at every step: the share of all that go before this one.
  const table = Float32Array.from({ length: 257 }, (_, i) => order[Math.min(order.length - 1, Math.floor((i / 256) * order.length))]);
  for (let i = 0; i < out.length; i++) {
    let [lo, hi] = [0, 256];
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (table[mid] <= out[i]) lo = mid;
      else hi = mid;
    }
    out[i] = lo / 256;
  }
  flakes.set(size, out);
  return out;
}

/** What is left of it, smooth between the middles of its spots: `left` as the game has it → size × size, 0 … 1 */
function restOf(left, size) {
  const at = (i, j) => parseInt(left[Math.min(SPOTS - 1, Math.max(0, j)) * SPOTS + Math.min(SPOTS - 1, Math.max(0, i))], 16) / 15;
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = ((y + 0.5) / size) * SPOTS - 0.5;
    const j = Math.floor(v);
    for (let x = 0; x < size; x++) {
      const u = ((x + 0.5) / size) * SPOTS - 0.5;
      const i = Math.floor(u);
      const [a, b] = [u - i, v - j];
      out[y * size + x] = (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
    }
  }
  return out;
}

/** The print of a design with what is left of it, RGBA, `size` across. hairy: hairsIn(). */
export function pictureOf({ design, left }, size, hairy = null) {
  const { print } = tattoo(design, size);
  const { data } = print.getContext('2d').getImageData(0, 0, size, size);
  const between = hairy?.getContext('2d').getImageData(0, 0, size, size).data;
  const isWhole = !/[^f]/.test(left);
  const [rest, first] = isWhole ? [] : [restOf(left, size), flakesOf(size)];
  for (let i = 0; i < size * size; i++) {
    // Beside it the white of its rim, or its edge would be dark from afar.
    if (!data[i * 4 + 3]) data.fill(255, i * 4, i * 4 + 3);
    if (between) data[i * 4 + 3] *= 1 - between[i * 4 + 3] / 255;
    if (!isWhole) data[i * 4 + 3] *= Math.min(1, Math.max(0, (rest[i] * 1.06 - first[i]) * 14));
  }
  return data;
}

/** level: of common.js. → { uniforms, set(list), dispose() }; list: `state.tattoos.on`, or like it. */
export function createInk({ body: first, level }) {
  let body = first;
  const size = level.print ?? (level.edge <= 0.12 ? 768 : level.edge <= 0.5 ? 512 : 384);
  const four = () => Array.from({ length: MOST }, () => new THREE.Vector4());
  const none = () => new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1);
  const uniforms = { uInks: { value: none() }, uInkMany: { value: 0 }, uInkAt: { value: four() }, uInkRight: { value: four() }, uInkUp: { value: four() } };
  let last = null;
  let known = null;
  /** What stands in each layer. */
  let layers = [];
  uniforms.uInks.value.needsUpdate = true;

  /** One texture of `count` layers, more of them than now when that is too few. */
  function room(count) {
    const { image } = uniforms.uInks.value;
    if (image.width === size && image.depth >= count) return;
    const depth = Math.ceil(count / 4) * 4;
    const data = new Uint8Array(size * size * 4 * depth);
    if (image.width === size) data.set(image.data);
    uniforms.uInks.value.dispose();
    const made = new THREE.DataArrayTexture(data, size, size, depth);
    Object.assign(made, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 });
    // Only layers that are named are sent, also the first time.
    layers.forEach((_, i) => made.addLayerUpdate(i));
    uniforms.uInks.value = made;
  }
  return {
    uniforms,
    set(list = []) {
      if (list === last && known === hairs.get(body)) return;
      last = list;
      known = hairs.get(body);
      // The lining has none.
      const shown = body.inside ? [] : list.slice(-MOST);
      uniforms.uInkMany.value = shown.length;
      if (!shown.length) return;
      const special = shown.filter(({ design }) => SHINES[design]).map(({ design }) => design);
      room(shown.length + new Set(special).size);
      const texture = uniforms.uInks.value;
      const layer = (i, key, data) => {
        if (layers[i] === key) return;
        layers[i] = key;
        texture.image.data.set(data(), i * size * size * 4);
        texture.addLayerUpdate(i);
        texture.needsUpdate = true;
      };
      const where = [...new Set(special)];
      where.forEach((design, i) => layer(shown.length + i, `shines ${design}`, () => {
        // Black is where it does not: its edge is as soft as the print's.
        const { data } = tattoo(design, size).shine.getContext('2d').getImageData(0, 0, size, size);
        for (let k = 0; k < data.length; k += 4) data.fill(data[k + 3], k, k + 3);
        return data;
      }));
      shown.forEach((one, i) => {
        const frame = frameOf(under(body, one.at), one.turn);
        const { position, right, up } = frame;
        uniforms.uInkAt.value[i].set(...position, one.size);
        uniforms.uInkRight.value[i].set(...right, one.wear ?? 0);
        uniforms.uInkUp.value[i].set(...up, SHINES[one.design] ? KINDS[SHINES[one.design]] + BESIDE * (shown.length + where.indexOf(one.design)) : 0);
        layer(i, `${one.design} ${one.left} ${known ? [one.at, one.turn] : ''}`, () => pictureOf(one, size, hairsIn(body, frame, one.size, size)));
      });
    },
    /** The same ones on another shape of him. */
    follow(next) {
      body = next;
      last = null;
    },
    dispose() {
      uniforms.uInks.value.dispose();
      layers = [];
    },
  };
}
