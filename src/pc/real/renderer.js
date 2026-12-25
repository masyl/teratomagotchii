import {
  BUFFER_DYNAMIC, BUFFER_STATIC, CLEARFLAG_COLOR, CLEARFLAG_DEPTH, CLEARFLAG_STENCIL, CULLFACE_BACK, CULLFACE_NONE, FRONTFACE_CCW, FRONTFACE_CW, INDEXFORMAT_UINT16, INDEXFORMAT_UINT32,
  INDEXFORMAT_UINT8, IndexBuffer, PRIMITIVE_LINELOOP, PRIMITIVE_LINES, PRIMITIVE_LINESTRIP, PRIMITIVE_POINTS, PRIMITIVE_TRIANGLES, TYPE_FLOAT32, TYPE_INT16, TYPE_INT32, TYPE_INT8,
  TYPE_UINT16, TYPE_UINT32, TYPE_UINT8, VertexBuffer, VertexFormat, WebglGraphicsDevice,
} from 'playcanvas';
import { BackSide, Color, DoubleSide, Frustum, LinearSRGBColorSpace, Matrix4, StaticDrawUsage, Vector4, WebGLCoordinateSystem } from 'three-core';
import { makeProgram, textOf } from './shaders.js';
import { blendOf, depthOf } from './states.js';
import { createTextures } from './textures.js';

/**
 * PlayCanvas in the place of three's `WebGLRenderer`, for the view `real`: the same methods, as far as that view uses them, and the same picture. Everything
 * that goes to the card goes through PlayCanvas's device: its shaders, textures, targets, buffers and states. The room, him, the light and all shaders stay
 * as they are, written once.
 *
 * What it does not know, it says: a material of three's own, lights, skins, morphs, groups of materials, pictures in formats that the view has not.
 */

const TYPES = new Map([[Int8Array, TYPE_INT8], [Uint8Array, TYPE_UINT8], [Uint8ClampedArray, TYPE_UINT8], [Int16Array, TYPE_INT16], [Uint16Array, TYPE_UINT16], [Int32Array, TYPE_INT32], [Uint32Array, TYPE_UINT32], [Float32Array, TYPE_FLOAT32]]);
const INDEXES = new Map([[Uint8Array, INDEXFORMAT_UINT8], [Uint16Array, INDEXFORMAT_UINT16], [Uint32Array, INDEXFORMAT_UINT32]]);
const OF_OBJECT = new Set(['modelMatrix', 'modelViewMatrix', 'normalMatrix']);
const OF_CAMERA = new Set(['projectionMatrix', 'viewMatrix', 'cameraPosition', 'isOrthographic']);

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

const byShader = (a, b) => a.group - b.group || a.order - b.order || a.material.id - b.material.id || a.many - b.many || a.z - b.z || a.object.id - b.object.id;
const fromBehind = (a, b) => a.group - b.group || a.order - b.order || b.z - a.z || a.object.id - b.object.id;

export class PlayCanvasRenderer {
  constructor({ canvas = document.createElement('canvas'), alpha = false, antialias = false, powerPreference = 'default' } = {}) {
    const device = (this.device = new WebglGraphicsDevice(canvas, { alpha, antialias, powerPreference, depth: true, stencil: false, xrCompatible: false }));
    this.domElement = canvas;
    this.isPlayCanvas = true;
    this.autoClear = true;
    this.outputColorSpace = LinearSRGBColorSpace;
    this.debug = { onShaderError: null };
    this.info = { autoReset: true, memory: { geometries: 0, textures: 0 }, render: { frame: 0, calls: 0, triangles: 0, points: 0, lines: 0 }, programs: [], reset: () => Object.assign(this.info.render, { calls: 0, triangles: 0, points: 0, lines: 0 }) };
    const gl = device.gl;
    const { info } = this;
    const textures = createTextures(device, info);
    const buffers = new WeakMap();
    const shapes = new WeakSet();
    const manies = new WeakSet();
    /** By their whole text. */
    const programs = new Map();
    const materials = new WeakMap();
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
    const area = new Vector4(0, 0, size.w, size.h);
    let drawn = null; // the material whose values the card has
    let shown = null; // and its program
    let isLost = false;
    let isGone = false;
    canvas.addEventListener('webglcontextlost', () => (isLost = true));
    device.on('devicerestored', () => {
      isLost = false;
      drawn = shown = null;
      device.updateBackbuffer();
    });
    device.updateBackbuffer();

    // ─── Shapes ───

    function forgetBuffer(attribute) {
      const one = buffers.get(attribute);
      if (!one) return;
      buffers.delete(attribute);
      one.index?.destroy();
      for (const it of one.places.values()) it.destroy();
    }
    function forgetShape(event) {
      const shape = event.target;
      shape.removeEventListener('dispose', forgetShape);
      shapes.delete(shape);
      info.memory.geometries--;
      if (shape.index) forgetBuffer(shape.index);
      for (const attribute of Object.values(shape.attributes)) forgetBuffer(attribute);
    }
    function forgetMany(event) {
      event.target.removeEventListener('dispose', forgetMany);
      manies.delete(event.target);
      forgetBuffer(event.target.instanceMatrix);
    }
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
      if (it.storage.byteLength !== array.byteLength) throw new Error('a buffer keeps its size');
      it.storage = array;
      const bytes = array.BYTES_PER_ELEMENT;
      if (!updateRanges.length) it.unlock();
      else for (const { start, count } of updateRanges) it.unlock(Math.floor((start * bytes) / 4) * 4, Math.ceil((count * bytes) / 4) * 4);
    }
    function vertices(attribute, place) {
      if (attribute.isInterleavedBufferAttribute) throw new Error('interleaved attributes are not known here');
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

    function forgetMaterial(event) {
      const material = event.target;
      material.removeEventListener('dispose', forgetMaterial);
      const one = materials.get(material);
      materials.delete(material);
      for (const program of one?.programs.values() ?? []) {
        if (--program.used) continue;
        programs.delete(program.key);
        info.programs.splice(info.programs.indexOf(program), 1);
        program.shader.destroy();
      }
    }
    const linkOf = { get program() { return this.shader.impl?.glProgram; } };
    function programOf(material, isMany) {
      let one = materials.get(material);
      if (!one) {
        if (!material.isShaderMaterial) throw new Error(`${material.type}: only shaders of our own are known here`);
        materials.set(material, (one = { version: -1, now: [null, null], programs: new Map(), state: {} }));
        material.addEventListener('dispose', forgetMaterial);
      }
      if (one.version !== material.version) (one.version = material.version), (one.now = [null, null]);
      const had = one.now[isMany ? 1 : 0];
      if (had) return had;
      const text = textOf(material, isMany);
      const key = `${text.vertex}\n§\n${text.fragment}`;
      let program = programs.get(key);
      if (!program) {
        program = Object.assign(Object.create(linkOf, {}), makeProgram(device, text, material.name || 'real'), { key });
        programs.set(key, program);
        info.programs.push(program);
      }
      if (!one.programs.has(key)) one.programs.set(key, program), program.used++;
      return (one.now[isMany ? 1 : 0] = program);
    }
    /** Waits for a program, if nobody did, and reads what it asks for. → is it fit to draw */
    function ready(program) {
      const { shader } = program;
      if (shader.failed) return false;
      if (shader.ready && program.inputs) return true;
      if (!shader.ready && !shader.impl.finalize(device, shader)) {
        shader.failed = true;
        this_.debug.onShaderError?.(gl, shader.impl.glProgram, shader.impl.glVertexShader, shader.impl.glFragmentShader);
        return false;
      }
      const active = new Set(shader.attributes.values());
      const input = (one, isSampler) => {
        const name = one.scopeId.name.replace(/\[0\]$/, '');
        const isList = name !== one.scopeId.name;
        return { name, isList, scope: one.scopeId, isSampler, data: null, kind: isSampler ? { [gl.SAMPLER_CUBE]: 'cube', [gl.SAMPLER_3D]: 'deep', [gl.SAMPLER_2D_ARRAY]: 'many' }[kindOf(shader.impl.glProgram, one.scopeId.name)] ?? 'flat' : null };
      };
      const all = [...shader.impl.uniforms.map((one) => input(one, false)), ...shader.impl.samplers.map((one) => input(one, true))];
      program.places = program.attributes.filter(([name]) => active.has(name) && name !== 'instanceMatrix');
      program.many = program.attributes.find(([name]) => active.has(name) && name === 'instanceMatrix')?.[1];
      program.inputs = all.filter(({ name }) => !OF_OBJECT.has(name) && !OF_CAMERA.has(name));
      program.camera = all.filter(({ name }) => OF_CAMERA.has(name));
      program.object = all.filter(({ name }) => OF_OBJECT.has(name));
      return true;
    }
    const kinds = new WeakMap();
    function kindOf(glProgram, name) {
      let all = kinds.get(glProgram);
      if (!all) {
        kinds.set(glProgram, (all = new Map()));
        for (let i = gl.getProgramParameter(glProgram, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
          const one = gl.getActiveUniform(glProgram, i);
          all.set(one.name, one.type);
        }
      }
      return all.get(name);
    }
    /** A value for the card: said only if it is another, or somebody else used the name since. */
    function give(input, value) {
      const { scope } = input;
      if (input.isSampler) {
        if (input.isList) scope.setValue(value.map((one) => (one && textures.of(one)) ?? textures.nothing(input.kind)));
        else {
          const it = (value && textures.of(value)) ?? textures.nothing(input.kind);
          if (scope.value !== it) scope.setValue(it);
        }
      } else if (typeof value === 'number' || typeof value === 'boolean') {
        if (scope.value !== value) scope.setValue(value);
      } else {
        const data = (input.data ??= new Float32Array(sizeOf(value)));
        if (write(data, value) || scope.value !== data) scope.setValue(data);
      }
    }

    // ─── Where to ───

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

    function collect(object, camera, group, list) {
      if (!object.visible) return;
      if (object.layers.test(camera.layers)) {
        if (object.isGroup) group = object.renderOrder;
        else if (object.isMesh || object.isLine || object.isPoints) {
          const { geometry, material } = object;
          if (Array.isArray(material)) throw new Error('several materials on one shape are not known here');
          if (material.visible && (!object.frustumCulled || object.intersectsFrustum(frustum))) {
            let ball = object.boundingSphere;
            if (ball === undefined) {
              if (geometry.boundingSphere === null) geometry.computeBoundingSphere();
              ball = geometry.boundingSphere;
            } else if (ball === null) {
              object.computeBoundingSphere();
              ball = object.boundingSphere;
            }
            spot.copy(ball.center).applyMatrix4(object.matrixWorld).applyMatrix4(eye);
            const one = (list.pool[list.used++] ??= {});
            one.object = object;
            one.geometry = geometry;
            one.material = material;
            one.group = group;
            one.order = object.renderOrder;
            one.many = object.isInstancedMesh ? 1 : 0;
            one.z = spot.z;
            (material.transparent ? list.over : list.solid).push(one);
          }
        } else if (object.isLight || object.isSprite || object.isLOD) throw new Error(`${object.type} is not known here`);
      }
      for (const child of object.children) collect(child, camera, group, list);
    }
    function drawOne({ object, geometry, material }, scene, camera) {
      if (scene.overrideMaterial && material.allowOverride) material = scene.overrideMaterial;
      object.onBeforeRender(this_, scene, camera, geometry, material, null);
      object.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, object.matrixWorld);
      object.normalMatrix.getNormalMatrix(object.modelViewMatrix);
      material.onBeforeRender(this_, scene, camera, geometry, object, null);

      const isMany = !!object.isInstancedMesh;
      const program = programOf(material, isMany);
      if (!ready(program)) return;
      device.setShader(program.shader);
      if (drawn !== material || shown !== program || material.uniformsNeedUpdate) {
        for (const input of program.inputs) {
          const uniform = material.uniforms[input.name];
          if (input.isSampler || (uniform && uniform.value !== null && uniform.value !== undefined)) give(input, uniform?.value);
        }
        for (const input of program.camera) give(input, input.name === 'projectionMatrix' ? camera.projectionMatrix : input.name === 'viewMatrix' ? camera.matrixWorldInverse : input.name === 'cameraPosition' ? spot.setFromMatrixPosition(camera.matrixWorld) && [spot.x, spot.y, spot.z] : !!camera.isOrthographicCamera);
        material.uniformsNeedUpdate = false;
        drawn = material;
        shown = program;
      }
      for (const input of program.object) give(input, input.name === 'modelMatrix' ? object.matrixWorld : input.name === 'modelViewMatrix' ? object.modelViewMatrix : object.normalMatrix);

      const isOver = object.isMesh && object.matrixWorld.determinant() < 0;
      device.setCullMode(material.side === DoubleSide ? CULLFACE_NONE : CULLFACE_BACK);
      device.setFrontFace((material.side === BackSide) !== isOver ? FRONTFACE_CW : FRONTFACE_CCW);
      const { state } = materials.get(material);
      if (state.blending !== material.blending || state.transparent !== material.transparent || state.depthTest !== material.depthTest || state.depthWrite !== material.depthWrite) {
        const { blending, transparent, depthTest, depthWrite } = material;
        Object.assign(state, { blending, transparent, depthTest, depthWrite, blend: blendOf(material), depth: depthOf(material) });
      }
      device.setBlendState(state.blend);
      device.setDepthState(state.depth);
      device.setAlphaToCoverage(material.alphaToCoverage);

      if (!shapes.has(geometry)) {
        shapes.add(geometry);
        geometry.addEventListener('dispose', forgetShape);
        info.memory.geometries++;
      }
      for (const [name, place] of program.places) {
        const attribute = geometry.attributes[name];
        if (attribute) device.setVertexBuffer(vertices(attribute, place));
      }
      if (isMany) {
        if (!manies.has(object)) manies.add(object), object.addEventListener('dispose', forgetMany);
        if (program.many !== undefined) device.setVertexBuffer(vertices(object.instanceMatrix, program.many));
      }
      const { index, drawRange, attributes: { position } } = geometry;
      const all = index ? index.count : (position?.count ?? Infinity);
      const from = Math.max(0, drawRange.start);
      const count = Math.min(all, drawRange.start + drawRange.count) - from;
      const times = isMany ? object.count : geometry.isInstancedBufferGeometry ? Math.min(geometry.instanceCount, geometry._maxInstanceCount ?? Infinity) : 0;
      if (count > 0 && count !== Infinity && !((isMany || geometry.isInstancedBufferGeometry) && !(times > 0))) {
        primitive.type = object.isMesh ? PRIMITIVE_TRIANGLES : object.isPoints ? PRIMITIVE_POINTS : object.isLineSegments ? PRIMITIVE_LINES : object.isLineLoop ? PRIMITIVE_LINELOOP : PRIMITIVE_LINESTRIP;
        primitive.base = from;
        primitive.count = count;
        primitive.indexed = !!index;
        device.draw(primitive, index ? indices(index) : undefined, times || undefined); // 0 of them is not "one, not of many"
        info.render.calls++;
        if (object.isMesh) info.render.triangles += (count / 3) * (times || 1);
      } else device.clearVertexBuffer();
      object.onAfterRender(this_, scene, camera, geometry, material, null);
    }

    const this_ = Object.assign(this, {
      getContext: () => gl,
      setPixelRatio(value) { ratio = value; },
      setSize(w, h, isStyled = true) {
        size.w = Math.floor(w * ratio);
        size.h = Math.floor(h * ratio);
        device.setResolution(size.w, size.h);
        device.updateBackbuffer();
        if (isStyled) Object.assign(canvas.style, { width: `${w}px`, height: `${h}px` });
        if (!now.target) this_.setRenderTarget(null);
      },
      setRenderTarget(target, layer = 0, mip = 0) {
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
      getCurrentViewport: (to) => to.copy(area),
      getClearColor: (to) => to.copy(clearing.colour),
      getClearAlpha: () => clearing.alpha,
      setClearColor(colour, alpha_ = 1) {
        clearing.colour.set(colour);
        clearing.alpha = alpha_;
      },
      clear(isColour = true, isDepth = true, isStencil = true) {
        if (isLost) return;
        const { colour: { r, g, b }, alpha: a } = clearing;
        const hasStencil = isStencil && !!now.it?.stencil;
        device.clear({ color: [r * a, g * a, b * a, a], depth: 1, stencil: 0, flags: (isColour ? CLEARFLAG_COLOR : 0) | (isDepth ? CLEARFLAG_DEPTH : 0) | (hasStencil ? CLEARFLAG_STENCIL : 0) });
      },
      render(scene, camera) {
        if (isLost) return;
        if (scene.matrixWorldAutoUpdate) scene.updateMatrixWorld();
        if (camera.parent === null && camera.matrixWorldAutoUpdate) camera.updateMatrixWorld();
        if (scene.isScene) scene.onBeforeRender(this_, scene, camera, now.target);
        eye.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        frustum.setFromProjectionMatrix(eye, WebGLCoordinateSystem, camera.reversedDepth);
        // A picture inside a picture (glass, his skin) has a list of its own.
        const list = (lists[deep] ??= { pool: [], used: 0, solid: [], over: [] });
        list.used = list.solid.length = list.over.length = 0;
        collect(scene, camera, 0, list);
        list.solid.sort(byShader);
        list.over.sort(fromBehind);
        info.render.frame++;
        if (info.autoReset) info.reset();
        drawn = shown = null;
        deep++;
        bind();
        if (this_.autoClear) this_.clear();
        for (const one of list.solid) drawOne(one, scene, camera);
        for (const one of list.over) drawOne(one, scene, camera);
        device.unbindVertexArray();
        if (now.target && now.mip === 0) {
          textures.finish(now.target, now.it);
          bind();
        }
        deep--;
        drawn = shown = null;
        if (scene.isScene) scene.onAfterRender(this_, scene, camera);
      },
      async compileAsync(scene) {
        const all = new Set();
        scene.traverse((object) => {
          for (const material of [object.material ?? []].flat()) all.add(programOf(material, !!object.isInstancedMesh));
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
        const it = textures.target(target, side);
        device.initRenderTarget?.(it);
        device.setFramebuffer(it.samples > 1 ? it.impl._glResolveFrameBuffer : it.impl._glFrameBuffer);
        const { _glFormat, _glPixelType } = textures.of(target.textures[which]).impl;
        gl.readPixels(x, y, w, h, _glFormat, _glPixelType, to);
        bind();
      },
      async readRenderTargetPixelsAsync(target, x, y, w, h, to, side = 0, which = 0) {
        const asked = device.readTextureAsync(textures.of(target.textures[which]), x, y, w, h, { renderTarget: textures.target(target, side), data: to });
        bind();
        await asked;
        return to;
      },
      properties: { get: (material) => materials.get(material) ?? {} },
      forceContextLoss: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
      forceContextRestore: () => gl.getExtension('WEBGL_lose_context')?.restoreContext(),
      dispose() {
        if (isGone) return;
        isGone = true;
        textures.dispose();
        for (const program of programs.values()) program.shader.destroy();
        device.destroy();
      },
    });
  }
}
