import * as THREE from 'three';
import { clamp, lerp } from '../util/math.js';
import { mulberry32 } from '../util/rng.js';
import { GLASS, MOST } from '../game/pane.js';
import { WINDOW } from './plan.js';

/**
 * The glass of the window from inside (docs/SCENES.md 5.2, mister and window glass; ARCHITECTURE §10.6): the spray of the plant mister
 * fogs it, a finger draws in the fog, drops gather and run down, and Gotchii watches them. In the frame of the window's wall.
 */

/** The part of the window that can be fogged, cm: [x0, x1], [y0, y1]; in the plane of the sashes, which hide what is behind them. One texel is `cm` wide. */
const AREA = { x: [-65, 20], y: [14, 58], z: -WINDOW.deep + 3, cm: 0.4 };
const [W, H] = [AREA.x, AREA.y].map(([a, b]) => Math.round((b - a) / AREA.cm));
/** How much fog a texel takes; from how much on it is seen, in how many steps, how dense at most; and how long it stays, s. */
const FOG = { full: 1.15, seen: 0.16, steps: 4, alpha: 0.74, lasts: 260 };
/** One puff: how wide, cm, from how near, cm; how much it gives in its middle; and how far it reaches. */
const PUFF = { radius: 7.5, near: 9, gives: 0.62, reach: 26 };
/** The finger's line, cm. */
const PEN = 1.05;
/** A drop: how fast it runs, cm/s, and how long it hangs before, s; how many at most; and how much fog it needs to grow. */
const DROP = { speed: [5, 15], hangs: [0.3, 1.6], most: 5, from: 0.95 };
/** What moves on the glass moves in steps. */
const STEP = 1 / 15;
/** What an empty hand counts as. */
const MIST = { def: { use: { kind: 'mist' } } };

export function createPane(game) {
  const { events, room } = game;
  const rng = mulberry32(211);
  const fog = new Float32Array(W * H);
  const pixels = new Uint8Array(W * H * 4).fill(255);
  const map = new THREE.DataTexture(pixels, W, H);
  map.magFilter = map.minFilter = THREE.NearestFilter;
  map.needsUpdate = true;
  const size = [W * AREA.cm, H * AREA.cm];
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  mesh.name = 'fog';
  mesh.position.set(AREA.x[0] + size[0] / 2, AREA.y[0] + size[1] / 2, AREA.z);
  mesh.visible = false;
  /** Something to outline, when a finger is on it: nothing. */
  const nothing = new THREE.Object3D();

  /** Those on the glass: x, y in texels, from the lower left. */
  let drops = [];
  let changed = true;
  /** Whether a finger drew in it since it was last clear. */
  let isDrawn = false;
  let clock = 0;
  const between = ([a, b]) => lerp(a, b, rng());

  /** Each texel within `radius` cm of (x, y): (index, how far, 0..1). */
  function around(x, y, radius, each) {
    const r = radius / AREA.cm;
    for (let j = Math.max(0, Math.ceil(y - r)); j <= Math.min(H - 1, y + r); j++) {
      for (let i = Math.max(0, Math.ceil(x - r)); i <= Math.min(W - 1, x + r); i++) {
        const far = Math.hypot(i - x, j - y) / r;
        if (far <= 1) each(j * W + i, far);
      }
    }
  }
  const at = (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? fog[Math.floor(y) * W + Math.floor(x)] : 0);

  /** The fog of one square of the game's glass: two texels each way, from the top. */
  function mean(column, row) {
    let [sum, n] = [0, 0];
    for (let y = H - 1 - row * 2; y >= Math.max(0, H - 2 - row * 2); y--) for (let x = column * 2; x < Math.min(W, column * 2 + 2); x++) (sum += fog[y * W + x]), n++;
    return n ? sum / n : 0;
  }

  function drop(x, y) {
    if (drops.length < DROP.most && x > 1 && x < W - 2 && y > 10 && y < H) drops.push({ x, y, hangs: between(DROP.hangs), speed: between(DROP.speed), side: 0 });
  }

  function paint() {
    let any = drops.length > 0;
    for (let i = 0; i < fog.length; i++) {
      const much = fog[i] < FOG.seen ? 0 : Math.ceil(clamp(fog[i]) * FOG.steps) / FOG.steps;
      any ||= much > 0;
      pixels.fill(255, i * 4, i * 4 + 3);
      pixels[i * 4 + 3] = 255 * FOG.alpha * much;
    }
    // A bead, dark over its bright foot, as it holds the street upside down.
    for (const { x, y } of drops) {
      for (const [dx, dy, tone, alpha] of [[0, 2, 90, 150], [1, 2, 90, 150], [0, 1, 150, 200], [1, 1, 110, 200], [0, 0, 255, 255], [1, 0, 215, 255]]) {
        const [i, j] = [Math.floor(x) + dx, Math.floor(y) + dy];
        if (i < 0 || j < 0 || i >= W || j >= H) continue;
        pixels.set([tone, tone, tone, alpha], (j * W + i) * 4);
      }
    }
    mesh.visible = any;
    map.needsUpdate = true;
    changed = false;
  }

  /** The fog takes the light of the sky, and at night what there is in the room. */
  const [dark, bright, tint] = [new THREE.Color('#2e3650'), new THREE.Color('#dfe9f0'), new THREE.Color()];
  function light() {
    const lit = Math.max(Math.min(1, room.daylight.strength), room.lights.get('bulb') ? 0.16 : 0, room.lights.get('lamp') ? 0.08 : 0);
    mesh.material.color.copy(tint.lerpColors(dark, bright, lit));
  }

  function run(by) {
    let dries = false;
    for (let i = 0; i < fog.length; i++) if (fog[i] > 0) (fog[i] = Math.max(0, fog[i] - by / FOG.lasts)), (dries = true);
    changed ||= dries || drops.length > 0;
    for (const one of drops) {
      one.hangs -= by;
      if (one.hangs > 0) continue;
      // It goes down by fits and starts, and takes the fog along.
      if (rng() < 0.12) one.hangs = 0.15 + 0.4 * rng();
      if (rng() < 0.2) one.side = Math.floor(rng() * 3) - 1;
      const to = one.y - (one.speed * by) / AREA.cm;
      for (; one.y > to; one.y -= 0.5) around(one.x + 0.5, one.y + 1, 0.5, (i) => (fog[i] = 0));
      one.x = clamp(one.x + one.side * 0.7, 1, W - 3);
    }
    const ended = drops.filter(({ y }) => y < 1);
    if (!ended.length) return;
    drops = drops.filter(({ y }) => y >= 1);
    events.emit('act', { id: 'pane', what: 'drop' });
  }

  const v = new THREE.Vector3();
  const from = new THREE.Vector3();
  const plane = new THREE.Plane();
  /** World → texels on the glass; z, cm before it. */
  const local = (point, target) => {
    mesh.worldToLocal(target.copy(point));
    return target.set((target.x + size[0] / 2) / AREA.cm, (target.y + size[1] / 2) / AREA.cm, target.z);
  };
  const world = (x, y, target) => mesh.localToWorld(target.set(x * AREA.cm - size[0] / 2, y * AREA.cm - size[1] / 2, 0));

  function meet(ray, target) {
    const normal = from.set(0, 0, 1).transformDirection(mesh.matrixWorld);
    plane.setFromNormalAndCoplanarPoint(normal, v.setFromMatrixPosition(mesh.matrixWorld));
    if (ray.direction.dot(normal) >= 0 || !ray.intersectPlane(plane, target)) return null;
    const { x, y } = local(target, v);
    return x >= 0 && y >= 0 && x < W && y < H ? target : null;
  }
  const hit = new THREE.Vector3();
  /** The middle of its pick sphere is far outside, so that a finger is turned as on something flat, cm. */
  const OUTSIDE = 300;

  const pane = {
    id: 'pane',
    kind: 'fixture',
    nameKey: 'object.pane',
    object3D: nothing,
    behind: true,
    pickRadius: Math.hypot(OUTSIDE, ...size) + 1,
    pickCenter: (target) => mesh.localToWorld(target.set(0, 0, -OUTSIDE)),
    /** For a free hand, and for the mister; whatever else is held goes on the sill. */
    meets: (ray) => ['left', 'right'].every((side) => (game.controls?.holding(side) ?? MIST).def?.use?.kind === 'mist') && !!meet(ray, hit),
    surfacePoint: (ray, target) => meet(ray, target),
    grab: null,
    touch: { poke: false, stroke: false, press: false, trace: true, uses: ['mist'] },
    /** A finger on it: a line through the fog. */
    onStroke({ point, delta, speed }) {
      const b = local(point, new THREE.Vector3());
      const a = local(hit.copy(point).sub(delta), new THREE.Vector3());
      const steps = Math.max(1, Math.ceil(a.distanceTo(b)));
      let wiped = 0;
      for (let s = 0; s <= steps; s++) {
        const [x, y] = [lerp(a.x, b.x, s / steps), lerp(a.y, b.y, s / steps)];
        around(x, y, PEN, (i) => {
          if (fog[i] >= FOG.seen) wiped++;
          fog[i] = 0;
        });
      }
      if (!wiped) return;
      changed = isDrawn = true;
      events.emit('draw', { id: 'finger', on: 'pane', speed });
      // What the finger pushes together runs down sooner or later.
      if (rng() < 0.008 * Math.min(16, wiped)) drop(b.x, b.y - PEN / AREA.cm);
    },
    /** One puff of the mister: from `nozzle`, the way `way` (world, unit). → how much of it is on the glass. */
    spray(nozzle, way) {
      const start = local(nozzle, new THREE.Vector3());
      const end = local(from.copy(nozzle).add(way), v);
      const toward = start.z - end.z;
      if (start.z <= 0 || toward < 0.05) return 0;
      const far = start.z / toward;
      const much = clamp((PUFF.reach - far) / (PUFF.reach - PUFF.near));
      if (!much) return 0;
      const [x, y] = [start.x + (end.x - start.x) * far, start.y + (end.y - start.y) * far];
      around(x, y, PUFF.radius * (0.7 + (0.3 * far) / PUFF.near), (i, out) => {
        const edge = (1 - out * out) * (0.75 + 0.5 * rng());
        fog[i] = Math.min(FOG.full, fog[i] + PUFF.gives * much * edge);
      });
      // Where it is wet already, drops gather.
      for (let i = 0; i < 5; i++) {
        const [dx, dy] = [(rng() - 0.5) * 24, (rng() - 0.5) * 24];
        if (at(x + dx, y + dy) > DROP.from && rng() < 0.25) drop(x + dx, y + dy);
      }
      changed = true;
      return much;
    },
    update(dt) {
      if (!(dt > 0)) return;
      light();
      clock += dt;
      if (clock < STEP) return;
      run(Math.min(clock, 0.5));
      clock = 0;
      if (changed) paint();
      // The one that runs lowest is the one to watch.
      const [running] = drops.filter(({ hangs }) => hangs <= 0).sort((a, b) => a.y - b.y);
      if (running && !game.gotchii.hidden && !game.gotchii.flipped) game.gotchii.watch(world(running.x, running.y, v));
    },
    reset() {
      fog.fill(0);
      drops = [];
      isDrawn = false;
      paint();
    },
    /** How the glass is, in the game's squares (src/game/pane.js): it is told so (src/views/three/tools.js). */
    setting() {
      if (!mesh.visible) return { marks: '', isDrawn: false };
      let marks = '';
      for (let row = 0; row < GLASS[1]; row++) for (let column = 0; column < GLASS[0]; column++) marks += Math.round((mean(column, row) / FOG.full) * MOST);
      return /[1-9]/.test(marks) ? { marks, isDrawn } : { marks: '', isDrawn: false };
    },
    set(to) {
      drops = [];
      isDrawn = to.isDrawn;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) fog[y * W + x] = (Number(to.marks[((H - 1 - y) >> 1) * GLASS[0] + (x >> 1)] ?? 0) / MOST) * FOG.full;
      paint();
    },
    /** For the checks: how much of the glass is fogged, 0..1, how many drops, whether it is fogged at a point (world), and a point of it (cm from its lower left). */
    state: () => ({ fogged: fog.reduce((n, f) => n + (f >= FOG.seen), 0) / fog.length, drops: drops.length, running: drops.filter(({ hangs }) => hangs <= 0).length }),
    foggedAt: (point) => at(...local(new THREE.Vector3(...point), v).toArray()) >= FOG.seen,
    point: (x, y) => world(x / AREA.cm, y / AREA.cm, new THREE.Vector3()).toArray(),
  };

  return { mesh, pane };
}
