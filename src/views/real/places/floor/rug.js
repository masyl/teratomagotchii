import * as THREE from 'three';
import { merge, pipe, sheet } from '../../world/shapes.js';
import { chance, fibres } from '../../world/soft.js';
import { cuts } from './forms.js';
import { FLOOR, onFloor } from './hall.js';

/** The rug: hand-knotted and cheap, its pile gone where one sits; colours and lozenges of src/room/corner.js. x runs along it (80 cm), z across (48 cm); what lies on it lies at y = 0. */
const [LONG, WIDE] = [80, 48];
const MIDDLE = [0, -2];

const RUG = {
  name: 'floor-rug', cm: [LONG, WIDE], px: [2048, 1024],
  glsl: /* glsl */ `
float lozenge(vec2 c) {
  vec2 g = vec2(mod(c.x - 5.0, 14.0) - 7.0, mod(c.y - 3.0, 14.0) - 7.0);
  return abs(g.x) + abs(g.y) * 1.05;
}
vec3 pattern(vec2 c) {
  vec2 e2 = min(c, vec2(80.0, 48.0) - c); float m = min(e2.x, e2.y), run = e2.x < e2.y ? c.y : c.x;
  vec3 red = hex(0x8c4650), gold = hex(0xa67c42), field = hex(0x713644), dark = hex(0x432430), pale = hex(0xb5a585);
  if (m < 1.7) return red;
  if (m < 2.15) return dark;
  if (m < 4.4) return abs(fract(run / 2.8) - 0.5) * 3.2 + 0.25 > (m - 2.15) ? gold : red;
  if (m < 4.9) return dark;
  vec2 cell = floor((c - vec2(5.0, 3.0)) / 14.0);
  float l = lozenge(c);
  if (l < 1.0) return dark;
  if (l < 2.0) return pale;
  if (l < 3.7) return gold;
  if (l < 4.3) return dark;
  // Between them small crosses, some in a red that did not hold.
  vec2 g = abs(mod(c + vec2(2.0, 4.0), 14.0) - 7.0);
  if (max(g.x, g.y) < 1.2 && min(g.x, g.y) < 0.35) return red * 1.25;
  return field;
}
void paint(vec2 p, inout Paint s) {
  vec2 cm = vec2(80.0, 48.0), u = p / cm, size = vec2(0.25, 0.25);
  // No row is quite straight.
  vec2 bent = p + 0.16 * vec2(bumps(u * vec2(10.0, 6.0), ivec2(10, 6), 3), bumps(u * vec2(12.0, 5.0), ivec2(12, 5), 4));
  // A tuft at each knot: none stands quite where it was tied, each lies over the one in front of it, and the taller ones cover their neighbours.
  vec2 g = bent / size; float up_ = -1.0; vec2 k = vec2(0.0), f = vec2(0.0);
  for (int j = -1; j <= 2; j++) for (int i = -1; i <= 1; i++) {
    vec2 n = floor(g) + vec2(i, j); vec3 q = rand(ivec2(n), 7), w = rand(ivec2(n), 9);
    vec2 from = g - n - 0.5 - 0.85 * (q.xy - 0.5) - vec2(0.5 * mod(n.y, 2.0) - 0.25, 0.0);
    from.x += (w.x - 0.5) * 0.9 * from.y;
    float tall = 1.0 - length(from * vec2(1.05, from.y < 0.0 ? 0.62 : 1.0)) + 0.45 * (w.y - 0.5);
    if (tall > up_) { up_ = tall; k = n; f = from; }
  }
  vec2 c = mix((k + 0.5) * size, p, 0.35);
  vec3 h = rand(ivec2(k), 7);
  // Whoever knotted it counted wrong here and there, and the whole was pulled out of square since; the ends of the wools mingle.
  vec2 off_ = vec2(bumps(u * vec2(5.0, 3.0), ivec2(5, 3), 51), bumps(u * vec2(5.0, 3.0), ivec2(5, 3), 52)) * 0.9 + 0.20 * vec2(bumps(u * vec2(150.0, 60.0), ivec2(150, 60), 53), bumps(u * vec2(150.0, 60.0), ivec2(150, 60), 54));
  vec3 col = pattern(clamp(c + off_ * smoothstep(0.0, 5.0, min(min(c.x, 80.0 - c.x), min(c.y, 48.0 - c.y))), vec2(0.02), cm - 0.02));
  // Faded, and the red ran into the light wools when it was washed.
  float fade = clamp(0.30 + 0.9 * rough(u * vec2(5.0, 3.0), ivec2(5, 3), 4, 61), 0.08, 0.72);
  col = mix(col, vec3(0.235, 0.120, 0.105), 0.62 * fade);
  // The wool was dyed in several pots, and the sun was on one end.
  col *= 1.0 + 0.22 * rough(vec2(u.x * 26.0, u.y * 2.0), ivec2(26, 2), 3, 11) + 0.13 * (h.x - 0.5);
  col = mix(col, vec3(dot(col, vec3(0.3, 0.55, 0.15))) * vec3(1.15, 1.0, 0.86), 0.16 + 0.16 * h.y);
  // Sat on: in the middle, and before it, where somebody's knees are.
  float slow = rough(u * vec2(10.0, 6.0), ivec2(10, 6), 5, 21), fine = rough(u * vec2(70.0, 42.0), ivec2(70, 42), 3, 23);
  float sat = exp(-dot((p - vec2(43.0, 38.0)) / vec2(17.0, 9.0), (p - vec2(43.0, 38.0)) / vec2(17.0, 9.0))) + 0.7 * exp(-dot((p - vec2(39.0, 23.0)) / vec2(13.0, 9.0), (p - vec2(39.0, 23.0)) / vec2(13.0, 9.0)));
  float worn = clamp(0.62 * sat + 1.3 * slow + 0.5 * fine - 0.10, 0.0, 1.0);
  float bare = smoothstep(0.62, 0.95, worn + 0.45 * (h.z - 0.5));
  // The ends of the wool, brushed towards the front.
  float brushed = rough(u * vec2(24.0, 14.0), ivec2(24, 14), 4, 41);
  float dome = smoothstep(0.15, 1.0, up_) * (0.86 + 0.14 * cos(f.x * 16.0 + 6.0 * h.y));
  float hairs = rough(vec2(u.x + 0.0012 * (h.x - 0.5) * f.y, u.y) * vec2(560.0, 150.0), ivec2(560, 150), 3, 31);
  float pile = dome * (1.0 - 0.8 * bare) * (1.0 - 0.45 * worn);
  s.tint = col * (0.62 + 0.46 * dome + 0.55 * hairs + 0.24 * fine) * (1.0 + 0.30 * worn);
  // The ground: cotton threads over and under.
  vec2 t = bent / vec2(0.113636, 0.1); float over = mod(floor(t.x) + floor(t.y), 2.0);
  float thread = over > 0.5 ? cos((fract(t.x) - 0.5) * 3.0) : cos((fract(t.y) - 0.5) * 3.0);
  vec3 ground = mix(hex(0x8f806a), col * 1.2, 0.45) * (0.50 + 0.60 * thread + 0.25 * hairs);
  s.tint = mix(s.tint, ground, bare * 0.85);
  // Something was spilled once, and somebody rubbed.
  float r = length((p - vec2(17.0, 33.0)) * vec2(1.0, 1.25)) + 1.6 * slow;
  s.tint *= 1.0 - 0.22 * smoothstep(4.4, 4.0, r) - 0.18 * smoothstep(0.45, 0.0, abs(r - 4.2));
  s.rough = 0.95;
  s.high = 0.040 * pile + 0.022 * hairs * (1.0 - bare) + 0.05 * brushed + 0.03 * bare * 0.4 * thread + 0.05 * slow;
  s.deep = mix(0.62 + 0.38 * dome, 0.45 + 0.55 * thread, bare);
  s.other = bare;
}`,
};

/** How it lies: nearly flat where things stand, a wave or two towards its ends, one corner that never goes down again. */
export function lies(u, v) {
  const [a, b] = [Math.max(0, Math.abs(u) - 30) / 10, Math.max(0, Math.abs(v) - 19) / 5];
  const wave = 0.16 * a * (1 + Math.sin(v * 0.33 + u * 0.05)) + 0.07 * b * (1 + Math.sin(u * 0.21 + 1));
  const corner = Math.max(0, u + v - 53) / 11, far = Math.max(0, -u - v - 57) / 7;
  return -0.2 + wave + 1.7 * corner ** 1.7 + 0.5 * far ** 1.6;
}

export function* rug(kit, hall) {
  const at = { at: [MIDDLE[0], 0, MIDDLE[1]] };
  const { dense } = kit.level;
  const cloth = sheet([LONG, WIDE], [cuts(kit, 46), cuts(kit, 28)], 0.4, (u, v) => [u, lies(u, v), v]);
  const { uniforms, own, last } = onFloor(hall, '0.0');
  const wool = { colour: undefined, tile: RUG, tint: [0.17, 0.07, 0.07], fuzz: 0.1, shine: 0.02, age: [0, 0.18, 0.15, 0] };
  kit.put(cloth, kit.make('wool', {
    ...wool, uniforms, own, last,
    surface: `
      s.fuzz = s.tint * mix(0.55, 0.15, at.form.a); s.soft = 0.45;
      // Pile that was brushed over lies the other way, and is lighter from one side.
      float lay_ = smoothstep(0.42, 0.62, at.cloud.a + 0.25 * (at.fine.r - 0.5)); s.tint *= 0.93 + 0.17 * lay_;`,
  }), { ...at, still: { shape: new THREE.BoxGeometry(LONG, 0.5, WIDE).translate(0, -0.25, 0), tint: wool.tint }, name: 'rug' });
  yield;
  const random = chance(19);
  // Its long sides are bound with wool, round and round.
  const bound = [-1, 1].map((side) => [pipe(Array.from({ length: 21 }, (_, i) => { const u = -LONG / 2 + (LONG * i) / 20; return [u, lies(u, (side * WIDE) / 2) + 0.02, side * (WIDE / 2 + 0.02) + 0.12 * Math.sin(i * 1.9 + side)]; }), 0.27, { sides: 5, steps: cuts(kit, 70) }), {}]);
  kit.put(merge(bound), kit.make('wool', { colour: '#74384a', tile: 'cotton', surface: 'float turn_ = 0.5 + 0.5 * sin((at.cm.x * 2.6 + at.cm.y * 0.5) * 6.2832); s.tint *= 0.55 + 0.55 * turn_; s.deep *= 0.5 + 0.5 * turn_; tilt.x += 0.45 * cos((at.cm.x * 2.6 + at.cm.y * 0.5) * 6.2832);' }), { ...at, name: 'rug-binding' });
  // The fringe: what is left of the warp, knotted in bundles; some are gone, some are trodden flat.
  const [threads, knots] = [[], []];
  const up = new THREE.Vector3(0, 1, 0);
  for (const side of [-1, 1]) for (let v = -WIDE / 2 + 0.5; v < WIDE / 2 - 0.2; v += 0.86) {
    const gone = random() < 0.07;
    const u = side * (LONG / 2);
    const from = new THREE.Vector3(u + side * 0.45, lies(u, v) - 0.02, v + 0.25 * (random() - 0.5));
    const aim = (random() - 0.5) * 1.1 + 0.25 * Math.sin(v * 0.6 + side);
    if (!gone) knots.push([new THREE.SphereGeometry(0.17, 6, 3), { at: [from.x - side * 0.05, from.y - 0.02, from.z], size: [1.9, 0.75, 1.15], turn: [0, (-side * aim * 180) / Math.PI / 2, 0] }]);
    const drop = Math.max(0, from.y - FLOOR - 0.06);
    for (let i = 0; i < (gone ? 3 : dense > 0.5 ? 14 : 7); i++) {
      const long = (gone ? 0.35 : 1) * (0.72 + 0.4 * random());
      const way = new THREE.Vector3(side, -drop / 3, aim + 0.28 * (random() - 0.5)).normalize();
      threads.push({ p: from.clone().add(new THREE.Vector3(side * 0.1, 0.10 * (random() - 0.4), 0.22 * (random() - 0.5))), n: way, skin: up, uv: [v * 3 + i, i], long });
    }
  }
  const cotton = { colour: '#a89d88', age: [0, 0.25, 0.8, 0.1] };
  if (dense > 0.5) kit.put(merge(knots), kit.make('cotton', cotton), { ...at, name: 'rug-knots' });
  fibres(kit, null, kit.make('cotton', { ...cotton, fibre: [2.7, 0.052, 0.6, 0.12] }), { spots: threads, lean: 0.05, vary: 0.2, pieces: 3, ...at, name: 'rug-fringe' });
  yield;
  if (dense < 0.5) return;
  // Loose wool that stands off it, most of it at the front, where one looks.
  const stray = [];
  for (let i = 0; i < 1150 * dense; i++) {
    const [u, v] = [(random() - 0.5) * LONG, (0.5 - random() ** 1.4) * WIDE];
    stray.push({ p: new THREE.Vector3(u, lies(u, v) + 0.19, v), n: up, uv: [u + LONG / 2, v + WIDE / 2] });
  }
  fibres(kit, null, kit.make('wool', { ...wool, surface: 's.tint = s.tint * 1.3 + 0.012;', fibre: [0.5, 0.006, 0.4, 0.1] }), { spots: stray, lean: 1.1, vary: 0.7, pieces: 2, ...at, name: 'rug-fluff' });
  yield;
}
