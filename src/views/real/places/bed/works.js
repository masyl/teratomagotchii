import * as THREE from 'three';
import { block, cut, merge, pipe, turned } from '../../world/shapes.js';
import { chance } from '../../world/soft.js';
import { fineness } from './cloth.js';

/** The two that have works in them: the music box and the flashlight, as in src/objects/musicbox.js and flashlight.js. */

/** The lid is gone, two hinges are left: a drum with pins, a comb of steel, a crank on its side with a red knob. */
export function musicbox(kit) {
  const { dense } = kit.level;
  const n = (v) => Math.max(8, Math.round(v * fineness(dense)));
  const parts = dense === 1 ? 3 : dense > 0.5 ? 2 : 1;
  const object = kit.group();
  const paint = kit.make('paint', { colour: '#5a7d85', edges: true, under: '#a57b4c', age: [0.72, 0.25, 0.55, 0.05], surface: `
    // A line that somebody drew round its front with a thin brush.
    vec2 e = vec2(3.3, 2.0) - abs(at.local.xy); float m = min(e.x, e.y) - 0.34 - 0.03 * sin(at.local.x * 5.0 + at.local.y * 3.0);
    float on = step(0.9, abs(flat_.z)) * smoothstep(0.06, 0.03, abs(m)) * (1.0 - bare) * step(0.25, at.fine.r + 0.2);
    s.tint = mix(s.tint, hex(0xd9c998), 0.8 * on);` });
  const [w, h, d, t] = [6.6, 4, 5.3, 0.55];
  kit.put(merge([[block([w, h, t], 0.09, { parts }), { at: [0, 0, d / 2 - t / 2] }], [block([w, h, t], 0.09, { parts }), { at: [0, 0, -d / 2 + t / 2] }], [block([t, h - 0.03, d - 2 * t + 0.02], 0.06, { parts }), { at: [-w / 2 + t / 2, 0, 0] }], [block([t, h - 0.03, d - 2 * t + 0.02], 0.06, { parts }), { at: [w / 2 - t / 2, 0, 0] }]]), paint, { parent: object, name: 'musicbox' });
  kit.put(merge([[block([7.2, 0.9, 5.8], 0.28, { parts: parts + 1 }), { at: [0, -2.45, 0] }]]), kit.make('wood', { colour: '#8c5f3c', edges: true, scale: 0.35, age: [0.7, 0.2, 0.6, 0], under: '#c39a6b' }), { parent: object });
  // Its floor is felt that has gone thin.
  kit.put(block([w - 2 * t, 0.3, d - 2 * t], 0.02, { parts: 1 }), kit.make('cotton', { colour: '#2c2226', scale: 0.5, age: [0, 0.8, 0.5, 0] }), { parent: object, at: [0, -0.6, 0] });

  const [brass, steel] = [[], []];
  const screw = (at, turn = [0, 0, 0], r = 0.17) => steel.push([turned([[0, -0.05], [r, -0.05], [r, 0.03, 0.03], [r * 0.6, 0.09, 0.05], [0, 0.10]], { sides: n(14), parts: 1 }), { at, turn }]);
  // The bed plate, two bearings, the comb on its block.
  brass.push([block([5.2, 0.22, 3.9], 0.06, { parts: 1 }), { at: [0, -0.32, 0] }], [block([4.7, 1.3, 0.7], 0.06, { parts: 1 }), { at: [0, 0.45, 1.65] }]);
  for (const x of [-2.42, 2.42]) brass.push([block([0.28, 2.0, 1.1], 0.10, { parts: 2 }), { at: [x, 0.6, -0.5] }]);
  steel.push([block([4.7, 0.14, 0.85], 0.03, { parts: 1 }), { at: [0, 1.17, 1.62] }]);
  for (let i = 0; i < 20; i++) steel.push([new THREE.BoxGeometry(0.175, 0.08, 1.0 - i * 0.012), { at: [-2.16 + i * 0.2275, 1.17, 0.78 + i * 0.006] }]);
  for (const x of [-1.8, 0, 1.8]) screw([x, 1.25, 1.78]);
  for (const [x, z] of [[-2.3, -1.6], [2.3, -1.6]]) screw([x, -0.18, z]);
  // What brakes it: a worm and its two wings.
  steel.push([new THREE.CylinderGeometry(0.09, 0.09, 1.5, 8), { at: [1.5, 0.55, -1.72] }], [new THREE.BoxGeometry(0.85, 0.42, 0.04), { at: [1.5, 1.05, -1.72], turn: [0, 35, 0] }]);
  brass.push([new THREE.CylinderGeometry(0.62, 0.62, 0.14, n(30)), { at: [0.6, 0.5, -1.75], turn: [90, 0, 0] }]);
  // The hinges of the lid that is gone, one bent.
  for (const [x, a] of [[-2, 0], [2, 24]]) {
    brass.push([block([0.95, 0.72, 0.07], 0.03, { parts: 1 }), { at: [x, 1.6, -d / 2 - 0.04] }], [pipe([[x - 0.46, 2.02, -d / 2 - 0.08], [x + 0.46, 2.02, -d / 2 - 0.08]], 0.09, { sides: 8, steps: 2 }), {}], [block([0.95, 0.6, 0.07], 0.03, { parts: 1 }), { at: [x, 2.3, -d / 2 - 0.12 - a * 0.004], turn: [-a, 0, 0] }]);
    for (const k of [-0.28, 0.28]) screw([x + k, 1.55, -d / 2 - 0.08], [-90, 0, 0], 0.10);
  }
  const gold = kit.make('brass', { rough: [0.95, 0.10] });
  const bright = kit.make('steel', { colour: '#bfc3c6', rough: [0.9, 0.05] });
  kit.put(merge(brass), gold, { parent: object });
  kit.put(merge(steel), bright, { parent: object });

  const drum = kit.group(object, [0, 0.95, -0.52]);
  const [random, pins] = [chance(123), []];
  pins.push([turned([[0, -2.2], [1.02, -2.2, 0.05], [1.05, -2.15], [1.05, 2.15], [1.02, 2.2, 0.05], [0, 2.2]], { sides: n(56), parts: 2 }), { turn: [0, 0, 90] }]);
  for (const x of [-2.22, 2.22]) pins.push([turned([[0, -0.08], [1.12, -0.08, 0.03], [1.12, 0.08, 0.03], [0, 0.08]], { sides: n(48), parts: 1 }), { at: [x, 0, 0], turn: [0, 0, 90] }]);
  for (let i = 0; i < Math.round(130 * dense); i++) {
    const a = random() * 6.2832, x = -2.16 + Math.floor(random() * 20) * 0.2275;
    pins.push([new THREE.CylinderGeometry(0.028, 0.045, 0.2, 5), { matrix: new THREE.Matrix4().makeRotationX(a).multiply(new THREE.Matrix4().makeTranslation(x, 1.13, 0)) }]);
  }
  kit.put(merge(pins), gold, { parent: drum, name: 'drum' });

  // On its side: a shaft, an arm, and a knob that is redder where no finger was.
  const crank = kit.group(object);
  const arm = cut(new THREE.Shape().absarc(0, 0, 0.42, Math.PI, 0, false).lineTo(0.27, 1.9).absarc(0, 1.9, 0.27, 0, Math.PI, false).closePath(), 0.2, 0.05, { parts: 2, curve: 10 });
  kit.put(merge([[turned([[0, 0], [0.42, 0], [0.42, 0.9, 0.05], [0, 0.9]], { sides: 24, parts: 2 }), { at: [3.28, 0, 0], turn: [0, 0, -90] }], [arm, { at: [4.0, 0, 0], turn: [0, 90, 0] }], [turned([[0, 0], [0.14, 0], [0.14, 0.5], [0, 0.5]], { sides: 12, parts: 1 }), { at: [4.15, 1.9, 0], turn: [0, 0, -90] }]]), gold, { parent: crank, name: 'crank' });
  const red = kit.make('paint', { colour: '#9d3c35', edges: true, under: '#b98a5c', age: [0.6, 0.1, 0.5, 0], coat: 0.4, coatRough: 0.25 });
  kit.put(turned([[0, 0], [0.42, 0, 0.1], [0.50, 0.25, 0.1], [0.70, 0.75, 0.35], [0.48, 1.18, 0.3], [0, 1.24]], { sides: n(36), parts: 5 }), red, { parent: crank, at: [4.36, 1.9, 0], turn: [0, 0, -90] });
  // A heart of thin wood, glued to its front a little askew.
  const heart = new THREE.Shape().moveTo(0, -1.0).bezierCurveTo(-0.55, -0.45, -1.15, -0.1, -1.1, 0.42).bezierCurveTo(-1.05, 0.92, -0.35, 1.02, 0, 0.45).bezierCurveTo(0.35, 1.02, 1.05, 0.92, 1.1, 0.42).bezierCurveTo(1.15, -0.1, 0.55, -0.45, 0, -1.0);
  kit.put(cut(heart, 0.2, 0.07, { parts: 3, curve: 14 }), kit.make('paint', { colour: '#9d3c35', age: [0, 0.1, 0.5, 0], surface: 'float chip = smoothstep(0.70, 0.73, at.fine.r * 0.75 + at.cloud.b * 0.35); s.tint = mix(s.tint, hex(0xb98a5c), chip); s.rough += 0.2 * chip;' }), { parent: object, at: [0, 0.05, d / 2 - 0.02], turn: [0, 0, -5] });
  const now = { playing: false, turned: 0, wound: 0.6, side: -1 };
  const seat = () => { drum.rotation.x = now.turned; crank.rotation.set(now.wound, now.side < 0 ? Math.PI : 0, 0); };
  kit.every((seconds) => {
    if (!now.playing) return;
    now.turned += seconds * 0.9; now.wound += seconds * 0.35;
    seat();
  });
  return {
    object, set() {},
    /** playing: the drum and the crank go round by themselves. crank, drum: where they stand, radians; side: −1 the crank is on the left. */
    show({ playing = false, crank: wound, drum: at, side = -1 }) {
      Object.assign(now, { playing: !!playing, side, ...(wound !== undefined && { wound }), ...(at !== undefined && { turned: at }) });
      seat();
    },
  };
}

/** Red tin with grooves for the fingers, a cream head, a switch one slides; behind its glass a mirror and a bulb. It points along +X. */
export function flashlight(kit) {
  const { dense } = kit.level;
  const n = (v) => Math.max(16, Math.round(v * fineness(dense)));
  const object = kit.group();
  const all = kit.group(object);
  all.rotation.z = 0.045; // its tail is thinner than its head: it lies askew
  const lay = [0, 0, -90];
  const flutes = turned([[1.38, -3.0], [1.47, -2.85, 0.06], [1.45, -2.6], [1.45, 0.35], [1.47, 0.55, 0.06], [1.40, 0.72]], { sides: n(120), parts: 2 });
  const { position } = flutes.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    if (y < -2.7 || y > 0.45) continue;
    const a = Math.atan2(x, z), k = 1 - 0.045 * (0.5 - 0.5 * Math.cos(a * 15)) ** 3;
    position.setXYZ(i, x * k, y, z * k);
  }
  // Points between the ends, so that the grooves run into the tin and do not end in a ramp.
  flutes.computeVertexNormals();
  const tin = kit.make('enamel', { colour: '#b04a35', edges: true, age: [0.66, 0.15, 0.5, 0], under: '#a9a8a4', rough: [1.1, 0.06], surface: 'float worn_ = smoothstep(0.62, 0.70, at.fine.r * 0.6 + at.cloud.a * 0.5); s.tint = mix(s.tint, hex(0x8d8a86), 0.8 * worn_); s.metal = max(s.metal, 0.7 * max(worn_, bare)); s.rough = mix(s.rough, 0.38, max(worn_, bare)); float groove = 0.5 - 0.5 * cos(atan(at.local.y, at.local.z) * 15.0); s.tint *= 1.0 - 0.25 * pow(groove, 3.0) * step(-2.7, at.local.x) * step(at.local.x, 0.45);' });
  kit.put(merge([[flutes, { turn: lay }]]), tin, { parent: all, name: 'flashlight' });
  const cream = kit.make('plastic', { colour: '#dccba0', age: [0, 0.2, 0.7, 0.6] });
  const grip = (p) => { const r = Math.hypot(p.x, p.z); if (p.y > 2.15 && p.y < 3.1 && r > 1.9) { const k = 1 + (0.045 * Math.cos(Math.atan2(p.x, p.z) * 36)) / r; p.x *= k; p.z *= k; } };
  kit.put(merge([[turned([[1.2, 0.68], [1.52, 0.7, 0.06], [1.55, 0.95, 0.1], [1.98, 1.95, 0.25], [2.02, 2.2, 0.08], [2.02, 3.1, 0.06], [2.0, 3.4, 0.1], [1.86, 3.48, 0.05], [1.76, 3.4, 0.04], [1.74, 3.1]], { sides: n(108), parts: 2, bend: grip }), { turn: lay }]]), cream, { parent: all });
  const dark = kit.make('plastic', { colour: '#352b32', age: [0, 0.35, 0.6, 0] });
  const steel = kit.make('steel', { rough: [1, 0.05] });
  const rib = (p) => { const r = Math.hypot(p.x, p.z); if (r > 1.6) { const k = 1 + (0.03 * Math.cos(Math.atan2(p.x, p.z) * 40)) / r; p.x *= k; p.z *= k; } };
  const slide = [0, 1, 2, 3].map((i) => [block([0.10, 0.12, 0.62], 0.03, { parts: 1 }), { at: [-0.72 + i * 0.19, 1.82, 0] }]);
  kit.put(merge([[turned([[0, -3.72], [1.2, -3.72, 0.15], [1.68, -3.6, 0.15], [1.70, -2.98, 0.08], [1.40, -2.92]], { sides: n(80), parts: 2, bend: rib }), { turn: lay }], [block([1.0, 0.34, 0.78], 0.12, { parts: 3 }), { at: [-0.45, 1.62, 0] }], ...slide]), dark, { parent: all });
  kit.put(merge([[block([2.5, 0.16, 1.1], 0.07, { parts: 2 }), { at: [-0.55, 1.46, 0] }], [new THREE.TorusGeometry(0.42, 0.055, 7, 26), { at: [-4.02, -0.28, 0], turn: [0, 0, 12] }], [turned([[0, 0], [0.2, 0], [0.2, 0.2, 0.06], [0, 0.22]], { sides: 12, parts: 2 }), { at: [-3.68, 0.1, 0], turn: [0, 0, 90] }]]), steel, { parent: all });
  const uniforms = { uOn: { value: 0 } };
  const mirror = kit.make('steel', { colour: '#dfe2e4', rough: [0.45, 0], bump: 0.3, side: THREE.DoubleSide, uniforms, own: 'uniform float uOn;', surface: 's.glow = uOn * vec3(0.9, 0.66, 0.39) * (0.25 + 0.75 * pow(clamp(1.0 - length(at.local.yz) / 1.8, 0.0, 1.0), 0.6));' });
  kit.put(merge([[turned([[1.74, 3.22], [1.45, 2.75, 0.4], [0.95, 2.2, 0.4], [0.42, 1.95], [0.3, 1.95]], { sides: n(48), parts: 4 }), { turn: lay }]]), mirror, { parent: all, casts: false });
  const bulb = kit.make('glow', { colour: '#cfc8bc', rough: [0.6, 0] });
  kit.put(new THREE.SphereGeometry(0.36, 18, 12), bulb, { parent: all, at: [2.35, 0, 0], casts: false });
  if (dense > 0.5) kit.put(merge([[turned([[1.78, 3.26], [1.2, 3.36, 0.5], [0, 3.42]], { sides: n(48), parts: 3 }), { turn: lay }]]), kit.make('glass', { age: [0, 0.35, 0.5, 0] }), { parent: all, casts: false, seen: false, order: 1 });
  return {
    object, all, set() {},
    show({ on = false }) {
      uniforms.uOn.value = on ? 1 : 0;
      bulb.set({ glow: on ? [5, 3.7, 2.2] : [0, 0, 0] });
    },
  };
}
