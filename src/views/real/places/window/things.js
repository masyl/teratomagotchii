import * as THREE from 'three';
import { GLOBE } from '../../../../objects/globe.js';
import { HANDFAN } from '../../../../objects/handfan.js';
import { MAGNIFIER } from '../../../../objects/magnifier.js';
import { MISTER } from '../../../../objects/mister.js';
import { ball, carve, cut, merge, pipe } from '../../world/shapes.js';
import { folded, turned as wheel } from './round.js';
import { LOOK_GLSL } from './town.js';

/**
 * The four things of the sill (src/objects/window.js) as what they are: a mister off a market stall, a fan that runs on one battery, a reading glass, a globe with
 * snow. Each hangs in a group whose origin is that of the 3D's body, so that a hand which holds that one holds this one.
 */
/** How many flat pieces a round edge has: fewer on a phone. */
let pieces = 4;
const turned = (line, more) => wheel(line, { parts: pieces, ...more });
/** What is smaller than a spot of a phone's picture is not drawn there. */
const phone = (kit) => kit.level.dense < 0.5;
const object = (kit, id) => {
  const group = kit.group(kit.root);
  group.name = id;
  return group;
};
/** A screw or a rivet: a flat head with a slot. */
const screw = (r) => turned([[0, 0], [r, 0, 0.02], [r * 0.9, r * 0.45, r * 0.3], [0, r * 0.55]], { sides: 10, parts: 2 });

function mister(kit, sides) {
  const group = object(kit, 'mister');
  const from = { parent: group };
  const full = { value: -1.8 };
  // Blown plastic: a seam all round, thin walls, the water in it to be seen.
  const bottle = carve(turned([[0, -4.25], [1.9, -4.3, 0.2], [2.25, -4.4, 0.2], [2.65, -4.1, 0.35], [2.66, -0.6, 0.6], [2.42, 0.5, 0.9], [1.75, 1.7, 0.8], [1.12, 2.1, 0.2], [1.1, 2.4]], { sides }), (p) => {
    // Pressed in a little where it is held.
    const dent = Math.exp(-((p.y + 0.2) ** 2) / 0.9) * Math.exp(-((p.x + 1.4) ** 2) / 1.6) * (p.z > 0 ? 1 : 0);
    p.z -= 0.22 * dent;
  });
  kit.put(bottle, kit.make('newPlastic', { scale: 0.3,
    colour: '#7fae86', rough: [0.7, 0.10], bump: 0.6, through: 0.65, age: [0, 0.2, 0.5, 0.15], own: 'uniform float uFull;', uniforms: { uFull: full }, surface: `
      float seam = smoothstep(0.035, 0.0, abs(at.local.z)); tilt.x += 0.35 * seam; s.tint *= 1.0 + 0.18 * seam;
      float line_ = at.local.y - uFull, in_ = smoothstep(0.03, -0.03, line_);
      s.tint = mix(s.tint * 1.05, s.tint * vec3(0.42, 0.62, 0.66), in_); s.through *= mix(1.0, 0.55, in_);
      s.tint *= 1.0 - 0.45 * smoothstep(0.07, 0.0, abs(line_)); s.tint *= 1.0 + 0.5 * smoothstep(0.06, 0.0, abs(line_ + 0.09));
      // Lime where water ran down and dried.
      float run_ = smoothstep(0.62, 0.8, clouds(at.cm * vec2(1.0, 0.12), 9.0).r); s.tint = mix(s.tint, vec3(0.62, 0.64, 0.60), 0.35 * run_ * smoothstep(1.4, -1.0, at.local.y)); s.rough += 0.3 * run_;
      // Fine scratches, from years of drawers.
      float rub = scratches(at.cm * 1.4, ivec2(64), 7, 0.6, 0.0, 6.28, 0.02); s.rough += 0.35 * rub; s.tint *= 1.0 + 0.18 * rub;` }), { ...from, name: 'bottle' });
  const white = kit.make('plastic', { scale: 0.3, bump: 0.35, colour: '#e6e0cf', edges: true, under: '#cfc7b0', age: [0.2, 0.35, 0.8, 0.45], rough: [0.8, 0.02] });
  // The collar with its ribs, the head, the arm over it.
  const collar = turned([[1.1, 2.0], [1.42, 2.0, 0.08], [1.42, 2.85, 0.1], [1.0, 2.95]], { sides: 72, parts: 1, bend: (p, a) => { const k = 1 + (Math.hypot(p.x, p.z) > 1.3 ? 0.035 * Math.max(0, Math.cos(a * 24)) : 0); p.x *= k; p.z *= k; } });
  const side = new THREE.Shape(new THREE.CatmullRomCurve3([[-2.52, 3.08], [-2.58, 3.5], [-2.5, 3.95], [-2.05, 4.24], [-0.9, 4.36], [0.3, 4.44], [1.25, 4.30], [1.72, 3.85], [1.74, 3.3], [1.35, 2.86], [0.6, 2.8], [-0.9, 2.84], [-1.9, 2.98]].map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'catmullrom', 0.5).getPoints(44).map(({ x, y }) => new THREE.Vector2(x, y)));
  kit.put(merge([[collar, {}], [cut(side, 1.7, 0.42, { parts: 5 }), { at: [0, 0, -0.85] }], [turned([[0.5, 0], [0.62, 0, 0.05], [0.62, 0.4, 0.05], [0.5, 0.4]], { sides: 24 }), { at: [-2.5, 3.5, 0], turn: [0, 0, 90] }]]), white, { ...from, name: 'head' });
  const red = kit.make('newPlastic', { scale: 0.3, colour: '#c05a45', rough: [0.8, 0.10], age: [0, 0.2, 0.6, 0.1] });
  const nozzle = turned([[0, 0], [0.62, 0, 0.06], [0.70, 0.5, 0.05], [0.60, 1.05, 0.1], [0.24, 1.08, 0.04], [0.15, 0.95]], { sides: 48, parts: 2, bend: (p, a) => { const r = Math.hypot(p.x, p.z); if (r > 0.58) { const k = 1 + 0.05 * Math.max(0, Math.cos(a * 12)); p.x *= k; p.z *= k; } } });
  const trigger = pipe([[-1.35, 3.0, 0], [-2.0, 2.5, 0], [-2.35, 1.7, 0], [-2.3, 0.95, 0], [-2.62, 0.35, 0]], (t) => 0.34 - 0.10 * t, { sides: 12, steps: 26, flat: 1.7 });
  kit.put(merge([[nozzle, { at: [-2.62, 3.5, 0], turn: [0, 0, 90] }], [trigger, {}]]), red, { ...from, name: 'trigger' });
  if (!phone(kit)) kit.put(merge([[turned([[0, 0], [0.13, 0], [0.13, 0.04], [0, 0.04]], { sides: 12 }), { at: [-3.66, 3.5, 0], turn: [0, 0, 90] }], [pipe([[0.4, 2.2, 0], [0.5, -1, 0.1], [0.9, -3.9, 0.1]], 0.12, { sides: 6, steps: 10 }), {}]]), kit.make('rubber', { colour: '#2c2a2c' }), { ...from, name: 'hole' });
  // A strip of paper tape all round, with a leaf drawn on it in pen, front and back.
  kit.put(turned([[2.665, -2.72], [2.70, -2.70, 0.01], [2.70, -0.98, 0.01], [2.665, -0.96]], { sides, parts: 1 }), kit.make('tape', {
    colour: '#efe5c3', through: 0.05, rough: [0.5, 0.4], age: [0, 0.1, 0.8, 0.3], surface: `
      float torn = 0.06 * sin(at.cm.x * 5.0) + 0.05 * sin(at.cm.x * 13.0); 
      vec2 q = vec2(atan(at.local.x * sign(at.local.z), abs(at.local.z)) * 2.7, at.local.y + 1.85);
      q = mat2(0.86, 0.5, -0.5, 0.86) * q; float t = clamp((q.x + 0.75) / 1.5, 0.0, 1.0);
      float half_ = 0.38 * sin(3.1416 * pow(t, 0.8)), in_ = step(abs(q.x), 0.75);
      float hand = 0.03 * sin(q.x * 9.0), pen = smoothstep(0.05, 0.02, abs(abs(q.y + hand) - half_)) * in_;
      pen = max(pen, smoothstep(0.04, 0.015, abs(q.y + hand)) * step(abs(q.x + 0.15), 0.95));
      pen = max(pen, 0.8 * smoothstep(0.035, 0.01, abs(fract(q.x * 3.4 - abs(q.y) * 2.6) - 0.5) / 3.4) * step(abs(q.y + hand), half_) * in_);
      s.tint = mix(s.tint, vec3(0.10, 0.22, 0.09), 0.85 * pen);
      s.tint = mix(s.tint, s.tint * vec3(0.8, 0.72, 0.6), smoothstep(0.25, 0.0, min(at.local.y + 2.72, -0.96 - at.local.y) + torn));` }), { ...from, name: 'label' });
  return { definition: MISTER, object: group, show: (own) => (full.value = own.full === undefined ? -1.8 : -4.1 + 5.2 * own.full) };
}

function handfan(kit, sides) {
  const group = object(kit, 'handfan');
  const from = { parent: group };
  const old = { edges: true, age: [0.15, 0.45, 0.9, 0.55], under: '#cbbd96', rough: [0.8, 0.02] };
  const cream = kit.make('plastic', { scale: 0.3, bump: 0.35, colour: '#e9dfc4', ...old });
  const coral = kit.make('plastic', { scale: 0.3, bump: 0.35, colour: '#d98c78', ...old, under: '#e0a793', age: [0.2, 0.3, 0.9, 0.2], surface: `
      // Two halves, and ribs for the thumb.
      float seam = smoothstep(0.03, 0.0, abs(at.local.x) - 0.005) * step(at.local.y, 0.6); s.tint *= 1.0 - 0.55 * seam; s.deep *= 1.0 - 0.5 * seam;` });
  kit.put(turned([[0, -5.85], [2.3, -5.9, 0.12], [2.72, -5.8, 0.12], [2.68, -5.42, 0.22], [1.75, -4.95, 0.4], [1.42, -4.6, 0.12], [1.3, -4.6]], { sides }), cream, { ...from, name: 'foot' });
  const grip = turned([[1.3, -5.0], [1.34, -4.9, 0.1], [1.2, -2.8, 1.2], [1.08, -0.6, 1], [1.16, 0.28, 0.25], [0.6, 0.62, 0.2], [0.55, 1.1]], { sides });
  carve(grip, (p) => { if (p.x < -0.6 && p.y > -4.3 && p.y < -2.75) p.x += 0.05 * Math.max(0, Math.sin(p.y * 16)); });
  kit.put(grip, coral, { ...from, name: 'handle' });
  // The neck, the motor in its shell with slots, the ring with its cross.
  const shell = turned([[0, -1.55], [0.7, -1.5, 0.35], [1.0, -0.9, 0.3], [1.05, 0.35, 0.1], [0.62, 0.42, 0.05], [0.5, 0.36]], { sides: Math.round(sides * 0.7) });
  const ring = new THREE.TorusGeometry(3.25, 0.30, kit.level.dense > 0.5 ? 10 : 7, Math.round(sides * 1.1));
  { const { uv } = ring.attributes; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 20, uv.getY(i) * 2); }
  const wire = (r, z) => pipe(Array.from({ length: 28 }, (_, i) => [z, r * Math.sin((i / 28) * 6.2832), r * Math.cos((i / 28) * 6.2832)]), 0.055, { sides: 3, steps: kit.level.dense > 0.5 ? 40 : 24, closed: true });
  const spokes = [];
  for (const z of [0.62, -0.62]) for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    spokes.push([pipe([[0.45, 0.55], [0.75, 1.4], [0.72, 2.4], [0.15, 3.2]].map(([x, r]) => [x * (z / 0.62), r * Math.sin(a), r * Math.cos(a)]), 0.13, { sides: 6, steps: 9 }), {}]);
  }
  kit.put(merge([
    [pipe([[0, 0.5, 0], [0, 1.1, 0]], 0.5, { sides: 16, steps: 2 }), {}], [shell, { at: [0.15, 3.5, 0], turn: [0, 0, -90] }],
    [ring, { at: [0.4, 3.5, 0], turn: [0, 90, 0], size: [1, 1, 1.5] }], ...spokes.map(([g]) => [g, { at: [0.4, 3.5, 0] }]), ...[1.3, 2.3].flatMap((r) => [[wire(r, 0.72), { at: [0.4, 3.5, 0] }], [wire(r, -0.72), { at: [0.4, 3.5, 0] }]]),
    [turned([[0, 0], [0.62, 0, 0.06], [0.55, 0.2, 0.14], [0, 0.26]], { sides: 24 }), { at: [1.02, 3.5, 0], turn: [0, 0, -90] }],
  ]), cream, { ...from, name: 'cage' });
  kit.put(merge([[turned([[0, 0], [0.42, 0, 0.04], [0.4, 0.22, 0.1], [0, 0.27]], { sides: 24 }), { at: [-1.02, -1.0, 0], turn: [0, 0, 88] }]]), kit.make('newPlastic', { scale: 0.3, colour: '#b8483f', rough: [0.7, 0.14] }), { ...from, name: 'button' });
  const lamp = kit.make('glow', { colour: '#2b3a2a', glow: [0, 0, 0] });
  kit.put(ball(0.13, { sides: 14 }), lamp, { ...from, at: [-1.10, -2.2, 0], casts: false, name: 'light' });
  if (!phone(kit)) kit.put(merge([[screw(0.16), { at: [0.05, -4.2, 1.27], turn: [90, 0, 0] }], [screw(0.16), { at: [0.05, -0.4, 1.09], turn: [90, 0, 0] }]]), kit.make('steel', { colour: '#8d8f92' }), { ...from, name: 'screws' });
  // Three soft blades, twisted; when it runs one sees a wheel.
  const spins = kit.group(group, [0.4, 3.5, 0]);
  const blade = () => {
    const geometry = new THREE.PlaneGeometry(1, 1, 8, 9);
    const { position, uv } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const [s, t] = [position.getX(i), position.getY(i) + 0.5];
      const r = 0.45 + 2.35 * t, wide = 1.5 * Math.sin(0.35 + t * 2.25) ** 0.8 * 1.25;
      const a = (s * wide) / r * (0.45 + 0.55 * t) + 0.30 * t;
      position.setXYZ(i, s * wide * 0.42 * (1.1 - 0.5 * t) + 0.12 * Math.cos(s * 3.1), r * Math.cos(a), r * Math.sin(a));
      uv.setXY(i, s * wide + 2, r);
    }
    geometry.computeVertexNormals();
    return geometry;
  };
  const blue = kit.make('newPlastic', { scale: 0.3, colour: '#8fc0c4', side: THREE.DoubleSide, through: 0.55, rough: [0.8, 0.12], age: [0, 0.45, 0.6, 0.15], surface: 's.tint = mix(s.tint, vec3(0.30, 0.28, 0.25), 0.5 * smoothstep(2.3, 2.8, at.cm.y + 0.4 * (at.fine.r - 0.5)));' });
  const still = kit.put(merge([0, 120, 240].map((a) => [blade(), { turn: [a, 0, 0] }])), blue, { parent: spins, name: 'blades' });
  kit.put(turned([[0, -0.4], [0.55, -0.4, 0.05], [0.55, 0.3, 0.12], [0.3, 0.45, 0.1], [0, 0.48]], { sides: 24 }), kit.make('newPlastic', { scale: 0.3, colour: '#46424e' }), { parent: spins, turn: [0, 0, -90], name: 'hub' });
  const blur = kit.put(new THREE.RingGeometry(0.5, 2.85, 64, 4).rotateY(Math.PI / 2), kit.make('newPlastic', { scale: 0.3,
    colour: '#8fc0c4', side: THREE.DoubleSide, through: 0.5, blended: true, own: 'uniform float uTurn;', uniforms: { uTurn: { value: 0 } }, surface: '',
    last: 'float ang = atan(at.local.z, at.local.y), rr = length(at.local.yz); cover = (0.34 + 0.12 * sin(ang * 3.0 + uTurn) + 0.06 * sin(ang * 5.0 - uTurn * 0.7)) * smoothstep(2.85, 2.7, rr) * smoothstep(0.5, 0.9, rr); light *= cover;',
  }), { parent: spins, casts: false, seen: false, order: 2, name: 'whirl' });
  let on = false, pace = 0;
  kit.every((seconds) => {
    pace += ((on ? 1 : 0) - pace) * (1 - Math.exp(-seconds / 0.35));
    if (!seconds) pace = on ? 1 : 0;
    still.visible = pace < 0.5;
    blur.visible = !still.visible;
    still.rotation.x += seconds * pace * 60;
    blur.material.uniforms.uTurn.value += seconds * 11;
  });
  return { definition: HANDFAN, object: group, show: (own) => {
    on = Boolean(own.on);
    lamp.set({ glow: on ? [0.10, 0.85, 0.16] : [0, 0, 0] });
  } };
}

function magnifier(kit, sides) {
  const group = object(kit, 'magnifier');
  const from = { parent: group };
  const brass = kit.make('brass', { colour: '#a9813f', rough: [1, 0.17], age: [0, 0.35, 1, 0], surface: `
      // Bright where hands go, brown in the hollows.
      float dull = smoothstep(0.35, 0.85, at.cloud.a * 0.6 + at.fine.r * 0.45); s.tint *= mix(vec3(1.0), vec3(0.45, 0.36, 0.26), dull * 0.8); s.rough += 0.20 * dull;` });
  const rim = turned([[3.22, -0.12], [3.24, -0.5, 0.08], [3.42, -0.56, 0.1], [3.86, -0.38, 0.22], [3.9, 0, 0.3], [3.86, 0.38, 0.22], [3.42, 0.56, 0.1], [3.24, 0.5, 0.08], [3.22, 0.12]], { sides: Math.round(sides * 1.2), parts: kit.level.dense > 0.5 ? 2 : 1 });
  kit.put(merge([
    [rim, { at: [-3.3, 0, 0] }],
    [turned([[0, 0], [0.36, 0], [0.36, 0.5, 0.05], [0.62, 0.7, 0.1], [0.5, 0.95, 0.08], [0.66, 1.3, 0.2], [0.72, 2.0, 0.08], [0, 2.05]], { sides: 24 }), { at: [0.45, 0, 0], turn: [0, 0, -90] }],
    [turned([[0, 0], [0.98, 0, 0.1], [0.92, 0.2, 0.1], [0.5, 0.42, 0.15], [0, 0.46]], { sides: 24 }), { at: [6.62, 0, 0], turn: [0, 0, -90] }],
    [screw(0.15), { at: [0.05, 0.5, 0] }],
  ]), brass, { ...from, name: 'ring' });
  // Turned wood, black from hands in the middle.
  kit.put(turned([[0, 0], [0.70, 0, 0.05], [0.74, 0.25, 0.1], [0.62, 0.55, 0.3], [0.94, 2.6, 1.2], [0.98, 3.7, 0.5], [0.80, 4.05, 0.12], [0.96, 4.25, 0.06], [0, 4.3]], { sides: 28, parts: 4 }), kit.make('wood', { colour: '#6b3a28', under: '#a9764c', edges: true, scale: 0.5, coat: 0.7, coatRough: 0.2, age: [0.25, 0.15, 0.8, 0], surface: 's.tint *= 1.0 - 0.35 * smoothstep(0.9, 0.0, abs(at.local.y - 2.6)) * at.cloud.r;' }), { ...from, at: [2.35, 0, 0], turn: [0, 0, -90], name: 'handle' });
  // The lens: thick in the middle. What it enlarges is drawn in the board (frame.js THROUGH); at its rim it gathers the light of the room.
  const lens = (s) => turned([[3.23, 0.06 * s], [2.6, 0.24 * s], [1.8, 0.39 * s], [0.9, 0.48 * s], [0, 0.51 * s]], { sides });
  kit.put(lens(1), kit.make('glass', { colour: '#cfe3da', coat: 0, rough: [0.15, 0.015], age: [0, 0.35, 0.5, 0], surface: `
      float r = length(at.local.xz) / 3.23; float edge_ = smoothstep(0.80, 1.0, r);
      light += edge_ * 0.35 * roomMirror(vPoint, refract(-v, n, 0.8), 0.12) + edge_ * 0.10 * tint * roomDiffuse(vPoint, vec3(0.0, 1.0, 0.0)); cover = 0.72 * edge_ + 0.05;
      // One scratch, and a thumb.
      dirt += 0.10 * smoothstep(0.02, 0.0, abs(at.local.z - 0.35 * at.local.x - 0.6 + 0.05 * sin(at.local.x * 3.0))) * step(abs(at.local.x), 1.3);` }), { ...from, at: [-3.3, 0, 0], casts: false, seen: false, order: 5, name: 'lens' });
  return { definition: MAGNIFIER, object: group };
}

/** The whole inside of the globe is one shader: a ray goes into the water, bends, and looks at the little house that stands in it. */
const INSIDE = /* glsl */ `
uniform mat3 uTurned; uniform float uWhirl, uTime; uniform vec4 uSunIn;
${LOOK_GLSL}
float box_(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
/** x: how far; y: what: 1 snow, 2 wall, 3 roof, 4 window, 5 door, 6 chimney, 7 tree. */
vec2 near_(vec2 a, vec2 b) { return a.x < b.x ? a : b; }
vec2 house_(vec3 p) {
  float drift = -1.72 + 0.16 * sin(p.x * 1.3 + 0.7) * cos(p.z * 1.1) + 0.22 * exp(-dot(p.xz, p.xz) * 0.35);
  vec2 d = vec2((p.y - drift) * 0.8, 1.0);
  vec3 q = p - vec3(0.0, -1.7, 0.0);
  d = near_(d, vec2(box_(q - vec3(0.0, 0.7, 0.0), vec3(1.25, 0.85, 0.95), 0.05), 2.0));
  // The roof: two slopes, and the snow on them.
  float slope = dot(vec2(q.y - 2.62, abs(q.z)), normalize(vec2(1.1, 1.0)));
  float gable = max(max(slope + 0.05, -(q.y - 1.45)), abs(q.x) - 1.22); d = near_(d, vec2(gable, 2.0));
  float roof_ = max(max(abs(slope) - 0.075, -(q.y - 1.22)), abs(q.x) - 1.5); d = near_(d, vec2(roof_, 3.0));
  float white = max(max(abs(slope - 0.13 - 0.05 * sin(q.x * 4.0 + q.z * 3.0)) - 0.09, -(q.y - 1.36 - 0.06 * sin(q.x * 7.0))), abs(q.x) - 1.46); d = near_(d, vec2(white * 0.8, 1.0));
  d = near_(d, vec2(box_(q - vec3(0.75, 2.45, 0.35), vec3(0.19, 0.55, 0.19), 0.03), 6.0));
  d = near_(d, vec2(box_(q - vec3(0.75, 3.04, 0.35), vec3(0.22, 0.09, 0.22), 0.08), 1.0));
  for (int i = 0; i < 2; i++) d = near_(d, vec2(box_(q - vec3(i == 0 ? -0.72 : 0.72, 0.78, 0.95), vec3(0.24, 0.27, 0.045), 0.02), 4.0));
  d = near_(d, vec2(box_(q - vec3(0.0, 0.52, 0.95), vec3(0.24, 0.55, 0.05), 0.02), 5.0));
  // One fir, that wears more snow than needles.
  vec3 t = q - vec3(-2.05, 0.0, 0.25); float tier = fract(t.y * 1.45), ring = (0.80 - 0.34 * t.y) * (1.0 - 0.48 * tier) + 0.035 * sin(atan(t.x, t.z) * 7.0 + floor(t.y * 1.45) * 2.0);
  d = near_(d, vec2(max((length(t.xz) - max(ring, 0.0)) * 0.55, max(t.y - 2.25, -t.y)), 7.0));
  return d;
}`;
const SHOWS = /* glsl */ `
  vec3 o_ = at.local, view_ = transpose(uTurned) * -v, up_ = normalize(o_);
  vec3 ray = refract(view_, up_, 1.0 / 1.34);
  float through_ = 2.0 * max(0.0, -dot(ray, up_)) * 3.9, far = 0.05, what = 0.0;
  for (int i = 0; i < 46; i++) {
    vec2 h = house_(o_ + ray * far);
    if (h.x < 0.006 * (1.0 + 0.2 * far)) { what = h.y; break; }
    far += h.x * 0.95; if (far > through_) break;
  }
  vec3 sunny = uSunIn.xyz * uSunIn.w; // the way to the sun; w: whether it gets here
  vec3 key = vec3(0.0), to; float wide;
  if (uKeyColour[0].w > 0.5) key = keyLight(0, vPoint, to, wide) * veil(vAway).y;
  vec3 lamp_ = vec3(0.0), toLamp;
  if (uKeyColour[1].w > 0.5) lamp_ = keyLight(1, vPoint, toLamp, wide) * veil(vAway).z;
  if (what > 0.5) {
    vec3 p = o_ + ray * far; vec2 e = vec2(0.012, 0.0);
    vec3 m = normalize(vec3(house_(p + e.xyy).x - house_(p - e.xyy).x, house_(p + e.yxy).x - house_(p - e.yxy).x, house_(p + e.yyx).x - house_(p - e.yyx).x));
    vec3 q = p - vec3(0.0, -1.7, 0.0); vec4 spots = clouds(p.xz * 1.3 + p.y, 3.0);
    vec3 c = vec3(0.80, 0.82, 0.86) * (0.86 + 0.2 * spots.r); vec3 glow_ = vec3(0.0);
    if (what > 1.5 && what < 2.5) { c = hex(0xc98a64) * (0.85 + 0.3 * spots.g); c *= 1.0 - 0.3 * smoothstep(0.08, 0.0, abs(fract(q.y * 3.0) - 0.5) - 0.42); }
    else if (what > 2.5 && what < 3.5) c = hex(0x8e3f3c) * (0.8 + 0.35 * step(0.5, fract(q.x * 3.0 + 0.5 * step(0.5, fract(q.y * 2.0)))));
    else if (what > 3.5 && what < 4.5) { vec2 w = vec2(abs(q.x) - 0.72, q.y - 0.78); float bars = smoothstep(0.045, 0.03, min(abs(w.x), abs(w.y))); bars = max(bars, smoothstep(0.17, 0.19, abs(w.x))); bars = max(bars, smoothstep(0.20, 0.22, abs(w.y))); c = mix(hex(0xffd77c), vec3(0.62), bars); }
    else if (what > 4.5 && what < 5.5) { c = hex(0x3d5a4c); c = mix(c, vec3(0.6, 0.45, 0.15), smoothstep(0.05, 0.03, length(q.xy - vec2(0.14, 0.5)))); }
    else if (what > 5.5 && what < 6.5) c = hex(0x8a4a3a) * (0.8 + 0.3 * spots.r);
    else if (what > 6.5) c = mix(vec3(0.05, 0.11, 0.06), vec3(0.75, 0.78, 0.82), smoothstep(0.55, 0.85, m.y + 0.5 * spots.r));
    // Hollows are darker: how much room there is before it.
    float open_ = clamp(house_(p + m * 0.35).x / 0.35, 0.0, 1.0) * 0.55 + 0.45 * clamp(house_(p + m * 0.9).x / 0.9, 0.0, 1.0);
    vec3 mw = uTurned * m;
    light = c * (roomDiffuse(vPoint, mw) * (0.35 + 0.65 * open_) + 0.9 * key * (max(0.0, dot(mw, to)) + 0.12) + 0.9 * lamp_ * (max(0.0, dot(mw, toLamp)) + 0.08)) * 0.9;
  } else {
    // Through and out on the other side: a small world stands on its head there. Its back is painted with an evening.
    vec3 p = o_ + ray * through_, out_ = refract(ray, -normalize(p), 1.34);
    if (dot(out_, out_) < 0.5) out_ = reflect(ray, -normalize(p));
    vec3 w = uTurned * out_;
    vec3 beyond = w.z < -0.05 ? mix(townAt(w, 3.0), roomMirror(vPoint, w, 0.1), smoothstep(0.75, 0.95, abs(w.x))) : roomMirror(vPoint, w, 0.1);
    float painted = smoothstep(0.35, -0.35, p.z + 0.25 * sin(p.x * 2.0));
    vec3 sky_ = mix(hex(0x35507e), hex(0x8a6f8e), smoothstep(1.6, -1.6, p.y));
    float star = smoothstep(0.05, 0.02, length(fract(p.xy * 1.6) - 0.5 - 0.3 * (rand(ivec2(floor(p.xy * 1.6)) + 50, 3).xy - 0.5))) * step(0.72, rand(ivec2(floor(p.xy * 1.6)) + 50, 7).x);
    sky_ = mix(sky_, vec3(0.8, 0.75, 0.55), star);
    light = mix(beyond * vec3(0.86, 0.93, 0.95), sky_ * (roomDiffuse(vPoint, -v) * 0.55 + 0.35 * roomDiffuse(vPoint, v) + 0.35 * beyond), painted * 0.82);
  }
  // Snow in the water.
  if (uWhirl > 0.0) for (int i = 0; i < 42; i++) {
    vec3 r = rand(ivec2(i, 3), 7), r2 = rand(ivec2(i, 8), 9);
    float a = 6.283 * r.x + uTime * (0.35 + 0.9 * r2.x) * uWhirl, tall = mod(r.y * 5.0 - uTime * (0.16 + 0.26 * r2.y), 4.7) - 1.7, wide_ = sqrt(max(0.0, 12.6 - tall * tall)) * sqrt(r.z);
    vec3 c = vec3(wide_ * cos(a), tall, wide_ * sin(a)) - o_; float along = dot(c, ray);
    if (along < 0.0 || along > far) continue;
    float d = length(c - ray * along) / (0.026 + 0.034 * r2.z);
    light = mix(light, vec3(0.85) * (roomDiffuse(vPoint, v) + 0.6 * key + 0.5 * lamp_), smoothstep(1.0, 0.7, d) * min(1.0, uWhirl * 2.0));
  }
  cover = 1.0; f *= 0.9; dirt *= 0.6;`;

function globe(kit, sides, town) {
  const group = object(kit, 'globe');
  const from = { parent: group };
  const wood = kit.make('wood', { colour: '#7a4632', scale: 0.6, coat: 0.6, coatRough: 0.22, age: [0, 0.35, 0.6, 0] });
  kit.put(turned([[0, -5.28], [3.6, -5.3, 0.1], [3.9, -5.2, 0.15], [3.92, -4.75, 0.18], [3.55, -4.45, 0.2], [3.62, -4.1, 0.2], [3.35, -3.35, 0.25], [2.9, -3.2]], { sides }), wood, { ...from, name: 'foot' });
  const brass = kit.make('brass', { colour: '#a8823f', rough: [1, 0.20], age: [0, 0.35, 1, 0], surface: 'float dull = smoothstep(0.35, 0.85, at.cloud.a * 0.6 + at.fine.r * 0.45); s.tint *= mix(vec3(1.0), vec3(0.45, 0.36, 0.26), dull * 0.8); s.rough += 0.2 * dull;' });
  const plate = new THREE.Shape().absellipse(0, 0, 1.15, 0.36, 0, Math.PI * 2);
  kit.put(merge([[turned([[2.7, -3.3], [3.3, -3.28, 0.12], [3.34, -2.9, 0.14], [3.1, -2.62, 0.1], [2.95, -2.6]], { sides }), {}], [cut(plate, 0.1, 0.03, { curve: 20 }), { at: [0, -3.92, 3.50], turn: [-8, 0, 0] }]]), brass, { ...from, name: 'band' });
  if (!phone(kit)) kit.put(merge([-0.92, 0.92].map((x) => [screw(0.09), { at: [x, -3.92, 3.6], turn: [82, 0, 0] }])), kit.make('steel', { colour: '#7d7668' }), { ...from, name: 'rivets' });
  const u = { uTurned: { value: new THREE.Matrix3() }, uWhirl: { value: 0 }, uTime: { value: 0 }, uSunIn: { value: new THREE.Vector4() } };
  const glass = kit.make('glass', { coat: 0, rough: [0, 0.012], age: [0, 0.12, 0.30, 0], own: INSIDE, surface: SHOWS, uniforms: { ...town.uniforms, ...u } });
  const dome = kit.put(ball(3.9, { sides: sides + 8 }), glass, { ...from, casts: true, seen: true, order: 4, name: 'dome' });
  glass.depthWrite = true;
  const spin = new THREE.Matrix4();
  let snows = 0;
  kit.every((seconds) => {
    u.uTurned.value.setFromMatrix4(spin.extractRotation(dome.matrixWorld));
    u.uTime.value += seconds;
    u.uWhirl.value = snows;
  });
  return { definition: GLOBE, object: group, show: (own) => (snows = Number(own.snows ?? 0)) };
}

export function* things(kit, town) {
  pieces = kit.level.dense > 0.5 ? 4 : 2;
  const sides = Math.round(46 * (0.45 + 0.55 * kit.level.dense));
  for (const make of [mister, handfan, magnifier, globe]) {
    const { definition, ...own } = make(kit, sides, town);
    const wet = [];
    own.object.traverse((one) => one.material?.set && one.material.uniforms.uWet && wet.push(one.material));
    const show = own.show;
    kit.thing(definition, { ...own, show: (flags, state) => {
      show?.(flags, state);
      for (const one of wet) one.set({ wet: Number(flags.wet ?? 0) });
    } });
    yield;
  }
}
