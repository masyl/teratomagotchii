/**
 * The hand cursor's 'ragdoll' context: a quick left-right shake of the mouse makes the cursor's own
 * hand go limp for a moment, flapping with the motion (the Ragdoll of its own rig; the main model is
 * unaffected). It comes back on a click; on a mouse over: the pointer, done shaking, over a place the
 * shake did not cross (another element; on the stage, into or out of the main hand's box), or AWAY px
 * off where the shake happened; HOLD ms after the last shake stroke once the pointer moves on; or
 * IDLE ms without pointer motion. One rule of the cursor's context API (HandCursor.setContext),
 * mounted by mountUI.
 */
import * as THREE from 'three';

/** A turn of at least this many CSS px back from the farthest point reached ends a stroke. */
const REVERSE = 12;
/** A shake stroke: at least this long (px), this fast (px/s), no slower than this (ms), mostly sideways. */
const MIN_TRAVEL = 40;
const MIN_SPEED = 400;
const MAX_STROKE = 250;
const MAX_SLOPE = 0.6;
/** This many shake strokes in a row (each turned back from: four reversals) is a shake. */
const STROKES = 4;
/** Back to normal after this long without pointer motion (ms). */
const IDLE = 5000;
/** …and, once the pointer moves on without shaking, this long after the last shake stroke (ms). */
const HOLD = 3000;
/** The shake is over this long after its last shake stroke (ms): a new place under the pointer then is a mouse over. */
const CALM = 300;
/**
 * Farther than this (CSS px) from the box the shake covered is a mouse over, once the shake is over
 * (while shaking, a wider stroke is still the shake: it widens the box at its turn).
 */
const AWAY = 80;
/** Pointer samples kept (ms) to know which places a shake crossed: more than its four strokes take. */
const HISTORY = 1500;

const emptyBox = () => ({ minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity });

function growBox(box, x, y) {
  if (x < box.minX) box.minX = x;
  if (x > box.maxX) box.maxX = x;
  if (y < box.minY) box.minY = y;
  if (y > box.maxY) box.maxY = y;
}

/** Distance (px) from (x, y) to `box` (0 inside). */
const distanceTo = (box, x, y) => Math.hypot(Math.max(box.minX - x, 0, x - box.maxX), Math.max(box.minY - y, 0, y - box.maxY));

/**
 * Horizontal shake detection from pointer samples. Motion is cut into strokes at each reversal (a
 * turn back of REVERSE px from the farthest point reached, so jitter never splits a stroke); a stroke
 * counts toward a shake when it travels MIN_TRAVEL px at MIN_SPEED px/s or more, within MAX_STROKE
 * ms, its vertical drift at most MAX_SLOPE of its travel. STROKES of them in a row is a shake; any
 * other stroke, or a pause of more than MAX_STROKE ms, starts the count again (after a pause the next
 * motion starts a fresh stroke: it never turns the stroke before the pause into a reversal). Tuned so
 * reaching for a control, scanning a grid or correcting an overshoot never adds up to one: those
 * reverse once, slowly or briefly.
 */
export class ShakeDetector {
  constructor() {
    this.reset();
  }

  reset() {
    /** The stroke under way: start, farthest point reached, direction (0 until it has one). */
    this.stroke = null;
    /** Shake strokes counted toward the next shake. */
    this.count = 0;
    /** Time (ms) of the last sample. */
    this.lastSample = -Infinity;
    /** Time (ms) the last shake stroke ended (its reversal was seen); -Infinity before any. */
    this.lastShake = -Infinity;
    /** The shake strokes in a row going on: { t0 (ms, the first one's start), box (client px) }, or null. */
    this.run = null;
  }

  /** Feed a sample (client px, ms). True when it completes a shake. */
  add(x, y, t) {
    const s = this.stroke;
    const paused = t - this.lastSample > MAX_STROKE;
    this.lastSample = t;
    if (!s || paused) {
      this.stroke = { x0: x, y0: y, t0: t, x, y, t, dir: 0 };
      this.count = 0;
      this.run = null;
      return false;
    }
    if (!s.dir) {
      if (Math.abs(x - s.x0) >= REVERSE) Object.assign(s, { dir: Math.sign(x - s.x0), x, y, t });
      else if (t - s.t0 > MAX_STROKE) Object.assign(s, { x0: x, y0: y, t0: t, x, y, t }); // drifting: start over here
      return false;
    }
    if ((x - s.x) * s.dir >= 0) {
      Object.assign(s, { x, y, t }); // farther along: the extreme moves
      return false;
    }
    if ((s.x - x) * s.dir < REVERSE) return false;
    // Reversal: the stroke ends at its extreme; the next one starts there, the other way.
    const travel = Math.abs(s.x - s.x0);
    const ms = Math.max(1, s.t - s.t0);
    const shake = travel >= MIN_TRAVEL && ms <= MAX_STROKE && (travel / ms) * 1000 >= MIN_SPEED && Math.abs(s.y - s.y0) <= MAX_SLOPE * travel;
    if (shake) {
      this.count++;
      this.lastShake = t;
      this.run ??= { t0: s.t0, box: emptyBox() };
      growBox(this.run.box, s.x0, s.y0);
      growBox(this.run.box, s.x, s.y);
    } else {
      this.count = 0;
      this.run = null;
    }
    this.stroke = { x0: s.x, y0: s.y, t0: s.t, x, y, t, dir: -s.dir };
    if (this.count < STROKES) return false;
    this.count = 0;
    return true;
  }
}

const _m = new THREE.Matrix4();

/**
 * The main hand's projected box on the stage (client px), its ink included: every vertex of the main
 * rig through the main camera (orthographic), plus half the stroke. Cached per drawn main frame and
 * stage rect (`cache`: { key, box }).
 */
function handBox(app, rect, cache) {
  const key = `${app.frameCount} ${rect.left} ${rect.top} ${rect.width} ${rect.height}`;
  if (cache.key === key) return cache.box;
  const { camera, rig, settings } = app;
  const stroke = settings.outline === false ? 0 : Number(settings.strokeWidth) || 0;
  const ink = (stroke / 2) * ((rect.height * camera.zoom) / (camera.top - camera.bottom));
  const box = emptyBox();
  for (const mesh of rig.meshes) {
    if (!mesh.visible) continue;
    const e = _m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld).elements;
    const p = mesh.geometry.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
      // Orthographic: clip w is 1, x/y are NDC.
      growBox(box, e[0] * p[i] + e[4] * p[i + 1] + e[8] * p[i + 2] + e[12], e[1] * p[i] + e[5] * p[i + 1] + e[9] * p[i + 2] + e[13]);
    }
  }
  cache.key = key;
  cache.box = {
    minX: rect.left + ((box.minX + 1) / 2) * rect.width - ink,
    maxX: rect.left + ((box.maxX + 1) / 2) * rect.width + ink,
    minY: rect.top + ((1 - box.maxY) / 2) * rect.height - ink,
    maxY: rect.top + ((1 - box.minY) / 2) * rect.height + ink,
  };
  return cache.box;
}

/**
 * Watch the mouse (or pen) for shakes while no button is held, and keep the 'ragdoll' context
 * { ragdoll: true } for as long as the cursor should hang limp: set on a shake, anywhere on the page;
 * cleared on a press; on a mouse over, once the shake is over (CALM ms after its last shake stroke;
 * while shaking, crossing buttons keeps it): the pointer over a place the shake did not cross — an
 * element, or on the stage (one canvas) the main hand's projected box or the stage around it — or
 * AWAY px off the box the shake covered; HOLD ms after the last shake stroke once the pointer moves
 * on (shaking again extends it); or IDLE ms after the last motion. Touch input is ignored. Returns
 * dispose().
 */
export function watchShake(app) {
  const cursor = app.handCursor;
  const canvas = app.renderer?.domElement ?? null;
  const shake = new ShakeDetector();
  /** Recent pointer samples { t, x, y, target }: the places a shake crossed. */
  const history = [];
  const boxCache = {};
  /**
   * While limp: `places` the shake crossed, the `box` it covered (client px), the `place` and the
   * point (`x`, `y`) under the pointer now, `lastShake` (the detector's, as taken), `moved` (the
   * pointer moved on after the shake).
   */
  let limp = null;
  let timer = 0;
  let calmTimer = 0;

  /** What a mouse over is measured against: the element, or on the stage, the main hand's box or the stage. */
  const placeOf = (target, x, y) => {
    if (!canvas || target !== canvas) return target;
    const box = handBox(app, canvas.getBoundingClientRect(), boxCache);
    return x >= box.minX && x <= box.maxX && y >= box.minY && y <= box.maxY ? 'main hand' : 'stage';
  };
  const end = () => {
    clearTimeout(timer);
    clearTimeout(calmTimer);
    limp = null;
    cursor.setContext('ragdoll', null);
  };
  /** The shake went on (a new shake stroke): what its run crossed and covered joins the limp state. */
  const takeShake = () => {
    limp.lastShake = shake.lastShake;
    limp.moved = false;
    const run = shake.run;
    if (!run) return;
    growBox(limp.box, run.box.minX, run.box.minY);
    growBox(limp.box, run.box.maxX, run.box.maxY);
    for (const s of history) if (s.t >= run.t0) limp.places.add(placeOf(s.target, s.x, s.y));
  };
  /** One timer: IDLE after the last motion, or HOLD after the last shake stroke once the pointer moved on. */
  const arm = (t) => {
    clearTimeout(timer);
    const at = limp.moved ? Math.min(t + IDLE, limp.lastShake + HOLD) : t + IDLE;
    timer = setTimeout(end, Math.max(0, at - performance.now()));
  };
  /** The pointer is over a place the shake did not cross, or AWAY px off the box it covered. */
  const strayed = () => !limp.places.has(limp.place) || distanceTo(limp.box, limp.x, limp.y) > AWAY;
  /** The shake is over: still strayed (reached while it was ending) is a mouse over. */
  const settle = () => {
    if (limp && strayed() && performance.now() - limp.lastShake >= CALM) end();
  };
  const onMove = (event) => {
    if (event.pointerType === 'touch') return;
    if (event.buttons) {
      shake.reset(); // dragging is not shaking
      return;
    }
    const t = event.timeStamp;
    const x = event.clientX;
    const y = event.clientY;
    const target = event.target;
    if (event.type === 'pointermove') {
      history.push({ t, x, y, target });
      while (t - history[0].t > HISTORY) history.shift();
      if (shake.add(x, y, t) && !limp) {
        limp = { places: new Set(), box: emptyBox(), place: null, x, y, lastShake: -Infinity, moved: false };
        cursor.setContext('ragdoll', { ragdoll: true });
      }
    }
    if (!limp) return;
    if (shake.lastShake !== limp.lastShake) takeShake();
    limp.place = placeOf(target, x, y);
    limp.x = x;
    limp.y = y;
    if (t - limp.lastShake >= CALM) {
      if (strayed()) {
        end(); // a mouse over: a place the shake did not cross, or away from where it happened
        return;
      }
      limp.moved = true;
    } else if (strayed()) {
      // Shaking, or just done: decided once the shake is over, wherever the pointer then is.
      clearTimeout(calmTimer);
      calmTimer = setTimeout(settle, Math.max(0, limp.lastShake + CALM - performance.now()) + 1);
    }
    arm(t);
  };
  const onDown = (event) => {
    if (event.pointerType === 'touch') return;
    shake.reset();
    if (limp) end();
  };
  const listeners = [
    ['pointermove', onMove],
    ['pointerover', onMove],
    ['pointerdown', onDown],
  ];
  for (const [type, fn] of listeners) window.addEventListener(type, fn, { capture: true, passive: true });
  return () => {
    for (const [type, fn] of listeners) window.removeEventListener(type, fn, { capture: true });
    end();
  };
}

/**
 * The main model hanging limp (settings.ragdoll: Escape, the panel) flaps with the pointer's motion as
 * the stage sees it. A right-handed cursor mirroring it flaps the same way, lagging behind the
 * pointer; a left-handed one draws it reflected, so those flaps would lead the pointer instead. So
 * while you are the left hand and the main model is limp, the cursor hangs limp on its own rig (the
 * 'limp' context, { ragdoll: true }, under every other: where a right hand would mirror), driven by
 * the pointer the right way round. Returns dispose().
 */
export function watchMainRagdoll(app) {
  const cursor = app.handCursor;
  const sync = () => cursor.setContext('limp', app.settings.ragdoll && app.settings.dominant === 'left' ? { ragdoll: true } : null);
  const off = app.on('settings', ({ key }) => {
    if (key === 'ragdoll' || key === 'dominant') sync();
  });
  sync();
  return () => {
    off();
    cursor.setContext('limp', null);
  };
}
