import * as THREE from 'three';
import { OBJECT_DEFS } from '../../../../objects/defs.js';
import { JAR } from '../../../../objects/jar.js';
import { carve, folds, lump, merge, pipe, sheet, turned } from '../../world/shapes.js';
import { chance, coated, fibres, water } from '../../world/soft.js';
import { TILES } from '../../world/tiles.js';

/**
 * What lies on the table to be taken: each a thing of its own by the 3D's definition (src/objects/), its origin in the middle of its body, its measures and colours those of
 * src/objects/builders.js. `show(own, facts)` gets the flags of a thing: wet, full, loaded, used, and lies: the seat it has ('basin.edge', 'bowl.mush' …).
 */
const define = (id) => (id === 'jar' ? JAR : OBJECT_DEFS.find((one) => one.id === id));
/** The base's foam and terry at half their size: 64 spots to a cm are enough at this distance, and a quarter of the memory. */
export const FOAM = { ...TILES.foam, name: 'desk-foam', px: [512, 512] };
const TERRY = { ...TILES.terry, name: 'desk-terry', px: [512, 512] };
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const part = (flag) => (flag === true ? 1 : Number(flag) || 0);

/** A kitchen sponge, foam on a green pad, its corners gone round. Wet: dark, heavy, in a puddle of its own. */
export function* sponge(kit) {
  const { dense } = kit.level;
  const object = kit.group();
  const body = kit.group(object);
  const cell = dense > 0.8 ? 0.21 : dense > 0.5 ? 0.27 : 0.48;
  const worn = (p) => {
    const corner = smooth(0.62, 1, Math.abs(p.x) / 4.5) * smooth(0.5, 1, Math.abs(p.z) / 3.1);
    p.x *= 1 - 0.10 * corner;
    p.z *= 1 - 0.14 * corner;
    p.x += 0.08 * Math.sin(p.z * 1.7 + 1);
    p.z += 0.07 * Math.sin(p.x * 1.3);
  };
  const foam = kit.make('foam', { tile: FOAM, colour: '#e3bb45', surface: `
    float used = smoothstep(0.35, 0.75, at.cloud.g * 0.6 + at.fine.r * 0.5); s.tint *= 1.0 - 0.16 * used * vec3(0.4, 0.8, 1.6);
    s.tint *= 1.0 - 0.30 * smoothstep(-0.2, -0.8, at.local.y);` });
  kit.put(lump([9, 3, 6.2], 0.62, { cell, move: (p, n) => {
    worn(p);
    const bite = 0.09 * Math.sin(p.x * 2.1 + 2 * Math.sin(p.z * 1.3)) * Math.sin(p.z * 2.7 + p.y * 2) + 0.05 * Math.sin(p.x * 6.3 + p.y * 5) * Math.sin(p.z * 5.7);
    p.addScaledVector(n, bite - 0.05);
    // Pressed in by the thumb, and a corner bitten out.
    if (p.y > 0) p.y -= 0.34 * Math.exp(-((p.x - 1.4) ** 2) / 5 - ((p.z - 0.3) ** 2) / 2.4);
    const torn = Math.exp(-((p.x + 4.3) ** 2 + (p.z - 2.7) ** 2 + (p.y - 1.5) ** 2) / 0.8);
    p.addScaledVector(new THREE.Vector3(0.7, -0.5, -0.5), torn);
  } }).translate(0, 0.7, 0), foam, { parent: body, name: 'foam' });
  yield;
  const pad = { colour: '#48755a', tile: 'wool', scale: 0.55, soft: 0.1, fuzz: 0.1, rough: [0.8, 0], tint: [0.05, 0.16, 0.06], surface: 's.tint *= 0.55 + 0.75 * at.fine.r;' };
  const green = coated(kit, lump([9, 1.4, 6.2], 0.35, { cell: cell * 1.6, move: (p, n) => { worn(p); p.addScaledVector(n, 0.05 * Math.sin(p.x * 5 + p.z * 3) * Math.sin(p.z * 6.1)); } }), 'wool', {
    more: { ...pad, fibre: [0.2, 0.0075, 0.12, 0.3] }, how: { per: 60, lean: 1.1, vary: 0.5, pieces: 1, keep: (p, n) => (n.y > -0.6 && n.y < 0.8 ? 1 : 0) }, place: { parent: body, at: [0, -1.5, 0] },
  });
  const puddle = water(kit, { radius: 6.2, y: 0.02, deep: 0.35, colour: '#2a1a10', murk: 0.9, parent: object, at: [0.5, -2.2, 0.7], bend: (p, a) => {
    const k = 0.86 + 0.10 * Math.sin(a * 2 + 0.6) + 0.06 * Math.sin(a * 5 + 2) + 0.03 * Math.sin(a * 9);
    p.set(p.x * k, 0.075 - 0.30 * Math.max(0, p.y - 0.02), p.z * k * 0.78);
  } });
  kit.thing(define('sponge'), { object, show: (own, facts) => {
    const wet = part(own.wet);
    foam.set({ wet: 0.96 * wet });
    green.set({ wet });
    body.scale.set(1 + 0.05 * wet, 1 - 0.1 * wet, 1 + 0.05 * wet);
    body.position.y = -0.22 * wet;
    // What ran out of it lies on the table: not where it is held, or lies in the basin.
    puddle.mesh.visible = wet > 0.3 && !own.lies && !(facts?.marks?.sponge?.at?.[2] > 0.5);
    puddle.mesh.scale.setScalar(0.72 + 0.28 * wet);
  } });
  yield;
}

/** The enamel basin, white with a blue rim, chipped where it hit the tap. */
export function* basin(kit) {
  const { dense } = kit.level;
  const object = kit.group();
  const sides = Math.round(80 * Math.max(0.55, dense));
  // It was dropped: its rim is no circle any more.
  const bend = (p, a) => {
    const k = 1 + smooth(-2, 3, p.y) * (0.012 * Math.sin(2 * a + 0.6) - 0.022 * Math.exp(-(((a - 4.1) / 0.3) ** 2)));
    p.x *= k;
    p.z *= k;
  };
  const chips = `
    vec2 round_ = vec2(atan(at.local.x, at.local.z), at.local.y);
    float high_ = at.local.y + 0.05 * bumps(vec2(at.local.x, at.local.z) * 1.3 + 40.0, ivec2(256), 4);
    float blue = smoothstep(2.36, 2.44, high_);
    s.tint = mix(s.tint, hex(0x33569a) * (0.85 + 0.3 * at.fine.g), blue);
    float chip = 0.0, bite_, ragged = 0.45 * rough(at.local.xz * 2.1 + at.local.yy + 30.0, ivec2(512), 4, 9);
    vec3 where_[5] = vec3[5](vec3(-2.59, 3.2, 0.55), vec3(-1.44, 3.3, 0.34), vec3(2.09, 2.9, 0.42), vec3(-0.39, 3.2, 0.7), vec3(-2.19, -2.6, 0.5));
    for (int i = 0; i < 5; i++) { float da = round_.x - where_[i].x; da -= 6.2832 * floor(da / 6.2832 + 0.5); bite_ = length(vec2(da * length(at.local.xz), at.local.y - where_[i].y)) / where_[i].z + ragged; chip = max(chip, 1.0 - smoothstep(0.93, 1.0, bite_)); chip = max(chip, 0.45 * (1.0 - smoothstep(1.0, 1.22, bite_)) * step(1.0, bite_)); }
    float iron = smoothstep(0.5, 0.75, chip);
    s.tint = mix(s.tint, hex(0xcfc9bd), 0.6 * step(0.02, chip) * (1.0 - iron));
    s.tint = mix(s.tint, mix(hex(0x231c20), hex(0x6a3a22), smoothstep(0.35, 0.7, at.fine.r)), iron); s.rough = mix(s.rough, 0.75, iron); s.coat *= 1.0 - iron; s.shine = mix(s.shine, 0.04, iron);`;
  const outside = [[0, -3.1], [5.6, -3.1, 0.1], [5.9, -3.5, 0.12], [6.5, -3.5, 0.2], [6.75, -2.7, 0.5], [8.55, 2.45, 0.6], [9.15, 2.75, 0.25], [9.3, 3.02, 0.14], [9.1, 3.25, 0.16], [8.75, 3.1, 0.12]];
  const inside = [[8.75, 3.1], [8.3, 2.75, 0.4], [6.35, -2.35, 1.1], [0, -2.6]];
  kit.put(turned(outside, { sides, bend, parts: dense > 0.5 ? 3 : 2 }), kit.make('enamel', { surface: chips, age: [0, 0.2, 0.7, 0.1] }), { parent: object, turn: [0, 180, 0], name: 'tub' });
  // Its inside: a line where the water always stands; what lies under it is seen through water, and moves with the basin.
  const well = kit.make('enamel', { colour: '#dfe3e2', water: 0, age: [0, 0, 0.8, 0.15], surface: `${chips.split('float chip')[0]}
    if (at.local.y > 1.4 && at.local.y < 2.6) { float ring_ = smoothstep(0.32, 0.05, abs(at.local.y - 2.0 + 0.14 * bumps(at.local.xz * 0.8 + 20.0, ivec2(256), 6))) * (0.5 + 0.5 * at.fine.r);
    s.tint = mix(s.tint, s.tint * vec3(0.72, 0.64, 0.5), 0.75 * ring_); s.rough = mix(s.rough, 0.5, ring_); }
    // Its floor has no way round: clouds from above.
    float floor_ = smoothstep(-1.9, -2.2, at.local.y); tilt *= 1.0 - floor_;
    if (floor_ > 0.0) { s.tint = mix(s.tint, uColour * (0.90 + 0.10 * rough(at.local.xz * 0.3 + 20.0, ivec2(256), 4, 12)), floor_);
    float rub = scratches(at.local.xz / 2.2 + 9.0, ivec2(64), 7, 0.5, 0.0, 6.28, 0.012) * step(at.local.y, -2.2); s.tint *= 1.0 - 0.25 * rub; }` });
  kit.put(turned(inside, { sides, bend: (p, a) => bend(p, a + Math.PI), parts: 4 }), well, { parent: object, name: 'well' });
  const skin = water(kit, { radius: 7.93, y: 1.8, deep: 4.2, colour: '#9db8b0', murk: 0.04, parent: object, bend: (p, a) => bend(p, a + Math.PI) });
  skin.set({ ripple: 0.22 });
  // Suds along the edge, a few bubbles.
  const random = chance(8);
  const suds = [];
  for (let i = 0; i < Math.round(30 * Math.max(0.4, dense)); i++) {
    const a = 3.6 + 1.5 * (random() + random() - 1), r = 7.72 - 0.9 * random() ** 2, s = 0.10 + 0.22 * random() ** 2;
    suds.push([new THREE.SphereGeometry(s, 10, 5, 0, 6.2832, 0, 1.7), { at: [r * Math.sin(a), 1.80, r * Math.cos(a)] }]);
  }
  const foam = dense > 0.5 && kit.put(merge(suds), kit.make('glass', { colour: '#f2f4f0', coat: 1, rough: [0.75, 0.06], age: [0, 0, 0, 0] }), { parent: object, casts: false, seen: false, order: 3, name: 'suds' });
  const at = new THREE.Vector3();
  let level = 0;
  const follow = () => {
    const y = object.getWorldPosition(at).y + 1.8;
    if (y !== level) well.set({ water: (level = y) });
  };
  kit.every(follow);
  kit.thing(define('basin'), { object, show: (own) => {
    const has = own.full === undefined || part(own.full) > 0;
    skin.mesh.visible = has;
    if (foam) foam.visible = has;
    level = has ? null : 0;
    if (!has) well.set({ water: -1e4 });
    else follow();
  } });
  yield;
}

/** A small towel, four times on itself, stiff from washing. */
export function* towel(kit) {
  const { dense } = kit.level;
  const object = kit.group();
  const f = folds({ run: 7.7, layers: 4, gap: 0.86, sag: (u, z, k) => 0.10 * k * Math.sin(u * 0.55 + 1 + k) + 0.05 * Math.sin(z * 0.9 + k * 2) - 0.05 * k * smooth(3.4, 5.5, Math.abs(u)) + (k > 2.9 ? 0.5 * smooth(2.6, 5.2, u - z * 0.35) ** 2 : 0) });
  // No two layers end at one place.
  const shape = sheet([10.7, f.long], [Math.round(22 * Math.max(0.5, dense)), Math.round(88 * Math.max(0.5, dense))], 0.52, (u, v) => {
    const p = f.at(u, v), k = f.layer(v);
    return [p[0] * (1 + 0.012 * Math.sin(k * 2.6)) + [0.1, -0.16, 0.2, -0.05][k] + 0.1 * Math.sin(p[2] * 0.8 + k), p[1], p[2] + [0, 0.12, -0.1, 0.1][k] + 0.12 * Math.sin(p[0] * 0.6 + k * 1.7)];
  });
  const pattern = `
    float x_ = min(at.cm.x, 10.7 - at.cm.x);
    float band = smoothstep(0.06, 0.0, abs(x_ - 1.75) - 0.46) + smoothstep(0.05, 0.0, abs(x_ - 2.62) - 0.09);
    s.tint = mix(s.tint, s.tint * vec3(0.66, 0.24, 0.20) * 1.15, clamp(band, 0.0, 1.0));
    float hem = smoothstep(0.62, 0.52, x_);
    s.tint *= 1.0 - 0.35 * smoothstep(0.07, 0.0, abs(x_ - 0.58)); s.deep *= 1.0 - 0.35 * smoothstep(0.10, 0.0, abs(x_ - 0.58));
    float old = smoothstep(0.45, 0.85, at.cloud.b * 0.7 + at.fine.g * 0.4); s.tint *= mix(vec3(1.0), vec3(0.86, 0.80, 0.70), old);`;
  const outer = (p, n) => (p.y > 2.35 && n.y > 0.1 ? 1 : Math.abs(n.y) < 0.75 && n.z > 0.3 ? 0.9 : Math.abs(n.x) > 0.5 ? 0.8 : 0);
  const cloth = coated(kit, shape, 'terry', { more: { tile: TERRY, colour: '#dfcb9c', fuzz: 0.4, tint: [0.62, 0.5, 0.3], surface: pattern, fibre: [0.16, 0.0155, 0.12, 0.45] }, how: { per: dense > 0.5 ? 38 : 20, lean: 0.95, vary: 0.55, clump: 0.22, pieces: 1, keep: outer }, place: { parent: object, at: [0, -1.5, 0] } });
  // Threads that came out.
  if (dense > 0.5) kit.put(merge([[[5.2, 1.2, 1.2], [5.7, 1.0, 1.7], [6.0, 0.3, 1.6], [6.5, -0.2, 2.2]], [[-5.3, 0.4, -1], [-5.9, 0.5, -0.8], [-6.0, -0.4, -0.2]], [[2.2, 1.6, 4.0], [2.4, 1.4, 4.7], [2.9, 0.6, 4.6]]].map((line) => [pipe(line, 0.022, { sides: 4, steps: 14 })])), kit.make('cotton', { colour: '#d8c79f' }), { parent: object, name: 'threads' });
  kit.thing(define('towel'), { object, show: (own) => {
    const wet = part(own.wet);
    cloth.set({ wet });
    object.scale.y = 1 - 0.08 * wet;
  } });
  yield;
}

/** The brush on its back, some bristles gone, Gotchii's hair in it. */
export function* brush(kit) {
  const { dense } = kit.level;
  const object = kit.group();
  // Half how wide it is along x: a head, a neck, a handle that swells, its end round.
  const wide = (x) => {
    const head = 3.3 * Math.sqrt(Math.max(0, 1 - ((x + 4) / 4.45) ** 2));
    const grip = (0.82 + 0.36 * smooth(1.5, 6.4, x)) * Math.sqrt(Math.max(0, 1 - (Math.max(0, x - 6.9) / 1.22) ** 2));
    const neck = x > -1.6 ? grip * smooth(-2.4, -0.6, x) : 0;
    return Math.max(head, neck + 0.55 * Math.exp(-(((x - 0.25) / 0.75) ** 2)) * (x > -0.4 ? 1 : 0));
  };
  const cell = dense > 0.8 ? 0.3 : dense > 0.5 ? 0.36 : 0.62;
  const wood = lump([16.55, 1.5, 6.6], 0.5, { cell });
  carve(wood, (p) => {
    p.x -= 0.17;
    const k = wide(p.x) / 3.3;
    // The rim of a lump is round already: only what it is wide changes.
    p.z *= Math.max(0.02, k);
    p.y *= 1 - 0.18 * smooth(0.6, 0.98, Math.abs(p.z) / Math.max(0.1, wide(p.x)));
    p.y += 0.16 * Math.sin(smooth(-1, 8, p.x) * 3.14);
  });
  const paint = kit.make('paint', { colour: '#5c4c69', edges: true, under: '#b98a5c', age: [0.82, 0.25, 0.7, 0], rough: [0.75, 0.04], coat: 0.15, tint: [0.14, 0.08, 0.18], surface: `
    float grip_ = smoothstep(2.6, 5.4, at.local.x) * smoothstep(8.1, 6.4, at.local.x) * smoothstep(0.42, 0.62, at.fine.r + 0.35 * at.cloud.a);
    float line_ = 0.75 + 0.35 * bumps(vec2(at.local.x * 0.7, at.local.z * 9.0) + 40.0, ivec2(512), 3);
    s.tint = mix(s.tint, hex(0xb58759) * line_, grip_); s.rough = mix(s.rough, 0.6, grip_);
    float hole = length(vec2(at.local.x - 7.15, at.local.z)); s.tint *= 1.0 - 0.96 * smoothstep(0.36, 0.30, hole); s.deep *= 1.0 - smoothstep(0.38, 0.28, hole);
    s.coat *= smoothstep(0.30, 0.40, hole); s.shine *= smoothstep(0.30, 0.40, hole);` });
  kit.put(wood, paint, { parent: object, at: [0, -1.22, 0], name: 'wood' });
  // A cushion of rubber, and the tufts in it.
  const cushion = lump([7.4, 0.7, 5.3], 0.33, { cell: cell * 1.4, move: (p) => {
    const k = Math.sqrt(Math.max(0, 1 - (p.x / 3.75) ** 2));
    p.z *= Math.max(0.03, k);
    p.y += 0.22 * (1 - (p.x / 3.7) ** 2) * (1 - Math.min(1, (p.z / 2.65) ** 2));
  } });
  kit.put(cushion, kit.make('rubber', { colour: '#4a4048', age: [0, 0.32, 0.6, 0] }), { parent: object, at: [-4, -0.42, 0], name: 'cushion' });
  yield;
  const random = chance(19);
  const [spots, holes] = [[], []];
  for (let x = -3.1; x <= 3.15; x += 0.62) for (let z = -2.1; z <= 2.15; z += 0.6) {
    if ((x / 3.35) ** 2 + (z / 2.3) ** 2 > 1) continue;
    const foot = new THREE.Vector3(x - 4 + 0.06 * (random() - 0.5), 0.08 - 0.05 * (x / 3) ** 2, z + 0.06 * (random() - 0.5));
    holes.push(foot);
    // Tufts that are gone, and some that are half gone.
    const left = random();
    if (left < 0.13) continue;
    const bent = new THREE.Vector3(random() - 0.5, 0, random() - 0.5).multiplyScalar(left < 0.3 ? 0.9 : 0.24);
    const many = Math.round((left < 0.3 ? 9 : 20) * Math.max(0.5, dense));
    for (let i = 0; i < many; i++) {
      const [a, r] = [random() * 6.283, 0.13 * Math.sqrt(random())];
      const n = new THREE.Vector3(x * 0.05 + r * 1.1 * Math.cos(a), 1, z * 0.08 + r * 1.1 * Math.sin(a)).add(bent).normalize();
      spots.push({ p: foot.clone().add(new THREE.Vector3(r * Math.cos(a), 0, r * Math.sin(a))), n, uv: [x, z], long: 0.86 + 0.16 * random() });
    }
  }
  fibres(kit, null, kit.make('bristle', {
    colour: '#8a6038', soft: 0.1, through: 0.04, fibre: [1.95, 0.0145, 0.10, 0.85],
    // Boar: no two tufts of one brown, the tips lighter where they split; and deep between them no light comes.
    surface: 's.tint *= 0.62 + 0.75 * at.fine.r + 0.35 * at.fine.b; s.tint = mix(s.tint, vec3(0.52, 0.38, 0.22), 0.55 * smoothstep(0.72, 1.0, vAlong)); s.shine = 0.03;',
  }), { spots, lean: 0.05, vary: 0.10, pieces: dense > 0.5 ? 3 : 2, parent: object, name: 'bristles' });
  if (dense > 0.5) kit.put(merge(holes.map((p) => [new THREE.CircleGeometry(0.16, 8).rotateX(-Math.PI / 2), { at: [p.x, p.y + 0.012, p.z] }])), kit.make('rubber', { colour: '#1c171b' }), { parent: object, casts: false, name: 'holes' });
  // His hair, wound round the tufts and hanging out: the brown of his own.
  const hairs = [];
  const tone = kit.make('wool', { colour: '#4a2f2b', tile: 'plastic', fuzz: 0.2, soft: 0.2, rough: [0.5, 0.1], shine: 0.05 });
  for (let i = 0; i < Math.round(36 * Math.max(0.35, dense)); i++) {
    const [a0, turns, r0] = [random() * 6.28, 0.5 + 1.1 * random(), 0.8 + 1.5 * random()];
    const [cx, cz, up] = [-4 + 1.6 * (random() - 0.5), 0.8 * (random() - 0.5), 0.45 + 0.9 * random()];
    const out = random() < 0.35;
    const points = Array.from({ length: 9 }, (_, k) => {
      const t = k / 8, a = a0 + t * turns * 6.28, r = r0 * (1 + 0.3 * Math.sin(t * 7 + i) + 0.12 * Math.sin(t * 17 + i * 3)) * (out ? 1 + 0.8 * t * t : 1);
      return [cx + 1.35 * r * Math.cos(a), up + 0.30 * Math.sin(t * 9 + i * 2) + 0.12 * Math.sin(t * 23 + i) + (out ? 0.8 * t - 1.6 * t ** 4 : 0), cz + 0.85 * r * Math.sin(a)];
    });
    hairs.push([pipe(points, 0.0135, { sides: 3, steps: dense > 0.8 ? 30 : 20 })]);
  }
  kit.put(merge(hairs), tone, { parent: object, name: 'his-hair' });
  kit.thing(define('brush'), { object });
  yield;
}

/** A spoon somebody bent, and bent back. Loaded: a heap of mush in it. */
export function* spoon(kit, world, { mush }) {
  const { dense } = kit.level;
  const object = kit.group();
  const [long, tip] = [15.5, -7.9];
  // t: cm from the end of the handle; the bowl lies toward -X.
  const line = (t) => {
    const bent = 0.14 * Math.sin(t * 1.5) * smooth(8.8, 6.6, t) * smooth(1, 3.5, t);
    return -0.02 + 1.0 * smooth(0.4, 6.4, t) * smooth(10.4, 7.4, t) - 0.84 * smooth(4.2, 0, t) + bent;
  };
  const shape = sheet([1, long], [Math.round(14 * Math.max(0.6, dense)), Math.round(76 * Math.max(0.42, dense))], 0.13, (u, v) => {
    const t = Math.max(0, v + long / 2), e = Math.min(1, Math.max(-1, (t - 12.35) / 3.15));
    const bowl = t > 9.2 ? Math.sqrt(Math.max(0, 1 - e * e)) : 0;
    const stem = t < 10.6 ? 0.34 + 0.52 * smooth(5.6, 0.8, t) * (t < 0.8 ? Math.sqrt(Math.max(0.03, 1 - (1 - t / 0.8) ** 2)) : 1) : 0.02;
    const half = Math.max(2.25 * bowl * (1 - 0.16 * e), stem);
    const s = u * 2, deep = 0.92 * bowl ** 1.4 * (1 - s * s);
    // A ridge down the handle, pressed into it.
    const ridge = 0.05 * smooth(0.35, 0, Math.abs(Math.abs(s) - 0.62)) * smooth(7, 5, t) * smooth(0.4, 1.2, t);
    return [tip + long - t, line(t) + 0.05 * smooth(9.4, 11, t) - deep + ridge + 0.1 * s * smooth(9, 4, t) * 0.4, s * half];
  });
  kit.put(shape, kit.make('steel', { colour: '#c6c8c9', rough: [0.8, 0.01], side: THREE.DoubleSide, age: [0, 0.04, 0.9, 0], surface: `
    float mark = scratches(at.local.xz / 1.7 + 12.0, ivec2(64), 7, 0.6, 0.0, 6.28, 0.007); s.rough += 0.22 * mark; s.tint *= 1.0 - 0.25 * mark;
    float dull = smoothstep(0.35, 0.8, rough(at.local.xz * 0.55 + 30.0, ivec2(256), 4, 8) + 0.35); s.rough += 0.10 * dull; s.tint *= 1.0 - 0.10 * dull;
    float film = smoothstep(-3.2, -5.6, at.local.x) * smoothstep(-0.2, 0.9, rough(at.local.xz * 1.2 + 11.0, ivec2(256), 4, 5) + 0.1); s.tint *= 1.0 - 0.22 * film; s.rough += 0.20 * film;` }), { parent: object, name: 'steel' });
  const heap = lump([5.3, 1.3, 3.8], 0.6, { cell: dense > 0.8 ? 0.22 : 0.45, move: (p, n) => {
    const r = Math.hypot(p.x / 2.65, p.z / 1.9);
    p.y = p.y > 0 ? 0.62 * Math.max(0, 1 - r * r) ** 0.6 + 0.10 * Math.sin(p.x * 3.3 + p.z) * Math.sin(p.z * 3.9 + 1) * (1 - Math.min(1, r)) + 0.06 : -0.62 * Math.max(0, 1 - r * r);
    const k = r > 0.92 ? 0.92 / r : 1;
    p.x *= k;
    p.z *= k;
    p.addScaledVector(n, 0.05 * Math.sin(p.x * 7) * Math.sin(p.z * 6 + p.x));
  } });
  const load = kit.put(heap, mush, { parent: object, at: [-4.75, -0.34, 0], name: 'load' });
  kit.thing(define('spoon'), { object, show: (own) => {
    load.visible = part(own.loaded) > 0 || part(own.full) > 0;
    load.scale.setScalar(0.6 + 0.4 * Math.max(part(own.loaded), part(own.full)));
  } });
  yield;
}

/** What he eats: grain boiled soft, thick, still warm, with a skin that begins to set. */
export const cook = (kit) => kit.make('plaster', { colour: '#c2a26a', rough: [0.5, 0.05], bump: 1.1, through: 0.35, coat: 0.55, coatRough: 0.22, drinks: 0.2, age: [0, 0, 0, 0], tint: [0.5, 0.35, 0.15], surface: `
  vec4 grain_ = cells(at.local.xz * 1.9 + at.local.yy * 0.6 + 40.0, ivec2(512), 5, 1.0);
  vec3 toss_ = rand(ivec2(grain_.z * 911.0, 2), 6);
  float flake = smoothstep(0.62, 0.25, grain_.x) * step(0.25, toss_.x);
  s.tint = mix(s.tint * 0.92, s.tint * mix(vec3(1.22, 1.16, 1.06), vec3(0.80, 0.68, 0.52), toss_.y), 0.6 * flake);
  tilt += 0.45 * (grain_.xy - vec2(0.35)) * flake; s.deep *= 0.82 + 0.18 * flake; s.coat *= 0.55 + 0.7 * at.fine.r;` });

/** The bowl: blue glaze, thin and white at the rim, and in it the mush, dug into once. */
export function* bowl(kit, world, { mush }) {
  const { dense } = kit.level;
  const object = kit.group();
  const sides = Math.round(84 * Math.max(0.5, dense));
  const outside = [[0, -2.35], [2.8, -2.35, 0.08], [3.0, -2.6, 0.08], [3.4, -2.6, 0.12], [3.5, -2.1, 0.2], [5.1, -0.3, 1.6], [5.85, 2.1, 0.8], [6.05, 2.4, 0.1], [5.9, 2.55, 0.1], [5.68, 2.4, 0.1], [5.1, 0.2, 1.4], [3.2, -1.5, 1.2], [0, -1.9]];
  const glaze = kit.make('glaze', { colour: '#4a6e9e', age: [0, 0.1, 0.35, 0], coat: 0.3, coatRough: 0.08, surface: `
    float in_ = smoothstep(0.1, -0.1, dot(flat_.xz, at.local.xz));
    float rim_ = smoothstep(2.12, 2.36, at.local.y + 0.10 * bumps(at.local.xz * 1.1 + 30.0, ivec2(256), 4));
    s.tint = mix(s.tint, hex(0xd9d8cd), 0.90 * rim_); s.tint = mix(s.tint, s.tint * vec3(0.85, 0.72, 0.58), 0.6 * smoothstep(2.47, 2.54, at.local.y));
    float wheel = 0.5 + 0.5 * sin(at.local.y * 15.0 + 1.5 * bumps(at.local.xz * 0.6 + 9.0, ivec2(256), 3)); s.tint *= 0.93 + 0.12 * wheel;
    float raw = smoothstep(-2.38, -2.46, at.local.y); s.tint = mix(s.tint, hex(0xb58a63), raw); s.rough = mix(s.rough, 0.9, raw); s.coat *= 1.0 - raw;
    float chip = 1.0 - smoothstep(0.30, 0.36, length(vec2(at.local.x + 3.45, at.local.y - 2.5) * vec2(1.0, 0.8)) + 0.12 * bumps(at.local.xy * 4.0 + 20.0, ivec2(256), 8)) ; chip *= step(at.local.z, 0.0);
    s.tint = mix(s.tint, hex(0xc4a486), chip); s.rough = mix(s.rough, 0.85, chip); s.coat *= 1.0 - chip;` });
  const bend = (p, a) => { const k = 1 + 0.007 * Math.sin(2 * a + 1) * smooth(-2, 2, p.y); p.x *= k; p.z *= k; p.y += 0.04 * Math.sin(3 * a) * smooth(1, 2.4, p.y); };
  kit.put(turned(outside, { sides: dense > 0.5 ? sides : 30, parts: 2, bend }), glaze, { parent: object, turn: [0, 180, 0], name: 'glaze' });
  yield;
  // The mush: a disc of rings that a spoon went through.
  const rings = dense > 0.8 ? 26 : 14;
  const line = Array.from({ length: rings + 1 }, (_, i) => [5.42 * (1 - i / rings) + 1e-5, 0]);
  const food = turned(line, { sides: dense > 0.8 ? 72 : 40, parts: 1, bend: (p) => {
    const r = Math.hypot(p.x, p.z);
    const heap = 0.72 * Math.exp(-((p.x + 0.8) ** 2 + (p.z + 0.6) ** 2) / 5.5);
    const dug = 0.62 * Math.exp(-((p.x - 2.0) ** 2) / 2.2 - ((p.z - 1.7) ** 2) / 1.1);
    const lumps = 0.10 * Math.sin(p.x * 2.6 + 1.6 * Math.sin(p.z * 1.7)) * Math.sin(p.z * 2.9 + 0.8 * Math.sin(p.x * 2)) + 0.05 * Math.sin(p.x * 6.1 + p.z * 2) * Math.sin(p.z * 5.3);
    const wave = 0.10 * Math.exp(-(((r - 3.9) / 0.5) ** 2));
    p.y = 1.15 + heap - dug + (lumps + wave) * smooth(5.4, 4.4, r) + 0.16 * smooth(4.7, 5.4, r) * (0.6 + 0.4 * Math.sin(Math.atan2(p.x, p.z) * 3 + 1));
  } });
  const level = kit.put(food, mush, { parent: object, name: 'mush' });
  // A drop that ran over the rim, and what dried on the inside.
  const drop = pipe([[4.35, 2.15, 3.35], [4.62, 2.62, 3.56], [4.78, 2.35, 3.7], [4.62, 1.5, 3.56], [4.36, 0.75, 3.36], [4.25, 0.45, 3.28]], (t) => 0.13 + 0.20 * smooth(0.45, 0.92, t) * smooth(1.02, 0.93, t) + 0.10 * smooth(0.3, 0, t), { sides: 8, steps: 20, flat: 1.1 });
  kit.put(drop, mush, { parent: object, name: 'drop' });
  kit.thing(define('bowl'), { object, show: (own) => {
    const full = own.full === undefined ? 1 : part(own.full);
    level.visible = full > 0;
    level.position.y = -1.7 * (1 - full);
    level.scale.set(1 - 0.36 * (1 - full), 1, 1 - 0.36 * (1 - full));
  } });
  yield;
}

/** The colours of the sweets, as in src/objects/jar.js, as they are boiled: base, stripe. */
const FLAVOURS = ['#b93a34', '#ead6be', '#dfae3a', '#f0e3b6', '#38704e', '#c3d8a6', '#e2d3c4', '#c0566d', '#523d84', '#bba6d4', '#cf7230', '#efd29c'];
/** The jar of candies: thick old glass, poured, and twelve striped boiled sweets that lie as in the 3D. */
export function* jar(kit) {
  const { dense } = kit.level;
  const object = kit.group();
  const H = 5.2;
  const sides = Math.round(60 * Math.max(0.5, dense));
  const swim = (p, a, t) => { const k = 1 + 0.006 * Math.sin(3 * a + p.y * 0.8) + 0.004 * Math.sin(5 * a + t); p.x *= k; p.z *= k; };
  const outside = [[0, -H + 0.25], [2.4, -H + 0.2, 0.2], [3.0, -H, 0.25], [3.7, -H + 0.5, 0.5], [3.7, 2.6, 1.0], [2.95, 3.75, 0.5], [2.95, 4.3, 0.2], [3.35, 4.55, 0.2], [3.35, 5.05, 0.24], [2.75, 5.2, 0.12]];
  const inside = [[2.75, 5.2], [2.6, 4.9, 0.15], [2.6, 3.7, 0.4], [3.36, 2.5, 0.9], [3.36, -H + 1.0, 0.6], [0, -H + 0.75]];
  const glass = (more) => kit.make('glass', { colour: '#c6dcd2', coat: 0, rough: [0.34, 0.02], age: [0, 0.12, 0.32, 0], bump: 2.2, ...more });
  // The glass is thick at its foot and its lip: more of its own green there.
  const green = 'float thick_ = smoothstep(-4.0, -5.0, at.local.y) + 0.6 * smoothstep(4.0, 4.6, at.local.y); light += tint * vec3(0.55, 0.85, 0.72) * 0.16 * thick_ * roomDiffuse(vPoint, flat_); cover = max(cover, 0.22 * thick_);';
  const put = (line, material, order) => kit.put(turned(line, { sides, bend: swim, parts: dense > 0.5 ? 3 : 2 }), material, { parent: object, turn: [0, 180, 0], casts: false, seen: false, order });
  if (dense > 0.5) put(outside, glass({ side: THREE.BackSide, surface: `f *= 0.6; ${green}` }), 1);
  const sweets = [];
  const random = chance(77);
  for (let n = 0; n < 12; n++) {
    // `heap` of src/objects/jar.js: four to a layer, each turned against the one below.
    const layer = Math.floor(n / 4), angle = (n % 4) * (Math.PI / 2) + layer * (Math.PI / 4) + 0.3, out = 1.8 + 0.08 * ((n * 7) % 3);
    const one = new THREE.SphereGeometry(1.25, dense > 0.8 ? 26 : dense > 0.5 ? 18 : 13, dense > 0.8 ? 16 : dense > 0.5 ? 11 : 8);
    const { uv } = one.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.998 + n * 2 + 0.001, uv.getY(i));
    sweets.push([one, { at: [out * Math.cos(angle), 0.9 - H + 1.25 + layer * 1.95, out * Math.sin(angle)], size: [1, 0.96 + 0.03 * random(), 1.01], turn: [(0.6 + n * 1.7) * 57.3, n * 2.3 * 57.3, (0.4 + n * 0.9) * 57.3] }]);
  }
  const boiled = kit.make('plaster', { colour: '#ffffff', bump: 0.25, rough: [0.4, 0], through: 0.28, coat: 0.55, coatRough: 0.16, shine: 0.05, age: [0, 0, 0, 0], drinks: 0, tint: [0.45, 0.3, 0.22],
    own: 'uniform vec3 uFlavour[12];', uniforms: { uFlavour: { value: FLAVOURS.map((c) => new THREE.Color(c)) } }, surface: `
    int which_ = int(floor(at.cm.x / 2.0)) % 6;
    vec2 ball_ = vec2(at.cm.x - 2.0 * floor(at.cm.x / 2.0), at.cm.y);
    float wind = ball_.x * 7.0 + 1.1 * (ball_.y - 0.5) + 0.05 * sin(ball_.y * 9.0 + ball_.x * 12.566);
    float stripe_ = smoothstep(0.30, 0.27, abs(fract(wind) - 0.5) * 1.35);
    vec3 base_ = mix(uFlavour[which_ * 2], uFlavour[which_ * 2 + 1], stripe_);
    float sugar = smoothstep(0.50, 0.85, at.fine.r + 0.35 * at.form.a);
    s.tint = base_ * (0.88 + 0.22 * at.fine.g); s.through = 0.30 * base_; s.fuzz = vec3(0.04);
    s.tint = mix(s.tint, vec3(0.72, 0.69, 0.64), 0.30 * sugar); s.rough = mix(s.rough, 0.85, 0.7 * sugar); s.coat *= 1.0 - 0.8 * sugar;` });
  kit.put(merge(sweets), boiled, { parent: object, name: 'sweets' });
  yield;
  // Sugar and crumbs at the bottom.
  if (dense > 0.5) kit.put(merge(Array.from({ length: Math.round(70 * dense) }, () => { const a = random() * 6.28, r = 3.0 * Math.sqrt(random()), s = 0.02 + 0.03 * random(); return [new THREE.OctahedronGeometry(s), { at: [r * Math.cos(a), -H + 0.79 + s * 0.4, r * Math.sin(a)], turn: [random() * 360, random() * 360, 0] }]; })), kit.make('plaster', { colour: '#c9bca6', age: [0, 0, 0, 0] }), { parent: object, casts: false, name: 'sugar' });
  put(inside, glass({ surface: 'f *= 0.55;' }), 3);
  put(outside, glass({ surface: green }), 4);
  // A shadow as faint as that of glass: its foot, its shoulder and its lip.
  for (const line of [[[2.6, -H], [3.5, -H], [3.6, -H + 0.7], [2.6, -H + 0.7]], [[2.8, 4.5], [3.3, 4.5], [3.3, 5.1], [2.8, 5.1]]]) kit.put(turned(line, { sides: 36, parts: 1 }), glass(), { parent: object, seen: false }).layers.disable(0);
  kit.thing(define('jar'), { object });
  yield;
}
