import * as THREE from 'three';
import { pass } from './gpu.js';
import { SHAPE_GLSL } from './light.glsl.js';
import { TRACE_GLSL } from './trace.js';

/**
 * Light that has been thrown back, and light that casts no shadow map (docs/REALROOM.md part 4.2): for each source by itself, on a grid of points through the
 * room, what comes to a point from all round (four numbers for each colour: how much, and from where). It is worked out once with rays, some layers a frame.
 * To switch a lamp is to add up again, with other strengths: no ray is sent.
 */

const SOURCE_GLSL = /* glsl */ `
uniform int uKind;           // 1 to 3 as in lampShape, 4 the sun, 5 a flat thing that shines: the window's opening, the gap of the door
uniform vec3 uAt, uAxis, uAcross, uUp;
uniform float uWide;
uniform vec3 uStrength;
uniform float uSky;          // 1: the flat thing is the opening of the window, and shows the sky
/** Up, the sky; under the horizon, the houses and the street, which give back a quarter. 1: the brightest of the sky. */
float skyOf(vec3 way) { return way.y > 0.02 ? mix(1.0, 0.55, smoothstep(0.0, 0.8, way.y)) : 0.22; }
/** One point of the source as p has it: how much light a white surface gets that faces it, and the way and how far. */
vec3 fromSource(vec3 p, vec2 r, out vec3 way, out float far) {
  if (uKind == 4) { way = uAxis; far = 1e4; return uStrength; }
  if (uKind == 5) {
    vec3 q = uAt + uAcross * (r.x * 2.0 - 1.0) + uUp * (r.y * 2.0 - 1.0);
    vec3 d = q - p;
    far = length(d); way = d / far;
    float face = max(0.0, dot(-way, uAxis));
    float area = 4.0 * length(uAcross) * length(uUp);
    float much = face * area / (3.14159265 * max(far * far, area * 0.08));
    return uStrength * much * (uSky > 0.5 ? skyOf(way) : 1.0);
  }
  float a = r.x * 6.2831853, z = r.y * 2.0 - 1.0;
  vec3 d = uAt + uWide * vec3(sqrt(1.0 - z * z) * vec2(cos(a), sin(a)), z).xzy - p;
  far = length(d); way = d / far;
  return uStrength * lampShape(uKind, uAxis, -way) / max(far * far, 9.0);
}
`;

const GATHER = /* glsl */ `
layout(location = 0) out vec4 oR;
layout(location = 1) out vec4 oG;
layout(location = 2) out vec4 oB;
${SHAPE_GLSL}
${TRACE_GLSL}
${SOURCE_GLSL}
uniform highp sampler3D uOldR, uOldG, uOldB;
uniform vec3 uOldFrom, uOldSize;
uniform vec3 uFrom, uSize;
uniform vec3 uCount;
uniform int uRays, uPatches, uShots; // at most 40 and 16 of the last two
uniform float uLayer, uTurn, uShare, uStraight, uAgain; // uStraight: 1 the light of the source itself, 0 what is thrown back
uint state;
float next() { state = state * 747796405u + 2891336453u; uint w = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u; return float((w >> 22u) ^ w) / 4294967296.0; }
vec3 old(vec3 p, vec3 n) {
  vec3 q = (p - uOldFrom) / uOldSize;
  vec4 r = textureLod(uOldR, q, 0.0), g = textureLod(uOldG, q, 0.0), b = textureLod(uOldB, q, 0.0);
  return max(vec3(0.0), vec3(r.x + dot(r.yzw, n), g.x + dot(g.yzw, n), b.x + dot(b.yzw, n)));
}
void main() {
  vec3 cell = vec3(gl_FragCoord.xy - 0.5, uLayer);
  vec3 p = uFrom + uSize * (cell + 0.5) / uCount;
  state = uint(cell.x) * 1973u + uint(cell.y) * 9277u + uint(cell.z) * 26699u + uint(uTurn) * 31357u + 7u;
  next(); next();
  Hit hit;
  // A point inside a thing goes out of it by the shortest way.
  float least = 1e9; vec3 leave = vec3(0.0); int backs = 0;
  for (int i = 0; i < 14; i++) {
    float z = 1.0 - (2.0 * float(i) + 1.0) / 14.0, a = float(i) * 2.39996;
    vec3 way = vec3(sqrt(1.0 - z * z) * vec2(cos(a), sin(a)), z);
    if (trace(p, way, 400.0, false, hit) && hit.back) { backs++; if (hit.far < least) { least = hit.far; leave = way; } }
  }
  if (backs > 3) p += leave * (least + 0.3);
  vec3 sum0 = vec3(0.0), sumX = vec3(0.0), sumY = vec3(0.0), sumZ = vec3(0.0);
  float turn = next() * 6.2831853, lift = next();
  for (int i = 0; i < uRays && uStraight < 0.5; i++) {
    float z = 1.0 - 2.0 * (float(i) + lift) / float(uRays), a = float(i) * 2.39996 + turn;
    vec3 way = vec3(sqrt(max(0.0, 1.0 - z * z)) * vec2(cos(a), sin(a)), z);
    if (!trace(p, way, 900.0, false, hit) || hit.back) continue;
    vec3 q = p + way * hit.far + hit.n * 0.05;
    vec3 to; float far;
    if (uKind == 4) {
      vec3 back = hit.tint * uAgain * old(q, hit.n) / float(uRays);
      sum0 += back; sumX += back * way.x; sumY += back * way.y; sumZ += back * way.z;
      continue;
    }
    vec3 light = fromSource(q, vec2(next(), next()), to, far);
    float nl = dot(hit.n, to);
    Hit other;
    if (nl <= 0.0 || trace(q, to, far - 0.1, true, other)) light = vec3(0.0);
    vec3 back = hit.tint * (light * max(nl, 0.0) + uAgain * old(q, hit.n)) / float(uRays);
    sum0 += back; sumX += back * way.x; sumY += back * way.y; sumZ += back * way.z;
  }
  if (uKind == 4) {
    // The sun makes a few small bright patches, which rays into the blue would miss: so they are looked up from the window, and each lights what is round it.
    float turn2 = next();
    for (int i = 0; i < uPatches; i++) {
      vec2 r = vec2(fract((float(i) + 0.5) / float(uPatches)), fract(float(i) * 0.61803 + turn2));
      vec3 from = uAt + uAcross * (r.x * 2.0 - 1.0) + uUp * (r.y * 2.0 - 1.0) + uAxis * 40.0;
      if (!trace(from, -uAxis, 900.0, false, hit) || hit.back) continue;
      vec3 q = from - uAxis * hit.far + hit.n * 0.1, d = q - p;
      float far = length(d); vec3 way = d / far;
      float face = -dot(way, hit.n);
      Hit other;
      if (face <= 0.0 || trace(p, way, far - 0.2, true, other)) continue;
      float area = 4.0 * length(cross(uAcross, uUp)) * abs(dot(normalize(cross(uAcross, uUp)), uAxis)) / float(uPatches);
      vec3 back = hit.tint * uStrength * face * area / (4.0 * 3.14159265 * max(far * far, area * 0.5));
      sum0 += back; sumX += back * way.x; sumY += back * way.y; sumZ += back * way.z;
    }
  }
  if (uStraight > 0.5) {
    for (int i = 0; i < uShots; i++) {
      vec3 to; float far;
      vec2 r = vec2((float(i) + next()) / float(uShots), fract(float(i) * 0.61803 + next() * 0.2));
      vec3 light = fromSource(p, r, to, far) * 0.25 / float(uShots);
      Hit other;
      if (trace(p, to, far - 0.1, true, other)) continue;
      sum0 += light; sumX += light * to.x; sumY += light * to.y; sumZ += light * to.z;
    }
  }
  oR = uShare * vec4(sum0.r, sumX.r, sumY.r, sumZ.r);
  oG = uShare * vec4(sum0.g, sumX.g, sumY.g, sumZ.g);
  oB = uShare * vec4(sum0.b, sumX.b, sumY.b, sumZ.b);
}`;

/**
 * The simple light (`bounce` off): no ray is sent. What a source throws on what is before it is one bright patch, and the rest of it is in the whole room, a little
 * more on its side; its own light goes through things.
 */
const PLAIN = /* glsl */ `
layout(location = 0) out vec4 oR;
layout(location = 1) out vec4 oG;
layout(location = 2) out vec4 oB;
${SHAPE_GLSL}
${SOURCE_GLSL}
uniform vec3 uFrom, uSize, uCount;
uniform float uLayer, uStraight;
void main() {
  vec3 p = uFrom + uSize * (vec3(gl_FragCoord.xy - 0.5, uLayer) + 0.5) / uCount;
  vec3 sum0 = vec3(0.0), sumX = vec3(0.0), sumY = vec3(0.0), sumZ = vec3(0.0);
  if (uStraight > 0.5) {
    for (int i = 0; i < 4; i++) {
      vec3 to; float far;
      vec3 light = fromSource(p, vec2(i & 1, i >> 1) * 0.5 + 0.25, to, far) * 0.0625;
      sum0 += light; sumX += light * to.x; sumY += light * to.y; sumZ += light * to.z;
    }
  } else {
    // All that it sends out, and where the middle of what it falls on is.
    float area = 4.0 * length(uAcross) * length(uUp);
    vec3 all_ = uStrength * (uKind == 1 ? 12.0 : uKind == 2 ? 2.3 : uKind == 3 ? 5.0 : uKind == 4 ? area * max(0.0, uAxis.x * sign(uAxis.x)) : area);
    vec3 low = uFrom, on = uAt;
    if (uKind == 2) on = uAt + uAxis * 26.0;
    if (uKind == 4) on = uAt - uAxis * min(260.0, (uAt.y - low.y) / max(uAxis.y, 0.05));
    if (uKind == 5) on = vec3(uAt.xz + uAxis.xz * 90.0, low.y + 12.0).xzy;
    vec3 d = on - p;
    float far = max(length(d), 1.0);
    vec3 way = d / far;
    float wide = uKind == 2 ? 24.0 : 45.0;
    vec3 patch_ = uKind == 1 || uKind == 3 ? vec3(0.0) : all_ * vec3(0.80, 0.56, 0.38) * (0.35 + 0.65 * max(0.0, -way.y)) / (3.14159265 * (far * far + wide * wide)) * 0.25;
    float walls = 2.0 * (uSize.x * uSize.y + uSize.y * uSize.z + uSize.z * uSize.x);
    vec3 round_ = all_ * vec3(0.72, 0.58, 0.50) / walls;
    vec3 back = patch_ + round_ * 0.35;
    sum0 = patch_ + round_;
    sumX = back * way.x; sumY = back * way.y; sumZ = back * way.z;
  }
  oR = vec4(sum0.r, sumX.r, sumY.r, sumZ.r);
  oG = vec4(sum0.g, sumX.g, sumY.g, sumZ.g);
  oB = vec4(sum0.b, sumX.b, sumY.b, sumZ.b);
}`;

/** Neighbours share a little of what they have, so that no point stands out: the rays are few. */
const EVEN = /* glsl */ `
layout(location = 0) out vec4 oR;
layout(location = 1) out vec4 oG;
layout(location = 2) out vec4 oB;
uniform highp sampler3D uR, uG, uB;
uniform float uLayer;
void main() {
  ivec3 c = ivec3(gl_FragCoord.xy, uLayer), most = textureSize(uR, 0) - 1;
  oR = oG = oB = vec4(0.0);
  float all = 0.0;
  for (int i = 0; i < 27; i++) {
    ivec3 d = ivec3(i % 3, (i / 3) % 3, i / 9) - 1, t = c + d;
    if (any(lessThan(t, ivec3(0))) || any(greaterThan(t, most))) continue;
    float k = exp2(-1.4 * float(dot(vec3(d), vec3(d))));
    oR += k * texelFetch(uR, t, 0); oG += k * texelFetch(uG, t, 0); oB += k * texelFetch(uB, t, 0); all += k;
  }
  oR /= all; oG /= all; oB /= all;
}`;
const ADD = /* glsl */ `
layout(location = 0) out vec4 oR;
layout(location = 1) out vec4 oG;
layout(location = 2) out vec4 oB;
uniform highp sampler3D uR, uG, uB;
uniform float uLayer;
uniform vec3 uTimes;
void main() {
  ivec3 c = ivec3(gl_FragCoord.xy, uLayer);
  oR = texelFetch(uR, c, 0) * uTimes.r; oG = texelFetch(uG, c, 0) * uTimes.g; oB = texelFetch(uB, c, 0) * uTimes.b;
}`;

const adds = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true };

/** Three volumes of half floats. */
function volume([w, h, d]) {
  const target = new THREE.WebGL3DRenderTarget(w, h, d, { count: 3, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  for (const t of target.textures) Object.assign(t, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, wrapR: THREE.ClampToEdgeWrapping });
  return target;
}
export const bytesOf = ([w, h, d]) => w * h * d * 3 * 8;

/**
 * One grid of points in a box (world space): { from, size, cell } → { count, sum: its target, bake(source, …), add(list) }.
 * `coarse`: the grid of the room, from which a fine one takes what was thrown back more than once.
 */
export function createVolume(gpu, { from, size, cell, rays = 64, turns = 2, bounces = 3, coarse = null, isPlain = false }) {
  const count = size.map((s) => Math.max(4, Math.round(s / cell)));
  const uniforms = Object.fromEntries(['uTree', 'uNodes', 'uKind', 'uAt', 'uAxis', 'uAcross', 'uUp', 'uWide', 'uStrength', 'uSky', 'uOldR', 'uOldG', 'uOldB', 'uOldFrom', 'uOldSize', 'uLayer', 'uTurn', 'uRays', 'uPatches', 'uShots', 'uShare', 'uStraight', 'uAgain'].map((name) => [name, { value: 0 }]));
  Object.assign(uniforms, { uFrom: { value: from }, uSize: { value: size }, uCount: { value: count } });
  const gather = isPlain ? pass(uniforms, PLAIN) : pass(uniforms, GATHER, adds);
  const added = pass({ uR: { value: null }, uG: { value: null }, uB: { value: null }, uLayer: { value: 0 }, uTimes: { value: [1, 1, 1] } }, ADD, adds);
  const even = pass({ uR: { value: null }, uG: { value: null }, uB: { value: null }, uLayer: { value: 0 } }, EVEN);
  const layers = new Map();
  const spare = coarse || isPlain ? null : [volume(count), volume(count)];
  const sum = volume(count);
  const { renderer } = gpu;
  const wipe = (target) => {
    renderer.setClearColor(0x000000, 0);
    for (let z = 0; z < count[2]; z++) {
      renderer.setRenderTarget(target, z);
      renderer.clear(true, false, false);
    }
  };
  wipe(sum);
  return {
    from, size, count, cell, sum, layers, passes: isPlain ? [gather, added] : [gather, added, even],
    bytes: () => bytesOf(count) * (layers.size + 1 + (spare ? 2 : 0)),
    /**
     * The layer of one source, a few layers at a time: a generator, one step a yield. source: { id, kind, at, axis, across, up, wide, strength, sky }; tree: of
     * trace.js. What it throws on things that throw it back is the layer `id`; with `straight` its own light is the layer `id:straight`, for a source that is no key.
     * quick: { rays, turns, patches, shots } in the place of those of the level: soon there, and a little uneven.
     */
    *bake(source, tree, { straight = false, slices = 4, quick = null } = {}) {
      if (isPlain) {
        const [id, target] = [straight ? `${source.id}:straight` : source.id, volume(count)];
        for (const [key, value] of Object.entries({ uKind: source.kind, uAt: source.window ?? source.at ?? [0, 0, 0], uAxis: source.axis ?? [0, 1, 0], uAcross: source.across ?? [0, 0, 0], uUp: source.up ?? [0, 0, 0], uWide: source.wide ?? 0, uStrength: source.strength, uSky: source.sky ? 1 : 0, uStraight: straight ? 1 : 0 })) uniforms[key].value = value;
        for (let z = 0; z < count[2]; z++) {
          uniforms.uLayer.value = z;
          gpu.draw(gather, target, z);
        }
        layers.get(id)?.dispose();
        layers.set(id, target);
        return void (yield);
      }
      const times = quick?.turns ?? turns;
      const set = (values) => Object.entries(values).forEach(([key, value]) => (uniforms[key].value = value));
      set({ uTree: tree.texture, uNodes: tree.nodes, uKind: source.kind, uAt: source.window ?? source.at ?? [0, 0, 0], uAxis: source.axis ?? [0, 1, 0], uAcross: source.across ?? [0, 0, 0], uUp: source.up ?? [0, 0, 0], uWide: source.wide ?? 0, uStrength: source.strength, uSky: source.sky ? 1 : 0, uShare: 1 / times, uRays: quick?.rays ?? rays, uPatches: quick?.patches ?? 40, uShots: quick?.shots ?? 16 });
      let previous = null;
      const rounds = coarse || straight ? 1 : bounces;
      const target = volume(count);
      // Whoever stops half way gives back what it was working in.
      try { for (let b = 0; b < rounds; b++) {
        const last = b === rounds - 1;
        const into = last ? target : spare[b % 2];
        const old = straight ? null : coarse ? coarse.layers.get(source.id) : previous;
        wipe(into);
        const [r, g, bl] = (old ?? sum).textures;
        const [oldFrom, oldSize] = coarse ? [coarse.from, coarse.size] : [from, size];
        for (let t = 0; t < times; t++) for (let z = 0; z < count[2]; z++) {
          // Anything else may have been drawn since the last step.
          set({ uOldR: r, uOldG: g, uOldB: bl, uOldFrom: oldFrom, uOldSize: oldSize, uAgain: old ? 1 : 0, uStraight: straight ? 1 : 0, uLayer: z, uTurn: t + b * 16 });
          gpu.draw(gather, into, z);
          if (z % slices === slices - 1) yield;
        }
        previous = into;
        yield;
      }
      const smooth = volume(count);
      target.textures.forEach((t, i) => (even.uniforms[['uR', 'uG', 'uB'][i]].value = t));
      for (let z = 0; z < count[2]; z++) {
        even.uniforms.uLayer.value = z;
        gpu.draw(even, smooth, z);
      }
      const id = straight ? `${source.id}:straight` : source.id;
      layers.get(id)?.dispose();
      layers.set(id, smooth);
      } finally { target.dispose(); }
    },
    /** The sum of all sources: list: [[id, [r, g, b]], …]. */
    add(list) {
      wipe(sum);
      for (const [id, times] of list) {
        const layer = layers.get(id);
        if (!layer || !times.some((v) => v > 1e-6)) continue;
        added.uniforms.uTimes.value = times;
        layer.textures.forEach((t, i) => (added.uniforms[['uR', 'uG', 'uB'][i]].value = t));
        for (let z = 0; z < count[2]; z++) {
          added.uniforms.uLayer.value = z;
          gpu.draw(added, sum, z);
        }
      }
    },
    dispose(give = (material) => material.dispose()) {
      for (const one of [...layers.values(), ...(spare ?? []), sum]) one.dispose();
      [gather, added, even].forEach(give);
      layers.clear();
    },
  };
}
