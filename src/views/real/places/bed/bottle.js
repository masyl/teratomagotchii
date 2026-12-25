import * as THREE from 'three';
import { merge, pipe, turned } from '../../world/shapes.js';
import { clamp, line, lumps, mix, skin, smooth, steps, fineness } from './cloth.js';

/** The hot-water bottle, as in src/objects/bottle.js: old red rubber, half full of water that makes it sag, ribs that keep it from burning, a cream stopper. It lies along x. */
const WIDTH = [[-5.4, 1.5], [-5.2, 2.5], [-4.8, 3.15], [-4, 3.5], [-3, 3.6], [0, 3.5], [2, 3.4], [2.7, 3.1], [3.3, 2.3], [3.7, 1.4], [4.1, 0.95], [4.4, 0.85]];
const table = (list, x) => {
  const i = clamp(list.findIndex(([at]) => at >= x), 1, list.length - 1);
  const [[a, u], [b, w]] = [list[i - 1], list[i]];
  return mix(u, w, smooth(a, b, x) * 0.5 + clamp((x - a) / (b - a)) * 0.5);
};

export function bottle(kit) {
  const { dense } = kit.level;
  const object = kit.group();
  const flat = kit.group(object, [-0.35, 0, 0]);
  const round = steps(Math.round(56 * fineness(dense)), 0, Math.PI * 2);
  const along = line(-5.4, 4.4, (x) => (x < -4.6 || x > 2.4 ? 0.18 : 0.42) / fineness(dense));
  const at = (a, x) => {
    const w = table(WIDTH, x);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    // The water has run to where it is lowest; near the neck it is empty and the two walls nearly meet.
    const full = 1.42 * smooth(-5.7, -3.2, x) * (1 - 0.40 * smooth(0.6, 3.4, x)) * (1 - smooth(3.2, 4.2, x) * 0.05) + 0.16;
    const z = Math.sign(c) * Math.abs(c) ** 0.82 * w;
    const body = Math.max(0, 1 - Math.abs(z / Math.max(w, 0.01)) ** 2.6) ** 0.62;
    const neck = smooth(3.2, 4.1, x);
    let y = Math.sign(s) * mix(full * body, 0.85 * Math.abs(s), neck);
    y += Math.sign(s) * (0.12 * lumps(x, z, 2.6, 51) + 0.05 * lumps(x, z, 1.1, 52)) * body * (1 - neck);
    // Folds that go from the shoulders to the neck.
    y += Math.sign(s) * 0.10 * Math.sin(Math.atan2(z, 4.6 - x) * 13) * smooth(1.4, 2.6, x) * smooth(4.0, 3.2, x) * body;
    return [x, Math.max(y, -1.42), z];
  };
  const shape = skin(round, along, at, { turn: false, closed: true, uv: (a, x) => [x, at(a, x)[2] + (a > Math.PI ? 9 : 0)] });
  const rubber = kit.make('rubber', {
    colour: '#9c4246', shine: 0.045, rough: [0.95, 0.02], age: [0, 0.4, 0.55, 0.12], soft: 0.08,
    surface: `
      vec3 l = at.local; float px = length(fwidth(at.cm)) * 0.7;
      float wide_ = 3.55 - 0.10 * abs(l.x + 1.5);
      float field = smoothstep(0.62, 0.78, wide_ - abs(l.z)) * smoothstep(-4.55, -4.35, l.x) * smoothstep(2.3, 2.1, l.x) * smoothstep(0.45, 0.7, abs(flat_.y));
      float oval = length(vec2((l.x + 1.1) / 1.55, l.z / 1.05)), out_ = smoothstep(0.98, 1.06, oval);
      float rib = l.z * 13.4; float high = 0.62 * field * out_ * smoothstep(0.24, 0.08, px);
      tilt.y += high * sin(rib);
      s.deep *= 1.0 - 0.45 * field * out_ * (0.5 - 0.5 * cos(rib));
      s.tint *= 1.0 - 0.16 * field * out_ * (0.5 - 0.5 * cos(rib)) + 0.10 * field * out_ * (0.5 + 0.5 * cos(rib)) * at.fine.r;
      // A moulded mark: a ring, and three waves in it.
      float ring = exp(-pow((oval - 0.90) / 0.055, 2.0)); vec2 out2 = normalize(vec2((l.x + 1.1) / 2.4, l.z / 1.1) + 1e-4);
      float top_ = smoothstep(0.45, 0.7, abs(flat_.y));
      tilt += top_ * out2 * 0.7 * ring * sign(oval - 0.90) * min(1.0, abs(oval - 0.90) / 0.04);
      float wave = l.x + 1.1 - 0.16 * sin(l.z * 5.5), w2 = mod(wave + 0.25, 0.5) - 0.25;
      tilt.x += top_ * smoothstep(0.72, 0.62, oval) * 0.7 * (w2 / 0.09) * exp(-pow(w2 / 0.09, 2.0));
      // Rubber that is old blooms: grey where it is not touched, dark and smooth where it is.
      float bloom = smoothstep(0.35, 0.75, at.cloud.r * 0.6 + at.fine.g * 0.5) * (1.0 - 0.6 * smoothstep(0.55, 0.9, s.deep) * 0.5);
      s.tint = mix(s.tint, s.tint * 0.8 + vec3(0.085, 0.075, 0.07), 0.55 * bloom); s.rough += 0.14 * bloom;
      s.tint *= 1.0 - 0.35 * smoothstep(2.6, 4.2, l.x) * at.fine.b;`,
  });
  // The bead where the two halves of the mould met, all round.
  const outline = [];
  for (let i = 0; i < along.length - 3; i += 2) outline.push([along[i], 0, table(WIDTH, along[i]) + 0.05]);
  const bead = [...outline, ...outline.slice().reverse().map(([x, y, z]) => [x, y, -z])];
  const funnel = turned([[0.80, 0], [0.86, 0.35, 0.1], [1.05, 0.62, 0.2], [1.28, 1.02, 0.12], [1.30, 1.18, 0.06], [1.18, 1.2, 0.05], [0.8, 0.8]], { sides: Math.round(56 * fineness(dense)) });
  const collar = [0.12, 0.3].map((y) => [new THREE.TorusGeometry(0.88, 0.075, 6, dense > 0.5 ? 40 : 24), { at: [3.95 + y, 0, 0], turn: [0, 90, 0] }]);
  const tab = new THREE.TorusGeometry(0.42, 0.14, 6, 20).scale(1.25, 1, 1);
  kit.put(merge([[shape, {}], [pipe(bead, 0.13, { sides: 7, steps: Math.round(170 * fineness(dense)), closed: true, flat: 1.3 }), {}], [funnel, { at: [4.05, 0, 0], turn: [0, 0, -90] }], ...collar, [tab, { at: [-5.55, -0.35, 0], turn: [90, 0, 0] }]]), rubber, { parent: flat, name: 'bottle' });
  const cap = turned([[0, 0], [0.72, 0], [0.98, 0.1, 0.08], [1.0, 0.36, 0.1], [0.5, 0.44, 0.12], [0.42, 0.72, 0.1], [0, 0.74]], { sides: Math.round(Math.max(33, 66 * fineness(dense))), parts: 2, bend: (p) => { const r = Math.hypot(p.x, p.z); if (r > 0.9) { const k = 1 + 0.035 * Math.cos(Math.atan2(p.x, p.z) * 22) / r; p.x *= k; p.z *= k; } } });
  const wing = new THREE.TorusGeometry(0.36, 0.11, 6, 20).scale(1, 0.72, 1);
  kit.put(merge([[cap, { at: [4.98, 0, 0], turn: [0, 0, -90] }], [wing, { at: [5.78, 0, 0], turn: [18, 0, 90] }]]), kit.make('plastic', { colour: '#ddcb9c', age: [0, 0.2, 0.8, 0.7] }), { parent: flat, name: 'stopper' });
  return { object, rubber, set: (change) => rubber.set(change) };
}
