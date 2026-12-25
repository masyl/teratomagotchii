import * as THREE from 'three';
import { easing } from '../util/easing.js';
import { clamp } from '../util/math.js';
import { calendar } from './defs/calendar.js';
import { plate } from './defs/plate.js';
import { radio } from './defs/radio.js';
import { createFrame } from './frame.js';
import { createCloseupHands } from './hands.js';
import { DEFAULT_LIGHT, STAGE, createStage } from './stage.js';
import { createWallCalendar } from './wallCalendar.js';
import { createWallPlate } from './wallPlate.js';

/**
 * Close-ups (ARCHITECTURE §10.2): a scene for one object, in a panel over the room, where the hands work on it in finer
 * detail. While one is open the game's camera and the hands are on its stage; the room stays where it is, goes on, and is
 * drawn dimmed behind it, seen from where the camera was.
 */

const DEFS = [radio, calendar, plate];
/** The panel comes up from below, and goes back, s. */
const SLIDE = 0.28;
/** How much of the room's light is gone behind it. */
const DIM = 0.62;
/** Below this width over height a close-up shows its narrow layout. */
const NARROW = 0.9;
const ease = easing('cubicOut');
/** One press of an arrow key turns a knob by this, rad. */
const KEY_TURN = Math.PI / 10;

export function createCloseups(game) {
  const { camera, pipeline, events, interactables, controls } = game;
  const defs = new Map();
  /** What is open: { id, def, stage, hands, narrow, t (0 … 1), closing } */
  let open = null;
  /** The room's view of the camera while it is away: { position, quaternion, fov }. */
  let roomView = null;
  /** The camera is in the room's view just now (asRoom). */
  let inRoom = false;
  const roomCamera = new THREE.PerspectiveCamera();
  const frame = createFrame(game, () => closeups.close());

  const viewNow = () => ({ position: camera.position.clone(), quaternion: camera.quaternion.clone(), fov: camera.fov });
  function show({ position, quaternion, fov }) {
    camera.position.copy(position);
    camera.quaternion.copy(quaternion);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  const ahead = new THREE.Quaternion();
  const stageView = () => {
    const { stage, t } = open;
    // The panel comes up: the eye comes down to it.
    return { position: stage.eye.clone().setY(stage.eye.y + (1 - ease(t)) * stage.height), quaternion: ahead, fov: stage.fov };
  };
  const isNarrow = () => pipeline.sizes.css[0] / pipeline.sizes.css[1] < NARROW;

  function build(def) {
    const narrow = isNarrow();
    const object = def.build({ game, narrow });
    const stage = createStage({ world: game.world, def, object, size: narrow ? def.size.narrow : def.size.wide });
    stage.fit(pipeline.sizes.css);
    const use = (part, how, what) => events.emit('closeup:use', { id: def.id, part: part.id, how, what });
    return { id: def.id, def, narrow, stage, object, hands: createCloseupHands(game, { stage, object, use, close: () => closeups.close() }) };
  }

  /** Both hands appear where they are asked to be next, instead of flying there. */
  function cutHands() {
    for (const side of ['left', 'right']) game.hands[side].cut?.();
  }

  function gone() {
    const { id, stage, hands } = open;
    hands.leave();
    open = null;
    stage.dispose();
    pipeline.backdrop = null;
    game.handLook.setCloseupLight?.(null);
    if (!inRoom) show(roomView);
    roomView = null;
    // From their rest spots, in case they are pointed at nothing.
    for (const [side, sign] of [['left', -1], ['right', 1]]) {
      const [x, y, z] = game.scenes.current.rest ?? game.config.hand.rest;
      game.hands[side].aim(new THREE.Vector3(sign * x, y, z));
    }
    cutHands();
    frame.show(null);
    events.emit('closeup:close', { id });
  }

  const closeups = {
    /** See `Closeup` in ARCHITECTURE §10.2. A known id throws. */
    register(def) {
      if (defs.has(def.id)) throw new Error(`Close-up "${def.id}" already exists`);
      defs.set(def.id, def);
    },
    list: () => [...defs.keys()],
    /** null, or { id, def, parts }. It stays until the panel is gone. */
    get current() {
      return open && { id: open.id, def: open.def, parts: open.object.parts };
    },
    /** Put down what is held and show it. → false when it is unknown, one is open, or there is no room for what is held. */
    open(id) {
      const def = defs.get(id);
      if (!def || open) return false;
      controls.drop('all');
      if (['left', 'right'].some((side) => controls.holding(side))) return false;
      roomView = viewNow();
      open = { ...build(def), t: 0, closing: false };
      show(stageView());
      game.handLook.setCloseupLight?.({ ...DEFAULT_LIGHT.hands, ...def.light?.hands });
      behind();
      events.emit('closeup:open', { id });
      return true;
    },
    /** The panel goes down again; `now`: without that. */
    close({ now = false } = {}) {
      if (!open) return;
      open.hands.leave();
      open.closing = true;
      if (now) gone();
    },
    /** Part of the scene's reset. What a close-up works on is reset by its owner. */
    reset: () => closeups.close({ now: true }),
    /** The middle of a part of the open one, world [x, y, z]. */
    at(partId) {
      const part = open?.object.parts.find((one) => one.id === partId);
      return part ? open.hands.centerOf(part).toArray() : null;
    },
    /** The opening of the panel, CSS px: { left, top, width, height }; null while none is open. */
    get opening() {
      return open && { ...open.stage.opening };
    },

    // ── For the controls and the frame loop only ──

    /** The hands of one frame. → { left, right }: what each acts on */
    drive(dt, groups) {
      const targets = open.hands.drive(dt, groups, open.t === 1 && !open.closing);
      // Here, not in `open`: a touch opens it in the middle of a frame, and the hands' next aim is still one in the room.
      if (!open.driven) cutHands();
      open.driven = true;
      return targets;
    },
    act: () => open?.hands.act(),
    update(dt) {
      if (!open) return;
      if (open.narrow !== isNarrow()) {
        open.hands.leave();
        open.stage.dispose();
        Object.assign(open, build(open.def));
      }
      open.stage.fit(pipeline.sizes.css);
      open.t = clamp(open.t + ((open.closing ? -1 : 1) * dt) / SLIDE);
      open.object.update?.(dt);
      if (open.closing && open.t === 0) return gone();
      const { left, right } = open.hands.targets;
      frame.show(open.t === 1 ? { opening: open.stage.opening, says: open.def.says?.(game, (open.hands.focus ?? right ?? left)?.id ?? null, open.object) ?? '' } : null);
      show(stageView());
    },
    /** Run what belongs to the room with the camera where the room left it. */
    asRoom(fn) {
      if (!open) return fn();
      show(roomView);
      inRoom = true;
      try {
        fn();
      } finally {
        inRoom = false;
        if (open) {
          roomView = viewNow();
          behind();
          show(stageView());
        }
      }
    },
  };

  /** What the pipeline draws behind the panel. */
  function behind() {
    roomCamera.position.copy(roomView.position);
    roomCamera.quaternion.copy(roomView.quaternion);
    Object.assign(roomCamera, { fov: roomView.fov, aspect: camera.aspect, near: camera.near, far: camera.far });
    roomCamera.updateProjectionMatrix();
    roomCamera.updateMatrixWorld();
    pipeline.backdrop = { camera: roomCamera, dim: DIM * ease(open.t) };
  }

  for (const def of DEFS) closeups.register(def);
  createWallCalendar(game);
  createWallPlate(game);

  // A touch of the object in the room opens the close-up that names it.
  events.on('touch', ({ id }) => {
    for (const def of defs.values()) if (def.touch === id && interactables.get(id)) closeups.open(def.id);
  });
  // A cut: the camera already has the view of the new scene.
  events.on('scene', () => {
    if (!open) return;
    if (!inRoom) roomView = viewNow();
    gone();
  });
  events.on('pointermove', () => open?.hands.unfocus());
  events.on('wheel', ({ deltaY }) => {
    if (!open) return;
    game.pointer.takeWheel(); // not for the distance between the hands
    open.hands.nudge(open.hands.wheel(deltaY));
  });

  /** Up and down: a row of the parts further, or turn or press the one a hand is on. */
  const upDown = (way, repeat) => {
    const { columns } = open.object;
    if (columns) open.hands.step(-way * columns);
    else if (!open.hands.nudge(way * KEY_TURN) && !repeat) open.hands.act();
  };
  /** The arrows and Escape, while one is open. An open menu or drawer of the bar takes Escape first. */
  addEventListener('keydown', (e) => {
    if (!open || open.closing || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, select, textarea')) return;
    const run = {
      Escape: () => !game.hud?.menu && !game.hud?.shelf && closeups.close(),
      ArrowRight: () => open.hands.step(1),
      ArrowLeft: () => open.hands.step(-1),
      ArrowUp: () => upDown(1, e.repeat),
      ArrowDown: () => upDown(-1, e.repeat),
    }[e.code];
    if (!run) return;
    if (e.code !== 'Escape') e.preventDefault();
    if (e.repeat && !['ArrowUp', 'ArrowDown'].includes(e.code)) return;
    run();
  }, true);
  return closeups;
}
