import * as THREE from 'three';
import { block, cut, merge, pipe, sheet, turned } from '../../world/shapes.js';
import { chance } from '../../world/soft.js';
import { FLOOR } from './hall.js';
import { written } from './writing.js';
import { cuts, ring, rounded } from './forms.js';

/**
 * The small TV on its crate, the console in the crate, and their leads (measures and colours: src/room/corner.js; the game: src/room/telly.js). In the set's own frame:
 * its middle on the floor, its front to +Z.
 */
export const SET = { at: [23, FLOOR, -37.5], yaw: -15 };
const SCREEN = { at: [-3.4, 20.2], size: [19, 14.25] };
/** The light of the tube: what a white wall shows right before it. */
const TUBE = [0.42, 0.56, 1.05];

/** What the game draws, 20 × 15 squares, as in src/room/telly.js: a hand, a round one with hair, a ball between them. */
const PICTURES = {
  hand: ['.h.h.', '.hhh.', 'hhhh.', '.hhh.'],
  him: ['k.k.k', '.ggg.', 'gwgwg', 'ggggg', '.ggg.'],
  pad: ['ppppppp', 'pkppkpp', 'pp...pp'],
};
const INK = { h: '#f3c9a2', g: '#ef8fa4', k: '#2a1730', w: '#ffffff', p: '#e8e4da', sky: '#22327a', ground: '#b0935a', ball: '#fff6a0' };
const [W, H] = [20, 15];

/** The title picture at a time, s, into a texture of its own; it goes with the set. */
function createPicture(parent) {
  const bytes = new Uint8Array(W * H * 4);
  const texture = new THREE.DataTexture(bytes, W, H);
  Object.assign(texture, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, colorSpace: THREE.SRGBColorSpace });
  const ink = Object.fromEntries(Object.entries(INK).map(([key, hex]) => [key, [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))]));
  const put = (x, y, colour, w = 1, h = 1) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && i < W && j >= 0 && j < H) bytes.set([...ink[colour], 255], ((H - 1 - j) * W + i) * 4);
  };
  const draw = (name, x, y) => PICTURES[name].forEach((row, j) => [...row].forEach((c, i) => c !== '.' && put(x + i, y + j, c)));
  let shown = -1;
  const free = new THREE.Group();
  free.dispose = () => texture.dispose(); // world/kit.js `clear` calls it
  parent.add(free);
  return {
    texture,
    show(time) {
      const now = Math.floor(time * 12);
      if (now === shown) return;
      shown = now;
      put(0, 0, 'sky', W, H);
      put(0, H - 2, 'ground', W, 2);
      draw('hand', 0, H - 6);
      draw('him', W - 5, H - 7);
      if (Math.floor(time * 3) % 2 === 0) draw('pad', W / 2 - 3, 2);
      const u = 1 - Math.abs(((time * 0.6) % 2) - 1);
      put(Math.round(4.5 + u * (W - 11)), Math.round(8 - 22 * u * (1 - u)), 'ball', 2, 2);
      texture.needsUpdate = true;
    },
  };
}

/**
 * The tube as a light. The base has no place for one more source (sources.js), so it is added to what the world shows of them: one flat thing that shines, with layers of
 * its own in both volumes, which the stage bakes with the lamps that are out. To be taken over by the base: `telly` in SOURCES and in `level`.
 */
function tubeLight(world, set) {
  const { sources } = world;
  const shape = Object.getOwnPropertyDescriptor(sources, 'level');
  const way = new THREE.Matrix3().setFromMatrix4(set.matrixWorld);
  const there = (v) => new THREE.Vector3(...v).applyMatrix4(set.matrixWorld).sub(world.root.position).toArray();
  const along = (v) => new THREE.Vector3(...v).applyMatrix3(way).toArray();
  sources.all.telly = { id: 'telly', kind: 5, at: there([SCREEN.at[0], SCREEN.at[1], 9.6]), axis: along([0, 0, 1]), across: along([SCREEN.size[0] / 2, 0, 0]), up: along([0, SCREEN.size[1] / 2, 0]), strength: TUBE };
  const light = { now: 0 };
  Object.defineProperty(sources, 'level', { configurable: true, get: () => ({ ...shape.get.call(sources), telly: Array(3).fill(light.now) }) });
  const undo = new THREE.Group();
  undo.dispose = () => { Object.defineProperty(sources, 'level', shape); delete sources.all.telly; };
  set.add(undo);
  return light;
}

export function* telly(kit, world, hall) {
  const set = kit.group(kit.root, SET.at, SET.yaw);
  set.name = 'telly';
  const random = chance(23);
  // ─── The crate, on its side: rough slats, nails that rust ───
  const slats = [];
  const slat = (size, at, turn) => {
    const one = block(size, 0.12, { parts: 2 });
    const [a, b, { uv }] = [48 * random(), 24 * random(), one.attributes];
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + a, uv.getY(i) + b);
    slats.push([one, { at, turn }]);
  };
  for (const [y, tilt] of [[0.65, 0], [9.4, 0.25]]) for (const [z, wide] of [[5.7, 6.4], [-0.9, 6.3]]) slat([31, 1.2, wide], [0.15 * (random() - 0.5), y, z], [0, 0.3 * (random() - 0.5), tilt]);
  for (const x of [-14.8, 14.8]) for (const [y, high] of [[2.95, 3.3], [6.7, 3.9]]) slat([1.3, high, 13], [x, y, 2.35], [0.6 * (random() - 0.5), 0, 0]);
  slat([28.3, 7.4, 0.5], [0, 5, -4.0]);
  kit.put(merge(slats), kit.make('wood', {
    colour: '#a07a50', under: '#b8935f', edges: true, coat: 0, bump: 1.6, rough: [1, 0.28], age: [0.35, 0.35, 0.75, 0.2],
    surface: `
      // A word was stencilled on it; feet and years took most of it.
      vec2 l = at.local.xy - vec2(-9.6, 9.4); float word = step(0.30, fract(l.x / 1.5)) * step(abs(l.x - 3.0), 4.4) * step(abs(l.y), 0.36) * step(0.55 - 0.4 * fract(floor(l.x / 1.5) * 0.37), abs(fract(l.x / 1.5) - 0.65) * 2.4 + step(0.1, abs(l.y)) * 0.5);
      s.tint = mix(s.tint, vec3(0.05, 0.05, 0.07), 0.6 * word * step(8.0, at.local.z) * smoothstep(0.3, 0.6, at.fine.r));
      vec2 n = vec2(abs(abs(at.local.x) - 14.7), at.local.y > 5.0 ? abs(at.local.y - 9.4) : abs(at.local.y - 0.65)); float nail = smoothstep(0.17, 0.13, length(n)) * step(8.2, at.local.z);
      s.tint = mix(s.tint, vec3(0.10, 0.06, 0.045), nail); s.tint *= 1.0 - 0.45 * smoothstep(0.5, 0.1, length(n)) * step(8.2, at.local.z) * (1.0 - nail);`,
  }), { parent: set, still: { shape: merge([[[31, 1.2, 13], [0, 0.65, 2.4]], [[31, 1.2, 13], [0, 9.4, 2.4]], [[1.3, 7.6, 13], [-14.8, 5, 2.4]], [[1.3, 7.6, 13], [14.8, 5, 2.4]], [[28.3, 7.4, 0.5], [0, 5, -4]]].map(([size, at]) => [new THREE.BoxGeometry(...size), { at }])), tint: [0.29, 0.17, 0.08] }, name: 'crate' });
  yield;
  // ─── The console ───
  const petrol = kit.make('plastic', { colour: '#5f7f86', age: [0, 0.35, 0.8, 0.15], surface: 'if (at.local.y > 4.42 || at.local.z > 7.02) s.tint *= at.local.y > 5.4 ? vec3(0.32, 0.38, 0.40) : vec3(0.44, 0.44, 0.47); float seam = smoothstep(0.05, 0.02, abs(at.local.y - 2.35)) * step(at.local.y, 4.0); s.tint *= 1.0 - 0.75 * seam; s.deep *= 1.0 - 0.6 * seam;' });
  const ribs = [[block([17, 3.2, 10.2], 0.55, { parts: 3 }), { at: [-2, 2.95, 1.9] }], [block([6.6, 2.5, 1.5], 0.18, { parts: 2 }), { at: [-1, 6.35, 0.6], turn: [0, 0, 1.2] }]];
  for (let i = 0; i < 9; i++) ribs.push([block([0.5, 0.34, 6.4], 0.12, { parts: 1 }), { at: [-8.3 + i * 0.95 + (i > 4 ? 4.6 : 0), 5.02, 2.6] }]);
  kit.put(merge([[block([15, 0.7, 9.2], 0.25, { parts: 2 }), { at: [-2, 4.8, 1.8] }], ...ribs, [block([1.7, 0.7, 0.5], 0.15, { parts: 2 }), { at: [1.6, 2.4, 7.05] }]]), petrol, { parent: set, name: 'console' });
  const black = kit.make('newPlastic', { colour: '#1d1b20', rough: [1, 0.12], age: [0, 0.4, 0.5, 0] });
  const sockets = [-7.5, -4.4].flatMap((x) => [[ring(2.3, 1.2, 0.35, [[0, -0.2], [0, 0.16, 0.05], [0.18, 0.16, 0.05], [0.26, -0.15]], { corner: 4, parts: 2 }), { at: [x, 2.6, 7.0] }], [block([1.9, 0.8, 0.1], 0.02, { parts: 1 }), { at: [x, 2.6, 6.98] }]]);
  yield;
  // ─── The set: a front plate with two openings, the case behind it, a tail ───
  const plate = new THREE.Shape(rounded(28, 19.5, 1.5, 8).map(([x, y]) => new THREE.Vector2(x, y + 20)));
  const [sx, sy] = SCREEN.at;
  plate.holes.push(new THREE.Path(rounded(20.1, 15.4, 1.9, 8).map(([x, y]) => new THREE.Vector2(x + sx, y + sy)).reverse()));
  const shell = kit.make('plastic', {
    colour: '#6f6673', bump: 1.5, rough: [1, 0.08], edges: true, under: '#8d8592', age: [0.3, 0.75, 0.75, 0.25],
    surface: `
      // Slots over the tube, black with what was sucked in.
      float slot = step(26.0, at.local.y) * step(0.5, flat_.y) * step(abs(at.local.x), 9.5) * smoothstep(0.30, 0.22, abs(fract(at.local.x / 1.1) - 0.5) * 1.1) * smoothstep(3.1, 3.0, abs(at.local.z - 2.0));
      s.tint *= 1.0 - 0.96 * slot; s.deep *= 1.0 - 0.8 * slot; s.fuzz = vec3(0.0);`,
  });
  kit.put(merge([
    [cut(plate, 1.5, 0.26, { parts: 3, curve: 4 }), { at: [0, 0, 7.05] }],
    [ring(27.5, 19.0, 1.4, [[0.9, -2.4, 0], [0, -2.0, 0.5], [0, 7.05, 0.05], [0.35, 7.1]], { corner: 6 }), { at: [0, 20, 0] }],
    [block([24, 16, 0.4], 0.1, { parts: 1 }), { at: [0, 20, -2.2] }], [block([17, 12, 3.4], 1.3, { parts: 3 }), { at: [0, 19.5, -3.6] }],
    // Two feet.
    ...[-9.5, 9.5].map((x) => [block([3, 0.7, 7], 0.2, { parts: 1 }), { at: [x, 10.25, 3] }]),
  ]), shell, { parent: set, still: { shape: merge([[new THREE.BoxGeometry(28, 19.5, 10), { at: [0, 20, 3] }]]), tint: [0.13, 0.11, 0.14] }, name: 'tv-case' });
  yield;
  // Round the tube a dark funnel; right of it the panel with its knobs and the loudspeaker behind bars.
  const bars = Array.from({ length: 7 }, (_, i) => [block([3.8, 0.34, 0.5], 0.14, { parts: 2 }), { at: [10.4, 13.1 + i * 0.72, 8.75] }]);
  kit.put(merge([
    ...sockets, [ring(20.0, 15.3, 1.9, [[-0.1, 7.6], [0.02, 8.62, 0.12], [0.35, 8.5, 0.15], [0.75, 7.4, 0.1], [0.85, 6.4]], { corner: cuts(kit, 7), parts: 2 }), { at: [sx, sy, 0] }],
    [block([5, 16.4, 0.3], 0.12, { parts: 2 }), { at: [10.4, sy, 8.55] }], ...bars,
  ]), kit.make('newPlastic', { colour: '#26222b', rough: [1, 0.1], age: [0, 0.4, 0.6, 0] }), { parent: set, name: 'tv-front' });
  const knob = (y, tilt) => [turned([[1.55, 0], [1.6, 0.12, 0.05], [1.45, 0.3, 0.05], [1.3, 0.34], [1.18, 1.15, 0.12], [0, 1.2]], { sides: cuts(kit, 54), parts: 1, bend: (p, a, t) => { const r = Math.hypot(p.x, p.z); if (r > 1.1 && p.y > 0.34) { const k = 1 + (0.045 * Math.cos(a * 18)) / r; p.x *= k; p.z *= k; } } }), { at: [10.4, y, 8.7], turn: [90, 0, tilt] }];
  kit.put(merge([knob(25.4, -38), knob(21, 22)]), kit.make('newPlastic', {
    colour: '#cfc8ba', age: [0, 0.2, 0.9, 0.5],
    surface: 'float d_ = at.local.y > 23.2 ? 25.4 : 21.0; vec2 l = at.local.xy - vec2(10.4, d_); float a_ = at.local.y > 23.2 ? -0.66 : 0.38; vec2 w_ = vec2(sin(-a_), cos(a_)); float mark = step(9.75, at.local.z) * smoothstep(0.10, 0.07, abs(dot(l, vec2(w_.y, -w_.x)))) * step(0.35, dot(l, w_)); s.tint = mix(s.tint, vec3(0.05), 0.85 * mark); float tick = step(at.local.z, 9.1) * step(1.38, length(l)); s.tint *= 1.0 - 0.7 * tick * step(0.72, 0.5 + 0.5 * cos(atan(l.y, l.x) * 12.0));',
  }), { parent: set, name: 'tv-knobs' });
  yield;
  // ─── The tube: a thick curved glass. Dark, it shows the room; on, the game in lines and dots ───
  const picture = createPicture(set);
  const [w, h] = [19.4, 14.6];
  const glass = new THREE.PlaneGeometry(2, 2, cuts(kit, 24), cuts(kit, 18));
  const { position, uv } = glass.attributes;
  for (let i = 0; i < position.count; i++) {
    const [u, v] = [position.getX(i), position.getY(i)];
    // A square with full cheeks.
    const [x, y] = [u * Math.sqrt(1 - 0.10 * v * v) * (w / 2), v * Math.sqrt(1 - 0.12 * u * u) * (h / 2)];
    position.setXYZ(i, x, y, 1.35 - (x * x) / 90 - (y * y) / 78);
    uv.setXY(i, x + w / 2, y + h / 2);
  }
  glass.computeVertexNormals();
  const on = { value: 0 }, clock = { value: 0 }, line = { value: 0 };
  const tube = kit.make('newPlastic', {
    colour: '#1d2220', tile: 'plastic', bump: 0.004, rough: [0.10, 0.02], coat: 1, coatRough: 0.035, shine: 0.05, age: [0, 0, 0, 0], tint: [0.02, 0.02, 0.02],
    uniforms: { uPicture: { value: picture.texture }, uOn: on, uClock: clock, uLine: line }, own: 'uniform sampler2D uPicture; uniform float uOn, uClock, uLine;',
    surface: `
      vec2 u = at.cm / vec2(${w.toFixed(1)}, ${h.toFixed(1)}), m = (u - 0.5) * (1.0 + 0.05 * dot(u - 0.5, u - 0.5)) + 0.5;
      // Fingers, and dust that the glass draws to itself.
      float grease = smoothstep(0.52, 0.8, at.cloud.a * 0.5 + at.fine.r * 0.6) * smoothstep(0.75, 0.2, u.y);
      s.coatRough += 0.22 * grease; s.rough += 0.2 * grease; s.tint += vec3(0.012, 0.012, 0.011) * (0.5 * at.fine.b + grease);
      if (uOn > 0.0) {
        // The beam is as wide as a line; red and blue miss each other a little towards the edges.
        vec2 off = vec2(0.0035, 0.0) * (m.x - 0.5) * 2.0;
        // What is square in the game has soft sides here, and steps that stay.
        vec2 cells_ = vec2(${W}.0, ${H}.0), g = m * cells_ - 0.5, f = fract(g); f = smoothstep(vec2(0.34, 0.42), vec2(0.66, 0.58), f); vec2 z = (floor(g) + 0.5 + f) / cells_;
        vec3 c = vec3(texture(uPicture, z + off).r, texture(uPicture, z).g, texture(uPicture, z - off).b);
        c = c * c * 0.35 + c * 0.75 + 0.012;
        float close = smoothstep(75.0, 35.0, vAway);
        float beam = 0.5 + 0.5 * cos(m.y * ${H * 8}.0 * 6.2832); c *= mix(1.0, 0.45 + 0.95 * beam, 0.35 + 0.55 * close);
        float dot_ = fract(at.cm.x / 0.066 + 0.5 * floor(at.cm.y / 0.12)) * 3.0; vec3 dots = vec3(step(dot_, 1.0), step(1.0, dot_) * step(dot_, 2.0), step(2.0, dot_)) * 2.6 + 0.14;
        c *= mix(vec3(1.0), dots, close * smoothstep(48.0, 26.0, vAway));
        float edge_ = smoothstep(0.0, 0.035, min(min(m.x, 1.0 - m.x), min(m.y, 1.0 - m.y) * 0.75));
        c *= edge_ * (1.0 - 0.55 * dot(u - 0.5, u - 0.5) * 2.0) * (0.96 + 0.08 * sin(uClock * 1.1 + m.y * 5.0));
        vec3 dot0 = vec3(0.75, 0.85, 1.0) * exp(-pow((m.y - 0.5) / 0.012, 2.0)) * smoothstep(0.5 * uLine + 0.02, 0.5 * uLine, abs(m.x - 0.5)) * 3.0;
        s.glow = uLine < 1.0 ? dot0 : c * 0.95 * uOn;
      }`,
  });
  kit.put(glass, tube, { parent: set, at: [sx, sy, 6.75], still: { shuts: false }, casts: false, name: 'tv-tube' });
  yield;
  // ─── A price that somebody began to scratch off ───
  const tag = kit.make('paper', { colour: '#cdb878', tile: written('5.-', [3, 3], 'floor-price', { size: 1.7, left: 0.55, top: 2.75, thin: 0.09, ink: 0x5a1512, px: 128 }), through: 0, age: [0, 0.2, 0.8, 0.5], surface: 'float torn = step(at.cm.x + (3.0 - at.cm.y) * 0.6 + 0.8 * at.fine.r, 1.25); s.tint = mix(s.tint, vec3(0.50, 0.46, 0.40), torn);' });
  kit.put(sheet([3, 3], [8, 8], 0.012, (u, v) => [u, v, 0.02 + 0.5 * Math.max(0, (u + v) / 3 - 0.55) ** 2]), tag, { parent: set, at: [-10.4, 11.6, 8.56], turn: [0, 0, 14], casts: false, name: 'price' });
  // ─── A coat hanger for an aerial, held with tape, a ball of foil at its tip ───
  const wire = kit.make('steel', { colour: '#a7a1ab', rough: [1, 0.12], age: [0, 0.1, 0.8, 0] });
  const foil = new THREE.IcosahedronGeometry(1.05, 2);
  for (let i = 0; i < foil.attributes.position.count; i++) {
    const p = new THREE.Vector3().fromBufferAttribute(foil.attributes.position, i);
    p.multiplyScalar(1 + 0.10 * Math.sin(p.x * 5 + 2 * Math.sin(p.y * 4)) + 0.09 * Math.sin(p.z * 7 + p.y * 6));
    foil.attributes.position.setXYZ(i, p.x, p.y, p.z);
  }
  foil.computeVertexNormals();
  kit.put(merge([
    [pipe([[1, 27.5, 0.2], [1, 30.2, 0.1], [0.2, 32, 0], [-4, 36.4, -0.6], [-8, 41, -1]], 0.15, { sides: 5, steps: 18 }), {}],
    [pipe([[1.4, 27.5, 0], [1.4, 30.2, 0], [2.6, 32, -0.1], [6.5, 35.8, -0.5], [10, 39, -1], [11.6, 39.4, -1.2], [12.2, 38.3, -1.2], [11.4, 37.4, -1.1]], 0.15, { sides: 5, steps: 26 }), {}],
    [foil, { at: [-8.1, 41.2, -1] }],
  ]), wire, { parent: set, name: 'aerial' });
  // ─── The console's small lamp, and the leads ───
  const small = kit.make('newPlastic', { colour: '#7a2018', rough: [0.4, 0], bump: 0.05, coat: 1, coatRough: 0.1, glow: [0, 0, 0] });
  kit.put(new THREE.SphereGeometry(0.34, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), small, { parent: set, at: [4.4, 2.7, 6.98], casts: false, name: 'console-lamp' });
  // In the place's own frame: the socket is on the wall (corner.js).
  const [y0, sides] = [FLOOR + 0.24, cuts(kit, 6)];
  const plug = (x) => [[block([2.0, 2.5, 2.6], 0.5, { parts: 2 }), { at: [x, 14.2, -44.7] }], [turned([[0.42, 0], [0.32, 0.9], [0.24, 1.4]], { sides, parts: 1 }), { at: [x, 12.4, -44.3], turn: [180, 0, 0] }]];
  const tape = [turned([[0.55, 0], [0.62, 0.1], [0.5, 1.5], [0.24, 1.6]], { sides: cuts(kit, 14), parts: 1, bend: (p, a) => p.multiply(new THREE.Vector3(1.35 + 0.08 * Math.sin(a * 5), 1, 1)) }), { matrix: new THREE.Matrix4().compose(new THREE.Vector3(...SET.at), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(SET.yaw)), new THREE.Vector3(1, 1, 1)).multiply(new THREE.Matrix4().makeTranslation(1.2, 29.6, 0.1)) }];
  kit.put(merge([
    [pipe([[36.5, 14, -38.5], [38.4, 10, -39.6], [39.4, 3, -40], [41, y0, -39.2], [44.5, y0, -36.4], [48.5, y0, -37.6], [48.8, y0, -41], [45.6, y0 + 0.25, -41.8], [44.4, y0 + 0.45, -39], [47.6, y0 + 0.4, -36.8], [52, y0, -38.6], [54.4, y0 + 0.8, -42.4], [53.8, 5, -44.2], [53.2, 11.2, -44.3]], 0.24, { sides, steps: cuts(kit, 84) }), {}],
    [pipe([[36, 5, -41], [38.6, 2, -42], [41, y0, -42.6], [45.6, y0, -43.4], [48.6, y0 + 0.5, -43.8], [49.8, 4, -44.3], [49.6, 11.2, -44.3]], 0.2, { sides, steps: cuts(kit, 50) }), {}],
    ...plug(53.2), ...plug(49.6), tape,
  ]), black, { name: 'leads' });
  yield;

  set.updateWorldMatrix(true, true);
  const light = tubeLight(world, set);
  const glow = hall.uniforms.uTube.value;
  glow.set(...TUBE.map((v) => v * 1.3), 0);
  let was = null;
  return function step(seconds, facts) {
    clock.value += seconds;
    const goal = facts.telly ? 1 : 0;
    if (goal !== was) {
      line.value = goal ? 1 : was === null ? 0 : 0.998;
      if (was === null || !seconds) light.now = goal;
      was = goal;
      small.set({ glow: goal ? [5, 0.75, 0.35] : [0, 0, 0] });
      world.stale.sum = true;
    }
    if (light.now !== goal) {
      light.now = Math.abs(goal - light.now) < 0.02 ? goal : light.now + (goal - light.now) * (1 - Math.exp(-seconds / (goal ? 0.35 : 0.05)));
      world.stale.sum = true;
    }
    // Switched off, the picture falls into a line, and the line into nothing.
    if (!goal && line.value > 0) line.value = Math.max(0, line.value - seconds / 0.3);
    on.value = goal ? light.now : line.value > 0 && line.value < 0.999 ? 1 : 0;
    glow.w = light.now;
    if (goal) picture.show(clock.value);
  };
}
