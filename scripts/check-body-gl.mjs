#!/usr/bin/env bun
/**
 * Gotchii's pose on the graphics card (docs/BODY.md 3.4): POSE_GLSL puts every spot where applyPose() puts it.
 * The stage with the stand-ins takes another colour and another body, and leaves nothing behind. And the light that skin, hair and parts share (src/views/real/common.js) compiles, has a value for every uniform, and lights a ball.
 *   bun scripts/check-body-gl.mjs             that, in headless Chrome, WebGL2, without three.js and without a picture
 *   bun scripts/check-body-gl.mjs --bench     and what frames of the view `real` would cost here, with stand-ins of the same weight: the budget of BODY.md 7.5
 */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';

const bench = process.argv.includes('--bench');
const game = await launch({ view: 'told', withEngine: true });
try {
  const off = await game.page.evaluate(async () => {
    const { createBody, poseNumbers, applyPose, POSE_GLSL, REST } = await import('/src/body/index.js');
    const { FIRST } = await import('/src/body/first/index.js');
    const body = createBody(FIRST.rises);
    const { position, count } = body.mesh({ edge: 0.6, thickness: false });
    const dent = (place, deep, wide) => ({ at: body.at(place).position, normal: body.at(place).normal, deep, wide });
    const numbers = poseNumbers({ ...REST, breath: 0.7, tall: 0.93, wide: 1.06, leanX: 0.12, leanZ: -0.07, dents: [dent([-20, 30], 1.4, 2.6), dent([-10, 22], 1.2, 2.6), dent([70, 10], 2, 4.6)] }, body.box.most[1]);
    const gl = document.createElement('canvas').getContext('webgl2');
    const program = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, `#version 300 es\nprecision highp float;\nin vec3 position;\nout vec3 there;\n${POSE_GLSL}\nvoid main() { there = poseBody(position); gl_Position = vec4(0.0, 0.0, 0.0, 1.0); }`], [gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;\nout vec4 c;\nvoid main() { c = vec4(1.0); }']]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.transformFeedbackVaryings(program, ['there'], gl.INTERLEAVED_ATTRIBS);
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.uniform4fv(gl.getUniformLocation(program, 'uPoseScale'), numbers.scale);
    gl.uniform3fv(gl.getUniformLocation(program, 'uPoseLean'), numbers.lean);
    gl.uniform4fv(gl.getUniformLocation(program, 'uPoseDents'), numbers.dents);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, position, gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 3, gl.FLOAT, false, 0, 0);
    const out = gl.createBuffer();
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, out);
    gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, position.byteLength, gl.STREAM_READ);
    gl.enable(gl.RASTERIZER_DISCARD);
    gl.beginTransformFeedback(gl.POINTS);
    gl.drawArrays(gl.POINTS, 0, count);
    gl.endTransformFeedback();
    const there = new Float32Array(position.length);
    gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, there);
    let most = 0;
    let moved = 0;
    for (let i = 0; i < count; i++) {
      const rest = [position[i * 3], position[i * 3 + 1], position[i * 3 + 2]];
      const p = applyPose([...rest], numbers);
      most = Math.max(most, Math.hypot(p[0] - there[i * 3], p[1] - there[i * 3 + 1], p[2] - there[i * 3 + 2]));
      moved = Math.max(moved, Math.hypot(p[0] - rest[0], p[1] - rest[1], p[2] - rest[2]));
    }
    return { most, moved, count };
  });
  assert(off.moved > 1.2 && off.most < 1e-4, JSON.stringify(off));
  console.log(`ok  the pose on the graphics card is the pose: ${off.count} spots, moved by up to ${off.moved.toFixed(2)} cm, ${(off.most * 1e4).toFixed(2)} µm apart at most`);

  const light = await game.page.evaluate(async () => {
    const { LEVELS, LIGHT_GLSL, POSE_GLSL, createShared } = await import('/src/views/real/common.js');
    const canvas = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
    const gl = canvas.getContext('webgl2');
    gl.getExtension('EXT_color_buffer_float');
    const program = gl.createProgram();
    // Left half: the light on a ball. Right half: what a wet ball shows of the room.
    const fragment = `#define SHADE_TAPS ${LEVELS.full.taps}\n${LIGHT_GLSL}
      out vec4 c;
      void main() {
        vec2 q = fract(gl_FragCoord.xy / vec2(32.0, 64.0)) * 2.0 - 1.0;
        vec3 n = vec3(q, sqrt(max(0.0, 1.0 - dot(q, q))));
        vec3 p = vec3(0.0, 6.0, 0.0) + n * 7.0;
        c = vec4(gl_FragCoord.x < 32.0 ? lampLight(p) * max(0.0, dot(n, lampFrom(p))) * lampReaches(p, n) + roomLight(n) + lampDepth(p) : roomShine(p, reflect(vec3(0.0, 0.0, -1.0), n), 0.02), 1.0);
      }`;
    for (const [type, text] of [[gl.VERTEX_SHADER, `${POSE_GLSL} const vec2 at[3] = vec2[3](vec2(-1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0)); void main() { gl_Position = vec4(at[gl_VertexID] + 0.0 * poseBody(vec3(0.0)).xy, 0.0, 1.0); }`], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, `#version 300 es\nprecision highp float;\n${text}`);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    const missing = [];
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
      const { name, type } = gl.getActiveUniform(program, i);
      const shared = createShared()[name.replace('[0]', '')];
      const at = gl.getUniformLocation(program, name);
      if (!shared) missing.push(name);
      else if (type === gl.FLOAT) gl.uniform1f(at, shared.value);
      else if (type === gl.FLOAT_VEC3) gl.uniform3fv(at, shared.value);
      else if (type === gl.FLOAT_VEC4) gl.uniform4fv(at, shared.value);
      else if (type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(at, false, shared.value);
    }
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, 64, 64);
    gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindVertexArray(gl.createVertexArray());
    gl.viewport(0, 0, 64, 64);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const all = new Float32Array(64 * 64 * 4);
    gl.readPixels(0, 0, 64, 64, gl.RGBA, gl.FLOAT, all);
    const at = (x, y) => all[(y * 64 + x) * 4];
    let [bright, bad] = [0, 0];
    for (let y = 8; y < 56; y++) for (let x = 36; x < 60; x++) bright = Math.max(bright, at(x, y));
    for (const v of all) if (!Number.isFinite(v)) bad++;
    return { missing, error: gl.getError(), bad, lit: at(9, 48), dark: at(28, 10), bright };
  });
  assert.deepEqual([light.missing, light.error, light.bad], [[], 0, 0]);
  assert(light.lit > 0.8 && light.lit < 4 && light.dark < light.lit / 8 && light.bright > 6, JSON.stringify(light));
  console.log(`ok  the light that the view real shares: a ball from ${light.dark.toFixed(2)} to ${light.lit.toFixed(2)}, the lamp in a wet one ${light.bright.toFixed(1)}`);

  const seen = await game.page.evaluate(async () => {
    const { createBody } = await import('/src/body/index.js');
    const { FIRST } = await import('/src/body/first/index.js');
    const { LEVELS } = await import('/src/views/real/common.js');
    const { createStage } = await import('/src/views/real/stage.js');
    const { createHair, createParts, createSkin } = await import('/src/views/real/standins.js');
    const look = { tone: '#e2c4a0', dirt: 0, wet: 0, tangle: 0, flush: 0, gaze: [0, 0], asleep: false };
    const told = [];
    for (const name of ['slumps', 'spreads']) {
      const stage = createStage({ body: createBody(FIRST[name]), level: LEVELS.light, look, makers: [createSkin, createParts, createHair] });
      stage.size(400, 300, 1);
      const gl = stage.renderer.getContext();
      const middle = () => {
        stage.frame(1 / 60);
        const pixel = new Uint8Array(4);
        gl.readPixels(200, 150, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        return Array.from(pixel.subarray(0, 3));
      };
      const first = middle();
      stage.look({ tone: '#4a2c1e' });
      const dark = middle();
      stage.look({ tone: '#e2c4a0' });
      const again = middle();
      stage.swap(createBody(FIRST.rises, { inside: true }));
      const inside = middle();
      const error = gl.getError();
      stage.dispose();
      const { geometries, textures } = stage.renderer.info.memory;
      told.push({ first, dark, again, inside, error, geometries, textures });
    }
    return told;
  });
  for (const { first, dark, again, inside, error, geometries } of seen) {
    assert.deepEqual([error, geometries, again], [0, 0, first]);
    assert(dark[0] < first[0] - 30 && inside[1] < first[1] - 30, JSON.stringify(seen));
  }
  console.log(`ok  the stage with the stand-ins: another skin colour and back, another body in it, made and taken down twice: ${JSON.stringify(seen[0])}`);

  if (bench) {
    const LEVELS = {
      full: { size: [3024, 1890], edge: 0.12, hairs: 60000, segments: 12, taps: 25, shadow: 2048, samples: 4 },
      middle: { size: [2016, 1260], edge: 0.2, hairs: 25000, segments: 10, taps: 17, shadow: 2048, samples: 4 },
      light: { size: [780, 1688], edge: 0.35, hairs: 8000, segments: 8, taps: 9, shadow: 1024, samples: 0 },
    };
    for (const [name, level] of Object.entries(LEVELS)) {
      const ms = await game.page.evaluate(async (level) => {
        const { createBody, poseNumbers, POSE_GLSL, REST } = await import('/src/body/index.js');
        const { FIRST } = await import('/src/body/first/index.js');
        const [w, h] = level.size;
        const start = performance.now();
        const body = createBody(FIRST.slumps);
        const made = performance.now();
        const mesh = body.mesh({ edge: level.edge });
        const woven = performance.now();
        const gl = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('webgl2', { powerPreference: 'high-performance' });
        gl.getExtension('EXT_color_buffer_float');
        const compile = (vertex, fragment) => {
          const program = gl.createProgram();
          for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
            const shader = gl.createShader(type);
            gl.shaderSource(shader, `#version 300 es\nprecision highp float;\nprecision highp sampler2D;\n${text}`);
            gl.compileShader(shader);
            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
            gl.attachShader(program, shader);
          }
          gl.linkProgram(program);
          return program;
        };
        const camera = 'uniform float uLamp; vec4 see(vec3 p) { vec3 q = p - vec3(0.0, 6.0, 0.0); if (uLamp > 0.5) return vec4(q.x / 12.0, (q.y * 0.6 + q.z * 0.6) / 12.0, (q.z - q.y) / 60.0, 1.0); return vec4(q.x / 9.0 * ' + (h / w) + ', q.y / 9.0, -q.z / 40.0, 1.0); }';
        const noise = 'float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); } float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }';
        const skin = compile(`in vec3 position; in vec3 normal; in float thickness; out vec3 p; out vec3 n; out float t; out vec4 lit; ${camera} ${POSE_GLSL} void main() { p = poseBody(position); n = poseNormal(position, normal); t = thickness; gl_Position = see(p); }`,
          `in vec3 p; in vec3 n; in float t; layout(location = 0) out vec4 a; uniform sampler2D uShade; ${noise} void main() { vec3 m = normalize(n); float e = 0.02; float b = 0.0; vec3 g = vec3(0.0); for (int i = 0; i < 3; i++) { float k = 9.0 * pow(2.3, float(i)); float c = noise(p * k); g += (vec3(noise(p * k + vec3(e,0,0)), noise(p * k + vec3(0,e,0)), noise(p * k + vec3(0,0,e))) - c) / k; b += c; } m = normalize(m - g * 2.0); vec2 u = vec2(p.x / 24.0 + 0.5, ((p.y - 6.0) * 0.6 + p.z * 0.6) / 24.0 + 0.5); float s = 0.0; for (int i = 0; i < 20; i++) { float r = sqrt(float(i) / 20.0) * 0.02; float q = float(i) * 2.4; s += step(((p.z - p.y + 6.0) / 60.0) * 0.5 + 0.49, texture(uShade, u + r * vec2(cos(q), sin(q))).r); } vec3 sum = vec3(0.0); for (int i = 0; i < 4; i++) { vec3 l = normalize(vec3(cos(float(i)), 1.0, sin(float(i)))); vec3 hv = normalize(l + vec3(0,0,1)); float nh = max(dot(m, hv), 0.0); sum += max(dot(m, l), 0.0) * vec3(0.8, 0.6, 0.5) * s / 20.0 + pow(nh, 40.0) * 0.1 + pow(nh, 200.0) * 0.1; } a = vec4(sum + exp(-t * vec3(0.8, 2.4, 3.6)), b); }`);
        const hair = compile(`in float along; in float side; out float k; uniform float uSegments; ${camera} ${POSE_GLSL} float r(float s) { return fract(sin(s * 12.9898) * 43758.5453); } void main() { float i = float(gl_InstanceID); float a = r(i) * 6.2831; float z = 0.2 + 0.8 * r(i + 0.5); vec3 d = vec3(cos(a) * sqrt(1.0 - z * z), z, sin(a) * sqrt(1.0 - z * z)); vec3 q = vec3(0.0, 6.0, 0.0) + d * (6.0 + along * 2.5) + vec3(r(i + 0.1) - 0.5, -along, r(i + 0.2) - 0.5) * along * 2.0; gl_Position = see(poseBody(q)); gl_Position.x += side * 1.2 / ${w}.0; k = along; }`,
          'in float k; layout(location = 0) out vec4 a; void main() { float s = pow(max(sin(k * 3.0), 0.0), 20.0); a = vec4(vec3(0.1, 0.07, 0.05) + s, 1.0); }');
        const whole = 'const vec2 at[3] = vec2[3](vec2(-1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0)); void main() { gl_Position = vec4(at[gl_VertexID], 0.0, 1.0); }';
        const blur = compile(whole, `out vec4 a; uniform sampler2D uFrom; uniform vec2 uStep; void main() { ivec2 s = textureSize(uFrom, 0); vec2 u = gl_FragCoord.xy / vec2(s); vec4 c = texture(uFrom, u); vec3 sum = vec3(0.0), all = vec3(0.0); for (int i = -${level.taps >> 1}; i <= ${level.taps >> 1}; i++) { vec3 k = exp(-float(i * i) / vec3(60.0, 20.0, 9.0)); vec4 v = texture(uFrom, u + uStep * float(i)); k *= exp(-abs(v.a - c.a)); sum += v.rgb * k; all += k; } a = vec4(sum / all, c.a); }`);
        const numbers = poseNumbers({ ...REST, tall: 0.97, dents: [{ at: [0, 8, 6], normal: [0, 0.6, 0.8], deep: 1, wide: 2.6 }] }, 12);
        const set = (program, lamp) => {
          gl.useProgram(program);
          const at = (n) => gl.getUniformLocation(program, n);
          gl.uniform4fv(at('uPoseScale'), numbers.scale);
          gl.uniform3fv(at('uPoseLean'), numbers.lean);
          gl.uniform4fv(at('uPoseDents'), numbers.dents);
          gl.uniform1f(at('uLamp'), lamp);
        };
        const buffer = (data, type = gl.ARRAY_BUFFER) => {
          const b = gl.createBuffer();
          gl.bindBuffer(type, b);
          gl.bufferData(type, data, gl.STATIC_DRAW);
          return b;
        };
        const vao = (program, lists) => {
          const v = gl.createVertexArray();
          gl.bindVertexArray(v);
          for (const [key, data, size] of lists) {
            const at = gl.getAttribLocation(program, key);
            if (at < 0) continue;
            buffer(data);
            gl.enableVertexAttribArray(at);
            gl.vertexAttribPointer(at, size, gl.FLOAT, false, 0, 0);
          }
          return v;
        };
        const body1 = vao(skin, [['position', mesh.position, 3], ['normal', mesh.normal, 3], ['thickness', mesh.thickness, 1]]);
        buffer(mesh.index, gl.ELEMENT_ARRAY_BUFFER);
        const steps = Array.from({ length: (level.segments + 1) * 2 }, (_, i) => i);
        const hairs = vao(hair, [['along', Float32Array.from(steps, (i) => (i >> 1) / level.segments), 1], ['side', Float32Array.from(steps, (i) => (i % 2 ? 1 : -1)), 1]]);
        const none = gl.createVertexArray();
        const texture = (width, height, format) => {
          const t = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, t);
          gl.texStorage2D(gl.TEXTURE_2D, 1, format, width, height);
          for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, format === gl.RGBA16F ? gl.LINEAR : gl.NEAREST);
          return t;
        };
        const frame = (attach) => {
          const f = gl.createFramebuffer();
          gl.bindFramebuffer(gl.FRAMEBUFFER, f);
          attach();
          if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('framebuffer');
          return f;
        };
        const shade = texture(level.shadow, level.shadow, gl.DEPTH_COMPONENT32F);
        const lamp = frame(() => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shade, 0));
        const store = (format) => {
          const b = gl.createRenderbuffer();
          gl.bindRenderbuffer(gl.RENDERBUFFER, b);
          gl.renderbufferStorageMultisample(gl.RENDERBUFFER, level.samples, format, w, h);
          return b;
        };
        const scene = frame(() => {
          gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, store(gl.RGBA16F));
          gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, store(gl.DEPTH_COMPONENT24));
        });
        const flat = [0, 1].map(() => {
          const t = texture(w, h, gl.RGBA16F);
          return { t, f: frame(() => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0)) };
        });
        gl.enable(gl.DEPTH_TEST);
        const draw = (lampSide, what) => {
          if (what !== 'hair') {
            set(skin, lampSide);
            gl.bindTexture(gl.TEXTURE_2D, lampSide ? null : shade);
            gl.bindVertexArray(body1);
            gl.drawElements(gl.TRIANGLES, mesh.index.length, gl.UNSIGNED_INT, 0);
          }
          if (what !== 'skin') {
            set(hair, lampSide);
            gl.bindVertexArray(hairs);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, steps.length, level.hairs);
          }
        };
        const pixel = new Uint8Array(4);
        const whole1 = (what) => {
          gl.bindFramebuffer(gl.FRAMEBUFFER, lamp);
          gl.viewport(0, 0, level.shadow, level.shadow);
          gl.clear(gl.DEPTH_BUFFER_BIT);
          draw(1, what);
          gl.bindFramebuffer(gl.FRAMEBUFFER, scene);
          gl.viewport(0, 0, w, h);
          gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
          draw(0, what);
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, scene);
          gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, flat[0].f);
          gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
          gl.disable(gl.DEPTH_TEST);
          gl.useProgram(blur);
          gl.bindVertexArray(none);
          for (const [to, from, step] of [[flat[1].f, flat[0].t, [1.5 / w, 0]], [flat[0].f, flat[1].t, [0, 1.5 / h]], [null, flat[0].t, [0, 0]]]) {
            gl.bindFramebuffer(gl.FRAMEBUFFER, to);
            gl.bindTexture(gl.TEXTURE_2D, from);
            gl.uniform2fv(gl.getUniformLocation(blur, 'uStep'), step);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
          }
          gl.enable(gl.DEPTH_TEST);
          // Waits for the card.
          gl.readPixels(w >> 1, h >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        };
        const cost = (what) => {
          const all = [];
          for (let i = 0; i < 30; i++) {
            const t = performance.now();
            whole1(what);
            all.push(performance.now() - t);
          }
          return all.sort((a, b) => a - b)[15];
        };
        cost('both');
        const error = gl.getError();
        if (error) throw new Error(`WebGL error ${error}`);
        const info = gl.getExtension('WEBGL_debug_renderer_info');
        return { frame: cost('both'), skin: cost('skin'), hair: cost('hair'), made: made - start, woven: woven - made, spots: mesh.count, triangles: mesh.index.length / 3, card: gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER), centre: Array.from(pixel) };
      }, level);
      console.log(`${name}: ${level.size.join(' × ')}, ${ms.spots} spots, ${level.hairs} hairs: ${ms.frame.toFixed(1)} ms a frame (without hair ${ms.skin.toFixed(1)}, without skin ${ms.hair.toFixed(1)}); body ${ms.made.toFixed(0)} ms, mesh with thickness ${ms.woven.toFixed(0)} ms; ${ms.card}; ${ms.centre}`);
    }
  }
} finally {
  await game.close();
}
