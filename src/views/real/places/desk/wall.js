import * as THREE from 'three';
import { ROOM } from '../../../../room/plan.js';
import { block, flat, lump, merge, pipe, sheet, strip, turned } from '../../world/shapes.js';
import { LEAF, chance, leaf } from '../../world/soft.js';
import { book } from './books.js';
import { onto, ontoBy } from './print.js';

/** What hangs on the wall over the desk, and the bin beside it. Places and sizes: src/scene/defs/desk.js and the plan. */

const Z = ROOM.minZ;
const CORK = {
  name: 'desk-cork', cm: [14, 14], px: [256, 256],
  glsl: /* glsl */ `void paint(vec2 p, inout Paint s) {
    vec2 q = p + 0.12 * vec2(bumps(p * 2.0, ivec2(28), 3), bumps(p * 2.0, ivec2(28), 4));
    vec4 a = cells(q / 14.0 * 44.0, ivec2(44), 7, 1.0), b = cells(q / 14.0 * 96.0, ivec2(96), 9, 1.0);
    vec3 r = rand(ivec2(a.z * 971.0, 3), 5), t = rand(ivec2(b.z * 971.0, 4), 6);
    vec3 grain = mix(hex(0xb98c58), hex(0x8d6236), r.x);
    s.tint = mix(grain, mix(hex(0xc79d68), hex(0x6d4526), t.x), 0.45) * (0.9 + 0.3 * rough(p / 2.0, ivec2(7), 4, 8));
    float dark = step(0.90, r.y);
    s.tint = mix(s.tint, hex(0x3d2413), 0.75 * dark);
    float gap = smoothstep(0.12, 0.01, a.w);
    s.tint *= 1.0 - 0.45 * gap;
    s.high = 0.03 * (r.z - 0.5) - 0.03 * gap - 0.03 * dark; s.rough = 0.92; s.deep = 1.0 - 0.6 * gap;
  }`,
};

/** How paper hangs that is held at its top: v down it. loose: [left, right], how far its upper corners came off, cm; curl: of its foot. */
const hung = ([w, h], { loose = [0, 0], curl = 0.5, seed = 0 }) => (u, v) => {
  const [a, b] = [u / w + 0.5, v / h + 0.5];
  const off = (k, side) => k * Math.max(0, 1 - (Math.hypot((side ? 1 - a : a) * w, b * h) / (0.42 * w))) ** 1.7;
  return [u, -v, 0.07 + curl * Math.max(0, b - 0.45) ** 2.2 * 3.4 * (0.6 + 0.5 * Math.sin(a * 4 + seed)) + off(loose[0], 0) + off(loose[1], 1) + 0.05 * Math.sin(u * 0.9 + v * 0.4 + seed) ** 2];
};

export function* wall(kit, world, { print }) {
  const fine = kit.level.dense;
  const cells = (w, h) => [Math.max(4, Math.round(w * (fine > 0.8 ? 0.8 : 0.45))), Math.max(4, Math.round(h * (fine > 0.8 ? 0.75 : 0.4)))];
  const [papers, tapes] = [[], []];
  const page = (piece, size, at, tilt, how = {}) => papers.push([onto(sheet(size, cells(...size), 0.03, hung(size, how), { hem: 2 }), piece, size), { at: [...at, how.z ?? Z + 0.04], turn: [0, 0, tilt] }]);
  /** A strip of tape: its middle, from the middle of the paper; `lift`: it holds nothing any more and stands off. */
  const strip_ = ([x, y], tilt, [u, v, turn], { long = 3.2, lift = 0, z = Z + 0.04 } = {}) => {
    const shape = sheet([long, 1.5], fine > 0.5 ? [10, 3] : [5, 1], 0.012, (a, b) => [a, -b, 0.12 + 0.02 * Math.sin(a * 5 + b * 3) + lift * Math.max(0, a / long + 0.35) ** 2], { hem: 1 });
    const m = new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationZ(THREE.MathUtils.degToRad(tilt))).multiply(new THREE.Matrix4().makeTranslation(u, v, 0)).multiply(new THREE.Matrix4().makeRotationZ(THREE.MathUtils.degToRad(turn)));
    tapes.push([shape, { matrix: m }]);
  };
  page('poster', [26, 36.4], [24, 46], -1.5, { loose: [0, 4.2], curl: 1.1, seed: 1 });
  strip_([24, 46], -1.5, [-12.2, 17.4, 40]);
  strip_([24, 46], -1.5, [-12.4, -17.6, -42]);
  strip_([24, 46], -1.5, [12.4, -17.2, 38]);
  strip_([24, 46], -1.5, [13.6, 18.8, -44], { long: 2.6, lift: 1.4 });
  page('cactus', [9, 7], [-33, 14], 5, { loose: [1.1, 0], curl: 0.9, seed: 3 });
  strip_([-33, 14], 5, [3.8, 3.0, -36]);
  strip_([-33, 14], 5, [-5, 3.6, 44], { long: 2.4, lift: 0.9 });
  page('kite', [7, 9], [30, 14], -4, { curl: 0.9, seed: 5 });
  strip_([30, 14], -4, [0.3, 4.4, 3]);
  yield;

  // The calendar: a month of drugstore paper stapled under a strip of tin, on a nail.
  const paged = [12, 15];
  const day = kit.group(kit.root, [5.5, 11, Z]);
  day.rotation.z = THREE.MathUtils.degToRad(1.2);
  const months = [];
  for (let i = 0; i < 4; i++) {
    const top = i === 3;
    const one = sheet([paged[0] - (top ? 0 : 0.05 * (3 - i)), paged[1]], cells(...paged), 0.025, (u, v) => {
      const b = v / paged[1] + 0.5;
      return [u + 0.04 * i, -v, 0.12 + 0.05 * i + (0.35 + 0.28 * i) * Math.max(0, b - 0.35) ** 2 * (1 + 0.5 * (u / paged[0])) + (top ? 0.7 * Math.max(0, b + u / paged[0] - 1.18) ** 1.5 * 3 : 0)];
    }, { hem: 2 });
    months.push([top ? onto(one, 'calendar', paged) : onto(one, [0.4, 23.2, 0.4, 0.4], paged)]);
  }
  kit.put(merge(months), print.material(), { parent: day, name: 'calendar' });
  const tin = kit.make('steel', { colour: '#9fa3a6', rough: [1.1, 0.1] });
  kit.put(merge([
    [strip([[0.02, 0.75], [0.42, 0.75, 0.1], [0.48, 0.0, 0.1], [0.42, -0.1]], 12.2, { parts: 2 }), { at: [0, 6.85, 0] }],
    [new THREE.TorusGeometry(0.42, 0.06, 6, 20), { at: [0, 7.95, 0.3] }], [turned([[0, 0], [0.09, 0], [0.09, 0.9], [0.3, 0.95, 0.05], [0.28, 1.08, 0.05], [0, 1.1]], { sides: 12, parts: 1 }), { at: [0, 8.3, 0], turn: [90, 0, 0] }],
  ]), tin, { parent: day, name: 'nail' });
  yield;

  // Cork in a frame of wood, and what is pinned to it.
  const [cx, cy] = [66, 28];
  const wood = kit.make('wood', { colour: '#7a5236', edges: true, age: [0.36, 0.4, 0.5, 0], under: '#a47b55' });
  const rail = (long) => strip([[0, 1.5], [1.1, 1.5, 0.3], [1.35, 0.7, 0.3], [1.0, -0.2, 0.2], [0.55, -0.4, 0.1], [0.3, -0.45]], long, { parts: 2 });
  kit.put(merge([[rail(40), { at: [cx, cy + 13.5, Z] }], [rail(40), { at: [cx, cy - 13.5, Z], turn: [0, 0, 180] }], [rail(30), { at: [cx - 18.5, cy, Z], turn: [0, 0, 90] }], [rail(30), { at: [cx + 18.5, cy, Z], turn: [0, 0, -90] }]]), wood, { name: 'frame' });
  const cork = kit.tiles.get(CORK.name, CORK);
  kit.put(flat([37.6, 27.6]), kit.make('cardboard', { colour: '#ffffff', tint: [0.36, 0.22, 0.1], uniforms: { uTint: { value: cork.tint }, uForm: { value: cork.form }, uTile: { value: cork.cm } } }), { at: [cx, cy, Z + 0.55], name: 'cork' });
  const pins = [];
  const red = (x, y, lean = 0) => pins.push([turned([[0, 0], [0.42, 0, 0.05], [0.42, 0.14, 0.05], [0.2, 0.24, 0.08], [0.17, 0.75, 0.1], [0.36, 0.92, 0.08], [0.36, 1.05, 0.06], [0, 1.08]], { sides: fine > 0.8 ? 14 : fine > 0.5 ? 9 : 6, parts: 1 }), { at: [x, y, Z + 0.68], turn: [90 + lean, lean * 0.6, 0] }]);
  for (const [piece, size, x, y, tilt, high, curl] of [['cream', [8, 9], 54, 33, 4, 4, 1.4], ['yellow', [8, 8], 65, 24, -5, 3.4, 1.9], ['pink', [7, 6], 54, 21, -3, 2.4, 1.1], ['blue', [9, 7], 77, 21, 5, 2.9, 1.2], ['landscape', [13, 10.4], 76, 32, 2, 4.6, 0.5]]) {
    page(piece, size, [x, y], tilt, { z: Z + 0.6, curl, seed: x });
    const a = THREE.MathUtils.degToRad(tilt);
    red(x - Math.sin(a) * high, y + Math.cos(a) * high, tilt * 1.5);
  }
  red(63.5, 38.2, 6);
  red(80.6, 38.9, -8);
  kit.put(merge(pins), kit.make('newPlastic', { colour: '#b83c3e' }), { name: 'pins' });
  kit.put(merge(papers), print.material(), { name: 'papers' });
  kit.put(merge(tapes), kit.make('tape', { blended: true, last: 'cover = 0.34 + 0.38 * at.fine.r * at.fine.r; light *= cover;' }), { casts: false, seen: false, order: 1, name: 'tape' });
  yield;

  // The shelf on the left: a board that hangs through a little, on two irons.
  kit.put(block([64, 2, 9], 0.25, { parts: 2, seams: [12, 1, 1] }), kit.make('wood', { colour: '#8a6040', edges: true }), { at: [-85, 22, Z + 4.5], still: { shape: new THREE.BoxGeometry(64, 2, 9) }, name: 'shelf' });
  kit.put(merge([-108, -62].flatMap((x) => [[block([1.6, 9, 0.4], 0.1, { parts: 1 }), { at: [x, 16.4, Z + 0.25] }], [block([1.6, 0.4, 7.6], 0.1, { parts: 1 }), { at: [x, 20.8, Z + 4] }], [pipe([[x, 12.8, Z + 0.4], [x, 14.6, Z + 3.6], [x, 20.4, Z + 7]], 0.3, { sides: 8, steps: 12 })]])), kit.make('iron'), { name: 'brackets' });
  const shelved = [];
  [[3, 15], [2.6, 13], [3.4, 16], [2.4, 12], [3, 15], [2.8, 14], [3.2, 16]].reduce((u, [w, h], i) => {
    shelved.push([book(i, [w, h, 7 - 0.3 * (i % 3)], { fine, gape: 0.04 }), { at: [-33 - (u + w / 2), 23, Z + 4 + 0.35 * Math.sin(i * 2.4)], turn: [0, 2 * Math.sin(i * 1.7), 0] }]);
    return u + w + 0.15;
  }, 24);
  shelved.push([book(7, [2.4, 13.5, 7], { fine }), { at: [-55.6, 23.1, Z + 4.4], turn: [0, 0, 13] }]);
  kit.put(merge(shelved), print.material({ woven: true }), { name: 'shelf-books' });
  yield;
  // A carton with a flap that will not stay down, a tin on it, and a plant that was given up and came back.
  const box = ontoBy(block([16, 10, 8], 0.18, { parts: 1 }), 'box', (p, n) => [p.x / 16 + 0.5, Math.abs(n.y) > 0.5 ? 0.05 + (p.z / 8 + 0.5) * 0.2 : 0.5 - p.y / 10]);
  const flap = ontoBy(sheet([15.8, 4.4], [8, 6], 0.24, (u, v) => [u, 5.06 + 0.10 * (v + 2.2) + 0.02 * (v + 2.2) ** 2, v + 1.6]), 'box', (p) => [p.x / 16 + 0.5, 0.1]);
  kit.put(merge([[box, { at: [-95, 28, Z + 4.6], turn: [0, 3, 0] }], [flap, { at: [-95, 28, Z + 4.6], turn: [0, 3, 0] }]]), print.material(), { name: 'carton' });
  const tin_ = kit.make('paint', { colour: '#6b7a5a', edges: true, under: '#7d7a72', age: [0.55, 0.5, 0.8, 0], rough: [1, 0.12] });
  kit.put(merge([[block([12, 5.4, 7], 0.9, { parts: 2 }), { at: [-94, 36.1, Z + 4.6], turn: [0, -6, 0] }], [block([12.3, 1.7, 7.3], 0.7, { parts: 2 }), { at: [-94, 39.2, Z + 4.6], turn: [0, -6, 0] }]]), tin_, { name: 'tin' });
  kit.put(turned([[0, 0.1], [2.7, 0.1, 0.1], [2.9, 0, 0.1], [3.9, 6.2, 0.2], [4.2, 6.3, 0.1], [4.25, 7.2, 0.15], [3.8, 7.2, 0.1], [3.5, 5.8]], { sides: fine > 0.5 ? 40 : 24, parts: fine > 0.5 ? 2 : 1 }), kit.make('glaze', { colour: '#cfc6b4', edges: true }), { at: [-110, 23, Z + 4.6], turn: [0, 180, 0], name: 'pot' });
  const random = chance(23);
  const [leaves, stems] = [[], [[lump([7, 0.6, 7], 0.25, { cell: 0.7, move: (p) => { const r = Math.hypot(p.x, p.z); if (r > 3.5) [p.x, p.z] = [(p.x * 3.5) / r, (p.z * 3.5) / r]; } }), { at: [-110, 28.8, Z + 4.6] }]]];
  for (let i = 0; i < (fine > 0.8 ? 13 : 8); i++) {
    const a = i * 2.4, tall = 4 + 6 * random(), out = 1.2 + 3 * random();
    const top = [-110 + out * Math.sin(a), 29 + tall, Math.max(Z + 1, Z + 4.6 + out * Math.cos(a))];
    stems.push([pipe([[-110 + 0.5 * Math.sin(a), 29, Z + 4.6 + 0.5 * Math.cos(a)], [-110 + 0.7 * out * Math.sin(a), 29 + tall * 0.6, Z + 4.6 + 0.5 * out * Math.cos(a)], top], 0.11, { sides: 5, steps: 6 })]);
    leaves.push([leaf({ long: 3.4 + 2 * random(), wide: 2 + random(), curl: 0.3 + 0.5 * random(), cup: 0.2, cells: [4, 8] }), { at: top, turn: [-15 + 30 * random(), THREE.MathUtils.radToDeg(a) * (Math.cos(a) < -0.3 ? 0 : 1), 10 * (random() - 0.5)] }]);
  }
  kit.put(merge(stems), kit.make('leaf', { colour: '#5a5a38', through: 0.05 }), { name: 'stems' });
  kit.put(merge(leaves), kit.make('leaf', { ...LEAF, colour: '#4c6f3c' }), { name: 'leaves' });
  yield;
}

/** The bin: wire painted once, a bag of paper balls up to the rim. The 3D only tells of it ("A small bin beside the desk"): its place is ours, on the side of the drawers. */
export function* bin(kit, world, { print }) {
  const fine = kit.level.dense;
  const at = kit.group(kit.root, [77, ROOM.floorY, -25]);
  at.name = 'bin';
  const [low, high, tall] = [9, 11.6, 27];
  kit.put(turned([[0, 0.3], [low, 0.3, 0.2], [low + 0.2, 0, 0.1], [low + 0.35, 0.4, 0.2], [high, tall - 0.6], [high + 0.35, tall - 0.4, 0.2], [high + 0.3, tall, 0.2], [high - 0.1, tall - 0.2, 0.1], [low + 0.1, 0.8], [0, 0.6]], { sides: fine > 0.8 ? 56 : 28, parts: fine > 0.5 ? 3 : 1 }), kit.make('paint', { colour: '#4f6f73', edges: true, under: '#8a8078', age: [0.6, 0.5, 0.6, 0] }), { parent: at });
  const random = chance(61);
  const balls = [];
  const names = ['cream', 'cream', 'blue', 'cream', 'yellow', 'pink', 'cream'];
  const ball = (r, where, i) => {
    const seed = i * 7.3;
    const faces = Array.from({ length: 34 }, () => new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize().multiplyScalar(0.80 + 0.22 * random()));
    const one = new THREE.IcosahedronGeometry(1, fine > 0.8 ? 4 : fine > 0.5 ? 3 : 2);
    const { position, uv } = one.attributes;
    const p = new THREE.Vector3();
    for (let k = 0; k < position.count; k++) {
      p.fromBufferAttribute(position, k);
      // Flat facets with sharp ridges between them: paper that was crushed.
      const near = faces.map((f) => p.dot(f) / f.length()).map((c, j) => (faces[j].length() ** 2) / Math.max(0.2, c * faces[j].length())).sort((a, b) => a - b);
      const l = Math.min(1.12, near[0]) + 0.10 * Math.max(0, 0.1 - (near[1] - near[0])) * 10 * 0.5 + 0.03 * Math.sin(p.x * 13 + seed) * Math.sin(p.y * 11 + p.z * 9);
      uv.setXY(k, 0.5 + 0.45 * p.x * l, 0.5 + 0.45 * (0.7 * p.y + 0.7 * p.z) * l);
      position.setXYZ(k, p.x * l, p.y * l, p.z * l);
    }
    one.computeVertexNormals();
    balls.push([ontoBy(one, names[i % names.length], (_, __, a, b) => [a, b]), { at: where, size: [r, r * 0.9, r * 1.05], turn: [random() * 360, random() * 360, 0] }]);
  };
  for (let i = 0; i < 11; i++) {
    const [a, r] = [i * 2.4, i < 3 ? 2.8 : 6.2];
    ball(3.3 + 1.1 * random(), [r * Math.cos(a), tall - (i < 3 ? 1.4 : 3.6) + 1.2 * random(), r * Math.sin(a)], i);
  }
  ball(3.2, [-2.5, 2.7, 15.4], 12); // one that missed
  kit.put(merge(balls), print.material(), { parent: at, name: 'crumpled' });
  yield;
}
