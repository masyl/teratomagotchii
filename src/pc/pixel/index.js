import * as THREE from 'three';
import {
  ADDRESS_CLAMP_TO_EDGE, ADDRESS_MIRRORED_REPEAT, ADDRESS_REPEAT, BLENDEQUATION_ADD, BLENDMODE_ONE, BLENDMODE_ONE_MINUS_SRC_ALPHA, BLENDMODE_SRC_ALPHA,
  BlendState, BUFFER_DYNAMIC, BUFFER_STATIC, CLEARFLAG_COLOR, CLEARFLAG_DEPTH, Color, CULLFACE_BACK, CULLFACE_FRONT, CULLFACE_NONE, DepthState, FILTER_LINEAR,
  FILTER_LINEAR_MIPMAP_LINEAR, FILTER_NEAREST, FRONTFACE_CCW, FRONTFACE_CW, FUNC_ALWAYS, FUNC_LESSEQUAL, IndexBuffer, INDEXFORMAT_UINT16, INDEXFORMAT_UINT32,
  PIXELFORMAT_DEPTH, PIXELFORMAT_R8, PIXELFORMAT_RG8, PIXELFORMAT_RGBA16F, PIXELFORMAT_RGBA32F, PIXELFORMAT_RGBA8, PIXELFORMAT_SRGBA8, PRIMITIVE_LINES,
  PRIMITIVE_TRIANGLES, RenderPass, RenderTarget, Shader, SHADERLANGUAGE_GLSL, Texture, TYPE_FLOAT32, TYPE_UINT16, TYPE_UINT8, VertexBuffer, VertexFormat, WebglGraphicsDevice,
} from 'playcanvas';
import { CHUNKS, LIT, UNLIT } from './lit.js';

/**
 * The pixel picture drawn by PlayCanvas (a trial, reached by `engine=pc` only). The game goes on describing its scene with three.js's math,
 * geometry and group classes, which touch no graphics card; this side reads that description and draws it on PlayCanvas's own graphics device,
 * with its shaders, buffers, textures, render targets and passes. It answers to the few calls that render/, stable/, room/glass.js and
 * objects/figures.js make on a renderer, so none of them knows which engine draws.
 */

/** Where each attribute goes, by its name in the game's shaders. The four well-known ones, then the free places in the order they are met. */
const PLACES = new Map([['position', 'POSITION'], ['normal', 'NORMAL'], ['uv', 'TEXCOORD0'], ['color', 'COLOR']]);
const FREE = ['ATTR2', 'ATTR3', 'ATTR6', 'ATTR7', 'ATTR8', 'ATTR9', 'ATTR10', 'ATTR11', 'ATTR12', 'ATTR13', 'ATTR14', 'ATTR15'];
function placeOf(name) {
  if (!PLACES.has(name)) {
    const place = FREE[PLACES.size - 4];
    if (!place) throw new Error(`pc: no place left for the attribute "${name}"`);
    PLACES.set(name, place);
  }
  return PLACES.get(name);
}

const VERTEX_HEAD = `#version 300 es
#define attribute in
#define varying out
#define texture2D texture
precision highp float;
precision highp int;
precision highp sampler2DArray;
uniform mat4 modelMatrix, modelViewMatrix, projectionMatrix, viewMatrix;
uniform mat3 normalMatrix;
uniform vec3 cameraPosition;
attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;
#ifdef USE_COLOR
attribute vec3 color;
#endif
`;
const FRAGMENT_HEAD = `#version 300 es
#define varying in
#define texture2D texture
precision highp float;
precision highp int;
precision highp sampler2DArray;
uniform mat4 viewMatrix;
uniform vec3 cameraPosition;
`;
const FRAGMENT_OUT = 'layout(location = 0) out highp vec4 pc_fragColor;\n#define gl_FragColor pc_fragColor\n';

const definesOf = (defines) => Object.entries(defines).filter(([, value]) => value !== false && value !== undefined).map(([name, value]) => `#define ${name} ${value}\n`).join('');
/** `#include <name>`, also inside what is put in. */
const include = (source) => source.replace(/^[ \t]*#include +<(\w+)>/gm, (_, name) => {
  if (!(name in CHUNKS)) throw new Error(`pc: there is no shader part "${name}"`);
  return include(CHUNKS[name]);
});
/** The loops over lights, written out: a sampler in an array needs a constant index. */
const unroll = (source, defines) => source.replace(/#pragma unroll_loop_start\s+for \( int i = 0; i < (\w+); i \+\+ \) \{([\s\S]+?)\}\s+#pragma unroll_loop_end/g, (_, count, body) =>
  Array.from({ length: defines[count] ?? Number(count) }, (_, i) => `#define UNROLLED_LOOP_INDEX ${i}\n{${body.replaceAll('[ i ]', `[ ${i} ]`)}}\n#undef UNROLLED_LOOP_INDEX`).join('\n'));

/** The names a vertex shader declares as attributes. */
const attributesOf = (source) => [...source.replace(/\/\/.*$/gm, '').matchAll(/^\s*(?:attribute|in)\s+\w+\s+([^;]+);/gm)].flatMap(([, names]) => names.split(',').map((name) => name.trim()));

const FILTERS = new Map([[THREE.NearestFilter, FILTER_NEAREST], [THREE.LinearFilter, FILTER_LINEAR], [THREE.LinearMipmapLinearFilter, FILTER_LINEAR_MIPMAP_LINEAR]]);
const WRAPS = new Map([[THREE.RepeatWrapping, ADDRESS_REPEAT], [THREE.ClampToEdgeWrapping, ADDRESS_CLAMP_TO_EDGE], [THREE.MirroredRepeatWrapping, ADDRESS_MIRRORED_REPEAT]]);
const SIDES = new Map([[THREE.FrontSide, CULLFACE_BACK], [THREE.BackSide, CULLFACE_FRONT], [THREE.DoubleSide, CULLFACE_NONE]]);
const BLENDS = {
  none: BlendState.NOBLEND,
  normal: new BlendState(true, BLENDEQUATION_ADD, BLENDMODE_SRC_ALPHA, BLENDMODE_ONE_MINUS_SRC_ALPHA, BLENDEQUATION_ADD, BLENDMODE_ONE, BLENDMODE_ONE_MINUS_SRC_ALPHA),
  add: new BlendState(true, BLENDEQUATION_ADD, BLENDMODE_SRC_ALPHA, BLENDMODE_ONE, BLENDEQUATION_ADD, BLENDMODE_ONE, BLENDMODE_ONE),
};
const FORMATS = new Map([[THREE.UnsignedByteType, PIXELFORMAT_RGBA8], [THREE.HalfFloatType, PIXELFORMAT_RGBA16F], [THREE.FloatType, PIXELFORMAT_RGBA32F]]);
const TYPES = new Map([[Float32Array, TYPE_FLOAT32], [Uint8Array, TYPE_UINT8], [Uint16Array, TYPE_UINT16]]);

function formatOf(texture) {
  if (texture.format === THREE.RedFormat) return PIXELFORMAT_R8;
  if (texture.format === THREE.RGFormat) return PIXELFORMAT_RG8;
  const format = FORMATS.get(texture.type);
  if (format === undefined || texture.format !== THREE.RGBAFormat) throw new Error(`pc: a texture of format ${texture.format}, type ${texture.type}`);
  return format === PIXELFORMAT_RGBA8 && texture.colorSpace === THREE.SRGBColorSpace ? PIXELFORMAT_SRGBA8 : format;
}
const samplingOf = (texture) => ({
  minFilter: FILTERS.get(texture.minFilter) ?? FILTER_NEAREST, magFilter: FILTERS.get(texture.magFilter) ?? FILTER_NEAREST,
  addressU: WRAPS.get(texture.wrapS), addressV: WRAPS.get(texture.wrapT), mipmaps: texture.generateMipmaps,
});

/** Draws what it is given to `run` in a pass of PlayCanvas's own. */
class Pass extends RenderPass {
  run = null;
  execute() {
    this.run?.();
  }
}

/** three's value of a uniform → what the device takes. Numbers and textures go as they are. */
function converter(value) {
  if (value?.isMatrix4 || value?.isMatrix3) {
    const out = new Float32Array(value.elements.length);
    return (v) => (out.set(v.elements), out);
  }
  if (value?.toArray) {
    const out = new Float32Array(value.isColor ? 3 : value.toArray().length);
    return (v) => (v.toArray(out), out);
  }
  if (Array.isArray(value)) {
    const each = typeof value[0] === 'number' ? 1 : value[0].isColor ? 3 : value[0].toArray().length;
    const out = new Float32Array(value.length * each);
    return each === 1 ? (v) => (out.set(v), out) : (v) => {
      for (let i = 0; i < v.length; i++) v[i].toArray(out, i * each);
      return out;
    };
  }
  return null;
}

const _screen = new THREE.Matrix4();
const _frustum = new THREE.Frustum();
const _v = new THREE.Vector4();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _color = new THREE.Color();
const byMaterial = (a, b) => a.order - b.order || a.object.renderOrder - b.object.renderOrder || a.material.id - b.material.id || a.z - b.z || a.object.id - b.object.id;
const fromBehind = (a, b) => a.order - b.order || a.object.renderOrder - b.object.renderOrder || b.z - a.z || a.object.id - b.object.id;

export class PcRenderer {
  constructor({ canvas }) {
    this.domElement = canvas;
    this.device = new WebglGraphicsDevice(canvas, { alpha: false, depth: false, stencil: false, antialias: false, xrCompatible: false });
    // The engine takes a triangle's flat values from its first corner, the game's shaders (stable/texels.js) mean the last, as WebGL has it.
    const { gl } = this.device;
    const corner = gl.getExtension('WEBGL_provoking_vertex');
    corner?.provokingVertexWEBGL(corner.LAST_VERTEX_CONVENTION_WEBGL);
    this.capabilities = { maxTextureSize: this.device.maxTextureSize };
    this.debug = { onShaderError: null };
    this.info = { render: { calls: 0, triangles: 0, frame: 0 } };
    this._target = null;
    this._clear = { color: new THREE.Color(0), alpha: 1 };
    this._passes = new WeakMap();
    this._targets = new WeakMap();
    this._textures = new WeakMap();
    this._buffers = new WeakMap();
    this._geometries = new WeakSet();
    this._programs = new Map(); // the text of both shaders → Shader
    this._materials = new WeakMap();
    this._inFrame = false;
    this._scope = (name) => this.device.scope.resolve(name);
    const named = ['modelMatrix', 'modelViewMatrix', 'normalMatrix', 'projectionMatrix', 'viewMatrix', 'cameraPosition'];
    this._common = Object.fromEntries(named.map((name) => [name, { scope: this._scope(name), out: new Float32Array(name === 'cameraPosition' ? 3 : name === 'normalMatrix' ? 9 : 16) }]));
    this._black = new Texture(this.device, { width: 1, height: 1, format: PIXELFORMAT_RGBA8, mipmaps: false, minFilter: FILTER_NEAREST, magFilter: FILTER_NEAREST, levels: [new Uint8Array(4)] });
    this._primitive = { type: PRIMITIVE_TRIANGLES, base: 0, count: 0, indexed: false };
  }

  // --- What render/, stable/, room/glass.js, render/snapshot.js and objects/figures.js call ---

  setPixelRatio() {}
  setSize(width, height) {
    this.device.setResolution(width, height);
  }
  getContext() {
    return this.device.gl;
  }
  setRenderTarget(target) {
    this._target = target;
  }
  getRenderTarget() {
    return this._target;
  }
  setClearColor(color, alpha = 1) {
    this._clear.color.set(color);
    this._clear.alpha = alpha;
  }
  getClearColor(out) {
    return out.copy(this._clear.color);
  }
  getClearAlpha() {
    return this._clear.alpha;
  }
  initRenderTarget(target) {
    this._targetOf(target);
  }

  clear() {
    this._pass(() => {});
  }

  readRenderTargetPixels(target, x, y, w, h, out) {
    const { device } = this;
    device.setRenderTarget(this._targetOf(target));
    device.updateBegin();
    device.readPixels(x, y, w, h, out);
    device.updateEnd();
  }

  render(scene, camera) {
    if (scene.matrixWorldAutoUpdate) scene.updateMatrixWorld();
    if (!camera.parent && camera.matrixWorldAutoUpdate) camera.updateMatrixWorld();
    _frustum.setFromProjectionMatrix(_screen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const list = { opaque: [], transparent: [], lights: [] };
    this._collect(scene, camera, 0, list);
    list.opaque.sort(byMaterial);
    list.transparent.sort(fromBehind);
    const items = [...list.opaque, ...list.transparent];
    const lights = this._lights(list.lights, camera);
    // All programs first: the driver compiles them side by side, and waits are only at the first draw of each.
    for (const item of items) item.program = this._programOf(item.material, lights);

    this._pass(() => {
      const { projectionMatrix, viewMatrix, cameraPosition } = this._common;
      projectionMatrix.out.set(camera.projectionMatrix.elements);
      viewMatrix.out.set(camera.matrixWorldInverse.elements);
      _a.setFromMatrixPosition(camera.matrixWorld).toArray(cameraPosition.out);
      for (const { scope, out } of [projectionMatrix, viewMatrix, cameraPosition]) scope.setValue(out);
      let worn = null;
      for (const item of items) {
        item.object.onBeforeRender(this, scene, camera, item.object.geometry, item.material, null);
        this._draw(item, camera, item.program === worn);
        worn = item.program;
      }
    }, scene.background);
  }

  // --- Passes and targets ---

  /** Clears as three.js does, over the scissor of the target, then `run`. */
  _pass(run, background = null) {
    const { device, _target: target } = this;
    // Everything until the canvas is drawn is one frame of the device.
    if (!this._inFrame) device.frameStart();
    this._inFrame = true;
    const to = target ? this._targetOf(target) : device.backBuffer;
    let pass = this._passes.get(to);
    if (!pass) {
      pass = new Pass(device);
      pass.init(target ? to : null);
      this._passes.set(to, pass);
    }
    const { r, g, b } = _color.copy(background ?? this._clear.color);
    const a = background ? 1 : this._clear.alpha;
    const part = target?.scissorTest ? target.scissor : null;
    if (part) {
      pass.setClearColor(undefined);
      pass.setClearDepth(undefined);
    } else {
      this._clearColor ??= new Color();
      pass.setClearColor(this._clearColor.set(r, g, b, a));
      if (!target || target.depthBuffer) pass.setClearDepth(1);
    }
    pass.run = () => {
      if (part) {
        device.setViewport(target.viewport.x, target.viewport.y, target.viewport.z, target.viewport.w);
        device.setScissor(part.x, part.y, part.z, part.w);
        device.clear({ flags: CLEARFLAG_COLOR | (target.depthBuffer ? CLEARFLAG_DEPTH : 0), color: [r, g, b, a], depth: 1 });
      }
      run();
    };
    pass.render();
    if (target) return;
    device.frameEnd();
    this._inFrame = false;
  }

  _targetOf(target) {
    let made = this._targets.get(target);
    if (made) return made;
    const { width, height, texture, depthTexture, depthBuffer } = target;
    const picture = (of, format) => new Texture(this.device, { name: 'target', width, height, format, ...samplingOf(of), addressU: ADDRESS_CLAMP_TO_EDGE, addressV: ADDRESS_CLAMP_TO_EDGE, mipmaps: false });
    const colorBuffer = picture(texture, formatOf(texture));
    const depth = depthTexture ? picture(depthTexture, PIXELFORMAT_DEPTH) : null;
    made = new RenderTarget({ colorBuffer, ...(depth ? { depthBuffer: depth } : { depth: depthBuffer }), stencil: false, samples: 1 });
    this._targets.set(target, made);
    this._textures.set(texture, { made: colorBuffer });
    if (depth) this._textures.set(depthTexture, { made: depth });
    this.device.initRenderTarget(made);
    // That bound its framebuffer: within a pass, the one of the pass comes back.
    if (this.device.insideRenderPass) this.device.updateBegin();
    const drop = () => {
      target.removeEventListener('dispose', drop);
      this._targets.delete(target);
      this._textures.delete(texture);
      if (depthTexture) this._textures.delete(depthTexture);
      made.destroyTextureBuffers();
      made.destroy();
    };
    target.addEventListener('dispose', drop);
    return made;
  }

  _textureOf(texture) {
    if (!texture) return this._black;
    if (texture.isRenderTargetTexture || texture.isDepthTexture) {
      if (!this._textures.has(texture)) this._targetOf(texture.renderTarget);
      return this._textures.get(texture).made;
    }
    let entry = this._textures.get(texture);
    const { image } = texture;
    if (entry && entry.version === texture.version) return entry.made;
    if (!image) return this._black;
    const { width, height } = image;
    if (entry && (entry.made.width !== width || entry.made.height !== height)) {
      entry.made.destroy();
      entry = null;
    }
    if (!entry) {
      const options = { name: texture.name, width, height, format: formatOf(texture), flipY: texture.flipY, premultiplyAlpha: texture.premultiplyAlpha, ...samplingOf(texture) };
      if (texture.isDataArrayTexture) options.arrayLength = image.depth;
      if (image.data && !texture.isDataArrayTexture) options.levels = [image.data];
      entry = { made: new Texture(this.device, options) };
      if (!this._textures.has(texture)) {
        texture.addEventListener('dispose', () => {
          this._textures.get(texture)?.made.destroy();
          this._textures.delete(texture);
        });
      }
      this._textures.set(texture, entry);
      if (!image.data) entry.made.setSource(image);
    } else if (image.data) entry.made.upload();
    else entry.made.setSource(image);
    entry.version = texture.version;
    return entry.made;
  }

  // --- What is drawn ---

  _collect(object, camera, order, list) {
    if (!object.visible) return;
    if (object.layers.test(camera.layers)) {
      if (object.isGroup) order = object.renderOrder;
      else if (object.isLight) list.lights.push(object);
      else if ((object.isMesh || object.isLine) && (!object.frustumCulled || _frustum.intersectsObject(object))) {
        const { geometry, material } = object;
        if (!geometry.boundingSphere) geometry.computeBoundingSphere();
        _v.copy(geometry.boundingSphere.center).applyMatrix4(object.matrixWorld).applyMatrix4(_screen);
        const add = (one, group) => one?.visible && (one.transparent ? list.transparent : list.opaque).push({ object, material: one, group, order, z: _v.z, program: null });
        // A box may wear another material on each face.
        if (Array.isArray(material)) for (const group of geometry.groups) add(material[group.materialIndex], group);
        else add(material, null);
      }
    }
    for (const child of object.children) this._collect(child, camera, order, list);
  }

  /** The lights in the frame of the camera, given to the scope; → how many of each, for the programs. */
  _lights(lights, camera) {
    const view = camera.matrixWorldInverse;
    const count = { point: 0, spot: 0, dir: 0, hemi: 0, map: 0 };
    const maps = [];
    const give = (name, value) => this._scope(name).setValue(value);
    const ambient = [0, 0, 0];
    // Those with a picture come first (the sun): the shader finds its picture by the number of the light.
    for (const light of lights.sort((a, b) => (b.map ? 1 : 0) - (a.map ? 1 : 0))) {
      const { color, intensity } = light;
      const tone = [color.r * intensity, color.g * intensity, color.b * intensity];
      _a.setFromMatrixPosition(light.matrixWorld);
      if (light.isHemisphereLight) {
        const name = `hemisphereLights[${count.hemi++}]`;
        give(`${name}.direction`, _a.transformDirection(view).toArray());
        give(`${name}.skyColor`, tone);
        give(`${name}.groundColor`, light.groundColor.toArray().map((v) => v * intensity));
      } else if (light.isPointLight) {
        const name = `pointLights[${count.point++}]`;
        give(`${name}.position`, _a.applyMatrix4(view).toArray());
        give(`${name}.color`, tone);
        give(`${name}.distance`, light.distance);
        give(`${name}.decay`, light.decay);
      } else if (light.isSpotLight || light.isDirectionalLight) {
        const direction = _b.copy(_a).sub(_v.setFromMatrixPosition(light.target.matrixWorld)).transformDirection(view).toArray();
        const name = light.isSpotLight ? `spotLights[${count.spot++}]` : `directionalLights[${count.dir++}]`;
        give(`${name}.direction`, direction);
        give(`${name}.color`, tone);
        if (!light.isSpotLight) continue;
        give(`${name}.position`, _a.applyMatrix4(view).toArray());
        give(`${name}.distance`, light.distance);
        give(`${name}.decay`, light.decay);
        give(`${name}.coneCos`, Math.cos(light.angle));
        give(`${name}.penumbraCos`, Math.cos(light.angle * (1 - light.penumbra)));
        if (light.map) {
          light.shadow.updateMatrices(light);
          maps.push(light);
        }
      } else if (light.isAmbientLight) tone.forEach((v, i) => (ambient[i] += v));
    }
    count.map = maps.length;
    give('ambientLightColor', ambient);
    if (maps.length) {
      give('spotLightMap[0]', maps.map((light) => this._textureOf(light.map)));
      give('spotLightMatrix[0]', new Float32Array(maps.flatMap((light) => light.shadow.matrix.elements)));
    }
    return { count, key: Object.values(count).join() };
  }

  /** The program of a material under these lights, with its uniforms: { shader, uniforms, … }. */
  _programOf(material, lights) {
    let all = this._materials.get(material);
    if (!all || all.version !== material.version) {
      if (!all) material.addEventListener('dispose', () => this._materials.delete(material));
      all = { version: material.version, by: new Map() };
      this._materials.set(material, all);
    }
    const isLit = material.isMeshLambertMaterial === true;
    const key = isLit ? lights.key : '';
    let program = all.by.get(key);
    if (program) return program;

    const defines = { ...material.defines };
    const source = { vertexShader: material.vertexShader, fragmentShader: material.fragmentShader, uniforms: material.uniforms };
    if (!material.isShaderMaterial) {
      const { count } = lights;
      if (material.map) defines.USE_MAP = '';
      if (isLit && material.emissiveMap) defines.USE_EMISSIVEMAP = '';
      if (material.vertexColors) defines.USE_COLOR = '';
      if (material.flatShading) defines.FLAT_SHADED = '';
      if (material.side === THREE.DoubleSide) defines.DOUBLE_SIDED = '';
      if (material.alphaTest > 0) defines.USE_ALPHATEST = '';
      if (!material.transparent) defines.OPAQUE = '';
      if (isLit) Object.assign(defines, { NUM_POINT_LIGHTS: count.point, NUM_SPOT_LIGHTS: count.spot, NUM_DIR_LIGHTS: count.dir, NUM_HEMI_LIGHTS: count.hemi, NUM_SPOT_LIGHT_MAPS: count.map });
      /** A picture of the material, and how it lies on the surface. */
      const picture = (name) => {
        if (!material[name]) return null;
        const matrix = new THREE.Matrix3();
        return {
          [name]: { get value() { return material[name]; } },
          [`${name}Transform`]: { get value() {
            if (material[name].matrixAutoUpdate) material[name].updateMatrix();
            return matrix.copy(material[name].matrix);
          } },
        };
      };
      const emissive = new THREE.Color();
      source.uniforms = {
        diffuse: { value: material.color }, opacity: { get value() { return material.opacity; } },
        ...(isLit && { emissive: { get value() { return emissive.copy(material.emissive).multiplyScalar(material.emissiveIntensity); } } }),
        ...(material.alphaTest > 0 && { alphaTest: { get value() { return material.alphaTest; } } }),
        ...picture('map'),
        ...(isLit && picture('emissiveMap')),
      };
      Object.assign(source, isLit ? LIT : UNLIT);
    }
    material.onBeforeCompile(source, this);

    const isGlsl3 = material.glslVersion === THREE.GLSL3;
    // The defines go under the first line, which must be the version.
    const under = (head, more) => head.replace('\n', `\n${definesOf(defines)}${more}`);
    const vertex = under(VERTEX_HEAD, '') + unroll(include(source.vertexShader), defines);
    const fragment = under(FRAGMENT_HEAD, isGlsl3 ? '' : FRAGMENT_OUT) + unroll(include(source.fragmentShader), defines);
    const text = `${vertex}\n${fragment}`;
    if (!this._programs.has(text)) {
      const names = attributesOf(vertex);
      const shader = new Shader(this.device, {
        name: material.name || material.type, shaderLanguage: SHADERLANGUAGE_GLSL, vshader: vertex, fshader: fragment,
        attributes: Object.fromEntries(names.map((name) => [name, placeOf(name)])),
      });
      this._programs.set(text, { shader, names, normals: /\bnormalMatrix\b/.test(source.vertexShader) && !('FLAT_SHADED' in defines) });
    }
    program = { ...this._programs.get(text), uniforms: [], textures: [] };
    for (const [name, uniform] of Object.entries(source.uniforms)) {
      const { value } = uniform;
      if (value?.isTexture || value === null || value === undefined) program.textures.push([this._scope(name), uniform]);
      else {
        const convert = converter(value);
        program.uniforms.push([this._scope(Array.isArray(value) ? `${name}[0]` : name), uniform, convert]);
      }
    }
    all.by.set(key, program);
    return program;
  }

  _bufferOf(attribute, name) {
    let entry = this._buffers.get(attribute);
    if (!entry || entry.made.numBytes !== attribute.array.byteLength) {
      entry?.made.destroy();
      const { array, itemSize, normalized, count } = attribute;
      const type = TYPES.get(array.constructor);
      if (type === undefined) throw new Error(`pc: the attribute "${name}" is a ${array.constructor.name}`);
      this._formats ??= new Map();
      const key = `${placeOf(name)} ${itemSize} ${type} ${normalized}`;
      if (!this._formats.has(key)) this._formats.set(key, new VertexFormat(this.device, [{ semantic: placeOf(name), components: itemSize, type, normalize: normalized }]));
      const usage = attribute.usage === THREE.StaticDrawUsage && attribute.version === 0 ? BUFFER_STATIC : BUFFER_DYNAMIC;
      entry = { made: new VertexBuffer(this.device, this._formats.get(key), count, { usage, data: array }) };
      this._buffers.set(attribute, entry);
    } else if (entry.version !== attribute.version) {
      if (attribute.updateRanges.length) {
        for (const { start, count } of attribute.updateRanges) entry.made.unlock(start * attribute.array.BYTES_PER_ELEMENT, count * attribute.array.BYTES_PER_ELEMENT);
        attribute.clearUpdateRanges();
      } else entry.made.setData(attribute.array);
    }
    entry.version = attribute.version;
    return entry.made;
  }

  _indexOf(index) {
    let entry = this._buffers.get(index);
    if (!entry) {
      const { array } = index;
      entry = { made: new IndexBuffer(this.device, array instanceof Uint32Array ? INDEXFORMAT_UINT32 : INDEXFORMAT_UINT16, array.length, BUFFER_STATIC, array) };
      this._buffers.set(index, entry);
    } else if (entry.version !== index.version) entry.made.setData(index.array);
    entry.version = index.version;
    return entry.made;
  }

  /** What a geometry has on the card goes with it. (What another one shares is made again when that is drawn.) */
  _watch(geometry) {
    if (this._geometries.has(geometry)) return;
    this._geometries.add(geometry);
    geometry.addEventListener('dispose', () => {
      for (const attribute of [...Object.values(geometry.attributes), geometry.index]) {
        if (!attribute) continue;
        this._buffers.get(attribute)?.made.destroy();
        this._buffers.delete(attribute);
      }
    });
  }

  _draw({ object, material, group, program }, camera, isSame) {
    const { device, _common: common } = this;
    const { geometry } = object;
    const { shader, names } = program;

    object.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, object.matrixWorld);
    common.modelMatrix.out.set(object.matrixWorld.elements);
    common.modelViewMatrix.out.set(object.modelViewMatrix.elements);
    common.modelMatrix.scope.setValue(common.modelMatrix.out);
    common.modelViewMatrix.scope.setValue(common.modelViewMatrix.out);
    if (program.normals) {
      common.normalMatrix.out.set(object.normalMatrix.getNormalMatrix(object.modelViewMatrix).elements);
      common.normalMatrix.scope.setValue(common.normalMatrix.out);
    }
    if (!isSame) {
      for (const [scope, uniform, convert] of program.uniforms) scope.setValue(convert ? convert(uniform.value) : uniform.value);
      for (const [scope, uniform] of program.textures) scope.setValue(this._textureOf(uniform.value));
      device.setShader(shader);
      device.setBlendState(material.blending === THREE.AdditiveBlending ? BLENDS.add : material.transparent && material.blending === THREE.NormalBlending ? BLENDS.normal : BLENDS.none);
      device.setDepthState(this._depthOf(material));
      device.setCullMode(SIDES.get(material.side));
    }
    device.setFrontFace(object.matrixWorld.determinantAffine() < 0 ? FRONTFACE_CW : FRONTFACE_CCW);

    this._watch(geometry);
    for (const name of names) {
      const attribute = geometry.attributes[name];
      if (attribute) device.setVertexBuffer(this._bufferOf(attribute, name));
    }
    const { index, drawRange } = geometry;
    const total = index ? index.count : geometry.attributes.position.count;
    const primitive = this._primitive;
    primitive.type = object.isLineSegments ? PRIMITIVE_LINES : PRIMITIVE_TRIANGLES;
    const first = Math.max(drawRange.start, group?.start ?? 0);
    primitive.base = first;
    primitive.count = Math.max(0, Math.min(total, drawRange.start + drawRange.count, group ? group.start + group.count : Infinity) - first);
    primitive.indexed = !!index;
    const indices = index ? this._indexOf(index) : null;
    // A clear thing that is seen from both sides: what is behind first.
    const twice = material.transparent && material.side === THREE.DoubleSide && material.forceSinglePass === false;
    if (twice) {
      device.setCullMode(CULLFACE_FRONT);
      device.draw(primitive, indices, undefined, undefined, true, false); // the buffers stay for the second
      device.setCullMode(CULLFACE_BACK);
    }
    device.draw(primitive, indices, undefined, undefined, !twice, true);
    if (twice) device.setCullMode(CULLFACE_NONE);
    if (shader.failed) throw new Error(`pc: the shader "${shader.name}" does not compile`);
    this.info.render.calls++;
    this.info.render.triangles += primitive.count / 3;
  }

  _depthOf({ depthTest, depthWrite, polygonOffset, polygonOffsetFactor, polygonOffsetUnits }) {
    this._depths ??= new Map();
    const key = `${depthTest} ${depthWrite} ${polygonOffset && `${polygonOffsetFactor} ${polygonOffsetUnits}`}`;
    if (!this._depths.has(key)) {
      const state = new DepthState(depthTest ? FUNC_LESSEQUAL : FUNC_ALWAYS, depthTest && depthWrite);
      if (polygonOffset) [state.depthBiasSlope, state.depthBias] = [polygonOffsetFactor, polygonOffsetUnits];
      this._depths.set(key, state);
    }
    return this._depths.get(key);
  }
}

export const createRenderer = (options) => new PcRenderer(options);
