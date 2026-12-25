/**
 * What a hand does on the picture (docs/BODY.md 7.1): a drag goes round him, a wheel or two fingers come closer, a short tap pokes him, a finger that lies
 * still presses, two taps go back. scene: scene.js. → off
 */
const STILL = 6;
/** ms: a finger that lies still so long presses; a poke lasts so long; two taps are not farther apart. */
const HOLD = 260;
const POKE = 130;
const TWICE = 330;

export function createTouch({ element, scene, back }) {
  const down = new Map();
  let press = null;
  let holding = 0;
  let tap = { time: -1e9, x: 0, y: 0 };
  let speed = [0, 0];
  let wheeled = 0;
  const offs = [];
  const listen = (type, fn, how) => {
    element.addEventListener(type, fn, how);
    offs.push(() => element.removeEventListener(type, fn, how));
  };
  /** Shares of the picture. */
  const where = ({ clientX, clientY }) => {
    const { left, top, width, height } = element.getBoundingClientRect();
    return [(clientX - left) / width, (clientY - top) / height];
  };
  const high = () => element.clientHeight || 1;
  const letGo = () => {
    clearTimeout(holding);
    if (press !== null) scene.release(press);
    press = null;
  };
  const middle = () => {
    const all = [...down.values()];
    return { x: (all[0].x + all[1].x) / 2, y: (all[0].y + all[1].y) / 2, apart: Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y) };
  };
  let two = null;

  listen('pointerdown', (event) => {
    if (event.button > 0) return;
    element.setPointerCapture(event.pointerId);
    scene.camera.stop();
    down.set(event.pointerId, { x: event.clientX, y: event.clientY, from: [event.clientX, event.clientY], time: event.timeStamp, moved: false });
    if (down.size === 2) {
      letGo();
      const { x, y, apart } = middle();
      two = { x, y, apart, spot: scene.hit(...where({ clientX: x, clientY: y })) };
      return;
    }
    if (down.size > 2) return;
    speed = [0, 0];
    clearTimeout(holding);
    holding = setTimeout(() => {
      const spot = scene.hit(...where(event));
      if (spot) press = scene.press(spot);
    }, HOLD);
  });
  listen('pointermove', (event) => {
    if (event.pointerType !== 'touch') scene.pointer(where(event));
    const one = down.get(event.pointerId);
    if (!one) return;
    const [dx, dy] = [event.clientX - one.x, event.clientY - one.y];
    if (Math.hypot(event.clientX - one.from[0], event.clientY - one.from[1]) > STILL) one.moved = true;
    const seconds = Math.max(1, event.timeStamp - one.time) / 1000;
    if (two && down.size === 2) {
      Object.assign(one, { x: event.clientX, y: event.clientY, time: event.timeStamp, moved: true });
      const next = middle();
      if (two.apart > 0 && next.apart > 0) scene.camera.near(two.apart / next.apart, two.spot?.position);
      scene.camera.drag((next.x - two.x) / high(), (next.y - two.y) / high());
      // The spot is given once: from there on the camera keeps it.
      two = { ...next, spot: null };
      return;
    }
    if (press !== null) {
      const spot = scene.hit(...where(event));
      if (spot) scene.move(press, spot);
    } else if (one.moved && down.size === 1) {
      clearTimeout(holding);
      scene.camera.drag(dx / high(), dy / high());
      const now = [dx / high() / seconds, dy / high() / seconds];
      speed = speed.map((v, i) => v * 0.6 + now[i] * 0.4);
    }
    Object.assign(one, { x: event.clientX, y: event.clientY, time: event.timeStamp });
  });
  const up = (event) => {
    const one = down.get(event.pointerId);
    if (!one) return;
    down.delete(event.pointerId);
    if (two) {
      // The finger that stays does not turn him all at once.
      if (down.size < 2) two = null;
      for (const other of down.values()) other.moved = true;
      return;
    }
    const wasPressed = press !== null;
    letGo();
    if (event.type === 'pointercancel' || wasPressed) return;
    if (one.moved) {
      if (event.timeStamp - one.time < 60) scene.camera.let(...speed);
      return;
    }
    const isSecond = event.timeStamp - tap.time < TWICE && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) < 28;
    tap = { time: isSecond ? -1e9 : event.timeStamp, x: event.clientX, y: event.clientY };
    if (isSecond) return back();
    const spot = scene.hit(...where(event));
    if (!spot) return;
    const id = scene.press(spot, 0.9);
    if (id !== null) setTimeout(() => scene.release(id), POKE);
  };
  listen('pointerup', up);
  listen('pointercancel', up);
  listen('pointerleave', () => scene.pointer(null));
  listen('wheel', (event) => {
    event.preventDefault();
    const by = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1) * (event.ctrlKey ? 0.011 : 0.0019);
    const isNew = event.timeStamp - wheeled > 350;
    wheeled = event.timeStamp;
    scene.camera.near(Math.exp(Math.max(-0.5, Math.min(0.5, by))), isNew && by < 0 ? scene.hit(...where(event))?.position : null);
  }, { passive: false });
  // Safari's own gesture would make the whole page larger.
  listen('gesturestart', (event) => event.preventDefault());
  return () => {
    letGo();
    offs.forEach((off) => off());
  };
}
