import * as THREE from 'three';
import { nameOf } from '../three/names.js';
import { createWorld, placeOf } from './world/index.js';

/**
 * Gotchii at his place in the room, for scene.js: the names of `createStage` (stage.js), with the world of docs/REALROOM.md behind them. What it has beside them:
 * `rise`, how high the front view of the place looks down, degrees; `set(facts)`, those of facts.js; `settle()`; `busy`, whether light is still being worked out.
 */
export async function createPlaced({ canvas, place: id, size, level, body, look, makers, mesh, seeds, facts }) {
  const place = await placeOf(id);
  const { position, target } = place.camera ?? place.def.camera;
  const [x, y, z] = position.map((v, i) => v - target[i]);
  const rise = THREE.MathUtils.radToDeg(Math.atan2(y, Math.hypot(x, z)));
  const camera = { turn: 0, rise, away: 1, spot: null };
  let known = {};
  /** Only what is another since the last time, in the words of the world. */
  function change(next) {
    const { away, flags, hour, weather, ...others } = next;
    const all = { ...others, sky: [hour, weather], flags, away };
    const now = Object.fromEntries(Object.entries(all).filter(([key, v]) => JSON.stringify(v) !== JSON.stringify(known[key])));
    known = { ...known, ...now };
    const { sky, away: gone, ...rest } = now;
    if (sky) [rest.hour, rest.weather] = sky;
    if (gone) rest.marks = Object.fromEntries([...world.things.keys()].filter((thing) => gone.includes(nameOf(thing))).map((thing) => [thing, { away: true }]));
    return Object.keys(rest).length ? rest : null;
  }
  const { away: _, ...first } = facts;
  const world = createWorld({ canvas, place, size, level, body, mesh, makers, look, seeds, state: first });
  const aimed = () => Object.assign(world.camera, camera, { rise: camera.rise - rise });
  return {
    renderer: world.renderer, camera, rise,
    get busy() { return world.work.length > 0; },
    get things() { return [...world.things.values()].map(({ id: thing, object }) => ({ id: thing, seen: object.visible })); },
    size: world.size, fine: world.fine, pose: world.pose, look: world.look, swap: world.swap, vision: world.vision, settle: world.settle, dispose: world.dispose,
    /** Its light is the room's. */
    light() {},
    aim: (...at) => (aimed(), world.aim(...at)),
    see: (point) => (aimed(), world.see(point)),
    frame: (seconds) => (aimed(), world.frame(seconds)),
    async ready() {
      await world.load();
      const more = change(facts);
      if (more) world.set(more, { fast: true });
    },
    /** → whether anything is another now */
    set(next, how) {
      const more = change(next);
      if (more) world.set(more, how);
      return more !== null;
    },
  };
}
