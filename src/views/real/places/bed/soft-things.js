import * as THREE from 'three';
import { folds, merge, pipe, sheet } from '../../world/shapes.js';
import { chance, fibres } from '../../world/soft.js';
import { CREASED, CREASE_OWN, STITCH_GLSL, clamp, creases, cushion, lumps, skin, smooth } from './cloth.js';

/** The blanket and the small pillow, as things of the shared game: their origins are those of src/objects/bed.js and pillow.js. */

/** Its checks: 11 cm, as in the 3D; warp and weft each have their own stripes, and where they cross both show, thread by thread. */
export const PLAID = {
  own: `${CREASE_OWN}
    vec3 stripe(float t, float px) {
      t = mod(t, 11.0); float w = max(0.04, px);
      vec3 c = mix(hex(0x34595a), hex(0x6b9a8d), smoothstep(4.7 - w, 4.7 + w, t) * smoothstep(11.0 - 0.02, 11.0 - 0.02 - w, t));
      c = mix(c, hex(0x4e8079), smoothstep(8.6 - w, 8.6 + w, t) * smoothstep(9.6 + w, 9.6 - w, t));
      return mix(c, hex(0xd2bc84), smoothstep(7.2 - w, 7.2 + w, t) * smoothstep(7.75 + w, 7.75 - w, t));
    }`,
  surface: `
    float px = length(fwidth(at.cm)) * 0.7;
    // A twill: over two, under two, one thread further in each row.
    float n = 6.5; vec2 t_ = at.cm * n; float way = fract((floor(t_.x) + floor(t_.y)) * 0.25);
    float over = mix(step(0.45, way), 0.5, smoothstep(0.03, 0.10, px));
    vec3 c = mix(stripe(at.cm.x + 1.5, px), stripe(at.cm.y + 4.0, px), over);
    float rib = sin((at.cm.x + at.cm.y) * n * 1.5708); float near = smoothstep(0.12, 0.04, px);
    vec2 f = abs(fract(t_) - 0.5) * 2.0; float yarn = 1.0 - 0.4 * pow(max(f.x, f.y), 3.0) * near;
    s.tint = c * (0.80 + 0.22 * at.cloud.g + 0.16 * (at.fine.r - 0.4)) * yarn * (1.0 + 0.07 * rib * near);
    s.deep *= mix(1.0, yarn, 0.7); s.fuzz = 0.75 * c;
    tilt += vec2(0.13, 0.13) * cos((at.cm.x + at.cm.y) * n * 1.5708) * near;`,
};
const woollen = (kit, more = {}) => kit.make('wool', { tile: 'cotton', scale: 1.7, bump: 0.7, colour: '#5b8a80', fuzz: 0.75, soft: 0.5, own: PLAID.own, uniforms: creases(kit), ...more, surface: PLAID.surface + (more.surface ?? CREASED(0.45)) });
const NAP = [0.42, 0.0042, 0.36, 0.1];

export function blanket(kit) {
  const { dense } = kit.level;
  const object = kit.group();
  const folded = kit.group(object);
  const f = folds({ run: 6.1, layers: 5, gap: 1.03 });
  const wide = 10.9;
  const off = [[0, 0], [0.18, 0.12], [-0.22, -0.06], [0.1, 0.16], [-0.05, 0.02]];
  const at = (u, v) => {
    const [x, y, z] = f.at(u, v);
    const k = clamp(y / 1.03 - 0.0, 0, 4), i = Math.min(3, Math.floor(k)), t = k - i;
    const [ox, oz] = [0, 1].map((a) => off[i][a] + (off[i + 1][a] - off[i][a]) * t);
    // Each layer lies on the one under it, softer to its edges, and none is flat.
    const edge = Math.abs(u / (wide / 2)) ** 5, lift = k / 4;
    const y1 = y + 0.36 * lift * lumps(u, z, 4.2, 41) + 0.13 * lumps(u + k * 7, z, 2.1, 42) * (0.3 + 0.7 * lift) - 0.36 * edge * lift - 0.25 * lift * (z / 3.6) ** 4;
    return [x + ox + 0.10 * lumps(v, k * 3, 5, 43), y1, z + oz + 0.14 * lumps(u, k * 5, 3.1, 44)];
  };
  const n = (v) => Math.max(8, Math.round(v * Math.sqrt(dense)));
  const cloth = sheet([wide, f.long], [n(26), n(112)], 0.86, at, { hem: dense === 1 ? 5 : 3 });
  const wool = woollen(kit);
  const place = { parent: folded, at: [0, -2.75 + 0.45, 0] };
  kit.put(cloth, wool, { ...place, name: 'blanket' });
  // Its end has a fringe: threads that were knotted two by two.
  const [random, threads] = [chance(41), []];
  const end = f.long / 2;
  for (let u = -wide / 2 + 0.25; u < wide / 2 - 0.1; u += 0.36) {
    const [x, y, z] = at(u, end - 0.05);
    const [a, b, l] = [0.35 * (random() - 0.5), 0.3 * random(), 0.9 + 0.5 * random()];
    threads.push([pipe([[x, y + 0.1, z - 0.2], [x + a * 0.3, y + 0.05, z + 0.32 + b * 0.5], [x + a * 0.8, y - 0.45 * l, z + 0.62 + b * 0.6], [x + a * 1.5, y - 1.15 * l, z + 0.55 + b]], (t) => 0.105 - 0.045 * Math.abs(t - 0.35) + 0.05 * Math.exp(-(((t - 0.38) / 0.07) ** 2)), { sides: 5, steps: 9 }), {}]);
  }
  kit.put(merge(threads), kit.make('wool', { tile: 'cotton', colour: '#c3b183', scale: 1.2, fuzz: 0.6 }), place);
  const nap = woollen(kit, { fibre: NAP, surface: '' });
  const [x0, z0] = [wide / 2 - 0.5, 3.0];
  fibres(kit, cloth, nap, { per: 17, lean: 1.2, vary: 0.7, pieces: 3, keep: (p) => (p.y > 4.2 || Math.abs(p.x) > x0 || Math.abs(p.z) > z0 ? 1 : 0), ...place });
  return {
    object, folded, wool, nap,
    set(change) { wool.set(change); nap.set(change); },
  };
}

/** Ticking: cream with blue stripes, 3 cm apart as in the 3D; a cord sewn into its seam. */
export function pillow(kit) {
  const { dense } = kit.level;
  const object = kit.group();
  const all = kit.group(object);
  const cloth = kit.make('cotton', {
    scale: 0.7, colour: '#d6cab1', soft: 0.3, fuzz: 0.25, own: CREASE_OWN, uniforms: creases(kit), age: [0, 0.02, 0.35, 0.3],
    surface: `
      float px = length(fwidth(at.cm)) * 0.7, w_ = max(0.02, px);
      float t = abs(mod(at.cm.x + 1.4, 2.8) - 1.4);
      float on = 0.85 * smoothstep(0.26 + w_, 0.26 - w_ * 0.3, t) + 0.7 * smoothstep(0.045 + w_, 0.045 - w_ * 0.3, abs(t - 0.44));
      float twill = 0.5 + 0.5 * sin((at.cm.x + at.cm.y) * 62.0) * smoothstep(0.05, 0.02, px);
      s.tint = mix(s.tint, hex(0x7486a3) * tint.rgb * (0.9 + 0.2 * at.cloud.r), clamp(on, 0.0, 1.0) * (0.72 + 0.28 * twill) * (0.8 + 0.3 * at.fine.g));
      // What nights leave, and the wash does not take.
      float spot = length((at.cm - vec2(2.6, 1.8)) * vec2(1.0, 1.35)) - 1.7 - 1.3 * (at.cloud.b - 0.5) - 0.8 * (at.fine.r - 0.5);
      s.tint *= mix(vec3(1.0), vec3(0.88, 0.76, 0.55), 0.45 * smoothstep(0.7, -0.6, spot) + 0.35 * exp(-pow(spot / 0.18, 2.0)));
      ${CREASED(0.85, 34)}`,
  });
  const cord = kit.make('cotton', { colour: '#93a0b3', scale: 0.5, fuzz: 0.3, surface: 'float ply = sin((at.cm.x * 3.2 + at.cm.y * 1.4) * 6.2832); s.tint *= 0.86 + 0.14 * ply; tilt += vec2(0.25, 0.12) * ply;' });
  const cells = [40, 36].map((n) => Math.round(n * Math.sqrt(dense)));
  const shapes = [0, 0.86].map((sat) => {
    const { both, rim } = cushion([7.35, 6.45], [2.6, 2.42], { cells, sat, seed: 5, creases: 0.85, sit: 0.62 });
    const part = kit.group(all);
    kit.put(merge(both.map((one) => [one, {}])), cloth, { parent: part, name: sat ? 'pillow-sat' : 'pillow' });
    kit.put(pipe(rim.filter((_, i) => i % 2 === 0), 0.14, { sides: 7, steps: Math.round(190 * Math.sqrt(dense)), closed: true }), cord, { parent: part, casts: false });
    return part;
  });
  return {
    object, cloth,
    /** weight: he sits on it; up: it stands on its long edge, the side he sits on forward (src/objects/pillow.js). */
    show({ weight = 0, up = 0 }) {
      shapes[0].visible = !(shapes[1].visible = weight > 0.5 && !up);
      all.rotation.x = up ? Math.PI / 2 : 0;
      all.position.y = up ? 6.5 - 2.5 : 0;
    },
  };
}
