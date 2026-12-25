/** One place of the view `real` with him in it and nothing else of the game: the same page for three.js and for PlayCanvas (scripts/pc-real/build.mjs). */
import { createBody } from '../../src/body/index.js';
import { FIRST } from '../../src/body/first/index.js';
import { LEVELS } from '../../src/views/real/common.js';
import { MAKERS } from '../../src/views/real/him.js';
import { createWorld, openHouse, placeOf } from '../../src/views/real/world/index.js';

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
/** For scripts/pc-real/life.mjs: what stays on the card, and what happens when it is lost. PlayCanvas only. */
bench.live = async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const count = (device) => ({ textures: device.textures.size, targets: device.targets.size, buffers: device.buffers.size, shaders: device.shaders.length, mb: Math.round((device._vram.tex + device._vram.vb + device._vram.ib) / 1e5) / 10 });
  const out = { places: [], houses: [] };
  const house = openHouse({ canvas: document.createElement('canvas'), level: LEVELS.light, size: 'light', makers: MAKERS, look: LOOK });
  const body = createBody(FIRST.slumps);
  for (let round = 0; round < 3; round++) for (const place of ['desk', 'bed', 'window', 'floor', 'mirror']) {
    const one = createWorld({ house, place: await placeOf(place), size: 'light', level: LEVELS.light, body, look: LOOK, state: { hour: 22.5, weather: 'fair', lamp: true, bulb: false, nightstand: false } });
    one.size(640, 400, 1);
    await one.load();
    one.frame(0);
    const full = count(house.renderer.device);
    one.dispose();
    out.places.push({ round, place, full, left: count(house.renderer.device) });
  }
  const { device } = house.renderer;
  house.dispose();
  out['after the house'] = count(device);

  // The card is lost and comes back: once with a new house, as the view does it, and once in the same one.
  await bench.make();
  const before = bench.picture();
  const { renderer } = world;
  const canvas = renderer.domElement;
  let events = [];
  for (const name of ['webglcontextlost', 'webglcontextrestored']) canvas.addEventListener(name, () => events.push(name));
  const lose = renderer.getContext().getExtension('WEBGL_lose_context');
  lose.loseContext();
  await wait(300);
  world.frame(0); // a picture while there is none must not throw
  lose.restoreContext();
  await wait(300);
  out.events = events;
  out['what PlayCanvas gives back by itself'] = { ...count(renderer.device), error: renderer.getContext().getError() };
  world.frame(0);
  const data = async (url) => { const one = new Image(); one.src = url; await one.decode(); const c = new OffscreenCanvas(one.width, one.height).getContext('2d'); c.drawImage(one, 0, 0); return c.getImageData(0, 0, one.width, one.height).data; };
  const apart = async (a, b) => { const [p, q] = [await data(a), await data(b)]; let sum = 0; for (let i = 0; i < p.length; i++) sum += Math.abs(p[i] - q[i]); return +(sum / p.length).toFixed(3); };
  out['the same house, nothing painted again: apart'] = await apart(before, renderer.domElement.toDataURL());
  out['its error'] = renderer.getContext().getError();
  bench.drop();
  await bench.make();
  out['a new house, as the view does it: apart'] = await apart(before, bench.picture());
  bench.drop();
  return out;
};
window.__bench = bench;
window.__game = { ready: params.has('auto') ? bench.make({ level: params.get('level') ?? 'light' }).then((told) => (bench.first = told)) : Promise.resolve() };
