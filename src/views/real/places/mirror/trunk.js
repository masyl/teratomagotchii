import * as THREE from 'three';
import { block, cut, flat, merge, pipe, turned } from '../../world/shapes.js';
import { chance } from '../../world/soft.js';
import { fine } from './fine.js';
import { VENEER } from './veneer.js';

/**
 * The old travelling trunk whose lid is the table of the place: canvas glued on boards and painted over, more than once; two slats of ash across it, a border of
 * vulcanised fibre with a row of tacks, corners of pressed brass. Its measures: src/room/plan.js and src/room/wardrobe.js; the lid is y = 0.
 */
export const LID = [71, 45];
const [W, D] = LID;
const H = 26;
/** Slats across the lid, from its middle; and on its front. */
const SLATS = [-24, 24];

/** The paint of the lid, all of it: 72 × 48 cm, what happened to it included. */
const TILE = {
  name: 'mirror-lid', cm: [72, 48], px: [2048, 1024],
  glsl: /* glsl */ `
float ringOf(vec2 p, vec2 c, float r, int seed) {
  vec2 d = p - c; float a = atan(d.y, d.x);
  float l = abs(length(d) - r + 0.05 * bumps(vec2(a * 3.0 + 10.0, 1.0), ivec2(64), seed));
  return smoothstep(0.16, 0.02, l) * smoothstep(-0.25, 0.35, bumps(vec2(a * 1.6 + 8.0, 3.0), ivec2(64), seed + 1) + 0.12);
}
void paint(vec2 p, inout Paint s) {
  vec2 q = p / vec2(72.0, 48.0);
  float slow = rough(q * vec2(6.0, 4.0), ivec2(6, 4), 6, 3);
  float mid = rough(q * vec2(30.0, 20.0), ivec2(30, 20), 5, 5);
  float brush = rough(q * vec2(9.0, 260.0), ivec2(9, 260), 3, 7);
  vec3 c = mix(hex(0x6d7f78), hex(0x5e716c), smoothstep(-0.2, 0.3, slow));
  c = mix(c, hex(0x7f9087), 0.55 * smoothstep(0.05, 0.45, rough(q * vec2(3.0, 5.0), ivec2(3, 5), 4, 9)));
  c *= 1.0 + 0.10 * mid + 0.07 * brush;
  float rough_ = 0.46 + 0.16 * slow + 0.07 * brush, high = 0.004 * brush;
  // An older coat, cream, shows where the last one was rubbed thin; under that the canvas; at the very worst the glue.
  vec2 e2 = min(p, vec2(72.0, 48.0) - p); float e = min(e2.x, e2.y);
  float grit = rough(q * vec2(150.0, 100.0), ivec2(150, 100), 3, 16);
  float rub = rough(q * vec2(7.0, 5.0), ivec2(7, 5), 6, 13) + 0.45 * rough(q * vec2(40.0, 27.0), ivec2(40, 27), 4, 15) + 0.20 * grit;
  float gone = rub - 0.36 + 0.30 * smoothstep(5.0, 0.5, e) + 0.10 * smoothstep(12.0, 0.0, distance(p, vec2(41.0, 9.0)));
  float old = 0.18 * smoothstep(-0.10, 0.06, gone) + 0.82 * smoothstep(0.02, 0.12, gone + 0.05 * brush), cloth = smoothstep(0.08, 0.20, gone + 0.08 * mid + 0.10 * grit);
  c = mix(c, hex(0xa9a37f) * (0.9 + 0.3 * mid), old * 0.85);
  c = mix(c, hex(0x8a7450) * (0.85 + 0.4 * mid), cloth);
  high += -0.008 * old - 0.010 * cloth; rough_ = mix(rough_, 0.85, cloth);
  // Dry paint cracks along the weave, in fields.
  vec2 bent = vec2(bumps(q * 30.0, ivec2(30), 17), bumps(q * 30.0, ivec2(30), 18)) * 0.9 + 0.35 * vec2(bumps(q * 110.0, ivec2(110), 27), bumps(q * 110.0, ivec2(110), 28));
  vec4 k = cells(q * vec2(60.0, 92.0) + bent, ivec2(60, 92), 19, 1.0);
  float crack = 0.30 * smoothstep(0.05, 0.0, k.w) * smoothstep(0.05, 0.30, mid + 0.6 * rough(q * vec2(5.0, 4.0), ivec2(5, 4), 4, 21));
  c *= 1.0 - 0.55 * crack * (1.0 - cloth); high -= 0.012 * crack;
  // What was dragged over it, and what stood on it wet.
  float drag = scratches(q * vec2(10.0, 7.0), ivec2(10, 7), 23, 0.75, 0.25, 1.3, 0.006), fine = scratches(q * vec2(44.0, 30.0), ivec2(44, 30), 25, 0.5, 0.0, 6.28, 0.014);
  c = mix(c, hex(0xb1b39a), 0.60 * drag + 0.22 * fine); high -= 0.010 * drag + 0.002 * fine; rough_ += 0.12 * drag;
  float stand = max(ringOf(p, vec2(17.5, 17.0), 3.6, 31), max(0.7 * ringOf(p, vec2(19.8, 15.3), 3.6, 33), 0.8 * ringOf(p, vec2(48.0, 33.0), 4.1, 35)));
  c = mix(c, hex(0x3c3b31), 0.42 * stand); rough_ -= 0.12 * stand;
  float drip = smoothstep(0.75, 0.55, length((p - vec2(52.6, 29.6)) * vec2(1.0, 1.3)) + 0.25 * bumps(p * 2.0, ivec2(144, 96), 37));
  c = mix(c, hex(0x2c2a2e), 0.7 * drip); rough_ = mix(rough_, 0.3, drip);
  // Where a label was soaked off: a square of paler paint, rags of paper at its corners.
  vec2 l = (p - vec2(12.0, 37.0)); l = vec2(l.x * 0.985 + l.y * 0.17, -l.x * 0.17 + l.y * 0.985); vec2 lb = vec2(5.4, 3.7) - abs(l);
  float label = smoothstep(0.0, 0.06, min(lb.x, lb.y));
  float rag = label * smoothstep(0.05, 0.09, rough(p / vec2(72.0, 48.0) * vec2(24.0, 16.0), ivec2(24, 16), 5, 41) + 0.34 - 0.16 * min(lb.x, lb.y) + 0.06 * l.x);
  c = mix(c, c * 1.16 + 0.02, 0.6 * label);
  float line_ = step(0.55, fract(l.y * 1.35)) * step(0.35, rand(ivec2(floor(l * vec2(3.0, 1.35)) + 60.0), 43).x);
  vec3 paper_ = mix(hex(0xc2b48e), hex(0x8f3f35), step(lb.y, 0.75) * step(0.25, lb.y));
  paper_ = mix(paper_, hex(0x57584f), 0.55 * line_ * step(1.1, lb.y) * step(0.6, lb.x));
  c = mix(c, paper_ * (0.9 + 0.3 * mid), rag); rough_ = mix(rough_, 0.8, rag); high += 0.02 * rag;
  // Dirt gathers along the border and the slats.
  float along = min(e - 1.4, min(abs(abs(p.x - 36.0) - 24.0) - 2.5, 40.0));
  float dirt = smoothstep(1.7, 0.0, along) * (0.55 + 0.9 * (mid + 0.35));
  c = mix(c, hex(0x2b261f), clamp(0.62 * dirt, 0.0, 0.8));
  s.tint = c; s.rough = clamp(rough_, 0.2, 1.0); s.high = high; s.deep = 1.0 - 0.45 * crack - 0.35 * clamp(dirt, 0.0, 1.0); s.other = cloth;
}`,
};

/** A corner of pressed brass, seen from the outside: a plate with three lobes, in x and y from the corner at 0. */
function plate(long) {
  const s = new THREE.Shape().moveTo(0, 0).lineTo(long, 0);
  s.quadraticCurveTo(long + 0.55, 0.95, long - 0.35, 1.75);
  s.bezierCurveTo(long - 1.5, 1.9, long - 1.9, 2.2, 2.75, 2.75);
  s.bezierCurveTo(2.2, long - 1.9, 1.9, long - 1.5, 1.75, long - 0.35);
  s.quadraticCurveTo(0.95, long + 0.55, 0, long);
  return s.closePath();
}

export function* trunk(kit, at) {
  const one = kit.group(kit.root, at);
  one.name = 'trunk';
  const put = (g, m, o = {}) => kit.put(g, m, { parent: one, ...o });
  const n = fine(kit);
  const weave = kit.tiles.get('cotton');
  const canvas = (more) => kit.make('cotton', {
    colour: '#ffffff', fuzz: 0, soft: 0, shine: 0.04, coat: 0.30, coatRough: 0.42, bump: 1.1, age: [0, 0.35, 0.35, 0], drinks: 0.5, tint: [0.15, 0.2, 0.185],
    own: 'uniform sampler2D uWeave;', uniforms: { uWeave: { value: weave.form } }, ...more,
  });
  const threads = 'vec4 th = texture(uWeave, at.cm / 15.0); float bareCloth = at.form.a; tilt += (th.rg * 2.0 - 1.0) * mix(0.34, 0.9, bareCloth); s.tint *= mix(0.86 + 0.16 * th.b, 0.6 + 0.45 * th.b, bareCloth); s.coat *= 1.0 - 0.9 * bareCloth; s.coatRough = clamp(s.rough - 0.05, 0.2, 0.9);';
  put(flat([W - 2.4, D - 2.4], { from: [1.7, 2.7] }).rotateX(-Math.PI / 2), canvas({ tile: TILE, surface: threads }), {
    still: { shape: new THREE.BoxGeometry(W, H, D).translate(0, -H / 2, 0), tint: [0.15, 0.2, 0.185] }, name: 'lid',
  });
  yield;

  const wood = kit.make('wood', { ...VENEER, colour: '#7d5633', under: '#b08a58', scale: 0.8, coat: 0.22, coatRough: 0.42, age: [0.55, 0.35, 0.95, 0],
    surface: VENEER.surface + 'float dent = smoothstep(0.35, 1.0, at.fine.r * 0.5 + at.cloud.b * 0.5); s.tint *= 1.08 - 0.42 * dent; float rubbed = smoothstep(0.55, 0.8, at.cloud.g) * at.fine.b; s.tint = mix(s.tint, s.tint * 1.5 + 0.02, 0.5 * rubbed); s.rough += 0.12 * dent;' });
  const slats = SLATS.map((x) => [block([D - 3.4, 0.6, 5], 0.16, { parts: n(2) }), { at: [x, -0.2, 0], turn: [0, 90, 0] }]);
  for (const x of SLATS) slats.push([block([18.6, 0.9, 5], 0.2, { parts: n(2) }), { at: [x, -16.1, D / 2 - 0.35], turn: [0, 0, 90] }], [block([5.7, 0.9, 5], 0.2, { parts: n(2) }), { at: [x, -3.0, D / 2 + 0.12], turn: [0, 0, 90] }]);
  put(merge(slats), wood, { name: 'slats' });

  // The border: fibre pressed round the edge of the lid and the body, dark where hands took it.
  const fibre = kit.make('leather', {
    colour: '#6f4630', under: '#a57a56', edges: true, scale: 0.3, bump: 0.25, coat: 0.4, coatRough: 0.36, age: [0.62, 0.3, 0.8, 0],
    surface: 's.tint *= 0.86 + 0.3 * at.fine.g; s.rough += 0.1 * (at.fine.r - 0.5);',
  });
  const rim = (y, h, out) => [
    ...[-1, 1].map((k) => [block([W + 2 * out, h, 2], 0.32, { parts: n(3) }), { at: [0, y, k * (D / 2 - 1 + out)] }]),
    ...[-1, 1].map((k) => [block([D - 3.6, h, 2], 0.32, { parts: n(3) }), { at: [k * (W / 2 - 1 + out), y, 0], turn: [0, 90, 0] }]),
  ];
  put(merge([...rim(-2.9, 6, 0), ...rim(-24.8, 2.4, 0), ...rim(-7.6, 1.6, -0.12)]), fibre, { name: 'border' });
  put(block([W - 0.8, H - 6.4, D - 0.8], 0.4, { parts: n(2) }), canvas({ tile: TILE, colour: '#dfe6e2', shift: [0.9, -16.5], surface: threads }), { at: [0, -6.4 - (H - 6.4) / 2, 0], name: 'body' });
  yield;

  // Tacks, clenched by hand: none stands quite like the next, some have gone.
  const random = chance(41);
  const tack = (r) => turned([[r, -0.03], [r * 0.94, r * 0.22, r * 0.2], [r * 0.6, r * 0.5, r * 0.3], [0.001, r * 0.62]], { sides: n(r > 0.3 ? 16 : 7), parts: r > 0.3 ? 2 : 1 });
  const tacks = [];
  const nail = (x, y, z, r = 0.21, turn = [0, 0, 0], miss = 0.05) => {
    if (random() < miss) return;
    tacks.push([tack(r), { at: [x + 0.12 * (random() - 0.5), y, z + 0.12 * (random() - 0.5)], turn: turn.map((v) => v + 7 * (random() - 0.5)), size: 0.92 + 0.16 * random() }]);
  };
  const [nx, nz] = [27, 15];
  for (let i = 0; i <= nx; i++) for (const k of [-1, 1]) nail(-W / 2 + 6.2 + ((W - 12.4) * i) / nx, 0.09, k * (D / 2 - 1));
  for (let i = 0; i <= nz; i++) for (const k of [-1, 1]) nail(k * (W / 2 - 1), 0.09, -D / 2 + 6.2 + ((D - 12.4) * i) / nz);
  for (const x of SLATS) for (let z = -18; z <= 18.1; z += 9) for (const k of z % 18 ? [0] : [-1.2, 1.2]) nail(x + k, 0.09, z, 0.36, [0, 0, 0], 0);
  const brass = kit.make('brass', { colour: '#b08d45', edges: true, under: '#5b4a30', rough: [1, 0.16], bump: 1.6, age: [0.35, 0.3, 1, 0], surface: 'float tar = smoothstep(0.35, 0.75, at.fine.r * 0.6 + at.cloud.a * 0.5); s.tint *= mix(vec3(1.0), vec3(0.46, 0.36, 0.26), 0.75 * tar); s.rough += 0.22 * tar;' });
  put(merge(tacks), brass, { seen: false, name: 'tacks' });

  const corners = [];
  for (const [kx, kz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const turn = { '-1,-1': 0, '-1,1': 90, '1,1': 180, '1,-1': 270 }[`${kx},${kz}`];
    const spin = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(turn)).setPosition(kx * (W / 2 + 0.06), 0, kz * (D / 2 + 0.06));
    const add = (g, m) => corners.push([g, { matrix: spin.clone().multiply(m) }]);
    const lay = new THREE.Matrix4();
    // On top, and down the two sides; a round boss over the point itself.
    add(cut(plate(4.6), 0.16, 0.06, { curve: n(7), parts: 1 }), lay.clone().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)).setPosition(0, 0.02, 0));
    add(cut(plate(4.6), 0.16, 0.06, { curve: n(7), parts: 1 }), lay.clone().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, -1)).setPosition(0, 0.1, 0.1));
    add(cut(plate(4.6), 0.16, 0.06, { curve: n(7), parts: 1 }), lay.clone().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0)).setPosition(0.1, 0.1, 0));
    add(new THREE.SphereGeometry(0.95, n(16), n(10)), lay.clone().setPosition(0.72, -0.66, 0.72));
    for (const [x, z] of [[1.0, 3.7], [3.7, 1.0], [1.7, 1.7]]) add(tack(0.26), lay.clone().setPosition(x, 0.18, z));
  }
  // Clamps over the ends of the slats, where they go round the edge.
  for (const x of SLATS) for (const k of [-1, 1]) {
    corners.push([block([5.5, 0.14, 2.9], 0.05, { parts: 1 }), { at: [x, 0.10, k * (D / 2 - 1.25)] }], [block([5.5, 2.6, 0.14], 0.05, { parts: 1 }), { at: [x, -1.15, k * (D / 2 + 0.54)] }], [block([5.5, 0.3, 0.6], 0.14, { parts: n(2) }), { at: [x, 0.02, k * (D / 2 + 0.31)] }]);
    for (const a of [-1.7, 1.7]) corners.push([tack(0.24), { at: [x + a, 0.17, k * (D / 2 - 1.7)] }], [tack(0.24), { at: [x + a, -1.5, k * (D / 2 + 0.6)], turn: [k * 90, 0, 0] }]);
  }
  put(merge(corners), brass, { name: 'corners' });

  // The lock, a hasp over it, and a strap of leather at each end.
  const front = D / 2;
  const hasp = [
    [block([7, 6, 0.3], 0.14, { parts: n(2) }), { at: [0, -9.6, front - 0.1] }], [block([3.2, 5.2, 0.35], 0.15, { parts: n(2) }), { at: [0, -5.6, front + 0.3] }], [pipe([[-1.6, -3.4, front + 0.2], [1.6, -3.4, front + 0.2]], 0.36, { sides: 14, steps: 2 }), {}],
    [turned([[0.001, 0], [1.25, 0, 0.1], [1.15, 0.5, 0.2], [0, 0.62]], { sides: 36 }), { at: [0, -8.6, front + 0.05], turn: [90, 0, 0] }],
    ...[[-3, -7.2], [3, -7.2], [-3, -12], [3, -12]].map(([x, y]) => [tack(0.3), { at: [x, y, front + 0.05], turn: [90, 0, 0] }]),
  ];
  put(merge(hasp), brass, { name: 'lock' });
  put(merge([-1, 1].map((k) => [pipe([[k * (W / 2), -13, -5.5], [k * (W / 2 + 1.5), -13.4, -4], [k * (W / 2 + 2), -13.8, 0], [k * (W / 2 + 1.5), -13.4, 4], [k * (W / 2), -13, 5.5]], 0.75, { sides: n(12), steps: n(20), flat: 0.5 }), {}])), fibre, { name: 'handles' });
  yield;
}
