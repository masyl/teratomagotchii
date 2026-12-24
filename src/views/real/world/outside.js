import * as THREE from 'three';
import { ROOM, WINDOW } from '../../../room/plan.js';
import { NOISE_GLSL } from './noise.glsl.js';
import { picture } from './gpu.js';
import { OUT_GLSL } from './materials.js';

/**
 * What is seen through the panes (docs/REALROOM.md part 4.1): the sky of the hour, and the two rows of houses over the street that the 3D has. In the plan of the room;
 * nothing of it throws light by itself: the sky's light is the source `sky`. It is painted into one picture whenever the hour has moved on, and that stands 25 m behind
 * the panes: it shifts as it should when the camera does, and costs nothing.
 */
const SKY = /* glsl */ `
uniform vec3 uTop, uMiddle, uLow, uSunTo, uSunColour; uniform float uStars, uDull, uHour;
float puff(vec2 p) { return rough(p, ivec2(512), 6, 3); }
vec3 skyAt(vec3 d) {
  float up = max(d.y, 0.0);
  vec3 c = mix(mix(uLow, uMiddle, smoothstep(0.0, 0.22, up)), uTop, smoothstep(0.18, 0.75, up));
  float near = max(0.0, dot(d, uSunTo));
  c += uSunColour * (0.010 * pow(near, 8.0) + 0.05 * pow(near, 90.0));
  // Clouds, thin and torn; they lie on a ceiling, so that they get closer to each other far away.
  vec2 at = d.xz / (up + 0.12) * 1.4 + vec2(uHour * 0.35, 40.0);
  float thick = puff(at * vec2(1.0, 1.7) + 200.0) + 0.25 * uDull;
  float cloud = smoothstep(0.02 - 0.5 * uDull, 0.42, thick) * smoothstep(0.02, 0.16, up);
  float lit = clamp(0.5 + 1.4 * (puff((at + uSunTo.xz * 0.12) * vec2(1.0, 1.7) + 200.0) - thick) + 0.3, 0.0, 1.0);
  c = mix(c, mix(uMiddle * 0.9 + uLow * 0.25, uLow * 1.1 + uSunColour * 0.05, lit), cloud * 0.8);
  if (uStars > 0.0) {
    vec2 s = vec2(atan(d.z, d.x), d.y) * 90.0;
    vec3 h = rand(ivec2(floor(s)), 5);
    c += uStars * (1.0 - cloud) * step(0.985, h.x) * exp(-90.0 * dot(fract(s) - 0.2 - 0.6 * h.yz, fract(s) - 0.2 - 0.6 * h.yz)) * (0.06 + 0.35 * h.y * h.y) * vec3(0.9, 0.95, 1.1);
  }
  return c;
}`;

/** How far off the picture stands, cm; half of what it shows, degrees; its size. */
const [AWAY, HALF, EDGE] = [2500, 58, 2048];
/** From where it is painted: a hand inside the panes. */
/** The street lies one storey down. */
const GROUND = ROOM.floorY - 340;
const FROM = [ROOM.minX + 10, WINDOW.y[0] + 34, -(WINDOW.x[0] + WINDOW.x[1]) / 2];

export function createOutside(kit, sources, gpu) {
  const far = new THREE.Scene();
  const uniforms = { uTop: { value: null }, uMiddle: { value: null }, uLow: { value: null }, uSunTo: { value: new THREE.Vector3() }, uSunColour: { value: null }, uStars: { value: 0 }, uDull: { value: 0 }, uHour: { value: 0 }, uLit: { value: 0 }, uDay: { value: null }, uTurn: { value: new THREE.Matrix3() }, uEyeAt: { value: null } };
  const vertexShader = 'out vec3 vAt; out vec3 vOut; out vec2 vUv; out vec3 vKind; in vec3 kind; void main() { vAt = position; vOut = normal; vUv = uv; vKind = kind; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const sky = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms, vertexShader, side: THREE.DoubleSide,
    fragmentShader: `${NOISE_GLSL}${SKY} out vec4 o; in vec3 vAt; in vec3 vOut; in vec2 vUv; in vec3 vKind; void main() { o = vec4(skyAt(normalize(vAt - vec3(-125.0, 20.0, 30.0))), 1.0); }`,
  });
  const dome = kit.put(new THREE.SphereGeometry(8000, 32, 24), sky, { parent: far });
  dome.frustumCulled = false;

  // The houses over the street: brick, slate, chimneys, and windows with a cross of wood; some with a light behind a curtain.
  const [points, normals, uvs, kinds, index] = [[], [], [], [], []];
  const quad = (a, b, c, d, n, size, kind) => {
    const o = points.length / 3;
    points.push(...a, ...b, ...c, ...d);
    for (let i = 0; i < 4; i++) {
      normals.push(...n);
      kinds.push(...kind);
    }
    uvs.push(0, 0, size[0], 0, size[0], size[1], 0, size[1]);
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  const random = ((n) => () => ((n = (n * 16807) % 2147483647) / 2147483647))(417);
  const eyes = WINDOW.y[0] + 30;
  for (const [far, wide, eaves, rise, deep, row] of [[1500, 620, -20, 300, 800, 0], [3600, 700, 120, 330, 900, 1]]) {
    for (let k = -7; k <= 7; k++) {
      const x = ROOM.minX - far - random() * 60;
      const [z0, w] = [k * wide + row * 210 + random() * 60, wide - 6 - random() * 60];
      const [top, ridge] = [eyes + eaves + (random() - 0.5) * 130, rise * (0.85 + 0.3 * random())];
      const seed = random() * 97;
      const foot = GROUND;
      quad([x, foot, z0 + w], [x, foot, z0], [x, top, z0], [x, top, z0 + w], [1, 0, 0], [w, top - foot], [0, seed, row]);
      const s = 1 / Math.hypot(ridge, deep / 2);
      quad([x + 22, top - 12, z0 + w + 14], [x + 22, top - 12, z0 - 14], [x - deep / 2, top + ridge, z0 - 14], [x - deep / 2, top + ridge, z0 + w + 14], [ridge * s, (deep / 2) * s, 0], [w + 28, 1 / s], [1, seed, row]);
      for (const side of [z0, z0 + w]) quad([x, foot, side], [x - deep, foot, side], [x - deep / 2, top + ridge, side], [x, top, side], [0, 0, side === z0 ? -1 : 1], [deep, top - foot], [2, seed, row]);
      const c = z0 + w * (random() < 0.5 ? 0.12 : 0.85);
      for (const [n, a, b] of [[[1, 0, 0], [0, 34], [0, -34]], [[0, 0, 1], [-46, 34], [0, 34]], [[0, 0, -1], [0, -34], [-46, -34]]]) {
        const cx = x - deep / 2 + 40;
        quad([cx + a[0], top + ridge - 90, c + a[1]], [cx + b[0], top + ridge - 90, c + b[1]], [cx + b[0], top + ridge + 90, c + b[1]], [cx + a[0], top + ridge + 90, c + a[1]], n, [60, 180], [2, seed, row]);
      }
    }
  }
  // The street: the pavement on our side, the road, the pavement over there; a back yard behind the first row.
  for (const [a, b, up, tone] of [[-60, 330, 12, 3], [320, 1400, 0, 4], [1180, 1510, 12, 3], [1500, 9000, 6, 5]]) quad([ROOM.minX - a, GROUND + up, 6000], [ROOM.minX - a, GROUND + up, -6000], [ROOM.minX - b, GROUND + up, -6000], [ROOM.minX - b, GROUND + up, 6000], [0, 1, 0], [12000, b - a], [tone, 3, 0]);
  const houses = new THREE.BufferGeometry();
  for (const [key, list, size] of [['position', points, 3], ['normal', normals, 3], ['uv', uvs, 2], ['kind', kinds, 3]]) houses.setAttribute(key, new THREE.Float32BufferAttribute(list, size));
  houses.setIndex(index);
  dome.geometry.setAttribute('kind', new THREE.Float32BufferAttribute(new Float32Array(dome.geometry.attributes.position.count * 3), 3));
  const wall = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms, vertexShader, side: THREE.DoubleSide,
    fragmentShader: `${NOISE_GLSL}${SKY} out vec4 o;
      in vec3 vAt; in vec3 vOut; in vec2 vUv; in vec3 vKind; uniform float uLit; uniform vec3 uDay;
      void main() {
        vec3 n = normalize(vOut); int kind = int(vKind.x + 0.5); int seed = int(vKind.y);
        vec3 h = rand(ivec2(seed, 3), 11);
        float far = length(vAt - vec3(-125.0, 20.0, 30.0));
        vec3 tint, glow = vec3(0.0); float shine = 0.0;
        // Each brick or slate only while one of them is wider than a spot.
        float w = fwidth(vUv.y);
        float fine = clamp(3.0 - w * 0.5, 0.0, 1.0);
        if (kind >= 3) {
          vec2 q = kind == 3 ? vUv / vec2(60.0, 60.0) : vUv / 9.0;
          vec3 r = rand(ivec2(floor(q)), kind);
          float worn = rough(vUv / vec2(500.0, 180.0), ivec2(64), 5, kind);
          tint = kind == 3 ? hex(0x8f8a86) * (0.85 + 0.25 * r.x) : kind == 4 ? hex(0x4c4a4c) * (0.9 + 0.2 * r.x) : hex(0x5d6b4a);
          if (kind == 3) tint *= mix(1.0, 0.7, fine * step(min(fract(q.x), fract(q.y)), 0.03));
          tint *= 1.0 + 0.5 * worn;
        } else if (kind == 1) {
          float line = floor(vUv.y / 20.0); vec2 q = vec2(vUv.x + 15.0 * mod(line, 2.0), vUv.y);
          vec3 r = rand(ivec2(floor(q / vec2(30.0, 20.0))), seed);
          tint = mix(hex(0x4a4650), hex(0x6a5a58), h.x) * mix(1.0, 0.75 + 0.5 * r.x, fine);
          tint *= mix(1.0, 0.55 + 0.45 * smoothstep(0.0, 5.0, mod(q.y, 20.0)), fine);
          tint = mix(tint, hex(0x6b7350), 0.35 * smoothstep(0.1, 0.5, rough(vUv / 300.0, ivec2(64), 4, seed)));
        } else {
          float line = floor(vUv.y / 8.0); vec2 q = vec2(vUv.x + 12.0 * mod(line, 2.0), vUv.y);
          vec3 r = rand(ivec2(floor(q / vec2(24.0, 8.0))), seed);
          vec3 brick = h.y < 0.45 ? hex(0x8c5545) : h.y < 0.75 ? hex(0xa08a78) : hex(0xb8aea6);
          tint = brick * mix(1.0, 0.75 + 0.45 * r.y, fine);
          vec2 m = mod(q, vec2(24.0, 8.0));
          tint = mix(tint, hex(0x9a928a), fine * (1.0 - smoothstep(0.6, 1.6, min(m.x, m.y))));
          tint *= 0.85 + 0.4 * rough(vUv / 400.0, ivec2(64), 4, seed);
          if (kind == 0) {
            vec2 g = vec2(155.0, 280.0), c = floor((vUv - vec2(40.0, 60.0)) / g), o = (vUv - vec2(40.0, 60.0)) - c * g - vec2(77.0, 130.0);
            vec2 e = vec2(46.0, 72.0) - abs(o);
            if (min(e.x, e.y) > -9.0) {
              vec3 k = rand(ivec2(c), seed + 7);
              float frame = min(min(e.x, e.y), min(abs(o.x), abs(o.y - 18.0)));
              tint = min(e.x, e.y) < 0.0 ? hex(0xb0aaa4) : hex(0xd8d2cc);
              if (frame > 4.0) {
                vec3 d = reflect(normalize(vAt - vec3(-125.0, 20.0, 30.0)), normalize(n + 0.02 * (k - 0.5)));
                tint = vec3(0.012); glow = skyAt(normalize(vec3(d.x, abs(d.y) + 0.05, d.z))) * 0.10;
                float net = smoothstep(16.0, 30.0, abs(o.x) + 6.0 * sin(o.x * 0.9) * 0.2);
                if (k.x < uLit) glow += mix(vec3(0.95, 0.52, 0.18), vec3(0.8, 0.62, 0.4), k.y) * (0.20 + 0.35 * k.z) * (0.45 + 0.55 * (1.0 - net)) * (1.0 - 0.35 * smoothstep(-70.0, 70.0, -o.y));
                else tint = mix(tint, hex(0xc8c0b8) * 0.4, net * step(0.35, k.z));
              }
              if (o.y < -70.0 && o.y > -80.0) tint = hex(0xc0bab4);
            }
          }
        }
        vec3 light = uDay * (0.62 + 0.38 * n.y) * 0.62 + uSunColour * max(0.0, dot(n, uSunTo));
        // Street lamps from below, at night.
        light += vec3(0.055, 0.034, 0.014) * uLit * exp(-(vAt.y + 412.0) / 240.0) * (kind >= 3 ? 0.5 + 1.6 * pow(0.5 + 0.5 * cos(vAt.z / 1400.0 * 6.2832), 6.0) : 1.0);
        vec3 c = tint * light + glow;
        c = mix(c, uLow, 1.0 - exp(-far / 16000.0));
        o = vec4(c, 1.0);
      }`,
  });
  kit.put(houses, wall, { parent: far }).frustumCulled = false;

  const eye = new THREE.PerspectiveCamera(2 * HALF, 1, 100, 9000);
  eye.position.set(...FROM);
  eye.lookAt(FROM[0] - 1, FROM[1], FROM[2]);
  eye.updateMatrixWorld();
  const size = EDGE / kit.level.tiles ** 0.5;
  const painted = picture(size, size, { depthBuffer: true, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 });
  const shown = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { uFrom: { value: painted.texture }, uLow: uniforms.uLow },
    vertexShader: 'out vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    // Past its edge, seen only from close to the glass and aside: the haze of the street.
    fragmentShader: `${OUT_GLSL} uniform sampler2D uFrom; uniform vec3 uLow; in vec2 vUv; void main() { vec2 e = min(vUv, 1.0 - vUv); oLight = vec4(0.0); oShine = vec4(mix(uLow * 0.6, texture(uFrom, clamp(vUv, 0.0, 1.0)).rgb, smoothstep(-0.02, 0.02, min(e.x, e.y))), 1.0); }`,
  });
  const half = AWAY * Math.tan(THREE.MathUtils.degToRad(HALF));
  const sheet = new THREE.PlaneGeometry(8 * half, 8 * half);
  for (let i = 0; i < 4; i++) sheet.attributes.uv.setXY(i, (sheet.attributes.uv.getX(i) - 0.5) * 4 + 0.5, (sheet.attributes.uv.getY(i) - 0.5) * 4 + 0.5);
  const row = kit.put(sheet, shown, { at: [FROM[0] - AWAY, FROM[1], FROM[2]], turn: [0, 90, 0], casts: false, seen: false, order: 2, name: 'street' });
  row.frustumCulled = false;
  // Drawn last, and only when the window is in the picture: they are behind everything.
  const { x: [x0, x1], y: [y0, y1] } = WINDOW;
  kit.root.userData.seenBy = (planes) => {
    const box = new THREE.Box3(new THREE.Vector3(ROOM.minX - 20, y0, -x1), new THREE.Vector3(ROOM.minX, y1, -x0)).applyMatrix4(kit.root.matrixWorld);
    row.visible = planes.intersectsBox(box);
  };
  // Their light is worked out in the plan of the room, so that the sun is as that has it.
  function light() {
    const { sky: s } = sources;
    [uniforms.uTop.value, uniforms.uMiddle.value, uniforms.uLow.value] = s.bands;
    uniforms.uSunTo.value.fromArray(s.toSun);
    uniforms.uSunColour.value = s.sun;
    uniforms.uStars.value = s.stars;
    uniforms.uLit.value = s.lit;
    uniforms.uDay.value = s.sky;
    uniforms.uHour.value = kit.state.hour;
    uniforms.uDull.value = kit.state.weather === 'fair' ? 0 : 1;
  }
  let last = null;
  kit.every(() => {
    const key = [Math.round(kit.state.hour * 30), kit.state.weather].join();
    if (key === last) return;
    last = key;
    light();
    gpu.renderer.setRenderTarget(painted);
    gpu.renderer.clear();
    gpu.renderer.render(far, eye);
  });
  kit.root.userData.free = () => [painted, sky, wall, houses, dome.geometry].forEach((one) => one.dispose());
}
