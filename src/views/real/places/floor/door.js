import * as THREE from 'three';
import { block, merge, strip, turned } from '../../world/shapes.js';
import { DOOR } from '../../../../room/plan.js';
import { WALL } from './hall.js';
import { cuts, ring } from './forms.js';

/**
 * The bedroom door from the rug: a leaf of stiles and rails with four fielded panels, painted many times, kicked for years, and sawn off below by somebody without a
 * bench. Measures of src/room/door.js; the frame of its wall, its middle on the base's floor.
 */
const { width: W, height: H, gap: GAP } = DOOR;

export function* door(kit) {
  const at = kit.group(kit.root, [-30, -0.6, WALL]);
  at.name = 'door';
  // Low down it is grey from mops, and shoes left their rubber; round the knob it shines from hands.
  const kicked = `
    float low = smoothstep(26.0, 5.0, at.local.y + 9.0 * (at.cloud.r - 0.5));
    s.tint *= mix(vec3(1.0), vec3(0.80, 0.76, 0.70), 0.75 * low * (0.55 + 0.6 * at.fine.b));
    vec2 k = vec2(at.local.x * 0.11, (at.local.y + 0.05 * at.local.x * sin(at.local.x * 0.21)) * 0.62);
    float rub = scratches(k + 40.0, ivec2(64), 5, 0.55, 0.12, 0.7, 0.035) * smoothstep(38.0, 12.0, at.local.y) * smoothstep(0.25, 0.6, at.fine.r + 0.2);
    s.tint = mix(s.tint, vec3(0.045, 0.043, 0.05), 0.55 * rub); s.rough = mix(s.rough, 0.6, 0.6 * rub);
    float chip = cells(vec2(at.local.x, at.local.y) * 0.42 + 40.0, ivec2(256), 9, 1.0).z; vec4 c_ = cells(vec2(at.local.x, at.local.y) * 0.42 + 40.0 + 0.10 * (at.fine.rg - 0.5), ivec2(256), 9, 1.0);
    float size_ = 0.10 * step(0.86, c_.z) * smoothstep(46.0, 6.0, at.local.y) * (c_.z - 0.80) * 6.0;
    float gone = smoothstep(size_, size_ * 0.75, c_.x) * step(0.001, size_);
    s.tint = mix(s.tint, vec3(0.50, 0.46, 0.33), gone); s.tint = mix(s.tint, uUnder, smoothstep(size_ * 0.6, size_ * 0.45, c_.x) * step(0.001, size_));
    s.coat *= 1.0 - gone; s.rough = mix(s.rough, 0.7, gone); s.tint *= 1.0 - 0.35 * smoothstep(0.03, 0.0, abs(c_.x - size_)) * step(0.001, size_);
    float hand = exp(-dot(vec2(at.local.x + 29.0, (at.local.y - 97.0) * 0.6) / 9.0, vec2(at.local.x + 29.0, (at.local.y - 97.0) * 0.6) / 9.0));
    s.tint *= 1.0 - 0.28 * hand * at.cloud.a; s.rough -= 0.10 * hand;`;
  const paint = kit.make('paint', { colour: '#a9bcc0', edges: true, bump: 0.55, rough: [0.8, 0.12], age: [0.34, 0.25, 0.6, 0.12], under: '#8a7a5c', surface: kicked });
  // Stiles and rails.
  const leaf = H - 1 - GAP;
  const [low, high] = [[GAP + 12, GAP + 74], [118, 190]];
  const xs = [-W / 2 + 0.3, -28, -5, 5, 28, W / 2 - 0.3];
  const pieces = [0, 2, 4].map((k) => [[xs[k + 1] - xs[k], leaf, 3.6], [(xs[k] + xs[k + 1]) / 2, GAP + leaf / 2, 0.6]]);
  for (const [a, b] of [[GAP, low[0]], [low[1], high[0]], [high[1], GAP + leaf]]) for (const side of [-1, 1]) pieces.push([[23.02, b - a, 3.59], [side * 16.5, (a + b) / 2, 0.6]]);
  const wood = pieces.map(([size, where], i) => {
    const one = block(size, 0.10, { parts: 2 });
    const { uv } = one.attributes;
    for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) + i * 5.3, uv.getY(j) + i * 3.7);
    return [one, { at: where }];
  });
  // The panels lie deeper: a moulding down to them, a slope up to their field.
  const profile = [[-0.02, 2.38], [0.25, 2.42, 0.12], [0.75, 2.05, 0.35], [1.05, 1.35, 0.2], [1.35, 1.2, 0.08], [2.1, 1.18, 0.1], [4.9, 1.72, 0.12], [5.05, 1.95, 0.08], [5.4, 1.96]];
  const panels = [low, high].flatMap(([a, b]) => [-1, 1].map((side) => [ring(23, b - a, 0, profile, { parts: 3, fill: true }), { at: [side * 16.5, (a + b) / 2, 0] }]));
    // Hinges, painted over with the leaf more than once.
  const round_ = cuts(kit, 10);
  const hinge = (y) => [...[0, 1, 2, 3, 4].map((i) => [turned([[0.35, 0], [0.6, 0.06], [0.6, 1.70], [0.35, 1.76]], { sides: round_, parts: 1 }), { at: [W / 2 - 0.1, y + i * 1.82, 2.75] }]), [turned([[0.45, 0], [0.4, 0.5], [0, 0.8]], { sides: round_, parts: 1 }), { at: [W / 2 - 0.1, y + 9.1, 2.75] }], [block([2.3, 9.1, 0.25], 0.1, { parts: 1 }), { at: [W / 2 - 1.3, y + 4.55, 2.42] }]];
  // Behind the panels: no light comes through where they meet the frame.
  const back = [new THREE.BoxGeometry(W - 2, leaf - 0.6, 0.3), { at: [0, GAP + leaf / 2, -0.6] }];
  kit.put(merge([...wood, ...panels, back, ...[24, 172].flatMap(hinge)]), paint, { parent: at, still: { shape: new THREE.BoxGeometry(W, leaf, 3).translate(0, GAP + leaf / 2, 0.6), tint: [0.36, 0.44, 0.46] }, name: 'leaf' });
  yield;
  // The saw went askew: bare wood, its fibres torn, a bead of paint left over the edge.
  const raw = kit.make('wood', { colour: '#a57a50', coat: 0, scale: 0.5, rough: [1, 0.3], age: [0, 0.1, 0.7, 0] });
  if (kit.level.dense > 0.5) kit.put(block([W - 0.66, 0.5, 3.56], 0.05, { parts: 1 }), raw, { parent: at, at: [0, GAP - 0.02, 0.6], turn: [0, 0, 0.3], name: 'saw-cut' });
  // Its frame: a lining and a moulding round it, in the dark paint of the skirting.
  const dark = kit.make('paint', { colour: '#4a3f58', edges: true, bump: 0.5, side: THREE.DoubleSide, age: [0.42, 0.45, 0.6, 0], under: '#7d6248', surface: 's.tint *= 1.0 - 0.3 * smoothstep(20.0, 2.0, at.local.y) * at.fine.b;' });
  const round = [[0, 0], [1.0, 0, 0.1], [1.45, 0.8, 0.3], [1.3, 1.5, 0.15], [1.62, 2.1, 0.3], [1.62, 3.5, 0.4], [1.15, 4.1, 0.25], [1.2, 5, 0.2], [0, 5]];
  const jamb = H + 5;
  const lining = [[[1.6, H, 7], [-W / 2 - 0.75, H / 2, -2.6]], [[1.6, H, 7], [W / 2 + 0.75, H / 2, -2.6]], [[W, 1.6, 7], [0, H + 0.4, -2.6]]];
  kit.put(merge([
    [strip(round, jamb), { at: [W / 2, jamb / 2, 0], turn: [0, 0, 90], size: [1, -1, 1] }], [strip(round, jamb), { at: [-W / 2, jamb / 2, 0], turn: [0, 0, 90] }], [strip(round, W + 10), { at: [0, H, 0] }],
    ...lining.map(([size, where]) => [block(size, 0.15, { parts: 1 }), { at: where }]),
  ]), dark, { parent: at, still: { shape: merge([[[5, H, 1.3], [-W / 2 - 2.5, H / 2, 0.65]], [[5, H, 1.3], [W / 2 + 2.5, H / 2, 0.65]], [[W + 10, 5, 1.3], [0, H + 2.5, 0.65]]].map(([size, where]) => [new THREE.BoxGeometry(...size), { at: where }])), tint: [0.07, 0.05, 0.1] }, name: 'door-frame' });
  yield;
  const screw = (x, y, z) => [turned([[0.42, 0], [0.36, 0.1, 0.06], [0, 0.12]], { sides: 14, parts: 2 }), { at: [x, y, z], turn: [90, 0, 0] }];
  kit.put(merge([
    [block([5, 15, 0.35], 0.14, { parts: 3 }), { at: [-31.5, 98.4, 2.5] }], ...[92, 104.8].map((y) => screw(-31.5, y, 2.66)),
    [turned([[0, 0], [1.5, 0, 0.1], [1.2, 0.5, 0.2], [0.95, 1.4, 0.4], [1.3, 2.4, 0.5], [2.6, 3.2, 0.9], [2.75, 4.6, 0.9], [1.5, 5.7, 0.7], [0, 5.8]], { sides: cuts(kit, 26), parts: 3 }), { at: [-31.5, 101, 2.66], turn: [90, 0, 0] }],
  ]), kit.make('brass', { surface: 'float key_ = smoothstep(0.03, -0.03, min(length(at.local.xy - vec2(-31.5, 95.4)) - 0.42, max(abs(at.local.x + 31.5) - 0.17, abs(at.local.y - 94.6) - 0.8))); s.tint *= 1.0 - 0.97 * key_; s.metal *= 1.0 - key_; s.rough = mix(s.rough, 0.9, key_);' }), { parent: at, still: { shuts: false }, name: 'door-knob' });
  yield;
}
