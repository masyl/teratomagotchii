/**
 * A stage of the zoo in 3D realism (docs/VIEWS.md part 16, zoo). Nothing happens here: the pixel 3D goes on underneath without drawing, with its hands, its physics and its game, and this shows
 * the same things at the same places, and him as he is. What it does not have is named where it stands.
 */
import * as THREE from 'three';
import { REST, createMotion } from '../../../body/index.js';
import { is, value } from '../../../game/read.js';
import { REST_HEIGHT } from '../../../gotchii/shape.js';
import { VISION_MODES } from '../../../vision/modes.js';
import { make } from '../../editor/panel.js';
import { askedChoice, choiceFrom, ratioOf, specOf } from '../../real/graphics/settings.js';
import { MAKERS } from '../../real/him.js';
import { createIdle } from '../../real/idle.js';
import { createWorld } from '../../real/world/index.js';
import { createHim } from './him.js';
import { placeFor } from './place.js';

/** The light on the table, as the world has it: that of the museum. */
const LIGHTS = {
  day: { hour: 12, weather: 'rain', lamp: false, bulb: true, nightstand: false },
  lamp: { hour: 22.5, weather: 'fair', lamp: true, bulb: false, nightstand: false },
  dark: { hour: 22.5, weather: 'fair', lamp: false, bulb: false, nightstand: true },
};
/** A turn of the ball, a key half down: not told anew for less than this. */
const round = (v, by = 50) => Math.round(v * by) / by;
/** What of a thing is to be seen there, by its id without the number: (how the pixel 3D shows it, the thing, the game) → flags for its `show`. */
const FLAGS = {
  sponge: (_, it) => ({ wet: it.flags.wet ? round(it.charge, 10) : 0 }),
  towel: (_, it) => ({ wet: it.flags.wet ? round(it.charge, 10) : 0 }),
  spoon: (_, it) => ({ loaded: it.flags.loaded ? 1 : 0 }),
  pillow: (_, it, game) => ({ up: Boolean(it.wall?.()), weight: game.interactables.get('gotchii').slot === 'pillow.seat' ? 1 : 0 }),
  blanket: ({ tucked }, it) => ({ slot: it.slot ?? '', tucked: tucked?.map((v) => round(Number(v), 10)) }),
  musicbox: (_, it) => ({ playing: Boolean(it.playing()) }),
  flashlight: ({ on }) => ({ on }),
  handfan: ({ on }) => ({ on }),
  globe: (_, it) => ({ snows: round(it.snows().falling, 10) }),
  scissors: ({ open }) => ({ open: round(open) }),
  hat: ({ holed }, it) => ({ on: it.slot ?? '', holed }),
  sock: ({ full }, it) => ({ on: it.slot ?? '', full: round(full ?? 0, 10) }),
  controller: ({ down }) => ({ down }),
  markers: ({ colour }) => ({ colour: colour ?? 0 }),
  paper: ({ marks }) => ({ marks }),
  photo: ({ picture, seen }) => ({ picture, seen: round(seen ?? 1) }),
  note: ({ text }) => ({ text }),
};
const kindOf = (id) => id.replace(/-\d+$/, '');
/** What he wears goes with him by itself; anything else is where the pixel 3D has it. */
const isWorn = (id, slot) => slot?.startsWith('gotchii.') && ['hat', 'sock', 'blanket'].includes(id);

/**
 * view: the game of the pixel 3D (src/main.js); after: a node, the canvas comes after it; now(): { place, light, shape, recipe, tone }: the row's place or null, one of the three lights, and
 * who he is; say; query: the address; far(share): how far it is → { frame(), size(), be(): what `now` says is another, settle(), dispose() … }
 */
export async function createRealStage({ game, after, page, query, now, say, far }) {
  const choice = askedChoice(query) ?? choiceFrom(null);
  const spec = specOf(choice);
  const { place: id } = now();
  const canvas = make('canvas', { class: 'zoo-real', 'data-ui': 'zoo-real-picture' });
  const marks = make('div', { class: 'zoo-marks' });
  const { link } = game;

  // ─── Him ───
  const it = game.interactables.get('gotchii');
  const lookOf = () => {
    const has = (what) => Number(value(link.state, 'Gotchii', what) ?? 0);
    const inside = is(link.state, 'Gotchii is Inside Out');
    return { tone: now().tone, dirt: has('Dirt'), wet: game.gotchii.wet, tangle: has('Tangle'), tired: Math.max(0, (has('Fatigue') - 0.3) / 0.7), asleep: inside || is(link.state, 'Gotchii is Asleep'), inside, tattoos: link.state.tattoos.on };
  };
  const him = createHim({ level: spec.level, made: (next) => void (his = next, world.swap(next.body, next.mesh, next.seeds), born()) });
  const wanted = () => {
    const { shape, recipe } = now();
    return { shape, recipe, inside: is(link.state, 'Gotchii is Inside Out'), hair: link.state.hair };
  };
  const motion = createMotion();
  let his = null;
  let idle = null;
  function born() {
    motion.feel = his.body.recipe.feel;
    idle = createIdle(his.body.recipe.seed);
  }

  // ─── The world ───
  const shine = () => {
    const { light } = now();
    if (!id) return LIGHTS[light];
    const { hour, minute } = link.state.time;
    return { hour: hour + minute / 60, weather: now().weather ?? 'fair', lamp: false, bulb: light === 'lamp', nightstand: light === 'dark' };
  };
  const [place, first] = await Promise.all([placeFor(id), him.ask(wanted())]);
  his = first;
  born();
  const world = createWorld({ canvas, level: spec.level, own: spec.own, makers: MAKERS, ...his, place, look: { ...lookOf(), flush: 0, gaze: [0, 0] }, state: { ...shine(), marks: {}, flags: {} } });
  let isGone = false;
  function size() {
    const [w, h] = [innerWidth, innerHeight];
    world.size(w, h, ratioOf(choice.ppi, w, h, devicePixelRatio || 1, page.touch));
  }
  size();
  world.vision(VISION_MODES[page.get('vision')]);
  await world.load({ whole: false, far });
  // On the table its light is there and the room is not.
  if (!id) world.roomRoot.visible = false;
  world.pose(REST);

  // ─── What stands there ───
  const has = (thing) => world.things.has(thing);
  const spot = new THREE.Vector3();
  const seat = [0, 0, 0];
  let told = '';
  let lit = '';
  let last = '';
  function tell() {
    const { x, y, z } = it.object3D.position;
    [x, z, Math.max(0, y - REST_HEIGHT)].forEach((v, i) => Math.abs(v - seat[i]) > 0.04 && (seat[i] = v));
    const flags = { plant: link.state.plant, ...(id === 'floor' && { telly: { on: game.room.telly.on } }) };
    for (const thing of game.objects.list) if (has(thing.id)) flags[thing.id] = FLAGS[kindOf(thing.id)]?.({ ...thing.own.view?.() }, thing, game) ?? {};
    const key = JSON.stringify([flags, seat]);
    if (key !== told) {
      told = key;
      const its = Object.fromEntries([...world.things.keys()].map((one) => [one, flags[one] ? { at: [0, 0] } : { away: true }]));
      world.set({ flags, marks: { ...its, gotchii: { at: [...seat] } } });
      last = '';
    }
    const light = JSON.stringify(shine());
    if (light !== lit) world.set(shine());
    lit = light;
    const spots = [];
    for (const { id: one, slot, object3D } of game.objects.list) {
      if (!has(one)) continue;
      const { object } = world.things.get(one);
      if (isWorn(one, slot)) object.position.set(seat[0], seat[2], seat[1]), object.quaternion.identity();
      else object.position.copy(object3D.position), object.quaternion.copy(object3D.quaternion);
      spots.push(...object.position.toArray(), ...object.quaternion.toArray());
    }
    // Moved: the shadows go along.
    const moved = spots.map((v) => v.toFixed(2)).join();
    if (moved !== last) world.refresh();
    last = moved;
  }
  /** Names of what is not there, where it is; and a ring where each hand is, for it has none. */
  const cards = new Map();
  function mark() {
    const shown = new Map();
    // Many of one kind (candies) are named once; each has its dot.
    const named = new Set();
    for (const { id: one, nameKey, object3D } of game.objects.list) {
      if (has(one)) continue;
      shown.set(one, { class: named.has(nameKey) ? 'dot' : 'card', at: object3D.position, text: named.has(nameKey) ? '' : `${say(nameKey)}: ${say('zoo.real.none')}` });
      named.add(nameKey);
    }
    for (const side of ['left', 'right']) if (game.hands[side].mirror.visible) shown.set(side, { class: 'hand', at: game.hands[side].markerWorld('palm_center', new THREE.Vector3()), text: '' });
    for (const [key, node] of cards) if (!shown.has(key)) node.remove(), cards.delete(key);
    for (const [key, { class: kind, at, text }] of shown) {
      if (!cards.has(key)) {
        cards.set(key, make('span', { class: kind, 'data-of': key }));
        marks.append(cards.get(key));
      }
      const node = cards.get(key);
      if (node.className !== kind) node.className = kind;
      if (node.textContent !== text) node.textContent = text;
      spot.copy(at).project(game.camera);
      node.style.transform = `translate(${(((spot.x + 1) / 2) * innerWidth).toFixed(1)}px, ${(((1 - spot.y) / 2) * innerHeight).toFixed(1)}px) translate(-50%, -50%)`;
    }
  }

  const ahead = new THREE.Vector3();
  let then = game.time.now;
  let looked = '';
  function frame() {
    const look = lookOf();
    him.be(wanted()).catch((error) => isGone || console.warn(`view zoo: ${error.stack ?? error}`));
    tell();
    const seconds = Math.max(0, Math.min(0.1, game.time.now - then));
    then = game.time.now;
    const own = idle.step(seconds, look);
    motion.asleep = look.asleep;
    motion.squeeze(own.squeeze);
    world.pose(motion.step(seconds));
    const { inside, ...others } = look;
    const key = JSON.stringify(others);
    world.look(key === looked ? { gaze: own.gaze } : { ...others, gaze: own.gaze });
    looked = key;
    const { camera } = game;
    camera.getWorldDirection(ahead);
    world.camera.free = { position: camera.position.toArray(), target: camera.position.clone().addScaledVector(ahead, 20).toArray(), fov: camera.fov };
    world.frame(seconds);
    mark();
  }
  after.after(canvas, marks);
  return {
    canvas, world, has, size, frame, place: id,
    /** For the checks: who he is now, and where he and the things are. */
    look: () => ({ inside: his.body.inside, seat: [...seat], things: [...world.things.values()].filter(({ object }) => object.visible).map(({ id: one }) => one), cards: [...marks.querySelectorAll('.card')].map((node) => node.dataset.of) }),
    show: (to) => void (canvas.hidden = marks.hidden = !to),
    vision: (mode) => world.vision(VISION_MODES[mode]),
    settle: () => world.settle({ whole: false }),
    dispose() {
      isGone = true;
      him.dispose();
      world.dispose();
      canvas.remove();
      marks.remove();
      world.renderer.forceContextLoss?.();
    },
  };
}
