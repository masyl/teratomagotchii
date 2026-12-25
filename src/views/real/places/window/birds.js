import * as THREE from 'three';
import { BLENDS, OUT_GLSL } from '../../world/materials.js';
import { carve, merge, pipe, turned } from '../../world/shapes.js';

/**
 * The wire to the house, and the three that sit on it (src/room/wire.js, birdwatch.js): four metres before the window, so they are lit by the day outside and by nothing
 * of the room. By day, not in a storm. `flags.sky.birds`: ['sits' | 'goes' | 'away' | 'comes', …] for each; without it they sit.
 */
const AWAY = -380;
const FLOCK = [
  { x: -78, body: '#3b3238', breast: '#9c6a50', looks: 0.35, size: 1.0, sits: [1, 1, 0] },
  { x: 30, body: '#5a4c39', breast: '#b39f74', looks: -1.75, size: 0.86, sits: [1.1, 0.9, 0.26] },
  { x: -300, body: '#2c2a30', breast: '#6d5c55', looks: 1.0, size: 1.12, sits: [0.92, 1.08, -0.16] },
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
    vertexShader: 'out vec3 vOut; out vec3 vIs; out float vKind; out float vSide; out vec3 vEye; void main() { vEye = cameraPosition - (modelMatrix * vec4(position, 1.0)).xyz; vSide = uv.y; vOut = mat3(modelMatrix) * normal; vIs = position; vKind = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `${OUT_GLSL}
      in vec3 vOut; in vec3 vIs; in float vKind; in float vSide; in vec3 vEye; uniform vec3 uCoat, uBreast, uDayLight, uSunTo, uSunColour; uniform float uFlash, uNight;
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
        float cover = 1.0;
        if (vKind < -0.5) cover = 0.42 * pow(max(0.0, 1.0 - vSide * vSide), 1.5);
        else if (vKind != 1.0) cover = smoothstep(0.0, 0.75, abs(dot(n, normalize(vEye))));
        oLight = vec4(0.0); oShine = vec4(tint * light * (1.0 + uFlash) * cover, cover);
      }`,
  });
  // What is so far off lies softly: a wire is a ribbon that is wider than the wire and thins out to its sides, a bird loses its outline a little.
  const from = { casts: false, seen: false, order: 3 };
  const HALF = 1.9;
  const ribbon = (dy, dz, dip, lean) => {
    const [position, normal, uv, index] = [[], [], [], []];
    for (let i = 0; i <= 80; i++) {
      const x = -900 + i * 24;
      const y = wireAt(x) + dy - dip * (1 - ((x - 60) / 700) ** 2) + lean * x + 0.35 * Math.sin(x * 0.021 + dz);
      for (const s of [-1, 1]) position.push(x, y + s * HALF, AWAY + dz + x * 0.12), normal.push(0, 1, 0), uv.push(-1, s);
      if (i) index.push(2 * i - 2, 2 * i, 2 * i - 1, 2 * i - 1, 2 * i, 2 * i + 1);
    }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setIndex(index);
  };
  const wire = outside({ uCoat: { value: new THREE.Color('#232021') } });
  Object.assign(wire, BLENDS);
  kit.put(merge([[ribbon(0, 0, 0, 0)], [ribbon(17, -46, 9, 0.014)]]), wire, { ...from, name: 'wire' }).frustumCulled = false;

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
    const look = Object.assign(outside({ uCoat: { value: new THREE.Color(it.body) }, uBreast: { value: new THREE.Color(it.breast) } }), BLENDS, { depthWrite: true });
    const group = kit.group(kit.root);
    group.name = 'bird';
    group.scale.set(it.size * 1.25 * it.sits[0], it.size * 1.25 * it.sits[1], it.size * 1.25 * it.sits[0]);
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
      group.rotation.set(0, fly ? (side > 0 ? 0.5 : Math.PI - 0.5) : one.looks * 1.5 + 0.35 * turns, fly ? 0.7 : one.sits[2] + 0.04 * Math.sin(clock * 1.3 + i));
      top.rotation.y = 0.9 * Math.sin(Math.floor(clock * 0.9 + i * 0.6) * 2.7 + i);
      top.rotation.z = 0.18 * Math.sin(Math.floor(clock * 1.4 + i) * 1.9);
      for (const [k, wing] of pair.entries()) wing.visible = fly, wing.rotation.x = (k ? 1 : -1) * (0.25 + 0.95 * Math.sin(clock * 38 + i));
    }
  });
}
