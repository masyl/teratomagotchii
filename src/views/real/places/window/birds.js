import * as THREE from 'three';
import { OUT_GLSL } from '../../world/materials.js';
import { carve, merge, pipe, turned } from '../../world/shapes.js';

/**
 * The wire to the house, and the three that sit on it (src/room/wire.js, birdwatch.js): four metres before the window, so they are lit by the day outside and by nothing
 * of the room. By day, not in a storm. `flags.sky.birds`: ['sits' | 'goes' | 'away' | 'comes', …] for each; without it they sit.
 */
const AWAY = -380;
const FLOCK = [
  { x: -78, body: '#3b3238', breast: '#9c6a50', looks: 0.5, size: 1.0 },
  { x: 30, body: '#4a4336', breast: '#a8966c', looks: -0.8, size: 0.94 },
  { x: -300, body: '#3b3238', breast: '#9c6a50', looks: 1.0, size: 1.04 },
];
const wireAt = (x) => 53 - 7 * (1 - ((x - 40) / 620) ** 2);

/** uv.x: 0 coat, 1 beak and feet, 2 eye, 3 wing and tail; −1: wire. */
const part = (geometry, kind) => {
  const { uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setX(i, kind);
  return geometry;
};

export function birds(kit, world, town) {
  const outside = (more = {}) => new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...town.now, uFlash: town.uniforms.uFlash, uCoat: { value: new THREE.Color('#1d1b1c') }, uBreast: { value: new THREE.Color('#1d1b1c') }, ...more },
    vertexShader: 'out vec3 vOut; out vec3 vIs; out float vKind; void main() { vOut = mat3(modelMatrix) * normal; vIs = position; vKind = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `${OUT_GLSL}
      in vec3 vOut; in vec3 vIs; in float vKind; uniform vec3 uCoat, uBreast, uDayLight, uSunTo, uSunColour; uniform float uFlash, uNight;
      void main() {
        vec3 n = normalize(vOut) * (gl_FrontFacing ? 1.0 : -1.0);
        vec3 tint = uCoat;
        if (vKind > -0.5) {
          float bars = 0.8 + 0.3 * sin(vIs.x * 9.0 + 5.0 * abs(vIs.z)) * sin(vIs.y * 7.0);
          if (vKind < 0.5) tint = mix(uCoat, uBreast, smoothstep(-0.2, 1.0, vIs.x * 0.55 - vIs.y * 0.8 + 1.6 * step(1000.0, vIs.x))) * (0.9 + 0.2 * bars);
          else if (vKind < 1.5) tint = vec3(0.12, 0.085, 0.05);
          else if (vKind < 2.5) tint = vec3(0.004);
          else tint = uCoat * 0.55 * bars;
        }
        vec3 light = uDayLight * (0.55 + 0.45 * n.y) + uDayLight * 0.10 + uSunColour * (max(0.0, dot(n, uSunTo)) + 0.10) + uNight * vec3(0.0010, 0.0009, 0.0011);
        oLight = vec4(0.0); oShine = vec4(tint * light * (1.0 + uFlash), 1.0);
      }`,
  });
  const from = { casts: false, seen: false, order: 1 };
  const line = (dy, dz, r) => pipe(Array.from({ length: 21 }, (_, i) => { const x = -900 + i * 95; return [x, wireAt(x) + dy, AWAY + dz + x * 0.12]; }), r, { sides: 6, steps: 60 });
  // Without the soft far of the bigger levels a wire is drawn thinner.
  const thin = kit.level.dense < 0.5 ? 0.26 : 0.42;
  kit.put(part(merge([[line(0, 0, thin), {}], [line(17, -46, thin * 0.8), {}]]), -1), outside(kit.level.dense < 0.5 ? { uCoat: { value: new THREE.Color('#5d5957') } } : {}), { ...from, name: 'wire' }).frustumCulled = false;

  // Looks to +X, stands on 0.
  const body = () => {
    const trunk = turned([[0, -4.6], [0.7, -4.4, 0.5], [2.1, -2.2, 1.6], [2.75, 0.6, 2], [2.35, 3.2, 1.4], [1.5, 4.6, 0.8], [0, 5.2]], { sides: 20, parts: 4 });
    carve(trunk, (p) => (p.z *= 0.9));
    const tail = new THREE.BoxGeometry(6.4, 0.25, 1.9, 4, 1, 1);
    const wing = (s) => carve(new THREE.SphereGeometry(1, 16, 10), (p) => p.set(p.x * 4.4 - Math.max(0, -p.x) * 1.6, p.y * 1.45, s * (0.45 * Math.abs(p.z) + 0.1)));
    return merge([
      [part(trunk, 0), { at: [0, 5.0, 0], turn: [0, 0, -48] }], [part(tail, 3), { at: [-5.6, 1.5, 0], turn: [0, 0, 44] }],
      ...[-1, 1].map((s) => [part(wing(s), 3), { at: [-1.2, 4.8, s * 2.05], turn: [0, 0, 40] }]),
      ...[-1, 1].map((s) => [part(pipe([[0.3, 2.4, s * 0.8], [0.7, 1.2, s * 0.8], [0.5, 0.35, s * 0.75], [1.3, 0.3, s * 0.75]], 0.13, { sides: 5, steps: 8 }), 1), {}]),
    ]);
  };
  const head = () => merge([
    [part(carve(new THREE.SphereGeometry(1.85, 18, 12), (p) => (p.x > 0 && (p.x *= 1.08))), 0), {}], [part(new THREE.ConeGeometry(0.42, 1.7, 8), 1), { at: [2.6, -0.1, 0], turn: [0, 0, -94] }],
    ...[-1, 1].map((s) => [part(new THREE.SphereGeometry(0.28, 8, 6), 2), { at: [0.95, 0.45, s * 1.5] }]),
  ]);
  const wings = () => {
    const points = [[0, 0], [2.6, 1], [3.2, 5], [1.6, 11], [-1.4, 9], [-3.4, 4.5], [-3.2, 0]];
    const one = new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))));
    return part(one.rotateX(Math.PI / 2), 3);
  };
  /** The colours are the 3D's, as feathers have them: darker and greyer. */
  const flock = FLOCK.map((it, i) => {
    const look = outside({ uCoat: { value: new THREE.Color(it.body) }, uBreast: { value: new THREE.Color(it.breast) } });
    const group = kit.group(kit.root);
    group.name = 'bird';
    group.scale.setScalar(it.size * 1.25);
    // On a phone it keeps its head still: one draw instead of two.
    const whole = kit.level.dense < 0.5;
    const trunk = kit.put(whole ? merge([[body()], [head(), { at: [3.6, 9.4, 0] }]]) : body(), look, { ...from, parent: group });
    const top = whole ? new THREE.Group() : kit.put(head(), look, { ...from, parent: group, at: [3.6, 9.4, 0] });
    const pair = [1, -1].map((s) => {
      const one = kit.put(wings(), look, { ...from, parent: group, at: [0.5, 6.6, s * 1.6] });
      one.scale.z = s;
      return one;
    });
    return { ...it, i, group, trunk, top, pair, look, was: null, t: 9 };
  });
  let clock = 0;
  kit.every((seconds) => {
    clock += seconds;
    const { sky } = world.sources;
    const day = sky.day > 0.15 && kit.state.weather !== 'storm';
    for (const one of flock) {
      const told = kit.state.flags.sky?.birds?.[one.i] ?? 'sits';
      if (told !== one.was) {
        one.t = one.was === null ? 99 : 0;
        one.was = told;
      }
      one.t += seconds;
      const { group, top, pair, x, i } = one;
      // Out of the picture in two seconds, up and to the side; back the same way.
      const gone = told === 'goes' || told === 'away' ? Math.min(1, one.t / 2.2) : Math.max(0, 1 - one.t / 2.2);
      const fly = gone > 0;
      group.visible = day && gone < 1;
      if (!group.visible) continue;
      const side = one.looks > 0 ? 1 : -1;
      group.position.set(x + side * gone * gone * 420, wireAt(x) + 0.4 + gone * (1.4 - 0.4 * gone) * 170, AWAY + x * 0.12 - gone * 240);
      // Now and then one hops round, looks here and there, wags.
      const turns = Math.sin(Math.floor(clock * 0.23 + i * 0.37) * 5.1 + i * 2);
      group.rotation.set(0, fly ? (side > 0 ? 0.5 : Math.PI - 0.5) : one.looks * 1.5 + 0.35 * turns, fly ? 0.7 : 0.04 * Math.sin(clock * 1.3 + i));
      top.rotation.y = 0.9 * Math.sin(Math.floor(clock * 0.9 + i * 0.6) * 2.7 + i);
      top.rotation.z = 0.18 * Math.sin(Math.floor(clock * 1.4 + i) * 1.9);
      for (const [k, wing] of pair.entries()) wing.visible = fly, wing.rotation.x = (k ? 1 : -1) * (0.25 + 0.95 * Math.sin(clock * 38 + i));
    }
  });
}
