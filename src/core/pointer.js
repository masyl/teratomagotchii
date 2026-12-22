import * as THREE from 'three';

const WHEEL_LINE = 16;

/**
 * Pointer hub: mouse, pen and touch on the canvas, as one stream of plain objects and events
 * (pointerdown, pointermove, pointerup, wheel on game.events). ARCHITECTURE §7.1.
 *
 * `primary` is the pointer that drives the game: the mouse, or the first finger down; when that
 * finger lifts while another is down, the other takes over.
 */
export function createPointer({ canvas, camera, events }) {
  const make = (pointerId, pointerType) => ({ x: 0, y: 0, nx: 0, ny: 0, down: false, pointerId, pointerType });
  const place = (p, x, y) => {
    p.x = x;
    p.y = y;
    p.nx = (x / canvas.clientWidth) * 2 - 1;
    p.ny = 1 - (y / canvas.clientHeight) * 2;
  };
  const payload = (p, button) => ({
    x: p.x, y: p.y, nx: p.nx, ny: p.ny, pointerId: p.pointerId, pointerType: p.pointerType, button,
  });
  const origin = new THREE.Vector3();

  let wheel = 0;
  const pointer = {
    primary: make(1, 'mouse'),
    /** The pointers that are down now. */
    touches: [],
    ray(nx, ny, target = new THREE.Ray()) {
      camera.updateMatrixWorld();
      origin.setFromMatrixPosition(camera.matrixWorld);
      target.origin.copy(origin);
      target.direction.set(nx, ny, 0.5).unproject(camera).sub(origin).normalize();
      return target;
    },
    takeWheel() {
      const total = wheel;
      wheel = 0;
      return total;
    },
    /** Synthetic input, the same path as the DOM's: 'move' | 'down' | 'up' | 'wheel'. */
    inject(type, { x, y, button = 0, deltaY = 0, pointerId = pointer.primary.pointerId, pointerType } = {}) {
      if (type === 'wheel') {
        wheel += deltaY;
        events.emit('wheel', { deltaY });
        return;
      }
      let p = pointer.primary.pointerId === pointerId ? pointer.primary : pointer.touches.find((t) => t.pointerId === pointerId);
      if (!p) {
        p = make(pointerId, pointerType ?? 'touch');
        if (!pointer.primary.down) pointer.primary = p;
      }
      if (pointerType) p.pointerType = pointerType;
      place(p, x ?? p.x, y ?? p.y);
      if (type === 'down') {
        p.down = true;
        if (!pointer.touches.includes(p)) pointer.touches.push(p);
        events.emit('pointerdown', payload(p, button));
      } else if (type === 'up') {
        if (!p.down) return;
        p.down = false;
        pointer.touches.splice(pointer.touches.indexOf(p), 1);
        events.emit('pointerup', payload(p, button));
        if (p === pointer.primary && pointer.touches.length) pointer.primary = pointer.touches[0];
      } else if (type === 'move') events.emit('pointermove', payload(p, button));
      else throw new Error(`pointer.inject: unknown type "${type}"`);
    },
  };
  // Until the first input: right of the middle, so the hands do not start in front of Gotchii.
  place(pointer.primary, canvas.clientWidth * 0.74, canvas.clientHeight * 0.55);

  const relay = (type) => (e) => {
    const box = canvas.getBoundingClientRect();
    if (type === 'down') {
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
    }
    pointer.inject(type, { x: e.clientX - box.left, y: e.clientY - box.top, button: e.button, pointerId: e.pointerId, pointerType: e.pointerType });
  };
  canvas.addEventListener('pointermove', relay('move'));
  canvas.addEventListener('pointerdown', relay('down'));
  canvas.addEventListener('pointerup', relay('up'));
  canvas.addEventListener('pointercancel', relay('up'));
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault(); // no page zoom from a trackpad pinch
      pointer.inject('wheel', { deltaY: e.deltaY * (e.deltaMode === WheelEvent.DOM_DELTA_LINE ? WHEEL_LINE : 1) });
    },
    { passive: false },
  );
  addEventListener('resize', () => place(pointer.primary, pointer.primary.x, pointer.primary.y));
  return pointer;
}
