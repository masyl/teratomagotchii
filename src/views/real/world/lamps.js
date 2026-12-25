import * as THREE from 'three';
import { BULB, FURNITURE, LAMP, NIGHT_LAMP, ROOM } from '../../../room/plan.js';
import { loose } from './loose.js';
import { merge, pipe, sphere, torus, turned } from './shapes.js';

/**
 * The three lamps of the room, where and as large as the 3D has them (src/room/). Their light is that of sources.js; what is here is what one sees. They let light through
 * for the rays (`shuts: false`): the source stands inside them and knows its shade.
 */
const open = { still: { shuts: false } };

/** The desk lamp: a heavy foot, two arms of steel pipe with springs and screws, a tin shade, enamelled teal outside and white inside. */
export function deskLamp(kit, sources) {
  const back = FURNITURE.desk.z[0];
  const teal = kit.make('enamel', { colour: '#3f8f86', edges: true, age: [0.42, 0.35, 0.6, 0], under: '#3a3034' });
  const dark = kit.make('enamel', { colour: '#2f6d68', edges: true, age: [0.5, 0.4, 0.6, 0], under: '#3a3034' });
  const steel = kit.make('steel', { colour: '#cfd4d8', rough: [1, 0.06] });
  const black = kit.make('rubber', { colour: '#26222a' });
  const head = new THREE.Vector3(...LAMP.position);
  const axis = head.clone().sub(new THREE.Vector3(...LAMP.target)).normalize();
  const foot = [-36, 0, back + 7], elbow = [-38, 30, back + 10], neck = head.clone().addScaledVector(axis, 9.4).toArray();
  const lamp = kit.group();
  lamp.name = 'lamp';
  const put = (g, m, o = {}) => kit.put(g, m, { parent: lamp, ...open, ...o });
  put(turned([[0, 0], [4.6, 0, 0.1], [4.8, 0.25, 0.15], [4.7, 0.9, 0.5], [3.6, 1.45, 0.8], [1.5, 1.75, 0.3], [1.2, 2.4, 0.2], [0, 2.4]], { sides: 72 }), dark, { at: foot, still: { shape: new THREE.CylinderGeometry(4, 4.7, 1.8, 8).translate(0, 0.9, 0) } });
  // Each arm is two pipes with a spring between them; a wing nut where they turn.
  const arm = (a, b, spring) => {
    const [u, v] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const way = v.clone().sub(u);
    const side = new THREE.Vector3().crossVectors(way, new THREE.Vector3(0, 0, 1)).normalize();
    if (side.lengthSq() < 0.5) side.set(1, 0, 0);
    const across = new THREE.Vector3().crossVectors(way, side).normalize().multiplyScalar(0.62);
    const parts = [1, -1].map((s) => [pipe([u.clone().addScaledVector(across, s).toArray(), u.clone().lerp(v, 0.5).addScaledVector(across, s).toArray(), v.clone().addScaledVector(across, s).toArray()], 0.36, { sides: 16, steps: 2 })]);
    put(merge(parts), steel);
    if (!spring) return;
    if (loose.cm > 0.04) {
      // From afar its turns are one round bar.
      put(pipe([0.1, 0.52].map((t) => u.clone().lerp(v, t).addScaledVector(side, 0.9).toArray()), 0.42, { sides: 6, steps: 1 }), steel);
      return;
    }
    const turns = [];
    const n = way.clone().normalize();
    const e = new THREE.Vector3().crossVectors(n, side).normalize();
    for (let i = 0; i <= 34 * 8; i++) {
      const t = i / (34 * 8);
      const w = t * 34 * Math.PI * 2;
      const r = 0.42;
      turns.push(u.clone().lerp(v, 0.1 + 0.42 * t).addScaledVector(side, 0.9 + r * Math.cos(w)).addScaledVector(e, r * Math.sin(w)).toArray());
    }
    put(pipe(turns, 0.055, { sides: 6, steps: turns.length * 2 }), steel);
  };
  const low = [foot[0], 2.2, foot[2]];
  arm(low, elbow, true);
  arm(elbow, neck, true);
  for (const at of [low, elbow, neck]) {
    put(merge([[turned([[0, -0.9], [0.95, -0.9, 0.15], [1.05, -0.6, 0.1], [1.05, 0.6, 0.1], [0.95, 0.9, 0.15], [0, 0.9]], { sides: 32 }), { turn: [90, 0, 0] }], [turned([[0, 0.9], [0.34, 0.9, 0.05], [0.34, 1.6, 0.08], [0, 1.6]], { sides: 6 }), { turn: [90, 0, 0] }]]), dark, { at });
  }
  // Its flex, from the shade down the arms to the wall.
  put(pipe([[neck[0], neck[1] + 0.6, neck[2] - 0.4], [(neck[0] + elbow[0]) / 2, (neck[1] + elbow[1]) / 2 - 1.8, (neck[2] + elbow[2]) / 2 - 0.9], [elbow[0] - 0.9, elbow[1] + 0.4, elbow[2] - 1.2], [low[0] - 1, 14, low[2] - 1.6], [low[0] - 0.6, 3, low[2] - 2.2], [low[0] - 2, 0.35, low[2] - 4.6], [low[0] - 12, 0.3, back + 1.4]], 0.27, { sides: 10, steps: 90 }), black);

  const shade = kit.group(lamp, LAMP.position);
  shade.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
  const outside = [[5.72, 0], [5.8, 0.05, 0.05], [5.86, 0.35, 0.12], [5.62, 0.62, 0.15], [4.9, 2.9, 1.5], [3.1, 6.1, 1.6], [2.2, 7.0, 0.5], [2.1, 9.2, 0.4], [1.2, 9.6, 0.2], [0, 9.6]];
  put(turned(outside, { sides: 96 }), teal, { parent: shade });
  // Slits near the top let the heat out.
  const white = kit.make('glow', { colour: '#e8e2d6', rough: [0.55, 0], side: THREE.BackSide });
  put(turned([[5.7, 0.02], [5.45, 0.65, 0.2], [4.75, 2.9, 1.5], [2.9, 6.0, 1.6], [0, 6.4]], { sides: 64 }), white, { parent: shade, casts: false });
  const bulb = kit.make('glow', { colour: '#d8d2c8', rough: [0.72, 0] });
  put(sphere(1, 40, 28).scale(2.05, 2.25, 2.05).translate(0, 1.2, 0), bulb, { parent: shade, casts: false, seen: false });
  put(turned([[1.35, 3.0], [1.35, 6.2]], { sides: 24 }), black, { parent: shade, casts: false });
  put(turned([[0, 9.6], [0.55, 9.6, 0.1], [0.55, 10.4, 0.15], [0, 10.4]], { sides: 20 }), black, { parent: shade });
  kit.every(() => {
    const k = sources.now.lamp;
    bulb.uniforms.uGlow.value.set(95, 66, 36).multiplyScalar(k);
    white.uniforms.uGlow.value.set(20, 14.4, 8.6).multiplyScalar(k);
  });
  return { group: lamp, head: shade };
}

/** The bare bulb on its cord: clear glass gone a little brown, its wire, a bakelite holder, a rose of plaster at the ceiling. */
export function ceilingBulb(kit, sources) {
  const [x, y, z] = BULB;
  const top = ROOM.topY;
  const one = kit.group();
  one.name = 'bulb';
  const put = (g, m, o = {}) => kit.put(g, m, { parent: one, ...open, seen: false, ...o });
  const bakelite = kit.make('plastic', { colour: '#2b2126', age: [0, 0.6, 0.6, 0] });
  put(turned([[5, top], [5, top - 0.6, 0.3], [3.2, top - 2.6, 1], [0.8, top - 3, 0.2], [0, top - 3]].reverse(), { sides: 40 }), bakelite, { at: [x, 0, z] });
  put(pipe([[x, y + 6.6, z], [x + 0.35, y + 32, z + 0.2], [x - 0.2, y + 60, z], [x, top - 2.8, z]], 0.3, { sides: 8, steps: 24 }), bakelite, { casts: false });
  put(turned([[0, 2.6], [1.35, 2.6, 0.1], [1.42, 3.0, 0.15], [1.42, 5.2, 0.3], [0.8, 6.4, 0.5], [0, 6.8]], { sides: 32 }), bakelite, { at: [x, y, z] });
  const glow = kit.make('glow', { colour: '#8a8478', rough: [0.5, 0] });
  put(sphere(2.75, 40, 28), glow, { at: [x, y, z], casts: false });
  put(turned([[2.62, -0.9], [2.0, 1.3, 0.8], [1.32, 2.7]], { sides: 32 }), glow, { at: [x, y, z], casts: false });
  kit.every(() => glow.uniforms.uGlow.value.set(120, 82, 46).multiplyScalar(sources.now.bulb));
  return { group: one, head: one };
}

/** On the nightstand: a turned foot of wood, and a shade of red cloth on a wire, that light comes through. */
export function nightLamp(kit, sources) {
  const [x, y, z] = NIGHT_LAMP.position;
  const stand = FURNITURE.nightstand.top;
  const one = kit.group();
  one.name = 'nightlamp';
  const put = (g, m, o = {}) => kit.put(g, m, { parent: one, ...open, ...o });
  const wood = kit.make('wood', { colour: '#8a5c3e', edges: true, coat: 0.6, coatRough: 0.22 });
  put(turned([[0, 0], [4.9, 0, 0.1], [5, 0.6, 0.4], [4.4, 1.4, 0.4], [2.2, 2.4, 0.9], [1.5, 4.4, 0.8], [2.7, 7.2, 1.4], [1.5, 9.6, 1], [0.9, 11, 0.4], [1.3, 12.2, 0.4], [0.8, 13.2, 0.3], [0, 13.4]], { sides: 56 }), wood, { at: [x, stand, z], still: { shape: new THREE.CylinderGeometry(1.6, 3, 13, 6).translate(0, 6.5, 0) } });
  const cloth = kit.make('cotton', { colour: '#b8604c', fuzz: 0.2, side: THREE.DoubleSide, own: 'uniform float uOn;', surface: `
    float seam = smoothstep(0.35, 0.0, abs(mod(at.cm.x, 8.75) - 4.375));
    s.glow = uColour * uColour * vec3(9.0, 4.6, 2.4) * uOn * (0.55 + 0.6 * smoothstep(-7.0, 1.0, vLocal.y) * smoothstep(9.0, 2.0, vLocal.y)) * (0.8 + 0.3 * at.form.b) * (1.0 - 0.45 * seam);`, uniforms: { uOn: { value: 0 } } });
  put(turned([[8.4, -4.6], [4.6, 6.4]], { sides: 72 }), cloth, { at: [x, y, z] });
  const rim = kit.make('cotton', { colour: '#8c3f35', fuzz: 0.3 });
  for (const [r, h] of [[8.45, -4.6], [4.65, 6.4]]) put(torus(r, 0.26, 10, 80).rotateX(Math.PI / 2), rim, { at: [x, y + h, z] });
  const bulb = kit.make('glow', { colour: '#d8d2c8', rough: [0.7, 0] });
  put(sphere(2.4, 32, 20), bulb, { at: [x, y + 0.6, z], casts: false, seen: false });
  kit.every(() => {
    cloth.uniforms.uOn.value = sources.now.nightstand;
    bulb.uniforms.uGlow.value.set(60, 42, 24).multiplyScalar(sources.now.nightstand);
  });
  return { group: one, head: one };
}
