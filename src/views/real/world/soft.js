import * as THREE from 'three';
import { loose } from './loose.js';
import { merge, pipe, turned } from './shapes.js';

/**
 * What is soft, loose, woven or wet (docs/REALROOM.md part 5.3): fibres that stand off a shape, a weave of cane, a leaf, water in a vessel.
 */

/** Chance that is the same every time. */
export function chance(seed = 1) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

/** Spots spread evenly over a shape: { p, n, uv } each, `per` of them on a cm². keep(p, n): 0..1, how likely one is kept. */
export function roots(geometry, per, { seed = 7, keep = null } = {}) {
  const random = chance(seed);
  const { position, normal, uv } = geometry.attributes;
  const at = (i) => geometry.index ? geometry.index.getX(i) : i;
  const many = (geometry.index ?? position).count / 3;
  const [a, b, c, ab, ac] = Array.from({ length: 5 }, () => new THREE.Vector3());
  const out = [];
  let owed = random();
  for (let t = 0; t < many; t++) {
    const [i, j, k] = [at(3 * t), at(3 * t + 1), at(3 * t + 2)];
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, j);
    c.fromBufferAttribute(position, k);
    owed += (ab.subVectors(b, a).cross(ac.subVectors(c, a)).length() / 2) * per;
    for (; owed >= 1; owed--) {
      let [u, v] = [random(), random()];
      if (u + v > 1) [u, v] = [1 - u, 1 - v];
      const w = 1 - u - v;
      const mix = (from) => new THREE.Vector3().fromBufferAttribute(from, i).multiplyScalar(w).addScaledVector(ab.fromBufferAttribute(from, j), u).addScaledVector(ac.fromBufferAttribute(from, k), v);
      const p = mix(position);
      const n = mix(normal).normalize();
      if (keep && random() > keep(p, n)) continue;
      out.push({ p, n, uv: [uv.getX(i) * w + uv.getX(j) * u + uv.getX(k) * v, uv.getY(i) * w + uv.getY(j) * u + uv.getY(k) * v] });
    }
  }
  return out;
}

const RIBBON = new Map();
/** A hair of so many pieces: x is ±1, y runs along it. One for all that are drawn: each kit gets its own copy of the numbers. */
function ribbon(pieces) {
  if (!RIBBON.has(pieces)) {
    const [points, index] = [[], []];
    for (let i = 0; i <= pieces; i++) {
      points.push(-1, i / pieces, 0, 1, i / pieces, 0);
      if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1);
    }
    RIBBON.set(pieces, [points, index]);
  }
  const [points, index] = RIBBON.get(pieces);
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(points.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
    .setAttribute('uv', new THREE.Float32BufferAttribute(new Array((points.length / 3) * 2).fill(0), 2)).setIndex(index);
}

/**
 * Fibres on a shape, or at `spots` of one's own ([{ p, n, uv }]): one draw. material: made with `fibre: [length, half its width, bend, dark root]`.
 *   per     on a cm², at the full level; the lower ones have fewer and wider     lean: how far from upright, 0..1     comb: [x, y, z], where all of them lean, with its strength
 *   vary    how much their lengths differ, 0..1     clump: cm: fibres so near each other lean together     pieces: how many bends one can have
 */
export function fibres(kit, geometry, material, { per = 60, spots = null, lean = 0.35, comb = null, vary = 0.4, clump = 0, pieces = 3, keep = null, seed = 7, ...own } = {}) {
  const { dense } = kit.level;
  if (loose.cm > 0.04) pieces = 1;
  const many = kit.level.fibres ?? dense;
  // Bristles stand at spots of their own and stay; the nap of a cloth can be left out.
  const list = spots ?? (many ? roots(geometry, per * many, { seed, keep }) : []);
  const random = chance(seed + 99);
  const mesh = new THREE.InstancedMesh(ribbon(pieces), material, list.length);
  mesh.geometry.setAttribute('root', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(({ uv }) => uv)), 2));
  mesh.geometry.setAttribute('skin', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(({ n, skin = n }) => skin.toArray())), 3));
  const [x, y, z, side, m] = [...Array.from({ length: 4 }, () => new THREE.Vector3()), new THREE.Matrix4()];
  const wide = Math.min(2, (many || 1) ** -0.5);
  const wave = (v, k) => Math.sin(v.x * k + 1.3 * Math.sin(v.z * k * 0.7)) + Math.sin(v.z * k * 1.1 + v.y * k) * 0.8;
  list.forEach(({ p, n, long = 1 }, i) => {
    const angle = clump ? 3 * wave(p, 2.4 / clump) + random() * 1.2 : random() * Math.PI * 2;
    side.set(Math.abs(n.y) > 0.9 ? 1 : 0, Math.abs(n.y) > 0.9 ? 0 : 1, 0);
    x.crossVectors(side, n).normalize();
    side.crossVectors(n, x);
    z.copy(x).multiplyScalar(Math.cos(angle)).addScaledVector(side, Math.sin(angle));
    y.copy(n).addScaledVector(z, lean * (0.4 + 1.2 * random()));
    if (comb) y.x += comb[0], y.y += comb[1], y.z += comb[2];
    y.normalize();
    x.copy(z).addScaledVector(y, -z.dot(y)).normalize();
    z.crossVectors(x, y);
    const l = long * (1 - vary * random());
    m.makeBasis(x.multiplyScalar(l), y.multiplyScalar(l), z).setPosition(p);
    mesh.setMatrixAt(i, m);
  });
  material.uniforms.uFibre.value = [...material.uniforms.uFibre.value];
  material.uniforms.uFibre.value[1] *= wide;
  const { parent = kit.root, at = [0, 0, 0], turn = [0, 0, 0], name = 'fibres' } = own;
  mesh.name = name;
  mesh.position.set(...at);
  mesh.rotation.set(...turn.map((v) => THREE.MathUtils.degToRad(v)), 'YXZ');
  if (list.length) mesh.computeBoundingSphere();
  else mesh.visible = false;
  mesh.renderOrder = 1;
  parent.add(mesh);
  return mesh;
}

/**
 * Cane woven round stakes: `line` [[r, y], …] from the foot up, how wide it is there. rows: strands over the height; stakes: an odd number; thick: half a strand, cm.
 * → { weave, rim, floor }, shapes for one material.
 */
export function wicker(line, { stakes = 21, thick = 0.16, rows = null, rim = 0.3, parts = 4 } = {}) {
  const [low, high] = [line[0][1], line.at(-1)[1]];
  const wide = (y) => {
    const k = Math.max(1, line.findIndex(([, v]) => v >= y));
    const [[r0, y0], [r1, y1]] = [line[k - 1], line[k] ?? line.at(-1)];
    return r0 + (r1 - r0) * THREE.MathUtils.clamp((y - y0) / Math.max(1e-6, y1 - y0), 0, 1);
  };
  const random = chance(31);
  const n = rows ?? Math.round((high - low) / (thick * 1.75));
  const strands = [];
  for (let i = 0; i < n; i++) {
    const y = low + ((i + 0.5) / n) * (high - low);
    const [jitter, tone] = [(random() - 0.5) * thick * 0.5, random() * 40];
    const steps = stakes * parts;
    const points = Array.from({ length: steps }, (_, k) => {
      const a = (k / steps) * Math.PI * 2;
      const r = wide(y) + Math.cos((a * stakes) / 2 + i * Math.PI) * thick * 1.15;
      return [r * Math.sin(a), y + jitter + 0.25 * thick * Math.sin(a * 5 + i * 2.1), r * Math.cos(a)];
    });
    const one = pipe(points, thick * (0.88 + 0.2 * random()), { sides: 5, steps, closed: true });
    const { uv } = one.attributes;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) + tone * 3, uv.getY(k) + tone);
    strands.push([one, {}]);
  }
  for (let k = 0; k < stakes; k++) {
    const a = ((k + 0.5) / stakes) * Math.PI * 2;
    strands.push([pipe(line.map(([r, y]) => [r * Math.sin(a), y, r * Math.cos(a)]), thick * 1.1, { sides: 6, steps: line.length * 3 }), {}]);
  }
  const round = (radius, y, half, twist) => Array.from({ length: 2 }, (_, s) => {
    const steps = 160;
    return [pipe(Array.from({ length: steps }, (_, k) => {
      const [a, b] = [(k / steps) * Math.PI * 2, (k / steps) * Math.PI * 2 * twist + s * Math.PI];
      return [(radius + half * Math.cos(b)) * Math.sin(a), y + half * Math.sin(b), (radius + half * Math.cos(b)) * Math.cos(a)];
    }), half * 0.95, { sides: 8, steps, closed: true }), {}];
  });
  const [foot, top] = [line[0][0], line.at(-1)[0]];
  return { weave: merge(strands), rim: merge(round(top, high, rim, Math.round(stakes * 0.8))), floor: turned([[0, 0], [foot, 0], [foot, 0.25], [0, 0.25]], { sides: 40 }) };
}

/** A leaf as a sheet with a rib: `long`, `wide` cm; curl: how far it hangs, cup: how far its halves stand up. Its foot is at 0, it grows along +Z. uv: cm, the rib at u = 0. */
export function leaf({ long = 5, wide = 2.4, curl = 0.35, cup = 0.25, tip = 1.6, cells = [8, 14] } = {}) {
  if (loose.cm) cells = cells.map((n, i) => Math.max(i ? 3 : 2, 2 * Math.round((n * (loose.cm > 0.04 ? 0.34 : 0.7)) / 2)));
  const geometry = new THREE.PlaneGeometry(1, 1, ...cells);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const [s, t] = [position.getX(i) * 2, position.getY(i) + 0.5];
    const half = (wide / 2) * Math.sin(Math.PI * t ** (1 / tip) * 0.985 + 0.03) ** 0.8;
    const a = t * curl * 2.4;
    const along = curl ? (long / (curl * 2.4)) * Math.sin(a) : long * t;
    const down = curl ? (long / (curl * 2.4)) * (1 - Math.cos(a)) : 0;
    const up = Math.abs(s) * half * cup * 2 + 0.05 * wide * Math.sin(t * 19 + Math.sign(s)) * Math.abs(s) * 0.5;
    position.setXYZ(i, s * half * (1 - cup * 0.4), up - down, along);
    uv.setXY(i, s * half, t * long);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** For `make('leaf', { ...LEAF })` and one's own colours: ribs and a paler edge, from uv as `leaf` has them. */
export const LEAF = {
  surface: `
    float side_ = abs(at.cm.x), rib = smoothstep(0.07, 0.02, side_);
    float vein = abs(fract((at.cm.y - side_ * 0.8) / 0.55) - 0.5);
    rib = max(rib, 0.6 * smoothstep(0.10, 0.02, vein) * smoothstep(0.0, 0.2, side_));
    s.tint = mix(s.tint * (0.8 + 0.4 * at.fine.r), s.tint * 1.5 + vec3(0.03, 0.04, 0.0), rib * 0.7);
    s.through *= 1.0 - 0.6 * rib;
    tilt.y += (vein - 0.25) * 0.5 * smoothstep(0.05, 0.3, side_);`,
};

/**
 * Water in a round vessel: its skin, which climbs a little at the edge. radius: inside, at `y` (in `parent`). deep: cm to the bottom, how much its colour covers.
 * → { mesh, material, set({ ripple: 0..1 }) }. What lies in it is made with `water: world y` and `wetTo: [world y, 0.3]`; `material.set({ water })` later.
 */
export function water(kit, { radius, y, deep = 3, colour = '#8fb0a8', murk = 0.06, parent = kit.root, at = [0, 0, 0], bend = null }) {
  const line = [[0.001, y], [radius * 0.5, y], [radius - 0.42, y], [radius - 0.18, y + 0.03], [radius - 0.06, y + 0.10], [radius, y + 0.24]];
  const material = kit.make('water', { colour, uniforms: { uDeep: { value: [deep, murk] }, uTime: { value: 0 }, uRipple: { value: 0.12 } } });
  const mesh = kit.put(turned(line.reverse(), { sides: 64, parts: 1, bend }), material, { parent, at, casts: false, seen: false, order: 2, name: 'water' });
  kit.every((seconds) => (material.uniforms.uTime.value += seconds));
  return { mesh, material, set: ({ ripple }) => (material.uniforms.uRipple.value = ripple) };
}

/** Cloths with their fibres: [material, fibre, how they stand]. */
const COATS = {
  /** Loops of cotton: a towel. */
  terry: [{}, [0.17, 0.011, 0.13, 0.4], { per: 200, lean: 0.75, vary: 0.45, clump: 0.25, pieces: 3 }],
  /** Loose hairs over a knit. */
  wool: [{}, [0.5, 0.0035, 0.45, 0.0], { per: 26, lean: 1.3, vary: 0.7, pieces: 4 }],
  plush: [{}, [0.34, 0.0065, 0.10, 0.5], { per: 380, lean: 0.5, vary: 0.3, clump: 1.6, pieces: 2 }],
  /** What stands off washed cotton. */
  cotton: [{}, [0.14, 0.0022, 0.08, 0.0], { per: 12, lean: 1.2, vary: 0.6, pieces: 2 }],
};
/**
 * A shape in cloth with the fibres that stand off it. name: of COATS; more: for the material (both get it); how: for `fibres`; place: { parent, at, turn, still … }.
 * → { mesh, hairs, set(change) }: `set` is that of both materials. A wet cloth lies flat: its fibres shorten and stick.
 */
export function coated(kit, geometry, name, { more = {}, how = {}, place = {} } = {}) {
  const [own, fibre, stand] = COATS[name];
  const base = kit.make(name, { ...own, ...more, fibre: undefined });
  const thread = kit.make(name, { ...own, ...more, fibre: more.fibre ?? fibre, edges: false });
  const { parent, at, turn } = place;
  const mesh = kit.put(geometry, base, place);
  const hairs = fibres(kit, geometry, thread, { ...stand, ...how, parent, at, turn });
  const [long] = thread.uniforms.uFibre.value;
  const set = (change) => {
    base.set(change);
    thread.set(change);
    if (change.wet !== undefined) thread.uniforms.uFibre.value[0] = long * (1 - 0.55 * change.wet);
  };
  if (more.wet) set({ wet: more.wet });
  return { mesh, hairs, set };
}
