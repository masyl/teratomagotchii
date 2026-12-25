import * as THREE from 'three';
import { TILES } from '../../world/tiles.js';
import { block, flat, merge, turned } from '../../world/shapes.js';
import { chance } from '../../world/soft.js';

/**
 * The light in the gap under the door, the boards it falls on, and who breaks it. The base has the gap as a soft light in its volumes, always on. What is missing there is
 * here: the strip that the hallway's lamp throws straight in, how the boards mirror the gap, and the shade of two legs. Nobody is ever seen: only where light is missing.
 */

/** The top of the boards and the wall of the door, in the place's frame, cm. The base's floor is a little lower: it is the ground of the gaps. */
export const FLOOR = -0.46;
export const WALL = -47;
/** The middle of the door and half its width. */
export const DOORWAY = { x: -30, half: 37, gap: 6.4 };
/** The hallway's light. */
const HALL = [1.0, 0.60, 0.27];
/** By day the hallway has a window somewhere too: how many times its lamp, most in the morning, when the sun is on this side of the house. */
const day = (hour) => 1 + 14 * Math.exp(-(((hour - 8) / 1.6) ** 2)) + 0.8 * Math.exp(-(((hour - 13) / 3) ** 2));

export function createHall(kit) {
  const uniforms = {
    uSeat: { value: new THREE.Vector3() }, uFeet: { value: new THREE.Vector4(0, 0, 0, 0) }, uHall: { value: new THREE.Vector3(...HALL) }, uDay: { value: 1 },
    uTube: { value: new THREE.Vector4(0, 0, 0, 0) }, uTubeAt: { value: new THREE.Vector4(18, 19.7, -28.6, -0.262) },
  };
  /** Where a foot was, and how much of it is there: it comes and goes in a moment. */
  const feet = [{ x: 0, on: 0 }, { x: 0, on: 0 }];
  return {
    uniforms,
    step(seconds, facts, seat) {
      uniforms.uSeat.value.copy(seat);
      uniforms.uDay.value = day(facts.hour);
      uniforms.uHall.value.set(...HALL).multiplyScalar(uniforms.uDay.value);
      feet.forEach((foot, i) => {
        const x = facts.feet[i];
        const there = typeof x === 'number' && Math.abs(x) < DOORWAY.half + 8;
        if (there) foot.x = DOORWAY.x + x;
        foot.on = seconds ? foot.on + ((there ? 1 : 0) - foot.on) * (1 - Math.exp(-seconds / 0.06)) : there ? 1 : 0;
      });
      uniforms.uFeet.value.set(feet[0].x, feet[0].on, feet[1].x, feet[1].on);
    },
  };
}

export const HALL_GLSL = /* glsl */ `
uniform vec3 uSeat, uHall; uniform float uDay; uniform vec4 uFeet, uTube, uTubeAt;
float lat(float u) { return u / sqrt(1.0 + u * u); }
/** How much of a bar of shade as wide as a leg is at x. */
float legs(float x, float half_, float soft) {
  float a = uFeet.y * smoothstep(half_ + soft, half_ - soft, abs(x - uFeet.x)), b = uFeet.w * smoothstep(half_ + soft, half_ - soft, abs(x - uFeet.z));
  return 1.0 - (1.0 - a) * (1.0 - b);
}
/** The gap on the floor at q (the place's frame). x: the strip of the lamp, which the base lacks; y: how much of the base's soft light legs keep off. */
vec2 gapOn(vec3 q) {
  float d = max(0.4, q.z + 46.0), there = uFeet.y + uFeet.w;
  // Without legs only the strip is left, and that is near the door.
  if (there < 0.01 && d > 8.5) return vec2(0.0);
  float all = lat((7.0 - q.x) / d) - lat((-67.0 - q.x) / d);
  float D = d + 24.0, off = 0.0;
  off += uFeet.y * (lat((uFeet.x + 5.0 - q.x) / D) - lat((uFeet.x - 5.0 - q.x) / D));
  off += uFeet.w * (lat((uFeet.z + 5.0 - q.x) / D) - lat((uFeet.z - 5.0 - q.x) / D));
  float in_ = smoothstep(0.8, 0.0, abs(q.x + 30.0) - 36.6);
  float strip = 0.22 * smoothstep(8.5, 3.5, d) * in_ * (1.0 - 0.94 * legs(q.x, 5.0, 0.8 + 0.16 * d));
  float soft = 0.75 * (1.0 - d / sqrt(d * d + 41.0)) * all;
  return vec2(strip, soft * min(0.96, mix(2.6, 1.0, smoothstep(4.0, 24.0, d)) * off / max(all, 1e-3) + 0.75 * legs(q.x, 5.0, 1.0 + 0.14 * d) * smoothstep(40.0, 5.0, d)));
}
/** What a surface at q shows in the direction r of a bright piece: the gap, and the screen when it is on. blur: how much wider at 1 cm. */
vec3 shines(vec3 q, vec3 r, float blur) {
  vec3 sum = vec3(0.0);
  if (r.z < -0.01) {
    float t = (-46.4 - q.z) / r.z, w = 0.25 + blur * t;
    vec2 h = q.xy + r.xy * t;
    if (t > 0.0) sum += uHall * smoothstep(w, -w, abs(h.x + 30.0) - 36.8) * smoothstep(w, -w, h.y - 6.1) * smoothstep(-1.0 - w, w - 0.2, h.y) * (1.0 - 0.9 * legs(h.x + r.x * 24.0, 5.0, 1.0 + w)) * min(1.0, 6.0 / (6.0 + 2.0 * w));
  }
  if (uTube.w > 0.0) {
    vec2 a = vec2(cos(uTubeAt.w), sin(uTubeAt.w));
    vec3 o = q - uTubeAt.xyz;
    o = vec3(o.x * a.x - o.z * a.y, o.y, o.x * a.y + o.z * a.x); vec3 d = vec3(r.x * a.x - r.z * a.y, r.y, r.x * a.y + r.z * a.x);
    if (d.z < -0.01) {
      float t = -o.z / d.z, w = 0.4 + blur * t; vec2 h = o.xy + d.xy * t;
      if (t > 0.0) sum += uTube.rgb * uTube.w * smoothstep(w, -w, abs(h.x) - 9.0) * smoothstep(w, -w, abs(h.y) - 6.6) * min(1.0, 9.0 / (9.0 + 2.0 * w));
    }
  }
  return sum;
}
`;
/** After a surface is lit: the strip and the mirrored gap. `coat`: how much of a skin of varnish it has. */
const LIT = (shine) => /* glsl */ `
  vec3 q_ = vPoint - uSeat;
  { vec2 gap_ = gapOn(q_) * max(0.0, flat_.y) * mix(0.6, 1.0, seen.x);
    // Never more than most of what there is: how much of it came from the gap is only a guess here.
    light -= min(s.tint * uHall / uDay * gap_.y, 0.72 * light);
    light += s.tint * uHall * gap_.x; }
  ${shine === '0.0' ? '' : `if (q_.z < 60.0) { vec3 v = normalize(cameraPosition - vPoint); float nv = clamp(dot(s.n, v), 0.02, 1.0);
    light += 0.30 * (0.03 + 0.97 * pow(1.0 - nv, 5.0)) * ${shine} * shines(q_, reflect(-v, s.n), 0.16 + 1.1 * s.rough * s.rough); }`}
  light = max(light, vec3(0.0));`;
export const onFloor = (hall, shine = '1.0') => ({ uniforms: hall.uniforms, own: HALL_GLSL, last: LIT(shine) });

/** One old board, 96 cm of it: its grain finer than in the base's floor, which is made to be seen from the desk. */
const BOARD = {
  name: 'floor-board', cm: [96, 24], px: [2048, 512],
  glsl: /* glsl */ `${TILES.wood.glsl.split('void paint')[0]}
void paint(vec2 p, inout Paint s) {
  vec2 cm = vec2(96.0, 24.0), u = p / cm;
  vec3 w = wood(p, cm, 13.0, 57);
  s.tint = mix(hex(0x8a6a50), hex(0x4d372b), 0.78 * w.x) * (0.96 + 0.42 * w.z);
  s.tint = mix(s.tint, hex(0x1f1512), 0.62 * w.y);
  float fine = scratches(u * vec2(36.0, 9.0), ivec2(36, 9), 73, 0.55, 0.1, 2.4, 0.010);
  float long_ = scratches(u * vec2(9.0, 3.0), ivec2(9, 3), 77, 0.45, 0.35, 1.4, 0.0045);
  float dent = (1.0 - smoothstep(0.02, 0.20, cells(u * vec2(28.0, 7.0), ivec2(28, 7), 79, 1.0).x)) * step(0.72, cells(u * vec2(28.0, 7.0), ivec2(28, 7), 79, 1.0).z);
  s.tint = mix(s.tint, hex(0xa58a72), 0.32 * fine + 0.45 * long_);
  s.tint *= 1.0 - 0.45 * dent;
  float film = rough(u * vec2(12.0, 3.0), ivec2(12, 3), 5, 71);
  s.rough = 0.40 + 0.10 * w.x + 0.20 * smoothstep(-0.1, 0.4, film) + 0.16 * fine + 0.1 * long_;
  s.high = -0.014 * w.y + 0.007 * w.x - 0.010 * long_ - 0.004 * fine - 0.05 * dent + 0.012 * film;
  s.deep = 1.0 - 0.35 * w.y - 0.2 * dent;
  s.other = 0.5 + 0.5 * film;
}`,
};

/** Boards by themselves, with gaps between them that years of sweeping filled; the way from the door is worn to the wood. */
export function* floorBoards(kit, hall) {
  const random = chance(41);
  const [boards, nails] = [[], []];
  for (let row = 0; row < 15; row++) {
    const z = 173 - 15 * row - 7.5;
    for (let x = -107 - 130 * random(); x < 196;) {
      const long = 130 + 60 * random();
      const [from, to] = [Math.max(x, -107), Math.min(x + long, 196)];
      if (to - from > 1) {
        const gap = 0.10 + 0.16 * random();
        const one = block([to - from - 0.12, 0.6, 15 - gap], 0.13, { parts: 1 });
        const { uv } = one.attributes;
        const [a, b] = [96 * random(), 24 * random()];
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + a, uv.getY(i) + b);
        boards.push([one, { at: [(from + to) / 2, FLOOR - 0.3 + 0.03 * (random() - 0.5), z], turn: [0.12 * (random() - 0.5), 0, 0] }]);
        for (const end of [from + 1.6, to - 1.6, (from + to) / 2]) for (const side of [-1, 1]) {
          const at = [end + 0.5 * random(), FLOOR - 0.01, z + side * (4.6 + 0.5 * random())];
          if (at[2] < 60 && Math.abs(at[0]) < 100) nails.push([new THREE.CircleGeometry(0.27, 9), { at: [at[0], FLOOR + 0.012, at[2]], turn: [-90, 0, 0] }]);
        }
      }
      x += long;
    }
    if (row % 4 === 3) yield;
  }
  const { uniforms, own, last } = onFloor(hall, '(0.35 + 0.65 * s.coat / 0.42)');
  kit.put(merge(boards), kit.make('boards', {
    tile: BOARD, edges: true, under: '#6b5443', age: [0.34, 0.42, 0.45, 0], coat: 0.42, coatRough: 0.36, uniforms, own, last,
    surface: `
      // Where one walks: from the door to the rug and past it, the varnish is gone and the wood went grey.
      vec2 way = at.local.xz - vec2(-32.0, -20.0);
      float path = smoothstep(1.0, 0.25, length(way * vec2(0.021, 0.026)) + 0.55 * (at.cloud.r - 0.5) + 0.25 * (at.fine.g - 0.5));
      s.coat *= 1.0 - 0.75 * path; s.rough += 0.16 * path; s.tint = mix(s.tint, vec3(dot(s.tint, vec3(0.3, 0.6, 0.1))) * vec3(1.32, 1.2, 1.06), 0.5 * path);
      // Against the wall and in the corners dust stays: no broom gets there.
      float still_ = smoothstep(9.0, 0.0, at.local.z + 47.0 + 5.0 * (at.cloud.b - 0.5)) * smoothstep(4.0, 12.0, abs(at.local.x + 30.0) - 34.0);
      s.tint = mix(s.tint, vec3(0.20, 0.185, 0.165), 0.55 * still_ * (0.5 + 0.8 * at.fine.b)); s.coat *= 1.0 - 0.7 * still_; s.rough = mix(s.rough, 0.9, 0.7 * still_);`,
  }), { name: 'boards' });
  yield;
  // The ground of the gaps: grey fluff, crumbs, a century of floor wax.
  kit.put(flat([303, 220]), kit.make('soil', { colour: '#8d8378', scale: 0.7, bump: 0.6 }), { at: [44.5, FLOOR - 0.13, 63], turn: [-90, 0, 0], casts: false, name: 'gaps' });
  if (kit.level.dense > 0.5) kit.put(merge(nails), kit.make('steel', { colour: '#5d5753', rough: [1, 0.25], age: [0, 0.3, 1, 0] }), { casts: false, name: 'nails' });
  yield;
}

/** Behind the door: as much as the gap shows. Boards in a lamplight whose lamp nobody sees, a wall far back; on them, when somebody stands there, the shade of two legs. */
export function hallway(kit, hall) {
  const lit = (more) => kit.make('glow', { colour: '#000000', rough: [1, 0], glow: HALL.map((v) => v * 0.085), uniforms: hall.uniforms, own: `${HALL_GLSL} float line_(float x, float w) { return smoothstep(w, 0.0, abs(fract(x) - 0.5)); }`, ...more });
  const near = { casts: false, seen: false, still: { shuts: false } };
  kit.put(flat([260, 100]), lit({
    surface: `
      vec3 q_ = vPoint - uSeat; vec2 c = q_.xz + vec2(0.0, 47.0); // 0 at the door, less further out
      vec4 cloud = texture(uClouds, vec2(c.x / 61.0, c.y / 23.0)), streak = texture(uClouds, vec2(c.x / 40.0, c.y / 2.6));
      float board = floor(c.y / 9.0 + 0.25);
      light *= uDay * (0.35 + 0.75 * streak.r) * (0.78 + 0.34 * fract(sin(board * 12.9) * 437.5)) * (0.8 + 0.4 * cloud.g);
      light *= 1.0 - 0.85 * line_(c.y / 9.0 + 0.75, 0.03);
      // The lamp is up and to the right, some way off; its shine lies on the varnish.
      float far_ = length(vec2(c.x + 22.0, c.y + 62.0));
      light *= 0.30 + 1.25 * exp(-far_ * far_ / 1500.0);
      light += uHall * 0.13 * exp(-pow((c.x + 26.0 + 0.2 * c.y) / 17.0, 2.0)) * smoothstep(0.0, -24.0, c.y) * (0.5 + 0.7 * streak.g);
      // The leaf keeps some of it off, right under it.
      light *= 0.62 + 0.38 * smoothstep(0.5, -6.0, c.y);
      light *= 1.0 - 0.93 * legs(q_.x, 5.2 + 0.03 * c.y, 1.6 + 0.02 * -c.y);`,
  }), { at: [DOORWAY.x, FLOOR - 0.1, WALL - 49], turn: [-90, 0, 0], ...near, name: 'hall-floor' });
  kit.put(flat([260, 60]), lit({
    surface: `
      vec3 q_ = vPoint - uSeat; float h = q_.y + 0.5;
      light *= uDay; light *= h < 9.0 ? vec3(0.34, 0.33, 0.36) * (0.8 + 0.3 * smoothstep(8.0, 8.6, h)) : vec3(0.75, 0.7, 0.62);
      light *= 1.0 - 0.95 * legs(q_.x, 6.5, 2.0);`,
  }), { at: [DOORWAY.x, 29, WALL - 96], ...near, name: 'hall-wall' });
}

/** Where a carpet ended once: a strip of dull aluminium over its edge, one screw missing. */
export function carpetBar(kit, hall) {
  const { uniforms, own, last } = onFloor(hall, '3.0');
  const strip = block([2 * DOORWAY.half - 0.6, 0.22, 3.1], 0.1, { parts: 2 });
  const screws = [-31, -10.5, 31].map((x) => [turned([[0.42, 0], [0.38, 0.05, 0.03], [0, 0.07]], { sides: 16, parts: 2 }), { at: [x, 0.11, 0.1] }]);
  kit.put(merge([[strip, {}], ...screws]), kit.make('steel', {
    colour: '#a9a59b', rough: [1, 0.2], age: [0, 0.35, 0.9, 0], uniforms, own, last,
    surface: `
      float ribs = 0.5 + 0.5 * cos(at.local.z * 14.0); s.tint *= 0.82 + 0.18 * ribs; tilt.y += 0.22 * sin(at.local.z * 14.0) * step(0.105, at.local.y);
      float hole = smoothstep(0.24, 0.2, length(at.local.xz - vec2(10.5, 0.1))); s.tint *= 1.0 - 0.95 * hole; s.metal *= 1.0 - hole;`,
  }), { at: [DOORWAY.x, FLOOR + 0.08, WALL + 1.2], name: 'carpet-bar' });
}
