import * as THREE from 'three';
import { FURNITURE, MIRROR, ROOM } from '../../../room/plan.js';
import { loose } from './loose.js';
import { block, flat, merge, sheet, sphere, turned } from './shapes.js';

/**
 * What stands in the room, in the shapes one sees from another place: right in size, colour and stuff, and light to draw. A place brings the real ones for its own
 * (`without: ['desk', …]`): the names here are what it can take out. Measures: src/room/plan.js; colours: src/room/.
 */
const { floorY } = ROOM;
const between = ([a, b]) => (a + b) / 2;
const of = ({ x, z }) => [x[1] - x[0], z[1] - z[0], between(x), between(z)];

const PARTS = {
  /** A table of oiled boards on two sides, with drawers. */
  *desk(kit, group) {
    const [w, d, x, z] = of(FURNITURE.desk);
    const front = FURNITURE.desk.z[1];
    const top = kit.make('planks', { edges: true, age: [0.55, 0.22, 0.5, 0], under: '#c39a6b', tint: [0.34, 0.185, 0.085] });
    kit.put(block([w, 4, d], 0.55, { parts: 4 }), top, { parent: group, at: [x, -2, z], still: { shape: new THREE.BoxGeometry(w, 4, d) }, name: 'desk-top' });
    yield;
    const side = kit.make('wood', { colour: '#7d5237', edges: true });
    const legs = -4 - floorY;
    const right = FURNITURE.desk.x[1];
    const boxes = [
      ...[-w / 2 + 2, w / 2 - 2].map((a) => [[3, legs, d - 6], [a, floorY + legs / 2, z - 2]]),
      [[w - 6, 34, 2], [0, -21, FURNITURE.desk.z[0] + 5]], [[35, 52, d - 14], [right - 21, -30, z - 1]],
    ];
    kit.put(merge(boxes.map(([size, at]) => [block(size, 0.4, { parts: 2 }), { at }])), side, { parent: group, still: { shape: merge(boxes.map(([size, at]) => [new THREE.BoxGeometry(...size), { at }])) }, name: 'desk-legs' });
    kit.put(merge([[-13, 14], [-29, 14], [-46, 17]].map(([y, h]) => [block([33, h, 1.6], 0.35, { parts: 2 }), { at: [right - 21, y, front - 6.6] }])), kit.make('wood', { colour: '#94674a', edges: true }), { parent: group, name: 'drawers' });
    kit.put(merge([-13, -29, -46].map((y) => [turned([[0, 0], [0.8, 0], [0.7, 1.2, 0.2], [1.4, 1.9, 0.4], [1.3, 2.6, 0.4], [0, 2.8]], { sides: 24 }), { at: [right - 21, y, front - 5.8], turn: [90, 0, 0] }])), kit.make('brass'), { parent: group, name: 'knobs' });
  },
  /** On the desk wall and the desk, behind: a shelf, a board of cork, books: shapes only. The place `desk` brings its own. */
  *deskWall(kit, group) {
    const wood = kit.make('wood', { colour: '#8a6040', edges: true });
    const z = ROOM.minZ;
    kit.put(block([64, 2, 9], 0.3), wood, { parent: group, at: [-85, 22, z + 4.5], still: { shape: new THREE.BoxGeometry(64, 2, 9) } });
    const cloth = ['#8c3f4b', '#c08a3a', '#3f6b8f', '#5d8a58', '#7a5a92', '#b9b2bd', '#a4513a'];
    [[3, 15], [2.6, 13], [3.4, 16], [2.4, 12], [3, 15], [2.8, 14], [3.2, 16]].reduce((u, [w, h], i) => {
      kit.put(block([w, h, 7], 0.25, { parts: 2 }), kit.make('cardboard', { colour: cloth[i], age: [0.5, 0.2, 0.4, 0], edges: true, under: '#cbb99a' }), { parent: group, at: [-33 - (u + w / 2), 23 + h / 2, z + 4.2] });
      return u + w + 0.15;
    }, 24);
    kit.put(block([16, 10, 8], 0.2), kit.make('cardboard'), { parent: group, at: [-95, 28, z + 4.6] });
    yield;
    kit.put(block([40, 30, 1.2], 0.3), wood, { parent: group, at: [66, 28, z + 0.6] });
    kit.put(flat([37, 27]), kit.make('cardboard', { colour: '#a87c50' }), { parent: group, at: [66, 28, z + 1.25] });
    const paper = (w, h, colour, at, tilt) => kit.put(sheet([w, h], [6, 6], 0.03, (u, v) => [u, -v, 0.10 + 0.35 * Math.max(0, -v / h) ** 2 * (1 + u / w)]), kit.make('paper', { colour }), { parent: group, at, turn: [0, 0, tilt] });
    for (const [x, y, w, h, c, t] of [[54, 33, 8, 9, '#e8dfc6', 4], [65, 24, 8, 8, '#e9c95a', -5], [54, 21, 7, 6, '#d88a9a', -3], [77, 21, 9, 7, '#9cc3cf', 5], [76, 32, 13, 10.4, '#4a6a80', 2]]) paper(w, h, c, [x, y, z + 1.3], t);
    paper(26, 36.4, '#3a3d6c', [24, 46, z + 0.1], -1.5);
    for (const [x, w, h, c, t] of [[-33, 9, 7, '#d9cfae', 5], [30, 7, 9, '#c3b9d2', -4]]) paper(w, h, c, [x, 14, z + 0.1], t);
  },
  *bed(kit, group) {
    const { x: [x0, x1], z: [z0, z1], top } = FURNITURE.bed;
    const [w, , x] = of(FURNITURE.bed);
    const wood = kit.make('wood', { colour: '#7d5a44', edges: true });
    const legs = [[[w, 34, 3.4], [x, floorY + 26, z0 + 1.7]], [[w, 62, 3.4], [x, floorY + 38, z1 - 1.7]], ...[x0 + 1.5, x1 - 1.5].map((a) => [[2.4, 16, z1 - z0 - 6], [a, floorY + 27, (z0 + z1) / 2]])];
    kit.put(merge(legs.map(([size, at]) => [block(size, 0.8, { parts: 3 }), { at }])), wood, { parent: group, still: { shape: merge(legs.map(([size, at]) => [new THREE.BoxGeometry(...size), { at }])) } });
    yield;
    const deep = z1 - z0 - 8;
    kit.put(block([w - 5, 20, deep], 4), kit.make('cotton', { colour: '#c6bdc8' }), { parent: group, at: [x, top - 11.5, (z0 + z1) / 2], still: { shape: new THREE.BoxGeometry(w - 5, 20, deep) } });
    // The quilt, patches with a fill between two cloths; its side hangs down.
    const quilt = kit.make('cotton', {
      colour: '#7f8fb8', fuzz: 0.4, tint: [0.2, 0.26, 0.42], own: 'vec3 patchTone(ivec2 c) { int k = (c.x + 2 * c.y) & 3; return k == 0 ? hex(0x7288ad) : k == 1 ? hex(0x8d9dbd) : k == 2 ? hex(0x7f8fb8) : hex(0x94a5b9); }',
      surface: 'vec2 q = at.cm / 18.0; ivec2 c = ivec2(floor(q)); vec2 f = abs(fract(q) - 0.5); s.tint *= patchTone(c) / uColour * (1.0 - 0.45 * smoothstep(0.47, 0.5, max(f.x, f.y)));',
    });
    const [long, over] = [132, 14];
    kit.put(sheet([w + 2 * over - 8, long], [48, 56], 1.2, (u, v) => {
      const edge = Math.max(0, Math.abs(u) - (w / 2 - 3));
      const drop = Math.min(edge, over);
      const up = 0.9 * Math.sin(v * 0.13 + u * 0.05) + 0.7 * Math.sin(u * 0.21 - v * 0.04);
      return [Math.sign(u) * (Math.min(Math.abs(u), w / 2 - 3) + 2.5 * Math.sin(Math.min(1, edge / 4) * 1.57)), 0.4 + up * (edge ? 0.3 : 1) - (edge > 2 ? drop - 1 : (edge * edge) / 6), v];
    }, { lies: true, puff: loose.cm > 0.08 ? null : (u, v) => 0.55 * Math.abs(Math.sin((u * Math.PI) / 18) * Math.sin((v * Math.PI) / 18)) ** 0.5 }), quilt, { parent: group, at: [x, top - 0.6, z0 + 5 + long / 2], still: { shape: new THREE.BoxGeometry(w + 2, 2, long).translate(0, -1, 0) } });
    yield;
    kit.put(sphere(1, 48, 28).scale(27, 6.5, 17), kit.make('cotton', { colour: '#d8d0da' }), { parent: group, at: [x - 2, top + 4, z1 - 26], still: { shape: new THREE.SphereGeometry(1, 8, 5).scale(27, 6.5, 17) } });
  },
  *nightstand(kit, group) {
    const [w, d, x, z] = of(FURNITURE.nightstand);
    const { top } = FURNITURE.nightstand;
    const h = top - floorY;
    const paint = kit.make('paint', { colour: '#cfd3d4', edges: true });
    kit.put(block([w, h, d], 0.7), paint, { parent: group, at: [x, floorY + h / 2, z], still: { shape: new THREE.BoxGeometry(w, h, d) } });
    kit.put(merge([[14, top - 11], [24, top - 33]].map(([s, y]) => [block([w - 5, s, 1.6], 0.35), { at: [x, y, FURNITURE.nightstand.z[0] - 0.4] }])), kit.make('paint', { colour: '#b3babd', edges: true }), { parent: group });
    kit.put(merge([top - 11, top - 33].map((y) => [block([8, 1.2, 1.6], 0.5), { at: [x, y, FURNITURE.nightstand.z[0] - 1.9] }])), kit.make('steel'), { parent: group });
    yield;
  },
  *wardrobe(kit, group) {
    const { x: [x0, x1], z: [z0, z1], top } = FURNITURE.wardrobe;
    const [w, d, x, z] = of(FURNITURE.wardrobe);
    const h = top - floorY;
    const y = floorY + h / 2;
    const wood = kit.make('wood', { colour: '#7d6652', edges: true });
    const boxes = [[[2, h, d], [x0 + 1, y, z]], [[2, h, d], [x1 - 1, y, z]], [[2, h, d - 2], [x, y, z + 1]], [[w, 2, d], [x, top - 1, z]], [[w, 5, d], [x, floorY + 2.5, z]], [[w - 4, h - 7, 1], [x, y + 1, z1 - 0.8]], [[w / 2 - 1, h - 9, 2], [x + w / 4, y + 1.5, z0 - 1]]];
    kit.put(merge(boxes.map(([size, at]) => [block(size, 0.4, { parts: 2 }), { at }])), wood, { parent: group, still: { shape: merge(boxes.map(([size, at]) => [new THREE.BoxGeometry(...size), { at }])) } });
    yield;
    // Clothes in covers of one size: what he wears is not for us to see.
    const cover = kit.make('cotton', { colour: '#8f8a78' });
    kit.put(merge([6.4, 14, 20.8, 28.6, 35].map((u, i) => [block([5.4, 80, 38], 2.2, { parts: 3, seams: [1, 6, 4] }), { at: [x0 + u, 16, z - 3], turn: [0, 0, [1, -1, 0, 1, -1][i]] }])), cover, { parent: group, still: { shape: new THREE.BoxGeometry(34, 80, 38).translate(x0 + 21, 16, z - 3) } });
    kit.put(block([44, 20, 34], 0.3), kit.make('cardboard'), { parent: group, at: [x - 8, top + 10, z0 + 26], turn: [0, 6, 0], still: { shape: new THREE.BoxGeometry(44, 20, 34) } });
  },
  /** The leaf that is folded back, and its glass: a bank of fog where somebody would stand (src/room/glass.js). From another place only grey glass. */
  *mirror(kit, group) {
    const [x, y, z] = MIRROR.at;
    const [low, high] = MIRROR.y;
    kit.put(block([MIRROR.leaf, high - low + 14, 2.4], 0.4), kit.make('wood', { colour: '#7d6652', edges: true }), { parent: group, at: [x, y + (low + high) / 2, z + 1.4], still: { shape: new THREE.BoxGeometry(MIRROR.leaf, high - low + 14, 2) } });
    kit.put(flat([MIRROR.width, high - low]), kit.make('enamel', { colour: '#6f6d78', coat: 0.8, coatRough: 0.45, rough: [1, 0.35], age: [0, 0.2, 0.4, 0] }), { parent: group, at: [x, y + (low + high) / 2, z - 0.06], turn: [0, 180, 0] });
    yield;
  },
  *trunk(kit, group) {
    const [w, d, x, z] = of(FURNITURE.trunk);
    const { top } = FURNITURE.trunk;
    const h = top - floorY;
    kit.put(block([w, h, d], 1.1, { parts: 4 }), kit.make('leather', { colour: '#6b4632', edges: true }), { parent: group, at: [x, floorY + h / 2, z], still: { shape: new THREE.BoxGeometry(w, h, d) } });
    kit.put(merge([-22, 22].flatMap((a) => [[block([4, h + 0.6, d + 0.6], 0.3), { at: [x + a, floorY + h / 2, z] }]])), kit.make('leather', { colour: '#4a2f22', edges: true }), { parent: group });
    yield;
  },
  *rug(kit, group) {
    const [w, d, x, z] = of(FURNITURE.rug);
    const wool = kit.make('wool', {
      colour: '#7a3d4a', tint: [0.2, 0.07, 0.075], own: 'uniform vec2 uRug;',
      uniforms: { uRug: { value: [w, d] } }, surface: `
        vec2 e = min(at.cm, uRug - at.cm); float m = min(e.x, e.y);
        vec3 c = m < 2.0 ? hex(0x8c4650) : m < 4.0 ? hex(0xc08a3a) : hex(0x7a3d4a);
        vec2 q = abs(mod(at.cm, 14.0) - 7.0); float l = q.x + q.y * 0.7;
        if (m > 6.0) c = l < 1.6 ? hex(0xc9b98f) : l < 3.2 ? hex(0xc08a3a) : c;
        s.tint = c * tint.rgb * (0.75 + 0.5 * at.cloud.r);`,
    });
    kit.put(block([w, FURNITURE.rug.top - floorY - 0.02, d], 0.28, { parts: 2 }), kit.make('wool', { colour: '#5f2f3b' }), { parent: group, at: [x, (FURNITURE.rug.top + floorY) / 2, z], still: { shape: new THREE.BoxGeometry(w, 0.6, d), tint: [0.2, 0.07, 0.075] } });
    kit.put(flat([w - 0.5, d - 0.5]), wool, { parent: group, at: [x, FURNITURE.rug.top, z], turn: [-90, 0, 0] });
    yield;
  },
  *telly(kit, group) {
    const { x: [x0], z: [z0, z1] } = FURNITURE.smalltv;
    const set = kit.group(group, [x0 + 9, floorY, (z0 + z1) / 2], -90);
    kit.put(merge([[block([31, 1.4, 18], 0.2), { at: [0, 0.7, 0] }], [block([31, 1.4, 18], 0.2), { at: [0, 9.4, 0] }], ...[-14.8, 14.8].map((a) => [block([1.4, 7.6, 18], 0.2), { at: [a, 5, 0] }])]), kit.make('wood', { colour: '#9a7146', edges: true }), { parent: set, still: { shape: new THREE.BoxGeometry(31, 10, 18).translate(0, 5, 0) } });
    kit.put(merge([[block([28, 19.5, 11], 1.4, { parts: 4 }), { at: [0, 20, 3] }], [block([19, 14, 8], 1.8, { parts: 3 }), { at: [0, 19.5, -6] }]]), kit.make('plastic', { colour: '#6c6470' }), { parent: set, still: { shape: new THREE.BoxGeometry(28, 19.5, 17).translate(0, 20, 0) } });
    kit.put(sphere(40, ...(loose.cm > 0.04 ? [14, 3] : [32, 20]), 0, Math.PI * 2, 0, 0.32).rotateX(Math.PI / 2).scale(0.76, 0.57, 0.12), kit.make('glaze', { colour: '#2a2d2a', rough: [0.6, 0] }), { parent: set, at: [-3.4, 20.2, 4.4] });
    yield;
  },
};
/** Of what is not in FURNITURE under its own name: about where it is. */
const WHERE = { deskWall: { x: [-117, 86], y: [14, 60], z: [ROOM.minZ, ROOM.minZ + 9] }, mirror: MIRROR.at, telly: FURNITURE.smalltv };
export const STANDS = Object.keys(PARTS);

/** A generator, a step a part. */
export function* createStands(kit, without = []) {
  for (const [name, build] of Object.entries(PARTS)) {
    if (without.includes(name)) continue;
    const group = kit.group();
    group.name = name;
    kit.off(WHERE[name] ?? FURNITURE[name]);
    yield* build(kit, group);
    yield;
  }
}
