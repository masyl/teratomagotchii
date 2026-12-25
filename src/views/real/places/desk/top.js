import * as THREE from 'three';
import { FURNITURE, ROOM } from '../../../../room/plan.js';
import { block, merge, turned } from '../../world/shapes.js';

/** The table itself: five boards that somebody oiled once, and all that was done on it since. Measures: src/room/plan.js; its colours: those of the 3D's table (src/room/desk.js). */

/**
 * One picture for the whole top, 120 × 64 cm: nothing of it repeats. p.x from its left end, p.y from the wall. Boards of 13 cm, as in the 3D.
 * The grain of a board is a cut through a tree: rings are how far a spot is from the heart, and the heart wanders over and under the face.
 */
const BOARDS = {
  name: 'desk-boards', cm: [120, 64], px: [2048, 1024],
  glsl: /* glsl */ `
float ringOf(vec2 p, vec2 heart, float lies, float leans, int seed) {
  float x = p.x - 60.0;
  float y = p.y - heart.x - heart.y * x * 0.01 + 1.3 * bumps(vec2(p.x / 34.0, 0.5), ivec2(64), seed) + 0.22 * bumps(vec2(p.x / 9.0, p.y / 7.0), ivec2(64), seed + 1);
  float z = lies + leans * x + 1.4 * bumps(vec2(p.x / 41.0, 3.5), ivec2(64), seed + 2);
  return sqrt(y * y + z * z);
}
float ringTo(vec2 p, vec2 at, float r) { return length((p - at) * vec2(1.0, 1.0)) - r; }
void paint(vec2 p, inout Paint s) {
  float board = min(4.0, floor(p.y / 13.0));
  float v = p.y - board * 13.0 - 6.5;
  int b = int(board);
  vec3 h = rand(ivec2(b, 7), 11), k = rand(ivec2(b, 9), 12);
  // A knot or two, round which the grain goes.
  float knot = 0.0, bend = 0.0, eye_ = 0.0;
  for (int i = 0; i < 2; i++) {
    vec3 g = rand(ivec2(b, 20 + i), 5);
    if (g.z < 0.45) continue;
    vec2 d = p - vec2(8.0 + 104.0 * g.x, board * 13.0 + 3.0 + 7.0 * g.y);
    float size = 0.45 + 0.5 * fract(g.z * 7.0);
    float l = length(d * vec2(0.62, 1.0)) / size;
    l += 0.16 * bumps(d * 1.1 + 40.0, ivec2(512), 3) + 0.07 * bumps(d * 3.1 + 70.0, ivec2(512), 6);
    float on = 1.0 - smoothstep(0.82, 1.12, l);
    // It dried and split, and its bark drew off from the wood.
    float split = smoothstep(0.10, 0.02, abs(d.y - 0.35 * d.x * (g.y - 0.5) + 0.10 * bumps(d * 2.6, ivec2(512), 9))) * smoothstep(0.62, 0.2, l);
    knot = max(knot, on); eye_ = max(eye_, on * (0.22 + 0.62 * smoothstep(0.72, 0.92, l) * smoothstep(1.15, 0.95, l) + 0.30 * smoothstep(0.45, 0.0, l) + 0.8 * split + 0.16 * sin(l * 13.0 + 2.0 * bumps(d * 2.0 + 9.0, ivec2(512), 4))));
    bend += 1.6 * size * exp(-dot(d * vec2(0.17, 0.62), d * vec2(0.17, 0.62)) / size) * (g.x > 0.5 ? 1.0 : -1.0);
  }
  float r = ringOf(vec2(p.x + 300.0 * h.x, v + bend), vec2((h.y - 0.5) * 9.0, (k.x - 0.5) * 3.0), 1.2 + 4.0 * k.y, 0.035 * (k.z - 0.5), 31 + b * 13);
  float turn_ = r * (1.55 + 0.7 * h.z) + 0.10 * rough(vec2(p.x / 6.0, v * 1.2) + 9.0 * h.xy, ivec2(512), 3, 71 + b);
  float ring = fract(turn_);
  float strong = 0.55 + 0.45 * rand(ivec2(int(floor(turn_)), b), 17).x;
  float late = smoothstep(0.30, 0.90, ring) * (1.0 - smoothstep(0.90, 1.0, ring)) * strong;
  // Fibres along the board: long, thin, never quite straight.
  vec2 f = vec2(p.x, v + bend + 0.10 * bumps(vec2(p.x / 13.0, 7.5), ivec2(64), 5 + b));
  float fibre = rough(f * vec2(0.35, 11.0) + 50.0 * h.xz, ivec2(4096), 3, 81);
  float pore = 0.45 * scratches(f * vec2(1.6, 21.0) + 64.0, ivec2(4096), 83, 0.35 + 0.5 * late, 0.0, 0.02, 0.10);
  float slow = rough(p / vec2(38.0, 11.0) + 3.0, ivec2(64), 4, 85);
  vec3 pale = mix(hex(0xb08a5e), hex(0xa3794c), h.y), dark = mix(hex(0x86603d), hex(0x7a5231), k.y);
  s.tint = mix(pale, dark, clamp(0.72 * late + 0.10, 0.0, 1.0)) * (0.90 + 0.20 * h.z + 0.26 * slow + 0.24 * fibre);
  s.tint = mix(s.tint, hex(0x3a2415), 0.42 * pore);
  s.tint = mix(s.tint, mix(hex(0x8a5a34), hex(0x4a2a16), clamp(eye_, 0.0, 1.0)) * (0.9 + 0.3 * fibre), 0.88 * knot);
  s.high = 0.004 * late + 0.004 * fibre - 0.010 * pore - 0.010 * knot;
  s.rough = 0.44 - 0.05 * late + 0.10 * slow + 0.06 * fibre;
  s.deep = 1.0 - 0.3 * pore;

  // The oil is gone where arms lay for years: there the wood is grey, dry and open.
  vec2 a = (p - vec2(61.0, 57.5)) / vec2(35.0, 13.5);
  float arms = smoothstep(1.15, 0.35, length(a) + 0.42 * rough(p / 13.0, ivec2(64), 4, 91));
  vec2 c = (p - vec2(91.0, 50.0)) / vec2(9.0, 10.0);
  arms = max(arms, 0.7 * smoothstep(1.1, 0.4, length(c) + 0.5 * rough(p / 7.0, ivec2(64), 4, 92)));
  float grey = dot(s.tint, vec3(0.3, 0.6, 0.1));
  s.tint = mix(s.tint, mix(s.tint, vec3(grey) * vec3(1.10, 1.0, 0.86), 0.45) * 1.16, arms);
  s.tint *= 1.0 - 0.30 * arms * smoothstep(0.05, 0.7, rough(f * vec2(0.5, 14.0), ivec2(4096), 3, 95) + 0.1);
  s.rough = mix(s.rough, 0.72, arms); s.high += arms * (0.006 * fibre - 0.004 * pore);
  // Hands made it dark and greasy round that.
  float film = smoothstep(0.05, 0.45, rough(p / 9.0 + 11.0, ivec2(64), 4, 97));
  s.tint *= 1.0 - 0.16 * film * (1.0 - arms); s.rough -= 0.07 * film * (1.0 - arms);

  // A mug stood here; another one, often. Water stood round the basin, and left its white line.
  float q = 0.10 * bumps(p * 0.9, ivec2(256), 21) + 0.03 * bumps(p * 5.0, ivec2(1024), 22);
  float gapA = smoothstep(-0.35, 0.25, bumps(p / 3.1 + 5.0, ivec2(256), 23) + 0.35);
  float runs = 0.5 + 0.5 * rough(p / 1.9 + 17.0, ivec2(256), 3, 27);
  float mug = (1.0 - smoothstep(0.02, 0.06 + 0.34 * runs * runs, abs(ringTo(p, vec2(77.0, 25.5), 3.85) + q))) * gapA * (0.45 + 0.75 * runs) + 0.25 * (1.0 - smoothstep(-0.3, 0.1, ringTo(p, vec2(77.0, 25.5), 3.9) + q));
  mug = max(mug, 0.45 * (1.0 - smoothstep(0.03, 0.15, abs(ringTo(p, vec2(79.4, 28.0), 3.8) + q))) * (1.0 - gapA * 0.8));
  mug = max(mug, 0.55 * (1.0 - smoothstep(0.04, 0.17, abs(ringTo(p, vec2(30.0, 51.0), 3.6) + q))) * smoothstep(-0.1, 0.3, bumps(p / 4.0, ivec2(256), 24)));
  s.tint = mix(s.tint, s.tint * vec3(0.40, 0.31, 0.25), 0.85 * clamp(mug, 0.0, 1.0));
  float wash = ringTo(p, vec2(33.0, 29.5), 10.4) + 1.2 * bumps(p / 5.0, ivec2(256), 25) + 4.0 * q;
  float bloom = (1.0 - smoothstep(0.0, 0.5, abs(wash))) * 0.55 + 0.22 * (1.0 - smoothstep(-2.0, 0.0, wash));
  bloom *= smoothstep(-0.35, 0.2, bumps(p / 6.0 + 2.0, ivec2(256), 26));
  s.tint = mix(s.tint, hex(0xc9b79c), 0.42 * bloom); s.rough = mix(s.rough, 0.8, bloom);
  // Ink, from a pen that leaked.
  vec2 i_ = p - vec2(63.5, 14.8);
  float blot = 1.0 - smoothstep(0.0, 0.16, length(i_ * vec2(1.0, 1.25)) - 0.55 - 0.30 * bumps(i_ * 1.6 + 8.0, ivec2(64), 27) - 0.10 * bumps(i_ * 6.0 + 8.0, ivec2(256), 28));
  for (int i = 0; i < 6; i++) { vec3 g = rand(ivec2(i, 3), 29); blot = max(blot, 1.0 - smoothstep(0.03, 0.09, length(i_ - (g.xy - 0.4) * 4.6) - 0.10 * g.z)); }
  s.tint = mix(s.tint, s.tint * hex(0x3b4a86) * 0.9 + hex(0x10142a) * 0.4, 0.78 * clamp(blot, 0.0, 1.0));
  // Days counted with a knife: four strokes, and one across.
  vec2 t = p - vec2(104.6, 57.6);
  float cut = 0.0;
  for (int i = 0; i < 5; i++) { float x = float(i) * 0.42 + 0.05 * sin(float(i) * 9.0); vec2 e = i < 4 ? vec2(t.x - x - 0.09 * t.y, abs(t.y) - 0.62 - 0.07 * sin(float(i) * 5.0)) : vec2((t.y + 0.55 * (t.x - 0.65)) * 0.87, abs(t.x - 0.65) - 1.0); cut = max(cut, (1.0 - smoothstep(0.02, 0.055, abs(e.x))) * (1.0 - smoothstep(0.0, 0.10, e.y))); }
  // Scratches: some pale, some full of dirt; the short straight ones are a ruler's and a knife's.
  float long_ = scratches(p / 10.0, ivec2(64), 41, 0.32, 0.35, 2.4, 0.0045), fine = scratches(p / 3.0, ivec2(64), 43, 0.45, 0.0, 6.28, 0.0085);
  float dent = scratches(p / 6.5 + 3.0, ivec2(64), 44, 0.20, 0.2, 6.28, 0.010);
  s.tint = mix(s.tint, hex(0xc7a67c), 0.34 * long_ + 0.16 * fine);
  s.tint = mix(s.tint, hex(0x2a190e), 0.55 * dent + 0.75 * cut);
  s.rough += 0.18 * long_ + 0.08 * fine; s.high -= 0.010 * long_ + 0.003 * fine + 0.014 * dent + 0.03 * cut;

  // Where two boards meet: a gap full of crumbs; each board has shrunk and lies a little rounded.
  float gap = 6.5 - abs(v);
  float open_ = 0.030 + 0.030 * rand(ivec2(b, 40), 6).x + 0.018 * bumps(vec2(p.x / 4.0, float(b) + 0.5), ivec2(256), 45);
  float joint = (1.0 - smoothstep(open_, open_ + 0.05, gap)) * (board > 3.5 && v > 0.0 ? 0.0 : 1.0);
  float full_ = smoothstep(0.0, 0.5, bumps(vec2(p.x / 2.2, float(b) * 3.0), ivec2(512), 46));
  s.high -= joint * (0.10 - 0.07 * full_) + 0.022 * (1.0 - smoothstep(0.0, 0.35, gap));
  s.tint = mix(s.tint, mix(hex(0x170e09), hex(0x53402f), full_ * 0.7), 0.93 * joint);
  s.tint *= 1.0 - 0.30 * (1.0 - smoothstep(0.0, 0.5, gap)) * (0.6 + 0.4 * film);
  s.deep *= 1.0 - joint * (0.85 - 0.5 * full_); s.rough = mix(s.rough, 0.9, joint);
  // Nobody wipes along the wall.
  float back_ = 1.0 - smoothstep(0.0, 9.0, p.y + 2.5 * bumps(p / 8.0, ivec2(64), 47));
  s.tint = mix(s.tint, s.tint * 0.66 + vec3(0.012), 0.65 * back_); s.rough = mix(s.rough, 0.8, 0.6 * back_);
  s.other = 0.5 + 0.5 * slow;
}`,
};

export function* desktop(kit) {
  const { x: [left, right], z: [back, front] } = FURNITURE.desk;
  const [w, d, z] = [right - left, front - back, (front + back) / 2];
  const { floorY } = ROOM;
  const own = kit.tiles.get(BOARDS.name, BOARDS);
  yield;
  const top = kit.make('planks', {
    edges: true, age: [0.62, 0.10, 0.4, 0], under: '#a98459', coat: 0.16, coatRough: 0.42, tint: [0.33, 0.19, 0.095], shift: [0, -10.4], surface: `
      float close_ = smoothstep(62.0, 34.0, vAway);
      if (close_ > 0.0) {
      float hair_ = bumps(at.cm * vec2(0.9, 31.0) + 64.0, ivec2(8192), 5), pits = smoothstep(0.42, 0.62, bumps(at.cm * vec2(1.9, 23.0) + 9.0, ivec2(8192), 8));
      s.tint *= 1.0 + close_ * (0.16 * hair_ - 0.30 * pits); s.rough += 0.06 * close_ * hair_; tilt.y += close_ * 0.10 * hair_; }`,
    uniforms: { uTint: { value: own.tint }, uForm: { value: own.form }, uTile: { value: own.cm } },
  });
  kit.put(block([w, 4, d], 0.5, { parts: 4, seams: [1, 1, 1] }), top, { at: [0, -2, z], still: { shape: new THREE.BoxGeometry(w, 4, d) }, name: 'desk-top' });
  yield;
  // Under it: two side boards, a board behind, a case of three drawers that one can hardly pull out.
  const legs = -4 - floorY;
  const boxes = [
    ...[left + 2, right - 2].map((a) => [[3, legs, d - 6], [a, floorY + legs / 2, z - 2]]),
    [[w - 6, 34, 2], [0, -21, back + 5]], [[35, 52, d - 14], [right - 21, -30, z - 1]],
  ];
  kit.put(merge(boxes.map(([size, at]) => [block(size, 0.35, { parts: kit.level.dense > 0.5 ? 2 : 1 }), { at }])), kit.make('wood', { colour: '#7d5237', edges: true, coat: 0.2 }), { still: { shape: merge(boxes.map(([size, at]) => [new THREE.BoxGeometry(...size), { at }])) }, name: 'desk-legs' });
  // The middle one does not shut any more.
  kit.put(merge([[-13, 14, 0], [-29, 14, 0.8], [-46, 17, 0]].map(([y, h, out]) => [block([33, h, 1.8], 0.3, { parts: kit.level.dense > 0.5 ? 3 : 1 }), { at: [right - 21, y, front - 6.7 + out], turn: [0, out * 0.8, 0] }])), kit.make('wood', { colour: '#94674a', edges: true, coat: 0.2, shift: [11, 5] }), { name: 'drawers' });
  kit.put(merge([[-13, 0], [-29, 0.8], [-46, 0]].map(([y, out]) => [turned([[0, 0], [0.8, 0], [0.7, 1.2, 0.2], [1.4, 1.9, 0.4], [1.3, 2.6, 0.4], [0, 2.8]], { sides: kit.level.dense > 0.5 ? 24 : 12, parts: kit.level.dense > 0.5 ? 3 : 1 }), { at: [right - 21, y, front - 5.8 + out], turn: [90, 0, 0] }])), kit.make('brass'), { name: 'knobs' });
  yield;
}
