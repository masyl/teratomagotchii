import * as THREE from 'three';

/** Adds the verification API to `game`: debug, state(), ready, loaded (ARCHITECTURE §13). */
export function installDebug(game, canvas) {
  const point = new THREE.Vector3();

  /** An interactable id, a Vector3 or [x, y, z] → a world point. */
  const worldOf = (target) => {
    if (typeof target !== 'string') return Array.isArray(target) ? point.fromArray(target) : point.copy(target);
    const it = game.interactables.get(target);
    if (!it) throw new Error(`debug: no interactable "${target}"`);
    return it.pickCenter(point);
  };

  const errors = [];
  addEventListener('error', (e) => errors.push(String(e.error?.stack ?? e.message)));
  addEventListener('unhandledrejection', (e) => errors.push(String(e.reason?.stack ?? e.reason)));

  const debug = {
    errors,
    screenOf(target) {
      game.camera.updateMatrixWorld();
      const p = worldOf(target).project(game.camera);
      return { x: ((p.x + 1) / 2) * canvas.clientWidth, y: ((1 - p.y) / 2) * canvas.clientHeight };
    },
    pointer: (type, x, y, opts = {}) => game.pointer.inject(type, { x, y, ...opts }),
    moveTo(target) {
      const { x, y } = debug.screenOf(target);
      debug.pointer('move', x, y);
    },
    click(target) {
      const { x, y } = debug.screenOf(target);
      debug.pointer('move', x, y);
      debug.pointer('down', x, y);
      game.time.advance(0.1);
      debug.pointer('up', x, y);
      game.time.advance(0.1);
    },
  };

  const { promise, resolve, reject } = Promise.withResolvers();
  game.debug = debug;
  game.loaded = {};
  game.ready = promise;
  game.state = () => ({
    version: game.updater.version,
    loaded: { ...game.loaded },
    lang: game.i18n.lang,
    vision: game.vision.mode,
    pixel: { ...game.pipeline.pixel },
    skin: { tone: game.skin.tone, hex: game.skin.hex },
    forearms: game.handLook.forearms,
    lamp: game.scenes.lampOn,
    sound: game.sound.state(),
    radio: game.sound.radio.state(),
    scene: game.scenes.current.id,
    controls: game.controls.state(),
    hands: { left: game.hands.left.state(), right: game.hands.right.state() },
    gotchii: game.gotchii.state(),
    objects: game.objects.state(),
  });
  return { resolve, reject };
}
