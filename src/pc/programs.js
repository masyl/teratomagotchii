import { Shader } from 'playcanvas';
import { BackSide, Color, DoubleSide, GLSL3, Matrix3 } from 'three-core';
import { CHUNKS, LIT, UNLIT } from './lit.js';

/** The shaders as they are written for three, through PlayCanvas's `Shader`: those of our own materials, and of three's own in our words (lit.js). */

const PRECISION = `precision highp float;
precision highp int;
${['sampler2D', 'samplerCube', 'sampler3D', 'sampler2DArray', 'isampler2D', 'usampler2D'].map((one) => `precision highp ${one};`).join('\n')}
#define HIGH_PRECISION`;

const VERTEX = `uniform mat4 modelMatrix;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform mat3 normalMatrix;
uniform vec3 cameraPosition;
uniform bool isOrthographic;
in vec3 position;
in vec3 normal;
in vec2 uv;`;

const FRAGMENT = `uniform mat4 viewMatrix;
uniform vec3 cameraPosition;
uniform bool isOrthographic;`;

const lines = (...all) => all.filter(Boolean).join('\n');
const definesOf = (all) => Object.entries(all).filter(([, value]) => value !== false && value !== undefined).map(([name, value]) => `#define ${name} ${value}`).join('\n');

/** `#include <name>`, also inside what is put in. */
const include = (source) => source.replace(/^[ \t]*#include +<(\w+)>/gm, (_, name) => {
  if (!(name in CHUNKS)) throw new Error(`PlayCanvas: there is no shader part "${name}" (src/pc/lit.js)`);
  return include(CHUNKS[name]);
});
/** The loops over lights, written out: a sampler in an array needs a constant index. */
const unroll = (source, defines) => source.replace(/#pragma unroll_loop_start\s+for \( int i = 0; i < (\w+); i \+\+ \) \{([\s\S]+?)\}\s+#pragma unroll_loop_end/g, (_, count, body) =>
  Array.from({ length: defines[count] ?? Number(count) }, (_, i) => `#define UNROLLED_LOOP_INDEX ${i}\n{${body.replaceAll('[ i ]', `[ ${i} ]`)}}\n#undef UNROLLED_LOOP_INDEX`).join('\n'));

/** Where an attribute goes, by its name: PlayCanvas ties a buffer to a place, not to a shader. 12 to 15 are where each of many stands. */
const PLACES = new Map([['position', 0], ['normal', 1], ['uv', 2], ['instanceMatrix', 12]]);
function placesFor(names) {
  const taken = new Set();
  const out = new Map();
  for (const name of names) if (PLACES.has(name) && !taken.has(PLACES.get(name))) out.set(name, PLACES.get(name)), taken.add(PLACES.get(name));
  for (const name of names) {
    if (out.has(name)) continue;
    const load = (slot) => [...PLACES.values()].filter((one) => one === slot).length;
    const free = [3, 4, 5, 6, 7, 8, 9, 10, 11].filter((slot) => !taken.has(slot)).sort((a, b) => load(a) - load(b));
    if (!free.length) throw new Error(`PlayCanvas: no place for the attribute ${name}`);
    out.set(name, free[0]);
    taken.add(free[0]);
    if (!PLACES.has(name)) PLACES.set(name, free[0]);
  }
  return out;
}

const attributesOf = (source) => [...source.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '').matchAll(/\b(?:in|attribute)\s+(?:highp\s+|mediump\s+|lowp\s+)?\w+\s+([\w\s,]+);/g)].flatMap((found) => found[1].split(',').map((name) => name.trim()));

/** What three's own materials can be told and lit.js does not know. */
const UNKNOWN = ['alphaMap', 'aoMap', 'bumpMap', 'displacementMap', 'envMap', 'lightMap', 'normalMap', 'specularMap', 'wireframe', 'alphaHash', 'dithering'];

/** One of three's own materials in the words of lit.js. count: of each kind of light; say(words): what will be missing. → { vertexShader, fragmentShader, defines, uniforms } */
function ownSource(material, count, say) {
  const isLit = Boolean(material.isMeshLambertMaterial);
  if (!isLit && !material.isMeshBasicMaterial && !material.isLineBasicMaterial) throw new Error(`PlayCanvas: ${material.type} is not known (src/pc/lit.js)`);
  for (const name of UNKNOWN) if (material[name]) say(`${name} of ${material.type} is not known (src/pc/lit.js)`);
  const defines = {
    USE_MAP: material.map ? '' : false, USE_EMISSIVEMAP: isLit && material.emissiveMap ? '' : false, FLAT_SHADED: material.flatShading ? '' : false,
    USE_ALPHATEST: material.alphaTest > 0 ? '' : false, OPAQUE: material.transparent ? false : '',
    ...(isLit && { NUM_POINT_LIGHTS: count.point, NUM_SPOT_LIGHTS: count.spot, NUM_DIR_LIGHTS: count.dir, NUM_HEMI_LIGHTS: count.hemi, NUM_SPOT_LIGHT_MAPS: count.map }),
  };
  /** A picture of the material, and how it lies on the surface. */
  function picture(name) {
    const matrix = new Matrix3();
    return {
      [name]: { get value() { return material[name]; } },
      [`${name}Transform`]: { get value() {
        const map = material[name];
        if (map.matrixAutoUpdate) map.updateMatrix();
        return matrix.copy(map.matrix);
      } },
    };
  }
  const emissive = new Color();
  const uniforms = {
    diffuse: { get value() { return material.color; } }, opacity: { get value() { return material.opacity; } }, alphaTest: { get value() { return material.alphaTest; } },
    ...(isLit && { emissive: { get value() { return emissive.copy(material.emissive).multiplyScalar(material.emissiveIntensity); } } }),
    ...(material.map && picture('map')), ...(isLit && material.emissiveMap && picture('emissiveMap')),
  };
  return { ...(isLit ? LIT : UNLIT), defines, uniforms };
}

/** A material's text with all that three puts before it, after the patch of the material (`onBeforeCompile`). → { vertex, fragment, uniforms } */
export function textOf(material, { isMany, count, renderer, say }) {
  const source = material.isShaderMaterial
    ? { vertexShader: material.vertexShader, fragmentShader: material.fragmentShader, defines: {}, uniforms: material.uniforms }
    : ownSource(material, count, say);
  Object.assign(source.defines, material.defines);
  material.onBeforeCompile(source, renderer);
  const defines = definesOf(source.defines);
  const isOld = material.glslVersion !== GLSL3;
  const sides = lines(material.side === DoubleSide && '#define DOUBLE_SIDED', material.side === BackSide && '#define FLIP_SIDED', material.vertexColors && '#define USE_COLOR');
  const vertex = lines('#version 300 es', '#define attribute in', '#define varying out', '#define texture2D texture', PRECISION, defines, isMany && '#define USE_INSTANCING', sides, VERTEX,
    material.vertexColors && 'in vec3 color;', isMany && 'in mat4 instanceMatrix;', unroll(include(source.vertexShader), source.defines));
  const fragment = lines('#version 300 es', '#define varying in', '#define texture2D texture', '#define textureCube texture', PRECISION,
    isOld && 'layout(location = 0) out highp vec4 pc_fragColor;\n#define gl_FragColor pc_fragColor', defines, sides,
    material.alphaToCoverage && '#define ALPHA_TO_COVERAGE', FRAGMENT, unroll(include(source.fragmentShader), source.defines));
  return { vertex, fragment, uniforms: source.uniforms };
}

/** Linked, but nobody has waited for it. `inputs` and the like are known once somebody has (index.js, ready). */
export class Program {
  constructor(device, { vertex, fragment }, name, isLit) {
    this.attributes = [...placesFor([...new Set(attributesOf(vertex))])];
    this.isLit = isLit;
    this.used = 0;
    this.inputs = null;
    this.shader = new Shader(device, {
      name, shaderLanguage: 'glsl', attributes: Object.fromEntries(this.attributes.map(([key, place]) => [key, `ATTR${place}`])), vshader: vertex, fshader: fragment,
    });
  }
  /** As three has it: what asks the card about a program wants this. */
  get program() {
    return this.shader.impl?.glProgram;
  }
}
