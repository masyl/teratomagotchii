import * as THREE from 'three';
import { CONFIG } from './config.js';
import { createClock } from './core/clock.js';
import { installDebug } from './core/debug.js';
import { createEvents } from './core/events.js';
import { createPointer } from './core/pointer.js';
import { createReset } from './core/reset.js';
import { createSkin } from './core/skin.js';
import { createTime } from './core/time.js';
import { Hand } from './hands/Hand.js';
import { createI18n } from './i18n/i18n.js';
import { engineReady } from './render/engine.js';
import { Pipeline } from './render/Pipeline.js';
import { createRoom } from './room/index.js';
import { withStableRenderer } from './stable/index.js';
import { createInteractables } from './world/interactables.js';
import { createGrid } from './world/grid.js';
import { createOutline } from './world/outline.js';
import { createPlacement } from './world/placement.js';
import { createShadows } from './world/shadows.js';
import { createSlots } from './world/slots.js';
import { createCloseups } from './closeups/index.js';
import { createStory } from './story/index.js';
import { createBed } from './views/three/bed.js';
import { createKit } from './views/three/kit.js';
import { createLetters } from './views/three/letters.js';
import { createLitter } from './views/three/litter.js';
import { createTools } from './views/three/tools.js';
import { createDesk } from './views/three/desk.js';
import { createFollow } from './views/three/follow.js';
import { createNear } from './near/index.js';
import { createSay } from './views/three/say.js';
import { createTattooing } from './views/three/tattoos/index.js';
import { createPlaces } from './views/three/places.js';
import { createProps } from './views/three/props.js';
import { createLies } from './views/three/lies.js';
import { createDial } from './views/three/radio.js';
import { loadModel } from './gotchii/model.js';

/** Boot, package loading with stubs, and the frame loop (ARCHITECTURE §2, §4). */

/** Each package: its factory's name, its entry and its permanent stub (explicit imports, for the bundler). */
const PACKAGES = {
  look: { factory: 'createHandLook', entry: () => import('./hands/look.js'), stub: () => import('./stubs/look.js') },
  scene: { factory: 'createScenes', entry: () => import('./scene/index.js'), stub: () => import('./stubs/scene.js') },
  gotchii: { factory: 'createGotchii', entry: () => import('./gotchii/index.js'), stub: () => import('./stubs/gotchii.js') },
  objects: { factory: 'createObjects', entry: () => import('./objects/index.js'), stub: () => import('./stubs/objects.js') },
  controls: { factory: 'createControls', entry: () => import('./input/index.js'), stub: () => import('./stubs/controls.js') },
  vision: { factory: 'createVision', entry: () => import('./vision/index.js'), stub: () => import('./stubs/vision.js') },
  sound: { factory: 'createSound', entry: () => import('./sound/index.js'), stub: () => import('./stubs/sound.js') },
  hud: { factory: 'createHud', entry: () => import('./ui/index.js'), stub: () => import('./stubs/hud.js') },
};

/** Build package `key`: its entry, or its stub when asked for or when it is broken. */
async function build(game, key) {
  // A bare stage may do without one of them.
  const own = game.stage?.packages?.[key];
  if (own) return ((game.loaded[key] = 'stage'), own(game));
  const { factory, entry, stub } = PACKAGES[key];
  const only = game.settings.get('only');
  if (game.settings.get('stub').includes(key) || (only.length && !only.includes(key))) {
    game.loaded[key] = 'stub';
    return (await stub())[factory](game);
  }
  const children = new Set(game.world.children);
  const things = new Set(game.interactables.list());
  try {
    const built = (await entry())[factory](game);
    game.loaded[key] = 'real';
    return built;
  } catch (err) {
    console.error(`[ttg] package ${key} failed`, err);
    game.debug.errors.push(`package ${key} failed: ${err?.stack ?? err}`);
    // Clear what the factory left behind before the stub adds the same things.
    for (const child of [...game.world.children]) if (!children.has(child)) child.removeFromParent();
    for (const it of game.interactables.list()) if (!things.has(it)) game.interactables.remove(it.id);
    game.loaded[key] = 'fallback';
    return (await stub())[factory](game);
  }
}

function createCamera({ fov, near, far, position, target }) {
  const camera = new THREE.PerspectiveCamera(fov, innerWidth / innerHeight, near, far);
  camera.position.fromArray(position);
  camera.lookAt(...target);
  camera.updateMatrixWorld();
  return camera;
}

let game;
let shadows;
let outline;

async function boot(game, canvas, model) {
  game.handLook = await build(game, 'look');
  game.hands = { left: new Hand({ side: 'left', game }), right: new Hand({ side: 'right', game }) };
  game.room = createRoom(game);
  game.scenes = await build(game, 'scene');
  game.model = await model;
  game.gotchii = await build(game, 'gotchii');
  game.objects = await build(game, 'objects');
  shadows = createShadows(game);
  game.controls = await build(game, 'controls');
  outline = createOutline(game);
  game.vision = await build(game, 'vision');
  game.sound = await build(game, 'sound');
  game.hud = await build(game, 'hud');
  game.pipeline.compile({ scene: game.scenes.chunk, hand: game.handLook.chunk, vision: game.vision.chunk });
  game.closeups = createCloseups(game);
  game.near = createNear(game);
  game.say = createSay(game);
  game.props = createProps(game);
  game.bed = createBed(game);
  game.kit = createKit(game);
  game.litter = createLitter(game);
  game.letters = createLetters(game);
  game.lies = createLies(game);
  game.tools = createTools(game);
  game.desk = createDesk(game);
  game.places = createPlaces(game);
  game.dial = createDial(game, game.say);
  game.story = createStory(game);
  game.follow = createFollow(game, game.say);
  game.tattooing = createTattooing(game);
  game.desk.begin();
  await game.store.restore();
  // One of them that cannot take the saved game as it is leaves the picture as it was built: the game starts all the same.
  for (const part of ['follow', 'props', 'bed', 'lies', 'tools', 'say', 'kit', 'litter', 'letters']) {
    try {
      game[part].begin();
    } catch (err) {
      console.warn(`[ttg] ${part}: the saved game cannot be shown as it is:`, err);
    }
  }
  game.sound.begin();
  game.room.refresh(); // for what was saved: the sounds bring their weather, the plant its last day
  if (game.settings.get('look')) game.scenes.look(game.settings.get('look'), { duration: 0 }).catch((err) => console.warn(`[ttg] ${err.message}`));
  if (game.settings.get('closeup')) game.closeups.open(game.settings.get('closeup'));
  game.tattooing.begin();
  new ResizeObserver(() => game.pipeline.resize()).observe(canvas);
}

/** Steps 1–4 of the frame. */
function step(dt) {
  game.controls.update(dt);
  game.hands.left.update(dt);
  game.hands.right.update(dt);
  game.controls.lateUpdate(dt);
  game.closeups.update(dt);
  // The room goes on behind an open close-up, and finds the camera where it left it.
  game.closeups.asRoom(() => {
    game.objects.update(dt);
    game.gotchii.update(dt);
    shadows.update();
    outline.update();
    game.grid.update();
    game.scenes.update(dt);
    game.near.update(dt); // it moves the camera on from where the scene has it
    game.vision.update(dt);
    game.sound.update(dt);
    game.sound.setMuted(game.page.get('mute') || !game.page.audible);
  });
  game.props.update();
  game.bed.update();
  game.kit.update();
  game.lies.update();
  game.tools.update(dt);
  game.desk.update(dt);
  game.dial.update(dt);
  game.tattooing.update(dt);
  game.say.update(dt);
  game.story.update(dt);
  game.hud.update(dt);
  game.stage?.update?.(dt);
}

/**
 * Starts the game on a canvas and a HUD layer that are in the page, and gives it once it runs, or once it could not start (`game.ready` says which).
 * link, page: the game of the text and what the views share (docs/VIEWS.md part 7); settings, store, updater: those of the page; isNew: whether there was no saved game; updates: where the
 * updater says that a new version comes. The HUD package finds its layer by its id (`#hud`).
 * stage: a bare stage in the place of the bedroom (ARCHITECTURE §10.8): { def: its scene, packages: { key: (game) => … } in the place of some, update(dt): last in the frame }.
 */
export async function start({ canvas, link, page, settings, store, isNew, updater, updates, stage = null }) {
  const model = loadModel(settings, link.state.body ?? {}); // beside the rest: null, at once, unless the shared body is chosen
  await engineReady();
  game = { config: CONFIG, settings, store, isNew, link, page, updater, stage };
  window.__game = game;
  const ready = installDebug(game, canvas);

  game.events = createEvents();
  game.clock = createClock(game);
  game.time = createTime({ step, render: () => game.pipeline.render() });
  game.reset = createReset(game);
  updates.on('update', (release) => game.events.emit('update', release));
  game.i18n = createI18n(game);
  game.skin = createSkin(game);
  game.world = new THREE.Scene();
  game.camera = createCamera(CONFIG.camera);
  game.pipeline = withStableRenderer(new Pipeline({ canvas, ...game }), game);
  game.pointer = createPointer({ canvas, ...game });
  game.interactables = createInteractables();
  game.placement = createPlacement(game);
  game.slots = createSlots(game);
  game.grid = createGrid(game);

  await boot(game, canvas, model).then(
    () => {
      if (game.settings.get('paused')) game.time.pause();
      let last = performance.now();
      const frame = (now) => {
        requestAnimationFrame(frame);
        const dt = Math.max(0, now - last) / 1000;
        last = now;
        game.time.frame(dt);
        ready.resolve();
      };
      requestAnimationFrame(frame);
    },
    (err) => {
      console.error('[ttg] boot failed', err);
      ready.reject(err);
    },
  );
  return game;
}
