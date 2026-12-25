import * as THREE from 'three';
import { DEG, RADIUS, along, dirOf, dot, frameAt } from '../body/globe.js';
import { MOST, SPOTS } from '../game/tattoos.js';
import { mulberry32 } from '../util/rng.js';
import { COLOURS, DOES, FOIL, GRID, pixelsOf } from '../tattoos/pixels.js';
import { SHEET, sheetAt } from '../tattoos/sheet.js';

/**
 * The water tattoos in his skin (docs/TATTOOS.md part 7): a part of the skin's own material, which asks for each pixel where on him at rest it is. So they are
 * squeezed, stretched, lit and toned as the skin is, and every way of drawing him has them (src/stable, mirrors, photos).
 */

const COLUMNS = 6;
/** Beside those on him: one more, its paper, and the picture on that. */
const ROOM = MOST + 3;
/** In the texture's alpha: what a pixel does besides. */
const KINDS = { plain: 255, foil: 192, glitter: 128, glow: 64 };
/** One goes through its foil in steps of so many degrees; a step back needs a little more. */
const STEP = 9;
const PLAY = 1.5;
/** Glitter changes by itself so many times a second. */
const RATE = 1.6;
/** Of the pixels on hair, by how much of the skin there is hair (`levelAt`), so many have nothing to hold on to. */
const HAIRY = [0, 0.15, 0.3, 0.45, 0.6];
/** How much a grown dull one is taken off beside what is washed off. */
const CRACKS = 0.3;

/** Which pixels go first, 0 … 1, in no order that shows. */
const random = mulberry32(24);
const FIRST = Array.from({ length: GRID * GRID }, () => random());

const GLSL = /* glsl */ `
uniform sampler2D uTatInks;
uniform int uTatMany;
uniform vec4 uTatOut[${ROOM}];   // where on the ball, and the step of its foil and glitter
uniform vec4 uTatRight[${ROOM}]; // its right, so long that its edge is at 1; and how dull it is
uniform vec3 uTatUp[${ROOM}];
uniform vec3 uTatFoil[${FOIL.length}];
uniform vec2 uTatLight;          // the lightness of clean skin, and how much lighter than that it may be
varying vec3 vTatAt;             // where on the ball
varying float vTatSkin;          // how light his skin is painted here

/** The pixel at \`x\` (0 … ${GRID}) of number i, its colour times how much of it is there. */
vec4 tatPixel(int i, vec2 x, float turn, inout float glows) {
  if (min(x.x, x.y) < 0.0 || max(x.x, x.y) >= ${GRID}.0) return vec4(0.0);
  ivec2 cell = ivec2(x);
  vec4 ink = texelFetch(uTatInks, cell + ivec2(i % ${COLUMNS}, i / ${COLUMNS}) * ${GRID}, 0);
  if (ink.a < 0.1) return vec4(0.0);
  if (ink.a < 0.3) glows += 1.0;
  else if (ink.a < 0.6) {
    float own = fract(sin(dot(vec2(cell), vec2(12.9898, 78.233))) * 43758.5453 + turn * 0.381966);
    ink.rgb = own < 0.16 ? vec3(0.95) : own > 0.86 ? ink.rgb * 0.45 : ink.rgb;
  } else if (ink.a < 0.9) ink.rgb = uTatFoil[int(mod(floor(float(cell.x + cell.y) * 0.5) + turn, ${FOIL.length}.0))];
  return vec4(ink.rgb, 1.0);
}
vec2 tatOnto(int i, vec3 at) {
  return vec2(dot(at, uTatRight[i].xyz), -dot(at, uTatUp[i])) / dot(at, uTatOut[i].xyz) * ${GRID / 2}.0 + ${GRID / 2}.0;
}
/** The skin with what is on it; \`light\`: what shines by itself. */
vec3 tattooed(vec3 skin, inout vec3 light) {
  vec3 right = dFdx(vTatAt), up = dFdy(vTatAt);
  float lit = min(vTatSkin / uTatLight.x, uTatLight.y);
  for (int i = 0; i < uTatMany; i++) {
    if (dot(vTatAt, uTatOut[i].xyz) < 0.75) continue;
    vec2 x = tatOnto(i, vTatAt);
    if (min(x.x, x.y) < -1.0 || max(x.x, x.y) > ${GRID + 1}.0) continue;
    vec2 a = tatOnto(i, vTatAt + right) - x, b = tatOnto(i, vTatAt + up) - x;
    float wide = max(max(abs(a.x), abs(a.y)), max(abs(b.x), abs(b.y)));
    float turn = uTatOut[i].w, glows = 0.0;
    vec4 ink = vec4(0.0);
    if (wide < SOFT) {
      ink = tatPixel(i, x, turn, glows);
    } else {
      // Smaller than the pixels of the game: the mean of nine places in one, so that no line of it comes and goes as he moves.
      for (int v = -1; v <= 1; v++) for (int u = -1; u <= 1; u++) ink += tatPixel(i, x + (float(u) * a + float(v) * b) / 3.0, turn, glows);
      ink /= 9.0;
      glows /= 9.0;
    }
    if (ink.a < 0.01) continue;
    vec3 colour = ink.rgb / ink.a;
    light = mix(light, colour * GLOW * glows, ink.a);
    skin = mix(skin, mix(colour * lit * GAIN, skin, 0.08 + 0.4 * uTatRight[i].w), ink.a);
  }
  return skin;
}
`.replace('SOFT', '0.7').replace('GLOW', '0.3').replace('GAIN', '1.35');

/** skin: { mesh, geometry's directions } of body.js; hair: hair.js; light: what in the shader says how light the skin is painted, where that is not the colour of its corners: { name, head } */
export function createTattoos({ material, geometry, dirs, hair, light = null }) {
  const [width, height] = [COLUMNS * GRID, Math.ceil(ROOM / COLUMNS) * GRID];
  const data = new Uint8Array(width * height * 4);
  const texture = Object.assign(new THREE.DataTexture(data, width, height), { colorSpace: THREE.SRGBColorSpace, needsUpdate: true });
  const four = () => Array.from({ length: ROOM }, () => new THREE.Vector4());
  const uniforms = {
    uTatInks: { value: texture }, uTatMany: { value: 0 }, uTatOut: { value: four() }, uTatRight: { value: four() }, uTatUp: { value: Array.from({ length: ROOM }, () => new THREE.Vector3()) },
    uTatFoil: { value: FOIL.map((hex) => new THREE.Color(hex)) }, uTatLight: { value: new THREE.Vector2(1, 1) },
  };
  const rgb = Object.fromEntries(Object.entries(COLOURS).map(([letter, hex]) => [letter, [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16))]));

  const at = new Float32Array(dirs.length * 3);
  dirs.forEach((dir, i) => dir.toArray(at, i * 3));
  geometry.setAttribute('tatAt', new THREE.BufferAttribute(at, 3));

  /** For any material that draws the skin (also that of src/stable/texels.js): after its own changes of the shader. */
  function dress(shader) {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'attribute vec3 tatAt;\nvarying vec3 vTatAt;\nvarying float vTatSkin;\nvoid main() {')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTatAt = tatAt;\nvTatSkin = dot(color.rgb, vec3(0.2126, 0.7152, 0.0722));');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${light ? `${light.head}\n${GLSL.replace('(vTatSkin /', `(${light.name} /`)}` : GLSL}\nvoid main() {`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ndiffuseColor.rgb = tattooed(diffuseColor.rgb, totalEmissiveRadiance);');
  }
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    dress(shader);
  };
  material.customProgramCacheKey = () => (light ? 'gotchii-shared' : 'gotchii-tattooed');
  /** What a clone of the material needs too: a clone does not take it along. */
  material.dress = dress;

  let list = [];
  /** The paper that lies on him, or null: `lay`. */
  let paper = null;
  let wasPaper = '';
  let key = '';
  let version = 0;
  /** Of each: where it looks to, in his frame, and the step its foil is at. */
  let own = [];
  const v = new THREE.Vector3();
  const spot = new THREE.Vector3();

  /** Over all the others: what the paper leaves on him, once it is pressed on; the sheet, a little larger; and what is printed on it. */
  function layers() {
    if (!paper) return [];
    const { design, at: place, turn, size, wet, corner, front, left } = paper;
    const sheets = ['sheet', 'print'].map((layer) => ({ id: layer, layer, design, at: place, turn, size: size * (layer === 'sheet' ? SHEET : 1), wet, corner, front }));
    return left ? [{ id: 'new', design, at: place, turn, size, left: left.join('') }, ...sheets] : sheets;
  }

  function paint() {
    data.fill(0);
    own = [...list, ...layers()].map((one, i) => {
      const out = dirOf(one.at);
      const { east, north } = frameAt(out, one.turn);
      const long = RADIUS / one.size;
      const wear = one.wear ?? 0;
      uniforms.uTatOut.value[i].set(...out, own[i]?.id === one.id ? own[i].step : 0);
      uniforms.uTatRight.value[i].set(...east.map((x) => x * long), wear);
      uniforms.uTatUp.value[i].set(...north.map((x) => x * long));
      const [left, top] = [(i % COLUMNS) * GRID, Math.floor(i / COLUMNS) * GRID];
      if (one.layer) {
        for (let n = 0; n < GRID * GRID; n++) {
          const colour = sheetAt(one, n, FIRST[n]);
          // It shines a little, as white paper does under a lamp: his hand's own shadow lies on it.
          if (colour) data.set([...colour, KINDS.glow], ((top + Math.floor(n / GRID)) * width + left + (n % GRID)) * 4);
        }
        return { id: one.id, out, glitters: false, step: 0 };
      }
      pixelsOf(one.design).forEach((row, y) => [...row].forEach((letter, x) => {
        if (letter === '.') return;
        const n = y * GRID + x;
        const rest = parseInt(one.left[Math.floor((y * SPOTS) / GRID) * SPOTS + Math.floor((x * SPOTS) / GRID)], 16) / 15;
        const across = (k) => (((k + 0.5) / GRID) * 2 - 1) / long;
        spot.set(...along(along(out, east, across(x)), north, -across(y))).normalize();
        if (rest * (1 - CRACKS * wear) <= FIRST[n] * 0.98 || FIRST[(n + 97) % FIRST.length] < HAIRY[Math.max(0, hair.patches.levelAt(spot))]) return;
        data.set([...rgb[letter], KINDS[DOES[letter] ?? 'plain']], ((top + y) * width + left + x) * 4);
      }));
      return { id: one.id, out, glitters: pixelsOf(one.design).some((row) => /[SPV]/.test(row)), step: own[i]?.id === one.id ? own[i].step : 0 };
    });
    uniforms.uTatMany.value = own.length;
    texture.needsUpdate = true;
  }

  return {
    /** `state.tattoos.on`: { design, at, turn, size, wear, left } of each, the last one on top. */
    set(on) {
      list = on.slice(-MOST);
    },
    /**
     * The paper of one that is being put on him, or null: { design, at, turn, size, version } and, once it is pressed on, what src/tattoos/water.js has of it: { wet, corner,
     * front, left }. src/tattoos/sheet.js says how each spot of it looks. A new `version` draws it anew.
     */
    lay(to) {
      paper = to;
    },
    get count() {
      return list.length;
    },
    /** Changes with every change of what is on him. */
    get version() {
      return version;
    },
    /** Whether one may lie on what looks to `dir`: the marker is drawn over it there (body.js). */
    covers: (dir) => list.some((one, i) => own[i] && dot(dir.toArray(), own[i].out) > Math.cos((one.size * 1.5) / RADIUS + 0.1)),
    /** light: how light clean skin is painted; through: 0 …, how much light goes through him; object, camera: the angle one sees each at. */
    update({ light, through, object, camera, time }) {
      if (!list.length && !paper && !uniforms.uTatMany.value) return;
      const now = `${hair.version} ${list.map(({ id, left, wear, at: place, turn, size, design }) => [id, design, left, wear, place, turn, size]).join(' ')}`;
      const nowPaper = paper ? [paper.design, paper.at, paper.turn, paper.version].join(' ') : '';
      if (now !== key || nowPaper !== wasPaper) {
        if (now !== key) version++;
        [key, wasPaper] = [now, nowPaper];
        paint();
      }
      uniforms.uTatLight.value.set(light, 1.15 + 3 * through);
      own.forEach((one, i) => {
        v.set(...one.out).transformDirection(object.matrixWorld).transformDirection(camera.matrixWorldInverse);
        const seen = (Math.atan2(v.x, v.z) - Math.atan2(v.y, v.z)) / DEG / STEP;
        if (Math.abs(seen - one.step) > PLAY / 2) one.step = Math.round(seen);
        uniforms.uTatOut.value[i].w = one.step + (one.glitters ? Math.floor(time * RATE) : 0);
      });
    },
  };
}
