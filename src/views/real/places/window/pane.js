import * as THREE from 'three';
import { WINDOW } from '../../../../room/plan.js';
import { merge } from '../../world/shapes.js';
import { chance } from '../../world/soft.js';
import { WALL } from './frame.js';
import { MIRROR_GLSL, createMirror } from './mirror.js';
import { LOOK_GLSL } from './town.js';

/**
 * The panes (docs/REALROOM.md part 8, window): drawn glass, not quite even, that nobody has cleaned outside for years. What the room throws back in them is the base's
 * cube: the empty room, never a person. Fog lies on them when it is cold or when somebody breathed there, and in the rain drops that show the town upside down.
 */
const DIRTY = /* glsl */ `
  // Dust of the street, washed down by the rain and left in the corners.
  vec2 on = at.cm; vec4 much = clouds(on * vec2(1.0, 0.16), 31.0), grit = clouds(on, 5.1);
  vec2 rim = min(on - vPaneBox.xy, vPaneBox.zw - on);
  float corner = exp(-max(0.0, min(rim.x, rim.y)) / 1.6) + 0.7 * exp(-(max(0.0, on.y - vPaneBox.y) + 0.35 * max(0.0, min(rim.x, 18.0))) / 3.5);
  dirt = 0.012 + 0.055 * smoothstep(0.4, 0.8, much.r) * (0.6 + 0.8 * grit.g) + 0.22 * clamp(corner, 0.0, 1.0) * (0.35 + 0.9 * grit.r);
  // Dried drops: rings, thicker at their edge.
  for (int i = 0; i < 2; i++) {
    float size = i == 0 ? 1.7 : 0.8; vec2 q = on / size; ivec2 c = ivec2(floor(q));
    vec3 r = rand(c + 200, 31 + i); vec2 m = fract(q) - 0.5 - 0.5 * (r.xy - 0.5);
    float l = length(m * vec2(1.0, 0.85)), wide = 0.10 + 0.16 * r.z;
    dirt += smoothstep(0.80, 1.0, rand(c + 77, 5 + i).x) * smoothstep(0.35, 0.75, much.b) * (0.030 * smoothstep(0.05, 0.0, abs(l - wide)) * smoothstep(0.2, 0.7, grit.a) + 0.012 * smoothstep(wide, wide * 0.6, l));
  }
  // Two fingers were on it, low on the right, and somebody has wiped with a sleeve.
  for (int i = 0; i < 4; i++) {
    vec2 m = on - vec2(-9.0 + 1.9 * float(i) + 11.0 * step(2.5, float(i)), 22.0 + 1.1 * sin(float(i) * 2.2)); m = mat2(0.94, 0.34, -0.34, 0.94) * m;
    float l = length(m * vec2(1.0, 0.72));
    // Its ridges are half a millimetre apart: from further away than a hand they are one grey spot.
    float over_ = 75.0 * (length(m * vec2(1.0, 0.7) - vec2(0.05, -0.2)) + 0.05 * sin(m.x * 7.0)), ridge = 0.5 + 0.5 * sin(over_) * smoothstep(1.6, 0.6, length(vec2(dFdx(m.x), dFdy(m.y))) * 75.0);
    dirt += 0.035 * smoothstep(0.78, 0.40, l) * ridge * (0.4 + 0.9 * grit.b);
  }
  n = normalize(mix(flat_, n, 0.28));
  vec2 w = on - vec2(2.0, 8.0); float arc = length(w), turn_ = atan(w.y, w.x);
  dirt += 0.006 * smoothstep(22.0, 24.0, arc) * smoothstep(33.0, 30.0, arc) * smoothstep(0.7, 1.0, turn_) * smoothstep(2.5, 2.0, turn_) * smoothstep(0.35, 0.7, clouds(vec2(arc * 1.4, turn_ * 1.5), 7.0).g);
  // By night what lies on the far side of the glass is not lit from here: a lit room shows little of it.
  dirt = clamp(dirt * (uHere.w > 0.0 ? 0.22 : 1.0), 0.0, 0.6);
  // The sun is behind it: dirt lights up.
  { vec3 to; float wide; vec3 key = keyLight(0, vPoint, to, wide);
    if (uKeyColour[0].w > 0.5) light += key * dirt * (0.020 + 0.16 * pow(max(0.0, dot(-v, to)), 6.0)); }
  // Fog: thicker towards the foot of the pane, where it is coldest; it shows the light outside, and nothing else.
  float low = exp(-max(0.0, on.y - vPaneBox.y) / 5.0) + 0.55 * exp(-max(0.0, min(rim.x, 40.0)) / 3.0);
  float fog = clamp(uFog.x * (0.55 + 0.9 * much.g) + uFog.y * low * (0.7 + 0.6 * grit.g), 0.0, 0.88);
  fog *= 0.86 + 0.28 * clouds(on, 1.9).r;
  vec3 out_ = townAt(normalize(-v), 5.5);
  light += fog * (out_ * 0.72 + (uHere.w > 0.0 ? 0.10 : 0.30) * roomDiffuse(vPoint, flat_)); cover = fog;
  // The room in it, by night: soft, since the eye rests on him and on the town and not on what stands as far behind the glass; each of its two faces a little aside.
  // What is brighter there than all else, a lamp or the table under it, is held to a glow.
  if (uHere.w > 0.0) {
    vec3 wave = vec3(sin(on.y * 0.11 + 1.1 * sin(on.x * 0.05)), 0.7 * sin(on.x * 0.09 + sin(on.y * 0.06 + 2.0)), 0.0);
    vec3 face = normalize(flat_ + 0.0022 * wave), other = normalize(flat_ + 0.0022 * wave.yxz * vec3(1.0, -1.0, 0.0) + vec3(0.0045, 0.0025, 0.0));
    vec3 back = 0.52 * roomSeen(vPoint, reflect(-v, face), 3.2) + 0.44 * roomSeen(vPoint, reflect(-v, other), 3.8);
    float much_ = max(back.r, max(back.g, back.b)) / uHere.w;
    light += (1.0 - fog) * (1.0 - dirt) * f * 0.6 * back / (1.0 + much_);
  }
  float thrown = f; f = 0.0;`;

/** A drop lies on the glass like a lens: under it is the sky, over it the street; its rim is dark. uv: cm from its middle; `drop`: its radius, how it is bent, how long its trail is. */
const DROP = /* glsl */ `
  vec2 q = vUv / vDrop.x; float t = 0.0;
  if (vDrop.z > 0.0) {
    // One that runs: a head, and behind it what it lost.
    if (q.y > 0.0) {
      float y = vUv.y / vDrop.z, cell_ = floor(vUv.y / 0.36); vec3 r = rand(ivec2(int(cell_) + int(vDrop.y * 900.0), 7), 3);
      float neck = mix(0.85, 0.14, smoothstep(0.0, 0.16, y));
      vec2 bead = vec2(q.x * 0.9 - (r.x - 0.5) * 0.4, (fract(vUv.y / 0.36) - 0.5) * 0.36 / vDrop.x) / (0.16 + 0.34 * r.y * (1.0 - 0.5 * y));
      vec2 body_ = vec2(q.x / neck, 0.0);
      q = y < 0.16 ? body_ : bead;
      if (y > 1.0 || (y >= 0.16 && r.z < 0.35)) discard;
    }
  } else { float a = atan(q.y, q.x); q /= 1.0 - 0.16 * (0.5 + 0.5 * sin(a * 2.0 + vDrop.y * 40.0)) - 0.08 * sin(a * 3.0 + vDrop.y * 90.0); }
  float l = length(q);
  if (l > 1.0) discard;
  n = normalize(vec3(q * 1.15, sqrt(max(0.02, 1.0 - l * l))));
  vec3 seen_ = normalize(-v + vec3(-q * (0.75 + 0.5 * l * l), 0.0) * vec3(0.9, 1.0, 1.0));
  light = townAt(seen_, 2.5) * (1.0 - 0.75 * smoothstep(0.55, 1.0, l));
  nv = clamp(dot(n, v), 0.02, 1.0); f = 0.06 + 0.94 * pow(1.0 - nv, 4.0); rough_ = 0.04; dirt = 0.0;
  cover = smoothstep(1.0, 0.86, l); light *= cover; f *= cover;`;

export function* panes(kit, town, world) {
  const { x: [x0, x1], y: [y0, y1], deep } = WINDOW;
  const at = -deep + 3, middle = (x0 + x1) / 2, rail = y0 + (y1 - y0) * 0.68;
  const group = kit.group(kit.root, WALL);
  group.name = 'panes';
  const fog = { value: new THREE.Vector4(0, 0, 0, 0) };
  // Of what stands on the sill nothing is in it, as he is not either: only the room behind.
  const mirror = createMirror(kit, world, () => kit.root.children.filter((one) => one !== world.roomRoot));
  const boxes = [];
  for (const [a, b] of [[x0 + 1.42, middle - 0.06], [middle + 0.06, x1 - 1.42]]) for (const [lo, hi] of [[y0 + 5.95, rail - 1], [rail + 1, y1 - 4.8]]) boxes.push([a + 3.5, lo, b - 3.5, hi]);
  // Four in one draw; none was set quite straight, so that each throws back something else.
  const all = merge(boxes.map(([l, lo, r, hi], i) => {
    const geometry = new THREE.PlaneGeometry(r - l + 0.8, hi - lo + 0.8);
    const { position, uv } = geometry.attributes;
    for (let k = 0; k < 4; k++) uv.setXY(k, position.getX(k) + (l + r) / 2, position.getY(k) + (lo + hi) / 2);
    return [geometry, { at: [(l + r) / 2, (lo + hi) / 2, at], turn: [0.25 * Math.sin(i * 2.1), 0.3 * Math.cos(i * 1.7), 0] }];
  }));
  all.setAttribute('box', new THREE.Float32BufferAttribute(boxes.flatMap((one) => [one, one, one, one].flat()), 4));
  const glass = kit.make('glass', {
    age: [0, 0, 0, 0], rough: [0.3, 0.14], before: 'in vec4 box; flat out vec4 vPaneBox;', shape: 'vPaneBox = box;', own: `flat in vec4 vPaneBox; uniform vec4 uFog; ${LOOK_GLSL}${MIRROR_GLSL}`, surface: DIRTY, last: 'cover = clamp(cover + thrown, 0.0, 1.0);', uniforms: { ...town.uniforms, ...mirror.uniforms, uFog: fog },
  });
  kit.put(all, glass, { parent: group, casts: false, seen: false, order: 3, still: { shuts: false }, name: 'pane' }).dispose = mirror.dispose;
  // For the veil and for the eye the opening ends at the glass. Without this what stands before it would be as soft as what is a street away.
  kit.put(new THREE.PlaneGeometry(x1 - x0, y1 - y0), glass, { parent: group, at: [middle, (y0 + y1) / 2, at - 0.1], casts: false, name: 'pane-depth' }).layers.disable(0);
  yield;

  // ─── Rain on the glass ───
  const random = chance(41);
  const many = Math.round(1500 * (0.35 + 0.65 * kit.level.dense));
  const runs = Math.round(16 * (0.5 + 0.5 * kit.level.dense));
  const near = [boxes[0], boxes[2]].map(([l, lo, r, hi]) => [Math.max(l, -76), lo, r, Math.min(hi, lo + 58)]);
  const drops = [];
  for (let i = 0; i < many; i++) {
    const [l, lo, r, hi] = near[random() < 0.42 ? 0 : 1];
    const big = 0.055 + 0.20 * random() ** 5 + 0.05 * random();
    drops.push({ x: l + (r - l) * random(), y: lo + (hi - lo) * random(), r: big, seed: random(), long: 0 });
  }
  const shape = (list) => {
    const [position, normal, uv, drop, index] = [[], [], [], [], []];
    list.forEach(({ x, y, r, seed, long }, i) => {
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const [u, v] = [a * r * 1.05, b > 0 && long ? long : b * r * 1.05];
        position.push(x + u, y + v, 0);
        normal.push(0, 0, 1);
        uv.push(u, v);
        drop.push(r, seed, long);
      }
      index.push(4 * i, 4 * i + 1, 4 * i + 2, 4 * i, 4 * i + 2, 4 * i + 3);
    });
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
      .setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setAttribute('drop', new THREE.Float32BufferAttribute(drop, 3)).setIndex(index);
  };
  const wet = kit.make('glass', { age: [0, 0, 0, 0], before: 'in vec3 drop; flat out vec3 vDrop;', shape: 'vDrop = drop;', own: `flat in vec3 vDrop; ${LOOK_GLSL}`, surface: DROP, uniforms: town.uniforms });
  const from = { parent: group, at: [0, 0, at + 0.04], casts: false, seen: true, order: 4 };
  const lying = kit.put(shape(drops), wet, { ...from, name: 'drops' });
  const run = Array.from({ length: runs }, (_, i) => ({ box: near[i % 3 ? 1 : 0], r: 0.16 + 0.10 * random(), seed: random(), long: 3 + 7 * random(), speed: 2 + 9 * random(), t: random() * 60, x: 0, y: 0 }));
  const running = kit.put(shape(run), wet, { ...from, name: 'drops-that-run' });
  running.frustumCulled = false;
  const place = (one) => {
    const [l, lo, r, hi] = one.box;
    const long = hi - lo + 14, turns = Math.floor((one.t * one.speed) / long);
    // It stops and goes: gathers, and lets itself fall.
    const s = (one.t * one.speed) % long;
    one.x = l + (r - l) * ((one.seed * 97.13 * (turns + 1)) % 1) + 0.25 * Math.sin(s * 0.5 + one.seed * 30) + 0.12 * Math.sin(s * 1.7);
    one.y = hi - (s + 1.1 * Math.sin(s * 0.9)) - 0.2;
    // What has left the pane at its foot is gone.
    one.shown = one.y > lo + one.r ? Math.min(one.long, hi - one.y) : 0;
  };
  const move = () => {
    const { position, uv, drop } = running.geometry.attributes;
    run.forEach((one, i) => {
      place(one);
      const r = one.shown > 0 ? one.r : 0;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], k) => {
        const [u, v] = [a * r * 1.05, b > 0 ? one.shown : b * r * 1.05];
        position.setXYZ(4 * i + k, one.x + u, one.y + v, 0);
        uv.setXY(4 * i + k, u, v);
        drop.setXYZ(4 * i + k, Math.max(r, 1e-3), one.seed, one.long);
      });
    });
    position.needsUpdate = uv.needsUpdate = drop.needsUpdate = true;
  };
  move();
  kit.every((seconds) => {
    const { weather, flags, hour } = kit.state;
    const rains = weather !== 'fair';
    lying.visible = running.visible = rains;
    if (weather === 'storm' !== lying.userData.storm) lying.geometry.setDrawRange(0, 6 * Math.round(many * ((lying.userData.storm = weather === 'storm') ? 1 : 0.62)));
    const cold = hour < 7.5 || hour > 21 ? 0.42 : 0.08;
    fog.value.set(0.9 * (flags.pane?.fog ?? 0) + (rains ? 0.02 : 0), Math.max(cold, rains ? 0.34 : 0), 0, 0);
    if (!rains || !seconds) return;
    for (const one of run) one.t += seconds * (weather === 'storm' ? 1.6 : 1);
    move();
  });
  yield;
}
