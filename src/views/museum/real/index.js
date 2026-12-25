/**
 * The row in 3D realism (docs/VIEWS.md part 16, museum). It has no row of its own: where each thing is, how it is turned and where the eye is come from the pixel 3D, which goes on
 * underneath without drawing.
 */
import * as THREE from 'three';
import { VISION_MODES } from '../../../vision/modes.js';
import { askedChoice, choiceFrom, ratioOf, specOf } from '../../real/graphics/settings.js';
import { createWorld } from '../../real/world/index.js';
import { trianglesOf } from '../../real/world/weight.js';
import { place } from './place.js';

/** The light of the row, as the world has it. */
const LIGHTS = {
  day: { hour: 12, weather: 'rain', lamp: false, bulb: true, nightstand: false },
  lamp: { hour: 22.5, weather: 'fair', lamp: true, bulb: false, nightstand: false },
  dark: { hour: 22.5, weather: 'fair', lamp: false, bulb: false, nightstand: true },
};
/** What a state of the museum is there, by the id of the thing: flags for its `show`. What is not here is not shown there yet. */
const FLAGS = {
  sponge: { dry: {}, halfwet: { wet: 0.5 }, wet: { wet: 1 } },
  spoon: { empty: {}, full: { loaded: 1 } },
  pillow: { flat: {}, stands: { up: true }, sat: { weight: 1 } },
  musicbox: { still: {}, wound: { playing: true } },
  flashlight: { off: {}, on: { on: true } },
  handfan: { off: {}, on: { on: true } },
  controller: { still: {}, held: { down: Array(12).fill(1) } },
  globe: { still: {}, snow: { snows: 1 } },
  scissors: { open: { open: 1 }, closed: { open: 0 } },
  hat: { lies: {}, holes: { holed: true } },
};
/** The flags of a thing in a state, or null: it is not shown so. */
function flagsOf(id, state, game, say) {
  if (!state) return {};
  const kind = id.replace(/-\d+$/, '');
  const own = typeof state.own === 'function' ? state.own(game) : state.own;
  // What is drawn on a photo is not on the realistic one.
  if (kind === 'photo' && own?.marks) return null;
  if (['markers', 'paper', 'photo'].includes(kind)) return own ?? {};
  if (kind === 'note') return { text: say(state.label) };
  return (FLAGS[id] ?? FLAGS[kind])?.[state.id] ?? null;
}
/** The first state is how everything lies there. */
const isFirst = ({ exhibit, state }) => state === (exhibit.states[0] ?? null);

/** box: takes the canvas; query: the address; far(share): how far it is → { frame(), size(), light(id), vision(mode), has(id), shows(slot), triangles(id), dispose() } */
export async function createRealRow({ game, row, box, page, query, light, say, far }) {
  const choice = askedChoice(query) ?? choiceFrom(null);
  const spec = specOf(choice);
  const canvas = document.createElement('canvas');
  canvas.className = 'real';
  canvas.dataset.ui = 'museum-real-picture';
  const world = createWorld({ canvas, level: spec.level, own: spec.own, place, state: { ...LIGHTS[light], marks: {}, flags: {} } });
  let isGone = false;
  function size() {
    const [w, h] = [innerWidth, innerHeight];
    world.size(w, h, ratioOf(choice.ppi, w, h, devicePixelRatio || 1, page.touch));
  }
  size();
  world.vision(VISION_MODES[page.get('vision')]);
  await world.load({ whole: false, far });
  if (isGone) return null;
  // Its light is on the table; it is not seen itself.
  world.roomRoot.visible = false;
  // Nobody sits there: the shade under him is nowhere near.
  world.light.uHimAt.value.set(0, -1e4, 0, 0.01);
  world.refresh();
  box.append(canvas);

  const has = (id) => world.things.has(id);
  const shows = (slot) => has(slot.exhibit.id) && (isFirst(slot) || flagsOf(slot.exhibit.id, slot.state, game, say) !== null);
  let told = '';
  let last = '';
  /** What is near the middle is there, as it is; the rest is nowhere. */
  function tell(near) {
    const flags = {};
    for (const slot of near) flags[slot.exhibit.id] = (shows(slot) && flagsOf(slot.exhibit.id, slot.state, game, say)) || {};
    const key = JSON.stringify(flags);
    if (key === told) return;
    told = key;
    world.set({ flags, marks: Object.fromEntries([...world.things.keys()].map((id) => [id, flags[id] ? { at: [0, 0] } : { away: true }])) });
    last = '';
  }
  const ahead = new THREE.Vector3();
  let then = game.time.now;
  return {
    canvas, world, has, shows, size,
    light: (id) => world.set(LIGHTS[id]),
    vision: (mode) => world.vision(VISION_MODES[mode]),
    frame() {
      const near = row.slots.filter((slot) => slot.isNear && has(slot.exhibit.id) && slot.exhibit.isHere);
      tell(near);
      const now = [];
      for (const { exhibit: { id, object3D } } of near) {
        const { object } = world.things.get(id);
        object.position.copy(object3D.position);
        object.quaternion.copy(object3D.quaternion);
        now.push(...object3D.position.toArray(), ...object3D.quaternion.toArray());
      }
      // Moved: the shadows go along.
      const key = now.map((v) => v.toFixed(2)).join();
      if (key !== last) world.refresh();
      last = key;
      const { camera } = game;
      camera.getWorldDirection(ahead);
      world.camera.free = { position: camera.position.toArray(), target: camera.position.clone().addScaledVector(ahead, 20).toArray(), fov: camera.fov };
      const seconds = Math.max(0, Math.min(0.1, game.time.now - then));
      then = game.time.now;
      world.frame(seconds);
    },
    triangles: (id) => trianglesOf(world.things.get(id).object),
    settle: () => world.settle({ whole: false }),
    dispose() {
      isGone = true;
      world.dispose();
      canvas.remove();
      world.renderer.forceContextLoss?.();
    },
  };
}
