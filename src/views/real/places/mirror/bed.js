import * as THREE from 'three';
import { FURNITURE, ROOM } from '../../../../room/plan.js';
import { block, lump, merge, sheet, turned } from '../../world/shapes.js';
import { chance } from '../../world/soft.js';
import { fine } from './fine.js';
import { VENEER } from './veneer.js';

/**
 * What one sees of the bed from the mirror: its head, a corner of the pillow, the sheet and the turned-back quilt; and the nightstand beside it. In the plan of the
 * room, as wardrobe.js. The place `bed` has the real one; this is it from two metres.
 */
const { floorY } = ROOM;

export function* bed(kit, toPlace) {
  const one = kit.group();
  one.name = 'bed';
  one.position.copy(toPlace.at);
  one.rotation.y = toPlace.turn;
  const n = fine(kit);
  const put = (g, m, o = {}) => kit.put(g, m, { parent: one, ...o });
  const { x: [x0, x1], z: [z0, z1], top } = FURNITURE.bed;
  const [w, x] = [x1 - x0, (x0 + x1) / 2];
  const wood = kit.make('wood', { ...VENEER, colour: '#7d5a44', under: '#a98157' });
  const boards = [[[w, 34, 3.4], [x, floorY + 26, z0 + 1.7]], [[w - 8, 50, 2.2], [x, floorY + 40, z1 - 1.5]], ...[x0 + 1.5, x1 - 1.5].map((a) => [[2.4, 16, z1 - z0 - 6], [a, floorY + 27, (z0 + z1) / 2]])];
  put(merge(boards.map(([size, at]) => [block(size, 0.6, { parts: n(3) }), { at }])), wood, { still: { shape: merge(boards.map(([size, at]) => [new THREE.BoxGeometry(...size), { at }])) }, name: 'bedstead' });
  // Its head: posts with a turned cap, a rail over the panel.
  put(merge([
    ...[x0 + 2.6, x1 - 2.6].flatMap((a) => [[block([5, 66, 5], 0.8, { parts: n(3) }), { at: [a, floorY + 35, z1 - 2] }], [turned([[2.3, 0], [1.4, 0.7, 0.3], [2.4, 2.2, 1.0], [0.8, 4.0, 0.6], [0.001, 4.1]], { sides: n(24), parts: 4 }), { at: [a, floorY + 68, z1 - 2] }]]),
    [block([w - 6, 6, 4], 1.4, { parts: n(4) }), { at: [x, floorY + 63, z1 - 2] }],
  ]), wood, { name: 'bedhead' });
  yield;
  // The sheet on the mattress: drawn over its edge, creased where somebody lay.
  const linen = kit.make('cotton', { colour: '#cdc6cc', fuzz: 0.25, soft: 0.25, age: [0, 0.05, 0.25, 0.1], surface: 's.tint *= 0.93 + 0.12 * at.cloud.r;' });
  const deep = z1 - z0 - 8;
  const crease = (u, v) => {
    const q = u * 0.8 + v * 0.45 + 5 * Math.sin(v * 0.045 + 1) + 3 * Math.sin(u * 0.09);
    const r = u * 0.3 - v * 0.75 + 4 * Math.sin(u * 0.06 + 2);
    return 0.34 * Math.max(0, Math.sin(q * 0.31)) ** 3 + 0.26 * Math.max(0, Math.sin(r * 0.42 + 1.5 * Math.sin(q * 0.11))) ** 4 + 0.35 * Math.sin(u * 0.07 + 1) * Math.sin(v * 0.06);
  };
  put(sheet([w + 24, deep], [n(56), n(60)], 0.4, (u, v) => {
    const edge = Math.max(0, Math.abs(u) - (w / 2 - 6));
    const bend = Math.min(1.571, edge / 3.6);
    const down = Math.max(0, edge - 3.6 * 1.571);
    return [Math.sign(u) * (Math.min(Math.abs(u), w / 2 - 6) + 3.6 * Math.sin(bend)), -3.6 * (1 - Math.cos(bend)) - down + crease(u, v) * (1 - bend / 1.571), v];
  }, { lies: true }), linen, { at: [x, top - 1.9, (z0 + z1) / 2], still: { shape: new THREE.BoxGeometry(w - 5, 20, deep).translate(0, -9.6, 0) }, name: 'sheet' });
  yield;
  // The pillow, pressed in where a head was: no more than a hollow.
  const slip = kit.make('cotton', { colour: '#d8d0da', fuzz: 0.3, soft: 0.35, age: [0, 0.05, 0.2, 0.12], surface: 's.tint *= 0.93 + 0.12 * at.cloud.r;' });
  const random = chance(3);
  const [pa, pb] = [random() * 6, random() * 6];
  put(lump([54, 13, 34], 6.4, { cell: 1.35 / Math.max(0.5, n(4) / 4), move: (p) => {
    const [u, v] = [p.x / 27, p.z / 17];
    const full = Math.max(0, 1 - Math.abs(u) ** 3.2) ** 0.55 * Math.max(0, 1 - Math.abs(v) ** 3.2) ** 0.55;
    const corner = Math.abs(u) ** 5 * Math.abs(v) ** 5;
    p.y *= 0.14 + 0.88 * full;
    if (p.y > 0) p.y -= 2.6 * Math.exp(-(((p.x + 4) / 13) ** 2 + ((p.z + 1) / 9) ** 2)) * full;
    const pull = Math.max(Math.abs(u), Math.abs(v)) ** 4;
    p.y += (0.42 * Math.sin(p.x * 0.75 + pa + 0.4 * p.z) + 0.30 * Math.sin(p.z * 1.1 + pb - 0.3 * p.x)) * pull * 0.8 + 0.30 * Math.sin(p.x * 0.28 + p.z * 0.33 + pb) * full;
    p.x *= 1 - 0.05 * (1 - v * v) + 0.03 * corner;
    p.z *= 1 - 0.07 * (1 - u * u) * 0.8;
  } }), slip, { at: [x - 2, top + 4.2, z1 - 25], turn: [-9, 3, 0], still: { shape: new THREE.BoxGeometry(50, 9, 30) }, name: 'pillow' });
  yield;
  // The quilt, patches with a fill between two cloths, turned back in a roll at its head.
  const quilt = kit.make('cotton', {
    colour: '#7f8fb8', fuzz: 0.35, soft: 0.2, tint: [0.2, 0.26, 0.42], age: [0, 0.08, 0.25, 0.05],
    own: 'vec3 patchTone(ivec2 c) { int k = (c.x + 2 * c.y) & 3; return k == 0 ? hex(0x6a7fa6) : k == 1 ? hex(0x9aa7c0) : k == 2 ? hex(0x7f8fb8) : hex(0xa7b2be); }',
    surface: `vec2 q = at.cm / 18.0; ivec2 c_ = ivec2(floor(q)); vec2 f_ = abs(fract(q) - 0.5); float m_ = max(f_.x, f_.y); int kind = (c_.x + 2 * c_.y) & 3;
      float dots = smoothstep(0.24, 0.20, length(fract(at.cm / 2.25) - 0.5)), lines = smoothstep(0.42, 0.46, abs(fract(at.cm.x / 1.5) - 0.5));
      s.tint = tint.rgb * patchTone(c_) * (0.92 + 0.14 * at.cloud.r); if (kind == 1) s.tint = mix(s.tint, hex(0x5c6f98), 0.55 * dots); if (kind == 3) s.tint = mix(s.tint, hex(0x7d6a80), 0.5 * lines);
      float stitch = smoothstep(0.012, 0.004, abs(m_ - 0.47)) * step(0.35, fract((f_.x > f_.y ? at.cm.y : at.cm.x) * 2.2)); s.tint = mix(s.tint, vec3(0.75, 0.72, 0.68), 0.7 * stitch);
      s.tint *= 1.0 - 0.5 * smoothstep(0.485, 0.5, m_);`,
  });
  const [long, hang, roll] = [126, 14, 2.6];
  put(sheet([w + 2 * hang - 8, long], [n(48), n(62)], 1.0, (u, v) => {
    const edge = Math.max(0, Math.abs(u) - (w / 2 - 3));
    const bend = Math.min(1.571, edge / 2.8);
    const wave = 0.8 * Math.sin(v * 0.13 + u * 0.05) + 0.6 * Math.sin(u * 0.21 - v * 0.04) + 0.5 * Math.sin(v * 0.31 + 2 * Math.sin(u * 0.07));
    // Its last hand's width goes over and lies on itself.
    const over = Math.max(0, v - (long / 2 - 16));
    const a = Math.min(Math.PI, over / roll);
    const lies = Math.max(0, over - Math.PI * roll);
    return [Math.sign(u) * (Math.min(Math.abs(u), w / 2 - 3) + 2.8 * Math.sin(bend)), 0.7 + wave * (0.6 - 0.3 * bend / 1.571) - 2.8 * (1 - Math.cos(bend)) - Math.max(0, edge - 4.4) + roll * (1 - Math.cos(a)) * 0.85, Math.min(v, long / 2 - 16) + roll * Math.sin(a) - lies];
  }, { lies: true, puff: (u, v) => 0.7 * Math.abs(Math.sin((u * Math.PI) / 18 + 1.571 * 0) * Math.sin((v * Math.PI) / 18)) ** 0.45 }), quilt, { at: [x, top - 0.7, z0 + 5 + long / 2], still: { shape: new THREE.BoxGeometry(w + 2, 2, long).translate(0, -1, 0) }, name: 'quilt' });
  yield;

  const stand = FURNITURE.nightstand;
  const [sw, sd, sx, sz, sh] = [stand.x[1] - stand.x[0], stand.z[1] - stand.z[0], (stand.x[0] + stand.x[1]) / 2, (stand.z[0] + stand.z[1]) / 2, stand.top - floorY];
  const front = stand.z[0];
  const paint = kit.make('paint', { colour: '#cfd3d4', edges: true, under: '#8d7a62', age: [0.42, 0.25, 0.6, 0.35] });
  put(merge([
    [block([sw, sh - 2, sd], 0.5, { parts: n(3) }), { at: [sx, floorY + (sh - 2) / 2, sz] }], [block([sw + 1.6, 2, sd + 1.2], 0.6, { parts: n(4) }), { at: [sx, stand.top - 1, sz - 0.4] }],
  ]), paint, { still: { shape: new THREE.BoxGeometry(sw, sh, sd).translate(sx, floorY + sh / 2, sz) }, name: 'nightstand' });
  // Two fronts, each with a frame round a sunk panel, and a cup of steel to pull it.
  const fronts = [];
  for (const [s, y] of [[14, stand.top - 11], [24, stand.top - 33]]) {
    fronts.push([block([sw - 5, s, 1.0], 0.25, { parts: n(2) }), { at: [sx, y, front - 0.1] }]);
    for (const k of [-1, 1]) fronts.push([block([sw - 5, 2.4, 1.0], 0.3, { parts: n(3) }), { at: [sx, y + k * (s / 2 - 1.2), front - 0.7] }], [block([s, 2.4, 0.98], 0.3, { parts: n(3) }), { at: [sx + k * (sw / 2 - 3.7), y, front - 0.7], turn: [0, 0, 90] }]);
  }
  put(merge(fronts), kit.make('paint', { colour: '#b3babd', edges: true, under: '#8d7a62', age: [0.42, 0.2, 0.7, 0.3] }), { name: 'drawers' });
  put(merge([stand.top - 11, stand.top - 33].map((y) => [block([8, 1.2, 1.4], 0.55, { parts: n(4) }), { at: [sx, y, front - 1.2] }])), kit.make('steel', { age: [0, 0.2, 0.6, 0] }), { name: 'pulls' });
  yield;
}
