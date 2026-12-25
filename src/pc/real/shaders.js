import { Shader } from 'playcanvas';
import { BackSide, DoubleSide, GLSL3 } from 'three-core';

/** Our shaders, as they are written for three, through PlayCanvas's `Shader`. */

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
    if (!free.length) throw new Error(`no place for the attribute ${name}`);
    out.set(name, free[0]);
    taken.add(free[0]);
    if (!PLACES.has(name)) PLACES.set(name, free[0]);
  }
  return out;
}

const attributesOf = (source) => [...source.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '').matchAll(/\b(?:in|attribute)\s+(?:highp\s+|mediump\s+|lowp\s+)?\w+\s+([\w\s,]+);/g)].flatMap((found) => found[1].split(',').map((name) => name.trim()));

/** A material's text with all that three puts before it. → { key, vertex, fragment } */
export function textOf(material, isMany) {
  const defines = Object.entries(material.defines ?? {}).filter(([, value]) => value !== false).map(([name, value]) => `#define ${name} ${value}`).join('\n');
  const isOld = material.glslVersion !== GLSL3;
  const sides = lines(material.side === DoubleSide && '#define DOUBLE_SIDED', material.side === BackSide && '#define FLIP_SIDED');
  const vertex = lines('#version 300 es', '#define attribute in', '#define varying out', '#define texture2D texture', PRECISION, defines,
    isMany && '#define USE_INSTANCING', sides, VERTEX, isMany && 'in mat4 instanceMatrix;', material.vertexShader);
  const fragment = lines('#version 300 es', '#define varying in', '#define texture2D texture', '#define textureCube texture', PRECISION,
    isOld && 'layout(location = 0) out highp vec4 pc_fragColor;\n#define gl_FragColor pc_fragColor', defines, sides,
    material.alphaToCoverage && '#define ALPHA_TO_COVERAGE', FRAGMENT, material.fragmentShader);
  return { vertex, fragment };
}

/** → { shader, attributes: [[name, place]], used }: linked, but nobody has waited for it. */
export function makeProgram(device, { vertex, fragment }, name) {
  const names = [...new Set(attributesOf(vertex))];
  const attributes = [...placesFor(names)];
  const shader = new Shader(device, {
    name, shaderLanguage: 'glsl', attributes: Object.fromEntries(attributes.map(([key, place]) => [key, `ATTR${place}`])), vshader: vertex, fshader: fragment,
  });
  return { shader, attributes, used: 0, inputs: null };
}
