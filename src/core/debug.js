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
    /**
     * Draws a frame and reads it at the game's pixel size, from the bottom left: { w, h, data: RGBA bytes }. The canvas itself
     * has another size in each renderer; in the stable one this is what shows at the middle of each pixel of the screen's grid.
     */
    pixels() {
      const { pipeline } = game;
      pipeline.render();
      const gl = pipeline.renderer.getContext();
      const [w, h] = pipeline.sizes.scene;
      const [W, H] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
      const all = new Uint8Array(W * H * 4);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, all);
      if (W === w && H === h) return { w, h, data: all };
      const from = new Uint32Array(all.buffer);
      const out = new Uint32Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = from[Math.floor(((y + 0.5) * H) / h) * W + Math.floor(((x + 0.5) * W) / w)];
      return { w, h, data: new Uint8Array(out.buffer) };
    },
    /** The mean colour [r, g, b] of that picture around a target: (2r + 1)² pixels of it. */
    colorAt(target, r = 2) {
      const { x, y } = debug.screenOf(target);
      const { w, h, data } = debug.pixels();
      const [cx, cy] = [Math.round((x / innerWidth) * w), Math.round((1 - y / innerHeight) * h)];
      const sum = [0, 0, 0];
      for (let py = cy - r; py <= cy + r; py++) for (let px = cx - r; px <= cx + r; px++) for (let c = 0; c < 3; c++) sum[c] += data[(py * w + px) * 4 + c] ?? 0;
      return sum.map((v) => v / (2 * r + 1) ** 2);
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
    renderer: game.pipeline.stable.settings(),
    skin: { tone: game.skin.tone, hex: game.skin.hex },
    forearms: game.handLook.forearms,
    lamp: game.scenes.lampOn,
    lights: game.room.lights.state(),
    temperature: game.room.temperature,
    clock: { now: game.clock.now().toISOString(), period: game.clock.period(), isDevice: game.clock.isDevice },
    sound: game.sound.state(),
    radio: game.sound.radio.state(),
    scene: game.scenes.current.id,
    closeup: game.closeups.current?.id ?? null,
    near: game.near.state(),
    controls: game.controls.state(),
    hands: { left: game.hands.left.state(), right: game.hands.right.state() },
    gotchii: game.gotchii.state(),
    objects: game.objects.state(),
  });
  return { resolve, reject };
}
