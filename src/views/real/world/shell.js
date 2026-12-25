import * as THREE from 'three';
import { DOOR, FURNITURE, ROOM, WALLS, WINDOW } from '../../../room/plan.js';
import { SILL } from '../../../room/sillPlan.js';
import { loose } from './loose.js';
import { block, capsule, flat, merge, pipe, sheet, sphere, strip, turned } from './shapes.js';

/**
 * The walls, the floor, the ceiling, the window, the door and the radiator, by the plan of src/room/plan.js and in the colours of src/room/shell.js and door.js: the same
 * room, but as it is (docs/REALROOM.md part 4). Every part is a group with a name; a place may bring its own instead (`without`).
 */
const { minX, maxX, minZ, maxZ, floorY, topY } = ROOM;
const PAPERS = {
  desk: ['#8f8cb0', '#7b779d', '#b3abc9'],
  window: ['#7f7ab0', '#6d689b', '#9f99c6'],
  door: ['#a08bab', '#8c7898', '#bda9c4'],
  bed: ['#8a83ae', '#77709b', '#aba3c6'],
};
const SKIRTING = 9;

const onWall = (kit, name) => kit.group(kit.root, WALLS[name].at, WALLS[name].turn);
/** What it builds next is on that wall, from x to x of its frame, about so high. */
const offWall = (kit, name, from, to, y) => {
  const [at, turn] = [new THREE.Vector3(...WALLS[name].at), THREE.MathUtils.degToRad(WALLS[name].turn)];
  const [a, b] = [from, to].map((x) => new THREE.Vector3(x, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn).add(at));
  kit.off({ x: [Math.min(a.x, b.x), Math.max(a.x, b.x)], y: [y, y], z: [Math.min(a.z, b.z), Math.max(a.z, b.z)] });
};
const linear = (hex) => new THREE.Color(hex);

/** The paper of one wall: stripes that faded, seams where one roll meets the next, grey where hands and chairs came. */
function paper(kit, name) {
  const [base, stripe, mark] = PAPERS[name].map(linear);
  const mean = base.clone().multiplyScalar(0.5).add(stripe.clone().multiplyScalar(0.4)).multiplyScalar(0.92);
  return kit.make('wallpaper', {
    tint: mean.toArray(), own: 'uniform vec3 uStripe, uMark;', uniforms: { uStripe: { value: stripe }, uMark: { value: mark } }, colour: '#' + base.getHexString(),
    surface: `
      s.tint = mix(mix(uColour, uStripe, tint.r), uMark, tint.g) * tint.b * (0.92 + 0.16 * at.cloud.g);
      // A roll is 54 cm wide. Where two meet, the edge has lifted a hair's breadth, and is yellow with old glue.
      float roll = abs(mod(at.cm.x + 1.6, 54.0) - 27.0);
      float seam = smoothstep(26.90, 26.97, roll), lift = smoothstep(26.2, 26.9, roll) * smoothstep(0.35, 0.7, at.fine.g);
      s.tint *= 1.0 - 0.35 * seam - 0.10 * lift;
      s.tint = mix(s.tint, s.tint * vec3(1.05, 0.93, 0.72), 0.5 * lift);
      tilt.x += 0.5 * lift * sign(mod(at.cm.x + 1.6, 54.0) - 27.0) * -0.35;
      // Damp came up from the skirting once; higher up, smoke and dust under the ceiling.
      float low = 1.0 - smoothstep(4.0, 34.0 + 30.0 * at.cloud.b, at.cm.y);
      s.tint *= mix(vec3(1.0), vec3(0.82, 0.76, 0.66), low * 0.7);
      s.tint *= 1.0 - 0.18 * smoothstep(195.0, 240.0, at.cm.y + 22.0 * at.cloud.a);
      s.rough = min(1.0, s.rough + 0.06);`,
  });
}

/** A wall with an opening: pieces beside, over and under it. hole: { x, y } in the wall's frame. */
function wall(kit, group, name, material, hole) {
  const { from, to } = WALLS[name];
  const pieces = hole ? [[from, hole.x[0], floorY, topY], [hole.x[1], to, floorY, topY], [...hole.x, floorY, hole.y[0]], [...hole.x, hole.y[1], topY]].filter(([a, b, c, d]) => b > a && d > c) : [[from, to, floorY, topY]];
  kit.put(merge(pieces.map(([a, b, c, d]) => [flat([b - a, d - c], { from: [a - from, c - floorY] }), { at: [(a + b) / 2, (c + d) / 2, 0] }])), material, { parent: group, still: true, name: `wall-${name}` });
}

function skirting(kit, group, name, material, gap) {
  const { from, to } = WALLS[name];
  const profile = [[0, 0], [1.6, 0, 0.1], [1.6, 6.4, 0.25], [1.25, 7.0, 0.35], [1.2, 7.7, 0.3], [0.75, 8.6, 0.4], [0.5, SKIRTING, 0.15], [0, SKIRTING]];
  for (const [a, b] of gap ? [[from, gap[0]], [gap[1], to]] : [[from, to]]) kit.put(strip(profile, b - a), material, { parent: group, at: [(a + b) / 2, floorY, 0], still: { shape: new THREE.BoxGeometry(b - a, SKIRTING, 1.4).translate(0, SKIRTING / 2, 0.7) }, name: 'skirting' });
}

/** The window: two sashes that open, their old paint, thin glass with putty round it, a brass handle, the board, and the curtains. */
function* windowPlace(kit, group) {
  const { x: [x0, x1], y: [y0, y1], deep } = WINDOW;
  offWall(kit, 'window', x0, x1, y0);
  const [w, h, x, y] = [x1 - x0, y1 - y0, (x0 + x1) / 2, (y0 + y1) / 2];
  const white = kit.make('paint', { colour: '#e2dbe2', edges: true, age: [0.7, 0.3, 0.45, 0.25] });
  const reveal = kit.make('plaster', { colour: '#a8a0b4' });
  const at = -deep + 3;
  const box = (size, where) => new THREE.BoxGeometry(...size).translate(...where);
  // The opening: plaster, seen from inside.
  const sides = [[flat([deep, h]), { at: [x0, y, -deep / 2], turn: [0, 90, 0] }], [flat([deep, h]), { at: [x1, y, -deep / 2], turn: [0, -90, 0] }], [flat([w, deep]), { at: [x, y1, -deep / 2], turn: [90, 0, 0] }]];
  kit.put(merge(sides), reveal, { parent: group, still: true, name: 'reveal' });
  // The wall is thick: only for the shadows, so that no sun creeps in behind the plaster.
  const mass = kit.put(merge([[[60, 230, 15], [x0 - 30, 48, -10]], [[60, 230, 15], [x1 + 30, 48, -10]], [[w + 4, 60, 15], [x, y0 - 30.2, -10]], [[w + 4, 50, 15], [x, y1 + 25, -10]]].map(([size, where]) => [new THREE.BoxGeometry(...size), { at: where }])), reveal, { parent: group, seen: false, name: 'wall-mass' });
  mass.layers.disable(0);
  yield;
  const edge = 0.35;
  const bars = [
    ...[x0 + 2, x - 2.2, x + 2.2, x1 - 2].map((a) => [[4, h - 0.4, 3], [a, y, at]]),
    ...[y0 + 2, y1 - 2].map((level) => [[w - 0.4, 4, 2.9], [x, level, at]]),
    [[w / 2 - 6, 2, 2], [x - w / 4 + 0.2, y0 + h * 0.68, at]], [[w / 2 - 6, 2, 2], [x + w / 4 - 0.2, y0 + h * 0.68, at]],
    [[2.6, h - 1, 1], [x, y, at + 1.9]],
  ];
  kit.put(merge(bars.map(([size, where]) => [block(size, edge, { parts: 2 }), { at: where }])), white, {
    parent: group, name: 'sashes', still: { shape: merge(bars.map(([size, where]) => [box(size, where)])) },
  });
  const brass = kit.make('brass');
  kit.put(merge([[block([1.5, 9, 0.5], 0.2), { at: [x, y0 + 42, at + 2.6] }], [block([1.1, 10, 1], 0.45), { at: [x, y0 + 38.4, at + 4.4], turn: [0, 0, 2] }], [turned([[0, 0], [0.6, 0, 0.1], [0.5, 1.6, 0.2], [0, 1.7]], { sides: 20 }), { at: [x, y0 + 42.4, at + 2.7], turn: [90, 0, 0] }]]), brass, { parent: group, name: 'window-handle' });
  yield;
  // The panes: old glass that swims a little, dusty in its corners.
  const glass = kit.make('glass', { bump: 0.5, rough: [0.15, 0.02], age: [0, 0.4, 0.5, 0] });
  for (const side of [-1, 1]) kit.put(flat([w / 2 - 5, h - 6]), glass, { parent: group, at: [x + side * (w / 4 - 0.1), y, at], casts: false, seen: false, order: 3, still: { shuts: false }, name: 'pane' });
  // The board: thick, painted often, its front edge worn to the wood by elbows.
  const board = [x1 - x0 + 12, 3, SILL.out + deep - 2];
  kit.put(block(board, 0.9, { parts: 4 }), white, { parent: group, at: [x, y0 - 1.5, SILL.out - board[2] / 2], still: { shape: new THREE.BoxGeometry(...board) }, name: 'sill' });
  yield;
  // The curtains on their rail: cloth gathered in folds that are never the same, light coming through.
  const cloth = kit.make('curtain', { side: THREE.DoubleSide });
  for (const [middle, width, count, seed] of [[x0 - 36, 26, 5, 3], [x1 + 12, 15, 3, 8]]) {
    const curtain = sheet([width, 126], [count * 14, kit.level.dense > 0.5 ? 40 : 16], 0.12, (u, v) => {
      const down = (v + 63) / 126;
      const t = (u / width + 0.5) * count;
      const wide = 1 + 0.10 * down + 0.05 * Math.sin(down * 5 + seed);
      const phase = t * 2 * Math.PI + 0.5 * Math.sin(t * 1.7 + seed) + 0.35 * Math.sin(down * 4 + t + seed) * down;
      const deep_ = (1.5 + 1.5 * down) * (0.8 + 0.35 * Math.sin(t * 2.3 + seed * 1.3));
      return [u * wide + 0.8 * Math.sin(2 * phase) * down, -v - 1.2 * down * Math.abs(Math.sin(t * 1.1 + seed)) * 0.6, deep_ * Math.sin(phase)];
    });
    kit.put(curtain, cloth, { parent: group, at: [middle, y1 + 8 - 63, 8.5], still: { shape: new THREE.BoxGeometry(width, 126, 3) }, name: 'curtain' });
    yield;
  }
  const rod = kit.make('wood', { colour: '#6b452f' });
  const long = x1 + 18 - (x0 - 50);
  kit.put(merge([[turned([[0, 0], [0.8, 0], [0.8, long], [0, long]], { sides: 20 }), { at: [x0 - 50, y1 + 9.4, 8.5], turn: [0, 0, -90] }], ...[x0 - 50, x1 + 18].map((a) => [sphere(1.5, 20, 14), { at: [a, y1 + 9.4, 8.5] }]), ...[x0 - 44, x1 + 3].map((a) => [block([1.4, 1.4, 9], 0.3), { at: [a, y1 + 9.4, 4.4] }])]), rod, { parent: group, name: 'rail' });
}

/** The door, shut: a leaf with four panels that lie deeper, painted many times, sawn off below; its frame; the hallway's light in the gap. */
function* door(kit, group) {
  const { width: W, height: H, gap: GAP, x: X } = DOOR;
  const at = [X, floorY, 0];
  offWall(kit, 'door', X - W / 2, X + W / 2, 0);
  const paint = kit.make('paint', { colour: '#adc0c4', edges: true, age: [0.72, 0.25, 0.75, 0.1], under: '#8f7352' });
  const inset = kit.make('paint', { colour: '#9db2b8', edges: true, age: [0.4, 0.2, 0.6, 0.1], under: '#8f7352' });
  const frame = kit.make('paint', { colour: '#4a3f58', edges: true, age: [0.8, 0.4, 0.6, 0], under: '#7d6248' });
  const profile = [[0, 0], [1.0, 0, 0.1], [1.4, 1.2, 0.5], [1.5, 3.4, 0.4], [1.1, 4.2, 0.3], [1.15, 5, 0.15], [0, 5]];
  const jamb = H + 5;
  kit.put(merge([
    [strip(profile, jamb), { at: [W / 2, H / 2 + 2.5, 0], turn: [0, 0, 90], size: [1, -1, 1] }], [strip(profile, jamb), { at: [-W / 2, H / 2 + 2.5, 0], turn: [0, 0, 90] }], [strip(profile, W + 10), { at: [0, H, 0] }],
  ]), kit.make('paint', { colour: '#4a3f58', edges: true, side: THREE.DoubleSide, age: [0.8, 0.4, 0.6, 0], under: '#7d6248' }), { parent: group, at, still: true, name: 'door-frame' });
  yield;
  // The leaf: stiles and rails round four panels.
  const leaf = H - 1 - GAP;
  const [low, mid, high] = [[GAP + 12, GAP + 74], [0, 0], [118, 190]];
  const rows = [low, high];
  const pieces = [];
  const xs = [-W / 2 + 0.3, -28, -5, 5, 28, W / 2 - 0.3];
  for (const k of [0, 2, 4]) pieces.push([[xs[k + 1] - xs[k], leaf, 3.6], [(xs[k] + xs[k + 1]) / 2, GAP + leaf / 2, 0.6]]);
  for (const [a, b] of [[GAP, rows[0][0]], [rows[0][1], rows[1][0]], [rows[1][1], GAP + leaf]]) for (const side of [-1, 1]) pieces.push([[23, b - a, 3.58], [side * 16.5, (a + b) / 2, 0.6]]);
  const leaf_ = kit.group(group, at);
  leaf_.name = 'door-leaf';
  kit.put(merge(pieces.map(([size, where]) => [block(size, 0.18, { parts: 2 }), { at: where }])), paint, { parent: leaf_, still: { shape: new THREE.BoxGeometry(W, leaf, 3).translate(0, GAP + leaf / 2, 0.6) }, name: 'leaf' });
  kit.put(merge(rows.flatMap(([a, b]) => [-1, 1].flatMap((side) => [
    [flat([23, b - a]), { at: [side * 16.5, (a + b) / 2, 0.9] }],
    // A raised field with a slope round it.
    [block([17.5, b - a - 5.5, 1.1], 0.5, { parts: 2 }), { at: [side * 16.5, (a + b) / 2, 1.05] }],
  ]))), inset, { parent: leaf_, still: { shuts: false }, name: 'panels' });
  yield;
  // Its lower edge: the saw went askew, and the bare wood shows.
  const bare = kit.make('wood', { colour: '#a8794e', coat: 0, rough: [1, 0.3] });
  kit.put(block([W - 0.6, 0.7, 3.62], 0.06, { parts: 1 }), bare, { parent: leaf_, at: [0, GAP + 0.25, 0.6], turn: [0, 0, 0.35], name: 'saw-cut' });
  const brass = kit.make('brass');
  const plate = [block([5, 13, 0.5], 0.2), { at: [-31.5, 99, 2.6] }];
  const knob = [turned([[0, 0], [1.1, 0], [0.95, 1.6, 0.4], [1.3, 2.6, 0.5], [2.6, 3.4, 0.9], [2.7, 4.8, 0.9], [1.5, 5.9, 0.7], [0, 6.0]], { sides: 40 }), { at: [-31.5, 101, 2.8], turn: [90, 0, 0] }];
  kit.put(merge([plate, knob, [turned([[0, 0], [0.55, 0, 0.1], [0.5, 0.3, 0.1], [0, 0.35]], { sides: 20 }), { at: [-31.5, 95.4, 2.75], turn: [90, 0, 0] }]]), brass, { parent: leaf_, still: { shuts: false }, name: 'door-knob' });
  // Hinges on the other side.
  kit.put(merge([24, 176].map((h) => [turned([[0, 0], [0.55, 0, 0.1], [0.55, 9, 0.1], [0, 9]], { sides: 16 }), { at: [W / 2 - 0.2, h, 2.4] }])), kit.make('iron', { colour: '#5a5058', edges: true }), { parent: leaf_, name: 'hinges' });
  yield;
  // Behind the gap: the boards of the hallway in a lamplight that nobody sees the lamp of.
  const lit = kit.make('glow', { colour: '#6a4a2c', rough: [1, 0], glow: [0.42, 0.25, 0.11] });
  kit.put(flat([W, 40]), lit, { parent: group, at: [X, floorY + 0.02, -21], turn: [-90, 0, 0], still: { shuts: false }, casts: false, seen: false, name: 'hallway' });
  kit.put(flat([W, 30]), kit.make('glow', { colour: '#8a6a4a', rough: [1, 0], glow: [0.3, 0.19, 0.09] }), { parent: group, at: [X, floorY + 15, -41], still: { shuts: false }, casts: false, seen: false, name: 'hallway-wall' });
}

/** Cast iron, in ribs of three columns each, painted over and over; its valve. */
function* radiator(kit) {
  const { x: [x0, x1], z: [z0, z1], top } = FURNITURE.radiator;
  const one = kit.group();
  one.name = 'radiator';
  kit.off(FURNITURE.radiator);
  const paint = kit.make('paint', { colour: '#d2ccd4', edges: true, age: [0.55, 0.8, 0.6, 0.35], under: '#5a4338' });
  const [low, high] = [floorY + 9, top - 2.5];
  const ribs = Math.round((z1 - z0) / 6.2);
  const deep = x1 - x0;
  // On a phone: five bars, their ends hidden in the two that lie across.
  const bar = (r, long, ...more) => (loose.cm > 0.04 ? new THREE.CylinderGeometry(r, r, long, 6, 1, true) : capsule(r, long, ...more));
  const rib = merge([
    ...[-1, 0, 1].map((k) => [bar(1.15, high - low, 6, 14), { at: [k * 2.9, (low + high) / 2, 0], size: [1, 1, 1.35] }]),
    ...[low, high].map((h) => [capsule(1.9, deep - 4.4, 8, 14).rotateZ(Math.PI / 2), { at: [0, h, 0], size: [1, 1, 1.42] }]),
  ]);
  const many = new THREE.InstancedMesh(rib, paint, ribs);
  for (let i = 0; i < ribs; i++) many.setMatrixAt(i, new THREE.Matrix4().makeTranslation((x0 + x1) / 2, 0, z0 + ((i + 0.5) * (z1 - z0)) / ribs));
  many.name = 'ribs';
  many.frustumCulled = false;
  many.layers.enable(1);
  many.layers.enable(2);
  one.add(many);
  // For the rays: one block.
  const solid = kit.put(new THREE.BoxGeometry(deep, top - floorY - 8, z1 - z0).translate((x0 + x1) / 2, (top + floorY) / 2 + 3, (z0 + z1) / 2), paint, { parent: one, still: true, casts: false, seen: false });
  solid.layers.disable(0);
  yield;
  const iron = kit.make('paint', { colour: '#c4bec6', edges: true, age: [0.8, 0.8, 0.8, 0.3], under: '#6d4a38' });
  const [x, z] = [(x0 + x1) / 2, z0 - 3.2];
  kit.put(merge([
    [pipe([[x, floorY, z], [x, floorY + 6, z], [x, floorY + 8.6, z + 0.8], [x, floorY + 9, z + 3.4]], 1, { sides: 16, steps: 24 })],
    [turned([[0, 0], [1.7, 0, 0.2], [1.7, 2.2, 0.3], [0, 2.3]], { sides: 6 }), { at: [x, floorY + 5, z] }],
    ...[z0 + 4, z1 - 4].map((a) => [block([6, 8, 2], 0.6), { at: [x, floorY + 4, a] }]),
  ]), iron, { parent: one, name: 'valve' });
  kit.put(turned([[0, 0], [1.9, 0, 0.3], [2.1, 1.4, 0.4], [1.5, 3.4, 0.5], [0, 3.6]], { sides: 12 }), kit.make('plastic', { colour: '#4a4450' }), { parent: one, at: [x + 1, floorY + 9.6, z], turn: [0, 0, -60], name: 'tap' });
}

/** A generator, a step a part. */
export function* createShell(kit, without = []) {
  const [w, d, x, z] = [maxX - minX, maxZ - minZ, (minX + maxX) / 2, (minZ + maxZ) / 2];
  const boards = kit.make('boards', { tint: [0.115, 0.082, 0.066] });
  kit.put(flat([w, d]), boards, { at: [x, floorY, z], turn: [-90, 0, 0], still: true, name: 'floor' });
  const ceiling = kit.make('plaster', { colour: '#8a8398', age: [0, 0, 0.6, 0.25] });
  kit.put(flat([w, d]), ceiling, { at: [x, topY, z], turn: [90, 0, 0], still: true, name: 'ceiling' });
  yield;
  const skirt = kit.make('paint', { colour: '#3f3a55', edges: true, age: [0.75, 0.7, 0.6, 0], under: '#7d6248' });
  const half = DOOR.width / 2;
  for (const [name, hole, gap] of [['desk'], ['window', WINDOW], ['door', { x: [DOOR.x - half, DOOR.x + half], y: [floorY, floorY + DOOR.height] }, [DOOR.x - half - 5, DOOR.x + half + 5]], ['bed']]) {
    const group = onWall(kit, name);
    group.name = name;
    wall(kit, group, name, paper(kit, name), hole);
    skirting(kit, group, name, skirt, gap);
    yield;
    if (name === 'window' && !without.includes('window')) yield* windowPlace(kit, group);
    if (name === 'door' && !without.includes('door')) yield* door(kit, group);
  }
  // Where two walls meet: a strip of dark wood.
  const trim = kit.make('paint', { colour: '#4a3f58', edges: true, age: [0.6, 0.4, 0.5, 0], under: '#7d6248' });
  kit.put(merge([[minX, minZ], [maxX, minZ], [minX, maxZ], [maxX, maxZ]].map(([a, b]) => [block([2.4, topY - floorY, 2.4], 0.7, { parts: 3 }), { at: [a - Math.sign(a) * 0.5, (topY + floorY) / 2, b + (b < 0 ? 0.5 : -0.5)] }])), trim, { still: { shuts: false }, name: 'corners' });
  yield;
  if (!without.includes('radiator')) yield* radiator(kit);
}
