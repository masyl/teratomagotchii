/** For check-playcanvas alone, on the dev server: a place of the view `real` with him in it and nothing else of the game, by one engine and then by the other, in one page. */
import { createBody } from '/src/body/index.js';
import { FIRST } from '/src/body/first/index.js';
import { engineReady, useEngine } from '/src/render/engine.js';
import { LEVELS } from '/src/views/real/common.js';
import { PRESETS, specOf } from '/src/views/real/graphics/settings.js';
import { MAKERS } from '/src/views/real/him.js';
import { createWorld, placeOf } from '/src/views/real/world/index.js';

const LOOK = { tone: '#e2c4a0', dirt: 0, wet: 0, tangle: 0, flush: 0, gaze: [0, 0], asleep: false };

async function draw(engine, { place = 'desk', preset, level = 'light', tattoos = [], size = [640, 400], hour = 22.5, body = 'slumps', camera = {}, frames = 0 } = {}) {
  useEngine(engine);
  await engineReady();
  const canvas = document.createElement('canvas');
  /** What is listened to on the canvas, and not any more when it is closed. */
  const heard = new Set();
  for (const [name, change] of [['addEventListener', 'add'], ['removeEventListener', 'delete']]) {
    const real = canvas[name];
    canvas[name] = function (type, fn, ...more) {
      heard[change](fn);
      return real.call(this, type, fn, ...more);
    };
  }
  const world = createWorld({
    canvas, place: await placeOf(place), ...(preset ? specOf(PRESETS[preset]) : { size: level, level: LEVELS[level] }), body: createBody(FIRST[body]), makers: MAKERS, look: { ...LOOK, tattoos },
    state: { hour, weather: 'fair', lamp: true, bulb: false, nightstand: false },
  });
  world.size(...size, 1);
  await world.load();
  Object.assign(world.camera, camera);
  world.pose({ breath: 0 });
  world.frame(0);
  for (let i = 1; i <= frames; i++) {
    world.camera.turn += 0.4;
    world.pose({ breath: 0.5 + 0.5 * Math.sin(i / 30), scale: [1 + 0.03 * Math.sin(i / 12), 1 - 0.03 * Math.sin(i / 12), 1], lean: [0.05 * Math.sin(i / 20), 0] });
    world.frame(1 / 60);
    world.gpu.wait();
    await new Promise((r) => setTimeout(r)); // the light of the eye is read back beside the frames
  }
  world.frame(0);
  const { renderer } = world;
  const { gl } = world.gpu;
  const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
  const data = new Uint8Array(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
  const { device } = renderer;
  const told = { w, h, data, name: renderer.domElement.dataset.engine, broken: renderer.broken, error: gl.getError() };
  world.dispose();
  if (device) told.left = { textures: device.textures.size, targets: device.targets.size, buffers: device.buffers.size, shaders: device.shaders.length, bytes: device._vram.tex + device._vram.vb + device._vram.ib, heard: renderer.domElement === canvas ? heard.size : -1 };
  renderer.forceContextLoss();
  return told;
}

globalThis.__draw = draw;
