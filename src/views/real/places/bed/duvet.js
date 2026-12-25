import * as THREE from 'three';
import { CREASED, CREASE_OWN, STITCH_GLSL, clamp, creases, line, lumps, mix, skin, smooth } from './cloth.js';
import { random3 } from '../../world/noise.glsl.js';

/**
 * The duvet: patches of 18 cm as in the 3D (src/room/bed.js), four blues, two yellow stars and two pink ones in sixteen, sewn by hand; its fill stands up between the
 * seams. What lies on it lies at y = 0: the fill is pressed flat there, and stands round it. Frame: that of the place.
 */
const PATCH = 18;
/** From behind the foot board to under its own turned-back end. */
const [FAR, NEAR] = [-104.6, 31];
/** Over the edge of the mattress from here; on the left the wall is a hand away. */
const EDGE = 40.5;
/** Its cloth is flat enough for things inside this. */
const CALM = { half: 36, far: -31 };

/** How it was thrown to the foot of the bed: ridges across it. [z, how far that goes with x, cm high, half as wide, x from, x to, how far its crest leans] */
const RIDGES = [
  [-41, 0.16, 2.6, 4.0, -50, 6, 0.5], [-47, -0.12, 3.2, 4.6, -8, 60, 0.45], [-57, 0.07, 4.6, 5.2, -60, 28, 0.7], [-66, -0.10, 3.4, 4.2, 2, 60, -0.4],
  [-71, 0.12, 4.2, 5.0, -60, 12, 0.6], [-82, -0.05, 5.4, 5.6, -30, 60, 0.75], [-90, 0.09, 3.6, 4.4, -60, 0, 0.3], [-98, 0.0, 4.0, 5.0, -60, 60, 0.4],
];

/** The fill of one patch, cm over its seams. */
function fill(u, v) {
  const [i, j] = [Math.floor(u / PATCH), Math.floor(v / PATCH)];
  const [a, b] = [Math.abs(Math.sin((u * Math.PI) / PATCH)), Math.abs(Math.sin((v * Math.PI) / PATCH))];
  const much = 1.95 + 1.0 * random3(i, j, 1, 4);
  // It wanders to one side of its patch in the wash.
  const lean = 1 + 0.25 * Math.sin((u / PATCH - i) * Math.PI - 0.4 + 2 * random3(i, j, 2, 4)) * (random3(i, j, 3, 4) - 0.3);
  return much * lean * (a * b) ** 0.52;
}

/** Where the cloth is that lies at (u, v) when nothing is on it: [x, y, z]. */
function lies(u, v) {
  const wx = 0.9 * lumps(u, v, 31, 2) + 0.28 * lumps(u, v, 9, 3), wz = 0.9 * lumps(u, v, 29, 5) + 0.28 * lumps(u, v, 8, 6);
  let [x, z] = [u + wx, v + wz];
  const out = Math.hypot(Math.max(0, Math.abs(u) - CALM.half), Math.max(0, CALM.far + 2 - v));
  const wild = smooth(0, 13, out);
  let y = 0.12 + fill(u, v) + 0.55 * (0.5 + lumps(u, v, 24, 7)) + (0.26 * lumps(u, v, 5.2, 8) + 0.10 * lumps(u, v, 2.6, 9)) * (1 - 0.6 * wild);
  // The seams are drawn in, and pull small folds out of the cloth beside them.
  const [du, dv] = [Math.abs(u - PATCH * Math.round(u / PATCH)), Math.abs(v - PATCH * Math.round(v / PATCH))];
  const pull = (run, off, s) => 0.10 * (Math.sin(run * 2.5 + 1.9 * Math.sin(run * 0.9 + s) + s) + 0.5 * Math.sin(run * 4.7 + s * 2)) * Math.exp(-(((off - 1.3) / 1.1) ** 2));
  y += pull(v, du, Math.round(u / PATCH) * 1.7) + pull(u, dv, Math.round(v / PATCH) * 2.3 + 1);
  if (wild > 0) {
    let up = 1.2 * wild * (0.6 + lumps(u, v, 15, 11));
    for (const [at, slope, high, wide, from, to, leans] of RIDGES) {
      const d = v - at - slope * u - 2.2 * lumps(u, at, 13, 12) - 0.7 * lumps(u, at, 5, 13);
      const ends = smooth(from, from + 16, u) * smooth(to, to - 16, u);
      if (!ends || Math.abs(d) > wide * 3) continue;
      const h = high * ends * (0.8 + 0.35 * lumps(u, at, 17, 14)) * (Math.exp(-((d / wide) ** 2)) - 0.18 * Math.exp(-(((Math.abs(d) - 1.7 * wide) / (0.6 * wide)) ** 2)));
      up += h * wild;
      z += leans * h * wild * 0.55;
    }
    y += up;
  }
  // Tucked down behind the foot board.
  const foot = smooth(FAR + 7, FAR, v);
  y -= 9 * foot * foot;
  // Over the side: round the edge of the mattress, then down; the cloth that is too much there hangs in folds.
  const s = Math.abs(u) - EDGE;
  if (s > 0) {
    const [r, side] = [3.6, Math.sign(u)];
    const a = Math.min(Math.PI / 2, s / r), down = Math.max(0, s - (r * Math.PI) / 2);
    const thick = y * (1 - 0.35 * smooth(0, 6, down));
    const wave = u > 0 ? (0.5 + 0.5 * Math.sin(v * 0.42 + 1.4 * Math.sin(v * 0.13) + 0.8)) * smooth(0, 13, down) * 2.6 : 0;
    const room = u > 0 ? 9 : 0.6;
    x = side * (EDGE + Math.min(room, r * Math.sin(a) + thick * Math.sin(a) + wave)) + wx * (1 - smooth(0, 4, s));
    y = r * (Math.cos(a) - 1) + thick * Math.cos(a) - down;
  }
  return [x, y, z];
}

const COLOURS = /* glsl */ `
${CREASE_OWN}
uniform vec3 uBeamAt, uBeamTo; uniform vec4 uBeam;   // the flashlight on it: its colour; w: how far the light is let through
${STITCH_GLSL}
/** Under 0: on the star. How far to its edge, cm, about; along: how far along that edge. */
float starry(vec2 p, float big, out float along) {
  float a = atan(p.x, p.y), part = 1.2566371;
  a = abs(mod(a + 0.5 * part, part) - 0.5 * part);
  vec2 q = length(p) * vec2(sin(a), cos(a)), tip = vec2(0.0, big), in_ = 0.47 * big * vec2(0.5877853, 0.8090170), way = normalize(in_ - tip);
  along = dot(q - tip, way);
  return dot(q - tip, vec2(-way.y, way.x)) * 1.0;
}
float starAt(vec2 p, float turn) { float c = cos(turn), s = sin(turn), l; return starry(mat2(c, s, -s, c) * p, 6.1, l) + 0.05; }
`;
const PATCHES = /* glsl */ `
  float px = length(fwidth(at.cm)) * 0.7;
  vec2 q = at.cm / 18.0; ivec2 c = ivec2(floor(q)); vec2 f = (q - vec2(c)) * 18.0;
  int i_ = c.x & 3, j_ = (c.y + 1) & 3, k = (i_ + 2 * j_) & 3;
  vec3 h = rand(c, 31), g = rand(c, 47);
  vec3 cloth_ = k == 0 ? hex(0x7288ad) : k == 1 ? hex(0x8d9dbd) : k == 2 ? hex(0x7f8fb8) : hex(0x94a5b9);
  cloth_ = mix(vec3(dot(cloth_, vec3(0.3, 0.6, 0.1))), cloth_, 0.74); cloth_ *= 0.74 + 0.36 * h.x; cloth_ = mix(cloth_, cloth_.brg * 1.02, 0.10 * g.x);
  bool star = (i_ == 1 && j_ == 1) || (i_ == 2 && j_ == 2), pink = (i_ == 3 && j_ == 0) || (i_ == 0 && j_ == 3);
  // Old shirts and sheets: a chambray, a pinstripe, a check, dots, sprigs. What is printed has gone pale.
  int print_ = star || pink ? 0 : int(h.y * 5.99);
  vec3 ink = h.z > 0.45 ? hex(0xd9d8d6) : hex(0x46567f);
  float on = 0.0, sharp_ = max(px, 0.02);
  if (print_ == 1) { float t = abs(fract(f.x / 1.15) - 0.5) * 1.15; on = 0.8 * smoothstep(0.055 + sharp_, 0.055 - 0.2 * sharp_, t); }
  else if (print_ == 2) { vec2 t = abs(fract(f / 1.7) - 0.5) * 1.7; vec2 l = smoothstep(vec2(0.10 + sharp_), vec2(0.10 - 0.2 * sharp_), t); vec2 m = smoothstep(vec2(0.42 + sharp_), vec2(0.42 - 0.2 * sharp_), 0.85 - t); on = 0.42 * (l.x + l.y) + 0.20 * (m.x + m.y); }
  else if (print_ == 3) { vec2 t = f / 0.95; t.x += 0.5 * mod(floor(t.y), 2.0); on = 0.85 * smoothstep(0.12 + sharp_, 0.12 - 0.2 * sharp_, length(fract(t) - 0.5) * 0.95); }
  else if (print_ == 4) {
    vec2 t = f / 2.3; t.x += 0.5 * mod(floor(t.y), 2.0); vec3 r_ = rand(ivec2(floor(t)) + c * 9, 5); vec2 o = (fract(t) - 0.5) * 2.3; float a = r_.x * 6.28; o = mat2(cos(a), sin(a), -sin(a), cos(a)) * o;
    float stem = max(abs(o.x - 0.10 * sin(o.y * 3.0)) - 0.025, abs(o.y) - 0.55); vec2 l = vec2(abs(o.x) - 0.17, mod(o.y + 0.05 * sign(o.x), 0.34) - 0.17);
    float leaf_ = max(length(l * vec2(1.0, 1.7) + vec2(0.0, -0.6 * abs(o.x) + 0.1)) - 0.13, abs(o.y) - 0.5);
    on = 0.8 * smoothstep(sharp_, -0.2 * sharp_, min(stem, leaf_)); }
  else if (print_ == 5) { float t = f.x + f.y * 0.0, u_ = abs(fract(t / 3.0) - 0.5) * 3.0; on = 0.55 * smoothstep(0.34 + sharp_, 0.34 - 0.2 * sharp_, u_) + 0.6 * smoothstep(0.05 + sharp_, 0.05 - 0.2 * sharp_, abs(u_ - 0.62)); }
  float gone = 0.55 + 0.75 * at.cloud.r - 0.35 * at.fine.b;
  vec3 colour = mix(cloth_, mix(cloth_, ink, 0.62), clamp(on * gone, 0.0, 1.0));
  // One thread white, one blue.
  if (print_ == 0 || print_ == 5) colour *= 0.93 + 0.17 * at.form.a;
  vec2 e2 = min(f, 18.0 - f); bool side_ = e2.x < e2.y; float e = min(e2.x, e2.y), run = side_ ? at.cm.y : at.cm.x;
  vec2 across_ = side_ ? vec2(f.x < 9.0 ? 1.0 : -1.0, 0.0) : vec2(0.0, f.y < 9.0 ? 1.0 : -1.0), along_ = side_ ? vec2(0.0, 1.0) : vec2(1.0, 0.0);
  vec4 fold_ = texture(uCrumple, at.cm / 48.0);
  float thread = 0.0;
  if (star || pink) {
    vec2 p = f - 9.0 + 0.5 * (h.xy - 0.5); float turn = 0.5 * (h.z - 0.5), l_, cs = cos(turn), sn = sin(turn);
    float d = starry(mat2(cs, sn, -sn, cs) * p, 6.1, l_) + 0.05;
    vec3 felt = (star ? hex(0xbfa564) : hex(0xb58a94)) * (0.86 + 0.22 * at.cloud.g) * (0.92 + 0.12 * at.form.a);
    float is = smoothstep(max(px, 0.02), -max(px, 0.02), d);
    colour = mix(colour * (1.0 - 0.42 * smoothstep(0.35, 0.0, d)), felt, is);
    if (px < 0.12 && abs(d) < 0.9) {
      // Its edge is turned under and stands up.
      vec2 slope = vec2(starAt(p + vec2(0.05, 0.0), turn) - d, starAt(p + vec2(0.0, 0.05), turn) - d) / 0.05;
      tilt += slope * (0.55 * exp(-pow((d + 0.02) / 0.09, 2.0)) - 0.30 * exp(-pow((d + 0.42) / 0.16, 2.0)));
      float n = l_ / 0.62, bit = abs(fract(n) - 0.5) * 0.62;
      thread = smoothstep(0.035 + 0.6 * px, 0.035 - 0.4 * px, bit) * smoothstep(0.10, 0.06, d) * smoothstep(-0.42, -0.36, d) * 0.9;
      s.deep *= 1.0 - 0.45 * smoothstep(0.14, 0.0, abs(d - 0.05));
    }
  }
  // The seam: two edges that go down into each other, pale on their crest where years of washing rubbed them.
  if (e < 2.6) {
  float ditch = smoothstep(0.11, 0.015, e), crest = exp(-pow((e - 0.22) / 0.13, 2.0));
  colour *= 1.0 - 0.50 * smoothstep(0.13 + px, 0.0, e);
  colour = mix(colour, colour * 1.22 + 0.02, crest * (0.35 + 0.5 * at.fine.r));
  float quilted = e - 1.05 - 0.07 * sin(run * 0.9 + h.x * 6.0);
  float line_ = stitch(run + h.y * 3.0, quilted, 0.46, 0.030, px);
  thread = max(thread, line_ * step(1.5, max(e2.x, e2.y)));
  float dip = exp(-pow(quilted / 0.16, 2.0));
  tilt -= across_ * (0.95 * exp(-pow(e / 0.16, 2.0)) - 0.55 * (quilted / 0.16) * dip * -1.0 * 0.9);
  // The cloth between the stitches is bunched: small folds from seam to seam.
  float bunch = exp(-pow((e - 0.62) / 0.55, 2.0));
  float w1 = run * 5.2 + 2.6 * sin(run * 0.83 + h.x * 9.0) + 0.9 * e, w2 = run * 8.7 + 2.0 * sin(run * 1.7 + h.y * 9.0);
  tilt -= along_ * bunch * (0.34 * cos(w1) * (0.5 + at.fine.g) + 0.18 * cos(w2));
  s.deep *= (1.0 - 0.45 * ditch) * (1.0 - 0.22 * dip);
  }
  s.deep *= mix(1.0, fold_.b, 0.8);
  tilt += (fold_.rg * 2.0 - 1.0) * 0.62;
  colour *= 1.0 + 0.12 * (fold_.a - 0.25);
  // Tea, some winter; washed since.
  float spill = length((at.cm - vec2(-25.0, 11.5)) * vec2(1.0, 1.15)) - 4.2 - 0.9 * (at.cloud.b - 0.5) - 0.5 * (at.fine.r - 0.5);
  colour *= mix(vec3(1.0), vec3(0.95, 0.90, 0.80), 0.40 * smoothstep(0.5, -0.4, spill) * (0.5 + at.fine.b) + 0.5 * exp(-pow(spill / 0.22, 2.0)));
  // Lint and a hair or two, as on every bed.
  if (px < 0.035) for (int n_ = 0; n_ < 2; n_++) {
    float wide_ = n_ == 0 ? 2.7 : 7.3; vec2 m_ = at.cm / wide_ + float(n_) * 0.37; vec3 r_ = rand(ivec2(floor(m_)), 71 + n_); if (r_.z > (n_ == 0 ? 0.42 : 0.30)) continue;
    vec2 o = (fract(m_) - 0.5) * wide_ - (r_.xy - 0.5) * wide_ * 0.4; float w_ = r_.x * 43.0, cs = cos(w_), sn = sin(w_); o = mat2(cs, sn, -sn, cs) * o;
    float half_ = n_ == 0 ? 0.14 + 0.35 * r_.y : 1.6, bow = o.y - (n_ == 0 ? 0.6 : 0.16) * o.x * o.x * (r_.y - 0.3) - 0.05 * sin(o.x * (4.0 + 5.0 * r_.y));
    float fine_ = n_ == 0 ? 0.011 : 0.006;
    float is = smoothstep(fine_ + 0.7 * px, max(0.0, fine_ - 0.5 * px), abs(bow)) * step(abs(o.x), half_) * min(1.0, 2.0 * fine_ / px);
    colour = mix(colour, n_ == 0 ? (r_.y > 0.5 ? hex(0xd6d2cc) : hex(0x5b5560)) : hex(0x6d5a4a), 0.75 * is);
  }
  colour = mix(colour, hex(0xe0d8c8) * (0.85 + 0.2 * at.fine.g), thread);
  s.tint = colour * tint.rgb * (0.90 + 0.2 * at.cloud.g) * 1.08;
  s.fuzz = 0.22 * colour;
  if (uBeam.w > 0.5) {
    vec3 d = at.p - uBeamAt; float far = length(d); d /= far;
    float in_ = smoothstep(0.80, 0.94, dot(d, uBeamTo)) * (0.65 + 0.35 * smoothstep(0.965, 0.985, dot(d, uBeamTo)));
    s.glow += s.tint * uBeam.rgb * in_ * max(0.0, 0.25 - dot(d, flat_)) / max(far * far, 6.0);
  }`;

const LINING = /* glsl */ `
  float px = length(fwidth(at.cm)) * 0.7;
  float t = mod(at.cm.x, 24.0), thin = max(0.03, px);
  vec3 c = hex(0xb9b2ba);
  c = mix(c, hex(0x959aae), smoothstep(-thin, thin, t - 4.0) * smoothstep(thin, -thin, t - 10.0) * (0.9 - 0.25 * step(0.5, fract(t * 1.6)) ));
  c = mix(c, hex(0x9a7580), smoothstep(-thin, thin, t - 14.0) * smoothstep(thin, -thin, t - 16.0));
  // The binding along its edge: a strip of blue, turned over and sewn down.
  float edge_ = at.cm.y - 1.9 - 0.06 * sin(at.cm.x * 0.7);
  c = mix(c, hex(0x8292b6) * (0.92 + 0.16 * at.form.a), smoothstep(0.02 + px, 0.0, edge_));
  float thread = stitch(at.cm.x, edge_ + 0.16, 0.34, 0.032, px);
  c *= 1.0 - 0.35 * smoothstep(0.10, 0.0, abs(edge_ - 0.03));
  tilt.y += 0.7 * exp(-pow((edge_ - 0.02) / 0.08, 2.0)) ;
  float w1 = at.cm.x * 6.3 + 2.4 * sin(at.cm.x * 0.71);
  tilt.x -= 0.30 * cos(w1) * (0.4 + at.fine.g) * exp(-pow((edge_ + 0.4) / 0.9, 2.0));
  // What was quilted on the other side shows here as rows of stitches.
  vec2 q = abs(vec2(mod(at.cm.x + 9.0, 18.0) - 9.0, mod(at.cm.y + 4.0, 18.0) - 9.0));
  for (int i = 0; i < 2; i++) { float off = q[i] - 1.05; thread = max(thread, 0.8 * stitch(at.cm[1 - i], off, 0.46, 0.028, px)); s.deep *= 1.0 - 0.25 * exp(-pow(off / 0.2, 2.0)); }
  s.tint = mix(c, hex(0xe4ddd0), thread) * tint.rgb * (0.9 + 0.2 * at.cloud.g) * 1.05;
  s.fuzz = 0.2 * c;
  ${CREASED(0.75)}`;

export function createDuvet(kit) {
  const { dense } = kit.level;
  const [fine, wide] = dense === 1 ? [1.12, 1.9] : dense > 0.5 ? [1.4, 2.6] : [3.2, 5.4];
  // Finer at the seams, and where one looks.
  const near = (v, k) => { const d = Math.abs(v - PATCH * Math.round(v / PATCH)); return mix(0.42, 1, smooth(0.2, 3, d)) * k; };
  const us = [...line(-EDGE - 6, -EDGE, () => wide * 0.6), ...line(-EDGE, EDGE, (u) => near(u, fine)).slice(1), ...line(EDGE, EDGE + 24, () => wide * 0.7).slice(1)];
  const vs = line(FAR, NEAR, (v) => near(v, mix(fine, wide * 0.75, smooth(-24, -50, v))));
  const rest = [];
  const geometry = skin(us, vs, (u, v) => { const p = lies(u, v); rest.push(p); return p; });
  const uniforms = { ...creases(kit), uBeamAt: { value: new THREE.Vector3() }, uBeamTo: { value: new THREE.Vector3(1, 0, 0) }, uBeam: { value: new THREE.Vector4() } };
  const cloth = kit.make('cotton', { scale: 0.46, colour: '#8291b4', tint: [0.2, 0.26, 0.42], fuzz: 0.2, soft: 0.22, bump: 0.8, own: COLOURS, surface: PATCHES, uniforms });
  const long = NEAR - FAR;
  kit.put(geometry, cloth, { name: 'duvet', still: { shape: new THREE.BoxGeometry(92, 1.6, long).translate(0, -1.1, (NEAR + FAR) / 2) } });

  // ─── Its upper end, turned back: the lining shows ───
  const turned = fold(kit, uniforms, fine);

  /** How high the cloth stands at a spot when nothing is on it. */
  const heightAt = (x, z) => lies(x, z)[1];
  /**
   * What lies on it presses the fill out from under itself. presses: [{ x, z, turn, half: [w, d], round, reach, much }] or { x, z, outline(angle) → cm, reach }.
   */
  // Between points that are far apart the cloth would come up through what lies on it.
  const sunk = dense > 0.5 ? -0.06 : -0.4;
  function press(presses) {
    const { position } = geometry.attributes;
    rest.forEach(([x, y, z], i) => {
      let high = y;
      for (const one of presses) {
        const [dx, dz] = [x - one.x, z - one.z];
        if (Math.abs(dx) > 26 || Math.abs(dz) > 26 || Math.abs(x) > EDGE) continue;
        let d;
        if (one.outline) d = Math.hypot(dx, dz) - one.outline(Math.atan2(dx, dz));
        else {
          const [c, s] = [Math.cos(one.turn), Math.sin(one.turn)];
          const [a, b] = [Math.abs(dx * c - dz * s) - one.half[0] + one.round, Math.abs(dx * s + dz * c) - one.half[1] + one.round];
          d = Math.hypot(Math.max(0, a), Math.max(0, b)) + Math.min(0, Math.max(a, b)) - one.round;
        }
        if (d > one.reach) continue;
        const t = clamp(d / one.reach);
        const k = Math.sin((t * Math.PI) / 2) ** (one.steep ?? 1.25);
        high = mix(Math.min(high, sunk), high, k);
        // The cloth is drawn to what is heavy: folds go out from it like rays.
        if (one.rays && d > 0) {
          const a = Math.atan2(dx, dz);
          high += one.rays * Math.sin(a * 11 + 1.6 * Math.sin(a * 3 + 1) + 0.12 * d) * t * (1 - t) * (1 - t) * 5.5;
        }
      }
      position.setY(i, high);
    });
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  return { press, heightAt, turned, cloth, uniforms };
}

/** Rolled back over itself across the bed: from its bound edge at z = 18.6 over the top to z = 37, and round under itself. */
function fold(kit, shared, fine) {
  const us = line(-43.9, 63, () => fine * 0.9);
  // It was thrown back this morning: long soft folds run askew over it, two of them pinched where a hand held it.
  const askew = (x, z) => { const t = (x * 0.80 + z * 1.0) * 0.40 + 1.7 * lumps(x, z, 19, 25); return 1.25 * Math.max(0, Math.sin(t)) ** 1.6 * smooth(-0.35, 0.5, lumps(x, z, 24, 26)); };
  const high = (x, z) => 3.0 + askew(x, z) + 1.0 * lumps(x, z, 13, 21) + 0.40 * lumps(x, z, 5, 22) + 0.9 * Math.abs(Math.sin((x * Math.PI) / PATCH)) ** 0.5;
  /** Along the cloth, from its edge: [z, y as a share of how high it is, + cm]. */
  const path = [[0, 19.4, 0.05], [0.8, 18.7, 0.22], [1.8, 18.75, 0.52], [2.8, 19.4, 0.78], [4.2, 20.7, 0.93]];
  for (let z = 22; z <= 32; z += 1.0) path.push([z - 16.4, z, 0.97 + 0.05 * Math.sin((z - 22) * 0.6)]);
  for (let a = 0.15; a <= Math.PI; a += 0.32) path.push([16 + a * 2.4, 33.3 + 3.0 * Math.sin(a), 0.5 + 0.48 * Math.cos(a)]);
  path.push([25, 31, 0]);
  const at = (u, _v, i, j) => {
    const [, z0, k] = path[j];
    const s = Math.max(0, Math.abs(u) - EDGE), side = Math.sign(u), r = 4;
    const z = z0 + 0.8 * lumps(u, 3, 14, 23) + 0.3 * lumps(u, z0, 6, 24) - 1.1 * smooth(8, 30, u) * smooth(24, 18, z0);
    const y = 0.15 + high(u, z0) * k + 0.14 * Math.sin(u * 0.9 + 1.5 * Math.sin(u * 0.31)) * smooth(0.1, 0.8, k) * smooth(28, 20, z0);
    if (!s) return [u, y, z];
    const a = Math.min(Math.PI / 2, s / r), down = Math.max(0, s - (r * Math.PI) / 2);
    const wave = 0.8 * Math.sin(z * 0.5 + down * 0.1) * smooth(0, 9, down);
    return [side * (EDGE + Math.min(u > 0 ? 12 : 1.4, (r + y) * Math.sin(a) + wave)), r * (Math.cos(a) - 1) + y * Math.cos(a) - down, z];
  };
  const geometry = skin(us, path.map(([v]) => v), at);
  const cloth = kit.make('cotton', { scale: 0.62, colour: '#c6bdc8', tint: [0.5, 0.45, 0.52], fuzz: 0.2, soft: 0.22, bump: 0.8, own: CREASE_OWN + STITCH_GLSL, surface: LINING, uniforms: { uCrumple: shared.uCrumple } });
  return kit.put(geometry, cloth, { name: 'turned-back', still: { shape: new THREE.BoxGeometry(92, 2.4, 18).translate(0, 1.1, 28) } });
}
