import { assembleComposite } from '../render/compositeShader.js';

/**
 * The composite of the stable renderer (ARCHITECTURE §15): one pass at CSS resolution. Every grid is looked up
 * where its anchor is, and the look chunks run on that grid's own pixel numbers, so tones, dither, grain
 * and outlines travel with the thing. It is the classic composite with its two lookups and its main()
 * replaced, so the chunks and the helpers they use stay the same.
 */

const GRIDS = (objects) => /* glsl */ `
#define OBJECTS ${objects}
#define GRIDS ${objects + 2}
#define MARKS 2
uniform sampler2D tTiles, tTilesDepth, tHandTiles, tMarkTiles;
uniform int uObjects;              // how many of the OBJECTS there are now
uniform vec2 uCss;                 // CSS px = pixels of the canvas
uniform vec2 uTileSize, uHandTileSize;
// The objects, the two hands, then the two silhouettes to outline, each on the grid of its thing.
uniform vec2 uGridShift[GRIDS + MARKS];    // where the anchor shows, CSS px from the bottom left
uniform vec2 uGridPitch[GRIDS + MARKS];    // CSS px per pixel
uniform vec2 uGridAnchor[GRIDS + MARKS];   // the anchor's pixel in its tile
uniform vec2 uGridTile[GRIDS + MARKS];     // the tile's first texel in its atlas
uniform float uGridFarther[GRIDS + MARKS]; // cm from the held view's depths to the true ones
uniform float uGridOn[GRIDS + MARKS];
uniform vec3 uGridTint[GRIDS + MARKS];
uniform float uGridShow;           // debug: strength of the tint
uniform float uThingDither;        // 0: no dither nor grain on the things' own pixels
uniform float uFine;               // 1: the light as it was worked out; 0: rounded to 8 bits, as in the classic renderer
uniform float uHandPixelDither;    // 1: the hands' bands are dithered here; 0: they come done (handTexels.js)
uniform float uSeat;               // cm a thing is drawn nearer than it is, against the room it lies in

const float NOTHING = 1e6;
/** Depths closer than this at two places are one surface: whole pixels decide. Farther: an edge, which cuts. */
const float SURFACE = 1.5;
int gridNow = -1; // the grid of the chunk that runs; -1: the screen's

vec2 gridPixel(int i, vec2 at) { return floor((at - uGridShift[i]) / uGridPitch[i]); }
vec2 gridMiddle(int i, vec2 px) { return uGridShift[i] + (px + 0.5) * uGridPitch[i]; }
float linearDepth(float d) { return uNear * uFar / (uFar - d * (uFar - uNear)); }

/** Texel of the atlas for a pixel of grid i, x = -1 outside its tile. */
ivec2 gridTexel(int i, vec2 px, vec2 size) {
  vec2 t = px + uGridAnchor[i];
  if (uGridOn[i] < 0.5 || any(lessThan(t, vec2(0.0))) || any(greaterThanEqual(t, size))) return ivec2(-1);
  return ivec2(t + uGridTile[i]);
}

float worldDepth(vec2 at) {
  ivec2 p = clamp(ivec2(floor(at * uRes / uCss)), ivec2(0), ivec2(uRes) - 1);
  return linearDepth(texelFetch(tSceneDepth, p, 0).r);
}

/** True depth of object i at a pixel of its grid; NOTHING where it is not. */
float objectDepth(int i, vec2 px) {
  ivec2 t = gridTexel(i, px, uTileSize);
  if (t.x < 0) return NOTHING;
  float d = texelFetch(tTilesDepth, t, 0).r;
  return d < 1.0 ? linearDepth(d) + uGridFarther[i] : NOTHING;
}

/** The depth to compare a pixel with: what stands at its middle, unless an edge passes between. */
float fair(float here, float middle) { return abs(here - middle) < SURFACE ? middle : here; }

/** Room and objects at a point of the screen → the nearest object there (-1: the room) and its depth. */
int nearest(vec2 at, out float depth) {
  int found = -1;
  float room = worldDepth(at);
  depth = room;
  for (int i = 0; i < OBJECTS; i++) {
    if (i >= uObjects) break;
    vec2 px = gridPixel(i, at);
    float d = objectDepth(i, px);
    if (d >= NOTHING) continue;
    vec2 middle = gridMiddle(i, px);
    if (d - uSeat > fair(room, worldDepth(middle))) continue;
    if (found >= 0 && d > fair(depth, objectDepth(found, gridPixel(found, middle)))) continue;
    found = i;
    depth = d;
  }
  return found;
}

vec4 markAt(int i, vec2 px) {
  ivec2 t = gridTexel(i, px, uHandTileSize);
  return t.x < 0 ? vec4(0.0) : texelFetch(tMarkTiles, t, 0);
}

/** The classic markOutline, with each silhouette on the pixels of the thing it is of. */
bool outlined(vec2 at, float depth) {
  const vec2 SIDE[4] = vec2[4](vec2(1.0, 0.0), vec2(-1.0, 0.0), vec2(0.0, 1.0), vec2(0.0, -1.0));
  for (int i = GRIDS; i < GRIDS + MARKS; i++) {
    if (uGridOn[i] < 0.5) continue;
    vec2 px = gridPixel(i, at);
    if (markAt(i, px).a > 0.5) continue;
    for (int k = 0; k < 4; k++) {
      vec4 m = markAt(i, px + SIDE[k]);
      float d = m.r + uGridFarther[i];
      if (m.a < 0.5 || d > depth + 3.0) continue;
      float shown;
      nearest(gridMiddle(i, px + SIDE[k]), shown);
      if (d <= shown + 0.3) return true;
    }
  }
  return false;
}
`;

const HAND_TEXEL = /* glsl */ `/** The hand of grid i at a pixel of that grid, in the depths of its held view. */
vec4 ownHand(int i, vec2 px) {
  ivec2 t = gridTexel(i, px, uHandTileSize);
  return t.x < 0 ? vec4(0.0) : texelFetch(tHandTiles, t, 0);
}

vec2 gridHere;             // the pixel the hand's look works on
bool otherHandToo = false; // whether its neighbours may be the other hand

/**
 * What the hand's look reads. Around a pixel of a hand it also finds the other hand, where that one is in
 * front, as if both were in one target: so it draws the line and the contact shade between them.
 */
vec4 handTexel(vec2 px) {
  if (gridNow < OBJECTS) return vec4(0.0);
  px = floor(px);
  vec4 own = ownHand(gridNow, px);
  if (!otherHandToo || px == gridHere) return own;
  int j = gridNow == OBJECTS ? OBJECTS + 1 : OBJECTS;
  vec4 other = ownHand(j, gridPixel(j, gridMiddle(gridNow, px)));
  if (other.a < 0.5) return own;
  // Its dissolve is dithered on its own pixels, which are not these: a dissolving arm draws no line here.
  if (other.g < 0.98) other.g = 0.0;
  other.b += uGridFarther[j] - uGridFarther[gridNow];
  bool hole = own.a > 0.5 && own.g <= bayer4(px);
  return own.a < 0.5 || hole || other.b < own.b ? other : own;
}`;

const SCENE_DEPTH_AT = /* glsl */ `float sceneDepthAt(vec2 px) {
  px = floor(px);
  if (gridNow < 0) return worldDepth((px + 0.5) * uCss / uRes);
  if (gridNow < OBJECTS) return min(objectDepth(gridNow, px), uFar);
  float depth;
  nearest(gridMiddle(gridNow, px), depth);
  return depth - uGridFarther[gridNow]; // the hand's look works in the depths of its held view
}`;

const MAIN = /* glsl */ `
/** Debug: the grid's own colour, in a chequer of its pixels. */
vec3 gridDebug(vec3 c, int i, vec2 px) {
  float even = mod(px.x + px.y, 2.0);
  return mix(c, uGridTint[i] * (0.75 + 0.25 * even), uGridShow);
}

void main() {
  vec2 at = gl_FragCoord.xy;
  float depth;
  int object = nearest(at, depth);
  vec3 c;
  if (object < 0) {
    vec2 px = floor(at * uRes / uCss);
    c = sceneLook(toDisplay(texelFetch(tScene, ivec2(px), 0).rgb), px, depth);
  } else {
    gridNow = object;
    ditherNow = uThingDither;
    vec2 px = gridPixel(object, at);
    vec4 own = texelFetch(tTiles, gridTexel(object, px, uTileSize), 0);
    // Texel shading has already toned it, on its surface (alpha 0). Else here, on its grid, at the held distance.
    if (own.a > 0.5 && uFine < 0.5) own.rgb = floor(own.rgb * 255.0 + 0.5) / 255.0;
    c = own.a < 0.5 ? own.rgb : sceneLook(toDisplay(own.rgb), px, depth - uGridFarther[object]);
    c = gridDebug(c, object, px);
  }

  if (uMarkStrength > 0.0 && outlined(at, depth)) c = mix(c, uMarkColor, uMarkStrength);

  // Each hand over that on its own grid; where both show, the nearer one.
  float front = NOTHING;
  vec4 hand = vec4(0.0);
  for (int i = OBJECTS; i < GRIDS; i++) {
    if (uGridOn[i] < 0.5) continue;
    gridNow = i;
    vec2 px = gridPixel(i, at);
    // The nearest of the pixel and its neighbours: an outline is as deep as what it surrounds.
    gridHere = px;
    otherHandToo = false;
    vec4 h = handTexel(px);
    float d = h.a > 0.5 ? h.b : NOTHING;
    if (h.a < 0.5) {
      vec4 a = handTexel(px + vec2(1.0, 0.0)), b = handTexel(px - vec2(1.0, 0.0));
      vec4 e = handTexel(px + vec2(0.0, 1.0)), f = handTexel(px - vec2(0.0, 1.0));
      if (a.a > 0.5) d = min(d, a.b);
      if (b.a > 0.5) d = min(d, b.b);
      if (e.a > 0.5) d = min(d, e.b);
      if (f.a > 0.5) d = min(d, f.b);
    }
    d += uGridFarther[i];
    if (d >= front) continue;
    otherHandToo = h.a > 0.5; // an outline outside a hand is that hand's alone
    float behind;
    nearest(gridMiddle(i, px), behind);
    vec4 look = handLook(px, fair(depth, behind) - uGridFarther[i]);
    if (look.a < 0.5) continue;
    front = d;
    hand = vec4(gridDebug(look.rgb, i, px), 1.0);
  }
  c = mix(c, hand.rgb, hand.a);
  c = visionLook(c);
  outColor = vec4(mix(c, uFadeColor, uFade), 1.0);
}`;

/** Swap one function of the classic composite for ours; a composite that no longer has it is an error. */
function swap(source, name, body) {
  const start = source.indexOf(name);
  const end = source.indexOf('\n}', start);
  if (start < 0 || end < 0) throw new Error(`stable composite: the classic one has no "${name}"`);
  return source.slice(0, start) + body + source.slice(end + 2);
}

/** Look chunks → { fragmentShader, uniforms } for up to `objects` objects and two hands. */
export function assembleStable(chunks, objects) {
  const { fragmentShader, uniforms } = assembleComposite(chunks);
  if (!fragmentShader.includes('out vec4 outColor;')) throw new Error('stable composite: the classic one has no "outColor"');
  let source = fragmentShader.replace('out vec4 outColor;', `out vec4 outColor;\n${GRIDS(objects)}`);
  source = swap(source, 'vec4 handTexel(vec2 px) {', HAND_TEXEL);
  source = swap(source, 'float sceneDepthAt(vec2 px) {', SCENE_DEPTH_AT);
  source = swap(source, 'void main() {', MAIN);
  // The scene look's dither and grain can be off on a thing and on in the room.
  const look = source.indexOf('vec3 sceneLook(');
  const end = source.indexOf('\n}', look);
  source = `${source.slice(0, look)}float ditherNow = 1.0;\n${source.slice(look, end).replace(/\buScene(Dither|Grain)\b/g, '(uScene$1 * ditherNow)')}${source.slice(end)}`;
  const real = 'uHandTones' in uniforms; // the stub of the hands' look has no tones
  for (const [from, to] of !real ? [] : [
    ['* uHandTones.z;', '* uHandTones.z * uHandPixelDither;'],
    ['bayer4(handPx + vec2(1.0, 3.0))', 'mix(0.5, bayer4(handPx + vec2(1.0, 3.0)), uThingDither)'], // the lamp's pool on a hand
  ]) {
    if (!source.includes(from)) throw new Error(`stable composite: the hand look has no "${from}"`);
    source = source.replace(from, to);
  }
  return { fragmentShader: source, uniforms };
}
