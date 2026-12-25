import * as THREE from 'three';
import { carve, merge, pipe, sheet, smoothen, turned } from '../../world/shapes.js';
import { fibres } from '../../world/soft.js';
import { fineness, lumps, skin, smooth, steps } from './cloth.js';
import { bumps3 } from '../../world/noise.glsl.js';

/** The plush rabbit, as in src/objects/rabbit.js: one ear left and bent, a stub with stitches, two buttons that are no pair, a patch on its side. Loved flat. */
const HEAD = [0.15, 2.75, 0.35];
const v3 = (...a) => new THREE.Vector3(...a);

/** A stuffed part: an egg with lumps in it, that knows its skin by a direction. squash: moves a point. */
function part([x, y, z], at, { turn = [0, 0, 0], seed = 1, uneven = 0.07, squash = null } = {}) {
  const matrix = new THREE.Matrix4().compose(v3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn, 'YXZ')), v3(1, 1, 1));
  const skinAt = (d) => {
    const k = 1 + uneven * bumps3(d.x * 1.6 + seed, d.y * 1.6, d.z * 1.6, seed) * 1.6 + uneven * 0.45 * bumps3(d.x * 4 + seed, d.y * 4, d.z * 4, seed + 1);
    const p = v3(d.x * x * k, d.y * y * k, d.z * z * k);
    squash?.(p);
    return p.applyMatrix4(matrix);
  };
  return {
    skinAt,
    shape(sides) {
      const g = new THREE.SphereGeometry(1, sides, Math.round(sides * 0.62));
      const { uv } = g.attributes, big = Math.max(x, z);
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.round(6.28 * big) + seed * 3, uv.getY(i) * 3.14 * y + seed);
      carve(g, (p) => p.copy(skinAt(p.clone().normalize())), { smooth: true });
      return g;
    },
  };
}

/** Short pile that was stroked flat for years: hairs that lie in tufts, each tuft its own way, and between them the dark of the ground. */
const NAP = {
  name: 'nap', cm: [6, 6], px: [512, 512],
  glsl: /* glsl */ `
void paint(vec2 p, inout Paint s) {
  vec2 q = p / 6.0;
  float tuft = bumps(q * 9.0, ivec2(9), 3), other = bumps(q * 9.0, ivec2(9), 4), small = bumps(q * 23.0, ivec2(23), 5);
  vec2 w = q + vec2(0.030 * tuft + 0.008 * small, 0.022 * other);
  float hair = bumps(w * vec2(74.0, 13.0), ivec2(74, 13), 6), thin = bumps(w * vec2(150.0, 31.0), ivec2(150, 31), 7);
  float gap = smoothstep(0.15, -0.55, small + 0.6 * tuft + 0.5 * hair);
  s.high = 0.030 * hair + 0.012 * thin + 0.05 * small + 0.05 * tuft;
  s.tint = vec3(0.62 + 0.22 * hair + 0.12 * thin - 0.13 * gap); s.rough = 0.85;
  s.deep = 1.0 - 0.32 * gap; s.other = 0.5 + 0.5 * hair;
}`,
};
const FUR = `
  float px = length(fwidth(at.cm)) * 0.7; vec3 l = at.p;
  float rub = smoothstep(0.50, 0.82, at.cloud.r * 0.55 + at.fine.b * 0.55);
  s.tint = mix(s.tint, s.tint * vec3(0.72, 0.66, 0.64), 0.55 * rub);
  s.tint = mix(s.tint, s.tint * 1.16 + 0.015, smoothstep(0.55, 0.8, at.fine.g) * 0.5);`;

export function rabbit(kit) {
  const { dense } = kit.level;
  const object = kit.group();
  const doll = kit.group(object);
  const n = (v) => Math.max(10, Math.round(v * fineness(dense)));
  const REST = 4.6;
  const sits = (y0, at, flat = 0.5) => (p) => { const low = y0 - at[1]; if (p.y < low + flat) p.y = low + flat * Math.exp((p.y - low - flat) / flat); };
  const trunk = part([3.05, 3.5, 2.75], [0, -1.35, -0.2], { seed: 3, squash: (p) => {
    // Its fill has gone down: narrow at the neck, wide where it sits, and folds at its waist.
    const t = p.y / 3.5; const k = 1 + 0.10 * smooth(0.1, -0.7, t) - 0.24 * smooth(0.1, 1, t); p.x *= k; p.z *= k + 0.05 * smooth(0, -0.6, t);
    p.z -= 0.13 * Math.exp(-(((t - 0.18 - 0.05 * Math.sin(p.x * 1.4)) / 0.055) ** 2)) * (p.z > 0 ? 1 : 0);
    sits(-REST + 0.05, [0, -1.35, 0], 0.7)(p);
  } });
  const skull = part([2.5, 2.3, 2.28], HEAD, { seed: 5, turn: [0.10, 0.02, -0.10], squash: (p) => { p.x *= 1 + 0.07 * smooth(0.3, -1.4, p.y); p.z -= 0.10 * smooth(1.0, 2.2, p.y); if (p.z > 1.2) p.z -= 0.28 * Math.exp(-(((Math.abs(p.x) - 1.12) / 0.5) ** 2 + ((p.y - 0.5) / 0.5) ** 2)); } });
  const tail = [];
  for (const s of [-1, 1]) {
    const foot = [s * 2.05, -3.45, 1.95];
    tail.push(part([1.3, 1.25, 2.0], foot, { seed: 8 + s, turn: [-0.10, s * 0.38, 0], squash: sits(-REST + 0.04, foot, 0.4) }));
    // The arms hang, half empty.
    tail.push(part([0.92, 2.05, 0.98], [s * 2.55, -0.95, 0.95], { seed: 12 + s, turn: [-0.42, 0, s * 0.16 + (s > 0 ? 0.06 : 0)], squash: (p) => { const k = 0.74 + 0.32 * smooth(1.4, -1.2, p.y); p.x *= k; p.z *= k; } }));
  }
  const bob = part([0.9, 0.85, 0.8], [0.2, -3.2, -2.9], { seed: 15 });
  // The ear that is left: two cloths, bent over where it was held for years.
  const ear = sheet([2.0, 5.6], [n(12), n(26)], 0.42, (u, v) => {
    const t = (2.8 - v) / 5.6, w = 0.62 + 0.62 * Math.sin(Math.PI * Math.min(1, t * 0.84 + 0.12)) - 0.3 * smooth(0.82, 1, t);
    const a = 0.18 + 1.95 * smooth(0.28, 0.92, t);
    // Along the bend: up, then over to its side and back.
    let [x, y] = [0, 0];
    for (let k = 0; k < 14; k++) { const q = 0.18 + 1.95 * smooth(0.28, 0.92, (t * (k + 0.5)) / 14); x -= (Math.sin(q) * t * 5.4) / 14; y += (Math.cos(q) * t * 5.4) / 14; }
    const cup = 0.24 * (u * w) ** 2 * (1 - 0.6 * t);
    return [HEAD[0] - 0.95 + x + Math.cos(a) * u * w, HEAD[1] + 1.75 + y + Math.sin(a) * u * w * 0.9, HEAD[2] - 0.15 - 0.9 * t * t + 0.12 * Math.sin(t * 7) + cup];
  }, { hem: 4 });
  const stubAt = [HEAD[0] + 1.35, HEAD[1] + 2.05, HEAD[2] - 0.05];
  const plushes = merge([[trunk.shape(n(56)), {}], [skull.shape(n(52)), {}], ...tail.map((one) => [one.shape(n(30)), {}]), [ear, {}]]);
  const fur = (more) => kit.make('plush', { tile: NAP, colour: '#b09a97', bump: 0.8, fuzz: 0.8, age: [0, 0.10, 0.8, 0.15], surface: FUR, ...more });
  const [base, hair] = [fur(), fur({ fibre: [0.27, 0.0118, 0.12, 0.34] })];
  kit.put(plushes, base, { parent: doll, name: 'rabbit' });
  const eyes = [[-1.15, 0.62, 0.78], [1.18, 0.55, 0.9]];
  const local = v3();
  const how = { lean: 0.8, vary: 0.5, clump: 0.55, pieces: 1, comb: [0, -0.45, 0.05], parent: doll, per: 76, seed: 3 };
  const hairs = fibres(kit, plushes, hair, { ...how, keep: (p) => {
    local.copy(p).sub(v3(...HEAD));
    // The parting along the seams of its head and its trunk; bald where it was kissed and where it sits; none under the buttons and the patch.
    const seam = p.z > -2 ? smooth(0.02, 0.16, Math.abs(p.x - (p.y > 0.8 ? HEAD[0] - 0.08 * local.y : 0))) : 1;
    const eye = Math.min(...eyes.map(([x, y, r]) => (local.z > 0.6 ? smooth(r * 0.75, r * 1.05, Math.hypot(local.x - x, local.y - y)) : 1)));
    const patch = p.z > 0.4 && Math.hypot(p.x - 1.75, p.y + 0.9) < 1.15 ? 0 : 1;
    const bald = 1 - 0.75 * smooth(0.35, 0.75, 0.5 + 0.7 * lumps(p.x * 1.3 + p.z, p.y + p.z * 0.3, 2.1, 61));
    return p.y < -REST + 0.25 ? 0 : seam * eye * patch * bald * (p.z < -0.6 ? 0.6 : 1);
  } });

  // Its belly, its muzzle, the inside of the ear and the stub: a paler plush, worn to the weave.
  const onto = (one, middle, [w, h], lift, cells = n(18), edge = 0.8) => skin(steps(cells, -1), steps(cells, -1), (a, b) => {
    // Round pieces: the square is drawn onto a disc.
    const [x, y] = [a * Math.sqrt(1 - (b * b) / 2), -b * Math.sqrt(1 - (a * a) / 2)];
    const d = v3(middle[0] + x * w, middle[1] + y * h, middle[2]).normalize(), p = one.skinAt(d), r = Math.hypot(x, y);
    return p.addScaledVector(d, lift * Math.sqrt(Math.max(0, 1 - r ** 6)) - 0.05 * smooth(edge, 1, r)).toArray();
  }, { uv: (a, b) => [a * w * 3, b * h * 3] });
  const muzzle = part([1.38, 0.98, 1.0], [HEAD[0] + 0.05, HEAD[1] - 0.72, HEAD[2] + 1.72], { seed: 21, turn: [0.10, 0, -0.10], squash: (p) => { p.y -= 0.16 * Math.exp(-((p.x / 0.16) ** 2)) * (p.y < 0.1 ? -1 : 0.3); p.z -= 0.10 * Math.exp(-((p.x / 0.14) ** 2)) * (p.y < 0.1 ? 1 : 0); } });
  const stub = part([0.92, 0.62, 0.7], stubAt, { seed: 23, turn: [0, 0, -0.35] });
  const pales = merge([[onto(trunk, [-0.02, -0.12, 1], [0.62, 0.78], 0.20), {}], [muzzle.shape(n(30)), {}], [stub.shape(n(18)), {}], [bob.shape(n(16)), {}]]);
  const [cream, down] = [fur({ colour: '#cdbba3', age: [0, 0.05, 0.9, 0.4] }), fur({ colour: '#cdbba3', age: [0, 0.05, 0.9, 0.4], fibre: [0.21, 0.0100, 0.10, 0.30] })];
  kit.put(pales, cream, { parent: doll, name: 'rabbit-pale' });
  if (dense > 0.5) fibres(kit, pales, down, { ...how, per: 66, comb: [0, -0.2, 0.1], seed: 5, keep: (p) => 0.35 + 0.65 * smooth(0.3, 0.6, 0.5 + 0.6 * lumps(p.x, p.y + p.z, 1.3, 63)) });

  // The patch: a piece of an old shirt, sewn on with what there was.
  const seat = [0.62, 0.13, 0.78];
  const patchUV = { size: 1.05 };
  const mend = skin(steps(n(16), -1), steps(n(16), -1), (a, b) => {
    const d = v3(seat[0] + a * 0.30 + 0.03 * b, seat[1] - b * 0.29, seat[2] - a * 0.25).normalize();
    const e = Math.max(Math.abs(a), Math.abs(b));
    return trunk.skinAt(d).addScaledVector(d, 0.19 + 0.05 * Math.sin(a * 5 + b * 3) * (1 - e) - 0.16 * smooth(0.88, 1, e)).toArray();
  }, { uv: (a, b) => [a * patchUV.size, b * patchUV.size] });
  kit.put(mend, kit.make('cotton', { colour: '#5f7f86', scale: 0.6, surface: 'vec2 g = abs(fract(at.cm / 0.42) - 0.5); s.tint = mix(s.tint, s.tint * 1.55, 0.55 * (step(0.36, g.x) + step(0.36, g.y)) * 0.6); s.tint *= 1.0 - 0.25 * smoothstep(0.88, 1.02, max(abs(at.cm.x), abs(at.cm.y)));' }), { parent: doll, name: 'mend' });
  const threads = [];
  const thin = dense > 0.5 ? 5 : 3;
  const sewn = (from, to, thick = 0.045, out = 0.09) => {
    const middle = from.clone().add(to).multiplyScalar(0.5);
    const away = middle.clone().sub(v3(0, middle.y, 0)).normalize().multiplyScalar(out);
    threads.push([pipe([from.toArray(), middle.add(away).toArray(), to.toArray()], thick, { sides: thin, steps: thin }), {}]);
  };
  const patchAt = (a, b, up) => { const d = v3(seat[0] + a * 0.30 + 0.03 * b, seat[1] - b * 0.29, seat[2] - a * 0.25).normalize(); return trunk.skinAt(d).addScaledVector(d, up); };
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
    const t = -0.82 + i * 0.33 + 0.05 * Math.sin(i * 4 + s);
    sewn(patchAt(t, s * 0.78, 0.2), patchAt(t + 0.09, s * 1.14, 0.12));
    sewn(patchAt(s * 0.78, t, 0.2), patchAt(s * 1.14, t + 0.08, 0.12));
  }
  // Over the stub, three stitches and one that came loose.
  for (let i = 0; i < 4; i++) sewn(v3(stubAt[0] - 0.55 + i * 0.36, stubAt[1] + 0.42 - i * 0.14, stubAt[2] + 0.52), v3(stubAt[0] - 0.45 + i * 0.36, stubAt[1] + 0.52 - i * 0.14, stubAt[2] - 0.35), 0.05, 0.22);
  // Its nose is a triangle of thread, its mouth two strokes under it.
  const tip = v3(HEAD[0] + 0.07, HEAD[1] - 0.24, HEAD[2] + 2.62);
  for (let i = 0; i < 9; i++) { const t = i / 8, w = 0.42 * (1 - t) ** 0.8 + 0.05; threads.push([pipe([[tip.x - w, tip.y - t * 0.42, tip.z - 0.12 + t * 0.06], [tip.x, tip.y - t * 0.42 - 0.02, tip.z + 0.07 + t * 0.02], [tip.x + w, tip.y - t * 0.42, tip.z - 0.12 + t * 0.06]], 0.042, { sides: thin, steps: thin }), {}]); }
  threads.push([pipe([[tip.x, tip.y - 0.42, tip.z + 0.06], [tip.x + 0.01, tip.y - 0.72, tip.z + 0.02], [tip.x, tip.y - 0.95, tip.z - 0.12]], 0.035, { sides: thin, steps: thin }), {}]);
  for (const s of [-1, 1]) threads.push([pipe([[tip.x, tip.y - 0.93, tip.z - 0.10], [tip.x + s * 0.3, tip.y - 1.08, tip.z - 0.15], [tip.x + s * 0.62, tip.y - 0.98, tip.z - 0.32]], 0.035, { sides: thin, steps: thin + 1 }), {}]);

  // Two buttons that are no pair, each in a hollow of its own.
  const button = (big, thick) => turned([[0, -thick], [big * 0.8, -thick, 0.05], [big, -thick * 0.2, 0.08], [big * 0.97, thick * 0.55, 0.07], [big * 0.80, thick * 0.62, 0.05], [big * 0.70, thick * 0.28, 0.06], [0, thick * 0.22]], { sides: n(32), parts: 3 });
  const holes = (r) => `vec2 h_ = abs(at.local.xz); float hole = smoothstep(0.115, 0.085, length(h_ - ${r.toFixed(2)})); s.tint *= 1.0 - 0.93 * hole; s.shine *= 1.0 - hole; s.coat *= 1.0 - hole;`;
  const kinds = [kit.make('newPlastic', { colour: '#17100f', rough: [0.55, 0], coat: 0.6, coatRough: 0.12, age: [0, 0.15, 0.6, 0], surface: holes(0.17) }),
    kit.make('newPlastic', { colour: '#a86d25', rough: [0.6, 0], coat: 0.7, coatRough: 0.14, through: 0.25, age: [0, 0.12, 0.5, 0.1], surface: 's.tint *= 0.62 + 0.75 * smoothstep(0.3, 0.75, texture(uClouds, at.local.xz * vec2(0.05, 0.16)).r);' + holes(0.2) })];
  eyes.forEach(([x, y, r], i) => {
    const d = v3(x, y, 2.0).normalize();
    const p = skull.skinAt(d).addScaledVector(d, i ? 0.12 : 0.30);
    const one = kit.group(doll, p.toArray());
    one.quaternion.setFromUnitVectors(v3(0, 1, 0), v3(x * (i ? 0.32 : 0.46), 0.12 - i * 0.18, 1).normalize());
    kit.put(button(r * 0.92, 0.2), kinds[i], { parent: one, name: 'button' });
    const k = i ? 0.2 : 0.17, up = 0.07;
    for (const [a, b] of i ? [[[-k, -k], [k, k]], [[-k, k], [k, -k]]] : [[[-k, -k], [-k, k]], [[k, -k], [k, k]]]) threads.push([pipe([[a[0], up - 0.06, a[1]], [(a[0] + b[0]) / 2, up + 0.05, (a[1] + b[1]) / 2], [b[0], up - 0.06, b[1]]], 0.048, { sides: thin, steps: thin }), { matrix: new THREE.Matrix4().compose(p, one.quaternion, v3(1, 1, 1)) }]);
  });
  kit.put(merge(threads), kit.make('wool', { tile: 'cotton', scale: 0.3, colour: '#33242a', fuzz: 0.3 }), { parent: doll, casts: false, name: 'threads' });
  return { object, set: (change) => [base, hair, cream, down].forEach((one) => one.set(change)), hairs };
}
