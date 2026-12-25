/** One place of the view `real` with him in it and nothing else of the game: the same page for three.js and for PlayCanvas (scripts/pc-real/build.mjs). */
import { createBody } from '../../src/body/index.js';
import { FIRST } from '../../src/body/first/index.js';
import { LEVELS } from '../../src/views/real/common.js';
import { MAKERS } from '../../src/views/real/him.js';
import { createWorld, placeOf } from '../../src/views/real/world/index.js';

const LOOK = { tone: '#e2c4a0', dirt: 0, wet: 0, tangle: 0, flush: 0, gaze: [0, 0], asleep: false };
const params = new URLSearchParams(location.search);
let world = null;
let wrong = [];

const bench = {
  get world() { return world; },
  async make({ place = 'desk', level = 'light', tattoos = [], w = innerWidth, h = innerHeight, density = 1, hour = 22.5, body = 'slumps', camera = {} } = {}) {
    const from = performance.now();
    world = createWorld({
      place: await placeOf(place), size: level, level: LEVELS[level], body: body ? createBody(FIRST[body]) : null, makers: MAKERS, look: { ...LOOK, tattoos },
      state: { hour, weather: 'fair', lamp: true, bulb: false, nightstand: false },
    });
    wrong = [];
    world.renderer.debug.onShaderError = (gl, program, vertex, fragment) => wrong.push([vertex, fragment].map((s) => gl.getShaderInfoLog(s)).join('\n').slice(0, 900));
    world.size(w, h, density);
    document.body.replaceChildren(world.renderer.domElement);
    const parts = await world.load();
    Object.assign(world.camera, camera);
    if (body) world.pose({ breath: 0 });
    world.frame(0);
    world.gpu.wait();
    return { ms: performance.now() - from, sinceStart: performance.now(), parts, wrong, error: world.gpu.gl.getError(), triangles: world.triangles(), bytes: world.bytes(), info: this.info() };
  },
  /** What a whole picture asks of the card: three counts only the last pass by itself. */
  info() {
    const { render, memory } = world.renderer.info;
    world.renderer.info.autoReset = false;
    world.renderer.info.reset();
    world.pose({ breath: 0.3 });
    world.frame(1 / 60, { labours: 0 });
    const told = { calls: render.calls, triangles: Math.round(render.triangles), ...memory };
    world.renderer.info.autoReset = true;
    return told;
  },
  picture() {
    world.frame(0);
    return world.renderer.domElement.toDataURL('image/png');
  },
  /** ms a picture: what the script does, and all of it until the card is done. The middle of n. */
  cost(n = 60) {
    const [cpu, all] = [[], []];
    const middle = (list) => list.sort((a, b) => a - b)[Math.floor(list.length / 2)];
    for (let i = 0; i < n; i++) {
      const from = performance.now();
      world.pose({ breath: (i % 10) / 10 });
      world.frame(1 / 60, { labours: 0 });
      cpu.push(performance.now() - from);
      world.gpu.wait();
      all.push(performance.now() - from);
    }
    return { cpu: middle(cpu), all: middle(all) };
  },
  drop() {
    const { renderer } = world;
    world.dispose();
    const { device } = renderer;
    const left = { ...renderer.info.memory, ...(device && { onDevice: { textures: device.textures.size, targets: device.targets.size, buffers: device.buffers.size, shaders: device.shaders.length, bytes: device._vram.tex + device._vram.vb + device._vram.ib } }) };
    renderer.forceContextLoss();
    world = null;
    return left;
  },
};
window.__bench = bench;
window.__game = { ready: params.has('auto') ? bench.make({ level: params.get('level') ?? 'light' }).then((told) => (bench.first = told)) : Promise.resolve() };
