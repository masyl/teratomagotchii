import * as THREE from 'three';
import { FURNITURE } from '../../../../room/plan.js';
import { ball, block, cut, lump, merge, pipe, sheet, sphere, turned } from '../../world/shapes.js';
import { chance, fibres, leaf } from '../../world/soft.js';
import { FOAM } from './things.js';
import { book } from './books.js';
import { onto, ontoBy } from './print.js';

/** What stands at the back of the table and never moves: books, pencils, the radio, the cactus. Places and measures: src/scene/defs/deskProps.js. */

/** Dry earth: crumbs with holes between them. */
export const earth = (kit) => kit.make('foam', { tile: FOAM, colour: '#4a3626', scale: 1.4, bump: 1.5, soft: 0, fuzz: 0, through: 0, age: [0, 0.35, 0.6, 0], tint: [0.05, 0.03, 0.02], surface: 's.tint *= 0.45 + 0.9 * at.fine.r;' });
const BACK = FURNITURE.desk.z[0];

/** Three books on their sides, the paper to the front, slips between the pages of one. */
export function* books(kit, world, { print }) {
  const fine = kit.level.dense;
  const at = kit.group(kit.root, [-17.5, 0, BACK + 7.5]);
  at.name = 'books';
  // [which, [thick, high, deep], y, x, how it is turned]: they lie with their backs to the wall.
  const lying = [[0, [3, 15, 8], 0, 0, 3], [2, [2.6, 13, 8], 3, 0.5, -6], [1, [3, 11, 7.5], 5.6, -1, 5]];
  const all = lying.map(([i, size, y, x, turn]) => {
    const m = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(180 + turn)).multiply(new THREE.Matrix4().makeRotationZ(-Math.PI / 2)).multiply(new THREE.Matrix4().makeTranslation(0, -size[1] / 2, 0));
    return [book(i, size, { gape: 0.03, fine }), { matrix: new THREE.Matrix4().makeTranslation(x, y + size[0] / 2, 0).multiply(m) }];
  });
  kit.put(merge(all), print.material({ woven: true }), { parent: at, name: 'stack' });
  // Slips of paper as marks.
  const slip = (piece, x, y, z, turn, long) => [onto(sheet([0.9, long], [2, 6], 0.02, (u, v) => [u, -0.10 * Math.max(0, v / long + 0.2) ** 2 * long * 0.6 + 0.02 * Math.sin(u * 4), v], { hem: 1 }), piece, [0.9, long]), { at: [x, y, z], turn: [0, turn, 0] }];
  if (fine > 0.5) kit.put(merge([slip([57.1, 8.45, 0.6, 0.3], 2.4, 4.4, 4.2, -9, 2.2), slip([56.3, 21.2, 0.8, 0.4], 3.6, 4.2, 4.0, -2, 1.8), slip([50.1, 14.8, 0.7, 0.6], -3.4, 1.5, 4.5, 12, 2.4), slip([50.2, 20.2, 1, 0.6], 0.4, 7.2, 4.0, 4, 1.4)]), print.material(), { parent: at, name: 'slips' });
  yield;
}

/** One pencil along +Y from its blunt end: six sides, wood where it was cut with a knife, a lead. */
function pencil(long, paint, { eraser = false } = {}) {
  const hex = (r, y0, y1, r1 = r) => {
    const one = new THREE.CylinderGeometry(r1, r, y1 - y0, 6, 1, true).toNonIndexed();
    one.computeVertexNormals();
    return one.translate(0, (y0 + y1) / 2, 0);
  };
  const start = eraser ? 1.9 : 0;
  const parts = [[ontoBy(hex(0.375, start, long - 1.9), paint, (p) => [(p.y - start) / long, Math.atan2(p.x, p.z) / 6.2832 + 0.5])]];
  parts.push([ontoBy(new THREE.CylinderGeometry(0.075, 0.352, 1.65, 18, 1, true).translate(0, long - 1.1, 0), 'woodTip', (p) => [0.5, Math.atan2(p.x, p.z) / 6.2832 + 0.5])]);
  parts.push([ontoBy(new THREE.CylinderGeometry(0.02, 0.075, 0.3, 10).translate(0, long - 0.13, 0), 'lead', () => [0.5, 0.5])]);
  if (eraser) {
    parts.push([ontoBy(turned([[0.36, 1.95], [0.39, 1.9, 0.03], [0.37, 1.55, 0.05], [0.4, 1.4, 0.05], [0.37, 1.25, 0.05], [0.4, 1.1, 0.05], [0.38, 0.8], [0.34, 0.78]].reverse(), { sides: 18, parts: 1 }), 'ferrule', (p) => [0.1 + 0.1 * (p.y % 0.3), 0.5])]);
    parts.push([ontoBy(turned([[0, 0.05], [0.26, 0, 0.12], [0.35, 0.22, 0.12], [0.35, 0.85]], { sides: 16, parts: 3 }), 'eraser', () => [0.5, 0.5])]);
  } else parts.push([ontoBy(new THREE.CylinderGeometry(0.375, 0.375, 0.02, 6), 'woodTip', () => [0.5, 0.5])]);
  return merge(parts);
}

/** A tin can that lost its label, three pencils in it. */
export function* pencils(kit, world, { print }) {
  const at = kit.group(kit.root, [-4.5, 0, BACK + 5]);
  at.name = 'pencils';
  const rib = Array.from({ length: 5 }, (_, i) => [[2.66 + 0.02 * i, 2 + i * 0.55, 0.12], [2.58 + 0.02 * i, 2.27 + i * 0.55, 0.12]]).flat();
  const line = [[0, 0.18], [2.3, 0.18, 0.05], [2.42, 0, 0.06], [2.62, 0.06, 0.06], [2.62, 0.3, 0.08], [2.56, 0.45, 0.08], ...rib, [2.74, 6.1, 0.1], [2.86, 6.32, 0.08], [2.8, 6.5, 0.08], [2.66, 6.4, 0.06], [2.62, 6.1, 0.1], [2.48, 0.5, 0.1], [0, 0.4]];
  const can = turned(line, { sides: Math.round(44 * Math.max(0.55, kit.level.dense)), parts: kit.level.dense > 0.5 ? 2 : 1, bend: (p, a, t) => {
    // It fell once.
    const dent = 0.34 * Math.exp(-(((a - 0.7) / 0.35) ** 2) - ((p.y - 5) / 1.3) ** 2);
    const r = Math.hypot(p.x, p.z) || 1;
    p.x *= 1 - dent / r;
    p.z *= 1 - dent / r;
  } });
  kit.put(can, kit.make('steel', { colour: '#aeb2b4', rough: [1.15, 0.12], surface: `
    s.metal = 0.82; float in_ = smoothstep(-0.2, 0.2, dot(flat_.xz, -at.local.xz)) * step(0.3, at.local.y);
    float glue = smoothstep(0.02, 0.12, rough(at.local.xz * 0.5 + at.local.yy * vec2(0.43, 0.2) + 30.0, ivec2(256), 5, 5) - 0.02) * step(1.0, at.local.y) * step(at.local.y, 5.9) * (1.0 - in_);
    s.tint = mix(s.tint, hex(0xb7a582) * (0.6 + 0.6 * at.fine.g), 0.75 * glue); s.metal *= 1.0 - 0.9 * glue; s.rough = mix(s.rough, 0.85, glue);
    float rust = smoothstep(0.30, 0.06, abs(at.local.y - 0.2) + 0.25 * at.fine.r) * 0.8;
    s.tint = mix(s.tint, hex(0x5e3420), rust); s.metal *= 1.0 - rust; s.rough = mix(s.rough, 0.9, rust); s.tint *= 1.0 - 0.6 * in_;` }), { parent: at, turn: [0, 215, 0], name: 'can' });
  const stand = (long, paint, foot, head, more) => {
    const [a, b] = [new THREE.Vector3(...foot), new THREE.Vector3(...head)];
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
    return [pencil(long, paint, more), { matrix: new THREE.Matrix4().compose(a, turn, new THREE.Vector3(1, 1, 1)) }];
  };
  // The yellow one stands on its point.
  const upside = pencil(13.6, 'yellowPaint', { eraser: true });
  const [tip, end] = [new THREE.Vector3(1.5, 0.5, 0.3), new THREE.Vector3(-3.0, 13.2, -0.1)];
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), end.clone().sub(tip).normalize());
  const from = tip.clone().add(end.clone().sub(tip).normalize().multiplyScalar(13.6));
  kit.put(merge([
    [upside, { matrix: new THREE.Matrix4().compose(from, turn, new THREE.Vector3(1, 1, 1)) }],
    stand(15.0, 'redPaint', [-1.3, 0.5, 1.2], [1.3, 14.6, -0.2]), stand(12.4, 'bluePaint', [-1.6, 0.6, -0.8], [4.1, 11.9, 0.6]),
  ]), print.material({ rough: [0.55, 0], coat: 0.35, coatRough: 0.25 }), { parent: at, name: 'three' });
  yield;
}

/** A column cactus with an arm, in terracotta. The 3D's green, its pink flower. */
export function* cactus(kit) {
  const { dense } = kit.level;
  const at = kit.group(kit.root, [36, 0, BACK + 7]);
  at.name = 'cactus';
  kit.put(turned([[0, 0.15], [2.6, 0.15, 0.08], [2.9, 0, 0.1], [3.05, 0.25, 0.15], [3.95, 4.9, 0.1], [4.38, 5.0, 0.12], [4.45, 6.3, 0.22], [4.0, 6.4, 0.18], [3.85, 6.1, 0.1], [3.75, 5.0]], { sides: Math.round(60 * Math.max(0.5, dense)), parts: dense > 0.5 ? 2 : 1, bend: (p, a) => (p.x *= 1 + 0.008 * Math.sin(2 * a)) }), kit.make('plaster', {
    colour: '#c4693f', edges: true, under: '#d9a57c', age: [0.35, 0.3, 0.5, 0], coat: 0, tint: [0.45, 0.17, 0.08], surface: `
      float salt = smoothstep(-0.05, 0.45, rough(at.local.xz * 0.45 + at.local.yy * vec2(0.31, 0.22) + 20.0, ivec2(256), 5, 3)) * smoothstep(6.5, 1.0, at.local.y);
      s.tint = mix(s.tint, vec3(0.62, 0.55, 0.48), 0.55 * salt); s.rough = 0.86; s.tint *= 0.86 + 0.28 * at.fine.g;
      s.tint *= 1.0 - 0.35 * smoothstep(0.7, 0.0, at.local.y);` }), { parent: at, turn: [0, 180, 0], name: 'pot' });
  const random = chance(11);
  const ground = lump([7.7, 0.7, 7.7], 0.3, { cell: dense > 0.8 ? 0.45 : 0.75, move: (p) => {
    const r = Math.hypot(p.x, p.z);
    if (r > 3.84) [p.x, p.z] = [(p.x * 3.84) / r, (p.z * 3.84) / r];
    p.y += 0.14 * Math.sin(p.x * 3.1 + 1.7 * Math.sin(p.z * 2.3)) * Math.cos(p.z * 2.7) + 0.3 * Math.exp(-(r * r) / 6);
  } });
  kit.put(ground, earth(kit), { parent: at, at: [0, 5.4, 0] });
  // Grit on the earth.
  if (dense > 0.5) kit.put(merge(Array.from({ length: Math.round(46 * dense) }, () => {
    const [a, r, s] = [random() * 6.28, 2.6 + 1.1 * random(), 0.07 + 0.14 * random() ** 2];
    return [new THREE.IcosahedronGeometry(1, 0), { at: [r * Math.cos(a), 5.78 + s * 0.3, r * Math.sin(a)], size: [s * 1.5, s * 0.8, s], turn: [360 * random(), 360 * random(), 0] }];
  })), kit.make('plaster', { colour: '#a99c8c', age: [0, 0.2, 0.6, 0] }), { parent: at, name: 'grit' });
  // Ribs: how deep a spot lies between two of them is its `edge`.
  const ribbed = (line, ribs, deep, sides) => {
    const shape = turned(line, { sides, parts: 5 });
    const { position, edge } = shape.attributes;
    for (let i = 0; i < position.count; i++) {
      const [x, z] = [position.getX(i), position.getZ(i)];
      const r = Math.hypot(x, z), k = Math.abs(Math.cos((Math.atan2(x, z) * ribs) / 2)) ** 0.8;
      const cutIn = 1 - deep * (1 - k) * Math.min(1, r / 0.8);
      position.setX(i, x * cutIn);
      position.setZ(i, z * cutIn);
      edge.setX(i, k);
    }
    shape.computeVertexNormals();
    return shape;
  };
  const spots = [];
  const spines = (line, ribs, place, step) => {
    const curve = [];
    line.forEach(([r, y], i) => { if (i) { const [r0, y0] = line[i - 1]; const n = Math.max(1, Math.round(Math.hypot(r - r0, y - y0) / step)); for (let k = 0; k < n; k++) curve.push([r0 + ((r - r0) * k) / n, y0 + ((y - y0) * k) / n, (y - y0) / Math.hypot(r - r0, y - y0), (r0 - r) / Math.hypot(r - r0, y - y0)]); } });
    for (let k = 0; k < ribs; k++) for (const [r, y, no, nu] of curve) {
      if (r < 0.25 || y < 0.5) continue;
      const a = (k / ribs) * Math.PI * 2 + 0.03 * random();
      const n = new THREE.Vector3(Math.sin(a) * no, nu, Math.cos(a) * no);
      const p = new THREE.Vector3(Math.sin(a) * r * 0.985, y + 0.1 * random(), Math.cos(a) * r * 0.985);
      const many = dense > 0.5 ? Math.round(9 * dense) : 2;
      for (let i = 0; i < many; i++) {
        const way = n.clone().multiplyScalar(i ? 0.55 : 1.4).add(new THREE.Vector3(random() - 0.5, random() - 0.45, random() - 0.5).multiplyScalar(1.7)).normalize();
        spots.push({ p: p.clone().applyMatrix4(place), n: way.transformDirection(place), uv: [y, k], long: i ? 0.55 + 0.4 * random() : 1.25 });
      }
    }
  };
  const [body, arm] = [[[1.7, 0], [2.35, 0.7, 0.6], [2.85, 4, 2], [2.8, 7.6, 2], [2.3, 9.8, 1.4], [1.2, 10.8, 0.7], [0.0, 10.95]], [[0.55, 0], [1.05, 0.7, 0.5], [1.25, 2.4, 0.9], [1.05, 3.8, 0.6], [0.5, 4.4, 0.3], [0, 4.5]]];
  const bodyAt = new THREE.Matrix4().makeTranslation(0, 5.6, 0);
  const armAt = new THREE.Matrix4().compose(new THREE.Vector3(2.2, 10.1, 0.2), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.72)), new THREE.Vector3(1, 1, 1));
  spines(body, 12, bodyAt, 0.95);
  spines(arm, 8, armAt, 0.7);
  const sides = dense > 0.8 ? 84 : dense > 0.5 ? 72 : 36;
  const green = merge([[ribbed(body, 12, 0.24, sides), { matrix: bodyAt }], [ribbed(arm, 8, 0.24, sides / 2), { matrix: armAt }]]);
  kit.put(green, kit.make('leaf', { colour: '#4f8f56', side: THREE.FrontSide, through: 0.10, rough: [0.72, 0.1], age: [0, 0.35, 0.3, 0], surface: `
    s.tint *= mix(vec3(0.42, 0.52, 0.45), vec3(1.05, 1.08, 0.9), smoothstep(0.1, 0.8, at.edge)) * (0.78 + 0.45 * at.fine.r);
    float cork = smoothstep(8.4, 5.9, at.local.y + 2.2 * (at.fine.g - 0.5) + 1.2 * (at.cloud.r - 0.5));
    s.tint = mix(s.tint, hex(0x8a7650) * (0.6 + 0.6 * at.fine.r), 0.85 * cork); s.through *= 1.0 - cork; s.rough = mix(s.rough, 0.9, cork);
    s.tint = mix(s.tint, vec3(0.50, 0.55, 0.46), 0.10 + 0.12 * at.cloud.g);` }), { parent: at, name: 'green' });
  // Wool where the spines grow.
  if (dense > 0.25) fibres(kit, null, kit.make('bristle', { colour: '#e6d9b8', fibre: [0.62, 0.0085, 0.02, 0.35] }), { spots, lean: 0.05, vary: 0.35, pieces: 1, parent: at });
  yield;
  // The flower.
  const petals = [];
  for (let ring = dense > 0.5 ? 0 : 1; ring < 3; ring++) for (let i = 0; i < 9; i++) petals.push([leaf({ long: 1.5 - 0.25 * ring, wide: 0.62, curl: 0.18 + 0.1 * random(), cup: 0.3, tip: 1.2, cells: [3, 6] }), { at: [0.4, 16.5, 0.4], turn: [-22 - ring * 22 + 8 * random(), i * 40 + ring * 13, 0] }]);
  kit.put(merge(petals), kit.make('leaf', { colour: '#d97b94', through: 0.5, age: [0, 0, 0, 0], surface: 's.tint = mix(s.tint * 1.25, s.tint * vec3(0.8, 0.45, 0.5), smoothstep(0.9, 0.0, at.cm.y));' }), { parent: at, name: 'flower' });
  if (dense > 0.5) kit.put(merge(Array.from({ length: 16 }, (_, i) => [pipe([[0, 0, 0], [0.1 * Math.cos(i * 2.4), 0.4, 0.1 * Math.sin(i * 2.4)], [0.28 * Math.cos(i * 2.4), 0.72, 0.28 * Math.sin(i * 2.4)]], (t) => 0.02 + 0.035 * (t > 0.85 ? 1 : 0), { sides: 5, steps: 6 }), { at: [0.4, 16.6, 0.4] }])), kit.make('bristle', { colour: '#e8c860' }), { parent: at, name: 'stamens' });
  yield;
}

/** The cream radio: cheap, forty years old. One foot is gone, so it leans; its antenna is bent; tape holds a corner that broke. */
export function* radio(kit, world, { print }) {
  const fine = kit.level.dense;
  const at = kit.group(kit.root, [20.5, 0, BACK + 7]);
  at.name = 'radio';
  at.rotation.set(0, THREE.MathUtils.degToRad(-8), THREE.MathUtils.degToRad(-2));
  const [w, h, d, y] = [17, 10, 5.4, 5.2];
  const f = d / 2;
  const cream = kit.make('plastic', { colour: '#ead6a4', edges: true, under: '#cdb57c', age: [0.5, 0.4, 0.75, 0.55], rough: [0.8, 0.05], bump: 0.35, coat: 0.12, coatRough: 0.3, surface: `
    float seam = smoothstep(0.07, 0.03, abs(at.local.z + 0.6));
    s.tint *= 1.0 - 0.75 * seam; s.deep *= 1.0 - 0.6 * seam;
    vec2 q = at.local.xy - vec2(-8.5, 10.2);
    float crack = smoothstep(0.05, 0.015, abs(q.x * 0.62 + q.y * 0.9 + 0.55 * sin(q.x * 1.1) + 0.5 + 0.16 * at.fine.r)) * step(q.x, 4.6) * step(-4.5, q.y);
    s.tint = mix(s.tint, hex(0x2c2018), 0.85 * crack); s.deep *= 1.0 - 0.6 * crack;
    float hands = smoothstep(2.6, 0.4, length((at.local.xy - vec2(5.4, 1.6)) * vec2(0.8, 1.0)) + 1.4 * at.fine.g - 0.6);
    s.tint *= 1.0 - 0.30 * hands * vec3(0.7, 0.9, 1.2);` });
  const box = lump([w, h, d], 0.9, { cell: fine > 0.8 ? 0.62 : fine > 0.5 ? 1.1 : 1.6 });
  kit.put(box.translate(0, y, 0), cream, { parent: at, name: 'case' });
  // A strip over the top to carry it by, its ends screwed down.
  kit.put(merge([[lump([14.6, 0.55, 3.2], 0.24, { cell: fine > 0.5 ? 0.45 : 0.8, move: (p) => (p.y += 0.62 * (1 - (p.x / 7.3) ** 8)) }), { at: [0, 10.35, -0.3] }]]), kit.make('plastic', { colour: '#8f774b', edges: true, under: '#c0a878', age: [0.6, 0.5, 0.7, 0.2] }), { parent: at, name: 'handle' });
  const dark = kit.make('plastic', { colour: '#35272a', edges: true, under: '#6b5a50', age: [0.45, 0.5, 0.6, 0], rough: [0.85, 0.08], bump: 0.3 });
  // The front: a sunk grille with its bars, and the plate with the scale.
  const plate = (w_, h_, r, thick) => {
    const o = new THREE.Shape();
    const [a, b] = [w_ / 2, h_ / 2];
    o.moveTo(-a + r, -b).lineTo(a - r, -b).quadraticCurveTo(a, -b, a, -b + r).lineTo(a, b - r).quadraticCurveTo(a, b, a - r, b).lineTo(-a + r, b).quadraticCurveTo(-a, b, -a, b - r).lineTo(-a, -b + r).quadraticCurveTo(-a, -b, -a + r, -b);
    return cut(o, thick, 0.06, { parts: 1, curve: 6 });
  };
  kit.put(merge([
    [plate(8.0, 6.8, 0.5, 0.16), { at: [-3.4, 5.25, f - 0.09] }], [plate(6.8, 8.2, 0.6, 0.34), { at: [4.6, 5.2, f - 0.08] }],
    [block([1.6, 0.7, 3], 0.15, { parts: 1 }), { at: [-6.5, 0.12, 0] }],
  ]), dark, { parent: at, name: 'plate' });
  // Cloth of the loudspeaker behind the bars, and bars: one came loose.
  const bars = Array.from({ length: 9 }, (_, i) => {
    const y_ = 2.35 + i * 0.725;
    const loose = i === 4;
    return [block([7.7, 0.36, 0.3], 0.13, { parts: fine > 0.5 ? 2 : 1 }), { at: [-3.4 + (loose ? 0.2 : 0), y_ - (loose ? 0.12 : 0), f + 0.2 + (loose ? 0.08 : 0)], turn: [0, loose ? 1 : 0, loose ? -4.5 : 0] }];
  });
  bars.push([block([0.3, 6.6, 0.34], 0.12, { parts: 1 }), { at: [-3.4, 5.25, f + 0.16] }]);
  kit.put(merge(bars), kit.make('plastic', { colour: '#6b5142', edges: true, under: '#a08468', age: [0.5, 0.75, 0.6, 0], bump: 0.3, rough: [0.9, 0.08] }), { parent: at, name: 'bars' });
  yield;

  // What it shows: the scale under its window, a needle, a little lamp.
  const scale = print.material({ after: 's.glow = s.tint * uOn * (0.55 + 0.6 * smoothstep(4.0, 0.0, length((at.local.xy - vec2(3.2, 7.2)) * vec2(0.7, 1.0)))); s.tint *= 0.6;', own: 'uniform vec3 uOn;', uniforms: { uOn: { value: new THREE.Vector3() } }, age: [0, 0, 0.5, 0.2] });
  kit.put(ontoBy(block([5.8, 2.6, 0.04], 0.01, { parts: 1 }), 'dial', (p) => [p.x / 5.8 + 0.5, 0.5 - p.y / 2.6]).translate(4.6, 7.4, f + 0.27), scale, { parent: at, name: 'scale' });
  kit.put(merge([[block([0.11, 2.4, 0.09], 0.03, { parts: 1 })]]), kit.make('newPlastic', { colour: '#c9302c' }), { parent: at, at: [4.6 - 2.2 + 4.4 * 0.42 + 0.35, 7.4, f + 0.42], name: 'needle' });
  const glass = kit.make('glass', { colour: '#e6e0d0', coat: 1, rough: [0.15, 0.03], age: [0, 0.25, 0.4, 0] });
  if (fine > 0.5) kit.put(new THREE.PlaneGeometry(5.7, 2.5), glass, { parent: at, at: [4.6, 7.4, f + 0.52], casts: false, seen: false, order: 3, name: 'window' });
  const frame = [[[6.1, 0.24, 0.42], [4.6, 8.76]], [[6.1, 0.24, 0.42], [4.6, 6.04]], [[0.24, 2.9, 0.42], [1.66, 7.4]], [[0.24, 2.9, 0.42], [7.54, 7.4]]];
  kit.put(merge(frame.map(([size, [a, b]]) => [block(size, 0.08, { parts: fine > 0.5 ? 2 : 1 }), { at: [a, b, f + 0.40] }])), kit.make('brass', { rough: [1, 0.2], age: [0, 0.3, 1, 0] }), { parent: at, name: 'frame' });
  const knob = turned([[1.25, 0], [1.25, 0.15, 0.05], [1.02, 0.25, 0.08], [0.95, 1.3, 0.15], [0.6, 1.36, 0.1], [0, 1.28]], { sides: fine > 0.8 ? 96 : fine > 0.5 ? 72 : 24, parts: fine > 0.5 ? 2 : 1, bend: (p, a) => { const r = Math.hypot(p.x, p.z); if (r > 0.8 && p.y > 0.2) { const k = 1 + (0.035 * Math.cos(a * 24)) / r; p.x *= k; p.z *= k; } } });
  kit.put(merge([[knob, { at: [5.5, 3.3, f + 0.24], turn: [90, 0, 0] }]]), kit.make('plastic', { colour: '#ded0ae', age: [0, 0.3, 0.95, 0.5] }), { parent: at, name: 'knob' });
  if (fine > 0.5) kit.put(block([0.1, 0.62, 0.05], 0.02, { parts: 1 }), dark, { parent: at, at: [5.2, 3.75, f + 1.53], turn: [0, 0, 32] });
  const lens = kit.make('newPlastic', { colour: '#8a2f22', rough: [0.5, 0], age: [0, 0.2, 0.2, 0] });
  kit.put(sphere(0.42, 20, 12, 0, 6.2832, 0, 1.5708).rotateX(Math.PI / 2).scale(1, 1, 0.55), lens, { parent: at, at: [2.3, 2.3, f + 0.24], name: 'light' });
  // Painted stripe of its time, nearly worn off.
  if (fine > 0.5) kit.put(flatBand(3.2, 0.42), kit.make('paint', { colour: '#a5483c', blended: true, last: 'float left_ = smoothstep(0.50, 0.60, at.fine.r * 0.7 + 0.5 * at.fine.b); cover = left_ * 0.9; light *= cover;' }), { parent: at, at: [-5.8, 1.42, f + 0.012], casts: false, seen: false, order: 1 });
  yield;
  // Masking tape over the corner that broke, in two strips.
  const wrap = (x0, y0, turn, long) => {
    const [c, s, r] = [Math.cos(turn), Math.sin(turn), 0.92];
    return sheet([long, 1.6], fine > 0.5 ? [26, 8] : [16, 4], 0.03, (u, v) => {
      const [a, b] = [x0 + u * c - v * s, y0 + u * s + v * c];
      const crease = 0.03 + 0.05 * Math.abs(Math.sin(u * 2.3 + v * 1.1)) * Math.abs(Math.sin(v * 2 + u));
      // Over the edge at the top, and round the side.
      const [ty, tx] = [Math.max(0, b - (y + h / 2 - 0.9)), Math.max(0, -a - (w / 2 - 0.9))];
      const [qy, qx] = [Math.min(ty / 0.9, 1.5708), Math.min(tx / 0.9, 1.5708)];
      const more = [Math.max(0, ty - 1.4137), Math.max(0, tx - 1.4137)];
      const n = new THREE.Vector3(-Math.sin(qx), Math.sin(qy), Math.cos(qx) * Math.cos(qy)).normalize().multiplyScalar(r + crease);
      return [Math.max(a, -w / 2 + 0.9) + n.x, Math.min(b, y + h / 2 - 0.9) + n.y, f - 0.9 + n.z - more[0] - more[1]];
    }, { hem: 1 });
  };
  kit.put(merge([[wrap(-7.1, 9.35, 0.66, 5.0)], [wrap(-6.6, 9.62, 0.08, 4.4)]]), kit.make('paper', { colour: '#e3d9b6', through: 0, rough: [0.8, 0], age: [0, 0.2, 0.7, 0.45], surface: 'float wrinkle = abs(sin(at.cm.x * 9.0 + 3.0 * at.fine.r)); s.tint *= 0.86 + 0.16 * wrinkle; s.tint *= 1.0 - 0.3 * smoothstep(0.12, 0.0, min(at.cm.y, 1.6 - at.cm.y));' }), { parent: at, name: 'mended' });
  // The antenna: four pipes in each other, bent in the middle, a knob at its end.
  const steel = kit.make('steel', { colour: '#c4c8cb', rough: [1, 0.04] });
  const [p0, p1, p2] = [[7, 10, -1.6], [10.4, 14.8, -2.4], [9.6, 17.6, -3]];
  const between = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  kit.put(merge([
    [pipe([p0, between(p0, p1, 0.5)], 0.27, { sides: 12, steps: 2 })], [pipe([between(p0, p1, 0.46), between(p0, p1, 0.9), between(p1, p2, 0.12), between(p1, p2, 0.5)], 0.2, { sides: 12, steps: 18 })],
    [pipe([between(p1, p2, 0.48), p2], 0.13, { sides: 10, steps: 2 })], [ball(0.3, { sides: 16 }), { at: p2 }], [turned([[0.5, -0.6], [0.5, 0.5, 0.15], [0.3, 0.7, 0.1], [0, 0.7]], { sides: 18, parts: 2 }), { at: [7, 10.1, -1.6] }],
  ]), steel, { parent: at, name: 'antenna' });
  if (fine > 0.5) kit.put(pipe([[-7, 2, -f + 0.1], [-7.4, 1.2, -f - 1.4], [-10, 0.25, -f - 2.2], [-13, 0.24, -f - 1.6], [-16, 0.25, -f - 2.9], [-17.5, -0.4, -f - 4.2]], 0.24, { sides: 8, steps: 40 }), dark, { parent: at, name: 'flex' });
  yield;
  let was = null, warm = 0;
  kit.every((seconds) => {
    const on = kit.state.radio ? 1 : 0;
    if (was === null) warm = on;
    // An old bulb: it takes a moment.
    warm += (on - warm) * (1 - Math.exp(-seconds * 6));
    if (Math.abs(on - warm) < 0.004) warm = on;
    if (warm === was) return;
    was = warm;
    scale.uniforms.uOn.value.set(3.4, 2.3, 1.25).multiplyScalar(warm);
    lens.set({ glow: [2.2 * warm, 0.26 * warm, 0.08 * warm] });
  });
}
const flatBand = (w, h) => {
  const one = new THREE.PlaneGeometry(w, h);
  for (let i = 0; i < 4; i++) one.attributes.uv.setXY(i, one.attributes.uv.getX(i) * w, one.attributes.uv.getY(i) * h);
  return one;
};
