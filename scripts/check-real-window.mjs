/**
 * The realistic window (docs/REALROOM.md part 8, window): every hour, weather and flag it knows can be shown one after the other in one world without an error of the
 * card, its things are the 3D's own, and nothing of it stays on the card.
 *   bun scripts/check-real-window.mjs
 */
import { launch } from './lib/harness.mjs';

const game = await launch({ view: 'told', withEngine: true, size: [800, 600] });
let bad = 0;
const check = (name, ok, more = '') => (console.log(`${ok ? 'ok  ' : 'BAD '} ${name}${more ? `  (${more})` : ''}`), (bad += ok ? 0 : 1));
try {
  const told = await game.page.evaluate(async () => {
    const { createWorld, placeOf } = await import('/src/views/real/world/index.js');
    const { LEVELS } = await import('/src/views/real/common.js');
    const { WINDOW_DEFS } = await import('/src/objects/window.js');
    const { SILL_PROPS } = await import('/src/room/sillPlan.js');
    const none = () => null;
    const start = { hour: 12, weather: 'fair', lamp: false, bulb: false, nightstand: false, marks: {}, flags: {} };
    const world = createWorld({ place: await placeOf('window'), size: 'light', level: LEVELS.light, body: null, makers: [none, none, none], look: {}, state: start });
    const wrong = [];
    world.renderer.debug.onShaderError = (gl, program, v, f) => wrong.push(gl.getShaderInfoLog(f) || gl.getShaderInfoLog(v));
    world.size(390, 300, 1);
    await world.load();
    const gl = world.gpu.gl;
    const errors = [], greys = {};
    const small = Object.assign(document.createElement('canvas'), { width: 39, height: 30 }).getContext('2d', { willReadFrequently: true });
    const show = async (name, change) => {
      world.set({ ...start, ...change }, { fast: true });
      await world.settle();
      for (let i = 0; i < 3; i++) world.frame(1 / 30);
      small.drawImage(world.renderer.domElement, 0, 0, 39, 30);
      const { data } = small.getImageData(0, 0, 39, 30);
      let sum = 0;
      for (let i = 0; i < data.length; i += 4) sum += (data[i] + data[i + 1] + data[i + 2]) / 3;
      greys[name] = Math.round(sum / (data.length / 4));
      const error = gl.getError();
      if (error) errors.push(`${name}: ${error}`);
    };
    for (const hour of [0, 6, 7.5, 9, 13, 17.5, 18.5, 21]) await show(`${hour} h`, { hour });
    await show('evening, lamp', { hour: 21, lamp: true });
    for (const weather of ['rain', 'storm']) for (const hour of [13, 22]) await show(`${weather} ${hour} h`, { weather, hour, lamp: true });
    await show('flash', { weather: 'storm', flags: { sky: { flash: 1 } } });
    for (const water of [0, 0.2, 1]) for (const grown of [0, 0.5, 1]) await show(`plant ${water} ${grown}`, { flags: { plant: { water, grown } } });
    await show('all on', { flags: { handfan: { on: true }, globe: { snows: 1 }, pane: { fog: 1 }, mister: { wet: true, full: 0.2 }, magnifier: { wet: true }, sky: { birds: ['goes', 'away', 'comes'] } } });
    await show('gone', { marks: { globe: { away: true }, magnifier: { at: [0, 5], yaw: 40 } } });
    const things = [...world.kit.things.values()].map(({ id, definition }) => [id, WINDOW_DEFS.includes(definition)]);
    // What stands fast stands where the 3D has it.
    const fast = SILL_PROPS.filter(({ id }) => ['plant', 'avocado'].includes(id)).map(({ id, at }) => {
      const p = world.kit.root.getObjectByName(id)?.position;
      return [id, Boolean(p) && Math.hypot(p.x - at[0], p.z - at[1]) < 1e-6];
    });
    const triangles = world.triangles().all;
    world.dispose();
    return { wrong, errors, greys, things, fast, triangles, left: { ...world.renderer.info.memory } };
  });
  check('every shader is made', !told.wrong.length, told.wrong[0]);
  check('no error of the card in any state', !told.errors.length, told.errors.join('; '));
  check('no picture is black or blank', Object.values(told.greys).every((v) => v > 3 && v < 235), Object.entries(told.greys).map((v) => v.join(' ')).join(', '));
  check('four things, with the 3D’s definitions', told.things.length === 4 && told.things.every(([, ok]) => ok), told.things.map(([id]) => id).join(' '));
  check('the plants stand where the 3D has them', told.fast.length === 2 && told.fast.every(([, ok]) => ok));
  check('light enough for a phone', told.triangles < 220e3, `${told.triangles} triangles`);
  check('nothing is left on the card', !told.left.geometries && !told.left.textures, JSON.stringify(told.left));
} finally {
  await game.close();
}
if (bad) process.exit(1);
