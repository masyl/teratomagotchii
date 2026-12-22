import { MUPPET_ID } from './gloveTexture.js';

/**
 * GLSL (ES 3.0) for ToonOutlineRenderer. All passes are ShaderMaterials with glslVersion GLSL3, so
 * three supplies the matrices, `position`/`normal` attributes and precision; `varying` maps to in/out.
 */

/** Offsets at or beyond this mean "no seed" (half-float safe). */
export const MISS = 30000;

/** Far depth written where the G-buffer sees background. */
export const FAR = 30000;

/**
 * How the passes read and write the G-buffer and flood targets. They are half-float textures, or,
 * where float colour buffers cannot be rendered to (PACKED), 32-bit integer textures holding the
 * same values as float bits.
 */
const TARGET_IO = /* glsl */ `
#ifdef PACKED
  #define GTARGET highp isampler2D
  #define GOUT highp ivec4
  #define GLOAD(t, c) intBitsToFloat(texelFetch(t, c, 0))
  #define GSTORE(v) floatBitsToInt(v)
#else
  #define GTARGET highp sampler2D
  #define GOUT highp vec4
  #define GLOAD(t, c) texelFetch(t, c, 0)
  #define GSTORE(v) (v)
#endif
`;

// ---------------------------------------------------------------------------------------------------
// G-buffer: view-space normal (xy), linear depth relative to the hand, part id + contour distance.

export const GBUFFER_VERT = /* glsl */ `
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
attribute float partId;
// A muppet glove (uMuppet 1, set per object by the rig mesh's render hook: src/render/gloveTexture.js)
// draws no ink: it is drawn lifted into its pile (uLift u along the normal) with part id MUPPET_ID,
// so it hides the ink behind its fuzz and makes no edges of its own.
uniform float uMuppet;
uniform float uLift;
varying vec3 vNormal;
varying float vDepth;
flat varying float vPartId;

void main() {
  #include <beginnormal_vertex>
  #include <morphinstance_vertex>
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  if (uMuppet > 0.5) transformed += normalize(objectNormal) * uLift;
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  vNormal = transformedNormal;
  vDepth = -mvPosition.z;
  vPartId = uMuppet > 0.5 ? ${MUPPET_ID.toFixed(1)} : partId;
}
`;

export const GBUFFER_FRAG = /* glsl */ `
${TARGET_IO}
uniform float uDepthBias;
varying vec3 vNormal;
varying float vDepth;
flat varying float vPartId;
layout(location = 0) out GOUT gOut;

void main() {
  vec3 n = normalize(vNormal);
  if (!gl_FrontFacing) n = -n;

  // Distance (in texels) from this sample to the occluding contour of its own surface. Near a
  // smooth contour n.z^2 falls off linearly with screen distance, so one Newton step on it lands
  // on the contour with sub-texel precision. Signed so slightly back-facing normals step back.
  float f = n.z * abs(n.z);
  vec2 g = vec2(dFdx(f), dFdy(f));
  float gl = length(g);
  float delta = gl > 1e-5 ? f / gl : 2.9;

  float id = floor(vPartId + 0.5);
  gOut = GSTORE(vec4(n.xy, vDepth - uDepthBias, (id + 1.0) * 4.0 + clamp(delta + 1.0, 0.0, 3.9)));
}
`;

/**
 * Coverage (4× MSAA, resolved): hand mask and the three bits of the part id (a muppet glove: 0). After the resolve each
 * channel is the fraction of the texel covered, which places silhouettes and part boundaries to
 * a quarter texel.
 */
export const COVERAGE_FRAG = /* glsl */ `
flat varying float vPartId;
layout(location = 0) out highp vec4 cOut;

void main() {
  int id = int(floor(vPartId + 0.5));
  // A muppet glove covers nothing (it is not inked), but hides what is behind it.
  if (id >= ${MUPPET_ID}) {
    cOut = vec4(0.0);
    return;
  }
  cOut = vec4(1.0, float(id & 1), float((id >> 1) & 1), float((id >> 2) & 1));
}
`;

// ---------------------------------------------------------------------------------------------------
// Fullscreen passes.

export const FULLSCREEN_VERT = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/**
 * Edge detection → seeds, written straight onto the flood grid (uScale × uScale G-buffer texels per
 * flood texel). A G-buffer texel on the nearer side of an edge with one of its four neighbours yields
 * the sub-texel point of that edge (creases, with no depth break, from both sides, at the same
 * point): from the MSAA coverage when the two sides are different parts or background, else from
 * the surface itself. The flood texel keeps the point nearest its centre, as an offset in device px.
 */
export const SEED_FRAG = /* glsl */ `
${TARGET_IO}
uniform GTARGET tGBuffer;
uniform highp sampler2D tCoverage;
uniform ivec2 uSize;          // G-buffer size
uniform int uScale;           // G-buffer texels per flood texel
uniform float uPerTexel;      // world u per G-buffer texel
uniform vec2 uDevicePerTexel; // device px per G-buffer texel
uniform float uTau;           // occlusion threshold (u): depth off the local surface plane
uniform float uTauDigit;      // any real depth break between two digits (u)
uniform float uCosDigit;      // crease between two digits
uniform float uCosPalm;       // crease between palm and a digit
uniform float uCosSame;       // crease within one part
layout(location = 0) out GOUT seedOut;

const float MISS = ${MISS.toFixed(1)};
const float MUPPET = ${MUPPET_ID.toFixed(1)};

struct Sample { vec3 n; float z; float id; float delta; };

Sample fetchG(ivec2 c) {
  vec4 g = GLOAD(tGBuffer, c);
  Sample s;
  float k = floor(g.a * 0.25 + 0.001);
  s.id = k - 1.0;
  s.delta = g.a - k * 4.0 - 1.0;
  s.n = vec3(g.xy, sqrt(max(0.0, 1.0 - dot(g.xy, g.xy))));
  s.z = g.z;
  return s;
}

// The occluding contour of s's surface, toward neighbour direction e (texels from s's centre).
vec2 contourSeed(Sample s, vec2 e) {
  float l = length(s.n.xy);
  if (l > 0.25 && s.delta < 1.6) {
    vec2 o = s.n.xy / l;
    if (dot(o, e) > 0.2) return o * clamp(s.delta, -0.5, 1.25);
  }
  return 0.5 * e;
}

// Fraction of a texel (coverage cov) showing part a rather than part b (b < 0: background).
float partFraction(vec4 cov, float a, float b) {
  if (b < 0.0) return cov.r;
  int ia = int(a);
  int x = ia ^ int(b);
  if ((x & 1) != 0) return (ia & 1) != 0 ? cov.g : cov.r - cov.g;
  if ((x & 2) != 0) return (ia & 2) != 0 ? cov.b : cov.r - cov.b;
  return (ia & 4) != 0 ? cov.a : cov.r - cov.a;
}

// Boundary between two different parts (or part and background) from their coverage: with box
// filtered coverage, the two texels' fractions of s's part add up to 0.5 + the crossing distance.
vec2 coverageSeed(Sample s, Sample q, ivec2 c, ivec2 cq, vec2 e) {
  float fs = partFraction(texelFetch(tCoverage, c, 0), s.id, q.id);
  float fq = partFraction(texelFetch(tCoverage, cq, 0), s.id, q.id);
  return e * clamp(fs + fq - 0.5, 0.0, 1.0);
}

// Where the tangent planes of s and q meet along e.
vec2 creaseSeed(Sample s, Sample q, vec2 e) {
  float as = dot(s.n.xy, e) * uPerTexel / max(s.n.z, 0.08);
  float aq = dot(q.n.xy, e) * uPerTexel / max(q.n.z, 0.08);
  float den = as - aq;
  float t = abs(den) > 1e-4 ? (q.z - s.z - aq) / den : 0.5;
  return e * clamp(t, 0.0, 1.0);
}

// Nearest edge point around G-buffer texel c, in G-buffer texels from its centre.
bool seedAt(ivec2 c, out vec2 best) {
  best = vec2(MISS);
  if (c.x >= uSize.x || c.y >= uSize.y) return false;
  Sample s = fetchG(c);
  // Background and muppet gloves (inkless) make no edges of their own.
  if (s.id < 0.0 || s.id > MUPPET - 0.5) return false;
  float bestD = 1e9;
  for (int i = 0; i < 4; i++) {
    ivec2 d = i == 0 ? ivec2(1, 0) : i == 1 ? ivec2(-1, 0) : i == 2 ? ivec2(0, 1) : ivec2(0, -1);
    ivec2 cq = c + d;
    // Off-screen neighbours are not background: no line where the frame crops the hand.
    if (cq.x < 0 || cq.y < 0 || cq.x >= uSize.x || cq.y >= uSize.y) continue;
    Sample q = fetchG(cq);
    vec2 e = vec2(d);
    vec2 seed;
    bool has = false;

    if (q.id < 0.0) {
      seed = coverageSeed(s, q, c, cq, e);
      has = true;
    } else if (q.id > MUPPET - 0.5) {
      // Next to a muppet glove: s's silhouette where s is in front (the glove counts as background,
      // it has no coverage); none where the glove hides s.
      if (s.z < q.z) {
        seed = coverageSeed(s, Sample(q.n, q.z, -1.0, 0.0), c, cq, e);
        has = true;
      }
    } else {
      vec3 xs = vec3(0.0, 0.0, -s.z);
      vec3 xq = vec3(e * uPerTexel, -q.z);
      float gap = max(abs(dot(s.n, xq - xs)), abs(dot(q.n, xs - xq)));
      float cosN = dot(s.n, q.n);
      bool same = abs(s.id - q.id) < 0.5;
      bool digits = s.id > 0.5 && q.id > 0.5;
      float cosT = same ? uCosSame : digits ? uCosDigit : uCosPalm;

      if (gap > uTau) {
        if (s.z < q.z) {
          seed = same ? contourSeed(s, e) : coverageSeed(s, q, c, cq, e);
          has = true;
        }
      } else if (cosN < cosT || (digits && !same && gap > uTauDigit)) {
        seed = same ? creaseSeed(s, q, e) : coverageSeed(s, q, c, cq, e);
        has = true;
      }
    }

    if (has) {
      float dd = dot(seed, seed);
      if (dd < bestD) {
        bestD = dd;
        best = seed;
      }
    }
  }
  return bestD < 1e9;
}

void main() {
  ivec2 h = ivec2(gl_FragCoord.xy);
  ivec2 base = h * uScale;
  vec2 centre = (vec2(h) + 0.5) * float(uScale);
  vec2 best = vec2(MISS);
  float bestD = 1e9;
  for (int j = 0; j < uScale; j++) {
    for (int i = 0; i < uScale; i++) {
      ivec2 c = base + ivec2(i, j);
      vec2 seed;
      if (!seedAt(c, seed)) continue;
      vec2 d = vec2(c) + 0.5 + seed - centre;
      float dd = dot(d, d);
      if (dd < bestD) {
        bestD = dd;
        best = d;
      }
    }
  }
  seedOut = GSTORE(vec4(bestD < 1e9 ? best * uDevicePerTexel : vec2(MISS), 0.0, 1.0));
}
`;

/** One jump-flood step: keep the nearest of the 3×3 seeds `uStep` texels apart. */
export const JFA_FRAG = /* glsl */ `
${TARGET_IO}
uniform GTARGET tSeeds;
uniform ivec2 uSize;
uniform int uStep;
uniform vec2 uDevicePerTexel;
layout(location = 0) out GOUT seedOut;

const float MISS = ${MISS.toFixed(1)};

void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec2 centre = (vec2(c) + 0.5) * uDevicePerTexel;
  vec2 best = vec2(MISS);
  float bestD = 1e20;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      ivec2 t = c + ivec2(i, j) * uStep;
      if (t.x < 0 || t.y < 0 || t.x >= uSize.x || t.y >= uSize.y) continue;
      vec2 off = GLOAD(tSeeds, t).xy;
      if (off.x >= MISS * 0.5) continue;
      vec2 d = (vec2(t) + 0.5) * uDevicePerTexel + off - centre;
      float dd = dot(d, d);
      if (dd < bestD) {
        bestD = dd;
        best = d;
      }
    }
  }
  seedOut = GSTORE(vec4(best, 0.0, 1.0));
}
`;

/**
 * Ink over the colour pass: antialiased coverage from the exact distance to the nearest seed, then,
 * on the glove only, a morphological closing of radius uClose: any white a disc of radius uClose
 * cannot fit in (slivers between two strokes, islands boxed in by three or more) fills in.
 * Background notches between fingers keep their sharp tips.
 */
export const COMPOSITE_FRAG = /* glsl */ `
${TARGET_IO}
uniform GTARGET tSeeds;
uniform GTARGET tGBuffer;
uniform highp sampler2D tCoverage;
uniform vec2 uCoveragePerDevice;
uniform float uMuppetTau;     // u: a muppet glove this much nearer than an edge hides its ink
uniform vec2 uOrigin;         // device px: the drawn rectangle's corner on the canvas
uniform ivec2 uSize;
uniform vec2 uTexelPerDevice;
uniform vec2 uDevicePerTexel;
uniform float uHalfWidth;     // device px
uniform float uClose;         // device px
uniform vec3 uInk;            // sRGB
layout(location = 0) out highp vec4 inkOut;

const float MISS = ${MISS.toFixed(1)};
const float MUPPET = ${MUPPET_ID.toFixed(1)};
// Strokes the closing models around one pixel (each one a straight line near the pixel).
const int MAX_LINES = 4;
// Slack (device px) when checking that a disc fits against the field.
const float FIT_SLACK = 0.25;
// Two strokes facing each other closer than this (sine of the angle) to head-on have no usable
// corner: a few degrees of error in the seeds' normals would move it by many pixels.
const float MIN_CORNER_SINE = 0.5;
const float FACING_COS = -0.8660254;  // -sqrt(1 - MIN_CORNER_SINE^2)

// Allowed disc centres x (relative to the pixel): dot(x, lineN[i]) >= lineC[i].
vec2 lineN[MAX_LINES];
float lineC[MAX_LINES];

// Offset from p to the seed stored in flood texel t (MISS if none).
vec2 seedOffset(ivec2 t, vec2 p) {
  vec2 off = GLOAD(tSeeds, t).xy;
  if (off.x >= MISS * 0.5) return vec2(MISS);
  return (vec2(t) + 0.5) * uDevicePerTexel + off - p;
}

// Distance from q to the nearest seed among the 2×2 flood texels around it.
float seedDistance(vec2 q, out vec2 nearest) {
  ivec2 b = ivec2(floor(q * uTexelPerDevice - 0.5));
  float best = 1e20;
  nearest = vec2(MISS);
  for (int j = 0; j <= 1; j++) {
    for (int i = 0; i <= 1; i++) {
      vec2 d = seedOffset(clamp(b + ivec2(i, j), ivec2(0), uSize - 1), q);
      float dd = dot(d, d);
      if (dd < best) {
        best = dd;
        nearest = d;
      }
    }
  }
  return sqrt(best);
}

bool allowed(vec2 x, int n) {
  for (int i = 0; i < MAX_LINES; i++) {
    if (i >= n) break;
    if (dot(x, lineN[i]) < lineC[i] - 1e-3) return false;
  }
  return true;
}

// The allowed centre nearest to the pixel under the first n lines (false: none, the white is too
// tight). It is the pixel itself, its foot on one line, or the corner of two (not nearly facing).
bool nearestCentre(int n, out vec2 centre) {
  centre = vec2(0.0);
  if (allowed(centre, n)) return true;
  float best = 1e20;
  for (int i = 0; i < MAX_LINES; i++) {
    if (i >= n) break;
    vec2 x = lineN[i] * lineC[i];
    if (lineC[i] > 0.0 && dot(x, x) < best && allowed(x, n)) {
      best = dot(x, x);
      centre = x;
    }
    for (int j = i + 1; j < MAX_LINES; j++) {
      if (j >= n) break;
      float det = lineN[i].x * lineN[j].y - lineN[i].y * lineN[j].x;
      if (abs(det) < 1e-4 || dot(lineN[i], lineN[j]) < FACING_COS) continue;
      x = vec2(lineC[i] * lineN[j].y - lineC[j] * lineN[i].y, lineN[i].x * lineC[j] - lineN[j].x * lineC[i]) / det;
      if (dot(x, x) < best && allowed(x, n)) {
        best = dot(x, x);
        centre = x;
      }
    }
  }
  return best < 1e19;
}

void main() {
  vec2 p = gl_FragCoord.xy - uOrigin;
  float reach = uHalfWidth + 2.0 * uClose + 1.0;

  // Early out on the cell under p: its nearest seed bounds p's from below.
  ivec2 t0 = clamp(ivec2(p * uTexelPerDevice), ivec2(0), uSize - 1);
  vec2 off0 = GLOAD(tSeeds, t0).xy;
  if (off0.x >= MISS * 0.5) discard;
  vec2 c0 = (vec2(t0) + 0.5) * uDevicePerTexel;
  if (length(off0) - distance(p, c0) > reach) discard;

  vec2 nearest = vec2(MISS);
  float d1 = seedDistance(p, nearest);
  float a = clamp(uHalfWidth + 0.5 - d1, 0.0, 1.0);

  // Closing: p stays white only if a disc of radius r that fits in the white lies within r of p,
  // i.e. a disc centre at least uHalfWidth + r from every seed. Near p each stroke is a straight
  // line, which bounds the allowed centres by a half-plane. Start from p's own stroke, take the
  // allowed centre nearest to p and check it against the real field: if another stroke cuts into
  // that disc, its line joins the set and the centre is solved again. Slivers between two strokes
  // and islands boxed in by three both close; a convex stroke (a round cap) never adds a line of
  // its own, since the field is checked rather than assumed.
  bool onGlove = texelFetch(tCoverage, ivec2(p * uCoveragePerDevice), 0).r > 0.5;
  float r = uClose;
  if (r > 0.0 && a < 1.0 && d1 < uHalfWidth + r && onGlove) {
    float clearance = uHalfWidth + r;
    vec2 centre = vec2(0.0);  // candidate disc centre, relative to p
    vec2 toSeed = nearest;    // from p + centre to its nearest seed
    float dist = 1e9;
    bool facing = false;      // the first two strokes face each other across a sliver
    bool fits = true;         // some disc fits near p (else p is ink, or the sliver fade decides)
    for (int n = 0; n < MAX_LINES; n++) {
      // The stroke through that seed, as a line facing p + centre.
      vec2 u = -toSeed / max(length(toSeed), 1e-4);
      lineN[n] = u;
      lineC[n] = clearance + dot(centre + toSeed, u);
      if (n == 1 && dot(lineN[0], lineN[1]) < FACING_COS) {
        // A sliver between two nearly facing strokes: judge it by its width across p (how much
        // narrower than the disc it is, in px), ink faded in over a pixel. Where it tapers the
        // corner of the two lines would place the cut, but that corner is ill-conditioned.
        facing = true;
        float narrower = -dot(lineN[0], lineN[1]) * lineC[0] + lineC[1];
        a = max(a, clamp(narrower + 0.5, 0.0, 1.0));
      }
      if (!nearestCentre(n + 1, centre)) {
        // No disc fits; between two facing strokes the fade above already says how much ink.
        if (!(facing && n == 1)) a = 1.0;
        fits = false;
        break;
      }
      dist = length(centre);
      // More lines only push the centre further: past r + 0.5 the pixel is ink either way.
      if (dist > r + 0.5) break;
      if (seedDistance(p + centre, toSeed) >= clearance - FIT_SLACK) break;
    }
    if (fits) a = max(a, clamp(dist - r + 0.5, 0.0, 1.0));
  }

  if (a <= 0.0) discard;

  // Over a muppet glove (no ink of its own), ink shows only where its edge is in front of the glove:
  // an icon hand's outline over the fur behind it, never one the fur covers.
  ivec2 gc = ivec2(p * uCoveragePerDevice);
  vec4 g = GLOAD(tGBuffer, gc);
  if (floor(g.a * 0.25 + 0.001) - 1.0 > MUPPET - 0.5) {
    ivec2 sc = ivec2((p + nearest) * uCoveragePerDevice);
    ivec2 gsize = textureSize(tGBuffer, 0) - 1;
    float edge = 1e9;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec4 h = GLOAD(tGBuffer, clamp(sc + ivec2(i, j), ivec2(0), gsize));
        float id = floor(h.a * 0.25 + 0.001) - 1.0;
        if (id > -0.5 && id < MUPPET - 0.5) edge = min(edge, h.z);
      }
    }
    if (edge < 1e8 && g.z < edge - uMuppetTau) discard;
  }
  inkOut = vec4(uInk, a);
}
`;
