import * as THREE from 'three';
import { LIGHT_GLSL, ORDER, OUT_GLSL, POSE_GLSL, SHADE_FRAGMENT, definesFor } from '../common.js';
import { fleshMaterial, rowsOf, sheet, some, waterMaterial } from './flesh.js';
import { NOISE_GLSL, colour } from './glsl.js';
import { createEyeLife, dice } from './life.js';
import { EDGES_GLSL, flatOf, hasOwnLids, openingOf, ringOf } from './living.js';
import { WHITE_TO, paintIris, paintWhite } from './paint.js';

/**
 * An eye (docs/BODY.md part 10, body-parts): one closed shell, a ball with the wet bulge of its cornea. Behind that bulge there is nothing to draw: the fragment
 * shader bends the line of sight as water does, and finds the iris, its threads and the hole of the pupil where they are in the depth. The lids are the skin's;
 * the shader knows where their edges are now, for their shadow and for the dark under them.
 */

/** How far from its axis the cornea ends, rad, where the part does not say it (`wide`). */
const CORNEA = 0.57;

/** The two colours of the threads, and that of the specks: deep, high, specks. */
const IRIS = {
  brown: ['#2e190d', '#96592b', '#341809'], grey: ['#2b343a', '#94a0a2', '#6d5433'], green: ['#2a3222', '#8b9060', '#6b451c'],
  blue: ['#22303f', '#83a0b4', '#7b6a4c'], milk: ['#6c7276', '#b9bcb6', '#8d8372'], black: ['#0b0706', '#2c1a10', '#120a06'],
};

/** The bulge: a smaller ball in front of the large one → { round, ahead, wide, iris }: how round it is, how far its middle lies in front, and how far ahead the iris hangs, of the ball. */
export function corneaOf(grown, wide = CORNEA) {
  const round = 0.79 - 0.08 * grown + 1.1 * (wide - CORNEA);
  return { round, ahead: Math.cos(wide) - Math.sqrt(round * round - Math.sin(wide) ** 2), wide, iris: 0.795 + Math.cos(wide) - Math.cos(CORNEA) };
}

const PLACE = /* glsl */ `
uniform vec3 uMiddle; uniform vec3 uAcross; uniform vec3 uUp; uniform float uBall; uniform mat3 uGaze;
/** A point of the eye that looks straight ahead, of its ball → the body at rest. */
vec3 placed(vec3 p) {
  vec3 q = uGaze * p * uBall;
  return uMiddle + uAcross * q.x + uUp * q.y + cross(uAcross, uUp) * q.z;
}
`;

function shell(rings, sides, { round, ahead, wide }) {
  const position = [];
  const index = [];
  for (let i = 0; i <= rings; i++) {
    // Close rings in front, wide ones behind.
    const far = Math.PI * (i / rings) ** 1.35;
    const r = far < wide ? ahead * Math.cos(far) + Math.sqrt(round * round - (ahead * Math.sin(far)) ** 2) : 1;
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      position.push(r * Math.sin(far) * Math.cos(a), r * Math.sin(far) * Math.sin(a), r * Math.cos(far));
      if (i < rings) {
        const [p, q] = [i * sides + j, i * sides + ((j + 1) % sides)];
        index.push(p, p + sides, q, q, p + sides, q + sides);
      }
    }
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)).setIndex(index);
}

const FRAGMENT = ({ ahead, wide, iris: irisAt }, iris, bare) => `${LIGHT_GLSL}${OUT_GLSL}${NOISE_GLSL}${EDGES_GLSL}
in vec3 vPoint; in vec3 vEye; in float vAway;
flat in vec3 vX; flat in vec3 vY; flat in vec3 vZ;
uniform mat3 uGaze; uniform float uBall;
uniform sampler2D uWhite; uniform sampler2D uIris;
uniform float uPupil; uniform float uCloud; uniform float uGrown; uniform float uShut; uniform float uLid; uniform float uSeed; uniform float uFlush; uniform float uInner; uniform float uCalm;
uniform vec4 uCorners; uniform vec4 uHeights;
const float CORNEA = ${wide.toFixed(4)};
const float IRIS_WIDE = ${(Math.sin(wide) * 0.985).toFixed(4)};

void main() {
  mat3 body = mat3(vX, vY, vZ);
  mat3 eye = body * uGaze;
  vec3 at = normalize(vEye);
  float far = acos(clamp(at.z, -1.0, 1.0));
  // The bulge has its own middle; where it goes over into the ball there is a shallow valley.
  vec3 bulge = normalize(vEye - vec3(0.0, 0.0, ${ahead.toFixed(4)}));
  float clear = 1.0 - smoothstep(CORNEA - 0.05, CORNEA + 0.045, far);
  vec3 smoothly = normalize(mix(at, bulge, clear));
  // The thin skin over the white is not quite even, and the bulge of an unfinished eye is not either.
  vec3 bump = vec3(noise3(vEye * 11.0 + uSeed), noise3(vEye * 11.0 + uSeed + 31.0), noise3(vEye * 11.0 + uSeed + 67.0)) - 0.5;
  vec3 own = normalize(smoothly + bump * mix(0.075, 0.008 + 0.022 * (1.0 - uGrown), clear));
  vec3 n = normalize(eye * own);
  vec3 plain = normalize(eye * smoothly);
  vec3 v = normalize(cameraPosition - vPoint);
  vec3 to = lampFrom(vPoint);
  vec3 toEye = transpose(eye) * to;

  // ─── How much light comes in between the lids ───
  float reach = lampReaches(vPoint, plain);
  float room = 1.0;
  float corner = 0.0;
  float under = 0.0;
  float near = 9.0;
  ${bare ? 'float fold = 0.0; float ridge = 0.0; float bead = 0.0; float up = 9.0; float down = 9.0;' : ''}
  ${bare ? '' : `
  vec3 d = uGaze * at;
  vec2 s = d.xy / (1.0 + max(d.z, -0.9));
  vec3 edge = lidEdges(s.x, uCorners, uHeights);
  float upper = edge.x - uShut * (edge.x - edge.z);
  float lower = edge.y + uShut * (edge.z - edge.y);
  vec3 toBody = transpose(body) * to;
  // From here toward the lamp: where that way leaves the thickness of the lid, is there still lid?
  vec2 away = (toBody.xy - d.xy * dot(toBody, d)) / max(dot(toBody, d), 0.16) * uLid * 1.5 / (2.0 * uBall);
  vec2 there = s + away * (1.0 + dot(s, s));
  vec3 edgeThere = lidEdges(there.x, uCorners, uHeights);
  float upperThere = edgeThere.x - uShut * (edgeThere.x - edgeThere.z);
  float lowerThere = edgeThere.y + uShut * (edgeThere.z - edgeThere.y);
  float soft = 0.02 + 0.5 * length(away);
  // The wet edge of the lid lies a little farther in than the skin of it.
  reach *= (1.0 - smoothstep(-soft, soft, there.y - upperThere + 0.05 / (2.0 * uBall))) * smoothstep(-soft, soft, there.y - lowerThere);
  float cm = 2.0 * uBall;
  float up = max(0.0, (upper - s.y) * cm - 0.045);
  float down = max(0.0, (s.y - lower) * cm - 0.045);
  // A slit of the sky: what is near a lid sees less of the room, and more of the lid's own red.
  room = (0.1 + 0.9 * smoothstep(-0.05, 0.42, up)) * (0.45 + 0.55 * smoothstep(0.0, 0.25, down));
  float side = clamp((s.x - uCorners.x) / (uCorners.z - uCorners.x), 0.0, 1.0);
  corner = 1.0 - smoothstep(0.0, 0.26, min(side, 1.0 - side));
  // The fold of pink skin before the inner corner, with a soft edge that stands a little.
  float toInner = uInner > 0.0 ? 1.0 - side : side;
  float foldAt = 0.17 + 0.025 * sin(s.y * 21.0 + uSeed) - 0.9 * s.y * s.y;
  float fold = 1.0 - smoothstep(foldAt - 0.045, foldAt + 0.02, toInner);
  fold *= 1.0 - uCalm;
  corner = max(corner, fold) * (1.0 - 0.7 * uCalm);
  float ridge = exp(-pow((toInner - foldAt) / 0.026, 2.0));
  // In the corner itself a soft bit of flesh, that stands out of the water.
  // A healthy eye that is wide open shows none.
  float bead = (1.0 - uCalm) * (1.0 - smoothstep(0.07, 0.17, toInner + 0.02 * noise3s(vEye * 9.0 + uSeed)));
  room = mix(room * mix(1.0, 0.7, corner), 1.0, 0.8 * max(fold * 0.6, bead));
  near = min(up, down);
  under = 1.0 - smoothstep(0.0, 0.16, near);
  `}
  vec3 lamp = lampLight(vPoint);
  // The room may keep it from him altogether.
  float comes = lampComes(vPoint);
  vec3 redRoom = vec3(1.0, 0.72 + 0.28 * room, 0.66 + 0.34 * room);

  n = normalize(n + body * vec3(uInner > 0.0 ? 1.0 : -1.0, 0.0, 0.0) * 0.5 * bead * (1.0 - bead) * -4.0 * 0.5);

  // ─── The white ───
  float turn = atan(at.y, at.x);
  vec4 drawn = texture(uWhite, 0.5 + 0.5 * vec2(cos(turn), sin(turn)) * min(far / ${WHITE_TO.toFixed(3)}, 1.0));
  float back = smoothstep(1.2, 1.8, far);
  vec3 white = mix(${colour('#b7b0a3')}, ${colour('#ab9979')}, smoothstep(0.75, 1.3, far + 0.35 * (noise3s(vEye * 2.6 + uSeed) - 0.5)));
  // Near the cornea it is thin, and the dark behind it comes through as blue.
  white = mix(white, ${colour('#aeb4b8')}, 0.45 * (1.0 - smoothstep(CORNEA, CORNEA + 0.22, far)));
  white *= 0.93 + 0.14 * noise3s(vEye * 5.0 + 9.0);
  white = mix(white, ${colour('#e6e0d6')}, 0.8 * uCalm);
  float raw = (0.55 + 0.9 * uFlush) * (1.0 - 0.85 * uCalm);
  white = mix(white, white * vec3(1.0, 0.58, 0.5), clamp(drawn.b * 3.6 * raw + 0.5 * corner * corner + 0.16 * under + 0.55 * back * (1.0 - 0.7 * uCalm), 0.0, 0.85));
  white = mix(white, ${colour('#cf938a')}, fold * 0.6);
  white = mix(white, ${colour('#c27a70')}, bead * 0.85);
  white = mix(white, white * vec3(0.86, 0.62, 0.68), clamp(drawn.g * 1.5, 0.0, 0.6) * (1.0 - uCalm));
  vec3 threads = exp(-vec3(0.55, 3.1, 3.3) * drawn.r * 2.0 * raw);
  float wrap = clamp((dot(n, to) + 0.22) / 1.22, 0.0, 1.0);
  // What the lids let through and throw back is red, and falls on what lies close to them.
  vec3 fromLids = vec3(0.16, 0.045, 0.03) * lamp * comes * clamp(dot(plain, to) + 0.3, 0.0, 1.0) * (1.0 - smoothstep(0.0, 0.42, near));
  vec3 onWhite = lamp * wrap * reach + roomLight(n) * room * redRoom + fromLids;
  // The bit of flesh in the corner is full of blood, and light comes through it from the lid beside it.
  onWhite += bead * vec3(0.10, 0.045, 0.035) * lamp * comes * clamp(dot(plain, to) + 0.4, 0.0, 1.0);
  vec3 whiteLight = white * onWhite * (1.0 + 0.18 * ridge);

  // ─── Behind the bulge ───
  vec3 inward = refract(-transpose(eye) * v, bulge, 0.749);
  vec3 deep = vec3(0.0);
  float shows = 0.0;
  if (clear > 0.0 && inward.z < -0.02) {
    float way = (${irisAt.toFixed(3)} - vEye.z) / inward.z;
    vec2 hit = (vEye + inward * way).xy;
    // Its middle stands forward, over the lens.
    float first = length(hit) / IRIS_WIDE;
    hit += inward.xy / inward.z * 0.045 * (1.0 - smoothstep(0.2, 1.0, first));
    float r = length(hit) / IRIS_WIDE;
    float a = atan(hit.y, hit.x);
    // An unfinished pupil is no clean round.
    float hole = uPupil * (1.0 + (1.0 - uGrown) * (0.13 * sin(a * 2.0 + uSeed) + 0.07 * sin(a * 3.0 + uSeed * 1.7) + 0.03 * sin(a * 7.0)));
    float up_ = clamp((r - hole) / (1.0 - hole), 0.0, 1.0);
    vec2 uv = vec2(a / 6.28318, up_);
    // How much of the iris one pixel sees: measured where nothing jumps.
    float grain = max(length(dFdx(vEye.xy)), length(dFdy(vEye.xy))) / IRIS_WIDE;
    // An iris that is not ready has no crisp threads yet.
    float vague = grain + 0.007 * (1.0 - uGrown);
    vec2 gx = vec2(vague / max(r, 0.15) / 6.28318, 0.0), gy = vec2(0.0, vague / (1.0 - hole));
    vec4 drawing = textureGrad(uIris, uv, gx, gy);
    float next = textureGrad(uIris, uv + vec2(0.0022, 0.0), gx, gy).r;
    float nextUp = textureGrad(uIris, uv + vec2(0.0, 0.012), gx, gy).r;
    float high = drawing.r;
    // The light, bent by the bulge as well, comes together on the far side of the iris.
    vec2 fromLamp = toEye.xy / max(length(toEye), 1e-3);
    float gather = clamp(1.0 - 1.15 * dot(hit / IRIS_WIDE, fromLamp), 0.18, 2.3);
    vec2 slope = vec2((next - high) * 2.4, (nextUp - high) * 1.6);
    vec2 round_ = vec2(-sin(a), cos(a)) * slope.x + vec2(cos(a), sin(a)) * slope.y;
    float relief = clamp(1.0 - dot(round_, fromLamp) * 3.4, 0.4, 1.7);
    vec3 thread = mix(${colour(iris[0])}, ${colour(iris[1])}, smoothstep(0.1, 0.85, high * mix(0.85, 1.0, uGrown)));
    thread = mix(thread, ${colour(iris[0])} * 0.6, min(drawing.g * 1.3, 0.75));
    thread = mix(thread, ${colour(iris[2])}, drawing.b * 0.5);
    // Brown at the edge of the pupil; dark, and never sharp, at its own edge.
    thread = mix(thread, ${colour('#2a170c')}, 0.75 * (1.0 - smoothstep(0.0, 0.1, up_)));
    thread *= mix(1.0, 0.2, smoothstep(0.62, 0.98, r + 0.12 * (noise3(vec3(cos(a) * 2.0, sin(a) * 2.0, uSeed)) - 0.5)));
    float openIt = smoothstep(hole - 0.02 - grain, hole + 0.02 + grain, r);
    float falls = clamp(dot(bulge, toEye), 0.0, 1.0);
    vec3 inEye = lamp * falls * reach * gather;
    deep = thread * (inEye * relief + roomLight(plain) * room * 1.6 + fromLids * 0.6) * openIt;
    // The lens of a newborn sends a little back.
    deep += vec3(0.0012, 0.0010, 0.0010) * lamp * reach * (1.0 - openIt) * (1.0 - uCalm);
    // The room between iris and bulge ends in the dark, in its corner.
    deep *= 1.0 - smoothstep(0.98, 1.14, r);
    // Clouds: in the bulge, not on the iris; so they are lit as it is.
    float patchy = noise3s(vEye * 3.3 + uSeed * 1.3);
    float fog = clamp(uCloud * (0.5 + 1.2 * smoothstep(0.15, 0.9, patchy)) + 0.06 * (1.0 - uGrown), 0.0, 0.94);
    // A little of it is hardly there; much of it hides everything.
    fog *= mix(0.45, 1.0, smoothstep(0.1, 0.7, uCloud));
    fog = mix(fog, min(1.0, fog * 1.9), smoothstep(0.6, 1.05, r));
    vec3 milk = ${colour('#bcc6ca')} * (lamp * (0.25 + 0.75 * falls) * reach * 0.7 + roomLight(plain) * room);
    deep = mix(deep, milk, fog * mix(0.5 * uCloud * uCloud, 0.78, openIt));
    // Its edge is no line: the white grows over it, unevenly, most from above and below.
    float reachIn = 0.008 + 0.03 * abs(at.y) / max(sin(far), 0.1) + 0.03 * (1.0 - uGrown) * noise3(vec3(cos(turn) * 2.0, sin(turn) * 2.0, uSeed));
    shows = 1.0 - smoothstep(CORNEA - reachIn - 0.022, CORNEA + 0.008 - 0.5 * reachIn, far);
  }

  // ─── The water on it ───
  vec3 seen = reflect(-v, n);
  float k = film(dot(n, v));
  float rough = mix(0.05, 0.008 + 0.03 * uCloud, clear);
  float hides = 1.0;
  ${bare ? '' : `
  // Under the upper lid the water sees the lid, and not the lamp.
  vec3 seenBody = transpose(body) * seen;
  vec2 out_ = s + (seenBody.xy - d.xy * dot(seenBody, d)) / max(dot(seenBody, d), 0.2) * uLid / (2.0 * uBall);
  vec3 edgeOut = lidEdges(out_.x, uCorners, uHeights);
  hides = (1.0 - smoothstep(-0.02, 0.015, out_.y - (edgeOut.x - uShut * (edgeOut.x - edgeOut.z)))) * smoothstep(-0.015, 0.015, out_.y - (edgeOut.y + uShut * (edgeOut.z - edgeOut.y)));
  hides = mix(0.12, 1.0, hides);`}
  float selfShade = mix(0.25, 1.0, lampReaches(vPoint, plain));
  // The lamp in it has a hot middle and a glow round it: no flat disc.
  // It is small, as the bulge is a small ball: round the lamp everything is seen from farther off than it is.
  // Not in large calm eyes, and not of a wide lamp, as by day: it would come twice, with a ring round it.
  float narrow = 1.0 - smoothstep(0.18, 0.28, uLampWide / length(uLampAt - vPoint));
  vec3 less = normalize(mix(seen, to + (seen - to) * 2.1, (1.0 - uCalm) * narrow * smoothstep(0.88, 0.97, dot(seen, to))));
  vec3 shine = k * (2.0 * roomShine(vPoint, less, rough) + 0.5 * roomShine(vPoint, less, rough + 0.07)) * hides * selfShade * mix(0.7, 1.0, clear);
  shine *= 1.0 + 2.2 * narrow * pow(max(dot(less, to), 0.0), 220.0);
  // The water stands up at the lids: a thin line of light, most on the lower one, broken here and there.
  float stands = exp(-pow((near - 0.012) / 0.011, 2.0)) * mix(0.35, 1.0, step(down, up)) * (0.35 + 0.65 * smoothstep(0.35, 0.65, noise3s(vEye * 6.0 + uSeed)));
  shine += stands * (0.10 * lamp * reach + 0.55 * roomLight(plain));

  // A clear, large glint: it makes a healthy eye look back. A lamp that is wide makes one by itself.
  shine += uCalm * clear * lamp * reach * hides * 0.35 * smoothstep(0.945, 0.965, dot(seen, to)) * (1.0 - smoothstep(0.2, 0.35, uLampWide / length(uLampAt - vPoint)));

  // Where the lamp stands so high that its own glint misses the pupil, the bright room gives one, up on the left as one looks at him.
  if (uCalm > 0.0) {
    float misses = smoothstep(0.0, 0.12, acos(clamp(dot(normalize(to + v), eye[2]), -1.0, 1.0)) - CORNEA * 1.15);
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 above = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec3 spot = normalize(mix(v, eye[2], 0.5) + 0.30 * above - 0.26 * right);
    shine += uCalm * clear * misses * 0.22 * lamp * smoothstep(0.978, 0.990, dot(plain, spot)) * (1.0 - uShut);
  }

  // No light of the skin spreads into it: that would lie like red milk over the iris.
  oLight = vec4(0.0);
  oShine = vec4(whiteLight * threads * (1.0 - shows) + deep * shows + shine, 1.0);
}`;

/** What an eye is drawn with, stroke by stroke, takes longer than all the rest of it: the newest of them are kept. */
const drawings = new Map();
function drawn(paint, what) {
  const key = `${paint.name} ${Object.values(what)}`;
  const one = drawings.get(key) ?? paint(what);
  drawings.delete(key);
  drawings.set(key, one);
  if (drawings.size > 12) drawings.delete(drawings.keys().next().value);
  return one;
}

/** → { step(seconds, look, light) }; its meshes go into `keep`. */
export function createEye(at, part, live, keep) {
  const { body, shared, level } = at;
  const seed = body.recipe.seed;
  const grown = part.grown ?? 1;
  const opening = body.inside ? null : openingOf(body, part);
  const calm = body.recipe.surface?.calm ?? 0;
  // Healthy eyes go together, and blink together.
  const its = calm ? { ...part, id: 'eyes' } : part;
  const life = keep.lifeOf(part.id, () => createEyeLife(its, seed));
  life.take(its);
  const cornea = corneaOf(grown, part.wide);
  const lift = (cornea.ahead + cornea.round - 1) * (opening?.ball ?? part.size);
  const step = (seconds, look, light) => {
    const now = life.step(seconds, look, light);
    // A skin that was not made to live keeps its lids where they are, and the eye does not blink behind them.
    if (!live.worn) now.shut = 0;
    const [x, y] = now.gaze.map((v) => (v * Math.PI) / 180);
    const ahead = [Math.sin(x) * Math.cos(y), Math.sin(y), Math.cos(x) * Math.cos(y)];
    live.set(part.id, { shut: now.shut, look: [ahead[0] / (1 + ahead[2]), ahead[1] / (1 + ahead[2])], lift: live.worn ? lift * (part.open > 0 ? 1 : 1.5) : 0, wide: cornea.wide });
    return { ...now, turn: [x, y] };
  };
  // A sealed one is only the skin's: what moves under it is done here.
  if (part.seen === 'half' && !(part.open > 0)) return { step: (seconds, look) => void step(seconds, look, 0) };

  const ball = opening?.ball ?? part.size;
  const id = part.id;
  const size = level.eye ?? (level.samples ? (level.scale >= 2 ? 2048 : 1024) : 512);
  const picture = (canvas, round) => {
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.NoColorSpace;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.anisotropy = 8;
    texture.flipY = !round;
    if (round) texture.wrapS = THREE.RepeatWrapping;
    keep.own.add(texture);
    return texture;
  };
  const uniforms = {
    ...shared,
    uMiddle: { value: part.position }, uAcross: { value: part.across }, uUp: { value: part.up }, uBall: { value: ball },
    uGaze: { value: new THREE.Matrix3() }, uPupil: { value: 0.4 }, uShut: { value: 0 },
    uCloud: { value: part.cloud ?? 0 }, uGrown: { value: grown }, uSeed: { value: dice(seed, id)() * 40 }, uLid: { value: part.lid ?? 0.12 }, uFlush: { value: 0 }, uCalm: { value: calm }, uInner: { value: Math.sign(towardMouth(body, part)) },
    uCorners: { value: opening ? [...opening.left.slice(0, 2), ...opening.right.slice(0, 2)] : [-1, 0, 1, 0] },
    uHeights: { value: opening ? [opening.upper, opening.lower, 0.3, 1] : [1, 1, 0.5, 1] },
    uWhite: { value: picture(drawn(paintWhite, { size, seed, id, from: cornea.wide, raw: (0.35 + 0.5 * (1 - grown)) * (1 - calm) }), false) },
    uIris: { value: picture(drawn(paintIris, { size: Math.min(size, 1024), seed, id, grown }), true) },
  };
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms, defines: definesFor(level),
    vertexShader: `${POSE_GLSL}${PLACE}
out vec3 vPoint; out vec3 vEye; out float vAway; flat out vec3 vX; flat out vec3 vY; flat out vec3 vZ;
void main() {
  vEye = position;
  vPoint = poseBody(placed(position));
  vX = poseTurn(uMiddle, uAcross);
  vY = poseTurn(uMiddle, uUp);
  vZ = normalize(cross(vX, vY));
  vY = cross(vZ, vX);
  vec4 seen = viewMatrix * vec4(vPoint, 1.0);
  vAway = -seen.z;
  gl_Position = projectionMatrix * seen;
}`,
    fragmentShader: FRAGMENT(cornea, IRIS[part.iris ?? 'grey'], !opening),
  });
  const shade = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms,
    vertexShader: `${POSE_GLSL}${PLACE} out vec3 vPoint; void main() { vPoint = poseBody(placed(position)); gl_Position = projectionMatrix * viewMatrix * vec4(vPoint, 1.0); }`,
    fragmentShader: SHADE_FRAGMENT,
  });
  const fine = level.cut ?? 1;
  keep.put(shell(Math.round(72 * fine), Math.round(112 * fine), cornea), material, { shade, name: `${id} ball` });
  if (opening) wetten(at, part, opening, live, keep);
  const slide = opening && hasOwnLids(body, part) ? createLids(at, part, opening, live, keep) : null;

  const turn = new THREE.Matrix4();
  return {
    step(seconds, look, light) {
      const { shut, pupil, turn: [x, y] } = step(seconds, look, light);
      uniforms.uGaze.value.setFromMatrix4(turn.makeRotationFromEuler(new THREE.Euler(-y, x, 0, 'YXZ')));
      uniforms.uPupil.value = pupil;
      uniforms.uShut.value = shut;
      slide?.(shut);
      uniforms.uFlush.value = look.flush ?? 0;
    },
  };
}

/** Two lids that come out from under the skin round the eye and slide over the ball → set(how far shut, 0 … 1). */
function createLids(at, part, { left, right, upper, lower, ball }, live, keep) {
  // The last of its rows go round its edge.
  const ROUND = some(6).length;
  const [ROWS, COLUMNS] = [some(12).length + ROUND, some(48).length];
  const material = fleshMaterial(at, live, { colour: colour('#e8b9a4'), blood: colour('#dda08c'), grain: 9, bumps: 0.03, tone: keep.tone, own: 0, like: [0.48, 0.385, 0.37], wet: 0.12, rough: 0.35 });
  const meet = 0.3;
  const lids = [1, -1].map((side) => {
    const geometry = sheet(ROWS, COLUMNS, () => [0, 0, 0], () => 1, { flip: side > 0, all: true });
    return { side, geometry, mesh: keep.put(geometry, material, { shade: keep.stillShade(), name: `${part.id} ${side > 0 ? 'upper' : 'lower'} lid` }) };
  });
  let last = null;
  return (shut) => {
    const now = Math.min(1, Math.max(0, shut));
    if (last !== null && Math.abs(now - last) < 1e-3) return;
    last = now;
    for (const { side, geometry, mesh } of lids) {
      mesh.visible = now > 0.01;
      if (!mesh.visible) continue;
      const { array } = geometry.attributes.position;
      for (let j = 0; j < COLUMNS; j++) {
        const u = 0.5 - 0.5 * Math.cos((Math.PI * j) / (COLUMNS - 1));
        const k = Math.sqrt(4 * u * (1 - u));
        const x = left[0] + (right[0] - left[0]) * u;
        const chord = left[1] + (right[1] - left[1]) * u;
        const [top, bottom] = [chord + upper * k, chord - lower * k];
        const line = bottom + (top - bottom) * meet;
        const from = side > 0 ? top : bottom;
        const edge = from + (line - from) * now;
        for (let i = 0; i < ROWS; i++) {
          // Flat under the skin, a little higher in the open, and round at its edge.
          const t = Math.min(1, i / (ROWS - ROUND));
          const turn = (Math.max(0, i - (ROWS - ROUND)) / (ROUND - 1)) * (Math.PI / 2);
          const thick = 0.085 * Math.min(1, Math.abs(edge - from) * 5);
          const y = from + side * 0.1 * (1 - t) + (edge - from) * t - side * (thick / (2 * ball)) * (Math.sin(turn) - 1) * (i > 0 ? t : 0);
          const over = Math.min(1, Math.max(0, (side * (from - y) + 0.01) * 9));
          const r = ball + 0.015 + thick * over * over * (3 - 2 * over) * Math.cos(turn);
          const s = x * x + y * y;
          for (let a = 0; a < 3; a++) array[(i * COLUMNS + j) * 3 + a] = part.position[a] + (r * (part.across[a] * 2 * x + part.up[a] * 2 * y + part.out[a] * (1 - s))) / (1 + s);
        }
      }
      geometry.attributes.position.needsUpdate = true;
      geometry.computeVertexNormals();
    }
  };
}

/** Over 0: the mouth is on the right of the eye, as one looks at it. */
function towardMouth(body, part) {
  const mouth = body.parts.find(({ kind }) => kind === 'mouth');
  return (mouth ? mouth.position.reduce((sum, v, a) => sum + (v - part.position[a]) * part.across[a], 0) : 1) || 1;
}

/** What lies between an eye and its lids: the line of water, and their wet edge. The bit of pink in the inner corner is the eye's own (`fold`). */
function wetten(at, part, opening, live, keep) {
  const { body } = at;
  const { ball } = opening;
  const { id } = part;
  const seed = body.recipe.seed;
  /** A point of the plane of the opening, `r` from the middle of the eye → the body at rest. */
  const spot = (x, y, r) => {
    const k = x * x + y * y;
    const d = [(2 * x) / (1 + k), (2 * y) / (1 + k), (1 - k) / (1 + k)];
    return [0, 1, 2].map((a) => part.position[a] + r * (part.across[a] * d[0] + part.up[a] * d[1] + part.out[a] * d[2]));
  };
  // The line of water in the corner between lid and ball: hollow, highest on the lid.
  const COUNT = 2 * some(80, true).length;
  const ROWS = some(7).length;
  const ring = ringOf(body, id, undefined, COUNT).map((p) => flatOf(part, p));
  const random = dice(seed, `${id} water`);
  const waves = [random() * 6, random() * 6, random() * 6];
  const wet = ring.map((_, j) => {
    const a = (j / COUNT) * Math.PI * 2;
    // Most of it lies on the lower lid.
    const low = Math.max(0, -Math.sin(a)) ** 0.5;
    return (0.35 + 0.65 * low) * (1 + 0.22 * Math.sin(a * 5 + waves[0]) + 0.14 * Math.sin(a * 11 + waves[1]) + 0.1 * Math.sin(a * 23 + waves[2]));
  });
  const inward = ring.map((_, j) => {
    const [p, q] = [ring[(j + COUNT - 1) % COUNT], ring[(j + 1) % COUNT]];
    const [x, y] = [-(q[1] - p[1]), q[0] - p[0]];
    const l = Math.hypot(x, y) || 1;
    return [x / l, y / l];
  });
  const water = sheet(ROWS, COUNT, (i, j) => {
    const t = i / (ROWS - 1);
    const w = (0.024 + 0.066 * wet[j] * (t * 1.3 - 0.3)) / (2 * ball);
    return spot(ring[j][0] + inward[j][0] * w, ring[j][1] + inward[j][1] * w, ball + 0.006 + 0.05 * Math.min(1, wet[j]) * (1 - t) ** 2.2);
  }, (i) => Math.min(1, ((ROWS - 1 - i) / (ROWS - 1)) * 2.2) * (i === 0 ? 0.6 : 1), { round: true, all: true });
  keep.put(water, waterMaterial(at, live), { order: ORDER.wet, name: `${id} water` });

  // The wet red edge of the lids: from where it touches the ball up over its rounding, and there it goes over into the skin.
  const kept = some(10);
  const EDGE = kept.map((n) => [0.55, 0.553, 0.558, 0.566, 0.577, 0.592, 0.607, 0.625, 0.645, 0.67][n]);
  const rings = EDGE.map((t) => ringOf(body, id, t, COUNT).map((p) => flatOf(part, p)));
  const calm = body.recipe.surface?.calm ?? 0;
  const flesh = { colour: colour('#bf7468'), blood: colour('#a04a44'), grain: 18, bumps: 0.1, tone: keep.tone, own: 0.6 * (1 - calm), like: [0.95, 0.5 + 0.22 * calm, 0.44 + 0.2 * calm], wet: 1.3 - 0.7 * calm, rough: 0.12 + 0.08 * calm };
  /** Two rows down onto the ball, then up the rounding, a hair above the skin and a little farther in, so that no triangle of the skin shows before it. */
  const rounding = (i, j) => {
    const k = (i < 2 ? [0.05, 0.026][i] : 0.016 * Math.min(1, 1.4 - kept[i - 2] / 6)) / (2 * ball);
    const [x, y, r] = rings[Math.max(0, i - 2)][j];
    return spot(x + inward[j][0] * k, y + inward[j][1] * k, i === 0 ? ball - 0.015 : i === 1 ? ball + 0.012 : r + 0.008);
  };
  const FIRM = 2 + kept.findIndex((n) => n >= 5);
  const whole = sheet(EDGE.length + 2, COUNT, rounding, () => 1, { round: true, flip: true, all: true });
  // Under the upper lid it is dark, on the lower one the light falls into it.
  const open = (i, j) => { const low = Math.max(0, -Math.sin((j / COUNT) * Math.PI * 2)); return ([0.35, 0.5, 0.7, 0.88][i] ?? 1) * (1 - low) + low; };
  keep.put(rowsOf(whole, COUNT, 0, FIRM + 1, open, { flip: true }), fleshMaterial(at, live, flesh), { name: `${id} edge` });
  const LEFT = EDGE.length + 2 - FIRM;
  keep.put(rowsOf(whole, COUNT, FIRM, EDGE.length + 2, (i) => 1 - i / (LEFT - 1), { flip: true }), fleshMaterial(at, live, { ...flesh, fades: true }), { name: `${id} edge, going over into the skin` });

  whole.dispose();
}
