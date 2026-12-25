import * as THREE from 'three';

/** Small helpers for passes over a whole picture. */

const CORNERS = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));

/** A pass over a whole picture: `vUv` 0..1. The outputs are the fragment shader's own. */
export const pass = (uniforms, fragmentShader, more = {}) =>
  new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms, fragmentShader: `in vec2 vUv;\n${fragmentShader}`,
    vertexShader: 'out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    depthTest: false, depthWrite: false, ...more,
  });

/** What a shader has against it is said as three.js does, and remembered: `renderer.broken`, one line, for who looks for another way (../scene.js). */
export function watchShaders(renderer) {
  renderer.broken = null;
  renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
    const told = [gl.getProgramInfoLog(program), gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment)].map((one) => one?.trim()).filter(Boolean).join(' · ');
    renderer.broken ??= `shader: ${told.slice(0, 160) || 'not compiled'}`;
    if (!gl.isContextLost()) console.error(`view real: a shader was not compiled: ${told}`);
  };
}

/** A renderer as the view `real` wants it (docs/BODY.md 7.3); three is only imported in here. */
export function makeRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ ...(canvas && { canvas }), antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.autoClear = false;
  renderer.setPixelRatio(1);
  const gl = renderer.getContext();
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('no half-float pictures here');
  gl.getExtension('OES_texture_float_linear');
  watchShaders(renderer);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the last pass encodes
  return renderer;
}

export function createGpu(renderer) {
  const whole = new THREE.Mesh(CORNERS);
  whole.frustumCulled = false;
  const flat = new THREE.Scene();
  flat.add(whole);
  const eye = new THREE.Camera();
  const gl = renderer.getContext();
  return {
    renderer, gl,
    /** Whether it can draw into whole floats: phones and tablets have half ones only. */
    floats: Boolean(gl.getExtension('EXT_color_buffer_float')),
    dispose: () => CORNERS.dispose(),
    /** Draws a pass into a target (null: the canvas), into a layer or a side of it, and into one of its smaller copies. */
    draw(material, target = null, layer = 0, mip = 0) {
      whole.material = material;
      renderer.setRenderTarget(target, layer, mip);
      renderer.render(flat, eye);
    },
    /** Compiles passes ahead, all beside each other, without a stall. isMany: also as they are for many of one shape. */
    async compile(materials, isMany = false) {
      const all = new THREE.Scene();
      for (const material of materials) all.add(new THREE.Mesh(CORNERS, material), ...(isMany ? [new THREE.InstancedMesh(CORNERS, material, 1)] : []));
      await renderer.compileAsync(all, eye);
    },
    /** Waits, without a stall, until the card has done all that was asked. → ms */
    async done() {
      const from = performance.now();
      const mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      while (gl.clientWaitSync(mark, 0, 0) === gl.TIMEOUT_EXPIRED) await new Promise((r) => setTimeout(r, 2));
      gl.deleteSync(mark);
      return performance.now() - from;
    },
    /** Waits until the card has done all that was asked: for measuring only. */
    wait() {
      renderer.setRenderTarget(null);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    },
  };
}

/** A picture to draw into; half floats and smooth unless told otherwise. */
export const picture = (w, h, more = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...more });
