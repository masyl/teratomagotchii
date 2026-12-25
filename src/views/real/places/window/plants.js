import * as THREE from 'three';
import { SILL_PROPS } from '../../../../room/sillPlan.js';
import { lump, merge, pipe } from '../../world/shapes.js';
import { turned } from './round.js';
import { LEAF, chance, leaf, water } from '../../world/soft.js';

/**
 * What grows on the sill (src/room/plant.js, sill.js): the geranium, which drinks, hangs when it is thirsty and grows in three days; and the avocado in its old mustard
 * glass. Both stand fast. `flags.plant`: { water: 0..1, grown: 0..1 }.
 */
const STEMS = [
  { tip: [-1.4, 15, 0.6], more: 3.5, flower: [0.35, 0.55] },
  { tip: [1.8, 12.5, -0.6], more: 4, flower: [0.6, 0.8] },
  { tip: [0.4, 18, -1.2], more: 4.5, flower: [-1, 0] },
  { tip: [-2.3, 13.5, -1], more: 1, comes: [0.15, 0.5] },
  { tip: [2.3, 16, 1.4], more: 1.5, comes: [0.45, 0.8], flower: [0.82, 1] },
];
const at = (id) => SILL_PROPS.find((one) => one.id === id);
const ramp = ([a, b], v) => THREE.MathUtils.clamp((v - a) / (b - a), 0, 1);

/** A leaf of a geranium: round, seven soft lobes, a notch at its stalk, not flat. uv: cm from the stalk, `id` × 40 to the side. */
function lobed(wide, id, random, dense) {
  const [rings, turns] = [Math.max(3, Math.round(4 * dense)), Math.max(21, Math.round(35 * dense))];
  const [position, uv, index] = [[], [], []];
  const [wave, cup, phase] = [0.05 + 0.06 * random(), 0.10 + 0.20 * random(), random() * 6];
  for (let j = 0; j <= rings; j++) for (let i = 0; i <= turns; i++) {
    const [t, a] = [j / rings, (i / turns) * Math.PI * 2];
    // a = 0 lies at the notch.
    const notch = 1 - 0.62 * Math.exp(-(Math.min(a, Math.PI * 2 - a) ** 2) / 0.05);
    const lobe = 1 + 0.055 * Math.cos(a * 7 + Math.PI);
    const r = (wide / 2) * t * notch * (1 - (1 - 1) * t) * (1 + (lobe - 1) * t * t) * (1 + 0.10 * Math.cos(a - Math.PI));
    const [x, z] = [r * Math.sin(a), -r * Math.cos(a)];
    const y = cup * r * t - 0.10 * t * t * wide * 0.5 + wave * t * t * (Math.sin(a * 3 + phase) + 0.4 * Math.sin(a * 5 - phase)) - 0.05 * Math.cos(a * 7) * t * r;
    position.push(x, y, z);
    uv.push(x + id * 40, z);
    if (j < rings && i < turns) {
      const o = j * (turns + 1) + i;
      index.push(o, o + turns + 1, o + 1, o + 1, o + turns + 1, o + turns + 2);
    }
  }
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
const LOBED = /* glsl */ `
  float id = floor((at.cm.x + 20.0) / 40.0); vec2 q = vec2(at.cm.x - id * 40.0, at.cm.y); vec3 own_ = rand(ivec2(int(id), 5), 3);
  float r = length(q), turn_ = atan(q.x, -q.y);
  // Seven ribs from the stalk, and side veins from each.
  float k = turn_ / 6.2831853 * 7.0, rib = abs(fract(k) - 0.5) / 7.0 * 6.2831853 * r;
  float veins = smoothstep(0.055, 0.015, rib) * smoothstep(2.6, 0.8, r);
  float off = fract(r * 1.9 - rib * 1.4 + own_.x); veins = max(veins, 0.55 * smoothstep(0.10, 0.02, abs(off - 0.5)) * smoothstep(0.02, 0.10, rib));
  // The dark band these are known by.
  float band = smoothstep(0.75, 1.05, r + 0.10 * cos(turn_ * 7.0)) * smoothstep(1.62, 1.25, r + 0.12 * cos(turn_ * 7.0));
  s.tint *= mix(vec3(0.82, 0.92, 0.75), vec3(1.25, 1.12, 0.95), own_.y) * (0.82 + 0.36 * at.fine.r);
  s.tint = mix(s.tint, s.tint * vec3(0.72, 0.52, 0.42), band * (0.35 + 0.45 * own_.z));
  s.tint = mix(s.tint, s.tint * 1.35 + vec3(0.02, 0.03, 0.004), veins * 0.55);
  // Old ones turn yellow from the rim, and go brown there.
  float old = smoothstep(0.80, 1.0, own_.x), rim = smoothstep(1.0, 2.1, r + 0.5 * at.fine.g);
  s.tint = mix(s.tint, vec3(0.42, 0.33, 0.05), old * rim * 0.85);
  s.tint = mix(s.tint, vec3(0.12, 0.06, 0.03), max(old * 0.8, 0.35 * step(0.55, own_.z)) * smoothstep(1.75, 2.0, r + 0.35 * at.fine.a));
  s.tint = mix(s.tint, uDry * (0.7 + 0.6 * at.fine.r), uThirst * (0.35 + 0.65 * rim));
  if (!gl_FrontFacing) s.tint = mix(s.tint, vec3(0.20, 0.27, 0.13), 0.45), s.rough = 0.75;
  s.through = s.tint * vec3(1.05, 0.95, 0.40) * 0.42 * (1.0 - 0.55 * veins);
  s.fuzz = s.tint * 0.35; tilt += 0.5 * (veins - 0.3) * normalize(q + 1e-3) * vec2(0.6, -0.6) + 0.35 * (at.fine.rg - 0.5);`;

/** Everything over the earth, as thirsty and as grown as it is: { leaves, stems, petals }, geometries. */
function grow(thirst, grown, dense) {
  const random = chance(23);
  const [leaves, stems, petals] = [[], [], []];
  const hang = thirst * thirst * (3 - 2 * thirst);
  let id = 1;
  const v = (...p) => new THREE.Vector3(...p);
  for (const { tip, more, flower, comes } of STEMS) {
    const there = comes ? ramp(comes, grown) : 1;
    const draw = () => random(); // the same numbers, whether it is there or not
    const long = (0.25 + 0.75 * there) * 1;
    const top = v(tip[0] * (1 + 0.5 * hang), 6.8 + (tip[1] - 6.8 + more * grown) * long * (1 - 0.24 * hang), tip[2] * (1 + 0.5 * hang));
    const foot = v(tip[0] * 0.3, 6.6, tip[2] * 0.3);
    const elbow = foot.clone().lerp(top, 0.5).add(v(0.5 * Math.sin(tip[1]), 0.3 + 1.4 * hang, 0.4 * Math.cos(tip[1] * 2)));
    const line = new THREE.CatmullRomCurve3([foot, elbow, top]);
    if (there > 0.02) stems.push([pipe(line.getPoints(8).map((p) => p.toArray()), (t) => (0.34 - 0.14 * t + 0.05 * Math.max(0, Math.sin(t * 34)) ** 6) * (0.5 + 0.5 * there), { sides: dense > 0.7 ? 7 : 5, steps: dense > 0.7 ? 24 : 14 }), {}]);
    for (let i = 0; i < 9; i++) {
      const [a, up, reach, wide, tilt, spin] = [i * 2.4 + tip[0] * 3 + 0.5 * draw(), 0.34 + 0.66 * ((i + 0.5 * draw()) / 9), 2.0 + 2.2 * draw(), 3.0 + 1.9 * draw(), draw(), draw()];
      const size = wide * (0.35 + 0.65 * there) * (i > 6 ? 0.62 : 1);
      const at_ = line.getPoint(Math.min(1, up));
      const out = v(Math.sin(a), 0, Math.cos(a));
      // They look to the window, and stand out towards us less.
      const end = at_.clone().addScaledVector(out, reach * (0.6 + 0.4 * there)).add(v(0, 1.5 * (1 - 2.1 * hang) * (0.7 + 0.6 * tilt), 0));
      if (there < 0.05) continue;
      stems.push([pipe([at_.toArray(), at_.clone().lerp(end, 0.55).add(v(0, 0.35 + 0.8 * hang, 0)).toArray(), end.toArray()], 0.075, { sides: 5, steps: 6 }), {}]);
      const face = v(out.x * 0.45, 0.95 - 1.1 * hang, out.z * 0.45 - 0.30).add(v((tilt - 0.5) * 0.7, 0, (spin - 0.5) * 0.7)).normalize();
      const fore = out.clone().addScaledVector(face, -out.dot(face)).normalize();
      const m = new THREE.Matrix4().makeBasis(v().crossVectors(face, fore), face, fore).setPosition(end);
      leaves.push([lobed(size, id++, random, dense), { matrix: m }]);
    }
    const blooms = flower ? ramp(flower, grown) : 0;
    if (blooms > 0.05) {
      const high = top.clone().add(v(0.3 + 1.6 * hang, 5.2 * blooms * (1 - 0.75 * hang), -0.3));
      stems.push([pipe([top.toArray(), top.clone().lerp(high, 0.55).add(v(0.15, 0.4 * hang, 0)).toArray(), high.toArray()], 0.11, { sides: 6, steps: 12 }), {}]);
      const many = Math.round(17 * (0.5 + 0.5 * dense));
      for (let i = 0; i < many; i++) {
        const [h, a] = [1 - 1.15 * ((i + 0.5) / many), i * 2.39996];
        const way = v(Math.sqrt(1 - h * h) * Math.sin(a), h, Math.sqrt(1 - h * h) * Math.cos(a));
        const bud = h < -0.02 || draw() > 0.92;
        const end = high.clone().addScaledVector(way, (bud ? 1.1 : 1.65) * (0.6 + 0.4 * blooms) * (0.9 + 0.2 * draw()));
        if (bud) end.y -= 0.7;
        stems.push([pipe([high.toArray(), high.clone().lerp(end, 0.6).toArray(), end.toArray()], 0.045, { sides: 3, steps: 3 }), {}]);
        const turn = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), way)).setPosition(end);
        if (bud) {
          petals.push([carved(new THREE.SphereGeometry(0.17, 6, 4), id, 0.1), { matrix: turn.clone().multiply(new THREE.Matrix4().makeScale(1, 1.9, 1)) }]);
          continue;
        }
        for (let k = 0; k < 5; k++) {
          const b = (k / 5) * Math.PI * 2 + a;
          petals.push([petal(id + k, 0.75 + 0.2 * draw(), hang), { matrix: turn.clone().multiply(new THREE.Matrix4().makeRotationY(b)) }]);
        }
        id += 5;
      }
    }
  }
  return { leaves: merge(leaves), stems: merge(stems), petals: merge(petals) };
}
const carved = (geometry, id, t) => {
  const { uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, id * 40, t);
  return geometry;
};
/** One of five: narrow at its foot, wide and a little creased at its end; lies out from +Z. */
function petal(id, long, hang) {
  const geometry = new THREE.PlaneGeometry(1, 1, 3, 3);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const [s, t] = [position.getX(i) * 2, position.getY(i) + 0.5];
    const half = 0.40 * long * Math.sin(Math.min(1, 0.12 + t * 0.95) * 2.35) ** 0.75;
    position.setXYZ(i, s * half, 0.30 * t - 0.30 * t * t * (0.5 + hang) - 0.10 * s * s * t + 0.03 * Math.sin(s * 7 + id) * t, t * long * (1 - 0.10 * s * s));
    uv.setXY(i, id * 40 + s * half, t * long);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function* plants(kit) {
  const { dense } = kit.level;
  const fine = 0.45 + 0.55 * dense;
  const sides = Math.round(44 * fine);
  const [gx, gz] = at('plant').at;
  const pot = kit.group(kit.root, [gx, 0, gz], at('plant').yaw ?? 20);
  pot.name = 'plant';
  // ─── The pot: clay that has sweated lime, dark where it stands wet ───
  const clay = (more = '', set = {}) => kit.make('plaster', {
    colour: '#c4704a', bump: 0.7, age: [0, 0.25, 0.5, 0], drinks: 0.9, ...set, own: 'uniform float uFull;', uniforms: { uFull: moist }, surface: `
      vec4 slow = clouds(at.cm * vec2(1.0, 0.5), 17.0);
      s.tint *= mix(vec3(0.78, 0.74, 0.74), vec3(1.12, 1.05, 0.98), slow.r) * (0.9 + 0.2 * at.fine.g);
      // Marks of the wheel, and lime that came through the wall with the water.
      tilt.y += 0.10 * sin(at.local.y * 23.0 + 2.0 * at.fine.r);
      float lime = smoothstep(0.58, 0.92, slow.g * 0.65 + at.fine.r * 0.45 + 0.10 * sin(at.local.y * 1.1));
      s.tint = mix(s.tint, vec3(0.56, 0.49, 0.41), 0.5 * lime); s.rough = mix(s.rough, 0.95, 0.7);
      float green = smoothstep(0.55, 0.8, slow.b) * smoothstep(4.5, 0.5, at.local.y);
      s.tint = mix(s.tint, vec3(0.10, 0.13, 0.05), 0.45 * green);
      wet = max(wet, 0.75 * smoothstep(0.5, -0.5, at.local.y - uFull * 5.0 - 1.2 * (at.fine.b - 0.5) - 0.8 * slow.a)); ${more}` });
  const moist = { value: 0.6 };
  const wobble = (p, a, t) => (p.x += 0.035 * Math.sin(2 * a + t * 0.7), p.z += 0.03 * Math.cos(3 * a + t));
  kit.put(merge([
    [turned([[0, 0.55], [2.3, 0.55], [2.6, 0.5, 0.15], [3.45, 5.5, 0.05], [3.52, 5.62, 0.06], [3.82, 5.66, 0.14], [3.98, 7.0, 0.2], [3.72, 7.15, 0.15], [3.5, 6.9, 0.15], [3.35, 5.8]], { sides, bend: wobble }), {}],
  ]), clay(), { parent: pot, name: 'pot' });
  kit.put(turned([[0, 0.02], [3.1, 0.02, 0.1], [3.35, 0.1, 0.15], [4.05, 1.15, 0.12], [3.86, 1.2, 0.1], [3.2, 0.42, 0.25], [0, 0.40]], { sides, bend: wobble }), clay('s.tint = mix(s.tint, vec3(0.42, 0.38, 0.33), 0.5 * smoothstep(0.35, 0.0, abs(at.local.y - 0.62 - 0.1 * at.fine.r)));', { colour: '#a8583c' }), { parent: pot, name: 'saucer' });
  const earth = lump([7.2, 0.9, 7.2], 0.35, { cell: 0.42 / fine, move: (p) => {
    const r = Math.hypot(p.x, p.z);
    if (r > 3.5) [p.x, p.z] = [(p.x * 3.5) / r, (p.z * 3.5) / r];
    p.y += 0.13 * Math.sin(p.x * 3.1 + 1.7 * Math.sin(p.z * 2.3)) * Math.cos(p.z * 2.7) + 0.08 * Math.sin(p.x * 7 + p.z * 5);
  } });
  const soil = kit.make('soil', { bump: 0.9 });
  kit.put(earth, soil, { parent: pot, at: [0, 6.2, 0], name: 'earth' });
  yield;
  const uniforms = { uThirst: { value: 0 }, uDry: { value: new THREE.Color('#9c8d4e') } };
  const own = 'uniform float uThirst; uniform vec3 uDry;';
  const green = kit.make('leaf', { colour: '#4f8a45', own, uniforms, surface: LOBED, rough: [0.4, 0.34], shine: 0.035 });
  const bark = kit.make('leaf', { colour: '#6d8a48', through: 0.05, own, uniforms: { uThirst: uniforms.uThirst, uDry: { value: new THREE.Color('#8d8449') } }, rough: [0.4, 0.4], surface: `
    float old = smoothstep(10.5, 7.0, at.local.y); s.tint = mix(s.tint, vec3(0.16, 0.095, 0.05) * (0.7 + 0.7 * at.fine.r), old * 0.9);
    s.tint = mix(s.tint, uDry, 0.7 * uThirst); s.fuzz = s.tint * 0.6;` });
  const red = kit.make('leaf', { colour: '#e2473f', own, uniforms: { uThirst: uniforms.uThirst, uDry: { value: new THREE.Color('#8e4a48') } }, rough: [0.4, 0.4], surface: `
    float id = floor((at.cm.x + 20.0) / 40.0); vec3 own_ = rand(ivec2(int(id), 9), 5); float x = at.cm.x - id * 40.0;
    s.tint *= mix(vec3(0.80, 0.72, 0.9), vec3(1.15, 1.2, 1.0), own_.x) * (0.85 + 0.3 * at.fine.r);
    s.tint *= 1.0 - 0.35 * smoothstep(0.03, 0.0, abs(fract(x * 7.0 + 0.5) - 0.5) * 0.3) * smoothstep(0.5, 0.1, at.cm.y);
    s.tint = mix(s.tint, vec3(0.75, 0.30, 0.32), 0.5 * smoothstep(0.22, 0.05, at.cm.y));
    s.tint = mix(s.tint, uDry, max(uThirst, 0.8 * step(0.93, own_.y))); s.through = s.tint * 0.45;` });
  const first = grow(0, 0, fine);
  const [leaves, stems, petals] = [[first.leaves, green, 'leaves'], [first.stems, bark, 'stems'], [first.petals, red, 'flowers']].map(([shape, material, name]) => kit.put(shape, material, { parent: pot, name }));
  yield;
  let is = '0,0';
  kit.every(() => {
    const { water: drunk = 0.6, grown = 0 } = kit.state.flags.plant ?? {};
    const thirst = THREE.MathUtils.clamp(1 - drunk / 0.25, 0, 1);
    uniforms.uThirst.value = thirst;
    moist.value = drunk;
    soil.set({ wet: THREE.MathUtils.smoothstep(drunk, 0.15, 0.8) * 0.4 });
    const key = [Math.round(thirst * 12), Math.round(grown * 24)];
    if (key.join() === is) return;
    is = key.join();
    const next = grow(key[0] / 12, key[1] / 24, fine);
    for (const [mesh, shape] of [[leaves, next.leaves], [stems, next.stems], [petals, next.petals]]) {
      mesh.geometry.dispose();
      mesh.geometry = shape;
    }
    world_?.refresh();
  });
  let world_ = null;
  // What fell: two petals and a dry leaf beside the saucer.
  const random = chance(77);
  kit.put(merge([[-2.3, 5.6], [4.9, 3.3], [5.6, 4.4], [-5.4, 2.0]].map(([x, z], i) => [petal(900 + i, 0.85, 0.2), { at: [x, 0.09, z], turn: [4, 360 * random(), 6 * (random() - 0.5)] }])), red, { parent: kit.group(kit.root, [gx, 0, gz]), name: 'petals' });
  if (dense >= 0.5) kit.put(leaf({ long: 2.3, wide: 1.9, curl: -0.35, cup: 0.5, cells: [8, 10] }), kit.make('leaf', { ...LEAF, colour: '#8a6236', through: 0.1 }), { at: [gx - 6.6, 0.12, gz + 4.6], turn: [0, 60, 0], name: 'dry-leaf' });
  yield;

  // ─── The avocado: a mustard glass with a yellow band and a duck, the stone on three toothpicks ───
  const { at: [ax, az], yaw = -30 } = at('avocado');
  const jar = kit.group(kit.root, [ax, 0, az], yaw);
  jar.name = 'avocado';
  const glass = (more) => kit.make('glass', { colour: '#b9d2cf', coat: 0, rough: [0.24, 0.02], age: [0, 0.10, 0.30, 0], ...more });
  const inside = [[2.42, 4.95], [2.05, 0.75, 0.35], [0, 0.6]];
  const from = { parent: jar, casts: false, seen: false };
  const inner = { surface: 'f *= at.local.y < 4.4 ? 0.08 : 0.7;' };
  const phone = dense < 0.5;
  if (!phone) kit.put(turned(inside, { sides }), glass({ ...inner, side: THREE.BackSide }), { ...from, order: 1 });
  water(kit, { radius: 2.33, y: 4.4, deep: 4, colour: '#a9bda0', murk: 0.09, parent: jar });
  kit.put(turned(inside, { sides }), glass(inner), { ...from, order: 3 });
  kit.put(turned([[0, 0], [2.15, 0, 0.3], [2.58, 4.9, 0.06], [2.5, 5.0, 0.05], [2.42, 4.95, 0.04]], { sides }), glass(), { ...from, order: 4 });
  // A shadow as faint as that of glass: its foot and its rim.
  const ghost = [[[1.7, 0.05], [2.2, 0.05], [2.2, 0.8], [1.7, 0.8]], [[2.4, 4.7], [2.6, 4.7], [2.6, 5.0], [2.4, 5.0]]].map((line) => [turned(line, { sides: 32, parts: 1 })]);
  kit.put(merge(ghost), glass(), { parent: jar, seen: false, name: 'faint' }).layers.disable(0);
  // The print, worn by many washes: a band, and one duck on it.
  kit.put(turned([[2.375, 1.9], [2.505, 3.6]], { sides }), kit.make('enamel', { colour: '#e0b64c', age: [0, 0.05, 0.3, 0], blended: true, side: THREE.DoubleSide, own: `
      float duck(vec2 p) {
        float d = length((p - vec2(0.0, -0.12)) * vec2(0.72, 1.25)) - 0.36;
        d = min(d, length(p - vec2(0.36, 0.30)) - 0.20); d = min(d, max(abs(p.y - 0.27) - 0.055, abs(p.x - 0.60) - 0.13)); 
        return min(d, length((p - vec2(-0.50, 0.08)) * mat2(0.8, 0.6, -0.6, 0.8) * vec2(0.8, 2.2)) - 0.16);
      }`, surface: `
      float gone = smoothstep(0.72, 0.75, at.fine.r * 0.55 + at.cloud.b * 0.35 + clouds(at.cm, 2.1).g * 0.25);
      vec2 q = vec2((atan(-at.local.x, -at.local.z) - 0.393) * 2.5, at.local.y - 2.72); float d = duck(q);
      s.tint = mix(s.tint, vec3(0.80, 0.78, 0.70), smoothstep(0.02, 0.0, d)); s.tint = mix(s.tint, vec3(0.10, 0.07, 0.05), smoothstep(0.035, 0.015, abs(d)));
      s.tint = mix(s.tint, vec3(0.05), smoothstep(0.045, 0.03, length(q - vec2(0.40, 0.34)))); if (gl_FrontFacing == false) s.tint *= 0.8;`, last: 'cover = 1.0 - gone; light *= cover;' }), { ...from, order: 4, name: 'duck' });
  const wet = { water: 4.4, wetTo: [4.5, 0.4] };
  const stone = lump([4.0, 4.7, 4.0], 1.95, { cell: 0.32, move: (p) => { const k = 1 - 0.12 * Math.max(0, p.y / 2.4); p.x *= k; p.z *= k; p.addScaledVector(p.clone().normalize(), 0.05 * Math.sin(p.x * 3 + p.y * 2) + 0.03 * Math.sin(p.z * 6)); if (Math.abs(p.x) < 0.16 && p.z > 0) p.multiplyScalar(0.95); } });
  kit.put(stone, kit.make('wood', { colour: '#8c5a35', scale: 0.4, coat: 0.12, age: [0, 0, 0.4, 0], ...wet, surface: `
    float skin = smoothstep(0.42, 0.60, at.cloud.r * 0.5 + at.fine.g * 0.55); s.tint = mix(s.tint, vec3(0.42, 0.27, 0.15) * (0.8 + 0.4 * at.fine.r), skin); s.tint *= 1.0 - 0.75 * smoothstep(0.12, 0.03, abs(at.local.x + 0.12 * sin(at.local.y * 2.0))) * step(0.0, at.local.z);` }), { parent: jar, at: [0, 5.7, 0], name: 'stone' });
  const picks = Array.from({ length: 3 }, (_, i) => { const a = i * 2.0944 + 0.4; const p = (r, y) => [r * Math.sin(a), y, r * Math.cos(a)]; return [pipe([p(1.4, 5.35), p(2.6, 5.22), p(3.9, 5.12)], (t) => 0.11 * (t > 0.86 ? (1 - t) / 0.14 + 0.1 : 1), { sides: 7, steps: 14 }), {}]; });
  kit.put(merge(picks), kit.make('cane', { colour: '#d0ae78', scale: 0.2 }), { parent: jar, name: 'toothpicks' });
  const roots = Array.from({ length: 6 }, (_, i) => { const a = i * 1.05; const far = 0.8 + 0.7 * random(); return [pipe([[0.4 * Math.sin(a), 3.7, 0.4 * Math.cos(a)], [far * Math.sin(a + 0.4), 2.6, far * Math.cos(a + 0.4)], [far * 1.25 * Math.sin(a + 0.9), 1.6, far * 1.25 * Math.cos(a + 0.9)], [far * 0.8 * Math.sin(a + 1.8), 0.85 + 0.3 * random(), far * 0.8 * Math.cos(a + 1.8)]], (t) => 0.11 - 0.07 * t, { sides: 6, steps: 10 }), {}]; });
  kit.put(merge(roots), kit.make('leaf', { colour: '#d8cba8', through: 0.2, ...wet }), { parent: jar, name: 'roots' });
  const stem = [pipe([[0, 7.6, 0.1], [0.1, 9.4, 0.15], [0.35, 11.2, 0.05], [0.4, 12.6, 0]], (t) => 0.19 - 0.07 * t, { sides: 9, steps: 18 }), {}];
  kit.put(merge([stem, [leaf({ long: 4.6, wide: 1.9, curl: 0.42, cup: 0.3, cells: [6, 12] }), { at: [0.4, 12.5, 0.05], turn: [-14, 62, 0] }], [leaf({ long: 3.7, wide: 1.6, curl: 0.5, cup: 0.3, cells: [6, 10] }), { at: [0.4, 12.4, 0], turn: [-22, 238, 0] }], [leaf({ long: 1.7, wide: 0.6, curl: 0.2, cup: 0.5, cells: [6, 8] }), { at: [0.4, 12.6, 0], turn: [-68, 140, 0] }]]), kit.make('leaf', { ...LEAF, surface: `${LEAF.surface} s.tint = mix(s.tint, vec3(0.25, 0.32, 0.07), smoothstep(12.7, 12.2, at.local.y) * step(length(at.local.xz - vec2(0.2, 0.05)), 0.45));`, colour: '#4c7f3e', rough: [0.4, 0.18] }), { parent: jar, name: 'avocado-leaves' });
  yield;
  return { grows: (world) => (world_ = world) };
}
