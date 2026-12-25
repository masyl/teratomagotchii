import * as THREE from 'three';
import { FURNITURE } from '../../../../room/plan.js';
import { block, merge, pipe, sheet, turned } from '../../world/shapes.js';
import { fibres, water } from '../../world/soft.js';
import { CREASED, CREASE_OWN, clamp, creases, line, lumps, mix, skin, smooth, steps, fineness } from './cloth.js';
import { FLOOR } from './bedstead.js';

/** What lies about: a comic face down and one sock at the foot of the bed, as in src/room/bed.js; and beside the pillow the nightstand with what is on it. */

export function comic(kit, heightAt) {
  const at = [-21, -52], yaw = 24;
  const [c, s] = [Math.cos((yaw * Math.PI) / 180), Math.sin((yaw * Math.PI) / 180)];
  const n = (v) => Math.max(6, Math.round(v * fineness(kit.level.dense)));
  const on = (x, z) => heightAt(at[0] + x * c + z * s, at[1] - x * s + z * c);
  // It stands on the two edges of its pages, like a roof.
  const base = Math.max(...steps(12, -10.4, 10.4).flatMap((x) => steps(8, -8, 8).map((z) => on(x, z) - 2.5 * (1 - Math.abs(x) / 11))));
  const roof = (half, out, thick) => (u, v) => {
    const t = Math.min(1, Math.abs(u) / half);
    const lie = 2.75 * (1 - t) ** 0.85 * (1 - 0.10 * Math.exp(-((t / 0.06) ** 2)));
    // A corner that was turned over once, and the ripple of a page that got wet.
    const ear = 1.5 * Math.max(0, t - 0.74 + 0.30 * (v / 8 - 0.75)) * (u < 0 ? 1.6 : 0.5) * smooth(2, 7, v);
    return [u * 0.965 + 0.05 * v * 0.2, base + lie + thick * (1 - t * 0.2) + ear + 0.10 * Math.sin(v * 0.6 + u * 0.3) * t + 0.05 * lumps(u, v, 4, 71) + out, v];
  };
  const group = kit.group(kit.root, [at[0], 0, at[1]], yaw);
  group.name = 'comic';
  kit.put(sheet([21.4, 15.6], [n(30), n(12)], 0.34, roof(10.7, 0.02, 0)), kit.make('paper', { colour: '#d8cba8', through: 0.02, age: [0, 0.05, 0.4, 0.7], surface: 'float e = abs(fract(at.local.y * 9.0 + at.fine.r * 0.6) - 0.5); s.tint *= 0.82 + 0.3 * e * step(abs(flat_.y), 0.75) + 0.1; s.deep *= 0.8 + 0.2 * e;' }), { parent: group });
  const art = `
    float px = length(fwidth(at.cm)) * 0.7, w_ = max(0.03, px);
    vec2 c_ = vec2(at.cm.x < 11.0 ? at.cm.x : at.cm.x - 11.2, at.cm.y); bool front = at.cm.x < 11.0; vec2 m = min(c_, vec2(11.0, 16.2) - c_);
    vec3 ink = hex(0xb04b3e);
    // Four colours, dots of them, a little out of register: how such things were printed.
    vec2 r_ = mat2(0.966, 0.259, -0.259, 0.966) * at.cm * 7.0; float dots = length(fract(r_) - 0.5), fine_ = smoothstep(0.10, 0.04, px);
    if (front) {
      float in_ = min(m.x, m.y) - 0.7;
      vec2 p = c_ - vec2(6.1, 10.3);
      vec3 sky = mix(hex(0x2d2b4a), hex(0x51487a), smoothstep(6.0, -3.0, length(p + vec2(3.0, -3.0))) );
      float star = step(0.975, rand(ivec2(floor(at.cm * 3.4)), 3).x) * smoothstep(0.35, 0.15, length(fract(at.cm * 3.4) - 0.5));
      vec3 c = mix(sky, hex(0xe9dcae), star);
      float globe = length(p) - 2.7; float shade = smoothstep(-1.8, 1.6, dot(p, vec2(0.8, 0.6)));
      vec3 green = mix(hex(0x9fc297), hex(0x4d7a68), mix(shade, step(dots, 0.22 + 0.5 * shade), fine_)); green = mix(green, hex(0x7fa884), smoothstep(0.25, 0.2, abs(sin(p.y * 1.9 + 0.5 * sin(p.x * 1.4)))) * 0.6);
      c = mix(c, green, smoothstep(w_, -w_, globe)); c = mix(c, hex(0x1d1a28), smoothstep(0.09 + w_, 0.09 - w_, abs(globe)));
      vec2 q = mat2(0.93, 0.36, -0.36, 0.93) * p; float ring = abs(length(q * vec2(1.0, 3.6)) - 4.1) - 0.45; float behind = step(0.0, -q.y) * step(globe, 0.0);
      c = mix(c, hex(0xd9b25a), smoothstep(w_, -w_, ring) * (1.0 - behind)); c = mix(c, hex(0x1d1a28), smoothstep(0.07 + w_, 0.07 - w_, abs(ring)) * (1.0 - behind));
      // A name in letters as fat as a thumb: only their shapes.
      vec2 b = c_ - vec2(0.7, 0.8); float band = smoothstep(w_, -w_, max(b.y - 3.6, 0.0) - 0.001); c = mix(c, hex(0xe3c67c), step(b.y, 3.6));
      vec2 l = vec2(b.x - 0.5, b.y - 0.55 - 0.12 * sin(b.x * 0.7)); float k = floor(l.x / 1.78); vec2 g = vec2(l.x - k * 1.78 - 0.82, l.y - 1.25); vec3 h = rand(ivec2(int(k), 5), 8);
      float glyph = max(abs(g.x) - 0.68, abs(g.y) - 1.2);
      glyph = max(glyph, -(max(abs(g.x - 0.35 * (h.x > 0.5 ? 1.0 : -1.0)) - 0.42, abs(g.y - 0.55) - 0.24))); glyph = max(glyph, -(h.y > 0.45 ? max(abs(g.x + (h.z > 0.5 ? 0.0 : 0.4)) - 0.2 - 0.2 * h.z, abs(g.y + 0.5) - 0.28) : length(g + vec2(0.0, 0.55)) - 0.26));
      if (k >= 0.0 && k < 5.0) { c = mix(c, hex(0x33222c), smoothstep(0.16 + w_, 0.16 - w_, glyph) * step(b.y, 3.6)); c = mix(c, hex(0xb8402f), smoothstep(w_, -w_, glyph) * step(b.y, 3.6)); }
      c = mix(c, hex(0x1d1a28), smoothstep(0.06 + w_, 0.06 - w_, abs(b.y - 3.6)));
      ink = mix(ink, c, smoothstep(-w_, w_, in_)); ink = mix(ink, hex(0x1d1a28), smoothstep(0.05 + w_, 0.05 - w_, abs(in_)));
    } else {
      float in_ = min(m.x, m.y) - 1.1; vec2 g = fract(c_ / vec2(2.9, 3.4)) - 0.5; vec2 id = floor(c_ / vec2(2.9, 3.4)); vec3 h = rand(ivec2(id), 14);
      float tile_ = max(abs(g.x) * 2.9 - 1.25, abs(g.y) * 3.4 - 1.5);
      vec3 c = mix(hex(0xe0cd9a), h.x > 0.6 ? hex(0x6f9a94) : h.x > 0.3 ? hex(0xd19a4e) : hex(0x8d86a8), smoothstep(w_, -w_, tile_) * 0.85); float line_ = step(0.55, fract(c_.y * 2.6)) * step(abs(g.x), 0.32) * step(0.18, g.y); c = mix(c, hex(0x3a2f38), 0.6 * line_ * fine_);
      ink = mix(ink, c, smoothstep(-w_, w_, in_));
    }
    // Where it was folded back and where thumbs held it the colour is off.
    float fold_ = min(abs(at.cm.x - 11.1), 9.0); float crack = smoothstep(0.35, 0.0, fold_) * step(0.35, at.fine.r) + 0.55 * smoothstep(0.06, 0.0, abs(at.cm.x - 8.9 - 0.12 * at.cm.y + 0.2 * at.fine.g)) * step(0.4, at.fine.b);
    crack = max(crack, smoothstep(0.35, 0.05, min(m.x, m.y) + 0.35 * at.fine.b));
    s.tint = mix(ink * (0.86 + 0.2 * at.cloud.g), hex(0xd6cbb0), clamp(crack, 0.0, 1.0) * 0.8); s.rough = mix(0.66, 0.85, crack); s.shine = 0.03;`;
  const cover = sheet([22, 16.2], [n(44), n(18)], 0.035, roof(11, 0.16, 0.10));
  const paper = kit.make('paper', { colour: '#ffffff', through: 0, age: [0, 0.06, 0.3, 0.2], bump: 0.4, surface: art });
  kit.put(cover, paper, { parent: group });
  if (kit.level.dense > 0.5) kit.put(merge([-3.6, 3.6].map((z) => [pipe([[-0.02, 0, z - 0.62], [0, 0.03, z - 0.5], [0, 0.03, z + 0.5], [-0.02, 0, z + 0.62]], 0.035, { sides: 6, steps: 10 }), { at: [0.12, base + 2.92, 0] }])), kit.make('steel'), { parent: group, casts: false });
}

/** One sock, as it came off: grey wool with red rings, ribbed at its mouth, a darker heel. */
export function sock(kit, heightAt) {
  const [x0, z0, yaw] = [25, -58, (-38 * Math.PI) / 180];
  const n = (v) => Math.max(8, Math.round(v * fineness(kit.level.dense)));
  const path = new THREE.CatmullRomCurve3([[-0.6, 0, -8.2], [0.3, 0, -5], [-0.4, 0, -1.6], [0.2, 0, 2.2], [1.6, 0, 5.0], [4.6, 0, 6.6], [7.6, 0, 7.1], [10.6, 0, 7.3]].map((p) => new THREE.Vector3(...p)));
  const long = path.getLength();
  const ts = line(0, 1, (t) => (t > 0.88 ? 0.5 : 1) / n(84));
  const round = steps(n(36), 0, Math.PI * 2);
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const world = (x, z) => [x0 + x * c + z * s, z0 - x * s + z * c];
  const calm = (x, z) => { let sum = 0; for (const [a, b] of [[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]]) sum += heightAt(...world(x + a, z + b)); return sum / 5; };
  const shape = skin(round, ts, (a, t) => {
    const p = path.getPointAt(clamp(t)), way = path.getTangentAt(clamp(t));
    const heel = Math.exp(-(((t - 0.62) / 0.10) ** 2)), end = Math.sqrt(Math.max(0, 1 - clamp((t - 0.80) / 0.20) ** 2.1));
    const w = (2.35 - 0.25 * smooth(0, 0.14, t) + 0.35 * heel) * mix(0.05, 1, end) * (1 + 0.05 * Math.sin(t * 40));
    const [k, h] = [Math.cos(a), Math.sin(a)];
    const side = k * w - (k > 0 ? 0 : 0.6 * heel);
    // Two layers with air between them; wrinkles run across it, most where it bends; at its mouth it stands open.
    const across_ = t * long;
    const wrinkle = (0.20 * Math.sin(across_ * 2.3 + 1.6 * Math.sin(side * 0.8 + t * 9)) + 0.16 * Math.sin(across_ * 3.9 + 2.1 * Math.sin(side * 1.1 + t * 17) + 1)) * (0.25 + 0.75 * smooth(0.2, 0.45, t) * smooth(0.92, 0.7, t)) * smooth(0.12, 0.22, t);
    const thick = (0.62 + 0.45 * smooth(0.10, 0, t) + 0.5 * lumps(side * 0.5 + 9, across_, 3.6, 81) ** 2 + 0.45 * heel + 0.3 * smooth(0.75, 0.9, t)) * mix(0.35, 1, end);
    const x = p.x + way.z * side, z = p.z - way.x * side;
    const y = calm(x, z) + 0.62 + thick * Math.sign(h) * Math.abs(h) ** 0.72 + (h > 0 ? wrinkle * h : 0) + 0.22 * lumps(x, z, 4, 82);
    const [wx, wz] = world(x, z);
    return [wx, y, wz];
  }, { closed: true, uv: (a, t) => [(a / 6.2832) * 9, t * long], turn: true });
  const knit = (more) => kit.make('wool', { colour: '#a09ba4', scale: 0.42, bump: 0.9, side: THREE.DoubleSide, surface: `
    float t = at.cm.y; vec3 red = hex(0x84404a), dark = hex(0x6d6872);
    float ring = smoothstep(0.05, 0.0, abs(t - 4.6) - 0.35) + smoothstep(0.05, 0.0, abs(t - 6.0) - 0.35);
    s.tint = mix(s.tint, red * tint.rgb * 1.1, clamp(ring, 0.0, 1.0));
    s.tint = mix(s.tint, dark * tint.rgb * 1.1, smoothstep(0.05, -0.05, abs(t - ${(long * 0.62).toFixed(1)}) - 1.7 + 0.35 * abs(at.cm.x - 6.7)) + smoothstep(${(long * 0.89).toFixed(1)}, ${(long * 0.9).toFixed(1)}, t));
    float rib = sin(at.cm.x * 14.0) * smoothstep(3.6, 3.4, t); tilt.x -= 0.55 * rib; s.deep *= 1.0 - 0.35 * smoothstep(3.6, 3.4, t) * (0.5 - 0.5 * cos(at.cm.x * 14.0 + 1.57));
    if (!gl_FrontFacing) s.tint *= 0.45;`, ...more });
  kit.put(shape, knit(), { name: 'sock' });
}

const N = FURNITURE.nightstand;
/** A bedside cabinet from a hospital sale: enamelled steel, a drawer and a door, on castors. On it a box of tissues, a glass of water, a strip of pills. */
export function* nightstand(kit) {
  const [x0, x1, z0, z1] = [N.x[0] + 80, N.x[1] + 80, N.z[0] - 170, N.z[1] - 170];
  const [w, d, x, z] = [x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2];
  const parts = kit.level.dense === 1 ? 4 : kit.level.dense > 0.5 ? 2 : 1;
  const n = (v) => Math.max(12, Math.round(v * fineness(kit.level.dense)));
  const low = FLOOR + 7;
  const white = { edges: true, age: [0.55, 0.22, 0.5, 0.18], under: '#3b2f2c' };
  const box = new THREE.BoxGeometry(w, -low, d).translate(0, low / 2, 0);
  kit.put(merge([[block([w - 1, -low - 1, d - 1], 0.8, { parts }), { at: [0, low / 2 - 0.5, 0] }], [block([w, 1.6, d], 0.75, { parts: parts + 1 }), { at: [0, -0.8, 0] }], [pipe([[-w / 2 + 0.5, 0.05, -d / 2 + 2], [-w / 2 + 0.5, 0.05, d / 2 - 0.5], [w / 2 - 0.5, 0.05, d / 2 - 0.5], [w / 2 - 0.5, 0.05, -d / 2 + 2]].flatMap(([a, b, e], i, all) => (i ? [[a * 0.98 + all[i - 1][0] * 0.02, b, e * 0.98 + all[i - 1][2] * 0.02], [a, b, e]] : [[a, b, e]])), 0.42, { sides: 8, steps: n(90) }), {}]]), kit.make('enamel', { colour: '#c6cbcb', ...white }), { at: [x, 0, z], still: { shape: box }, name: 'nightstand' });
  const front = kit.make('enamel', { colour: '#aeb7b9', ...white });
  kit.put(merge([[13.6, -10.4], [24.6, -30.6]].map(([h, y]) => [block([w - 4.4, h, 1.5], 0.55, { parts }), { at: [x, y, z0 - 0.35] }])), front, {});
  const steel = kit.make('steel', { rough: [1, 0.06] });
  const handle = (y) => [pipe([[-4.4, 0, 0.9], [-4.3, 0, -0.9], [-3.6, 0, -1.5], [3.6, 0, -1.5], [4.3, 0, -0.9], [4.4, 0, 0.9]], 0.42, { sides: n(12), steps: n(50) }), { at: [x, y, z0 - 1.3] }];
  const castors = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [x + a * (w / 2 - 4), z + b * (d / 2 - 4)]);
  const wheels = castors.map(([a, b]) => [turned([[0, -0.9], [2, -0.9, 0.4], [2.2, 0, 0.3], [2, 0.9, 0.4], [0, 0.9]], { sides: n(24), parts: 1 }), { at: [a, FLOOR + 2.2, b], turn: [0, a * 30, 90] }]);
  kit.put(merge([handle(-8), handle(-21.5), ...castors.map(([a, b]) => [new THREE.CylinderGeometry(1.1, 1.1, 4, 14), { at: [a, FLOOR + 5.5, b] }]), ...(kit.level.dense > 0.5 ? [] : wheels)]), steel, {});
  if (kit.level.dense > 0.5) kit.put(merge(wheels), kit.make('rubber', { colour: '#2c282c' }), {});
  yield;

  // Tissues, the last one pulled half out.
  const tissues = kit.group(kit.root, [x + 9, 0, z + 4], 14);
  tissues.name = 'tissues';
  kit.put(block([13, 6, 10], 0.18, { parts: 2, seams: [6, 3, 5] }), kit.make('cardboard', {
    colour: '#ffffff', edges: true, under: '#c9b99c', age: [0.7, 0.15, 0.4, 0.1], surface: `
      vec3 l = at.local; float px = length(fwidth(l)) * 0.6;
      vec2 q = abs(flat_.y) > 0.6 ? l.xz : abs(flat_.x) > 0.6 ? l.zy : l.xy;
      vec3 c = mix(hex(0x6f99a6), hex(0x8fb4bd), smoothstep(-3.0, 3.0, l.y));
      vec2 g = q / 2.3; g.x += 0.5 * mod(floor(g.y), 2.0); vec2 o = fract(g) - 0.5; float way_ = atan(o.y, o.x), r = length(o);
      c = mix(c, hex(0xd7dfda), 0.75 * smoothstep(0.02 + px, 0.0, r - 0.17 - 0.07 * cos(way_ * 6.0))); c = mix(c, hex(0xd2b56e), smoothstep(0.02 + px, 0.0, r - 0.06));
      float slot = length(max(abs(l.xz) - vec2(3.4, 0.2), 0.0)) - 1.5; if (l.y > 2.8) { c = mix(c, hex(0xe6e2da), smoothstep(0.35 + px, 0.35, slot)); c *= 1.0 - 0.9 * smoothstep(px, -px, slot); }
      s.tint = c * (0.88 + 0.2 * at.cloud.g) * (1.0 - bare) + s.tint * bare * hex(0xc9b99c); s.rough = 0.5;`,
  }), { parent: tissues, at: [0, 3, 0] });
  const rows = n(24);
  const tissue = skin(steps(n(84), 0, Math.PI * 2), steps(rows), (a, t) => {
    // Gathered where the box holds it, it opens upward; two corners stand, one has fallen over.
    const tip = Math.max(0, Math.cos(a - 0.5)) ** 4, second = Math.max(0, Math.cos(a - 2.9)) ** 6, fallen = Math.max(0, Math.cos(a + 1.5)) ** 3;
    const gather = 0.42 * Math.sin(a * 5 + 2.2 * Math.sin(a * 2 + 0.7) + t * 0.8) + 0.24 * Math.sin(a * 8 + 1.9 * Math.sin(a * 3) + t * 2.1);
    const r = (0.45 + 1.5 * t ** 1.4 + 1.6 * fallen * t * t) * (1 + gather * smooth(0, 0.35, t)) + 0.12 * lumps(a * 2, t * 6, 1.3, 95) * t;
    const up = 3.1 * t + 3.4 * tip * t ** 1.5 + 1.7 * second * t ** 1.6 - 3.0 * fallen * Math.max(0, t - 0.45) ** 1.5 * 2.2 + 0.25 * lumps(a * 3, t * 5, 1.1, 96) * t;
    return [Math.sin(a) * r * 1.35 + 0.8 * t * t, up, Math.cos(a) * r * 0.75 - 0.4 * t * t];
  }, { closed: true, uv: (a, t) => [a * 1.6, t * 7] });
  kit.put(tissue, kit.make('paper', { tile: 'cotton', scale: 0.4, bump: 0.35, colour: '#efeef0', through: 0.4, soft: 0.4, side: THREE.DoubleSide, own: CREASE_OWN, uniforms: creases(kit), surface: CREASED(0.7, 20) }), { parent: tissues, at: [0, 5.75, 0] });
  yield;

  glass(kit, kit.group(kit.root, [x - 11.5, 0.02, z - 7]));
  if (kit.level.dense > 0.5) pills(kit, kit.group(kit.root, [x + 1.5, 0.05, z - 12.5], -28));
}

/** A tumbler that once held mustard, two thirds full, with bubbles on its wall: it has stood there since last night. */
function glass(kit, at) {
  at.name = 'glass';
  const n = kit.level.dense === 1 ? 64 : kit.level.dense > 0.5 ? 36 : 24;
  const make = (more) => kit.make('glass', { coat: 0, rough: [0.22, 0.015], age: [0, 0.08, 0.25, 0], ...more });
  const inner = { surface: 'f *= at.local.y < 6.4 ? 0.08 : 0.7;' };
  const facets = (p) => { const r = Math.hypot(p.x, p.z), y = p.y; if (r < 2 || y > 6) return; const k = 1 - 0.022 * Math.abs(Math.sin(Math.atan2(p.x, p.z) * 4)) * smooth(6, 4.6, y); p.x *= k; p.z *= k; };
  const outside = [[0, 0], [2.65, 0, 0.35], [3.2, 9.4, 0.08], [3.08, 9.55, 0.05], [2.98, 9.4, 0.05]], inside = [[2.98, 9.4], [2.45, 0.95, 0.4], [0, 0.85]];
  const from = { parent: at, casts: false, seen: false };
  kit.put(turned(inside, { sides: n }), make({ ...inner, side: THREE.BackSide }), { ...from, order: 1 });
  water(kit, { radius: 2.81, y: 6.4, deep: 5.4, colour: '#b9d2cc', murk: 0.03, parent: at });
  kit.put(turned(inside, { sides: n }), make(inner), { ...from, order: 3 });
  kit.put(turned(outside, { sides: n, bend: facets }), make(), { ...from, order: 4 });
  const ghost = [[[2.1, 0.05], [2.7, 0.05], [2.7, 0.9], [2.1, 0.9]], [[2.95, 9.2], [3.2, 9.2], [3.2, 9.5], [2.95, 9.5]]].map((l) => [turned(l, { sides: 32, parts: 1 }), {}]);
  kit.put(merge(ghost), make(), { parent: at, seen: false }).layers.disable(0);
}

/** A strip of tablets, four of its ten gone. */
function pills(kit, at) {
  at.name = 'pills';
  const [foil, domes] = [[], []];
  foil.push([sheet([9.2, 3.7], [24, 8], 0.03, (u, v) => [u, 0.14 + 0.35 * Math.max(0, u / 4.6 - 0.35) ** 2 + 0.02 * Math.sin(u * 3), v]), {}]);
  const fine = kit.level.dense === 1 ? [18, 8] : [10, 4];
  for (let i = 0; i < 10; i++) {
    const [x, z] = [-3.6 + (i % 5) * 1.8, i < 5 ? -0.85 : 0.85], gone = [1, 2, 6, 7].includes(i);
    domes.push([new THREE.SphereGeometry(0.62, ...fine, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, gone ? 0.32 : 0.72, 1), { at: [x, 0.16 + 0.35 * Math.max(0, x / 4.6 - 0.35) ** 2, z], turn: gone ? [14, i * 40, 9] : [0, 0, 0] }]);
  }
  kit.put(merge(foil), kit.make('steel', { colour: '#c4c6c8', rough: [1, 0.12], bump: 1.4 }), { parent: at });
  kit.put(merge(domes), kit.make('newPlastic', { colour: '#c9c3a8', rough: [0.5, 0], coat: 0.6, coatRough: 0.1, age: [0, 0.05, 0.2, 0.1] }), { parent: at });
}
