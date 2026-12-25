/**
 * The light of the room for a fragment shader (docs/REALROOM.md part 4). Lengths are cm, light is linear; a light of 1 is what makes a white wall that faces it
 * show 1, and 1 is about 400 lux. World space is Gotchii's frame (docs/BODY.md part 3): y = 0 is the surface he lies on, his middle over the origin.
 *
 * Three lights at most cast shadows at a place, its keys. All that comes from elsewhere, every bounce included, is in two volumes (volume.js): a coarse one for the
 * room and a fine one for the place. What a shining thing shows is in one cube for the place (probe.js).
 */
export const KEYS = 3;

/** What a lamp sends which way, 0..1: for the pictures, the volumes and the shadows alike. kind: 1 to all sides, 2 out of a tin shade, 3 out of a cloth shade, 4 the sun. */
export const SHAPE_GLSL = /* glsl */ `
vec3 lampShape(int kind, vec3 axis, vec3 out_) {
  if (kind == 2) {
    // Straight out of the opening, and what the white tin throws round its lip.
    float ahead = dot(axis, out_);
    return vec3(0.965 * smoothstep(0.50, 0.84, ahead) + 0.035 * smoothstep(-0.05, 0.35, ahead));
  }
  if (kind == 3) {
    float down = smoothstep(0.42, 0.60, -out_.y), up = smoothstep(0.74, 0.86, out_.y);
    return mix(vec3(0.17, 0.062, 0.030), vec3(1.0), max(down, up));
  }
  return vec3(1.0);
}
`;

export const LIGHT_UNIFORMS = /* glsl */ `
uniform vec4 uKeyAt[${KEYS}];      // where it is; w: half its width. The sun: the way to it; half its width at 1 cm
uniform vec4 uKeyColour[${KEYS}];  // at 1 cm (the sun: anywhere); w: its kind, 0 when it is out
uniform vec4 uKeyAxis[${KEYS}];
uniform highp sampler3D uRoomR, uRoomG, uRoomB, uNearR, uNearG, uNearB;
uniform vec3 uRoomFrom, uRoomSize, uNearFrom, uNearSize;
uniform vec2 uCell;                // of the coarse and the fine volume, cm
uniform float uHasNear;
uniform samplerCube uProbe;
uniform vec3 uProbeAt, uProbeFrom, uProbeTo;
uniform sampler2D uVeil;           // x: how open a spot is, y z w: how much of each key comes through; half the size of the picture
uniform highp sampler2D uVeilDepth;
uniform vec4 uVeilSize;            // its size, 1 / the size of the picture
uniform vec2 uClip;                // near and far of the camera
uniform float uVeiled;
uniform vec4 uHimAt;               // Gotchii as a ball, for the light he keeps off what lies round him, and for shining things; w: 0 when he is not there
uniform vec3 uHimTone;
uniform float uProbing;            // 1 while the cube is made: what shines by itself stays out of it
`;

/**
 * What stands between the player's camera and him fades away, so that he is seen from every side (docs/REALROOM.md part 4.7). Only what lies in the way to him goes, never
 * what he lies on; close to the lens everything does; and from behind a wall, or behind the back of the place, all of that side. For no other camera: `uSightHow` is 0 for them.
 */
export const SIGHT_GLSL = /* glsl */ `
uniform vec4 uSight;               // where he is; w: how wide, cm
uniform vec4 uSightRoom;           // least x and z, most x and z: once the camera is out there, all that is out there is gone
uniform float uSightHow;           // 0: everything is there .. 1
bool isInTheWay(vec3 p) {
  if (uSightHow <= 0.0) return false;
  vec3 d = p - cameraPosition, to = uSight.xyz - cameraPosition;
  float far = length(d), t = dot(to, d) / far, whole = length(to);
  vec3 q = d / far * t - to;
  float gone = t > 0.0 ? 1.0 - smoothstep(1.05 * uSight.w, 1.45 * uSight.w, length(q)) : 0.0;
  gone *= smoothstep(-0.1, 0.9, q.y + uSight.y) * (1.0 - smoothstep(t - uSight.w - 1.5, t - uSight.w, far));
  gone = max(gone, (1.0 - smoothstep(0.18, 0.25, far / whole)) * smoothstep(0.2, 1.2, p.y));
  vec2 out_ = max(smoothstep(vec2(0.0), vec2(12.0), uSightRoom.xy - cameraPosition.xz) * step(p.xz, uSightRoom.xy), smoothstep(vec2(0.0), vec2(12.0), cameraPosition.xz - uSightRoom.zw) * step(uSightRoom.zw, p.xz));
  gone = uSightHow * max(gone, max(out_.x, out_.y));
  return gone > 0.002 && gone >= 0.004 + 0.992 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
}`;

export const LIGHT_READ = /* glsl */ `
${SHAPE_GLSL}
/** What key k throws on a white surface at p that faces it, before any shadow. to: the way to it; wide: half its width over its distance. */
vec3 keyLight(int k, vec3 p, out vec3 to, out float wide) {
  int kind = int(uKeyColour[k].w + 0.5);
  if (kind == 4) { to = uKeyAt[k].xyz; wide = uKeyAt[k].w; return uKeyColour[k].rgb; }
  vec3 d = uKeyAt[k].xyz - p;
  float far = length(d);
  to = d / far;
  wide = uKeyAt[k].w / far;
  return uKeyColour[k].rgb * lampShape(kind, uKeyAxis[k].xyz, -to) / max(far * far, 4.0);
}
/** One colour of a volume: x all round, yzw where from. What falls on a surface that looks to n. */
float fromAll(vec4 s, vec3 n) {
  float r0 = max(s.x, 1e-6);
  float r = min(length(s.yzw), 0.98 * r0);
  if (r < 1e-7) return r0;
  float q = clamp(0.5 + 0.5 * dot(n, s.yzw) / max(length(s.yzw), 1e-7), 0.0, 1.0);
  float share = r / r0, power = 1.0 + 2.0 * share, a = (1.0 - share) / (1.0 + share);
  return r0 * (a + (1.0 - a) * (power + 1.0) * pow(q, power));
}
/** What comes to p from everywhere but the keys: looked up once for a spot, asked for as many directions as one likes. n: the way out of the surface. */
struct Air { vec4 r, g, b; };
Air airAt(vec3 p, vec3 n) {
  vec3 q = (p + n * uCell.y * 0.6 - uNearFrom) / uNearSize;
  vec3 e = min(q, 1.0 - q);
  float in_ = uHasNear * smoothstep(0.0, 0.09, min(e.x, min(e.y + 0.05, e.z)));
  // Both are read only in the narrow band where they meet.
  Air near = Air(vec4(0.0), vec4(0.0), vec4(0.0));
  if (in_ > 0.0) near = Air(textureLod(uNearR, q, 0.0), textureLod(uNearG, q, 0.0), textureLod(uNearB, q, 0.0));
  if (in_ >= 1.0) return near;
  vec3 at = (p + n * uCell.x * 0.45 - uRoomFrom) / uRoomSize;
  return Air(mix(textureLod(uRoomR, at, 0.0), near.r, in_), mix(textureLod(uRoomG, at, 0.0), near.g, in_), mix(textureLod(uRoomB, at, 0.0), near.b, in_));
}
vec3 fromAir(Air a, vec3 n) { return vec3(fromAll(a.r, n), fromAll(a.g, n), fromAll(a.b, n)); }
vec3 roomDiffuse(vec3 p, vec3 n) { return fromAir(airAt(p, n), n); }
/** What is seen at p in the direction d, in a surface so rough. Never a person: the cube has the room alone. */
vec3 roomMirror(vec3 p, vec3 d, float rough_) {
#ifdef DULL
  // Without the cube: how bright it is in that direction.
  return fromAir(airAt(p, d), d);
#else
  vec3 a = (uProbeTo - p) / d, b = (uProbeFrom - p) / d;
  vec3 t = max(a, b);
  vec3 far = p + d * max(0.0, min(t.x, min(t.y, t.z)));
  // What looks down sees what it stands on (y = 0: the table, the bed, the sill), long before the floor of the room.
  if (d.y < -0.001 && p.y > 0.0) {
    vec3 on = p - d * (p.y / d.y), side = min(on - uNearFrom, uNearFrom + uNearSize - on);
    far = mix(far, on, smoothstep(-2.0, 2.0, min(side.x, side.z)));
  }
  vec3 way = mix(far - uProbeAt, d, smoothstep(0.5, 1.0, rough_));
  return textureLod(uProbe, vec3(way.x, way.yz), 5.0 * sqrt(clamp(rough_, 0.0, 1.0)) * sqrt(clamp(rough_, 0.0, 1.0))).rgb;
#endif
}
float farOf(float depth) { return 2.0 * uClip.x * uClip.y / (uClip.y + uClip.x - (depth * 2.0 - 1.0) * (uClip.y - uClip.x)); }
/** How open a spot is and how much of the keys comes to it, from the half-size picture: of the four spots round this one those that are as far away as it is. */
vec4 veilOf(vec2 spot, float away) {
  if (uVeiled < 0.5) return vec4(1.0);
  vec2 at = spot * uVeilSize.zw * uVeilSize.xy - 0.5;
  ivec2 c = ivec2(floor(at));
  vec2 f = at - vec2(c);
  ivec2 most = ivec2(uVeilSize.xy) - 1;
  // Mostly all four are one surface, and one look is enough.
  ivec2 c0 = clamp(c, ivec2(0), most), c1 = min(c0 + 1, most);
  vec4 four = vec4(texelFetch(uVeilDepth, c0, 0).r, texelFetch(uVeilDepth, ivec2(c1.x, c0.y), 0).r, texelFetch(uVeilDepth, ivec2(c0.x, c1.y), 0).r, texelFetch(uVeilDepth, c1, 0).r);
  vec4 gaps = abs(2.0 * uClip.x * uClip.y / (uClip.y + uClip.x - (four * 2.0 - 1.0) * (uClip.y - uClip.x)) - away);
  if (max(max(gaps.x, gaps.y), max(gaps.z, gaps.w)) < 0.006 * away + 0.05) return textureLod(uVeil, (at + 0.5) / uVeilSize.xy, 0.0);
  vec4 sum = vec4(0.0), best = vec4(1.0);
  float all = 0.0, near = 1e9;
  for (int i = 0; i < 4; i++) {
    ivec2 o = ivec2(i & 1, i >> 1);
    ivec2 t = clamp(c + o, ivec2(0), most);
    vec4 v = texelFetch(uVeil, t, 0);
    float gap = gaps[i];
    float w = (o.x == 1 ? f.x : 1.0 - f.x) * (o.y == 1 ? f.y : 1.0 - f.y) + 0.02;
    float k = w / (1.0 + pow(gap / (0.004 * away + 0.04), 4.0));
    sum += v * k; all += k;
    if (gap < near) { near = gap; best = v; }
  }
  return all > 0.004 ? sum / all : best;
}
#ifndef STRAIGHT
vec4 veil(float away) { return veilOf(gl_FragCoord.xy, away); }
#endif
`;

/** What the maps of the shadows are read with, by whoever has no veil (`STRAIGHT`: materials.js, his.glsl.js). */
export const MAP_UNIFORMS = /* glsl */ `
uniform highp sampler2DArray uStill, uHis;
uniform mat4 uStillView[${KEYS}]; uniform mat4 uHisView[${KEYS}];
uniform vec4 uSpan[${KEYS}];
uniform vec3 uSunFrom, uSunHis;
uniform float uHim;
`;
/** The simple shadows: how much of key k comes to p, four spots of each map and no veil; n: the way out of the surface there. */
export const STRAIGHT_GLSL = /* glsl */ `
uniform float uCoarse;
float openAt(highp sampler2DArray map, int k, vec2 uv, float far, float slack) {
#ifdef OPEN
  return 1.0;
#endif
  vec2 size = vec2(textureSize(map, 0).xy), at = uv * size - 0.5;
  ivec2 c = ivec2(floor(at)), most = ivec2(size) - 1;
  vec2 f = at - vec2(c);
  ivec2 a = clamp(c, ivec2(0), most), b = clamp(c + 1, ivec2(0), most);
  vec4 d = vec4(texelFetch(map, ivec3(a, k), 0).r, texelFetch(map, ivec3(b.x, a.y, k), 0).r, texelFetch(map, ivec3(a.x, b.y, k), 0).r, texelFetch(map, ivec3(b, k), 0).r);
  vec4 o = smoothstep(vec4(far - slack * 1.5), vec4(far - slack * 0.5), d);
  return mix(mix(o.x, o.y, f.x), mix(o.z, o.w, f.x), f.y);
}
float keyOpen(int k, vec3 p, vec3 n) {
  if (uKeyColour[k].w < 0.5) return 1.0;
  bool sun = uKeyColour[k].w > 3.5;
  vec3 to = sun ? uKeyAt[k].xyz : normalize(uKeyAt[k].xyz - p);
  float slope = dot(n, to), far = sun ? dot(to, uSunFrom - p) : distance(uKeyAt[k].xyz, p), texel = uSpan[k].z * (sun ? 1.0 : far);
  // What looks away: is there light on the other side of it?
  p += slope < -0.05 ? to * 0.7 : n * (0.02 + texel * 1.2 * (1.0 - 0.7 * max(slope, 0.0)));
  far = sun ? dot(to, uSunFrom - p) : distance(uKeyAt[k].xyz, p);
  float slack = 0.05 + uCoarse * far + texel * (1.0 + 2.0 * (1.0 - max(slope, 0.0)));
  vec4 q = uStillView[k] * vec4(p, 1.0);
  vec2 uv = q.xy / q.w * 0.5 + 0.5;
  bool isIn = q.w > 0.0 && all(greaterThan(uv, vec2(0.0))) && all(lessThan(uv, vec2(1.0)));
  float in_ = isIn ? openAt(uStill, k, uv, far, slack) : sun ? 0.0 : 1.0;
#ifdef OPEN
  return in_;
#endif
  if (uHim < 0.5 || in_ <= 0.0) return in_;
  q = uHisView[k] * vec4(p, 1.0);
  uv = q.xy / q.w * 0.5 + 0.5;
  if (q.w <= 0.0 || any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return in_;
  far = distance(sun ? uSunHis : uKeyAt[k].xyz, p);
  // Five looks: the edge of his shadow is what one sees first.
  float slack2 = 0.12 + uCoarse * far + uSpan[k].w * far * 2.0, reach = 0.45 / max(uSpan[k].y * far, 1e-3), his = 0.0;
  for (int i = 0; i < 5; i++) his += openAt(uHis, k, uv + reach * (i == 4 ? vec2(0.0) : i < 2 ? vec2(float(i) * 2.0 - 1.0, 0.4) : vec2(-0.4, float(i) * 2.0 - 5.0)), far, slack2);
  return in_ * his * 0.2;
}
/** What the veil has: how open a spot is, which nobody knows here, and how much of each key comes to it. */
vec4 keysOpen(vec3 p, vec3 n) {
  vec4 seen = vec4(1.0);
  for (int k = 0; k < ${KEYS}; k++) seen[k + 1] = keyOpen(k, p, n);
  return seen;
}
`;

/** What a surface sends to the eye. */
export const SURFACE_GLSL = /* glsl */ `
struct Surf {
  vec3 tint;       // colour; of a metal: of its shine
  float rough;
  vec3 n;          // the way it looks, with every bump
  vec3 flat_;      // the same without the bumps
  float metal;
  float shine;     // how much of the light is thrown back straight on: 0.04 for most things
  float deep;      // 1 open … 0 in a pore
  float coat;      // a clear layer over it: glaze, varnish, a film of water
  float coatRough;
  vec3 fuzz;       // cloth: what the fibres that stand off catch at the edge
  float soft;      // 0 a hard skin … 1: light goes round its edge
  vec3 through;    // how much light from behind comes out
  vec3 glow;       // its own light
};
float ggx(float nh, float a) { float a2 = a * a, d = nh * nh * (a2 - 1.0) + 1.0; return a2 / (3.14159265 * d * d); }
float smith(float nv, float nl, float a) { float a2 = a * a; return 0.5 / (nl * sqrt(nv * nv * (1.0 - a2) + a2) + nv * sqrt(nl * nl * (1.0 - a2) + a2)); }
/** The shine of a round light on a surface, for a light of 1; wide: half its width over its distance. */
float glint(vec3 n, vec3 v, vec3 to, float wide, float rough_, float nv) {
  float a = max(rough_ * rough_, 0.0016);
  vec3 r = reflect(-v, n);
  vec3 off = dot(to, r) * r - to;
  vec3 l = normalize(to + off * min(1.0, wide / max(length(off), 1e-5)));
  float nl = dot(n, l);
  if (nl <= 0.0) return 0.0;
  float wider = clamp(a + wide * 0.5, 0.0, 1.0);
  float keep = a / wider;
  vec3 h = normalize(v + l);
  return min(ggx(clamp(dot(n, h), 0.0, 1.0), a) * keep * keep * smith(nv, nl, a) * nl * 3.14159265, 60.0);
}
vec2 envShare(float rough_, float nv) {
  vec4 r = rough_ * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04);
  float a = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y;
  return vec2(-1.04, 1.04) * a + r.zw;
}
vec3 surfaceLight(Surf s, vec3 p, vec4 seen) {
  vec3 v = normalize(cameraPosition - p);
  float nv = clamp(dot(s.n, v), 0.02, 1.0);
  float open = min(seen.x, 1.0) * s.deep;
  vec3 f0 = mix(vec3(s.shine), s.tint, s.metal);
  vec3 body = s.tint * (1.0 - s.metal);
  // A colour that throws light back lights its own hollows.
  vec3 hollow = max(vec3(open), ((open * (2.0404 * body - 0.3324) + (0.6417 - 4.7951 * body)) * open + (2.7552 * body + 0.6903)) * open);
  Air air = airAt(p, s.flat_);
  // He stands in the light that comes from all round, further than the veil looks: what comes from where he is does not arrive.
  vec3 him = uHimAt.xyz - p;
  float near = max(dot(him, him), uHimAt.w * uHimAt.w * 1.02), ball = uHimAt.w * (1.0 - uProbing);
  him /= sqrt(near);
  float round1 = ball * ball / near;
  vec3 all = fromAir(air, normalize(mix(s.n, s.flat_, 0.3)));
  vec3 kept = fromAir(air, him) * (1.0 - 0.45 * uHimTone) * round1 * clamp(dot(s.flat_, him) + 0.3 * round1, 0.0, 1.0);
  vec3 sum = body * min(all * hollow, max(all - kept, all * 0.08) * mix(1.0, s.deep, 0.8));
  float edge = pow(1.0 - nv, 3.0);
  if (s.fuzz != vec3(0.0)) sum += s.fuzz * fromAir(air, s.flat_) * open * (0.25 + 1.6 * edge);
  if (s.through != vec3(0.0)) sum += s.through * roomDiffuse(p, -s.flat_);
  float shut = clamp(pow(nv + open, exp2(-16.0 * s.rough - 1.0)) - 1.0 + open, 0.0, 1.0);
  vec2 share = envShare(s.rough, nv);
  vec3 r = reflect(-v, s.n);
  // Under the horizon of the surface there is only the surface.
  float up = clamp(1.0 + 1.6 * dot(r, s.flat_), 0.0, 1.0);
  float under = 1.0;
  vec3 mirror = roomMirror(p, normalize(mix(r, s.n, s.rough * s.rough * 0.6)), s.rough);
  // And shining things show him, without a face: a ball of his colour.
  float soft_ = 0.03 + s.rough * s.rough * 0.9, wide_ = sqrt(round1);
  if (round1 > 0.001) mirror = mix(mirror, uHimTone * fromAir(air, -r), (1.0 - smoothstep(wide_ - soft_, wide_ + soft_, length(r - him))) * min(1.0, wide_ * wide_ / (soft_ * soft_)));
  if (s.coat > 0.0) {
    float cv = clamp(dot(s.flat_, v), 0.02, 1.0);
    vec2 c = envShare(s.coatRough, cv);
    float k = s.coat * (0.04 * c.x + c.y);
    under = 1.0 - k;
    sum = sum * under + k * roomMirror(p, reflect(-v, normalize(mix(s.flat_, s.n, 0.35))), s.coatRough) * shut;
  }
  sum += (f0 * share.x + share.y) * mirror * shut * up * up * under;
  for (int i = 0; i < ${KEYS}; i++) {
    if (uKeyColour[i].w < 0.5) continue;
    vec3 to; float wide;
    vec3 light = keyLight(i, p, to, wide);
    float in_ = i == 0 ? seen.y : i == 1 ? seen.z : seen.w;
    float nl = dot(s.n, to);
    // What is soft throws no hard shadow on itself where it turns away from a lamp.
    if (uKeyColour[i].w < 3.5) in_ = max(in_, 0.6 * min(1.0, 3.0 * s.soft) * smoothstep(0.10, -0.10, dot(s.flat_, to)));
    if (s.through != vec3(0.0)) sum += s.through * light * in_ * clamp(-dot(s.flat_, to), 0.0, 1.0);
    if (in_ <= 0.001) continue;
    light *= in_ * mix(1.0, s.deep, 0.7);
    // A wide lamp still reaches a little past the edge.
    float round_ = 0.15 * wide + 0.5 * s.soft;
    float fall = clamp((nl + round_) / ((1.0 + round_) * (1.0 + round_)), 0.0, 1.0);
    sum += body * light * fall * under;
    vec3 h = normalize(v + to);
    float vh = clamp(dot(v, h), 0.0, 1.0);
    vec3 f = f0 + (1.0 - f0) * pow(1.0 - vh, 5.0);
    float cut = smoothstep(-0.02, 0.10, dot(s.flat_, to));
    sum += f * light * glint(s.n, v, to, wide, s.rough, nv) * under * cut;
    if (s.coat > 0.0) sum += s.coat * (0.04 + 0.96 * pow(1.0 - vh, 5.0)) * light * glint(normalize(mix(s.flat_, s.n, 0.35)), v, to, wide, s.coatRough, clamp(dot(s.flat_, v), 0.02, 1.0)) * cut;
    // Cloth: the fibres that stand off light up at the edge.
    float sn = sqrt(max(0.0, 1.0 - pow(clamp(dot(s.n, h), 0.0, 1.0), 2.0)));
    sum += s.fuzz * light * (0.9 * sn * sn * sn + 0.35 * edge) * clamp(nl * 0.8 + 0.25, 0.0, 1.0);
  }
  return sum + s.glow * (1.0 - uProbing);
}
`;
