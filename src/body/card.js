import { RADIUS } from './globe.js';
import { NUMBERS } from './holes.js';

/**
 * The formula of his skin once more, for the graphics card (docs/BODY.md part 3.8): flesh.js, holes.js and the lying down of index.js in GLSL, for thousands of spots at once. The card works on
 * numbers here and draws nothing: they come back into the lists of the mesh, so that no picture and no engine has to know of it. The only file of this folder that knows WebGL, and nothing in
 * the folder asks for it: who follows a body gives it along, `next.fit(mesh, cardOf())`. Where there is none `fit` does the same in JS.
 */

const FLESH_GLSL = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler3D;
const float RADIUS = ${RADIUS.toFixed(1)};
const float PI = 3.141592653589793;
uniform sampler2D uStrokes; // four spots to a stroke, as CARD_ROW of flesh.js
uniform int uCount;
uniform sampler3D uCast;
uniform vec4 uCastIs;       // how much of it, 0: there is none; half its side; the side of a cell; cells
uniform vec4 uAt;           // cx, cz, floor, drop
uniform vec4 uLie;          // slope, soft, roll, at
uniform vec4 uLies;         // over, up (0: no filling), size, whether he lies
uniform float uFills[5];

vec3 castAt(vec3 q) {
  int last = int(uCastIs.w) - 1;
  vec3 g = clamp((q + uCastIs.y) / uCastIs.z, 0.0, float(last) - 1e-5);
  ivec3 base = ivec3(g);
  vec3 t = g - vec3(base), s = 1.0 - t;
  vec3 w[4] = vec3[4](s * s * s / 6.0, (t * t * (3.0 * t - 6.0) + 4.0) / 6.0, (s * s * (3.0 * s - 6.0) + 4.0) / 6.0, t * t * t / 6.0);
  vec3 sum = vec3(0.0);
  for (int k = 0; k < 4; k++) for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) {
    ivec3 at = abs(base + ivec3(i, j, k) - 1);
    at = last - abs(last - at);
    sum += w[i].x * w[j].y * w[k].z * texelFetch(uCast, at, 0).xyz;
  }
  return q + sum * uCastIs.x;
}
/** middle: xyz, reach. way: xyz, amount. how: core, 1 / (1 - core). */
vec3 velocity(bool isPull, vec4 middle, vec4 way, vec2 how, vec3 p, float t) {
  vec3 x = p - middle.xyz;
  if (isPull) x -= way.xyz * t;
  float r2 = dot(x, x), reach = middle.w;
  if (r2 >= reach * reach) return vec3(0.0);
  float r = sqrt(r2);
  float rho = max(0.0, (r / reach - how.x) * how.y);
  float q = 1.0 - rho * rho, f = q * q * q;
  float g = r > 1e-6 ? -6.0 * rho * q * q * how.y / reach / r : 0.0;
  if (isPull) return (f + 0.5 * g * r2) * way.xyz - 0.5 * g * dot(x, way.xyz) * x;
  vec3 a = way.w * (0.5 * x - 1.5 * dot(x, way.xyz) * way.xyz);
  return (f + g / 3.0 * r2) * a - g / 3.0 * dot(x, a) * x;
}
vec3 flow(vec4 middle, vec4 way, vec4 how, vec3 p) {
  int kind = int(how.z);
  vec3 m = p - middle.xyz;
  if (kind == 0) {
    vec3 half_ = m - way.xyz * 0.5;
    if (dot(half_, half_) > way.w) return p;
  } else {
    float r2 = dot(m, m);
    if (r2 >= middle.w * middle.w) return p;
    if (kind == 2) {
      float rho = max(0.0, (sqrt(r2) / middle.w - how.x) * how.y), f = 1.0 - rho * rho, a = way.w * f * f * f;
      float c = cos(a), s = sin(a);
      return middle.xyz + m * c + cross(way.xyz, m) * s + way.xyz * dot(m, way.xyz) * (1.0 - c);
    }
  }
  int count = int(how.w);
  float h = 1.0 / how.w;
  for (int k = 0; k < count; k++) {
    float t = float(k) * h;
    vec3 a = velocity(kind == 0, middle, way, how.xy, p, t);
    vec3 b = velocity(kind == 0, middle, way, how.xy, p + 0.5 * h * a, t + 0.5 * h);
    vec3 c = velocity(kind == 0, middle, way, how.xy, p + 0.5 * h * b, t + 0.5 * h);
    vec3 d = velocity(kind == 0, middle, way, how.xy, p + h * c, t + h);
    p += h / 6.0 * (a + 2.0 * b + 2.0 * c + d);
  }
  return p;
}
vec3 fleshMove(vec3 p) {
  if (uCastIs.x > 0.0) p = castAt(p);
  for (int i = 0; i < uCount; i++) {
    vec4 middle = texelFetch(uStrokes, ivec2(0, i), 0), way = texelFetch(uStrokes, ivec2(1, i), 0), broad = texelFetch(uStrokes, ivec2(2, i), 0), how = texelFetch(uStrokes, ivec2(3, i), 0);
    if (broad.w > 0.0) p += broad.xyz * (1.0 / broad.w - 1.0) * dot(p - middle.xyz, broad.xyz);
    p = flow(middle, way, how, p);
    if (broad.w > 0.0) p += broad.xyz * (broad.w - 1.0) * dot(p - middle.xyz, broad.xyz);
  }
  return p;
}
vec3 settleDown(vec3 p) {
  float h = p.y - uAt.z;
  vec2 q = p.xz - uAt.xy;
  float k = 1.0, y = h;
  if (uLies.w > 0.5) {
    float e = (h - uLie.w) / uLies.x;
    k = 1.0 + uLie.z * exp(-e * e);
    if (uLies.y > 0.0) {
      float r = length(q);
      vec2 c = r > 1e-6 ? q / r : vec2(1.0, 0.0);
      float room = uFills[0] + uFills[1] * c.x + uFills[2] * c.y + uFills[3] * (c.x * c.x - c.y * c.y) + uFills[4] * 2.0 * c.x * c.y;
      float up = max(0.0, h - 0.3) / uLies.y;
      k += room * exp(-up * up);
    }
    y = uLie.x * h + (1.0 - uLie.x) * uLie.y * (h > 30.0 * uLie.y ? h / uLie.y : log(1.0 + exp(h / uLie.y)));
  }
  return vec3(q.x * k, y - uAt.w, q.y * k) * uLies.z;
}
`;

/** The plain skin: a spot, which way is out there, and how far it is drawn out: beside it two more, `BESIDE` away on the globe. */
const BESIDE = 0.003;
const BALL_GLSL = /* glsl */ `#version 300 es
${FLESH_GLSL}
in vec3 globe;
out vec3 oPosition; out vec3 oNormal; out vec2 oStretch;
void main() {
  gl_Position = vec4(0.0);
  vec3 e = normalize(abs(globe.y) < 0.9 ? cross(vec3(0.0, 1.0, 0.0), globe) : cross(vec3(1.0, 0.0, 0.0), globe)), n = cross(globe, e);
  const float K = ${BESIDE};
  oPosition = settleDown(fleshMove(globe * RADIUS));
  vec3 x = (settleDown(fleshMove(normalize(globe + e * K) * RADIUS)) - oPosition) / (K * RADIUS);
  vec3 y = (settleDown(fleshMove(normalize(globe + n * K) * RADIUS)) - oPosition) / (K * RADIUS);
  oNormal = normalize(cross(x, y));
  float a = dot(x, x), b = dot(x, y), c = dot(y, y), root = sqrt(0.25 * (a - c) * (a - c) + b * b);
  oStretch = sqrt(max(vec2(0.0), 0.5 * (a + c) + vec2(root, -root)));
}`;

/** throughCap() of holes.js, word for word. */
const capGlsl = ({ RIM, BEHIND, SOFTLY, PRESSED, CORNERS, WANDERS, SEAM, SEALED }) => {
  const f = (v) => (Number.isInteger(v) ? v.toFixed(1) : String(v));
  return /* glsl */ `#version 300 es
${FLESH_GLSL}
in vec3 globe;
out vec3 oPosition; out vec2 oLook;
uniform int uType;          // 0 hole, 1 lids, 2 collar, 3 none: a spot in the flesh
uniform vec4 uEast, uNorth, uDir; // w: reach, half, gape
uniform vec4 uCap;          // open, curve, lip, deep; of a collar: wide, high
uniform vec4 uMiddle, uBehind, uOut; // w: ball, lid, uneven
uniform vec3 uBack, uRight, uAbove;
const float RIM = ${f(RIM)}, BEHIND = ${f(BEHIND)}, SEAM_WIDE = ${f(SEAM.wide)}, SEAM_DEEP = ${f(SEAM.deep)};
float ramp(float from, float to, float v) { float t = clamp((v - from) / (to - from), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
float smooth_(float t) { return t * t * (3.0 - 2.0 * t); }
float over(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return max(a, b) + h * h * k / 4.0; }
vec3 lay(vec2 p, float high) {
  float z = sqrt(max(1e-6, RADIUS * RADIUS - dot(p, p)));
  return fleshMove((uEast.xyz * p.x + uNorth.xyz * p.y + uDir.xyz * z) * (1.0 + high / RADIUS));
}
float half_;
float bow(float x) {
  float q = x / half_;
  return half_ * (uCap.y * (q * q - 0.5) + (uType == 1 ? 0.0 : ${f(WANDERS)} * (sin(q * 2.9 + 0.7) + 0.55 * sin(q * 6.1 + 2.1))));
}
float outward(float from, float way, float u) {
  float to = way * uEast.w, end = way * uEast.w * (1.0 - RIM);
  return from + (0.5 * u * (1.0 - u) * (1.0 - u) + u * u * (3.0 - 2.0 * u)) * (to - from) + (u * u * u - u * u) * end;
}
/** From behind the eye along d to the ball of that size round its middle. */
float upTo(float m, float size) { float b = BEHIND * uMiddle.w; return m + sqrt(m * m + size * size - b * b); }
vec3 onBall(vec2 p) {
  vec3 e = normalize(lay(p, 0.0) - uBehind.xyz);
  float m = BEHIND * uMiddle.w * dot(uOut.xyz, e);
  return normalize(uBehind.xyz - uMiddle.xyz + e * (m + sqrt(m * m + uMiddle.w * uMiddle.w * (1.0 - BEHIND * BEHIND))));
}
vec3 through() {
  if (uType == 3) return (oLook = vec2(0.0), fleshMove(globe * RADIUS));
  float reach = uEast.w;
  vec2 p = RADIUS * vec2(dot(globe, uEast.xyz), dot(globe, uNorth.xyz));
  float rho = length(p), t = min(1.0, rho / reach);
  float c = rho > 1e-6 ? p.x / rho : 1.0, s = rho > 1e-6 ? p.y / rho : 0.0;
  oLook = vec2(0.0);
  if (uType == 2) {
    float a = (rho - uCap.x) / (0.5 * uCap.x), ring = exp(-a * a);
    oLook.y = ring;
    return lay(p, uCap.y * ring * (1.0 - ramp(0.75, 1.0, t)));
  }
  bool lids = uType == 1;
  float open = uCap.x, lip = uCap.z;
  float k = ramp(0.0, lids ? ${f(SEALED / 2)} : ${f(SEALED)}, open);
  float sink = lids ? ramp(${f(SEALED / 2)}, ${f(SEALED)}, open) : k;
  half_ = uNorth.w * mix(0.8, 1.0, sqrt(open));
  float high = max(0.012, uDir.w / 2.0 * open);
  float sr = lids ? s : s * ${f(CORNERS.one)} / pow(s * s + ${f(CORNERS.soft)}, ${f(CORNERS.round)});
  float edgeX = half_ * c, edgeY = high * sr;
  bool outside = t >= RIM;
  float u = outside ? (t - RIM) / (1.0 - RIM) : 0.0, w = smooth_(u), near = outside ? 1.0 : t / RIM;
  bool isTight = uNorth.w > (lids ? 0.6 : 0.7) * reach;
  vec2 q = vec2(
    mix(p.x, isTight && outside ? outward(edgeX, c, u) : mix(edgeX * near, p.x, w), k),
    mix(p.y, isTight && outside ? outward(edgeY + bow(edgeX), s, u) : mix(edgeY * near + bow(edgeX * near), p.y, w), k));
  oLook.x = sink * (outside ? 0.55 * (1.0 - ramp(0.0, 0.3, u)) : mix(1.0, 0.55, ramp(0.8, 1.0, t / RIM)));
  float a = (p.y - bow(p.x)) / SEAM_WIDE;
  float seam = (1.0 - k) * exp(-a * a) * (1.0 - ramp(0.7, 1.05, abs(p.x) / half_));
  float b = (t - RIM) / (outside && !lids ? 0.15 : 0.07);
  oLook.y = max(k * exp(-b * b), 0.7 * seam);
  if (!lids) {
    if (outside) {
      float full = (1.22 - 0.3 * s) * (0.62 + 0.38 * s * s) * (1.0 + 0.035 * sin(c * 11.0 + 1.3) + 0.03 * sin(c * 23.0 + s * 2.0));
      return lay(q, k * lip * full * 2.5 * sin(PI * u) * (1.0 - u) * (1.0 - u) - SEAM_DEEP * seam);
    }
    float turn = (1.0 - t / RIM) * PI / 2.0, si = sin(turn), co = cos(turn), wide = smooth_(si);
    float inX = half_ * mix(1.0, 1.12, wide) * co * c, inY = mix(high, max(high, half_ * 0.62), wide) * co * sr;
    return lay(vec2(mix(p.x, inX, k), mix(p.y, inY + bow(half_ * co * c), k)), -k * uCap.w * si - SEAM_DEEP * seam);
  }
  float ball = uMiddle.w;
  float thins = mix(0.6, 0.92, 0.5 + 0.5 * s) * (1.0 - (c > 0.0 ? 0.42 : 0.2) * c * c * c * c);
  float lid = uBehind.w * mix(1.0, thins, uOut.w * k);
  float away = k;
  if (outside) {
    float r = ramp(0.0, 0.26, u), v = min(1.0, u / 0.26);
    away = sqrt(max(0.0, 1.0 - r)) * (1.0 - v * v) * k;
  }
  vec3 d = lay(q, 0.0) - uBehind.xyz;
  float far = length(d);
  d /= far;
  float m = BEHIND * ball * dot(uOut.xyz, d);
  float raised = over(far, upTo(m, ball + lid) - ${f(PRESSED.lower)} * ball * (1.0 - k), mix(${f(PRESSED.softly)}, ${f(SOFTLY)}, k) * ball);
  float plain = mix(raised, far, ramp(mix(0.2, 0.6, k), 1.0, t));
  float stands = isTight ? max(plain, over(far, upTo(m, ball + 0.6 * lid), 0.2 * ball) - 0.6 * lid * ramp(0.85, 1.0, t)) : plain;
  vec3 flat_ = uBehind.xyz + d * mix(stands - SEAM_DEEP * seam, upTo(m, ball), away);
  if (outside || sink == 0.0) return flat_;
  vec3 from = onBall(vec2(edgeX, edgeY + bow(edgeX)));
  float whole = acos(clamp(dot(from, uBack), -1.0, 1.0));
  vec3 slit = normalize(from - uBack * dot(from, uBack));
  vec3 side = normalize(mix(uRight * c + uAbove * s, slit, smooth_(t / RIM)));
  float turn = t / RIM * whole;
  return mix(flat_, uMiddle.xyz + (uBack * cos(turn) + side * sin(turn)) * ball, sink);
}
void main() {
  gl_Position = vec4(0.0);
  oPosition = settleDown(through());
}`;
};

const TYPES = ['hole', 'lids', 'collar'];
/** Numbers to a spot that come back: of the plain skin, of a patch. */
const [OF_BALL, OF_PATCH] = [8, 5];
/** So many meshes have their places on the card: his in both 3D views, and inside out. */
const MESHES = 4;

/** gl: a WebGL2 context that nobody else uses; numbers: those of holes.js. → { isReady, isLost, lay(mesh, of), dispose() }; throws where the card cannot do it. */
export function createCard(gl, numbers) {
  const said = (what, words) => new Error(`card: ${what}${words ? `: ${words}` : ''}`);
  const shaders = [];
  const programOf = (text, outs) => {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, text], [gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;\nvoid main() {}']]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      shaders.push(shader);
    }
    gl.bindAttribLocation(program, 0, 'globe');
    gl.transformFeedbackVaryings(program, outs, gl.INTERLEAVED_ATTRIBS);
    gl.linkProgram(program);
    const places = new Map();
    return { program, at: (name) => places.get(name) ?? places.set(name, gl.getUniformLocation(program, name)).get(name) };
  };
  const [ball, patch] = [programOf(BALL_GLSL, ['oPosition', 'oNormal', 'oStretch']), programOf(capGlsl(numbers), ['oPosition', 'oLook'])];
  // Asked for the first time, it is waited for: with this it can be asked whether that is over.
  const side = gl.getExtension('KHR_parallel_shader_compile');
  let ready = false;
  function isReady() {
    if (ready) return true;
    const both = [ball, patch].map(({ program }) => program);
    if (side && !both.every((one) => gl.getProgramParameter(one, side.COMPLETION_STATUS_KHR))) return false;
    for (const one of both) if (!gl.getProgramParameter(one, gl.LINK_STATUS)) throw said('the formula', gl.getProgramInfoLog(one) || shaders.map((shader) => gl.getShaderInfoLog(shader)).join(' '));
    gl.enable(gl.RASTERIZER_DISCARD);
    for (const { program, at } of [ball, patch]) {
      gl.useProgram(program);
      gl.uniform1i(at('uStrokes'), 0);
      gl.uniform1i(at('uCast'), 1);
    }
    return (ready = true);
  }

  const [strokes, cast] = [gl.createTexture(), gl.createTexture()];
  const bindTo = (unit, target, texture) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(target, texture);
    for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(target, key, gl.NEAREST);
  };
  bindTo(1, gl.TEXTURE_3D, cast);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA32F, 1, 1, 1, 0, gl.RGBA, gl.FLOAT, new Float32Array(4));
  bindTo(0, gl.TEXTURE_2D, strokes);
  /** The cast that is there. */
  let known = null;
  /** The newest few meshes that were asked for: web → { from: where on the globe its spots are, to, answered: what comes back, back: the same here, list, placed: how its patches lay then, asked: the newest that ask() gave }. */
  const meshes = new Map();
  function forget(web) {
    const { from, to, answered, list } = meshes.get(web);
    for (const buffer of [from, to, answered]) gl.deleteBuffer(buffer);
    gl.deleteVertexArray(list);
    meshes.delete(web);
  }
  /** The places of a mesh, on the card. */
  function placesOf(web, { globe, placed }, count) {
    let its = meshes.get(web);
    if (!its) {
      while (meshes.size >= MESHES) forget(meshes.keys().next().value);
      its = { from: gl.createBuffer(), to: gl.createBuffer(), answered: gl.createBuffer(), list: gl.createVertexArray(), back: new Float32Array(web.spots * OF_BALL + (count - web.spots) * OF_PATCH), placed: placed.join(), asked: null };
      gl.bindVertexArray(its.list);
      gl.bindBuffer(gl.ARRAY_BUFFER, its.from);
      gl.bufferData(gl.ARRAY_BUFFER, globe, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, its.to);
      gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, its.back.byteLength, gl.STREAM_READ);
    } else {
      meshes.delete(web);
      gl.bindVertexArray(its.list);
      gl.bindBuffer(gl.ARRAY_BUFFER, its.from);
      if (its.placed !== placed.join()) gl.bufferSubData(gl.ARRAY_BUFFER, web.spots * 12, globe, web.spots * 3);
      its.placed = placed.join();
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    meshes.set(web, its);
    return its;
  }

  /** For what is asked beside his mesh: another number of spots each time. */
  const [asked, askedAs] = [gl.createBuffer(), gl.createVertexArray()];
  gl.bindVertexArray(askedAs);
  gl.bindBuffer(gl.ARRAY_BUFFER, asked);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  function flesh({ at }, { numbers: { rows, count, lattice }, lie, now, fills }) {
    gl.uniform1i(at('uCount'), count);
    gl.uniform4f(at('uCastIs'), ...(lattice ? [lattice.gain, lattice.half, lattice.cell, lattice.nodes] : [0, 1, 1, 1]));
    gl.uniform4f(at('uAt'), now.cx, now.cz, now.floor, now.drop);
    gl.uniform4f(at('uLie'), lie.slope, lie.soft, lie.roll, lie.at);
    gl.uniform4f(at('uLies'), lie.over, lie.sinks?.up ?? 0, now.size, now.lying ? 1 : 0);
    gl.uniform1fv(at('uFills'), fills);
    return rows;
  }
  function capOf({ at }, cap) {
    const four = (name, list, w = 0) => gl.uniform4f(at(name), ...list, w);
    gl.uniform1i(at('uType'), TYPES.indexOf(cap.type));
    four('uEast', cap.east, cap.reach);
    four('uNorth', cap.north, cap.half ?? 0);
    four('uDir', cap.dir, cap.gape ?? 0);
    if (cap.type === 'collar') return gl.uniform4f(at('uCap'), cap.wide, cap.high, 0, 0);
    gl.uniform4f(at('uCap'), cap.open, cap.curve, cap.lip, cap.deep ?? 0);
    if (cap.type === 'hole') return undefined;
    four('uMiddle', cap.middle, cap.ball);
    four('uBehind', cap.behind, cap.lid);
    four('uOut', cap.out, cap.uneven);
    for (const [name, key] of [['uBack', 'back'], ['uRight', 'right'], ['uAbove', 'above']]) gl.uniform3fv(at(name), cap[key] ?? [0, 0, 1]);
    return undefined;
  }

  return {
    get isReady() { return isReady(); },
    get isLost() { return gl.isContextLost(); },
    /**
     * A mesh of web.js to where the body has its spots: position, wall, rim, and of the spots of the ball also normal and stretch. of: { numbers: flesh.numbers, caps, lie, now: { cx, cz, floor, drop, size, lying },
     * fills, lined(wall), asks: { points, starts } }: other spots of his, those in the flesh first, then those in each cap, from `starts` on. The spots of the ball that a patch covers are where they were without it. → where those other spots are; null: it did not do it, and nothing was changed.
     */
    lay(mesh, of) { return this.take(mesh, this.ask(mesh, of)); },
    /** The first half of it: the card begins, and nobody waits. at: webAhead(), when the web is not there yet. → for take() */
    ask({ web, globe, count }, of, at = { globe, placed: web.placed }) {
      const { spots, first } = web;
      const its = placesOf(web, at, count);
      const { to, answered } = its;
      gl.activeTexture(gl.TEXTURE0);
      const { rows, count: many, lattice } = of.numbers;
      if (many) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 4, many, 0, gl.RGBA, gl.FLOAT, rows);
      if (lattice && known !== lattice.data) {
        known = lattice.data;
        const { nodes, values } = lattice;
        const all = new Float32Array(nodes ** 3 * 4);
        for (let i = 0; i < nodes ** 3; i++) for (let a = 0; a < 3; a++) all[i * 4 + a] = values[i * 3 + a];
        gl.activeTexture(gl.TEXTURE1);
        gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA32F, nodes, nodes, nodes, 0, gl.RGBA, gl.FLOAT, all);
      }
      const run = (at, floats, start, length, into = to) => {
        if (!length) return;
        gl.bindBufferRange(gl.TRANSFORM_FEEDBACK_BUFFER, 0, into, at * 4, length * floats * 4);
        gl.beginTransformFeedback(gl.POINTS);
        gl.drawArrays(gl.POINTS, start, length);
        gl.endTransformFeedback();
      };
      gl.useProgram(ball.program);
      flesh(ball, of);
      run(0, OF_BALL, 0, spots);
      const start = spots * OF_BALL;
      const { points, starts } = of.asks;
      const others = (points.length / 3) * OF_PATCH;
      if (of.caps.length || others) {
        gl.useProgram(patch.program);
        flesh(patch, of);
        of.caps.forEach((cap, i) => {
          capOf(patch, cap);
          run(start + (first[i] - spots) * OF_PATCH, OF_PATCH, first[i], (first[i + 1] ?? count) - first[i]);
        });
        if (others) {
          gl.bindVertexArray(askedAs);
          gl.bindBuffer(gl.ARRAY_BUFFER, asked);
          gl.bufferData(gl.ARRAY_BUFFER, points, gl.STREAM_DRAW);
          gl.bindBuffer(gl.ARRAY_BUFFER, null);
          gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, answered);
          gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, others * 4, gl.STREAM_READ);
          for (let i = 0; i + 1 < starts.length; i++) {
            if (i) capOf(patch, of.caps[i - 1]);
            else gl.uniform1i(patch.at('uType'), TYPES.length);
            run(starts[i] * OF_PATCH, OF_PATCH, starts[i], starts[i + 1] - starts[i], answered);
          }
        }
      }
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
      gl.flush();
      return (its.asked = { of, others });
    },
    /** The second half: waits until it is there. null too when the same mesh was asked for something else since. */
    take(mesh, ask) {
      const { web, position, normal, stretch, wall, rim, count } = mesh;
      const its = meshes.get(web);
      if (!its || its.asked !== ask) return null;
      const { to, answered, back } = its;
      const { of } = ask;
      const { spots } = web;
      const start = spots * OF_BALL;
      const { points } = of.asks;
      const others = new Float32Array(ask.others);
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, to);
      gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, back);
      if (others.length) {
        gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, answered);
        gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, others);
      }
      // One that is lost gives nothing back.
      if (gl.isContextLost() || !(back[0] || back[1] || back[2])) return null;
      for (let i = 0, o = 0; i < spots; i++, o += OF_BALL) {
        const p = i * 3;
        position[p] = back[o];
        position[p + 1] = back[o + 1];
        position[p + 2] = back[o + 2];
        normal[p] = back[o + 3];
        normal[p + 1] = back[o + 4];
        normal[p + 2] = back[o + 5];
        stretch[i * 2] = back[o + 6];
        stretch[i * 2 + 1] = back[o + 7];
      }
      wall.fill(of.lined(0), 0, spots);
      rim.fill(0, 0, spots);
      for (let i = spots, o = start; i < count; i++, o += OF_PATCH) {
        const p = i * 3;
        position[p] = back[o];
        position[p + 1] = back[o + 1];
        position[p + 2] = back[o + 2];
        wall[i] = of.lined(back[o + 3]);
        rim[i] = back[o + 4];
      }
      const told = new Float32Array(points.length);
      for (let i = 0, o = 0; i < told.length; i += 3, o += OF_PATCH) {
        told[i] = others[o];
        told[i + 1] = others[o + 1];
        told[i + 2] = others[o + 2];
      }
      return told;
    },
    dispose: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  };
}

/** The page has one, for all that follows him; false: it has none, and will not ask again. */
let one = null;
/** Without it for a while: for the checks. */
let isLeft = false;
export const leaveCard = (is) => (isLeft = is);
/** → the card, or null: there is none here, or not yet: the first time that it is asked for its programs are made beside the page. */
export function cardOf() {
  if (isLeft || one === false) return null;
  try {
    if (!one) {
      const canvas = globalThis.OffscreenCanvas ? new OffscreenCanvas(1, 1) : document.createElement('canvas');
      const gl = canvas.getContext('webgl2', { antialias: false, depth: false, powerPreference: 'high-performance' });
      if (!gl) throw new Error('card: no WebGL2');
      one = createCard(gl, NUMBERS);
    }
    if (one.isLost) throw new Error('card: it was lost');
    return one.isReady ? one : null;
  } catch (error) {
    console.info(`${error.message ?? error}; his shape is worked out by the page`);
    one = false;
    return null;
  }
}
