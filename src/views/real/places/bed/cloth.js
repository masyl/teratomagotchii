import * as THREE from 'three';
import { smoothen } from '../../world/shapes.js';
import { bumps3 } from '../../world/noise.glsl.js';

/** What every cloth of the bed is made with: skins over a grid, cushions, and the creases that washing and sleeping leave. Lengths are cm. */

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
/** How fine shapes are cut at each level: fibres thin out by `dense`, shapes a little more. */
export const fineness = (dense) => (dense === 1 ? 1 : dense > 0.5 ? 0.74 : 0.42);
/** Soft bumps on a plane, about −1..1; size: cm of one. */
export const lumps = (x, z, size, seed = 0) => 1.5 * bumps3(x / size + seed * 3.17, seed * 7.3 + 0.37, z / size - seed * 1.9, seed);

/** n + 1 even places from a to b. */
export const steps = (n, a = 0, b = 1) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
/** Places from a to b, as fine as `step(at)` cm. */
export function line(a, b, step) {
  const out = [a];
  while (out.at(-1) < b - 1e-6) out.push(out.at(-1) + Math.max(0.05, step(out.at(-1))));
  // The last one is b itself: what is over is shared out.
  const k = (b - a) / (out.at(-1) - a);
  return out.map((v) => a + (v - a) * k);
}

/** A skin over two lists of places: at(u, v) → [x, y, z]. u goes to +X and v to +Z where it lies flat and looks up. round: u comes back to its start. */
export function skin(us, vs, at, { uv = (u, v) => [u, v], turn = false, closed = false } = {}) {
  const [position, uvs, index] = [new Float32Array(us.length * vs.length * 3), new Float32Array(us.length * vs.length * 2), []];
  const wide = us.length;
  vs.forEach((v, j) => us.forEach((u, i) => {
    const k = j * wide + i;
    position.set(at(u, v, i, j), k * 3);
    uvs.set(uv(u, v), k * 2);
    if (i && j) {
      const [a, b, c, d] = [k - wide - 1, k - wide, k - 1, k];
      index.push(...(turn ? [a, b, c, b, d, c] : [a, c, b, b, c, d]));
    }
  }));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  if (closed) geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(position.length), 3)), smoothen(geometry);
  else geometry.computeVertexNormals();
  return geometry;
}

/**
 * A cushion in its case: two cloths sewn together all round and filled. half: [x, z], fat: how high each side stands. sat: 0..1, how far its middle is sat down.
 * → { geometry, rim: the points of the seam, for its piping }. y = 0 is the plane of the seam.
 */
export function cushion([hx, hz], [up, down], { cells = [48, 42], sat = 0, seed = 3, creases = 1, ears = 0.07, hang = 0, sit = 0.42 } = {}) {
  const even = (n) => Array.from({ length: n + 1 }, (_, i) => Math.sin(((i / n) * 2 - 1) * Math.PI * 0.5 * 0.94) / Math.sin(Math.PI * 0.47));
  const [us, vs] = cells.map(even);
  const place = (u, w, side) => {
    const [a, b] = [1 - u * u, 1 - w * w];
    // Between its corners the seam is drawn in; the corners stand out as ears.
    const x = u * hx * (1 - ears * b), z = w * hz * (1 - ears * a);
    const [dx, dz] = [hx * (1 - Math.abs(u)), hz * (1 - Math.abs(w))];
    const near = Math.min(dx, dz), full = (Math.min(1, a * 1.25) * Math.min(1, b * 1.25)) ** 0.5 * (0.82 + 0.18 * a * b);
    let y = (side > 0 ? up : -down) * full;
    // The seam puckers: short folds that run in from it, no two alike; and longer ones out of the corners.
    const run = dx < dz ? z : x;
    const s = side > 0 ? 0 : 5.1;
    const pucker = Math.sin(run * 3.1 + 2.2 * Math.sin(run * 0.83 + seed + s) + seed) * 0.6 + Math.sin(run * 5.3 + 1.7 * Math.sin(run * 1.31 + s)) * 0.4;
    y += side * creases * 0.16 * pucker * Math.exp(-near / (0.12 * Math.min(hx, hz) + 0.5)) * smooth(0, 0.5, near);
    const c = Math.hypot(hx - Math.abs(x), hz - Math.abs(z)), turn = Math.atan2(hz - Math.abs(z), hx - Math.abs(x));
    y += side * creases * 0.22 * Math.sin(turn * 9 + seed + (u > 0 ? 1.3 : 0) + (w > 0 ? 2.1 : 0)) * Math.exp(-(((c - 0.35 * hx) / (0.28 * hx)) ** 2)) * smooth(0, 0.4, near);
    y += side * creases * (0.30 * lumps(x, z, 0.62 * hx, seed + s) + 0.12 * lumps(x, z, 0.26 * hx, seed + 1 + s)) * full;
    if (side > 0 && sat) {
      const r = Math.hypot(x, z) / hx;
      y -= sat * up * (1.05 * Math.exp(-((r / (sit + 0.17)) ** 4)) - 0.22 * Math.exp(-(((r - 0.84) / 0.2) ** 2))) * full;
      y += sat * 0.18 * Math.sin(Math.atan2(z, x) * 11 + 2 * Math.sin(Math.atan2(z, x) * 3)) * Math.exp(-(((r - 0.66) / 0.13) ** 2));
    }
    // It is lower where it lies on something, never through it.
    if (side < 0) y = Math.max(y, -down * 0.99);
    return [x, y - hang * u * u, z];
  };
  const both = [1, -1].map((side) => skin(us, vs, (u, w) => place(u, w, side), { turn: side < 0, uv: (u, w) => [u * hx + (side < 0 ? 0.37 : 0), w * hz] }));
  const rim = [];
  for (const u of us) rim.push(place(u, -1, 1));
  for (const w of vs.slice(1)) rim.push(place(1, w, 1));
  for (const u of us.slice(0, -1).reverse()) rim.push(place(u, 1, 1));
  for (const w of vs.slice(1, -1).reverse()) rim.push(place(-1, w, 1));
  return { both, rim };
}

/** Creases of cloth that was washed, slept in and never ironed: `form` holds their slopes. */
export const CRUMPLE = {
  cm: [48, 48], px: [1024, 1024],
  glsl: /* glsl */ `
float ridge(vec2 p, ivec2 per, int seed) { float b = bumps(p, per, seed); return 1.0 - sqrt(b * b + 0.0016); }
void paint(vec2 p, inout Paint s) {
  vec2 q = p / 48.0;
  vec2 w = q + 0.016 * vec2(bumps(q * 7.0, ivec2(7), 3), bumps(q * 7.0, ivec2(7), 4)) + 0.004 * vec2(bumps(q * 31.0, ivec2(31), 5), bumps(q * 31.0, ivec2(31), 6));
  float where = smoothstep(-0.35, 0.45, bumps(q * 5.0, ivec2(5), 11)), there = smoothstep(-0.3, 0.5, bumps(q * 6.0, ivec2(6), 12));
  // Long ones that a fold left, short ones where it was bunched, and a fine crackle.
  float a = pow(ridge(w * vec2(17.0, 5.0), ivec2(17, 5), 21), 9.0), b = pow(ridge(w * vec2(9.0, 29.0), ivec2(9, 29), 22), 8.0);
  float c = pow(ridge(w * vec2(61.0, 37.0), ivec2(61, 37), 23), 5.0), d = ridge(w * 97.0, ivec2(97), 24);
  float slow = bumps(q * 11.0, ivec2(11), 31) + 0.5 * bumps(q * 23.0, ivec2(23), 32);
  s.high = 0.085 * a * (0.2 + where) + 0.06 * b * there + 0.030 * c * where + 0.008 * d * there + 0.15 * slow;
  float low = 0.5 + 0.5 * slow;
  s.tint = vec3(0.5 + 0.35 * (a * where + b * there)); s.rough = 0.5 + 0.4 * slow;
  s.deep = 1.0 - 0.16 * (1.0 - smoothstep(0.1, 0.55, low)); s.other = clamp(0.5 * a + 0.4 * b + 0.2 * c, 0.0, 1.0);
}`,
};
/** For `make`: `own` and `uniforms` of a cloth that has them; `CREASED(k)` goes into its surface, k: how deep they are. */
export const creases = (kit) => ({ uCrumple: { value: kit.tiles.get('crumple', CRUMPLE).form } });
export const CREASE_OWN = 'uniform sampler2D uCrumple;';
export const CREASED = (k, cm = 48) => `{ vec4 w_ = texture(uCrumple, at.cm / ${cm.toFixed(1)}); tilt += (w_.rg * 2.0 - 1.0) * ${k.toFixed(2)}; s.deep *= mix(1.0, w_.b, ${Math.min(1, k).toFixed(2)}); s.tint *= 1.0 + 0.10 * (w_.a - 0.25); }\n`;

/** A row of stitches along `run`, `off` cm beside it → how much of the thread is there. long: of one with its gap. */
export const STITCH_GLSL = /* glsl */ `
float stitch(float run, float off, float long_, float thin, float px) {
  float k = floor(run / long_), t = fract(run / long_);
  float wob = 0.35 * thin * sin(k * 2.7) ;
  float wide = max(px * 0.7, 0.012);
  return smoothstep(thin + wide, thin - wide * 0.4, abs(off - wob) + thin * 1.2 * pow(abs(t - 0.32) / 0.32, 4.0)) * smoothstep(0.66, 0.66 - max(0.05, px / long_), t) * min(1.0, 2.2 * thin / max(px, 1e-4));
}`;
