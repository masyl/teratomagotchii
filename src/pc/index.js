import {
  BUFFER_DYNAMIC, BUFFER_STATIC, CLEARFLAG_COLOR, CLEARFLAG_DEPTH, CLEARFLAG_STENCIL, CULLFACE_BACK, CULLFACE_FRONT, CULLFACE_NONE, FRONTFACE_CCW, FRONTFACE_CW, INDEXFORMAT_UINT16,
  INDEXFORMAT_UINT32, INDEXFORMAT_UINT8, IndexBuffer, PRIMITIVE_LINELOOP, PRIMITIVE_LINES, PRIMITIVE_LINESTRIP, PRIMITIVE_POINTS, PRIMITIVE_TRIANGLES, RenderPass, TYPE_FLOAT32, TYPE_INT16,
  TYPE_INT32, TYPE_INT8, TYPE_UINT16, TYPE_UINT32, TYPE_UINT8, VertexBuffer, VertexFormat, WebglGraphicsDevice,
} from 'playcanvas';
import { BackSide, Color, DoubleSide, Frustum, LinearSRGBColorSpace, Matrix4, StaticDrawUsage, Vector4, WebGLCoordinateSystem } from 'three-core';
import { createLights, isOfLights } from './lights.js';
import { Program, textOf } from './programs.js';
import { statesOf } from './states.js';
import { createTextures, listed } from './textures.js';
import { createWatch } from './watch.js';

/**
 * PlayCanvas in the place of three's `WebGLRenderer` (ARCHITECTURE §5.1): the same methods, as far as the two 3D views use them, and the same picture. Everything that goes to
 * the card goes through PlayCanvas's device: its shaders, textures, targets, buffers and states. The scenes, their materials, lights and shaders stay as they are, written once.
 *
 * What it does not know, it says in the console, once, and goes on without; what cannot be drawn at all (a picture in an unknown format, one of three's materials that is not in
 * lit.js) it throws.
 */

const TYPES = new Map([[Int8Array, TYPE_INT8], [Uint8Array, TYPE_UINT8], [Uint8ClampedArray, TYPE_UINT8], [Int16Array, TYPE_INT16], [Uint16Array, TYPE_UINT16], [Int32Array, TYPE_INT32], [Uint32Array, TYPE_UINT32], [Float32Array, TYPE_FLOAT32]]);
const INDEXES = new Map([[Uint8Array, INDEXFORMAT_UINT8], [Uint16Array, INDEXFORMAT_UINT16], [Uint32Array, INDEXFORMAT_UINT32]]);
const OF_OBJECT = new Set(['modelMatrix', 'modelViewMatrix', 'normalMatrix']);
const OF_CAMERA = new Set(['projectionMatrix', 'viewMatrix', 'cameraPosition', 'isOrthographic']);

const NONE = { point: 0, spot: 0, dir: 0, hemi: 0, map: 0, key: '' };

/** One number after the other from what three takes as a value: vectors, colours, matrices, lists of them. → is any of them new */
function write(to, from, at = 0) {
  if (from.isColor) return put(to, at, from.r) + put(to, at + 1, from.g) + put(to, at + 2, from.b);
  if (from.elements) from = from.elements;
  else if (from.isVector4 || from.isQuaternion) return put(to, at, from.x) + put(to, at + 1, from.y) + put(to, at + 2, from.z) + put(to, at + 3, from.w);
  else if (from.isVector3) return put(to, at, from.x) + put(to, at + 1, from.y) + put(to, at + 2, from.z);
  else if (from.isVector2) return put(to, at, from.x) + put(to, at + 1, from.y);
  let isNew = 0;
  if (typeof from[0] === 'number') {
    for (let i = 0; i < from.length; i++) isNew += put(to, at + i, from[i]);
    return isNew;
  }
  const step = from.length ? sizeOf(from[0]) : 0;
  for (let i = 0; i < from.length; i++) isNew += write(to, from[i], at + i * step);
  return isNew;
}
function put(to, at, value) {
  if (to[at] === value || to[at] === Math.fround(value)) return 0;
  to[at] = value;
  return 1;
}
const sizeOf = (value) => (value.isColor || value.isVector3 ? 3 : value.isVector4 || value.isQuaternion ? 4 : value.isVector2 ? 2 : value.elements ? value.elements.length : typeof value[0] === 'number' ? value.length : value.length * sizeOf(value[0]));

const byShader = (a, b) => a.rank - b.rank || a.order - b.order || a.material.id - b.material.id || a.many - b.many || a.z - b.z || a.object.id - b.object.id;
const fromBehind = (a, b) => a.rank - b.rank || a.order - b.order || b.z - a.z || a.object.id - b.object.id;

export class Renderer {
  constructor({ canvas = document.createElement('canvas'), alpha = false, antialias = false, depth = true, powerPreference = 'default' } = {}) {
    const device = (this.device = new WebglGraphicsDevice(canvas, { alpha, antialias, powerPreference, depth, stencil: false, xrCompatible: false }));
    this.domElement = canvas;
    this.isPlayCanvas = true;
    this.autoClear = true;
    this.outputColorSpace = LinearSRGBColorSpace;
    this.capabilities = { maxTextureSize: device.maxTextureSize };
    this.debug = { onShaderError: null };
    /** (why): a shader that the card does not take. What wears it is not drawn. */
    this.onBroken = null;
    this.info = { autoReset: true, memory: { geometries: 0, textures: 0 }, render: { frame: 0, calls: 0, triangles: 0, points: 0, lines: 0 }, programs: [], reset: () => Object.assign(this.info.render, { calls: 0, triangles: 0, points: 0, lines: 0 }) };
    const gl = device.gl;
    const { info } = this;
    const told = new Set();
    function say(words) {
      if (!told.has(words)) console.error(`PlayCanvas: ${words}`);
      told.add(words);
    }
    const watch = createWatch();
    const textures = createTextures(device, info, watch);
    const lights = createLights(device, textures, say);
    const buffers = new WeakMap();
    const shapes = new WeakSet();
    /** By their whole text. */
    const programs = new Map();
    const materials = new WeakMap();
    let count_ = 0;
    const lists = [];
    const eye = new Matrix4();
    const frustum = new Frustum();
    const spot = new Vector4();
    const clearing = { colour: new Color(0, 0, 0), alpha: alpha ? 0 : 1 };
    const primitive = { type: PRIMITIVE_TRIANGLES, base: 0, count: 0, indexed: false };
    let deep = 0;
    let ratio = 1;
    const size = { w: canvas.width, h: canvas.height };
    /** Where it draws now: three's target, its layer, its smaller copy, PlayCanvas's target. */
    const now = { target: null, layer: 0, mip: 0, it: null };
    /** Targets that are being drawn into, a picture inside a picture last. */
    const under = [];
    const area = new Vector4(0, 0, size.w, size.h);
    let shown = null; // what of `entryOf` the card has the values of
    let litBy = null; // the list whose lights it has
    let seenBy = null; // and whose camera
    let isLost = false;
    let isGone = false;
    const loss = gl.getExtension('WEBGL_lose_context'); // a lost card gives no more of them
    const onLost = () => (isLost = true);
    canvas.addEventListener('webglcontextlost', onLost);
    /** The engine takes the flat values of a triangle from its first corner; our shaders mean the last one, as WebGL has it. */
    const lastCorner = () => device.extProvokingVertex?.provokingVertexWEBGL(device.extProvokingVertex.LAST_VERTEX_CONVENTION_WEBGL);
    device.on('devicerestored', () => {
      isLost = false;
      shown = litBy = seenBy = null;
      device.updateBackbuffer();
      lastCorner();
    });
    device.updateBackbuffer();
    lastCorner();

    // ─── Shapes ───

    function forgetBuffer(attribute) {
      const one = buffers.get(attribute);
      if (!one) return;
      buffers.delete(attribute);
      one.index?.destroy();
      for (const it of one.places.values()) it.destroy();
    }
    function forgetShape(shape) {
      shapes.delete(shape);
      info.memory.geometries--;
      if (shape.index) forgetBuffer(shape.index);
      for (const attribute of Object.values(shape.attributes)) forgetBuffer(attribute);
    }
    const forgetMany = (object) => forgetBuffer(object.instanceMatrix);
    function recordOf(attribute) {
      let one = buffers.get(attribute);
      if (!one) buffers.set(attribute, (one = { version: attribute.version, index: null, places: new Map() }));
      else if (one.version !== attribute.version) {
        one.version = attribute.version;
        for (const it of [one.index, ...one.places.values()]) if (it) send(it, attribute);
        attribute.clearUpdateRanges();
      }
      return one;
    }
    function send(it, attribute) {
      const { array, updateRanges } = attribute;
      if (it.storage.byteLength !== array.byteLength) throw new Error('PlayCanvas: a buffer keeps its size');
      it.storage = array;
      const bytes = array.BYTES_PER_ELEMENT;
      if (!updateRanges.length) it.unlock();
      else for (const { start, count } of updateRanges) it.unlock(Math.floor((start * bytes) / 4) * 4, Math.ceil((count * bytes) / 4) * 4);
    }
    function vertices(attribute, place) {
      if (attribute.isInterleavedBufferAttribute) throw new Error('PlayCanvas: interleaved attributes are not known');
      const { places } = recordOf(attribute);
      let it = places.get(place);
      if (!it) {
        const { array, itemSize, normalized, usage } = attribute;
        const type = TYPES.get(array.constructor);
        const isMatrix = itemSize === 16;
        const bytes = array.BYTES_PER_ELEMENT;
        const format = new VertexFormat(device, Array.from({ length: isMatrix ? 4 : 1 }, (_, i) => ({
          semantic: `ATTR${place + i}`, components: isMatrix ? 4 : itemSize, type, normalize: normalized, asInt: type === TYPE_INT32 || type === TYPE_UINT32, offset: i * 16, stride: itemSize * bytes,
        })));
        format.size = itemSize * bytes; // three packs them without gaps
        format.instancing = !!attribute.isInstancedBufferAttribute;
        it = new VertexBuffer(device, format, array.length / itemSize, { usage: usage === StaticDrawUsage ? BUFFER_STATIC : BUFFER_DYNAMIC, data: array });
        places.set(place, it);
      }
      return it;
    }
    function indices(attribute) {
      const one = recordOf(attribute);
      return (one.index ??= new IndexBuffer(device, INDEXES.get(attribute.array.constructor), attribute.count, attribute.usage === StaticDrawUsage ? BUFFER_STATIC : BUFFER_DYNAMIC, attribute.array));
    }

    // ─── Materials ───

    function forgetMaterial(material) {
      const one = materials.get(material);
      materials.delete(material);
      for (const program of one?.programs.values() ?? []) {
        if (--program.used) continue;
        programs.delete(program.key);
        info.programs.splice(info.programs.indexOf(program), 1);
        program.shader.destroy();
      }
    }
    /** What a material is drawn with, for one of a shape or many, under so many lights (three's own ones: `count` of lights.js). → { program, uniforms } */
    function entryOf(material, isMany, count) {
      let one = materials.get(material);
      if (!one) {
        materials.set(material, (one = { version: material.version, entries: new Map(), programs: new Map(), states: null }));
        watch.on(material, forgetMaterial);
      }
      if (one.version !== material.version) (one.version = material.version), one.entries.clear();
      const isLit = Boolean(material.isMeshLambertMaterial);
      const kind = isLit ? (isMany ? `many ${count.key}` : count.key) : isMany;
      const had = one.entries.get(kind);
      if (had) return had;
      const text = textOf(material, { isMany, count, renderer: this_, say });
      const key = `${text.vertex}\n§\n${text.fragment}`;
      let program = programs.get(key);
      if (!program) {
        program = Object.assign(new Program(device, text, material.name || material.type, isLit), { key, id: ++count_ });
        programs.set(key, program);
        info.programs.push(program);
      }
      if (!one.programs.has(key)) one.programs.set(key, program), program.used++;
      const entry = { program, uniforms: text.uniforms };
      one.entries.set(kind, entry);
      return entry;
    }
    /** Waits for a program, if nobody did, and reads what it asks for. → is it fit to draw */
    function ready(program) {
      const { shader } = program;
      if (shader.failed) return false;
      if (shader.ready && program.inputs) return true;
      if (!shader.ready && !shader.impl.finalize(device, shader)) {
        shader.failed = true;
        const { glProgram, glVertexShader, glFragmentShader } = shader.impl;
        // Whoever takes another engine now has no use for the other ways out.
        if (!this_.onBroken) this_.debug.onShaderError?.(gl, glProgram, glVertexShader, glFragmentShader);
        this_.onBroken?.(`shader ${shader.name}: ${[gl.getShaderInfoLog(glVertexShader), gl.getShaderInfoLog(glFragmentShader), gl.getProgramInfoLog(glProgram)].map((one) => one?.trim()).find(Boolean) ?? 'not compiled'}`);
        return false;
      }
      const active = new Set(shader.attributes.values());
      const input = (one, isSampler) => {
        const name = one.scopeId.name.replace(/\[0\]$/, '');
        const isList = name !== one.scopeId.name;
        const { type, size: count } = activeOf(shader.impl.glProgram, one.scopeId.name);
        return { name, isList, scope: one.scopeId, isSampler, data: null, ...(isSampler ? { kind: { [gl.SAMPLER_CUBE]: 'cube', [gl.SAMPLER_3D]: 'deep', [gl.SAMPLER_2D_ARRAY]: 'many' }[type] ?? 'flat' } : { nothing: nothingOf(type, count) }) };
      };
      const all = [...shader.impl.uniforms.map((one) => input(one, false)), ...shader.impl.samplers.map((one) => input(one, true))];
      program.places = program.attributes.filter(([name]) => active.has(name) && name !== 'instanceMatrix');
      program.many = program.attributes.find(([name]) => active.has(name) && name === 'instanceMatrix')?.[1];
      program.inputs = all.filter(({ name }) => !OF_OBJECT.has(name) && !OF_CAMERA.has(name) && !(program.isLit && isOfLights(name)));
      program.object = all.filter(({ name }) => OF_OBJECT.has(name));
      return true;
    }
    const actives = new WeakMap();
    function activeOf(glProgram, name) {
      let all = actives.get(glProgram);
      if (!all) {
        actives.set(glProgram, (all = new Map()));
        for (let i = gl.getProgramParameter(glProgram, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
          const one = gl.getActiveUniform(glProgram, i);
          all.set(one.name, one);
        }
      }
      return all.get(name);
    }
    /** What a uniform is that nobody gives a value: zero. PlayCanvas would leave there what another material gave by that name. */
    const LONG = { [gl.FLOAT_VEC2]: 2, [gl.FLOAT_VEC3]: 3, [gl.FLOAT_VEC4]: 4, [gl.FLOAT_MAT3]: 9, [gl.FLOAT_MAT4]: 16, [gl.INT_VEC2]: 2, [gl.INT_VEC3]: 3, [gl.INT_VEC4]: 4 };
    const nothingOf = (type, count) => (LONG[type] || count > 1 ? new Float32Array((LONG[type] ?? 1) * count) : 0);
    /** What goes by one name is one value for all programs, and each asks for it anew only when it has changed: one room for it, by name and size. */
    const rooms = new Map();
    function roomFor({ name }, long) {
      const key = `${name} ${long}`;
      return rooms.get(key) ?? rooms.set(key, new Float32Array(long)).get(key);
    }
    /** A value for the card: said only if it is another, or somebody else used the name since. */
    function give(input, value) {
      const { scope } = input;
      if (input.isSampler) {
        if (input.isList) scope.setValue(listed(value.map((one) => (one && textures.of(one)) ?? textures.nothing(input.kind))));
        else {
          const it = (value && textures.of(value)) ?? textures.nothing(input.kind);
          if (scope.value !== it) scope.setValue(it);
        }
      } else if (typeof value === 'number' || typeof value === 'boolean') {
        if (scope.value !== value) scope.setValue(value);
      } else {
        const data = (input.data ??= roomFor(scope, sizeOf(value)));
        if (write(data, value) || scope.value !== data) scope.setValue(data);
      }
    }

    const camera_ = { projection: device.scope.resolve('projectionMatrix'), view: device.scope.resolve('viewMatrix'), at: device.scope.resolve('cameraPosition'), isFlat: device.scope.resolve('isOrthographic') };
    /** Once for all that is seen by it. */
    function giveCamera(camera) {
      for (const [scope, value] of [[camera_.projection, camera.projectionMatrix.elements], [camera_.view, camera.matrixWorldInverse.elements], [camera_.at, camera.matrixWorld.elements.slice(12, 15)]]) {
        const data = roomFor(scope, value.length);
        if (write(data, value) || scope.value !== data) scope.setValue(data);
      }
      if (camera_.isFlat.value !== !!camera.isOrthographicCamera) camera_.isFlat.setValue(!!camera.isOrthographicCamera);
    }

    // ─── Where to ───

    const leaving = new RenderPass(device);
    /**
     * The target is done with: the samples become the picture, and the smaller copies are made, once for all that was drawn. The depth that nobody reads and the samples are
     * dropped: a phone would carry them from the card to its memory. Who draws into it again clears it first.
     */
    function leave() {
      const { target, it, mip } = now;
      if (!target || !it || isLost || under.includes(it) || !textures.has(target, it)) return;
      if (it.isDrawn && mip === 0) textures.finish(target, it);
      if (!it.isDrawn) return;
      it.isDrawn = false;
      const hasSamples = it.samples > 1;
      const hasDepth = target.depthBuffer && mip === 0 && !target.depthTexture;
      if (!hasSamples && !hasDepth) return;
      device.setRenderTarget(it);
      device.updateBegin();
      leaving.init(it);
      leaving.setStoreColor(!hasSamples);
      for (const ops of leaving.colorArrayOps) ops.resolve = ops.genMipmaps = false;
      leaving.depthStencilOps.resolveDepth = false;
      leaving.setStoreDepth(!hasDepth);
      device.endRenderPass(leaving);
      it.lacks = { colour: hasSamples, depth: hasDepth };
    }

    const bind = () => {
      device.setRenderTarget(now.it);
      device.updateBegin();
      const [w, h] = now.target ? [now.target.width >> now.mip, now.target.height >> now.mip] : [canvas.width, canvas.height];
      device.setViewport(area.x, area.y, area.z, area.w);
      const cut = now.target?.scissorTest ? now.target.scissor : null;
      if (cut) device.setScissor(cut.x, cut.y, cut.z, cut.w);
      else device.setScissor(0, 0, Math.max(1, w), Math.max(1, h));
    };

    // ─── Drawing ───

    function collect(object, camera, rank, list) {
      if (!object.visible) return;
      if (object.layers.test(camera.layers)) {
        if (object.isGroup) rank = object.renderOrder;
        else if (object.isLight) list.lights.push(object);
        else if (object.isLOD) object.autoUpdate && object.update(camera);
        else if (object.isMesh || object.isLine || object.isPoints) {
          const { geometry, material } = object;
          if (!object.frustumCulled || object.intersectsFrustum(frustum)) {
            let ball = object.boundingSphere;
            if (ball === undefined) {
              if (geometry.boundingSphere === null) geometry.computeBoundingSphere();
              ball = geometry.boundingSphere;
            } else if (ball === null) {
              object.computeBoundingSphere();
              ball = object.boundingSphere;
            }
            spot.copy(ball.center).applyMatrix4(object.matrixWorld).applyMatrix4(eye);
            // A shape may wear another material on each of its parts.
            if (Array.isArray(material)) for (const part of geometry.groups) add(list, object, material[part.materialIndex], part, rank);
            else add(list, object, material, null, rank);
          }
        } else if (object.isSprite) say(`${object.type} is not known (src/pc/index.js)`);
      }
      for (const child of object.children) collect(child, camera, rank, list);
    }
    function add(list, object, material, part, rank) {
      if (!material?.visible) return;
      const one = (list.pool[list.used++] ??= {});
      one.object = object;
      one.geometry = object.geometry;
      one.material = material;
      one.part = part;
      one.rank = rank;
      one.order = object.renderOrder;
      one.many = object.isInstancedMesh ? 1 : 0;
      one.z = spot.z;
      (material.transparent ? list.over : list.solid).push(one);
    }
    function drawOne({ object, geometry, material, part }, list, scene, camera) {
      if (scene.overrideMaterial && material.allowOverride) material = scene.overrideMaterial;
      object.onBeforeRender(this_, scene, camera, geometry, material, part);
      object.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, object.matrixWorld);
      object.normalMatrix.getNormalMatrix(object.modelViewMatrix);
      material.onBeforeRender(this_, scene, camera, geometry, object, part);

      const isMany = !!object.isInstancedMesh;
      const entry = entryOf(material, isMany, list.count);
      const { program } = entry;
      if (!ready(program)) return;
      device.setShader(program.shader);
      if (seenBy !== list) {
        giveCamera(camera);
        seenBy = list;
      }
      if (program.isLit && litBy !== list) {
        lights.give(list.lights, camera);
        litBy = list;
      }
      if (shown !== entry || material.uniformsNeedUpdate) {
        for (const input of program.inputs) give(input, entry.uniforms[input.name]?.value ?? input.nothing);
        material.uniformsNeedUpdate = false;
        shown = entry;
      }
      for (const input of program.object) give(input, input.name === 'modelMatrix' ? object.matrixWorld : input.name === 'modelViewMatrix' ? object.modelViewMatrix : object.normalMatrix);

      const isOver = object.isMesh && object.matrixWorld.determinant() < 0;
      // A clear thing that is seen from both sides: what is behind first.
      const isTwice = material.transparent && material.side === DoubleSide && !material.forceSinglePass;
      device.setCullMode(isTwice ? CULLFACE_FRONT : material.side === DoubleSide ? CULLFACE_NONE : CULLFACE_BACK);
      device.setFrontFace((material.side === BackSide) !== isOver ? FRONTFACE_CW : FRONTFACE_CCW);
      const one = materials.get(material);
      one.states = statesOf(material, one.states);
      device.setBlendState(one.states.blend);
      device.setDepthState(one.states.depth);
      device.setAlphaToCoverage(material.alphaToCoverage);

      if (!shapes.has(geometry)) {
        shapes.add(geometry);
        watch.on(geometry, forgetShape);
        info.memory.geometries++;
      }
      for (const [name, place] of program.places) {
        const attribute = geometry.attributes[name];
        if (attribute) device.setVertexBuffer(vertices(attribute, place));
      }
      if (isMany) {
        watch.on(object, forgetMany);
        if (program.many !== undefined) device.setVertexBuffer(vertices(object.instanceMatrix, program.many));
      }
      const { index, drawRange, attributes: { position } } = geometry;
      const all = index ? index.count : (position?.count ?? Infinity);
      const from = Math.max(0, drawRange.start, part?.start ?? 0);
      const count = Math.min(all, drawRange.start + drawRange.count, part ? part.start + part.count : Infinity) - from;
      const times = isMany ? object.count : geometry.isInstancedBufferGeometry ? Math.min(geometry.instanceCount, geometry._maxInstanceCount ?? Infinity) : 0;
      if (count > 0 && count !== Infinity && !((isMany || geometry.isInstancedBufferGeometry) && !(times > 0))) {
        primitive.type = object.isMesh ? PRIMITIVE_TRIANGLES : object.isPoints ? PRIMITIVE_POINTS : object.isLineSegments ? PRIMITIVE_LINES : object.isLineLoop ? PRIMITIVE_LINELOOP : PRIMITIVE_LINESTRIP;
        primitive.base = from;
        primitive.count = count;
        primitive.indexed = !!index;
        const buffer = index ? indices(index) : undefined;
        if (isTwice) {
          device.draw(primitive, buffer, times || undefined, undefined, true, false); // the buffers stay for the second
          device.setCullMode(CULLFACE_BACK);
          info.render.calls++;
        }
        device.draw(primitive, buffer, times || undefined, undefined, !isTwice, true); // 0 of them is not "one, not of many"
        info.render.calls++;
        if (object.isMesh) info.render.triangles += (count / 3) * (times || 1);
      } else device.clearVertexBuffer();
      object.onAfterRender(this_, scene, camera, geometry, material, part);
    }

    function clearWith({ r, g, b }, a, isColour = true, isDepth = true, isStencil = true) {
      if (isLost) return;
      const hasStencil = isStencil && !!now.it?.stencil;
      if (now.it?.lacks) {
        if (isColour) now.it.lacks.colour = false;
        if (isDepth) now.it.lacks.depth = false;
      }
      device.clear({ color: [r * a, g * a, b * a, a], depth: 1, stencil: 0, flags: (isColour ? CLEARFLAG_COLOR : 0) | (isDepth ? CLEARFLAG_DEPTH : 0) | (hasStencil ? CLEARFLAG_STENCIL : 0) });
    }

    const this_ = Object.assign(this, {
      getContext: () => gl,
      setPixelRatio(value) { ratio = value; },
      setSize(w, h, isStyled = true) {
        if (isGone) return;
        size.w = Math.floor(w * ratio);
        size.h = Math.floor(h * ratio);
        device.setResolution(size.w, size.h);
        device.updateBackbuffer();
        if (isStyled) Object.assign(canvas.style, { width: `${w}px`, height: `${h}px` });
        if (!now.target) this_.setRenderTarget(null);
      },
      setRenderTarget(target, layer = 0, mip = 0) {
        if (!isGone && (target !== now.target || layer !== now.layer || mip !== now.mip)) leave();
        now.target = target;
        now.layer = layer;
        now.mip = mip;
        if (isGone) return;
        now.it = target ? textures.target(target, layer, mip) : null;
        if (target) area.copy(target.viewport);
        else area.set(0, 0, canvas.width, canvas.height);
        if (!isLost) bind();
      },
      getRenderTarget: () => now.target,
      getActiveCubeFace: () => now.layer,
      getActiveMipmapLevel: () => now.mip,
      initRenderTarget: (target) => void textures.target(target),
      getCurrentViewport: (to) => to.copy(area),
      getClearColor: (to) => to.copy(clearing.colour),
      getClearAlpha: () => clearing.alpha,
      setClearColor(colour, alpha_ = 1) {
        clearing.colour.set(colour);
        clearing.alpha = alpha_;
      },
      clear(isColour = true, isDepth = true, isStencil = true) {
        clearWith(clearing.colour, clearing.alpha, isColour, isDepth, isStencil);
      },
      render(scene, camera) {
        if (isLost) return;
        if (scene.matrixWorldAutoUpdate) scene.updateMatrixWorld();
        if (camera.parent === null && camera.matrixWorldAutoUpdate) camera.updateMatrixWorld();
        if (scene.isScene) scene.onBeforeRender(this_, scene, camera, now.target);
        eye.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        frustum.setFromProjectionMatrix(eye, WebGLCoordinateSystem, camera.reversedDepth);
        // A picture inside a picture (glass, his skin) has a list of its own.
        const list = (lists[deep] ??= { pool: [], used: 0, solid: [], over: [], lights: [], count: NONE });
        list.used = list.solid.length = list.over.length = list.lights.length = 0;
        collect(scene, camera, 0, list);
        list.count = list.lights.length ? lights.count(list.lights) : NONE;
        // All programs first: the driver makes them side by side, and only the first picture with one waits for it.
        for (let i = 0; i < list.used; i++) {
          const one = list.pool[i];
          one.program = scene.overrideMaterial ? 0 : entryOf(one.material, one.many === 1, list.count).program.id;
        }
        list.solid.sort(byShader);
        list.over.sort(fromBehind);
        info.render.frame++;
        if (info.autoReset) info.reset();
        shown = litBy = seenBy = null;
        deep++;
        under.push(now.it);
        bind();
        if (scene.background?.isColor) clearWith(scene.background, 1);
        else if (this_.autoClear) this_.clear();
        if (scene.background && !scene.background.isColor) say('a picture as the background is not known (src/pc/index.js)');
        if (scene.fog) say('fog is not known (src/pc/lit.js)');
        const lacks = now.it?.lacks;
        if (lacks?.depth || lacks?.colour) say(`a target of ${now.target.width} x ${now.target.height} is drawn into again without a clear: its depth and samples are gone (src/pc/index.js, leave)`);
        for (const one of list.solid) drawOne(one, list, scene, camera);
        for (const one of list.over) drawOne(one, list, scene, camera);
        device.unbindVertexArray();
        if (now.it) now.it.isDrawn = true;
        under.pop();
        deep--;
        shown = litBy = seenBy = null;
        if (scene.isScene) scene.onAfterRender(this_, scene, camera);
      },
      async compileAsync(scene, camera, where = scene) {
        const all = new Set();
        const seen = [];
        where.traverseVisible((object) => object.isLight && object.layers.test(camera.layers) && seen.push(object));
        const count = seen.length ? lights.count(seen) : NONE;
        scene.traverse((object) => {
          for (const material of [object.material ?? []].flat()) all.add(entryOf(material, !!object.isInstancedMesh, count).program);
        });
        for (let waits = [...all]; waits.length && !isLost && !isGone; ) {
          waits = waits.filter((program) => programs.get(program.key) === program).filter(({ shader }) => !shader.failed && !shader.ready && !shader.impl.isLinked(device));
          if (waits.length) await new Promise((r) => setTimeout(r, 10));
        }
        // One whose material was given back meanwhile is no more.
        if (!isLost && !isGone) for (const program of all) if (programs.get(program.key) === program) ready(program);
        return scene;
      },
      readRenderTargetPixels(target, x, y, w, h, to, side = 0, which = 0) {
        if (isLost || isGone) return;
        if (target === now.target) textures.finish(target, now.it);
        const it = textures.target(target, side);
        device.initRenderTarget?.(it);
        device.setFramebuffer(it.samples > 1 ? it.impl._glResolveFrameBuffer : it.impl._glFrameBuffer);
        const { _glFormat, _glPixelType } = textures.of(target.textures[which]).impl;
        gl.readPixels(x, y, w, h, _glFormat, _glPixelType, to);
        bind();
      },
      async readRenderTargetPixelsAsync(target, x, y, w, h, to, side = 0, which = 0) {
        if (isLost || isGone) return to;
        if (target === now.target) textures.finish(target, now.it);
        const asked = device.readTextureAsync(textures.of(target.textures[which]), x, y, w, h, { renderTarget: textures.target(target, side), data: to });
        bind();
        await asked;
        return to;
      },
      properties: { get: (material) => materials.get(material) ?? {} },
      forceContextLoss: () => loss?.loseContext(),
      forceContextRestore: () => loss?.restoreContext(),
      dispose() {
        if (isGone) return;
        isGone = isLost = true; // whoever draws once more draws nothing
        canvas.removeEventListener('webglcontextlost', onLost);
        watch.dispose();
        // The device gives back only what is its own.
        for (const it of [...device.targets, ...device.textures, ...device.buffers, ...device.shaders]) it.destroy();
        device.destroy();
        programs.clear();
        lists.length = info.programs.length = 0;
      },
    });
  }
}
