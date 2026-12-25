import * as THREE from 'three';
import { block, merge, pipe, turned } from '../../world/shapes.js';
import { chance, fibres } from '../../world/soft.js';
import { SPOTS } from '../../../../room/plan.js';
import { FLOOR, WALL } from './hall.js';
import { cuts, ring } from './forms.js';

/** The cushion beside the rug, the fluff no broom gets at, the plate with the switches, the socket behind the TV (src/room/corner.js, src/closeups/wallPlate.js). */

/** Round, in old velveteen, sat on for years: pleats run from its button, and its middle never comes up again. */
export function* cushion(kit) {
  const at = kit.group(kit.root, [48, FLOOR + 0.05, -12], 20);
  at.name = 'cushion';
  at.rotation.z = THREE.MathUtils.degToRad(1.5);
  const line = [[0, 0.1], [9, 0.15], [12.6, 0.7], [14, 2.1], [14.1, 2.5], [13.5, 3.5], [11.6, 4.35], [8.5, 4.65], [5, 4.3], [2.6, 3.5], [1.2, 2.75], [0, 2.6]];
  const smooth = new THREE.CatmullRomCurve3(line.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal').getPoints(cuts(kit, 32)).map(({ x, y }) => [Math.max(0, x), y]);
  const pleat = (a) => Math.abs(Math.sin(a * 7 + 0.5 * Math.sin(a * 3) + 0.2)) ** 0.7;
  const shape = turned(smooth, { sides: cuts(kit, 84), parts: 1, bend: (p, a) => {
    const r = Math.hypot(p.x, p.z);
    if (r < 0.01) return;
    const near = Math.exp(-(((r - 3.6) / 2.6) ** 2)), rim = Math.exp(-(((r - 12.4) / 1.5) ** 2));
    const top = p.y > 2.3 ? 1 : 0;
    p.y += top * (0.75 * near * (pleat(a) - 0.55) + 0.30 * rim * (Math.abs(Math.sin(a * 16 + 2 * Math.sin(a * 5))) - 0.6) + 0.35 * Math.sin(a * 2 + 0.7) * (r / 14) + 0.22 * Math.sin(p.x * 0.6 + 1.3 * Math.sin(p.z * 0.45)));
    const k = 1 + 0.018 * Math.sin(a * 3 + 1) + 0.012 * Math.sin(a * 7);
    p.x *= k; p.z *= k;
  } });
  const teal = {
    colour: '#466466', scale: 0.8, bump: 1.4, fuzz: 0.75, soft: 0.4, age: [0, 0.2, 0.35, 0.1],
    surface: `
      // Velveteen: dark straight on, light where it turns away; bald where he sits.
      float r_ = length(at.local.xz), knob_ = step(r_, 1.24) * step(3.0, at.local.y); vec3 yellow = s.tint / uColour * vec3(0.47, 0.37, 0.14); float bald = smoothstep(4.0, 7.0, r_) * smoothstep(11.5, 8.0, r_) * smoothstep(0.35, 0.65, at.cloud.r + 0.3 * at.fine.g - 0.1) * step(2.3, at.local.y);
      s.tint *= mix(0.66, 1.12, bald); s.fuzz *= 1.0 - 0.7 * bald;
      float brushed = smoothstep(0.25, 0.75, at.fine.r * 0.5 + at.cloud.b * 0.5); s.tint *= 0.88 + 0.22 * brushed; s.tint = mix(s.tint, yellow, knob_);`,
  };
  const piping = pipe(Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * Math.PI * 2, k = 14.15 * (1 + 0.018 * Math.sin(a * 3 + 1) + 0.012 * Math.sin(a * 7)); return [k * Math.sin(a), 2.4 + 0.12 * Math.sin(a * 5), k * Math.cos(a)]; }), 0.32, { sides: 6, steps: cuts(kit, 100), closed: true });
  const button = turned([[0, 0.75], [0.7, 0.68, 0.3], [1.2, 0.3, 0.2], [1.1, 0], [0, 0]].reverse(), { sides: cuts(kit, 20), parts: 2 });
  kit.put(merge([[shape, {}], [piping, {}], [button, { at: [0, 2.85, 0] }]]), kit.make('cotton', teal), { parent: at, still: { shape: new THREE.CylinderGeometry(12, 13, 4.2, 10).translate(0, 2.1, 0), tint: [0.06, 0.15, 0.16] }, name: 'cushion' });
  yield;
}

/** Grey fluff that gathers along the skirting and under the crate, and what fell on the floor. */
export function fluff(kit) {
  if (kit.level.dense < 0.5) return;
  const random = chance(67);
  const spots = [];
  for (const [x, y, z, r, many] of [[15.4, FLOOR, -42.5, 1.5, 90], [-71.5, FLOOR, -44.6, 1.3, 70], [31.5, FLOOR, -26, 0.8, 40], [58, FLOOR, -44.2, 1.7, 90], [47.5, FLOOR, 8, 0.6, 25]]) {
    for (let i = 0; i < many * kit.level.dense; i++) {
      const n = new THREE.Vector3(random() - 0.5, random() * 0.8, random() - 0.5).normalize();
      spots.push({ p: new THREE.Vector3(x, y + 0.05, z).addScaledVector(n, r * 0.45 * random()).add(new THREE.Vector3(r * 0.7 * (random() - 0.5), 0, r * 0.4 * (random() - 0.5))), n, skin: new THREE.Vector3(0, 1, 0), uv: [i, i], long: r * (0.5 + 0.6 * random()) });
    }
  }
  fibres(kit, null, kit.make('cotton', { colour: '#8b867e', fibre: [1, 0.006, 0.8, 0.2] }), { spots, lean: 0.9, vary: 0.5, pieces: 3, name: 'fluff' });
}

/** A number in seven bars, in a shader. */
const SEVEN = /* glsl */ `
uniform vec2 uDigits;
float bar(vec2 p, vec2 a, vec2 b) { vec2 d = b - a, q = p - a; float l = length(d); vec2 w = d / l; float t = dot(q, w), o = abs(dot(q, vec2(-w.y, w.x))); return step(0.07, t) * step(t, l - 0.07) * step(o, 0.105 - max(0.0, abs(t - l * 0.5) - l * 0.5 + 0.16)); }
float seven(vec2 p, int n) {
  int on = n == 0 ? 63 : n == 1 ? 6 : n == 2 ? 91 : n == 3 ? 79 : n == 4 ? 102 : n == 5 ? 109 : n == 6 ? 125 : n == 7 ? 7 : n == 8 ? 127 : 111;
  float s = 0.0;
  vec2 A = vec2(0.0, 2.0), B = vec2(1.0, 2.0), C = vec2(0.0, 1.0), D = vec2(1.0, 1.0), E = vec2(0.0), F = vec2(1.0, 0.0);
  if ((on & 1) > 0) s += bar(p, A, B); if ((on & 2) > 0) s += bar(p, D, B); if ((on & 4) > 0) s += bar(p, F, D); if ((on & 8) > 0) s += bar(p, E, F);
  if ((on & 16) > 0) s += bar(p, E, C); if ((on & 32) > 0) s += bar(p, C, A); if ((on & 64) > 0) s += bar(p, C, D);
  return min(s, 1.0);
}`;

/** The thermostat and two switches in one plate, 100 cm up, on the side of the door's knob. → step(facts) */
export function* plate(kit) {
  const [x, y] = SPOTS.plate.at;
  const at = kit.group(kit.root, [x - 64, y + 71.4, WALL]);
  at.name = 'plate';
  const cream = kit.make('plastic', {
    colour: '#d3cab3', scale: 0.5, bump: 0.5, edges: true, under: '#c9bb94', age: [0.15, 0.35, 0.85, 0.75],
    // Grey where hands feel for the switches in the dark.
    surface: 'float dark_ = exp(-pow((at.local.y + 4.0) / 4.0, 2.0)) * smoothstep(0.25, 0.7, at.cloud.a + 0.3 * at.fine.r); s.tint *= 1.0 - 0.30 * dark_;',
  });
  const recess = (px, py, w, h) => [ring(w + 0.7, h + 0.7, 0.35, [[0, 1.12], [0.05, 1.34, 0.06], [0.28, 1.3, 0.05], [0.36, 0.95]], { corner: 4, parts: 2 }), { at: [px, py, 0] }];
  kit.put(merge([
    [ring(11, 16, 0.9, [[0, 0], [0, 0.7, 0.1], [0.45, 1.2, 0.3], [0.8, 1.22]], { corner: 6, fill: true }), {}], recess(-2.4, -4.2, 2.6, 4.4), recess(2.4, -4.2, 2.6, 4.4), recess(0, 4, 8, 4.5),
    // The socket behind the TV: older, and with two plugs in it.
    [ring(9.4, 7, 0.8, [[0, 0], [0, 0.6, 0.1], [0.4, 1.0, 0.25], [0.7, 1.02]], { corner: 4, parts: 2, fill: true }), { at: [51.4 - (x - 64), 14.2 - (y + 71.4), 0] }],
  ]), cream, { parent: at, still: { shuts: false }, name: 'plate' });
  const digits = { value: new THREE.Vector2(2, 0) };
  kit.put(block([8, 4.5, 0.3], 0.08, { parts: 1 }), kit.make('newPlastic', {
    colour: '#2a1712', scale: 0.3, bump: 0.03, rough: [0.3, 0], coat: 1, coatRough: 0.06, age: [0, 0.2, 0.5, 0], uniforms: { uDigits: digits }, own: SEVEN,
    surface: `
      vec2 p = (at.local.xy - vec2(-1.7, -1.35)) / 1.35; p.x -= p.y * 0.10;
      float lit = seven(p, int(uDigits.x)) + seven(p - vec2(1.45, 0.0), int(uDigits.y)) + smoothstep(0.2, 0.16, abs(length(p - vec2(2.95, 1.82)) - 0.17) + 0.09);
      s.glow = vec3(1.0, 0.36, 0.07) * (0.006 + 0.26 * min(lit, 1.0)) * step(0.1, at.local.z);`,
  }), { parent: at, at: [0, 4, 1.13], still: { shuts: false }, name: 'plate-window' });
  yield;
  // Rockers, a neon in each window over them: it burns while the light is off.
  const burns = { value: new THREE.Vector2() };
  kit.put(merge([-2.4, 2.4].map((px) => [block([0.9, 0.9, 0.3], 0.14, { parts: 2 }), { at: [px, -0.95, 1.24] }])), kit.make('newPlastic', { colour: '#8a4a2c', rough: [0.5, 0], scale: 0.3, bump: 0.05, own: 'uniform vec2 uBurns;', uniforms: { uBurns: burns }, surface: 's.glow = vec3(0.35, 0.085, 0.015) * (at.local.x < 0.0 ? uBurns.x : uBurns.y);' }), { parent: at, casts: false, name: 'neons' });
  const switches = [-2.4, 2.4].map((px, i) => {
    const rocker = kit.put(block([2.5, 4.3, 1.1], 0.22, { parts: 3 }), cream, { parent: at, at: [px, -4.2, 1.2], still: { shuts: false }, name: `rocker-${i}` });
    return { rocker, key: ['bulb', 'lamp'][i], was: null };
  });
  yield;
  return (facts) => {
    const shown = Math.min(99, Math.max(0, facts.temperature));
    digits.value.set(Math.floor(shown / 10), shown % 10);
    burns.value.set(facts.bulb ? 0 : 1, facts.lamp ? 0 : 1);
    for (const one of switches) {
      if (one.was === facts[one.key]) continue;
      one.was = facts[one.key];
      one.rocker.rotation.x = one.was ? -0.13 : 0.13;
    }
  };
}
