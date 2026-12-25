import * as THREE from 'three';
import { MIRROR_DEFS } from '../../../../objects/mirror.js';
import { OUT } from '../../../../objects/camera.js';
import { glassPlaces } from '../../../../objects/onGlass.js';
import { PICTURE } from '../../../../objects/photo.js';
import { isPicture, pixelsOf } from '../../../../render/snapshot.js';
import { block, carve, cut, merge, pipe, sheet, turned } from '../../world/shapes.js';
import { chance } from '../../world/soft.js';
import { PRINTED, printed } from './door.js';
import { fine } from './fine.js';
import { hat } from './hat.js';
import { sock } from './sock.js';

/** What lies on the trunk (src/objects/{camera,comb,scissors,hat,sock,photo}.js): each a thing of the kit, its origin that of the 3D's. */

const definition = (id) => MIRROR_DEFS.find((one) => one.id === id);
const disc = (r, x = 0, y = 0) => new THREE.Shape().absarc(x, y, r, 0, Math.PI * 2);

/** An instant camera that somebody had before: cream and teal plastic, two stripes, the lens away from the player. */
function* camera(kit) {
  const one = new THREE.Group();
  const n = fine(kit);
  const [w, h, d] = [10, 7.8, 4.2];
  const put = (g, m, o = {}) => kit.put(g, m, { parent: one, ...o });
  const shell = kit.make('plastic', {
    colour: '#e4d6b4', scale: 0.42, edges: true, under: '#f0e8d2', age: [0.16, 0.2, 0.6, 0.3], rough: [1, 0.06], coat: 0.25, coatRough: 0.3,
    surface: `s.tint = mix(s.tint, uColour * (0.9 + 0.14 * at.cloud.g), 0.75); float y = at.local.y + 0.012 * (at.fine.r - 0.5); float s1_ = smoothstep(-0.50, -0.52, y), s2_ = smoothstep(-0.98, -1.00, y), s3_ = smoothstep(-1.46, -1.48, y);
      vec3 paint_ = mix(mix(hex(0xd98a3c), hex(0xc2503f), s2_), hex(0x3f7f86), s3_); float rub = smoothstep(0.62, 0.72, at.fine.r * 0.65 + at.edge * 0.42);
      s.tint = mix(s.tint, paint_ * (0.90 + 0.2 * at.cloud.r), s1_ * (1.0 - 0.8 * rub)); s.rough = mix(s.rough, 0.62, s3_); tilt *= mix(0.22, 1.7, s3_); s.coat *= 1.0 - 0.8 * s3_;
      float seam = abs(at.local.z - 0.62); s.tint *= 1.0 - 0.75 * smoothstep(0.045, 0.02, seam); tilt += 0.3 * smoothstep(0.09, 0.03, seam) * sign(at.local.z - 0.62);`,
  });
  put(block([w, h, d], 0.62, { parts: n(6) }), shell, { name: 'shell' });
  yield;
  const dark = kit.make('plastic', { colour: '#26242a', scale: 0.4, edges: true, under: '#5a585c', age: [0.3, 0.35, 0.4, 0], rough: [1, 0] });
  const round = { turn: [-90, 0, 0] };
  const front = -d / 2;
  const [seams] = [[]];
  for (const [x, y] of [[-4.2, -3.2], [4.2, -3.2]]) seams.push([turned([[0.3, -0.05], [0.3, 0.05, 0.03], [0.24, 0.08], [0.001, 0.02]], { sides: 16, parts: n(2) }), { at: [x, y, d / 2], turn: [90, 0, 0] }]);
  // The front: a barrel in steps with a ribbed ring, the windows.
  put(merge([
    [turned([[2.95, 0], [2.9, 0.35, 0.08], [2.72, 0.42, 0.06], [2.62, 0.75, 0.1], [2.15, 0.8, 0.06], [2.1, 1.25, 0.08], [1.85, 1.3, 0.05], [1.28, 0.95], [1.24, 0.9]], { sides: n(56), parts: 4 }), { at: [0, -0.5, front], ...round }],
    [block([2.75, 1.85, 0.36], 0.14, { parts: n(2) }), { at: [-3.4, 2.5, front - 0.1] }],
    [block([1.7, 1.45, 0.34], 0.14, { parts: n(2) }), { at: [3.4, 2.5, front - 0.08] }],
    [block([7.5, 0.10, 1], 0.05, { parts: n(2) }), { at: [0, h / 2 + 0.015, 0.3] }],
    [block([1.95, 1.55, 0.62], 0.2, { parts: 4 }), { at: [3.4, 2.4, d / 2 + 0.2] }],
    [block([1.3, 0.25, 0.3], 0.08, { parts: n(2) }), { at: [-3.2, 3.2, d / 2 + 0.02] }],
  ]), dark, { name: 'black' });
  const ribs = Array.from({ length: 60 * (kit.level.dense > 0.5) }, (_, i) => [block([0.10, 0.10, 0.42], 0.04, { parts: 1 }), { matrix: new THREE.Matrix4().makeRotationZ((i / 60) * Math.PI * 2).multiply(new THREE.Matrix4().makeTranslation(0, 2.68, 0)).setPosition(2.68 * -Math.sin((i / 60) * Math.PI * 2), 2.68 * Math.cos((i / 60) * Math.PI * 2) - 0.5, front - 0.58) }]);
  put(merge(ribs), dark, { casts: false, seen: false });
  put(turned([[0.001, 0.32], [0.5, 0.29], [0.95, 0.2], [1.24, 0.06]].reverse(), { sides: 40, parts: 1 }), kit.make('glaze', { colour: '#0b0d18', coat: 1, coatRough: 0.03, rough: [0.1, 0.02], shine: 0.06, age: [0, 0.1, 0.1, 0], surface: 's.tint += vec3(0.05, 0.02, 0.09) * smoothstep(1.2, 0.2, length(at.local.xz));' }), { at: [0, -0.5, front - 0.85], ...round, casts: false, name: 'lens' });
  // Glass over a mirror of tin, with ribs.
  put(block([2.35, 1.45, 0.4], 0.1, { parts: n(2) }), kit.make('newPlastic', { colour: '#e9e6dc', coat: 1, coatRough: 0.05, age: [0, 0.2, 0.3, 0.1], surface: 'float r_ = sin(at.local.x * 21.0); tilt += vec2(0.55 * r_, 0.0); s.tint *= 0.75 + 0.25 * r_; s.metal = 0.35;' }), { at: [-3.4, 2.5, front - 0.18], casts: false });
  put(merge([[block([1.2, 0.95, 0.1], 0.04, { parts: n(2) }), { at: [3.4, 2.5, front - 0.24] }], [block([1.0, 0.68, 0.1], 0.04, { parts: n(2) }), { at: [3.4, 2.4, d / 2 + 0.50] }]]), kit.make('glaze', { colour: '#1b2a36', coat: 1, coatRough: 0.03, rough: [0.1, 0.02] }), { casts: false });
  yield;
  // Its back: the door of the film with grip lines, its hinge, screws, the star.
  put(merge([
    [block([6.4, 3.4, 0.26], 0.11, { parts: n(2) }), { at: [-0.6, -1.3, d / 2 + 0.04] }],
    ...[-0.2, 0.05, 0.3].map((y) => [block([2.2, 0.12, 0.16], 0.05, { parts: n(2) }), { at: [-0.6, y - 0.25, d / 2 + 0.18] }]),
  ]), kit.make('plastic', { colour: '#35707a', scale: 0.42, edges: true, under: '#7fa3a6', age: [0.3, 0.25, 0.55, 0], rough: [1, 0.05] }), { name: 'film-door' });
  put(merge([[pipe([[-3.6, 0.52, d / 2 + 0.1], [2.4, 0.52, d / 2 + 0.1]], 0.13, { sides: 12, steps: 2 }), {}], ...seams]), kit.make('steel', { age: [0, 0.2, 0.7, 0] }));
  put(printed(cut(new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.56 : 1.05, a = (i / 10) * Math.PI * 2; return new THREE.Vector2(r * Math.sin(a), r * Math.cos(a)); })), 0.02, 0.004, { parts: 1 }), 'star', 0.47), kit.make('paper', { ...PRINTED, colour: '#ffffff' }), { at: [-2.6, -1.6, d / 2 + 0.17], turn: [0, 0, 9], casts: false, name: 'star' });
  put(turned([[0.62, -0.1], [0.6, 0.12, 0.05], [0.52, 0.5, 0.12], [0.001, 0.44]], { sides: 32 }), kit.make('newPlastic', { colour: '#c8372f', age: [0, 0.2, 0.4, 0], surface: 's.tint *= 1.0 - 0.25 * smoothstep(0.5, 0.1, length(at.local.xz)) * at.fine.r;' }), { at: [4.35, h / 2, 0.2], name: 'button' });
  kit.thing(definition('camera'), { object: one });
  yield;
}

/** Pink celluloid, with long thin teeth of which one is gone and one is bent. */
function* comb(kit) {
  const one = new THREE.Group();
  const s = new THREE.Shape().moveTo(-5.45, 1.15);
  s.quadraticCurveTo(-5.62, 0.1, -5.3, -0.2).quadraticCurveTo(-5.0, -0.5, -4.4, -0.52).lineTo(0.9, -0.58);
  s.bezierCurveTo(1.9, -0.72, 2.6, -0.95, 3.7, -0.9).bezierCurveTo(5.0, -0.84, 5.6, -0.6, 5.6, 0).bezierCurveTo(5.6, 0.62, 4.9, 0.78, 3.8, 0.8).bezierCurveTo(2.6, 0.82, 1.9, 0.75, 1.25, 0.5);
  s.lineTo(1.1, 1.25).quadraticCurveTo(0.95, 1.4, 0.85, 1.25).lineTo(0.8, 0.26).lineTo(-5.15, 0.26).lineTo(-5.2, 1.2).quadraticCurveTo(-5.32, 1.35, -5.45, 1.15);
  s.holes.push(disc(0.3, 4.7, 0));
  const n = fine(kit);
  const teeth = [];
  for (let i = 0; i < 27; i++) {
    if (i === 17) continue;
    const x = -5.0 + i * 0.212;
    const lean = i === 9 ? 0.16 : 0.012 * Math.sin(i * 2.7);
    teeth.push([carve(block([0.115, 0.34, 2.15], 0.045, { parts: 1, seams: [1, 1, n(4)] }), (p) => {
      const t = p.z / 2.15 + 0.5;
      p.x = p.x * (1.15 - 0.62 * t * t) + lean * 2 * t * t;
      p.y *= 1 - 0.45 * t * t;
    }), { at: [x, 0, 0.42] }]);
  }
  const pink = { colour: '#d8779a', through: 0.25, coat: 0.55, coatRough: 0.2, rough: [1, 0.05], age: [0, 0.25, 0.75, 0.12], scale: 0.5, bump: 0.5 };
  const swirl = 's.tint *= mix(vec3(0.86, 0.72, 0.78), vec3(1.10, 1.12, 1.10), smoothstep(0.2, 0.8, clouds(at.local.xz * vec2(1.0, 2.2) + at.cloud.r * 3.0, 11.0).r)); float dirt = smoothstep(0.55, 0.1, abs(at.local.z + 0.62)) * step(at.local.x, 0.9); s.tint *= 1.0 - 0.35 * dirt * at.fine.r;';
  kit.put(merge([[cut(s, 0.56, 0.17, { parts: n(4), curve: n(10) }), { at: [0, 0.28, -0.72], turn: [90, 0, 0] }], ...teeth]), kit.make('plastic', { ...pink, surface: swirl }), { parent: one, at: [0, -0.1, 0], name: 'comb' });
  // Three of his hairs.
  kit.put(merge([
    [pipe([[-4.2, 0.2, 1.7], [-4.0, 0.22, 0.2], [-3.4, 0.3, -0.4], [-2.6, 0.18, 0.6], [-2.2, 0.1, 1.9], [-1.0, -0.27, 2.7]], 0.011, { sides: 3, steps: n(30) }), {}],
    [pipe([[-1.6, 0.15, 1.4], [-1.4, 0.24, 0.1], [-0.6, 0.26, -0.3], [0.2, 0.2, 0.9], [-0.4, -0.2, 2.3], [-1.9, -0.27, 2.9]], 0.011, { sides: 3, steps: n(30) }), {}],
    [pipe([[-3.0, 0.1, 1.5], [-3.1, 0.24, 0.0], [-3.8, 0.3, -0.7], [-4.9, 0.1, -1.4], [-5.9, -0.27, -1.5]], 0.011, { sides: 3, steps: n(30) }), {}],
  ]), kit.make('newPlastic', { colour: '#e8d9b8', age: [0, 0, 0, 0] }), { parent: one, seen: false, name: 'hairs' });
  kit.thing(definition('comb'), { object: one });
  yield;
}

/** Household scissors: steel that has been ground, handles of orange plastic. */
function* scissors(kit) {
  const one = new THREE.Group();
  const n = fine(kit);
  const steel = kit.make('steel', {
    colour: '#c3c8cc', edges: true, under: '#e8e8e8', rough: [1, -0.04], age: [0.2, 0.12, 0.6, 0],
    surface: 'float g_ = sin(at.local.z * 95.0 + 5.0 * at.fine.r); s.tint *= 0.93 + 0.07 * g_; tilt.y += 0.05 * g_; float rust = smoothstep(0.74, 0.86, at.fine.g * 0.7 + at.cloud.b * 0.38); s.tint = mix(s.tint, vec3(0.20, 0.085, 0.035), rust); s.metal *= 1.0 - rust; s.rough = mix(s.rough, 0.9, rust);',
  });
  const orange = kit.make('plastic', { colour: '#e08a34', scale: 0.4, bump: 0.6, edges: false, coat: 0.3, coatRough: 0.25, rough: [1, 0.02], age: [0, 0.2, 0.65, 0.08] });
  const halves = [1, -1].map((side) => {
    const half = kit.group(one);
    // The blade: a straight cutting edge, a back that comes down to the point; ground thin toward the edge.
    const s = new THREE.Shape().moveTo(-5.75, 0.0).bezierCurveTo(-5.2, 0.42, -4.2, 0.66, -2.8, 0.72).lineTo(-0.3, 0.68).bezierCurveTo(0.4, 0.62, 0.7, 0.35, 1.5, 0.02).lineTo(2.9, -0.35).lineTo(2.8, -0.92).lineTo(1.2, -0.62).bezierCurveTo(0.5, -0.5, 0.2, -0.24, -0.4, -0.12).lineTo(-5.6, -0.05).closePath();
    const blade = cut(s, 0.17, 0.035, { parts: n(2), curve: 16 });
    kit.put(merge([[blade, { at: [0, side * 0.1 + 0.085, 0], turn: [90, 0, 0], size: [1, side, 1] }]]), steel, { parent: half, name: 'blade' });
    // One ring for a thumb, one for more fingers.
    const [long, wide] = side > 0 ? [1.38, 0.86] : [1.5, 0.88];
    const ring = pipe(Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2;
      return [4.12 + long * Math.cos(a), side * 0.06, -side * (0.82 + 0.04 * Math.cos(a)) + wide * Math.sin(a)];
    }), 0.27, { sides: n(12), steps: n(48), closed: true, flat: 1.15 });
    const neck = pipe([[1.3, side * 0.1, -side * 0.28], [2.2, side * 0.08, -side * 0.55], [3.0, side * 0.06, -side * 0.85]], (t) => 0.27 + 0.05 * Math.sin(t * 3), { sides: n(12), steps: n(12) });
    kit.put(merge([[ring, {}], [neck, {}], [new THREE.SphereGeometry(0.27, 14, 10), { at: [1.3, side * 0.1, -side * 0.28] }]]), orange, { parent: half, name: 'handle' });
    return half;
  });
  // The blades are cut for the two sides by turning one over: its faces would look in.
  kit.put(merge([
    [turned([[0.34, -0.26], [0.34, 0.26, 0.08], [0.22, 0.33, 0.05], [0.001, 0.34]], { sides: 28 }), {}],
    [turned([[0.001, -0.30], [0.3, -0.30, 0.05], [0.3, -0.2]], { sides: 28 }), {}],
  ]), kit.make('steel', { rough: [1, 0.02], surface: 'float slot = smoothstep(0.055, 0.035, abs(at.local.z + 0.35 * at.local.x)) * step(0.3, at.local.y); s.tint *= 1.0 - 0.85 * slot;' }), { parent: one, name: 'screw' });
  kit.thing(definition('scissors'), {
    object: one,
    show: ({ open = 0.08 }) => [halves[0].rotation.y, halves[1].rotation.y] = [-0.3 * open, 0.3 * open],
  });
  yield;
}

/**
 * The twelve photos of the instant camera. They are there only when the shared game has them: { on: 'glass-3.photo' | 'camera.out', picture, seen }. The picture is
 * the one the 3D took, 32 spots each way: here without its squares.
 */
function* photos(kit, leaf, camera_) {
  const seats = Object.fromEntries(glassPlaces({ game: {}, room: { group: { getObjectByName: () => ({ matrixWorld: new THREE.Matrix4() }) } } }).map((one) => [`${one.id}.photo`, one.seat(null, new THREE.Matrix4())]));
  const [w, h] = [7, 7.525];
  // The place of the picture on the card, cm from its middle: src/objects/photo.js.
  const picture = `vec2 m = at.local.xy - vec2(0.0, ${(h / 2 - 0.7 - 2.8).toFixed(3)}); vec2 k = m / 5.6 + 0.5; vec2 e_ = 2.8 - abs(m); float in_ = smoothstep(0.0, 0.03, min(e_.x, e_.y)) * step(0.0, vNormal.z * 0.0 + at.local.z);
    vec3 card_ = hex(0xf0eadc) * (0.93 + 0.1 * at.cloud.r); vec3 seen_ = hex(0x5c6862);
    if (uHas > 0.5) { vec2 t_ = k * 32.0 - 0.5; vec2 b_ = fract(t_); b_ = b_ * b_ * (3.0 - 2.0 * b_); t_ = (floor(t_) + b_ + 0.5) / 32.0;
      vec3 c_ = pow(texture(uPicture, vec2(t_.x, t_.y)).rgb, vec3(2.2)); float l_ = dot(c_, vec3(0.3, 0.6, 0.1)); float there = clamp((uCome * 1.7 - l_ * 0.5) / 0.9, 0.0, 1.0); seen_ = mix(seen_, mix(vec3(l_), c_ * vec3(0.96, 0.90, 0.78) + vec3(0.02, 0.015, 0.012), clamp((uCome - 0.45) / 0.5, 0.0, 1.0) * 0.85), there); }
    s.tint = mix(card_, seen_, in_); s.rough = mix(0.5, 0.2, in_); if (at.local.z < -0.005) { s.tint = vec3(0.030, 0.028, 0.036); s.rough = 0.4; }`;
  for (const one of MIRROR_DEFS.filter(({ made }) => made === 'photo')) {
    const object = new THREE.Group();
    const lies = new THREE.Group();
    object.add(lies);
    const uniforms = { uPicture: { value: null }, uHas: { value: 0 }, uCome: { value: 1 } };
    let mesh = null;
    let known = null;
    const make = () => {
      const paper = sheet([w, h], [10, 10], 0.06, (u, v) => [u, -v, 0.10 * ((2 * u / w) ** 2 * 0.4 + (2 * v / h) ** 2 * 0.6)]);
      mesh = kit.put(paper, kit.make('paper', { colour: '#ffffff', through: 0, shine: 0.045, uniforms, own: 'uniform sampler2D uPicture; uniform float uHas, uCome;', surface: picture, age: [0, 0.05, 0.2, 0.05] }), { parent: lies, name: one.id });
      mesh.dispose = () => uniforms.uPicture.value?.dispose();
    };
    kit.thing(one, {
      object,
      show(own, state) {
        const there = !!own.on || !!state.marks[one.id]?.at;
        lies.visible = there;
        if (!there) return;
        if (!mesh) make();
        const seat = seats[own.on];
        const parent = seat ? leaf : own.on === 'camera.out' ? camera_ : object;
        parent.add(lies);
        lies.position.set(0, 0, 0);
        lies.rotation.set(0, 0, 0);
        if (seat) seat.decompose(lies.position, lies.quaternion, lies.scale);
        else if (own.on) {
          lies.position.set(...OUT.at);
          lies.rotation.set(THREE.MathUtils.degToRad(OUT.turn[0] - 90), 0, 0);
        } else lies.rotation.x = -Math.PI / 2;
        uniforms.uCome.value = own.seen ?? 1;
        if (own.picture !== known) {
          known = own.picture;
          uniforms.uPicture.value?.dispose();
          uniforms.uPicture.value = null;
          if (isPicture(known, PICTURE)) {
            const data = new Uint8Array(PICTURE * PICTURE * 4);
            pixelsOf(known).forEach((c, i) => data.set([...c, 255], ((PICTURE - 1 - Math.floor(i / PICTURE)) * PICTURE + (i % PICTURE)) * 4));
            uniforms.uPicture.value = Object.assign(new THREE.DataTexture(data, PICTURE, PICTURE), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });
          }
          uniforms.uHas.value = uniforms.uPicture.value ? 1 : 0;
        }
      },
    });
  }
  yield;
}

export function* things(kit, world, leaf) {
  yield* camera(kit);
  yield* comb(kit);
  yield* scissors(kit);
  yield* hat(kit, world, definition('hat'));
  yield* sock(kit, world, definition('sock'));
  yield* photos(kit, leaf, kit.things.get('camera').object);
}
