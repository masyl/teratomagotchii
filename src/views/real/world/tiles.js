import * as THREE from 'three';
import { NOISE_GLSL } from './noise.glsl.js';
import { pass } from './gpu.js';

/**
 * Tiles: what a surface is made of, painted once by the graphics card when a place loads (docs/REALROOM.md part 5). A tile has a size in cm and repeats without a
 * seam. Two pictures each: `tint` (colour, roughness) and `form` (the slope across and up, how deep it lies, `other`).
 *
 * TILES: name → { cm: [across, up], px: [across, up], glsl }. glsl has `void paint(vec2 p, inout Paint s)`, p in cm:
 *   s.tint   colour, linear; a tile that is only light and dark (about 0.8 to 1) takes the colour of its material
 *   s.rough  0 a mirror … 1 chalk        s.high  height, cm: the slopes are made from it
 *   s.deep   1 open … 0 at the bottom of a pore: no light gets there        s.other  free: what the material makes of it
 */
const HEAD = `struct Paint { vec3 tint; float rough; float high; float deep; float other; };\n${NOISE_GLSL}`;

/** Wood, its grain along x. `turns`: rings across the tile. */
const WOOD = /* glsl */ `
/** x: 0 early wood … 1 late; y: pores 0..1; z: slow light and dark. cm: the tile's size. */
vec3 wood(vec2 p, vec2 cm, float turns, int seed) {
  vec2 q = p / cm;
  float slow = rough(q * vec2(3.0, 5.0), ivec2(3, 5), 3, seed);
  float wave = 2.6 * bumps(q * vec2(2.0, 3.0), ivec2(2, 3), seed + 3) + 0.55 * bumps(q * vec2(7.0, 11.0), ivec2(7, 11), seed + 4) + 0.12 * bumps(q * vec2(31.0, 60.0), ivec2(31, 60), seed + 6);
  float ring = fract(q.y * turns + wave);
  float late = smoothstep(0.25, 0.92, ring) * (1.0 - smoothstep(0.93, 1.0, ring));
  float fine = rough(q * vec2(cm.x * 0.5, cm.y * 14.0), ivec2(cm.x * 0.5, cm.y * 14.0), 3, seed + 9);
  ivec2 per = ivec2(cm.x * 1.2, cm.y * 17.0);
  float pores = 0.42 * scratches(q * vec2(per), per, seed + 11, 0.3 + 0.55 * late, 0.0, 0.03, 0.10);
  per = ivec2(cm.x * 2.1, cm.y * 26.0);
  pores = max(pores, 0.3 * scratches(q * vec2(per), per, seed + 12, 0.7, 0.0, 0.03, 0.12));
  return vec3(clamp(late + 0.35 * fine, 0.0, 1.0), pores, slow);
}`;

export const TILES = {
  /** Planks of an old table, 13 cm wide: oiled, sat at for years. Its colours are those of the desk of the 3D. */
  planks: {
    cm: [104, 52], px: [2048, 1024],
    glsl: /* glsl */ `${WOOD}
void paint(vec2 p, inout Paint s) {
  float board = floor(p.y / 13.0);
  float v = p.y - board * 13.0;
  vec3 h = rand(ivec2(int(board), 7), 3);
  vec2 q = mod(p + vec2(h.x * 104.0, 0.0), vec2(104.0, 52.0));
  vec3 w = wood(q, vec2(104.0, 52.0), 34.0, 21 + int(board) * 31);
  vec3 pale = mix(hex(0xb48a5c), hex(0xa67846), h.y), dark = mix(hex(0x7d5430), hex(0x6b4426), h.z);
  s.tint = mix(pale, dark, 0.75 * w.x) * (1.0 + 0.45 * w.z + 0.16 * (h.y - 0.5));
  s.tint = mix(s.tint, hex(0x2e1a0e), 0.42 * w.y);
  s.rough = 0.40 + 0.12 * w.x + 0.10 * w.z;
  s.high = -0.012 * w.y + 0.003 * w.x;
  // Where two boards meet: a gap that has filled with what fell on the table.
  float gap = min(v, 13.0 - v);
  float joint = 1.0 - smoothstep(0.02, 0.075, gap + 0.02 * bumps(p / vec2(104.0, 52.0) * vec2(90.0, 4.0), ivec2(90, 4), 5));
  s.high -= 0.10 * joint + 0.05 * (1.0 - smoothstep(0.0, 0.28, gap));
  s.tint = mix(s.tint, hex(0x1c110b), 0.92 * joint);
  s.deep = 1.0 - 0.8 * joint - 0.35 * w.y;
  // What years did: scratches that show pale, short dents, a dull film of hands.
  vec2 u = p / vec2(104.0, 52.0);
  float long_ = scratches(u * vec2(12.0, 6.0), ivec2(12, 6), 41, 0.5, 0.3, 2.6, 0.006);
  float fine = scratches(u * vec2(40.0, 20.0), ivec2(40, 20), 43, 0.6, 0.0, 6.28, 0.010);
  s.tint = mix(s.tint, hex(0xc9a273), 0.5 * long_ + 0.22 * fine);
  s.rough += 0.2 * long_ + 0.1 * fine;
  s.high -= 0.010 * long_ + 0.003 * fine;
  float film = rough(u * vec2(8.0, 4.0), ivec2(8, 4), 4, 47);
  s.rough += 0.16 * film;
  s.other = 0.5 + 0.5 * film;
}`,
  },
  /** Plain wood, one piece; light and dark only: the material gives the colour. */
  wood: {
    cm: [48, 24], px: [1024, 512],
    glsl: /* glsl */ `${WOOD}
void paint(vec2 p, inout Paint s) {
  vec2 cm = vec2(48.0, 24.0);
  vec3 w = wood(p, cm, 15.0, 91);
  s.tint = vec3(1.0, 0.985, 0.96) * (1.02 - 0.42 * w.x + 0.32 * w.z);
  s.tint = mix(s.tint, vec3(0.22, 0.17, 0.13), 0.65 * w.y);
  float fine = scratches(p / cm * vec2(30.0, 15.0), ivec2(30, 15), 43, 0.5, 0.0, 6.28, 0.012);
  s.tint = mix(s.tint, vec3(1.15), 0.2 * fine);
  s.rough = 0.46 + 0.12 * w.x + 0.12 * w.z + 0.1 * fine;
  s.high = -0.010 * w.y + 0.003 * w.x - 0.003 * fine;
  s.deep = 1.0 - 0.35 * w.y;
  s.other = 0.5 + 0.5 * w.z;
}`,
  },
  /** Oil paint on wood or iron, laid on with a brush along x, more than once. */
  paint: {
    cm: [24, 24], px: [1024, 1024],
    glsl: /* glsl */ `
void paint(vec2 p, inout Paint s) {
  vec2 q = p / 24.0;
  float hairs = rough(q * vec2(5.0, 190.0), ivec2(5, 190), 3, 3);
  float slow = rough(q * vec2(6.0, 9.0), ivec2(6, 9), 4, 5);
  float grit = smoothstep(0.62, 0.9, 1.0 - cells(q * 60.0, ivec2(60), 9, 1.0).x * 1.6) * step(0.9, rand(ivec2(floor(q * 60.0)), 11).x);
  float fine = scratches(q * 18.0, ivec2(18), 13, 0.4, 0.0, 6.28, 0.010);
  s.tint = vec3(0.96 + 0.05 * slow + 0.02 * hairs - 0.05 * fine);
  s.rough = 0.34 + 0.12 * slow + 0.05 * hairs + 0.15 * fine;
  s.high = 0.0035 * hairs + 0.004 * slow + 0.010 * grit - 0.002 * fine;
  s.other = 0.5 + 0.5 * slow;
}`,
  },
  /** Wallpaper: r: the stripe, g: the lozenge, b: light and dark of the paper; the material has the three colours. 18 cm, as in the 3D. */
  wallpaper: {
    cm: [36, 36], px: [1024, 1024],
    glsl: /* glsl */ `
void paint(vec2 p, inout Paint s) {
  vec2 q = mod(p, 18.0);
  float worn = rough(p / 36.0 * 9.0, ivec2(9), 5, 3);
  float press = 0.05 * bumps(p / 36.0 * 40.0, ivec2(40), 7);
  // The stripe, with a thin line on each side of it.
  float x = q.x + press;
  float stripe = smoothstep(0.0, 0.10, x - 0.4) * (1.0 - smoothstep(0.0, 0.10, x - 7.1));
  float line = smoothstep(0.05, 0.0, abs(x - 0.0 - 18.0 * step(9.0, x))) + smoothstep(0.05, 0.0, abs(x - 7.5));
  // The lozenge: four leaves round a dot.
  vec2 d = q - vec2(12.7, 9.0);
  float a = atan(d.y, d.x), r = length(d);
  float leaf = 1.75 * pow(abs(cos(2.0 * a)), 1.6) + 0.15;
  float mark = (1.0 - smoothstep(leaf - 0.12, leaf, r + press)) * smoothstep(0.35, 0.45, r) + 1.0 - smoothstep(0.24, 0.32, r);
  vec2 e = vec2(q.x - 12.7, mod(q.y, 18.0) - 0.0); e.y -= 18.0 * step(9.0, e.y);
  mark += 0.8 * (1.0 - smoothstep(0.30, 0.38, abs(e.x) + abs(e.y) * 0.55));
  float ink = 1.0 - 0.45 * smoothstep(0.05, 0.5, worn);
  float fibre = rough(p / 36.0 * vec2(150.0, 220.0), ivec2(150, 220), 2, 9);
  s.tint = vec3(stripe * ink, min(1.0, mark + 0.6 * line) * ink, 0.86 + 0.08 * fibre + 0.10 * worn);
  s.rough = 0.72 + 0.10 * fibre - 0.12 * stripe * ink;
  float seam = 1.0 - smoothstep(0.0, 0.06, min(p.x, 36.0 - p.x));
  s.high = 0.004 * fibre + 0.006 * min(1.0, stripe + mark) + 0.010 * worn - 0.02 * seam;
  s.deep = 1.0 - 0.35 * seam;
  s.other = 0.5 + 0.5 * worn;
}`,
  },
  /** Plaster under old white: trowel marks, hair cracks. */
  plaster: {
    cm: [90, 90], px: [1024, 1024],
    glsl: /* glsl */ `
void paint(vec2 p, inout Paint s) {
  vec2 q = p / 90.0;
  float slow = rough(q * 6.0, ivec2(6), 5, 3);
  float fine = rough(q * 90.0, ivec2(90), 3, 5);
  vec2 warp = vec2(bumps(q * 14.0, ivec2(14), 21), bumps(q * 14.0, ivec2(14), 22)) * 0.16;
  float crack = 1.0 - smoothstep(0.0, 0.012, cells(q * 3.0 + warp, ivec2(3), 7, 0.9).w + 0.05 * smoothstep(-0.2, 0.3, slow));
  s.tint = vec3(0.94 + 0.07 * slow + 0.02 * fine) * mix(vec3(1.0), vec3(1.0, 0.97, 0.92), smoothstep(0.0, 0.4, slow));
  s.tint *= 1.0 - 0.5 * crack;
  s.rough = 0.86;
  s.high = 0.05 * slow + 0.010 * fine - 0.05 * crack;
  s.deep = 1.0 - 0.6 * crack;
  s.other = 0.5 + 0.5 * slow;
}`,
  },
  /** Floorboards, 15 cm wide, along y: varnish that is gone where one walks. */
  boards: {
    cm: [90, 180], px: [1024, 2048],
    glsl: /* glsl */ `${WOOD}
void paint(vec2 p, inout Paint s) {
  float board = floor(p.x / 15.0);
  float v = p.x - board * 15.0;
  vec3 h = rand(ivec2(int(board), 3), 5);
  vec2 cm = vec2(180.0, 90.0);
  vec3 w = wood(mod(vec2(p.y + h.x * 180.0, p.x), cm), cm, 30.0, 61 + int(board) * 13);
  s.tint = mix(hex(0x84654f), hex(0x4a352c), 0.8 * w.x) * (0.95 + 0.4 * w.z + 0.35 * (h.y - 0.5));
  s.tint = mix(s.tint, hex(0x1d1412), 0.6 * w.y);
  float end = mod(p.y + h.z * 180.0, 180.0);
  float gap = min(min(v, 15.0 - v), min(end, 180.0 - end));
  float joint = 1.0 - smoothstep(0.05, 0.16, gap);
  s.tint = mix(s.tint, hex(0x100b0a), 0.95 * joint);
  vec2 u = p / vec2(90.0, 180.0);
  float walked = rough(u * vec2(4.0, 8.0), ivec2(4, 8), 5, 71);
  float fine = scratches(u * vec2(24.0, 48.0), ivec2(24, 48), 73, 0.6, 1.5, 1.6, 0.012);
  s.tint = mix(s.tint, hex(0x8c7464), 0.4 * smoothstep(0.05, 0.4, walked) + 0.25 * fine);
  s.rough = 0.42 + 0.34 * smoothstep(-0.1, 0.35, walked) + 0.12 * fine;
  // Two nails near each end.
  vec2 n = vec2(abs(v - 7.5) - 4.5, min(end, 180.0 - end) - 2.0);
  float nail = 1.0 - smoothstep(0.24, 0.30, length(n));
  s.tint = mix(s.tint, hex(0x2c2624), nail);
  s.high = -0.015 * w.y + 0.006 * w.x - 0.25 * joint - 0.05 * nail - 0.10 * pow(abs(v / 7.5 - 1.0), 8.0) - 0.004 * fine;
  s.deep = 1.0 - 0.85 * joint - 0.3 * nail;
  s.other = 0.5 + 0.5 * walked;
}`,
  },
  /** Glass fired on iron: glossy, never quite even; hairlines; pinholes. Chips are the material's (`chips`). */
  enamel: {
    cm: [20, 20], px: [512, 512],
    glsl: /* glsl */ `
void paint(vec2 p, inout Paint s) {
  vec2 q = p / 20.0;
  float slow = rough(q * 12.0, ivec2(12), 3, 3);
  float fine = scratches(q * 14.0, ivec2(14), 13, 0.5, 0.0, 6.28, 0.008);
  vec4 c = cells(q * 22.0, ivec2(22), 9, 1.0);
  float hole = (1.0 - smoothstep(0.02, 0.02 + 0.5 * max(0.0, c.z - 0.86), c.x)) * step(0.95, c.z);
  s.tint = vec3(0.985 + 0.02 * slow) * (1.0 - 0.55 * hole - 0.10 * fine);
  s.rough = 0.10 + 0.05 * slow + 0.18 * fine + 0.3 * hole;
  s.high = 0.012 * slow - 0.006 * hole;
  s.other = 0.5 + 0.5 * slow;
}`,
  },
  /** Glaze over stoneware: it ran, it pooled, it has specks of iron. */
  glaze: {
    cm: [16, 16], px: [1024, 1024],
    glsl: /* glsl */ `
void paint(vec2 p, inout Paint s) {
  vec2 q = p / 16.0;
  float slow = rough(q * vec2(8.0, 5.0), ivec2(8, 5), 4, 3);
  float runs = rough(q * vec2(34.0, 5.0), ivec2(34, 5), 2, 5);
  vec4 c = cells(q * 46.0, ivec2(46), 7, 1.0);
  float speck = (1.0 - smoothstep(0.02, 0.05 + 0.45 * fract(c.z * 37.0) * c.z, c.x)) * step(0.80, c.z) * (0.35 + 0.65 * fract(c.z * 91.0));
  float line = 1.0 - smoothstep(0.0, 0.03, cells(q * 9.0 + 0.1 * slow, ivec2(9), 15, 1.0).w);
  s.tint = vec3(0.92 + 0.20 * slow + 0.12 * runs) * mix(vec3(1.0), vec3(0.45, 0.36, 0.30), 0.75 * speck) * (1.0 - 0.14 * line);
  s.rough = 0.13 + 0.06 * slow + 0.10 * speck;
  s.high = 0.014 * slow + 0.004 * runs + 0.003 * speck;
  s.other = 0.5 + 0.5 * runs;
}`,
  },
  /** Steel, drawn along x and polished, then used for twenty years. */
  steel: {
    cm: [12, 12], px: [1024, 1024],
    glsl: /* glsl */ `
void paint(vec2 p, inout Paint s) {
  vec2 q = p / 12.0;
  float drawn = rough(q * vec2(4.0, 230.0), ivec2(4, 230), 2, 3);
  float slow = rough(q * 6.0, ivec2(6), 4, 5);
  float fine = max(scratches(q * 22.0, ivec2(22), 13, 0.8, 0.0, 6.28, 0.010), scratches(q * 9.0, ivec2(9), 17, 0.6, 0.2, 1.2, 0.006));
  s.tint = vec3(0.97 + 0.03 * slow) * (1.0 - 0.10 * smoothstep(0.1, 0.5, slow));
  s.rough = 0.20 + 0.05 * drawn + 0.12 * slow + 0.14 * fine;
  s.high = 0.0009 * drawn + 0.010 * slow - 0.0006 * fine;
  s.other = 0.5 + 0.5 * slow;
}`,
  },
  /** Moulded plastic: a fine grain from the mould, scuffs, and the sun has been at it (other: where more). */
  plastic: {
    cm: [10, 10], px: [1024, 1024],
    glsl: /* glsl */ `
void paint(vec2 p, inout Paint s) {
  vec2 q = p / 10.0;
  vec4 c = cells(q * 110.0, ivec2(110), 3, 1.0);
  float grain = smoothstep(0.02, 0.30, c.w);
  float slow = rough(q * 4.0, ivec2(4), 4, 5);
  float scuff = max(scratches(q * 9.0, ivec2(9), 13, 0.5, 0.4, 2.0, 0.012), scratches(q * 26.0, ivec2(26), 15, 0.4, 0.0, 6.28, 0.016));
  s.tint = vec3(0.975 + 0.03 * slow - 0.03 * (1.0 - grain)) * (1.0 - 0.12 * scuff);
  s.rough = 0.36 + 0.10 * slow + 0.10 * (1.0 - grain) + 0.16 * scuff;
  s.high = 0.0022 * grain + 0.004 * slow - 0.002 * scuff;
  s.deep = 0.9 + 0.1 * grain;
  s.other = 0.5 + 0.5 * slow;
}`,
  },
  rubber: {
    cm: [10, 10], px: [512, 512],
    glsl: /* glsl */ `
void paint(vec2 p, inout Paint s) {
  vec2 q = p / 10.0;
  float fine = rough(q * 120.0, ivec2(120), 2, 3);
  float slow = rough(q * 5.0, ivec2(5), 4, 5);
  float scuff = scratches(q * 14.0, ivec2(14), 13, 0.5, 0.0, 6.28, 0.022);
  s.tint = vec3(0.93 + 0.08 * slow + 0.05 * fine) + 0.10 * scuff;
  s.rough = 0.62 + 0.10 * slow + 0.12 * scuff;
  s.high = 0.0022 * fine + 0.003 * slow - 0.003 * scuff;
  s.other = 0.5 + 0.5 * slow;
}`,
  },
  /** Paper: fibres, clouds when one looks close, a finger's grease. */
  paper: {
    cm: [21, 21], px: [1024, 1024],
    glsl: /* glsl */ `
void paint(vec2 p, inout Paint s) {
  vec2 q = p / 21.0;
  float fibre = rough(q * 160.0, ivec2(160), 3, 3);
  float slow = rough(q * 5.0, ivec2(5), 5, 5);
  float hair = scratches(q * 44.0, ivec2(44), 13, 0.5, 0.0, 6.28, 0.03);
  s.tint = vec3(0.965 + 0.03 * slow + 0.03 * fibre) * (1.0 - 0.10 * hair) * mix(vec3(1.0), vec3(1.0, 0.95, 0.86), smoothstep(0.05, 0.5, slow));
  s.rough = 0.78 + 0.06 * fibre;
  s.high = 0.0022 * fibre + 0.03 * slow + 0.001 * hair;
  s.other = 0.5 + 0.5 * slow;
}`,
  },
  cardboard: {
    cm: [30, 30], px: [1024, 1024],
    glsl: /* glsl */ `
void paint(vec2 p, inout Paint s) {
  vec2 q = p / 30.0;
  float fibre = rough(q * vec2(170.0, 240.0), ivec2(170, 240), 2, 3);
  float slow = rough(q * 5.0, ivec2(5), 5, 5);
  float flute = 0.5 + 0.5 * cos(q.x * 50.0 * 6.2831853);
  float bit = scratches(q * 36.0, ivec2(36), 13, 0.45, 0.0, 6.28, 0.05);
  s.tint = vec3(0.92 + 0.10 * slow + 0.08 * fibre - 0.03 * flute) * (1.0 - 0.22 * bit);
  s.rough = 0.86;
  s.high = 0.003 * fibre + 0.008 * flute + 0.03 * slow;
  s.other = 0.5 + 0.5 * slow;
}`,
  },
  /** Plain weave, washed soft: 11 threads to the cm. other: 0 across … 1 up, for two colours of thread. */
  cotton: {
    cm: [12, 12], px: [2048, 2048],
    glsl: /* glsl */ `
void paint(vec2 p, inout Paint s) {
  vec2 q = p / 12.0;
  float N = 132.0;
  vec2 t = q * N + 0.25 * vec2(bumps(q * vec2(9.0, 30.0), ivec2(9, 30), 3), bumps(q * vec2(30.0, 9.0), ivec2(30, 9), 4));
  vec2 c = floor(t), f = fract(t) - 0.5;
  float over = mod(c.x + c.y, 2.0);
  vec2 thick = vec2(rand(wrap(ivec2(c.x, 1), ivec2(132)), 5).x, rand(wrap(ivec2(c.y, 2), ivec2(132)), 6).x);
  float up = (0.5 + 0.5 * cos(6.2831853 * f.x * 0.92)) * (0.72 + 0.28 * thick.x) + (over > 0.5 ? 0.35 : -0.35) * cos(3.14159 * f.y);
  float across = (0.5 + 0.5 * cos(6.2831853 * f.y * 0.92)) * (0.72 + 0.28 * thick.y) + (over > 0.5 ? -0.35 : 0.35) * cos(3.14159 * f.x);
  float top = max(up, across);
  float slow = rough(q * 5.0, ivec2(5), 4, 7);
  float twist = 0.5 + 0.5 * sin(6.2831853 * (up > across ? t.y * 3.0 + t.x * 1.6 : t.x * 3.0 + t.y * 1.6));
  float fluff = rough(q * 90.0, ivec2(90), 3, 9);
  s.tint = vec3(0.80 + 0.16 * smoothstep(0.1, 1.1, top) + 0.06 * slow + 0.05 * fluff + 0.03 * (thick.x + thick.y - 1.0));
  s.rough = 0.88;
  s.high = 0.012 * top + 0.0015 * twist + 0.012 * slow + 0.004 * fluff;
  s.deep = 0.45 + 0.55 * smoothstep(-0.1, 0.75, top);
  s.other = step(across, up);
}`,
  },
  /** The patchwork of the bed, as in the 3D: squares of 9 cm in four blues, two in sixteen yellow, two pink; printed, sewn by hand along the seams. */
  quilt: {
    cm: [36, 36], px: [2048, 2048],
    glsl: /* glsl */ `
void paint(vec2 p, inout Paint s) {
  vec2 q = p / 9.0; ivec2 c = ivec2(floor(q)); vec2 f = (q - vec2(c)) * 9.0;
  int big = ((c.x >> 1) + 2 * (c.y >> 1)) & 3;
  vec3 h = rand(c, 31);
  vec3 blue = big == 0 ? hex(0x7288ad) : big == 1 ? hex(0x8d9dbd) : big == 2 ? hex(0x7f8fb8) : hex(0x94a5b9);
  bool gold = (c.x == 1 && c.y == 1) || (c.x == 2 && c.y == 2), pink = (c.x == 3 && c.y == 0) || (c.x == 0 && c.y == 3);
  vec3 ground = gold ? hex(0xd3be7c) : pink ? hex(0xc9a3ad) : blue * (0.9 + 0.2 * h.x);
  // Prints, small and faded: dots, a check, stripes, sprigs, or none.
  int print_ = int(h.y * 5.0); vec3 ink = mix(ground, h.z > 0.5 ? hex(0xe6e0d6) : hex(0x4c5a80), 0.55);
  float on = 0.0;
  if (print_ == 0) { vec2 g = f / 0.9; g.x += 0.5 * mod(floor(g.y), 2.0); on = 1.0 - smoothstep(0.15, 0.20, length(fract(g) - 0.5)); }
  else if (print_ == 1) { vec2 g = step(0.5, fract(f / 0.75)); on = 0.35 * (g.x + g.y); }
  else if (print_ == 2) on = 0.7 * step(0.72, fract(f.x / 0.6));
  else if (print_ == 3) {
    vec2 g = f / 1.5; g.x += 0.5 * mod(floor(g.y), 2.0); vec2 o = (fract(g) - 0.5) * 1.5;
    float a = atan(o.y, o.x), r = length(o);
    on = 1.0 - smoothstep(0.20, 0.24, r / (0.75 + 0.35 * cos(5.0 * a)));
    ground = mix(ground, h.z > 0.5 ? hex(0xd3be7c) : hex(0xc9a3ad), 0.0); ink = mix(ink, hex(0xd8c890), 1.0 - step(0.075, r));
  }
  // The weave, 24 threads to the cm.
  vec2 t = p * 24.0; vec2 k = floor(t), w = fract(t) - 0.5; float over = mod(k.x + k.y, 2.0);
  float top = max((0.5 + 0.5 * cos(6.28318 * w.x)) * (over > 0.5 ? 1.0 : 0.6), (0.5 + 0.5 * cos(6.28318 * w.y)) * (over > 0.5 ? 0.6 : 1.0));
  float slow = rough(p / 36.0 * 9.0, ivec2(9), 4, 7), fade = rough(p / 36.0 * 40.0, ivec2(40), 3, 17);
  s.tint = mix(ground, ink, on * (0.85 + 0.5 * fade)) * (0.84 + 0.14 * top + 0.10 * slow);
  // The seam, puckered; and stitches a hand made 0.6 cm beside it.
  vec2 e2 = min(f, 9.0 - f); float e = min(e2.x, e2.y), run = e2.x < e2.y ? f.y : f.x;
  float pucker = bumps(vec2(run * 1.7 + float(c.x * 7 + c.y * 13), e * 0.8), ivec2(4096), 5);
  float seam = 1.0 - smoothstep(0.02, 0.10, e);
  s.tint *= 1.0 - 0.55 * seam;
  float stitch = (1.0 - smoothstep(0.025, 0.045, abs(e - 0.6 - 0.05 * sin(run * 2.1)))) * step(0.42, fract(run / 0.55 + h.x)) * step(0.55, max(e2.x, e2.y));
  s.tint = mix(s.tint, hex(0xe4dccb), 0.85 * stitch);
  float valley = exp(-abs(e - 0.6) / 0.16);
  s.rough = 0.88;
  s.high = 0.005 * top + 0.02 * slow - 0.10 * seam - 0.07 * valley + 0.05 * stitch + 0.10 * pucker * exp(-e / 0.9);
  s.deep = (0.6 + 0.4 * top) * (1.0 - 0.6 * seam) * (1.0 - 0.25 * valley);
  s.other = 0.5 + 0.5 * slow;
}`,
  },
  /** The ground of terry cloth, and what is between the loops: the loops themselves are fibres (fuzz.js). */
  terry: {
    cm: [8, 8], px: [1024, 1024],
    glsl: /* glsl */ `
void paint(vec2 p, inout Paint s) {
  vec2 q = p / 8.0;
  vec4 c = cells(q * 62.0, ivec2(62), 3, 0.75);
  vec4 d = cells(q * 62.0 + 0.5, ivec2(62), 13, 0.75);
  float loop = max(1.0 - smoothstep(0.0, 0.75, c.x), 0.9 - smoothstep(0.0, 0.7, d.x));
  float curl = 0.5 + 0.5 * sin(26.0 * c.x + 6.28 * c.z);
  float slow = rough(q * 6.0, ivec2(6), 4, 7);
  s.tint = vec3(0.62 + 0.36 * loop + 0.08 * slow + 0.05 * (c.z - 0.5));
  s.rough = 0.95;
  s.high = 0.06 * loop + 0.008 * curl * loop + 0.03 * slow;
  s.deep = 0.3 + 0.7 * smoothstep(0.1, 0.8, loop);
  s.other = 0.5 + 0.5 * slow;
}`,
  },
  /** Knitted wool, right side: rows of V, 5 to the cm across and 7 up. */
  wool: {
    cm: [8, 8], px: [1024, 1024],
    glsl: /* glsl */ `
void paint(vec2 p, inout Paint s) {
  vec2 q = p / 8.0;
  vec2 N = vec2(24.0, 32.0);
  vec2 t = q * N + 0.10 * vec2(bumps(q * 20.0, ivec2(20), 3), bumps(q * 20.0, ivec2(20), 4));
  float x = fract(t.x) - 0.5;
  float y = t.y + 1.15 * abs(x) + 0.0;
  float leg = abs(abs(x) - 0.25) / 0.25;
  float body = sqrt(max(0.0, 1.0 - leg * leg));
  float bead = 0.5 + 0.5 * cos(6.2831853 * y);
  float twist = 0.5 + 0.5 * sin(6.2831853 * (t.y * 2.5 + sign(x) * t.x * 5.0));
  float slow = rough(q * 5.0, ivec2(5), 4, 7);
  float fluff = rough(q * 120.0, ivec2(120), 3, 9);
  float high = body * (0.45 + 0.55 * bead);
  s.tint = vec3(0.60 + 0.36 * high + 0.06 * slow + 0.10 * fluff + 0.05 * twist);
  s.rough = 0.95;
  s.high = 0.085 * high + 0.006 * twist * body + 0.016 * fluff;
  s.deep = 0.25 + 0.75 * smoothstep(0.05, 0.7, high);
  s.other = 0.5 + 0.5 * slow;
}`,
  },
  /** Leather: creases between small islands, darker where hands polished it (other). */
  leather: {
    cm: [12, 12], px: [1024, 1024],
    glsl: /* glsl */ `
void paint(vec2 p, inout Paint s) {
  vec2 q = p / 12.0;
  vec2 warp = 0.35 * vec2(bumps(q * 9.0, ivec2(9), 21), bumps(q * 9.0, ivec2(9), 22));
  float a = cells(q * 52.0 + warp, ivec2(52), 3, 1.0).w;
  float b = cells(q * 15.0 + warp, ivec2(15), 5, 1.0).w;
  float slow = rough(q * 4.0, ivec2(4), 5, 7);
  float island = smoothstep(0.0, 0.20, a);
  float fold = smoothstep(0.0, 0.07, b);
  s.tint = vec3(0.80 + 0.12 * island + 0.08 * fold + 0.22 * slow);
  s.rough = 0.40 + 0.18 * (1.0 - island) + 0.16 * slow;
  s.high = 0.009 * island + 0.014 * fold + 0.02 * slow;
  s.deep = 0.55 + 0.45 * island * fold;
  s.other = 0.5 + 0.5 * slow;
}`,
  },
  /** The small pores of a sponge, between the large ones that are cut out of its shape. */
  foam: {
    cm: [6, 6], px: [1024, 1024],
    glsl: /* glsl */ `
void paint(vec2 p, inout Paint s) {
  vec2 q = p / 6.0;
  vec4 a = cells(q * 24.0, ivec2(24), 3, 1.0);
  vec4 b = cells(q * 58.0, ivec2(58), 5, 1.0);
  float big = 1.0 - smoothstep(0.12, 0.42, a.x) * 1.0;
  big *= step(0.35, a.z);
  float small_ = 1.0 - smoothstep(0.10, 0.46, b.x);
  float slow = rough(q * 4.0, ivec2(4), 4, 7);
  float hole = max(big, 0.6 * small_);
  s.tint = vec3(1.0 - 0.45 * hole + 0.10 * slow) * mix(vec3(1.0), vec3(1.0, 0.86, 0.62), 0.7 * hole);
  s.rough = 0.92;
  s.high = -0.07 * big - 0.018 * small_ + 0.02 * slow;
  s.deep = 1.0 - 0.85 * big - 0.3 * small_;
  s.other = 0.5 + 0.5 * slow;
}`,
  },
  soil: {
    cm: [10, 10], px: [512, 512],
    glsl: /* glsl */ `
void paint(vec2 p, inout Paint s) {
  vec2 q = p / 10.0;
  vec4 a = cells(q * 18.0, ivec2(18), 3, 1.0), b = cells(q * 50.0, ivec2(50), 5, 1.0);
  float lump = (1.0 - smoothstep(0.1, 0.7, a.x)) * a.z + 0.35 * (1.0 - smoothstep(0.1, 0.7, b.x));
  float slow = rough(q * 5.0, ivec2(5), 3, 7);
  s.tint = mix(hex(0x1c120c), hex(0x5a4230), clamp(lump * 0.8 + 0.3 * slow, 0.0, 1.0));
  s.tint = mix(s.tint, hex(0xd8d2c4), step(0.985, b.z) * (1.0 - smoothstep(0.3, 0.4, b.x)));
  s.rough = 0.95;
  s.high = 0.28 * lump + 0.1 * slow;
  s.deep = 0.35 + 0.65 * smoothstep(0.1, 0.6, lump);
  s.other = b.z;
}`,
  },
};

const PAINT = (glsl) => `
layout(location = 0) out vec4 oTint;
layout(location = 1) out vec4 oForm;
uniform vec2 uCm;
uniform vec2 uStep;
${HEAD}
${glsl}
Paint fresh() { return Paint(vec3(1.0), 0.5, 0.0, 1.0, 0.0); }
void main() {
  // Four looks inside a texel: what is thinner than one gets paler, not jagged; and the slope is between them.
  vec2 p = vUv * uCm, half_ = 0.25 * uStep;
  Paint s = Paint(vec3(0.0), 0.0, 0.0, 0.0, 0.0);
  vec2 slope = vec2(0.0);
  for (int i = 0; i < 4; i++) {
    vec2 o = vec2(i & 1, i >> 1) * 2.0 - 1.0;
    Paint one = fresh();
    paint(p + o * half_, one);
    s.tint += 0.25 * clamp(one.tint, 0.0, 1.0); s.rough += 0.25 * one.rough; s.deep += 0.25 * one.deep; s.other += 0.25 * one.other;
    slope += o * one.high;
  }
  slope /= uStep;
  vec2 tilt = -slope / sqrt(1.0 + dot(slope, slope));
  oTint = vec4(clamp(s.tint, 0.0, 1.0), clamp(s.rough, 0.03, 1.0));
  oForm = vec4(tilt * 0.5 + 0.5, clamp(s.deep, 0.0, 1.0), clamp(s.other, 0.0, 1.0));
}`;

/** All of TILES in one shader: a first visit waits for one, and not for twenty (docs/REALROOM.md 2.4). `uWhich`: its place in the list. */
const NAMES = Object.keys(TILES);
const ALL = `${WOOD}
uniform int uWhich;
${NAMES.map((name, i) => TILES[name].glsl.replace(WOOD, '').replace('void paint(', `void paint${i}(`)).join('\n')}
void paint(vec2 p, inout Paint s) {
  switch (uWhich) {
${NAMES.map((_, i) => `    case ${i}: paint${i}(p, s); break;`).join('\n')}
  }
}`;

/** → { tint, form, cm, bytes }: painted when it is asked for the first time. `shrink`: 2 halves its size each way, for a phone. stay: names of those that are never given back before the end. */
export function createTiles(gpu, { shrink = 1, sharp = 8, stay = [] } = {}) {
  const made = new Map();
  const paints = (glsl) => pass({ uCm: { value: null }, uStep: { value: null }, uWhich: { value: 0 } }, PAINT(glsl));
  let all = null;
  const tiles = {
    stay: new Set(stay), users: new Map(),
    /** Compiles their shader, then paints one a step. */
    *prepare(names) {
      const wanted = names.filter((name) => !made.has(name) && TILES[name]);
      let waits = wanted.length > 0 && !all;
      if (waits) gpu.compile([(all = paints(ALL))]).then(() => (waits = false));
      while (waits) yield;
      for (const name of wanted) {
        tiles.get(name);
        yield;
      }
    },
    /** `name`: of TILES, or any name with a tile of one's own, { cm, px, glsl }. */
    get(name, own = TILES[name]) {
      if (made.has(name)) return made.get(name);
      if (!own) throw new Error(`no tile "${name}"`);
      const [w, h] = own.px.map((n) => Math.max(64, n / shrink));
      const target = new THREE.WebGLRenderTarget(w, h, { count: 2, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: sharp });
      target.textures[0].colorSpace = THREE.SRGBColorSpace;
      const material = own === TILES[name] ? (all ??= paints(ALL)) : paints(own.glsl);
      Object.assign(material.uniforms, { uCm: { value: own.cm }, uStep: { value: [own.cm[0] / w, own.cm[1] / h] }, uWhich: { value: NAMES.indexOf(name) } });
      gpu.draw(material, target);
      if (material !== all) material.dispose();
      const tile = { name, tint: target.textures[0], form: target.textures[1], cm: own.cm, bytes: Math.round((w * h * 8 * 4) / 3), target };
      made.set(name, tile);
      return tile;
    },
    has: (name) => made.has(name),
    get bytes() {
      return [...made.values()].reduce((sum, { bytes }) => sum + bytes, 0);
    },
    names: () => [...made.keys()],
    free(name) {
      made.get(name)?.target.dispose();
      made.delete(name);
    },
    dispose() {
      [...made.keys()].forEach(tiles.free);
      all?.dispose();
    },
  };
  return tiles;
}

/**
 * The tiles as one place has them, of those of a house: the same names, but a tile of the place's own is its own, and `dispose` gives back only what no other place uses.
 */
export function leaseTiles(tiles, id) {
  const { users, stay } = tiles;
  const held = new Set();
  const keyOf = (name) => (TILES[name] || stay.has(name) ? name : `${id}/${name}`);
  function hold(key) {
    if (held.has(key)) return key;
    held.add(key);
    users.set(key, (users.get(key) ?? 0) + 1);
    return key;
  }
  function letGo(key) {
    if (!held.delete(key)) return;
    const left = users.get(key) - 1;
    users.set(key, left);
    if (!left && !stay.has(key)) tiles.free(key);
  }
  return {
    prepare: (names) => tiles.prepare(names.filter((name) => TILES[name]).map(hold)),
    get: (name, own = TILES[name]) => tiles.get(hold(keyOf(name)), own),
    has: (name) => held.has(keyOf(name)),
    get bytes() { return [...held].reduce((sum, key) => sum + tiles.get(key, null).bytes, 0); },
    names: () => [...held],
    free: (name) => letGo(keyOf(name)),
    dispose: () => [...held].forEach(letGo),
  };
}
