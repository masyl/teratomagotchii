import * as THREE from 'three';
import { start } from '../../main.js';
import { createEvents } from '../../core/events.js';
import { createSettings } from '../../core/settings.js';
import { applyPose } from '../../body/index.js';
import { createControls } from '../../stubs/controls.js';
import { createHud } from '../../stubs/hud.js';
import { createSound } from '../../stubs/sound.js';
import { group } from '../../scene/parts.js';
import { worldMaterial } from '../../util/pixelTexture.js';
import { standAt } from '../real/camera.js';
import { createOwnGame } from '../shared/ownGame.js';
import { placeOfBorn } from '../../game/hair.js';
import { createGrip } from './grip.js';
import { cardOf } from '../../body/card.js';
import { createAhead } from './ahead.js';
import { hairOf } from './tufts.js';

/**
 * The pixel 3D's Gotchii of the same recipe, beside the one of scene.js (docs/VIEWS.md, editor): the pixel 3D itself (src/main.js) on a bare stage with a game of its own in memory, as in
 * the zoo, with the shared model (src/gotchii/shared) and without hands, buttons and sounds. Its pixels, colours and bands are its own; the camera is that of scene.js. Loaded once he is in the first picture.
 */

/** The lens of the other picture (../real/stage.js), degrees. */
const LENS = 26;
/** cm: how far the plain ground goes. */
const WIDE = 400;
/** The lights of ../real/lights.js as this one has them: from above and below, and the lamp. */
const LIT = {
  lamp: { sky: ['#ffe2bd', '#7d5c4c', 0.85], lamp: ['#ffcf94', 2.4, [-20, 34, 26]] },
  day: { sky: ['#ffffff', '#b8a898', 2.1], lamp: ['#fff6e6', 1.5, [14, 40, 30]] },
  behind: { sky: ['#c9b6a8', '#5c4a4c', 0.55], lamp: ['#ffcf94', 2.8, [-9, 26, -30]] },
};

/** What he stands on, as a scene for `game.stage` (ARCHITECTURE §10.8) → { def, light(name), colour(hex) } */
function createPlain() {
  const sky = new THREE.HemisphereLight('#ffffff', '#ffffff', 1);
  sky.position.set(0, 1, 0);
  const lamp = new THREE.PointLight('#ffffff', 1, 0, 0);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, WIDE).rotateX(-Math.PI / 2), worldMaterial());
  top.position.y = -0.02;
  const root = group('editor', top, sky, lamp);
  const far = new THREE.Color();
  let world = null;
  const def = {
    id: 'desk',
    part: 'bed',
    at: { position: [0, 0, 0], yaw: 0 },
    camera: { position: [0, 12, 60], target: [0, 5, 0], fov: LENS },
    background: '#2b2826',
    fixtures({ game, room }) {
      world = game.world;
      room.group.visible = false;
      room.shade.on = false;
      world.add(root);
      return [];
    },
    // (The hands rest beside it: they have no shadow.)
    bounds: { minX: -16, maxX: 16, minZ: -16, maxZ: 16 },
    surface: { cell: 4, x: -14, z: -14, cols: 7, rows: 7, props: [] },
    spawns: { gotchii: [0, 0, 0] },
    rest: [21, 3, 9],
    looks: { front: { yaw: 0, pitch: 0 } },
  };
  return {
    def,
    light(name) {
      const { sky: [above, below, much], lamp: [colour, more, at] } = LIT[name] ?? LIT.lamp;
      sky.color.set(above);
      sky.groundColor.set(below);
      sky.intensity = much;
      lamp.color.set(colour);
      lamp.intensity = more;
      lamp.position.set(...at);
    },
    colour(hex) {
      top.material.color.set(hex);
      if (world) world.background = far.set(hex).multiplyScalar(0.35);
    },
  };
}

/**
 * box: takes the canvas. at: where the camera is, that of scene.js. look: { hunger, dirt, tangle, tired, wet, inside, tone }.
 * on: { drawn(): a picture is about to be drawn }.
 */
export async function createPixels({ box, page, at, recipe, look, light, ground, on }) {
  const canvas = document.createElement('canvas');
  canvas.id = 'view';
  // Parts of the pixel 3D put boxes of their own in there, which are not seen here.
  const hud = document.createElement('div');
  hud.id = 'hud';
  hud.hidden = true;
  box.append(canvas, hud);
  const plain = createPlain();
  const settings = createSettings();
  const own = createOwnGame({ settings, page, by: 'editor', ways: { body: 'shared', first: null, effects: false } });
  // His tone is one of the stage: it is not that of the player.
  const ofPage = own.settings;
  own.settings = { ...ofPage, get: (key) => (key === 'skin' ? look.tone : ofPage.get(key)), set: (key, value) => key === 'skin' || ofPage.set(key, value) };
  // Who he is, is told to the model alone: the game round it would read all its rules again for each picture of a drag.
  const { link } = own;
  let [told, state] = [null, null];
  own.link = Object.create(link, { state: { get() {
    if (state?.of !== link.state || state.told !== told) state = { of: link.state, told, is: { ...link.state, body: { ...link.state.body, recipe: told, name: null } } };
    return state.is;
  } } });
  /** He is that one, with the hair of that one. */
  let combed = '';
  let game = null;
  /** In the game longer hair grows before one's eyes; here it is there. */
  function comb() {
    game.gotchii.groom.follow(own.link.state.hair);
    game.gotchii.groom.update(9);
  }
  function be(next) {
    told = next;
    const hair = hairOf(next, placeOfBorn);
    const is = JSON.stringify(hair);
    if (is === combed) return;
    combed = is;
    own.link.control('hair', hair);
    if (game) comb();
  }
  be(recipe);
  const presses = new Map();
  /** Whom he is to be, when he is not yet. */
  let [wanted, isResting, changes] = [null, false, false];
  const ahead = createAhead();
  function become() {
    if (!wanted || isResting) return;
    be(wanted);
    wanted = null;
  }
  let isLeft = false;

  function place() {
    const { camera, model } = game;
    const { position, middle } = standAt(at, at.frame ?? model.body.box, LENS, camera.aspect);
    camera.position.set(...position);
    camera.lookAt(...middle);
    camera.updateMatrixWorld();
  }
  /** Last in each frame. */
  function update(dt) {
    if (!game) return;
    // The game sees it in the picture after this: until then the card is at it.
    if (ahead.step(performance.now(), changes, cardOf()) && wanted && !isResting) game.model.ask(wanted);
    changes = false;
    become();
    place();
    for (const spot of presses.values()) him().onPress({ point: pointOf(spot), dt });
    on.drawn();
  }
  const him = () => game.interactables.get('gotchii');
  /** Where a spot of him, as hit() gives it, is now. */
  const pointOf = ({ position }) => new THREE.Vector3(...applyPose([...position], game.model.shape.numbers));

  // (`packages` in the place of the hands of the player, the buttons and the sounds.)
  const made = await start({ canvas, page, updater: {}, updates: createEvents(), ...own, stage: { def: plain.def, packages: { controls: createControls, hud: createHud, sound: createSound }, update } });
  await made.ready;
  if (!made.model) throw new Error('the shared model could not be made');
  game = made;
  comb();
  for (const side of ['left', 'right']) {
    game.controls.setSource(side, game.controls.sources.idle());
    game.hands[side].mirror.visible = false;
  }
  const run = game.time.frame;
  const render = game.pipeline.render;

  const of = () => {
    const body = game.gotchii.flipped ? game.model.inner : game.model.body;
    if (!body) return null;
    return {
      body, numbers: game.model.shape.numbers, inside: game.gotchii.flipped, size: game.pipeline.sizes.css,
      aim(x, y) {
        const { origin, direction } = game.pointer.ray(x * 2 - 1, 1 - y * 2);
        return { from: origin.toArray(), way: direction.toArray() };
      },
      see(point) {
        const { x, y } = new THREE.Vector3(...point).project(game.camera);
        return [x * 0.5 + 0.5, 0.5 - y * 0.5];
      },
    };
  };
  let ids = 0;
  const pixels = {
    game,
    ...createGrip(of),
    get body() { return of()?.body ?? null; },
    get triangles() { return game.gotchii.triangles; },
    get drawnSize() { return game.pipeline.sizes.scene; },
    show(next, { isDragged = false } = {}) {
      wanted = next;
      changes = isDragged;
      if (!isDragged || !ahead.is) become();
    },
    look(next) {
      look = next;
      game.skin.set(look.tone);
      const { hunger, dirt, tangle, tired, wet, inside } = look;
      game.gotchii.lie(inside);
      own.link.control('set', `Gotchii is ${inside ? '' : 'not '}Inside Out.`);
      game.gotchii.setCare({ hunger, dirt, tangle, fatigue: tired, wet });
    },
    light: plain.light,
    ground: plain.colour,
    vision: (mode) => game.vision.set(mode),
    /** deep: a tap. */
    press(spot, deep) {
      if (deep) return void him().onPoke({ side: 'right', point: pointOf(spot) });
      presses.set(++ids, spot);
      return ids;
    },
    move: (id, spot) => presses.has(id) && presses.set(id, spot),
    release: (id) => presses.delete(id),
    /** Nothing goes on, and nothing is drawn, while it is not seen. */
    rest(is) {
      isResting = is;
      become();
      game.time.frame = is ? () => {} : run;
      game.pipeline.render = is ? () => {} : render;
    },
    dispose() {
      if (isLeft) return;
      isLeft = true;
      game.time.pause();
      game.time.frame = () => {};
      game.pipeline.render = () => {};
      game.follow.off();
      game.pipeline.renderer.dispose();
      game.pipeline.renderer.forceContextLoss();
      canvas.remove();
      hud.remove();
    },
  };
  plain.light(light);
  plain.colour(ground);
  pixels.look(look);
  return pixels;
}
