import * as THREE from 'three';
import { FURNITURE, MIRROR, ROOM } from '../../../../room/plan.js';
import { block, cut, merge, sheet, turned } from '../../world/shapes.js';
import { chance } from '../../world/soft.js';
import { GLASS } from './glass.js';
import { fine } from './fine.js';
import { VENEER } from './veneer.js';

/**
 * The leaf of the wardrobe that is folded back and carries the mirror, its brass frame, and what is stuck on the glass (src/room/wardrobe.js: the same things at the
 * same spots). None of the photos shows a person: the house, the sea, an X-ray of Gotchii, and one that is turned round with a star over it.
 */

/** All that is printed, in one picture of 4 × 4 fields of 10 cm; q: cm from the middle of a field, up. */
const FIELD = 10;
const FIELDS = ['house', 'xray', 'sea', 'turned', 'star', 'heart', 'eye', 'tooth', 'mushroom', 'stripe', 'print'];
export const PRINTS = {
  name: 'mirror-prints', cm: [40, 40], px: [1024, 1024],
  glsl: /* glsl */ `
float box(vec2 p, vec2 h, float r) { vec2 d = abs(p) - h + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
float ellipse(vec2 p, vec2 r) { float k = length(p / r); return (k - 1.0) * min(r.x, r.y); }
float starOf(vec2 p, float r, float in_) {
  float a = atan(p.x, p.y), s = 1.2566371; a = abs(mod(a + 0.5 * s, s) - 0.5 * s);
  vec2 q = length(p) * vec2(sin(a), cos(a)), tip = vec2(0.0, r), dent = r * in_ * vec2(sin(0.5 * s), cos(0.5 * s)), e = dent - tip, w = q - tip;
  return (e.x * w.y - e.y * w.x) / length(e);
}
float heartOf(vec2 p, float r) { p.x = abs(p.x); p /= r; p.y += 0.55; if (p.x + p.y > 1.0) return (length(p - vec2(0.25, 0.75)) - 0.35355) * r; return sqrt(min(dot(p - vec2(0.0, 1.0), p - vec2(0.0, 1.0)), dot(p - 0.5 * max(p.x + p.y, 0.0), p - 0.5 * max(p.x + p.y, 0.0)))) * sign(p.x - p.y) * r; }
float on(float d) { return smoothstep(0.035, -0.035, d); }
float soft(float d, float w) { return smoothstep(w, -w, d); }
float N(vec2 p, float k, int seed) { return rough(p * k + 40.0, ivec2(4096), 4, seed); }
/** A picture from a shop: soft, its colours gone to red and yellow, its darks grey. */
vec3 aged(vec3 c, vec2 q) {
  c = mix(vec3(dot(c, vec3(0.3, 0.6, 0.1))), c, 0.78);
  c = c * vec3(0.90, 0.80, 0.62) + vec3(0.060, 0.042, 0.034);
  c *= 1.0 - 0.035 * dot(q, q) * 0.35;
  return c * (1.0 + 0.10 * N(q, 24.0, 71)) + vec3(0.10, 0.045, 0.01) * smoothstep(1.0, 4.4, q.x + 0.5 * q.y);
}
void paint(vec2 p, inout Paint s) {
  ivec2 f = ivec2(floor(p / 10.0)); vec2 q = p - vec2(f) * 10.0 - 5.0; int which = f.x + 4 * f.y;
  float fibre = N(q, 5.0, 3), wear = N(q, 1.1, 5), fine = scratches(q * 1.6 + 32.0, ivec2(4096), 7, 0.5, 0.0, 6.28, 0.012);
  vec3 c = hex(0xe6dfd2); float gloss = 0.42, high = 0.0, foil = 0.0;
  // The four photos: a white card, 7.4 by 8.7, its picture 6.2 by 5.6.
  if (which <= 3 || which == 10) {
    vec2 h = vec2(3.1, 2.79), m = q - vec2(0.0, 0.93);
    c = hex(0xe9e2d2) * (0.97 + 0.03 * fibre) * mix(vec3(1.0), vec3(0.95, 0.87, 0.70), clamp(0.012 * dot(q, q) + 0.25 + 0.35 * wear, 0.0, 1.0));
    float in_ = on(box(m, h, 0.05)); vec3 i = vec3(0.0);
    if (which == 0) {
      // The house, with one window lit: dusk, trees behind it, the grass long.
      float far_ = m.y + 0.35 + 0.35 * N(m, 0.9, 11);
      i = mix(hex(0xc9b9b0), hex(0x5f7fb4), smoothstep(-0.8, 2.6, m.y)) * (1.0 + 0.10 * N(m * vec2(0.6, 2.0), 0.8, 12));
      i = mix(i, hex(0x33493a) * (1.0 + 0.9 * N(m, 4.0, 13)), soft(m.y - 0.45 - 0.8 * N(m, 0.8, 14) - 0.25 * N(m, 3.0, 15), 0.08));
      vec2 b = m - vec2(0.15, -0.55); float face = box(b, vec2(1.75, 0.95), 0.02);
      i = mix(i, hex(0xc9b79a) * (0.95 - 0.25 * smoothstep(-0.2, 1.7, b.x) + 0.10 * N(m, 6.0, 16)) * (0.92 + 0.08 * step(0.12, fract(b.y * 5.0))), soft(face, 0.03));
      float roof = max(max(b.y - 0.95 - 1.05, -(b.y - 0.88)), abs(b.x) - 2.15 + (b.y - 0.88) * 0.85);
      i = mix(i, hex(0x8c3f4b) * (0.85 + 0.35 * N(m * vec2(1.0, 5.0), 3.0, 17)) * (0.8 + 0.2 * step(0.25, fract(b.y * 6.0))), soft(roof, 0.03));
      i = mix(i, hex(0x6d4a44), soft(box(b - vec2(1.05, 2.0), vec2(0.16, 0.36), 0.0), 0.03));
      float win = box(b - vec2(-0.85, 0.12), vec2(0.36, 0.40), 0.0), cross_ = min(abs(b.x + 0.85), abs(b.y - 0.12)) - 0.03;
      i = mix(i, hex(0xe8e0d0), soft(win - 0.07, 0.03)); i = mix(i, vec3(1.0, 0.74, 0.27), soft(win, 0.03)); i = mix(i, hex(0xe8e0d0), soft(win, 0.03) * soft(cross_, 0.02));
      i += vec3(0.30, 0.17, 0.03) * exp(-2.2 * length(b - vec2(-0.85, 0.12)));
      float w2 = box(b - vec2(0.15, 0.12), vec2(0.30, 0.38), 0.0); i = mix(i, hex(0xe8e0d0), soft(w2 - 0.07, 0.03)); i = mix(i, hex(0x3d4a5c), soft(w2, 0.03));
      i = mix(i, hex(0x3b3442), soft(box(b - vec2(1.05, -0.28), vec2(0.27, 0.66), 0.02), 0.03));
      i = mix(i, hex(0x5d8a48) * (0.72 + 1.1 * N(m * vec2(2.4, 0.7), 3.0, 18)) * (0.65 + 0.35 * smoothstep(-1.4, -2.7, m.y)), soft(m.y + 1.38 + 0.10 * N(m * vec2(4.0, 0.2), 4.0, 19), 0.05));
      i = mix(i, hex(0xb7a68c), soft(abs(m.x - 1.2 - (m.y + 1.4) * -0.35) - 0.16 + 0.22 * (m.y + 1.4), 0.05) * step(m.y, -1.4));
      i = aged(i, m);
    } else if (which == 1) {
      // An X-ray of Gotchii: a round lump, a tooth in it, and a second one curled up beside it.
      float r = length(m * vec2(0.98, 1.08) - vec2(0.05, -0.05)) + 0.16 * N(m, 0.7, 21);
      i = hex(0x141a24) * (1.0 + 0.3 * N(m, 1.0, 22));
      float flesh = sqrt(max(0.0, 1.0 - r * r / 5.6));
      i += hex(0x7f9cb8) * (0.42 * flesh + 0.22 * smoothstep(0.25, 0.0, abs(r - 2.28)) + 0.14 * flesh * N(m, 1.8, 23));
      vec2 t = m - vec2(-0.75, 0.35); t = vec2(t.x * 0.96 + t.y * 0.26, t.y * 0.96 - t.x * 0.26);
      float tooth = min(box(t - vec2(0.0, 0.35), vec2(0.55, 0.38), 0.24), min(ellipse(t - vec2(-0.30, -0.42), vec2(0.19, 0.62)), ellipse(t - vec2(0.30, -0.42), vec2(0.19, 0.62))));
      i = mix(i, hex(0xe6eef3) * (0.86 + 0.2 * smoothstep(0.0, -0.3, tooth)), soft(tooth, 0.07)); i *= 1.0 - 0.45 * soft(ellipse(t - vec2(0.0, 0.25), vec2(0.17, 0.22)), 0.08);
      vec2 u = m - vec2(1.05, -0.75); float ua = atan(u.y, u.x), ur = length(u);
      i = mix(i, hex(0xb6c8d6), 0.8 * soft(abs(ur - 0.55 - 0.07 * ua) - 0.13, 0.08) * step(-2.6, ua)); i = mix(i, hex(0xc9d8e2), 0.75 * soft(length(u - vec2(0.45, 0.42)) - 0.26, 0.08));
      i *= 1.0 + 0.16 * N(m, 16.0, 24); gloss = mix(gloss, 0.16, in_);
    } else if (which == 2) {
      // The sea, once.
      vec2 sun = m - vec2(0.9, 0.95);
      i = mix(hex(0xe7a26a), hex(0x8d86a6), smoothstep(0.3, 2.9, m.y + 0.25 * N(m * vec2(0.5, 2.6), 1.0, 31)));
      i += vec3(0.55, 0.36, 0.13) * exp(-1.1 * length(sun)); i = mix(i, vec3(1.0, 0.90, 0.62), soft(length(sun) - 0.34, 0.05));
      float sea_ = soft(m.y - 0.32, 0.02), wave = N(m * vec2(0.8, 6.0 - 1.6 * m.y), 1.7, 32);
      vec3 water_ = mix(hex(0x2f6782), hex(0x6f9aa0), smoothstep(-1.4, 0.4, m.y)) * (1.0 + 0.8 * wave);
      water_ += vec3(0.95, 0.60, 0.28) * smoothstep(0.55 + 0.35 * (0.3 - m.y), 0.0, abs(sun.x + 0.2 * wave)) * smoothstep(-0.05, 0.25, wave);
      i = mix(i, water_, sea_);
      float shore = m.y + 1.25 + 0.16 * sin(m.x * 1.3 + 0.7) + 0.07 * N(m, 2.0, 33);
      i = mix(i, hex(0xc9b287) * (0.95 + 0.25 * N(m, 9.0, 34)), soft(shore, 0.03)); i = mix(i, hex(0xe9e4d8), smoothstep(0.10, 0.02, abs(shore - 0.05)) * 0.9);
      i = aged(i, m);
    } else if (which == 10) i = hex(0x5c6862) * (0.95 + 0.15 * N(m, 0.8, 35));
    if (which == 3) {
      // Turned round: its back, yellow, a pencil line, two bits of tape and a star of gold paper.
      c = hex(0xd8cdb4) * (0.94 + 0.06 * fibre) * mix(vec3(1.0), vec3(0.93, 0.84, 0.67), clamp(0.012 * dot(q, q) + 0.3 + 0.4 * wear, 0.0, 1.0)); gloss = 0.72;
      float mark = step(0.62, fract((q.x + q.y) * 0.42)) * step(0.55, fract((q.y - q.x) * 0.21)); c *= 1.0 - 0.05 * mark;
      float hand_ = -2.55 + 0.16 * sin(q.x * 6.0) * sin(q.x * 2.3 + 1.0) + 0.10 * sin(q.x * 13.0);
      c = mix(c, hex(0x6d675f), 0.75 * smoothstep(0.045, 0.015, abs(q.y - hand_)) * step(abs(q.x + 0.3), 1.9) * step(0.08, abs(q.x - 0.4)));
      float star = starOf((q - vec2(0.15, 0.75)) * mat2(0.99, -0.12, 0.12, 0.99), 2.35, 0.50);
      c = mix(c, c * 0.72, soft(star - 0.10, 0.10)); float leaf_ = on(star);
      c = mix(c, hex(0xd9a634) * (0.92 + 0.22 * N(q, 1.8, 37)), leaf_); foil = leaf_; gloss = mix(gloss, 0.30, leaf_); high += 0.03 * leaf_ + 0.018 * leaf_ * N(q, 1.4, 38);
    } else { c = mix(c, i, in_); gloss = mix(gloss, which == 1 ? 0.16 : 0.22, in_); high -= 0.010 * in_; }
  } else {
    gloss = 0.20;
    if (which == 4) { c = hex(0x7a3d4a); float d = starOf(q + vec2(0.0, 0.15), 2.15, 0.52); c = mix(c, hex(0xf6e9c8), on(d - 0.16)); c = mix(c, mix(hex(0xe2a62c), hex(0xf6d768), smoothstep(-1.2, 1.4, q.y - 0.4 * q.x)), on(d)); high += 0.05 * soft(d, 0.25); }
    else if (which == 5) { c = hex(0xf1e6da); float d = heartOf(q, 3.6); c = mix(c, mix(hex(0xb53a50), hex(0xe2667a), smoothstep(-1.6, 1.4, q.y)), on(d)); c = mix(c, hex(0xf8d5da), on(ellipse((q - vec2(-1.05, 0.85)) * mat2(0.8, -0.6, 0.6, 0.8), vec2(0.42, 0.20)))); high += 0.05 * soft(d, 0.25); }
    else if (which == 6) {
      c = hex(0xcfe0b8); float lid = max(length(q - vec2(0.0, -2.1)) - 3.75, length(q - vec2(0.0, 2.1)) - 3.75);
      c = mix(c, hex(0x5d8a58), on(lid - 0.32)); c = mix(c, hex(0xf4f0e6), on(lid)); c = mix(c, mix(hex(0x74aad4), hex(0x3a6c9c), smoothstep(0.35, 1.1, length(q))) , on(max(length(q) - 1.12, lid)));
      c = mix(c, hex(0x24405c), smoothstep(0.08, 0.0, abs(length(q) - 1.10)) * on(lid)); c = mix(c, hex(0x1d1a26), on(length(q) - 0.52)); c = mix(c, vec3(1.0), on(length(q - vec2(-0.34, 0.38)) - 0.17));
    } else if (which == 7) {
      c = hex(0x4f87b8); float d = min(box(q - vec2(0.0, 0.55), vec2(1.95, 1.45), 0.95), min(ellipse(q - vec2(-1.05, -1.1), vec2(0.72, 1.35)), ellipse(q - vec2(1.05, -1.1), vec2(0.72, 1.35))));
      c = mix(c, hex(0x2b3c52), on(d - 0.12)); c = mix(c, mix(hex(0xe0dccb), hex(0xfaf8f0), smoothstep(-1.5, 1.5, q.y)), on(d));
      c = mix(c, hex(0x2b2831), on(length(q - vec2(-0.72, 0.75)) - 0.20)); c = mix(c, hex(0x2b2831), on(length(q - vec2(0.72, 0.75)) - 0.20));
      c = mix(c, hex(0xd88a9a), on(abs(length(q - vec2(0.0, 0.25)) - 0.52) - 0.08) * step(q.y, 0.08));
    } else if (which == 8) {
      c = hex(0xe9c95a); float stem = box(q - vec2(0.0, -1.0), vec2(0.62, 0.85), 0.35), cap_ = max(ellipse(q - vec2(0.0, -0.25), vec2(2.05, 1.85)), -(q.y + 0.3));
      c = mix(c, hex(0x5a3a30), on(min(stem, cap_) - 0.11)); c = mix(c, hex(0xe8dcc0) * (0.86 + 0.14 * smoothstep(-0.5, 0.3, q.x)), on(stem)); c = mix(c, mix(hex(0xa23c30), hex(0xd2604c), smoothstep(0.0, 1.5, q.y)), on(cap_));
      float dots = min(length(q - vec2(-0.95, 0.55)) - 0.33, min(length(q - vec2(0.55, 1.0)) - 0.26, length(q - vec2(1.25, 0.15)) - 0.24)); c = mix(c, hex(0xf4f0e6), on(max(dots, cap_)));
    } else if (which == 9) {
      float x = (q.x + 3.04) / 1.52; c = x < 1.0 ? hex(0xd8566a) : x < 2.0 ? hex(0xe9c95a) : x < 3.0 ? hex(0x5d8a58) : hex(0x4f87b8);
      c = mix(c, hex(0x2b2831), step(q.y, -0.72)); c = mix(c, hex(0xe6dfd2), 0.7 * on(abs(q.y + 1.1) - 0.09) * step(0.3, fract(q.x * 1.7)) * step(abs(q.x), 2.4));
    }
    // Vinyl that children's nails and a cloth went over: scuffs, a corner of print that came off, sun.
    c = mix(c, vec3(dot(c, vec3(0.33))) * vec3(1.05, 1.0, 0.92) + 0.03, 0.20 + 0.12 * wear);
    float off = smoothstep(0.42, 0.52, wear + 0.16 * fibre + 0.050 * max(abs(q.x), abs(q.y)) - 0.02); c = mix(c, hex(0xd9d3c4) * (0.95 + 0.1 * fibre), off); gloss = mix(gloss, 0.7, off);
  }
  c = mix(c, c * 0.8 + 0.12, 0.5 * fine); gloss += 0.10 * fine + 0.05 * wear;
  s.tint = c; s.rough = gloss; s.high = high + 0.0012 * fibre; s.deep = 1.0; s.other = foil;
}`,
};
/** What moves a shape's uv into its field. Shapes: x and y from the middle. */
export function printed(geometry, name, size = 1) {
  const k = FIELDS.indexOf(name);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / size + FIELD * (k % 4) + FIELD / 2, position.getY(i) / size + FIELD * Math.floor(k / 4) + FIELD / 2);
  return geometry;
}
/** Prints on paper and vinyl: gold where the tile says so, white behind. */
export const PRINTED = {
  tile: PRINTS, colour: '#ffffff', through: 0, shine: 0.045, tint: [0.45, 0.42, 0.36], age: [0, 0.1, 0.35, 0.12],
  surface: 's.metal = at.form.a; if (vLocal.z < 0.0) { s.tint = vec3(0.62, 0.59, 0.53) * (0.85 + 0.2 * at.fine.r); s.metal = 0.0; s.rough = 0.7; tilt = vec2(0.0); }',
};
const rounded = ([w, h], r) => {
  const [a, b] = [w / 2, h / 2];
  return new THREE.Shape().moveTo(-a + r, -b).lineTo(a - r, -b).quadraticCurveTo(a, -b, a, -b + r).lineTo(a, b - r).quadraticCurveTo(a, b, a - r, b).lineTo(-a + r, b).quadraticCurveTo(-a, b, -a, b - r).lineTo(-a, -b + r).quadraticCurveTo(-a, -b, -a + r, -b);
};
/** A card, 7.4 × 8.7 cm at size 1, a little bowed; `lift`: how far its loose corner stands off. It looks to +Z, its back near 0. */
export function card(size, { bow = 0.12, lift = 0.25, corner = 1, cells = [6, 8] } = {}) {
  const [w, h] = [7.44 * size, 8.68 * size];
  const geometry = sheet([w, h], cells, 0.05, (u, v) => [u, -v, 0.05 + bow * (1 - (2 * v / h) ** 2) * 0.5 + lift * Math.max(0, (corner * u) / w + v / h - 0.45) ** 2 * 3]);
  return geometry;
}

/** [what, x, y, size, tilt]: src/room/wardrobe.js STUCK; x, y from the middle of the glass at the height of the trunk's top; size: times the cm of its field. */
const STUCK = [
  ['house', -11.9, 33, 1, 5], ['xray', -12.5, 22.5, 0.9, -7], ['sea', 11.8, 38.5, 1, -5], ['turned', 11.8, 26.5, 0.97, 4],
  ['star', -13.3, 13.8, 1, 12], ['heart', -9.4, 43.4, 1, -10], ['eye', 12.3, 15.6, 1, 8], ['tooth', 8.4, 47, 1, 9],
  ['mushroom', -12.6, 5.4, 1, -8], ['stripe', 12.5, 7.2, 1, -6], ['turned', -7.7, 56, 1, 6], ['star', 1.8, 57, 1.25, -14],
  ['house', 10.3, 61, 1, -4], ['eye', -12.5, 68, 1.25, 6], ['heart', 5.3, 72, 1.12, 11], ['xray', -4.5, 74, 1, -3], ['tooth', 12.5, 80, 1.12, -8],
  ['mushroom', -9.8, 86, 1.28, 10], ['sea', 2.7, 90, 1.13, 4], ['stripe', -11.6, -8, 1.05, 9],
];
const STICKERS = { star: [5.04, 5.04], heart: [5.6, 4.8], eye: [6.48, 4.32], tooth: [5.6, 5.6], mushroom: [4.9, 4.2], stripe: [6.08, 3.04] };
const PHOTOS = new Set(['house', 'xray', 'sea', 'turned']);

export function* door(kit, group) {
  const put = (g, m, o = {}) => kit.put(g, m, { parent: group, ...o });
  const n = fine(kit);
  const { low, high, width } = GLASS;
  const [bottom, top] = [ROOM.floorY + 6 - MIRROR.at[1], FURNITURE.wardrobe.top - 3 - MIRROR.at[1]];
  const back = -1.7;
  const wood = kit.make('wood', { ...VENEER, colour: '#7a614c' });
  const leaf = put(block([MIRROR.leaf, top - bottom, 1.6], 0.3, { parts: 4 }), wood, { at: [0, (top + bottom) / 2, back - 0.8], still: { shape: new THREE.BoxGeometry(MIRROR.leaf, top - bottom, 2.4), tint: [0.3, 0.27, 0.24] }, name: 'leaf' });
  // A thin frame of brass that was polished once: a half round with a bead on its inner side.
  const brass = kit.make('brass', { colour: '#a98a45', edges: true, under: '#4c3b24', rough: [1, 0.10], bump: 1.4, age: [0.3, 0.25, 1, 0], surface: 'float tar = smoothstep(0.30, 0.75, at.fine.r * 0.55 + at.cloud.a * 0.55); s.tint *= mix(vec3(1.0), vec3(0.44, 0.35, 0.26), 0.7 * tar); s.rough += 0.2 * tar;' });
  const h = high - low;
  const bars = [];
  for (const k of [-1, 1]) {
    bars.push([block([h + 2.4, 1.2, 2.0], 0.42, { parts: n(4) }), { at: [k * (width / 2 + 0.55), (low + high) / 2, back + 1.05], turn: [0, 0, 90] }], [block([h, 0.34, 0.5], 0.16, { parts: n(2) }), { at: [k * (width / 2 - 0.12), (low + high) / 2, 0.16], turn: [0, 0, 90] }]);
    const y = k < 0 ? low - 0.55 : high + 0.55;
    bars.push([block([width + 2.2, 1.2, 1.96], 0.42, { parts: n(4) }), { at: [0, y, back + 1.05] }]);
  }
  const random = chance(5);
  for (const k of [-1, 1]) for (let y = -10; y < high; y += 26) bars.push([turned([[0.26, 0], [0.24, 0.06, 0.05], [0.001, 0.12]], { sides: 14, parts: n(2) }), { at: [k * (width / 2 + 0.55), y + random(), 0.34], turn: [90, 0, 0] }]);
  put(merge(bars), brass, { name: 'frame' });
  const hinge = [];
  for (const y of [bottom + 14, 40, top - 14]) {
    hinge.push([turned([[0.001, -3], [0.42, -3, 0.1], [0.42, 3, 0.1], [0.001, 3]], { sides: 18 }), { at: [-MIRROR.leaf / 2 - 0.35, y, back - 0.1] }]);
    for (const s of [-3.35, 3.35]) hinge.push([new THREE.SphereGeometry(0.46, n(12), n(8)), { at: [-MIRROR.leaf / 2 - 0.35, y + s, back - 0.1] }]);
  }
  put(merge(hinge), brass, { name: 'hinges' });
  yield;

  // What is stuck on the glass, all in one, and the tape on some of it.
  const [things, tapes] = [[], []];
  STUCK.forEach(([what, x, y, size, tilt], i) => {
    const place = { at: [x, y, 0.02 + (i % 3) * 0.03], turn: [0, 0, tilt] };
    if (!PHOTOS.has(what)) return things.push([printed(cut(rounded(STICKERS[what].map((v) => v * size), 0.42), 0.035, 0.008, { parts: 1, curve: n(5) }), what, size), place]);
    things.push([printed(card(size, { cells: [n(6), n(7)], bow: 0.10 + 0.16 * random(), lift: 0.2 + 0.5 * random(), corner: random() < 0.5 ? -1 : 1 }), what, size), place]);
    const [w2, h2] = [3.72 * size, 4.34 * size];
    const spin = new THREE.Matrix4().makeRotationZ(THREE.MathUtils.degToRad(tilt)).setPosition(x, y, 0);
    for (const [u, v, turn] of what === 'turned' ? [[-w2 + 0.3, h2 - 0.2, 40], [w2 - 0.3, h2 - 0.2, -38]] : [[0.4 * (random() - 0.5), h2, 4 * (random() - 0.5)]]) {
      const c = new THREE.Vector3(u, v, 0).applyMatrix4(spin);
      const long = 3.2 + 1.2 * random();
      // It goes over the edge of the card and down on the glass.
      tapes.push([sheet([long, 1.5], [n(8), n(8)], 0.008, (a, b) => {
        const t = THREE.MathUtils.degToRad(turn);
        const [px, py] = [u + a * Math.cos(t) + b * Math.sin(t), v + a * Math.sin(t) - b * Math.cos(t)];
        const on = Math.min(w2 - Math.abs(px), h2 - py);
        const up = THREE.MathUtils.smoothstep(on, -0.16, 0.05);
        return [a, -b, 0.03 + (0.16 + (i % 3) * 0.03) * up + 0.012 * Math.sin(a * 5 + b * 3)];
      }), { at: [c.x, c.y, 0], turn: [0, 0, tilt + turn] }]);
    }
  });
  put(merge(things), kit.make('paper', { ...PRINTED, surface: PRINTED.surface.replace('vLocal.z < 0.0', 'vNormal.z < -0.2') }), { name: 'stuck' });
  yield;
  put(merge(tapes), kit.make('tape', { blended: true, colour: '#d6bf86', surface: 'if (vNormal.z < -0.2) discard;', last: 'cover = 0.34 + 0.40 * at.fine.r * at.fine.r + 0.22 * smoothstep(0.62, 0.75, abs(at.cm.y - 0.75)); light *= cover;' }), { casts: false, seen: false, order: 1, name: 'tape' });
  yield;
  return leaf;
}
