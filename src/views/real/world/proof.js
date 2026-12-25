import * as THREE from 'three';
import { BARE } from './bare.js';
import { ball, block, cut, folds, lump, merge, pipe, sheet, turned } from './shapes.js';
import { LEAF, chance, coated, fibres, leaf, water, wicker } from './soft.js';

/** Two places for the bench alone (docs/REALROOM.md part 6): `samples`, materials on a ball and on a shape; `proof`, a corner of the desk with a thing of each. */

const SOFT = ['terry', 'wool', 'plush', 'cotton'];
/** --state '{"flags":{"samples":{"names":["terry","wool"],"wet":1}}}' */
export const samples = {
  ...BARE.desk, id: 'samples', him: [0, 0, 0], without: ['deskWall'],
  camera: { position: [0, 13, 25], target: [0, 2.0, 0], fov: 32, minHalfWidth: 0.62 }, tiles: ['terry', 'foam', 'soil'],
  * build(kit) {
    const { names = ['terry', 'wool', 'plush', 'cotton'], wet = 0, more = {} } = kit.state.flags.samples ?? {};
    const step = 7.4;
    for (const [i, name] of names.entries()) {
      const x = (i - (names.length - 1) / 2) * step;
      const folded = SOFT.includes(name) || name === 'curtain';
      // Cloth: a fold hanging over itself; else a block with worn edges.
      const shape = folded ? sheet([6, 11], [24, 60], name === 'terry' ? 0.5 : 0.3, (u, v) => {
        const [t, r] = [v + 5.5, 0.62];
        const turn = Math.min(Math.PI, Math.max(0, (t - 5) / r));
        return [u + 0.12 * Math.sin(t), 0.3 + r * (1 - Math.cos(turn)) + 0.18 * Math.sin(u * 0.9 + t * 0.7) * (turn > 3 ? 1 : 0.2), 5 - 2.5 + (t < 5 ? t - 5 : r * Math.sin(turn) - Math.max(0, t - 5 - Math.PI * r))];
      }) : block([5, 4, 2.2], 0.35, { parts: 4 });
      const places = [{ at: [x, 2.4, 4.5] }, { at: folded ? [x, 0.1, -3.4] : [x, 2.02, -3], turn: folded ? [0, 8, 0] : [0, 24, 0] }];
      for (const [k, geometry] of [ball(2.4, { sides: 64 }), shape].entries()) {
        if (SOFT.includes(name)) coated(kit, geometry, name, { more: { wet, ...more[name] }, place: places[k] });
        else kit.put(geometry, kit.make(name, { edges: k === 1, wet, ...more[name] }), { ...places[k], ...(name === 'glass' && { casts: false, seen: false }) });
        yield;
      }
    }
  },
};

const THINGS = {
  /** An enamelled mug that has been dropped, with cold tea. */
  mug(kit, at) {
    const line = [[0, 0.25], [3.3, 0.25, 0.1], [3.5, 0, 0.15], [3.8, 0.35, 0.4], [3.85, 7.7, 0.1], [4.05, 7.85, 0.12], [4.0, 8.1, 0.12], [3.8, 8.05, 0.08], [3.72, 7.7, 0.1], [3.68, 0.7, 0.5], [0, 0.6]];
    const enamel = kit.make('enamel', {
      edges: true, own: 'uniform float uRim;', uniforms: { uRim: { value: 7.72 } },
      surface: 's.tint = mix(s.tint, hex(0x27407a) * (0.8 + 0.4 * at.cloud.r), smoothstep(uRim - 0.05, uRim, at.local.y + 0.06 * (at.fine.g - 0.5)) * (1.0 - bare)); float tea = smoothstep(3.75, 3.65, length(at.local.xz)) * smoothstep(6.4, 6.7, at.local.y) * smoothstep(7.5, 6.8, at.local.y); s.tint *= 1.0 - 0.45 * tea * vec3(0.5, 0.75, 1.0);',
    });
    kit.put(turned(line, { sides: 72, bend: (p, a) => p.multiply(new THREE.Vector3(1 + 0.006 * Math.sin(2 * a + 1), 1, 1)) }), enamel, { parent: at });
    kit.put(pipe([[3.7, 6.8, 0], [5.3, 6.9, 0], [6.3, 5.6, 0], [6.1, 3.6, 0], [4.9, 2.3, 0], [3.7, 2.0, 0]], 0.36, { sides: 16, steps: 48, flat: 1.5 }), kit.make('enamel', { age: [0.2, 0.1, 0.5, 0] }), { parent: at });
    water(kit, { radius: 3.69, y: 6.5, deep: 5.8, colour: '#5c2f12', murk: 1.1, parent: at });
  },
  /** A tumbler, half full. */
  tumbler(kit, at) {
    const glass = (more) => kit.make('glass', { coat: 0, rough: [0.22, 0.015], age: [0, 0.05, 0.18, 0], ...more });
    // Glass against water throws back a tenth of what it does against air; and what the inner side shows has come through the outer one twice.
    const inner = { surface: 'f *= at.local.y < 6.0 ? 0.08 : 0.7;' };
    const outside = [[0, 0], [2.7, 0, 0.35], [3.35, 9.2, 0.08], [3.2, 9.3, 0.05], [3.12, 9.2, 0.05]];
    const inside = [[3.12, 9.2], [2.55, 0.95, 0.4], [0, 0.85]];
    const from = { parent: at, casts: false, seen: false };
    kit.put(turned(inside, { sides: 64 }), glass({ ...inner, side: THREE.BackSide }), { ...from, order: 1 });
    water(kit, { radius: 2.93, y: 6.0, deep: 5, colour: '#b9d2cc', murk: 0.03, parent: at });
    kit.put(turned(inside, { sides: 64 }), glass(inner), { ...from, order: 3 });
    kit.put(turned(outside, { sides: 64 }), glass(), { ...from, order: 4 });
    // A shadow as faint as that of glass: its foot and its rim.
    const ghost = (line) => (kit.put(turned(line, { sides: 40, parts: 1 }), glass(), { parent: at, seen: false }).layers.disable(0));
    ghost([[2.2, 0.05], [2.75, 0.05], [2.75, 0.9], [2.2, 0.9]]);
    ghost([[3.1, 9.0], [3.35, 9.0], [3.35, 9.3], [3.1, 9.3]]);
  },
  /** A glazed pot whose glaze stops above its foot, earth, and a plant that wants to the window. */
  plant(kit, at) {
    const clay = 'float run_ = 1.5 + 0.35 * sin(at.cm.x * 0.8) + 0.25 * sin(at.cm.x * 2.3 + 1.0); float raw = smoothstep(run_ + 0.03, run_ - 0.03, at.local.y); s.tint = mix(s.tint, hex(0xa9663f) * (0.8 + 0.35 * at.fine.r), raw); s.rough = mix(s.rough, 0.85, raw); s.coat *= 1.0 - raw; s.tint *= 1.0 + 0.5 * smoothstep(0.4, 0.0, abs(at.local.y - run_ - 0.15)) * (1.0 - raw) * vec3(-0.5, -0.4, -0.2); s.tint = mix(s.tint, s.tint * vec3(0.62, 0.5, 0.4), smoothstep(7.2, 7.9, at.local.y) * (1.0 - raw));';
    const line = [[0, 0.2], [2.7, 0.2, 0.1], [2.9, 0, 0.1], [3.1, 0.2, 0.2], [4.1, 6.6, 0.5], [4.55, 6.9, 0.25], [4.6, 7.9, 0.3], [4.2, 8.0, 0.2], [4.0, 6.8, 0.4], [3.9, 6.0]];
    kit.put(turned(line, { sides: 72, bend: (p, a, t) => p.multiplyScalar(1).add(new THREE.Vector3(0.03 * Math.sin(3 * a + t), 0, 0.03 * Math.cos(2 * a + t * 1.3))) }), kit.make('glaze', { colour: '#5f8f8a', surface: clay }), { parent: at });
    const earth = new THREE.CircleGeometry(4.05, 48).rotateX(-Math.PI / 2);
    const ground = lump([8, 0.8, 8], 0.35, { cell: 0.22, move: (p) => {
      const r = Math.hypot(p.x, p.z);
      if (r > 3.95) [p.x, p.z] = [(p.x * 3.95) / r, (p.z * 3.95) / r];
      p.y += 0.16 * Math.sin(p.x * 3.1 + 1.7 * Math.sin(p.z * 2.3)) * Math.cos(p.z * 2.7) + 0.10 * Math.sin(p.x * 7 + p.z * 5);
    } });
    earth.dispose();
    kit.put(ground, kit.make('soil'), { parent: at, at: [0, 6.6, 0] });
    const random = chance(17);
    const [green, stems] = [[], []];
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4, tall = 3 + 6 * random(), out = 1.5 + 2.8 * random();
      const foot = [0.5 * Math.sin(a), 6.7, 0.5 * Math.cos(a)];
      const top = [out * Math.sin(a) - 1.2, 7 + tall, out * Math.cos(a)];
      stems.push([pipe([foot, [foot[0] * 1.6, 6.7 + tall * 0.6, foot[2] * 1.6], top], (t) => 0.14 - 0.06 * t, { sides: 8, steps: 16 }), {}]);
      green.push([leaf({ long: 3.6 + 2.2 * random(), wide: 2.2 + 1.2 * random(), curl: 0.35 + 0.4 * random(), cup: 0.12 + 0.2 * random() }), { at: top, turn: [-20 + 30 * random(), THREE.MathUtils.radToDeg(a) - 8, 14 * (random() - 0.5)] }]);
    }
    kit.put(merge(stems), kit.make('leaf', { colour: '#6d8a4a', through: 0.1 }), { parent: at });
    kit.put(merge(green), kit.make('leaf', { ...LEAF, colour: '#43683a' }), { parent: at });
  },
  /** A small basket with a ball of wool. */
  basket(kit, at) {
    const { weave, rim, floor } = wicker([[3.9, 0.2], [4.6, 1.6], [5.0, 3.4], [5.1, 4.8]], { stakes: 23, thick: 0.17 });
    const cane = kit.make('cane');
    kit.put(weave, cane, { parent: at });
    kit.put(rim, cane, { parent: at });
    kit.put(floor, cane, { parent: at });
    const [random, yarn] = [chance(5), []];
    const axis = new THREE.Vector3();
    for (let i = 0; i < 74; i++) {
      // Wound in bundles that lie across each other.
      const k = Math.floor(i / 9);
      axis.set(Math.sin(k * 2.1) + 0.45 * (random() - 0.5), Math.cos(k * 1.3) + 0.45 * (random() - 0.5), Math.sin(k * 0.9 + 1) + 0.45 * (random() - 0.5)).normalize();
      const u = new THREE.Vector3(0.3, 1, 0.2).cross(axis).normalize(), v = axis.clone().cross(u);
      const [r, off] = [3.25 + 0.012 * i * 0.6, 1.7 * (random() - 0.5)];
      const small = Math.sqrt(r * r - off * off);
      const points = Array.from({ length: 20 }, (_, j) => u.clone().multiplyScalar(small * Math.cos((j / 20) * 6.2832)).addScaledVector(v, small * Math.sin((j / 20) * 6.2832)).addScaledVector(axis, off).toArray());
      yarn.push([pipe(points, 0.15, { sides: 6, steps: 44, closed: true }), {}]);
    }
    const strand = 'float ply = 0.5 + 0.5 * sin((at.cm.x * 1.7 + at.cm.y * 3.4) * 6.2832); s.tint *= 0.62 + 0.5 * ply; s.deep *= 0.55 + 0.45 * ply; tilt += vec2(0.25, 0.5) * (ply - 0.5);';
    coated(kit, merge(yarn), 'wool', { more: { colour: '#a8434e', tile: 'cotton', surface: strand, fibre: [0.42, 0.0035, 0.4, 0] }, how: { per: 9 }, place: { parent: at, at: [0.4, 4.3, -0.2] } });
    const loose = pipe([[3.2, 5.6, 1], [4.4, 5.5, 2.6], [5.6, 4.7, 3.4], [6.0, 1.2, 4.2], [6.6, 0.16, 5.6], [8.6, 0.15, 6.2], [9.6, 0.15, 4.4], [11.6, 0.15, 4.0]], 0.14, { sides: 7, steps: 90 });
    kit.put(loose, kit.make('wool', { colour: '#a8434e', tile: 'cotton', surface: strand }), { parent: at });
  },
  /** A wet sponge in what ran out of it. */
  sponge(kit, at) {
    const shape = lump([8.6, 3, 5.6], 0.7, { cell: 0.16, move: (p, n) => {
      const bite = 0.10 * Math.sin(p.x * 2.1 + 2 * Math.sin(p.z * 1.3)) * Math.sin(p.z * 2.7 + p.y * 2) + 0.05 * Math.sin(p.x * 6.3 + p.y * 5) * Math.sin(p.z * 5.7);
      p.addScaledVector(n, bite - 0.05);
      p.y -= 0.28 * Math.exp(-((p.x - 1.2) ** 2 + p.z ** 2) / 5) * (p.y > 0 ? 1 : 0);
    } });
    kit.put(shape, kit.make('foam', { wetTo: [1.4, 1.3] }), { parent: at, at: [0, 1.5, 0] });
    water(kit, { radius: 5.2, y: 0.02, deep: 0.5, colour: '#2a1a10', murk: 0.9, parent: at, at: [0.7, 0, 0.9], bend: (p, a) => {
      const k = 0.86 + 0.12 * Math.sin(a * 2 + 0.6) + 0.07 * Math.sin(a * 5 + 2);
      p.set(p.x * k, 0.09 - 0.36 * Math.max(0, p.y - 0.02), p.z * k * 0.72);
    } });
  },
  /** A towel in three folds, and on it a brush. */
  towel(kit, at) {
    const f = folds({ run: 11, layers: 3, gap: 0.95, sag: (u, z, k) => 0.1 * k * Math.sin(u * 0.5 + 1 + k) + 0.06 * Math.sin(z * 0.8 + k * 2) });
    coated(kit, sheet([12, f.long], [40, 150], 0.55, f.at), 'terry', { more: { colour: '#e3cf9d', surface: 'float band = smoothstep(0.1, 0.0, abs(abs(at.cm.x - 6.0) - 4.6) - 0.35); s.tint = mix(s.tint, s.tint * vec3(0.55, 0.62, 0.95), band);' }, how: { per: 150 }, place: { parent: at, at: [0, 0.35, 0] } });
    const brush = kit.group(at, [0.6, 3.7, 0.4], 24);
    const oval = (p) => {
      const k = Math.sqrt(Math.max(0, 1 - (p.x / 5.2) ** 2));
      p.z *= 0.35 + 0.65 * k;
      p.y *= 0.75 + 0.25 * k;
    };
    kit.put(lump([10, 1.5, 4.2], 0.6, { cell: 0.2, move: oval }), kit.make('wood', { colour: '#a56f45', edges: true, scale: 0.6, age: [0.75, 0.1, 0.5, 0] }), { parent: brush, at: [0, 0.75, 0] });
    const [random, spots] = [chance(9), []];
    for (let x = -4.1; x <= 4.15; x += 0.42) for (let z = -1.4; z <= 1.45; z += 0.42) {
      if ((x / 4.5) ** 2 + (z / 1.7) ** 2 > 1) continue;
      for (let i = 0; i < 34 * kit.level.dense; i++) {
        const [a, r] = [random() * 6.283, 0.13 * Math.sqrt(random())];
        const out = new THREE.Vector3(x * 0.05 + r * 0.9 * Math.cos(a), 1, z * 0.12 + r * 0.9 * Math.sin(a)).normalize();
        spots.push({ p: new THREE.Vector3(x + r * Math.cos(a), 1.4, z + r * Math.sin(a)), n: out, uv: [x, z], long: 0.92 + 0.12 * random() });
      }
    }
    fibres(kit, null, kit.make('bristle', { fibre: [1.7, 0.012, 0.08, 0.55] }), { spots, lean: 0.04, vary: 0.08, parent: brush });
  },
  /** A spoon somebody bent, and bent back. */
  spoon(kit, at) {
    const smooth = (a, b, x) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const shape = sheet([1, 15], [16, 90], 0.12, (u, v) => {
      const t = Math.max(0, v + 7.5), e = THREE.MathUtils.clamp((t - 12.2) / 2.8, -1, 1), bowl = Math.sqrt(Math.max(0, 1 - e * e)) * (t > 9.3 ? 1 : 0);
      const half = Math.max(1.95 * bowl * (1 - 0.18 * e), t < 10.4 ? 0.30 + 0.42 * smooth(5, 0, t) ** 1.5 * (t < 0.5 ? Math.sqrt(Math.max(0.05, 1 - (1 - t / 0.5) ** 2)) : 1) : 0.02);
      const s = u * 2, deep = 0.75 * bowl ** 1.5 * (1 - s * s);
      return [s * half, 1.0 - deep + 0.55 * Math.sin(Math.min(1, t / 9.5) * Math.PI) ** 1.3 * 1.3 - 0.5 * smooth(3, 0, t) + 0.12 * Math.sin(t * 1.4) * smooth(9, 6, t) - 0.1 * smooth(9, 11, t), v];
    });
    kit.put(shape, kit.make('steel', { rough: [0.75, 0], side: THREE.DoubleSide }), { parent: at, at: [0, -0.02, 0] });
  },
  /** Ointment in old cream plastic with a ribbed lid. */
  jar(kit, at) {
    kit.put(turned([[0, 0.1], [2.5, 0.1, 0.1], [2.8, 0, 0.1], [3.0, 0.3, 0.35], [3.0, 3.3, 0.3], [2.6, 3.5]], { sides: 64 }), kit.make('plastic', {
      surface: 'vec2 l = vec2(at.cm.x - 9.0, at.local.y - 1.75); float label = smoothstep(0.03, 0.0, max(abs(l.x) - 3.4, abs(l.y) - 1.0)); float print = step(0.0, sin(l.x * 17.0 + 5.0 * at.fine.r)) * smoothstep(0.08, 0.05, abs(fract(l.y * 2.2 + 0.5) - 0.5) - 0.12) * step(abs(l.x), 2.6 - 0.8 * fract(floor(l.y * 2.2 + 0.5) * 0.37)); vec3 paper_ = mix(hex(0xd9d0bc), hex(0x51606b), 0.75 * print * step(l.y, 0.45)); paper_ = mix(paper_, hex(0x4f8a7c), step(0.52, l.y)); s.tint = mix(s.tint, paper_ * (0.85 + 0.2 * at.cloud.a), label); s.rough = mix(s.rough, 0.7, label);',
    }), { parent: at });
    kit.put(turned([[2.9, 3.35, 0.05], [3.2, 3.35, 0.08], [3.2, 5.0, 0.3], [0, 5.12]], { sides: 240, bend: (p, a, t) => { const r = Math.hypot(p.x, p.z); if (r > 3.05) { const k = 1 + (0.055 * Math.cos(a * 60)) / r; p.x *= k; p.z *= k; } } }), kit.make('plastic', { colour: '#e9dcb8', age: [0, 0.35, 0.8, 0.9] }), { parent: at });
  },
  /** A rubber that has rubbed. */
  eraser(kit, at) {
    kit.put(lump([4.6, 1.2, 2], 0.22, { cell: 0.14, move: (p) => {
      const worn = Math.max(0, p.x - 0.9 + 0.5 * p.y + 0.25 * p.z);
      p.x -= 0.32 * worn; p.y -= 0.12 * worn * Math.sign(p.y);
    } }), kit.make('rubber', { colour: '#c98083', surface: 'float grey = smoothstep(1.2, 2.2, at.local.x + 0.7 * at.fine.r); s.tint = mix(s.tint, s.tint * vec3(0.42, 0.40, 0.46), 0.8 * grey); float blue_ = smoothstep(-0.62, -0.68, at.local.x); s.tint = mix(s.tint, hex(0x5a6f96) * (0.8 + 0.3 * at.fine.g), blue_);' }), { parent: at, at: [0, 0.6, 0] });
    const [random, crumbs] = [chance(3), []];
    for (let i = 0; i < 26; i++) crumbs.push([pipe([[0, 0, 0], [0.14, 0.05 * random(), 0.05], [0.3 * (0.5 + random()), 0, 0]], (t) => 0.045 * Math.sin(0.3 + 2.5 * t), { sides: 5, steps: 6 }), { at: [2.4 + 2.6 * random(), 0.045, 2.4 * (random() - 0.5)], turn: [0, 360 * random(), 0] }]);
    kit.put(merge(crumbs), kit.make('rubber', { colour: '#7d5a62' }), { parent: at });
  },
  /** A note under a strip of tape. */
  note(kit, at) {
    const curl = (u, v) => [u, 0.05 + 0.9 * Math.max(0, (u - v) / 9 - 0.35) ** 2 * 3.2 + 0.05 * Math.sin(u * 0.8 + v * 0.5) ** 2, v];
    kit.put(sheet([9, 9], [40, 40], 0.025, curl), kit.make('paper', { colour: '#ece4cf', through: 0, surface: 'float ruled = smoothstep(0.03, 0.012, abs(fract(at.cm.y / 0.8) - 0.5) * 0.8 - 0.0); s.tint = mix(s.tint, hex(0x7f9cc0), 0.45 * ruled); float row = floor(at.cm.y / 0.8), w_ = at.cm.x * 5.0; float line_ = 0.5 + 0.20 * sin(w_ * 1.7 + row * 3.0) + 0.14 * sin(w_ * 3.1 + row) + 0.08 * sin(w_ * 5.3); float ink = smoothstep(0.075, 0.03, abs(fract(at.cm.y / 0.8 + 0.5) - line_)) * step(1.0, at.cm.x) * step(at.cm.x, 7.6 - 2.0 * fract(row * 0.618)) * step(1.0, row) * step(row, 8.0) * step(0.2, fract(w_ * 0.13 + row * 0.31)); s.tint = mix(s.tint, hex(0x33343c), 0.8 * ink); s.tint *= 1.0 - 0.12 * smoothstep(0.03, 0.0, abs(at.cm.x - 4.5 + 0.02 * at.fine.r));' }), { parent: at });
    kit.put(sheet([5.2, 1.7], [30, 10], 0.012, (u, v) => { const [x, z] = [u * 0.94 - 3.6 - v * 0.34, v * 0.94 - 3.7 + u * 0.34]; return [x, curl(x, z)[1] * (Math.abs(x) < 4.5 && Math.abs(z) < 4.5 ? 1 : 0.3) + 0.03, z]; }), kit.make('tape', { blended: true, last: 'cover = 0.42 + 0.35 * at.fine.r * at.fine.r; light *= cover;' }), { parent: at, casts: false, seen: false, order: 1 });
  },
  /** A box of matches, half open. */
  matches(kit, at) {
    const card = (more) => kit.make('cardboard', { edges: true, ...more });
    const sleeve = new THREE.Shape().moveTo(-1.85, 0).lineTo(1.85, 0).lineTo(1.85, 1.5).lineTo(-1.85, 1.5).closePath();
    sleeve.holes.push(new THREE.Path().moveTo(-1.78, 0.07).lineTo(-1.78, 1.43).lineTo(1.78, 1.43).lineTo(1.78, 0.07).closePath());
    kit.put(cut(sleeve, 5.4, 0.02, { parts: 1 }), card({ colour: '#ffffff', surface: 'vec3 c_ = hex(0xb8493a); if (abs(at.local.x) > 1.82) c_ = hex(0x4a3630) * (0.7 + 0.6 * at.fine.r); else { vec2 l = vec2(at.local.x, at.local.z - 2.7); float ring = length(l * vec2(1.0, 0.8)); c_ = mix(c_, hex(0xe7d9b2), smoothstep(1.35, 1.32, ring)); c_ = mix(c_, hex(0x2f4a5f), smoothstep(0.75, 0.72, ring)); c_ = mix(c_, hex(0xe7d9b2), step(1.62, abs(l.x)) * step(abs(l.x), 1.7)); } s.tint = c_ * tint.rgb * (0.8 + 0.3 * at.cloud.a); s.rough = 0.62;' }), { parent: at });
    const tray = [[[3.5, 0.06, 5.3], [0, 0.13, 0]], [[0.06, 1.2, 5.3], [-1.72, 0.7, 0]], [[0.06, 1.2, 5.3], [1.72, 0.7, 0]], [[3.5, 1.2, 0.06], [0, 0.7, 2.62]], [[3.5, 1.2, 0.06], [0, 0.7, -2.62]]];
    kit.put(merge(tray.map(([size, where]) => [block(size, 0.02, { parts: 1 }), { at: where }])), card({ colour: '#c9b590' }), { parent: at, at: [0, 0, 4.7] });
    const [random, sticks, heads] = [chance(12), [], []];
    for (let i = 0; i < 26; i++) {
      const [x, y, z] = [-1.5 + (i % 13) * 0.25, 0.32 + 0.24 * Math.floor(i / 13), 4.6 + 0.15 * random()];
      const turn = [0, 3 * (random() - 0.5), 0];
      sticks.push([block([0.2, 0.2, 4.4], 0.03, { parts: 1 }), { at: [x, y, z], turn }]);
      heads.push([new THREE.SphereGeometry(0.16, 10, 8).scale(1, 1, 1.5), { at: [x, y, z + 2.2], turn }]);
    }
    kit.put(merge(sticks), kit.make('wood', { colour: '#dcbf92', scale: 0.4, coat: 0 }), { parent: at });
    kit.put(merge(heads), kit.make('soil', { tile: 'plaster', colour: '#8e2f2a' }), { parent: at });
  },
  /** A belt, rolled up. */
  belt(kit, at) {
    const long = 46;
    const roll = (t) => { const a = 0.9 + t * 5.6 * 2 * Math.PI, r = 0.8 + 0.088 * a; return [a, r]; };
    const shape = sheet([2.4, long], [10, 260], 0.24, (u, v) => { const [a, r] = roll((v + long / 2) / long); return [r * Math.cos(a), u, r * Math.sin(a)]; });
    kit.put(shape, kit.make('leather', { surface: 'float hem = abs(abs(at.cm.x - 1.2) - 0.98); float sewn = smoothstep(0.05, 0.02, hem) * step(0.35, fract(at.cm.y / 0.42)); s.tint = mix(s.tint, hex(0xc9b083), 0.8 * sewn); tilt.x += 0.3 * smoothstep(0.14, 0.05, hem) * sign(at.cm.x - 1.2); s.tint *= 1.0 - 0.45 * smoothstep(0.12, 0.0, 1.2 - abs(at.cm.x - 1.2));' }), { parent: at, at: [0, 1.2, 0] });
    const [a, r] = roll(1);
    const buckle = kit.group(at, [(r + 0.35) * Math.cos(a), 1.2, (r + 0.35) * Math.sin(a)], -THREE.MathUtils.radToDeg(a) + 90);
    const ring = pipe([[-1.1, -1.5, 0], [1.1, -1.5, 0], [1.1, 1.5, 0], [-1.1, 1.5, 0]].flatMap(([x, y, z]) => [[x * 0.92, y, z], [x, y * 0.92, z]]).map((p, i, all) => all[[0, 2, 3, 5, 4, 6, 7, 1][i]]), 0.17, { sides: 12, steps: 90, closed: true });
    kit.put(ring, kit.make('brass'), { parent: buckle });
    kit.put(pipe([[-1.05, 0, 0.1], [0, 0, 0.16], [1.15, 0, 0.14]], 0.11, { sides: 10, steps: 12 }), kit.make('brass'), { parent: buckle });
  },
  /** A pompon off a hat. */
  pompon: (kit, at) => coated(kit, ball(1.75), 'plush', { more: { colour: '#c9b28f', fibre: [0.7, 0.009, 0.16, 0.5] }, how: { per: 420, vary: 0.25, lean: 0.5, clump: 0.9 }, place: { parent: at, at: [0, 2.2, 0] } }),
  /** A corner of the bed's patchwork, folded twice: a cover for a small one. */
  quilt(kit, at) {
    const f = folds({ run: 14, layers: 3, gap: 1.9, sag: (u, z, k) => 0.22 * k * Math.sin(u * 0.33 + 0.6 * k) + 0.12 * Math.sin(z * 0.5 + k) });
    const puff = (u, v) => 0.42 * Math.abs(Math.sin(((u + 9) * Math.PI) / 9) * Math.sin(((v + f.long / 2) * Math.PI) / 9)) ** 0.45;
    coated(kit, sheet([18, f.long], [60, 170], 0.5, f.at, { puff }), 'cotton', { more: { tile: 'quilt', colour: undefined, fuzz: 0.25, tint: [0.2, 0.26, 0.42] }, place: { parent: at, at: [0, 0.85, 0] } });
  },
};
/** Where each stands: [x, z, how it is turned]. */
const CORNER = {
  mug: [-9.5, -4.5, -35], tumbler: [1.4, -8.5, 0], plant: [11, -12, 0], basket: [-21.5, -8, 20], sponge: [-7, 6.5, -14], towel: [7.5, 1.5, 8], spoon: [-1.2, 14.2, 74], jar: [20.5, -7, 40],
  eraser: [8.6, 12.9, 28], note: [17.8, 10.4, -12], matches: [-15.6, 9.4, 50], belt: [19.4, 1.4, 0], pompon: [-12.6, 2.5, 0], quilt: [-8, -18.5, 6],
};
export const proof = {
  ...BARE.desk, id: 'proof', him: [0, 0, 0], without: ['deskWall'], tiles: ['terry', 'foam', 'soil', 'quilt'],
  camera: { position: [2, 23, 35], target: [0.9, 1.0, 0.2], fov: 40, minHalfWidth: 0.56 },
  * build(kit) {
    const { only } = kit.state.flags.proof ?? {};
    for (const [name, [x, z, yaw]] of Object.entries(CORNER)) {
      if (only && !only.includes(name)) continue;
      const at = kit.group(kit.root, [x, 0, z], yaw);
      at.name = name;
      THINGS[name](kit, at);
      yield;
    }
  },
};
