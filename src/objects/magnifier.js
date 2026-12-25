import * as THREE from 'three';
import { group, mesh, speckled } from './builders.js';
import { holdBy } from './defs.js';
import { LENS_TEXELS, VIEW_OF, paintLens } from './lensView.js';
import { createSpecks } from './specks.js';
import { WINDOW } from '../room/plan.js';
import { clamp, lerp } from '../util/math.js';
import { pixelTexture, repaint, worldMaterial } from '../util/pixelTexture.js';
import { mulberry32 } from '../util/rng.js';
import { direction } from '../gotchii/shape.js';

/**
 * The magnifying glass (docs/SCENES.md part 4; ARCHITECTURE §9.9): over a thing it shows what is too small to see (lensView.js). In
 * the sun that comes in at the window it gathers the light in a hot bright spot: he flinches, paper is scorched.
 */

/** The glass, in the body's frame, and its size, cm. The thing lies flat, the glass to −X. */
const GLASS = [-3.3, 0, 0];
const R = 3.3;
/** Where the hand has it. */
const GRIP = new THREE.Vector3(3.9, 0, 0);
/** Texels of the picture that go by for each cm it is moved. */
const NEARER = 2.2;
/** Pictures a second. */
const RATE = 9;
/** In the hand its handle leans this far from straight down in the picture, rad. */
const LEANS = 0.2;
/** The second face, on his skin (azimuth, elevation), and how near to it one has to look, rad. */
const FACE = { at: direction(34, -13), near: 0.2 };
/**
 * The spot: it is smallest this far behind the glass, cm; nothing `near` before that, and slowly less beyond it, up to `reach`: the hand is
 * up to 25 cm over the bare table, along the way of the sun, and has to be able to burn from there. Its size there and at the limit.
 */
const SPOT = { focus: 8, near: 11, beyond: 45, reach: 30, small: 0.75, wide: 2.3 };
/** How far from the line of sight the glass throws the sun where it comes from the front: down in the picture, and to the side without the hand. */
const THROWN = { down: 0.75, aside: 0.3 };
/** From this much on it burns: paper after so long at one place, s, within so many cm. */
const BURNS = { from: 0.45, after: 0.9, still: 1.3 };
/** A scorch is the darkest of the inks. */
const SCORCH = 3;
/** The bars of the window, in the frame of its wall. */
const GLASSES = (() => {
  const { x: [x0, x1], y: [y0, y1] } = WINDOW;
  const middle = (x0 + x1) / 2;
  const rail = y0 + (y1 - y0) * 0.68;
  return { x: [[x0 + 4, middle - 4], [middle + 4, x1 - 4]], y: [[y0 + 4, rail - 1], [rail + 1, y1 - 4]] };
})();

/** Whether the sun falls on `point` (world), by a straight line through the panes. `way`: filled with the way to the sun, world. */
export function inSun({ room }, point, way) {
  const { strength, direction: toSun } = room.daylight.sun;
  if (strength < 0.05) return 0;
  way.fromArray(toSun);
  const p = room.group.worldToLocal(point.clone());
  // The window's wall is the one at least x; along it z runs against the frame of the wall.
  const t = (room.plan.minX - WINDOW.deep + 3 - p.x) / way.x;
  const [x, y] = [-(p.z + way.z * t), p.y + way.y * t];
  way.applyQuaternion(room.group.quaternion);
  const within = (v, spans) => spans.some(([lo, hi]) => v > lo && v < hi);
  return t > 0 && within(x, GLASSES.x) && within(y, GLASSES.y) ? Math.min(1, strength) : 0;
}

function buildMagnifier() {
  const brass = worldMaterial({ map: speckled([12, 4], 161, '#c79a4a', [['#e8c67c', 7, 2], ['#94692c', 7]]) });
  const wood = worldMaterial({ map: speckled([10, 4], 162, '#5f3527', [['#7d4a34', 8, 2], ['#472519', 6]]) });
  const map = pixelTexture({ size: [LENS_TEXELS, LENS_TEXELS], draw: (put) => paintLens(put, { view: 'wood', x: 0, y: 0, time: 0 }) });
  const glass = worldMaterial({ map, emissive: '#4a4a44' });
  glass.emissiveMap = map; // it gathers the light: a little brighter than what is around it
  const faceUp = mesh(new THREE.CircleGeometry(R, 14).rotateX(-Math.PI / 2), glass, [GLASS[0], 0.18, 0]);
  const faceDown = mesh(new THREE.CircleGeometry(R, 14).rotateX(Math.PI / 2), worldMaterial({ color: '#9fb6b4' }), [GLASS[0], -0.18, 0]);
  const ring = mesh(new THREE.TorusGeometry(R + 0.2, 0.55, 5, 14).rotateX(Math.PI / 2), brass, GLASS);
  const along = (r0, r1, length, material, x) => mesh(new THREE.CylinderGeometry(r1, r0, length, 7).rotateZ(-Math.PI / 2), material, [x, 0, 0]);
  const body = group(faceUp, faceDown, ring, along(0.6, 0.6, 1.4, brass, 1.2), along(0.75, 1, 4.8, wood, 4.2), along(0.9, 0.7, 0.6, brass, 6.8));
  let shown = null;
  body.userData.show = ({ seen = null, roll = 0 }) => {
    // Upright when the handle points down in the picture, and along the desk when it lies there.
    faceUp.rotation.y = roll;
    if (!seen || seen === shown) return;
    shown = seen;
    repaint(map, { draw: (put) => paintLens(put, seen) });
  };
  return body;
}

function behave(game, it) {
  const rng = mulberry32(71);
  const smoke = createSpecks(game, { name: 'smoke', count: 10, size: 0.55, color: '#a8a2a4', emissive: '#3a3638' });
  // Of the room, not of the glass: it lies on what it falls on.
  const spot = new THREE.Mesh(new THREE.CircleGeometry(1, 9), worldMaterial({ color: '#fff4cc', emissive: '#ffe9a8' }));
  spot.name = 'sunspot';
  spot.visible = false;
  game.world.add(spot);
  const caster = new THREE.Raycaster();
  const ray = new THREE.Ray();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const lens = new THREE.Vector3();
  const facing = new THREE.Vector3();
  const v = new THREE.Vector3();
  const w = new THREE.Vector3();
  const way = new THREE.Vector3();
  const rest = new THREE.Vector3();
  const high = new THREE.Vector3();
  const mark = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const none = new THREE.Quaternion();
  const basis = new THREE.Matrix4();
  const Z = new THREE.Vector3(0, 0, 1);
  /** How far the picture is turned in the ring to stay upright. */
  let roll = 0;
  let time = 0;
  let next = 0;
  let seen = null;
  let view = null;
  /** The spot: how hot, on what; how long it has been at one place. */
  let heat = 0;
  let on = null;
  let since = 0;
  let puff = 0;

  /** The glass to the eye of the player and above the fingers, so that the hand hides neither it nor the spot. */
  function face() {
    const { object3D, body } = it;
    object3D.updateMatrixWorld(true);
    v.copy(game.camera.position).sub(object3D.position).normalize();
    // The handle: down in the picture, a little to the side of the hand.
    const aside = it.heldBy[0] === 'left' ? -LEANS : LEANS;
    way.set(1, 0, 0).applyQuaternion(game.camera.quaternion).multiplyScalar(Math.sin(aside));
    w.set(0, -1, 0).applyQuaternion(game.camera.quaternion).multiplyScalar(Math.cos(aside)).add(way);
    w.addScaledVector(v, -w.dot(v)).normalize();
    way.crossVectors(w, v);
    turn.setFromRotationMatrix(basis.makeBasis(w, v, way)).premultiply(none.copy(object3D.quaternion).invert());
    body.quaternion.copy(turn);
    body.position.copy(GRIP).sub(v.copy(GRIP).applyQuaternion(turn));
    object3D.localToWorld(rest.copy(body.position));
    roll = Math.PI / 2 - aside;
  }

  /** What is seen through it: along the line from the eye through the middle of the glass. */
  function look() {
    ray.origin.copy(game.camera.position);
    ray.direction.copy(lens).sub(ray.origin).normalize();
    const hit = game.interactables.pick(ray, (other) => other !== it && !other.heldBy.length && other.kind !== 'fixture');
    const { gotchii } = game;
    const skin = game.skin.shades;
    if (hit?.it.id === 'gotchii') {
      hit.it.surfacePoint(ray, v);
      const { flipped, care, wet } = gotchii;
      const { zone } = gotchii.contact(v, 1) ?? {};
      w.copy(v).sub(gotchii.center(way)).applyQuaternion(turn.copy(hit.it.object3D.quaternion).invert()).normalize();
      const found = !flipped && w.angleTo(FACE.at) < FACE.near;
      const what = flipped ? 'lining' : found ? 'face' : zone ?? 'skin';
      return { view: what, id: 'gotchii', p: [w.x * 7, -w.y * 7], skin, dirt: care.dirt, tangle: care.tangle, wet };
    }
    if (hit) {
      const { it: other } = hit;
      if (!other.surfacePoint?.(ray, v)) v.copy(hit.point);
      const id = other.def?.made ?? other.id;
      return { view: VIEW_OF[id] ?? (id === 'photo' ? 'photo' : 'thing'), id, p: [v.x, v.z], mark: other.own?.inkAt?.(v) ?? null };
    }
    if (!ray.intersectPlane(plane, v)) return { view: 'thing', id: 'wall', p: [0, 0] };
    return { view: game.scenes.current.supportAt(v.x, v.z) === null ? 'thing' : 'wood', id: 'table', p: [v.x, v.z] };
  }

  /** The first thing behind the glass, this way (`v`, a unit vector) from its middle: { point, normal, thing, far } or null. */
  function falls() {
    caster.set(lens, v);
    caster.far = SPOT.reach;
    const things = game.interactables.list().filter((other) => other !== it && other.kind !== 'fixture' && !other.heldBy.length);
    const [hit] = caster.intersectObjects(things.map(({ object3D }) => object3D), true).filter(({ object }) => {
      for (let node = object; node; node = node.parent) if (!node.visible) return false;
      return true;
    });
    const down = v.y < -0.02 ? -lens.y / v.y : Infinity;
    if (hit && hit.distance < down) {
      let node = hit.object;
      const thing = things.find(({ object3D }) => {
        for (node = hit.object; node && node !== object3D; node = node.parent);
        return !!node;
      });
      w.copy(hit.face?.normal ?? plane.normal).transformDirection(hit.object.matrixWorld);
      if (w.dot(v) > 0) w.negate();
      return { point: hit.point, normal: w, thing, far: hit.distance };
    }
    if (down > caster.far) return null;
    const point = lens.clone().addScaledVector(v, down);
    return game.scenes.current.supportAt(point.x, point.z) === null ? null : { point, normal: plane.normal, thing: null, far: down };
  }

  /** The sun through it. */
  function gather(dt) {
    heat = 0;
    on = null;
    spot.visible = false;
    smoke.update(dt);
    if (!it.heldBy.length) return;
    const sun = inSun(game, lens, way);
    const through = Math.abs(facing.dot(way));
    if (!sun || through < 0.08) return;
    v.copy(way).negate();
    let hit = falls();
    if (!hit) {
      // On the sill the sun stands behind everything and would shine past it into the room: there the glass throws it back, under what one looks at
      // through it and clear of the hand.
      const [side, up] = [w.setFromMatrixColumn(game.camera.matrixWorld, 0), high.setFromMatrixColumn(game.camera.matrixWorld, 1)];
      v.copy(lens).sub(game.camera.position).normalize().addScaledVector(up, -THROWN.down).addScaledVector(side, it.heldBy[0] === 'left' ? THROWN.aside : -THROWN.aside).normalize();
      hit = falls();
    }
    if (!hit) return;
    const sharp = clamp(1 - (hit.far < SPOT.focus ? (SPOT.focus - hit.far) / SPOT.near : (hit.far - SPOT.focus) / SPOT.beyond));
    if (!sharp) return;
    heat = sun * sharp * Math.min(1, 0.55 + through);
    on = hit.thing?.id ?? 'table';
    spot.visible = true;
    spot.position.copy(hit.point).addScaledVector(hit.normal, 0.14);
    spot.quaternion.setFromUnitVectors(Z, hit.normal);
    spot.scale.setScalar(lerp(SPOT.wide, SPOT.small, sharp) * (heat > BURNS.from ? 0.92 + 0.16 * rng() : 1));
    spot.material.emissiveIntensity = 0.25 + 0.75 * heat;
    if (heat < BURNS.from || !(dt > 0)) return void (since = 0);
    if (on === 'gotchii') return void game.gotchii.burn({ point: hit.point, amount: heat, dt, by: it.id });
    if (mark.distanceTo(hit.point) > BURNS.still) {
      mark.copy(hit.point);
      since = 0;
    }
    since += dt * heat;
    if (since < BURNS.after || !hit.thing?.drawable) return;
    hit.thing.own.draw(null, hit.point, SCORCH, 0.9);
    mark.copy(hit.point);
    game.events.emit('scorch', { id: it.id, on });
    puff -= dt;
    if (puff > 0) return;
    puff = 0.14;
    smoke.emit(v.copy(hit.point), w.set(rng() - 0.5, 1.4 + rng(), rng() - 0.5).multiplyScalar(4), { life: 0.9 + 0.5 * rng(), drag: 1, falls: -0.02 });
  }

  function run(dt) {
    time += dt;
    it.object3D.updateMatrixWorld(true);
    it.body.localToWorld(lens.fromArray(GLASS));
    facing.set(0, 1, 0).transformDirection(it.body.matrixWorld);
    gather(dt);
    next -= dt;
    if (next > 0 && seen) return;
    next = 1 / RATE;
    const { p, ...what } = look();
    if (what.view === 'face' && view !== 'face' && it.heldBy.length) game.events.emit('act', { id: it.id, what: 'found' });
    view = what.view;
    seen = { ...what, x: Math.round(p[0] * NEARER), y: Math.round(p[1] * NEARER), time };
  }

  const settle = () => {
    it.body.position.set(0, 0, 0);
    roll = 0;
  };
  return {
    held(dt) {
      face();
      run(dt);
    },
    idle: run,
    release() {
      // It leaves the hand from where it was seen.
      if (it.body.position.lengthSq() > 0) it.object3D.position.copy(rest);
      settle();
    },
    lay() {
      settle();
      smoke.clear();
      spot.visible = false;
      since = heat = 0;
      seen = view = null;
    },
    cut() {
      smoke.clear();
      spot.visible = false;
      since = heat = 0;
      seen = view = null;
    },
    gone() {
      smoke.clear();
      spot.visible = false;
    },
    view: () => ({ seen, roll }),
    thing: {
      /** For the checks: what it shows, and the spot of the sun. */
      shows: () => ({ view, id: seen?.id, heat, on, smoke: smoke.count }),
    },
  };
}

export const MAGNIFIER = {
  id: 'magnifier',
  nameKey: 'object.magnifier',
  category: 'care',
  home: 'window',
  desk: { x: 12, z: 11 },
  grab: {
    hands: 'one',
    pose: { one: 'pinch' },
    // As the spoon: the glass ahead of the thumb and the index.
    hold: { one: holdBy({ point: GRIP.toArray(), at: [-2.9, -0.6, -4.8], x: [0.8, -0.35, 0.3], up: [0.2, -0.1, 1] }) },
    depthBias: 0.6,
  },
  pickRadius: 4.6,
  rest: 0.95,
  footprint: { half: [7.1, 3.7], bulk: 2 },
  build: buildMagnifier,
  behave,
  // Behind the glass: it stays this far before what the player points at.
  tip: [GLASS[0], -3.8, 0],
  tipRadius: 1,
  needs: null,
  takes: null,
  gives: null,
  use: { kind: 'look', own: true },
};
