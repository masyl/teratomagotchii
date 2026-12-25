import * as THREE from 'three';
import { damp } from '../util/math.js';
import { SIDES } from './modes.js';

/**
 * Hands and what they hold do not go through things (ARCHITECTURE §7.5). A hand that would be in something slides
 * back along the line to the eye, so it stays under the pointer, until it is before or above it. What stands there is
 * known as a height field, made from its meshes: nothing has to be declared, and nothing is ever pushed. Where it works
 * on something on purpose, it turns up around the point of contact instead.
 */

/** Side of a square of a height field, cm. */
const CELL = 1;
/** Beside and behind a thing the hand is already led up this steeply, so it slides over an edge; before it, and while it works there, much later. */
const SLOPE = 2;
const STEEP = 6;
/** What of the room is higher above the table than this hangs over it (the lamp's arm): a hand passes below, cm. */
const HIGHEST = 18;
/** Room kept between surfaces, cm. */
const GAP = 0.3;
/** The table counts as this much larger, cm. */
const EDGE = 1;
/** Fingertips may be this deep in the wood, and the longest way back, cm. */
const TOUCH = 0.3;
const FARTHEST = 30;
/** The middle of a hand comes no nearer to the eye than this; what is missing then it goes aside, to its own side, this far at most, cm. */
const EYE = 27;
const ASIDE = 14;
/** From near him (src/near) it goes no farther back than this, and not aside: it stays where it is aimed, cm. */
const NEAR = 7;
/** Something round that hangs over the table (the lamp's head) gives way softly over this much, cm. */
const SOFT = 2;
/** The search for the place goes in steps of this part of the way that seems missing, until this near, cm. */
const CAREFUL = 0.2;
const CLOSE = 0.05;
/** How fast a hand gives way, comes back, and goes to what it works on (the quickest click must reach it), 1/s; it follows its aim at 16. */
const GIVE = 55;
const RETURN = 10;
const REACH = 200;
/** A hand slower than this is still, cm/s. */
const STILL = 1;
/** How many points of the skin of a hand, and of a held thing, are looked at (a thing has few corners: nearly all). */
const SKIN = 110;
const HELD = 160;
/** A hand at work turns up around the point of contact, up to this far, in these steps, rad. */
const TILT = 1.2;
const TURN = 0.07;
/** Each such step must bring it this much farther out, cm: no contortions for a thing it cannot clear. */
const WORTH = 0.45;
/** While it puts something down it turns less, and is lifted this far at most, cm: a thing is set down, not dropped. */
const TILT_DOWN = 0.6;
const LIFT_DOWN = 2;
/** A hand that plays a part (an intent with `part`) gives way to the player's, and upward, this far at most, cm: toward the eye it would fill the picture. */
const LIFT_PART = 12;
/** In a container only what is this near to the tip goes in: the rest stays over the rim, cm. */
const DIPS = 5.5;
/** Balls that stand for a hand in the way of the other one: marker, radius. */
const BULK = ['index', 'middle', 'ring', 'pinky'].flatMap((f) => ['tip', 'pip_knuckle', 'knuckle'].map((part) => [`${f}_${part}`, 1.6])).concat([['thumb_tip', 1.6], ['thumb_knuckle', 2.2], ['palm_center', 3.8], ['back_center', 3.8]]);

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _n = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _side = new THREE.Vector3();
const signOf = (side) => (side === 'left' ? -1 : 1);
const UP = new THREE.Vector3(0, 1, 0);
const tri = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

const isGotchii = (it) => it.kind === 'gotchii';
/** What he sags and sways by in the hands, cm. */
const WOBBLE = 1.5;
/** Directions all around. */
const AROUND = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => new THREE.Vector3(x, y, z).normalize()))).filter((v) => v.lengthSq() > 0);

/** The visible meshes of a thing; not the hair, which is soft. */
function meshesOf(root) {
  const meshes = [];
  root.traverseVisible((o) => o.isMesh && o.geometry?.attributes.position && o.name !== 'hair' && meshes.push(o));
  return meshes;
}

/** The highest point of `meshes` over each square, with slopes around it: (x, z, tight) → y, or 0 where there is nothing. World. */
function heightField(meshes, { min, max }, highest = Infinity) {
  const pad = Math.ceil(HIGHEST / SLOPE / CELL);
  const x0 = Math.floor(min.x) - pad;
  const z0 = Math.floor(min.z) - pad;
  const cols = Math.ceil(max.x) + pad - x0;
  const rows = Math.ceil(max.z) + pad - z0;
  const top = new Float32Array(cols * rows);
  const put = (x, y, z) => {
    if (y > highest || x < min.x || x > max.x || z < min.z || z > max.z) return;
    const i = Math.floor(z - z0) * cols + Math.floor(x - x0);
    if (y > top[i]) top[i] = y;
  };
  for (const mesh of meshes) {
    const { position } = mesh.geometry.attributes;
    const { index } = mesh.geometry;
    for (let i = 0, n = index?.count ?? position.count; i + 2 < n; i += 3) {
      tri.forEach((v, k) => v.fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld));
      // Points closer than half a square, all over the triangle.
      const parts = Math.min(200, Math.max(1, Math.ceil(Math.max(tri[0].distanceTo(tri[1]), tri[1].distanceTo(tri[2]), tri[2].distanceTo(tri[0])) / (CELL / 2))));
      for (let a = 0; a <= parts; a++) {
        for (let b = 0; a + b <= parts; b++) {
          const c = parts - a - b;
          put((tri[0].x * a + tri[1].x * b + tri[2].x * c) / parts, (tri[0].y * a + tri[1].y * b + tri[2].y * c) / parts, (tri[0].z * a + tri[1].z * b + tri[2].z * c) / parts);
        }
      }
    }
  }
  // At each corner of the squares the highest around it, so that between them it is never too low.
  const over = [SLOPE, STEEP].map((aside) => {
    const h = new Float32Array(cols * rows);
    for (let r = 1; r < rows; r++) for (let c = 1; c < cols; c++) h[r * cols + c] = Math.max(top[r * cols + c], top[r * cols + c - 1], top[(r - 1) * cols + c], top[(r - 1) * cols + c - 1]);
    const spread = (i, x, z, drop) => {
      if (x >= 0 && x < cols && z >= 0 && z < rows) h[i] = Math.max(h[i], h[z * cols + x] - drop * CELL);
    };
    for (const s of [1, -1]) {
      const along = s > 0 ? STEEP : aside; // toward the player, away from him
      for (let k = 0; k < cols * rows; k++) {
        const i = s > 0 ? k : cols * rows - 1 - k;
        const x = i % cols;
        const z = (i - x) / cols;
        spread(i, x - s, z, aside);
        spread(i, x, z - s, along);
        for (const d of [1, -1]) spread(i, x + d, z - s, Math.hypot(aside, along));
      }
    }
    return h;
  });
  return (x, z, tight) => {
    const c = Math.floor(x - x0);
    const r = Math.floor(z - z0);
    if (c < 0 || r < 0 || c >= cols - 1 || r >= rows - 1) return 0;
    const h = over[tight ? 1 : 0];
    const [u, w, i] = [x - x0 - c, z - z0 - r, r * cols + c];
    return (h[i] * (1 - u) + h[i + 1] * u) * (1 - w) + (h[i + cols] * (1 - u) + h[i + cols + 1] * u) * w;
  };
}

/** The top of a ball, with the slope around it. */
function dome({ x: cx, y: cy, z: cz }, radius) {
  const edge = radius * (SLOPE / Math.hypot(1, SLOPE)); // where the ball is as steep as the slope
  const at = cy + Math.sqrt(radius * radius - edge * edge);
  return (x, z, tight) => {
    const [dx, dz] = [x - cx, z - cz];
    const d = Math.hypot(dx, dz);
    if (d < edge) return cy + Math.sqrt(radius * radius - d * d);
    return Math.max(0, at - ((d - edge) / d) * Math.hypot(dx * (tight ? STEEP : SLOPE), dz * (tight || dz > 0 ? STEEP : SLOPE)));
  };
}

export function createSeparation(game, { holds, grabs }) {
  const { interactables, slots, camera } = game;
  /** How each hand is held away from its aim now, world. */
  const back = { left: new THREE.Vector3(), right: new THREE.Vector3() };
  /** Where each hand was last sent, and with what in it: kept while it is still. */
  const sent = { left: { to: new THREE.Vector3(), it: null }, right: { to: new THREE.Vector3(), it: null } };
  /** How far each hand is turned up now, rad. */
  const tilted = { left: 0, right: 0 };
  /** Height fields of things: id → { key, field, x, y, z }. */
  const fields = new Map();
  let set = null; // of the set of the scene: { id, group, field }

  const shown = (it) => meshesOf(it.object3D).map((mesh) => mesh.geometry.id).join();

  function setField() {
    const { id, group, bounds } = game.scenes.current;
    if (set?.group !== group || set.id !== id) {
      const meshes = group ? meshesOf(group) : [];
      set = { id, group, field: heightField(meshes, { min: { x: bounds.minX, z: bounds.minZ }, max: { x: bounds.maxX, z: bounds.maxZ } }, HIGHEST) };
    }
    return set.field;
  }

  /** The field of a thing where it is now; made again when it turned or looks different. */
  function fieldOf(it) {
    const { object3D } = it;
    if (isGotchii(it)) return dome(it.pickCenter(_v), it.pickRadius);
    object3D.updateWorldMatrix(true, true);
    const { x, y, z } = _v.setFromMatrixPosition(object3D.matrixWorld);
    const { elements } = object3D.matrixWorld;
    const key = `${shown(it)}|${[0, 1, 2, 4, 5, 6, 8, 9, 10].map((i) => Math.round(elements[i] * 40))}`;
    let known = fields.get(it.id);
    if (known?.key !== key) {
      const box = new THREE.Box3().setFromObject(object3D, true);
      known = { key, x, y, z, field: heightField(meshesOf(object3D), box) };
      fields.set(it.id, known);
    }
    const { field } = known;
    const [dx, dy, dz] = [x - known.x, y - known.y, z - known.z];
    return (px, pz, tight) => {
      const h = field(px - dx, pz - dz, tight);
      return h > 0 ? h + dy : 0;
    };
  }

  /** Corners of what `hold` holds, as it hangs now, where the hands put it, added to `points`. */
  function addHeld(hold, points) {
    const { object3D, pickRadius } = hold.it;
    if (isGotchii(hold.it)) {
      // A steady ball: his body wobbles with every move, and would move the hands in turn.
      const middle = new THREE.Vector3().setFromMatrixPosition(holds.matrix(hold, _m));
      for (const way of AROUND) points.push(middle.clone().addScaledVector(way, pickRadius + WOBBLE));
      return;
    }
    object3D.updateWorldMatrix(true, true);
    holds.matrix(hold, _m).multiply(_n.copy(object3D.matrixWorld).invert());
    const meshes = meshesOf(object3D);
    const every = Math.ceil(meshes.reduce((n, mesh) => n + mesh.geometry.attributes.position.count, 0) / HELD);
    for (const mesh of meshes) {
      const { position } = mesh.geometry.attributes;
      for (let i = 0; i < position.count; i += every) points.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).applyMatrix4(_m));
    }
  }

  /** The tip of what a hand holds (its middle while it is put down), else the point of the hand that is aimed, world. */
  function workingPoint(side, placing) {
    const hold = holds.of(side);
    const point = new THREE.Vector3();
    if (!hold) return point.copy(game.hands[side].at);
    const { it } = hold;
    if (placing) return point.setFromMatrixPosition(holds.matrix(hold, _m));
    if (it.tipWorld) it.object3D.worldToLocal(it.tipWorld(point));
    else if (it.def?.tip) point.fromArray(it.def.tip);
    return point.applyMatrix4(holds.matrix(hold, _m));
  }

  /** What the hands `sides` are meant to touch now, and whether they work close to things. */
  function meant(sides) {
    const things = new Set();
    let tight = false;
    let together = false;
    /** Whether one hand works on something. */
    let contact = false;
    /** The container that a tip dips in. */
    let container = null;
    let placing = false;
    const add = (it) => {
      if (!it) return;
      for (const thing of slots.stack(it)) things.add(thing);
    };
    for (const task of grabs.tasks) {
      if (!task.sides.some((side) => sides.includes(side))) continue;
      add(task.it);
      placing ||= task.kind === 'place';
      contact ||= task.kind === 'poke' || (task.kind === 'use' && sides.length === 1);
      if (task.kind === 'use' && task.it.def?.opening) container = task.it;
      if (task.spot?.slot) add(interactables.get(task.spot.slot.split('.')[0]));
      tight = true;
      together ||= task.sides.length === 2;
    }
    for (const press of grabs.presses.values()) {
      if (!['tool', 'touch'].includes(press.kind) || !press.sides.some((side) => sides.includes(side))) continue;
      add(press.it);
      tight = true;
      together ||= press.sides.length === 2;
      // Flat on top of it, both hands: that is where they belong.
      if (press.kind === 'tool' && holds.of(sides[0])?.it.def?.use?.above) contact = true;
      if (sides.length === 1 && (press.kind === 'tool' || press.points[sides[0]])) {
        contact = true;
        if (press.kind === 'tool' && press.it.def?.opening) container = press.it;
      }
    }
    for (const side of sides) add(holds.of(side)?.it);
    // One hand works on what the other one holds: they may be close to each other.
    const works = ['left', 'right'].map((side) => grabs.intents?.[side]?.on).filter(Boolean);
    for (const it of works) if (sides.some((side) => grabs.intents[side].on === it) || it.heldBy.some((side) => sides.includes(side))) {
      add(it);
      tight = together = true;
    }
    return { things, tight, together, contact, container, placing };
  }

  /** Keep the hands `sides` out of everything: turned up around what they work on, then slid back. */
  function clear(sides, before, dt) {
    const { bounds } = game.scenes.current;
    const { things, tight, together, contact, container, placing } = meant(sides);
    const points = [];
    for (const side of sides) {
      const { mesh } = game.hands[side].rig;
      const { position } = mesh.geometry.attributes; // skinned already, in the frame of the rig
      for (let i = 0; i < position.count; i += Math.ceil(position.count / SKIN)) points.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld));
    }
    const hold = holds.of(sides[0]);
    if (hold) addHeld(hold, points);

    const inTheWay = [setField()];
    const balls = [];
    for (const it of interactables.list()) {
      // What the other hand holds is in the way of the hand that comes after it, like that hand; not the other way round.
      if (things.has(it) || !it.heldBy.every((held) => before.includes(held))) continue;
      if (it.id === 'lamp') {
        // Straight up there would be no way around it.
        if (!placing && !grabs.intents?.[sides[0]].part) balls.push({ center: it.pickCenter(new THREE.Vector3()), radius: it.pickRadius });
      }
      else if (it.kind !== 'fixture') inTheWay.push(fieldOf(it));
    }
    const wall = container && fieldOf(container);
    const plays = sides.length === 1 && !!grabs.intents?.[sides[0]].part;
    if (!together) for (const side of before) for (const [name, radius] of BULK) inTheWay.push(dome(game.hands[side].markerWorld(name, new THREE.Vector3()), radius));

    const direction = new THREE.Vector3();
    for (const point of points) direction.addScaledVector(point, 1 / points.length);
    const distance = camera.position.distanceTo(direction);
    if (placing || plays) direction.copy(UP); // it goes down on its place
    else direction.subVectors(camera.position, direction).normalize();
    /** How much farther back `point` has to go, cm; it changes gradually with the place of the point. */
    const missing = ({ x, y, z }, along = direction, outside = false) => {
      // Beyond the edge of the table it falls away. Going aside does not help against it.
      let need = along.y <= 0 ? 0 : -TOUCH - SLOPE * Math.max(0, bounds.minX - x - EDGE, x - bounds.maxX - EDGE, z - bounds.maxZ - EDGE) - y;
      const over = (field) => {
        const h = field(x, z, tight);
        if (h > 0) need = Math.max(need, h + Math.min(GAP, h - TOUCH) - y);
      };
      inTheWay.forEach(over);
      if (wall && outside) over(wall);
      let way = need / Math.max(0.3, along.y);
      for (const { center, radius } of balls) {
        _w.set(x, y, z).sub(center);
        const depth = radius + SOFT - _w.length();
        if (depth <= 0) continue;
        const out = _w.dot(along);
        way = Math.max(way, Math.min(1, depth / SOFT) * (Math.sqrt(out * out - _w.lengthSq() + (radius + SOFT) ** 2) - out));
      }
      return way;
    };
    const [side] = sides;
    let turn = 0;
    const turns = contact || placing;
    if (sides.length === 1 && (turns || tilted[side] > 1e-3)) {
      const pivot = workingPoint(side, placing);
      const aside = game.hands[side].markerWorld('palm_center', new THREE.Vector3()).sub(pivot).setY(0).normalize();
      const axis = aside.clone().cross(UP);
      const at = new THREE.Vector3();
      const stuck = (angle) => {
        _q.setFromAxisAngle(axis, angle);
        return points.reduce((most, point) => Math.max(most, missing(at.copy(point).sub(pivot).applyQuaternion(_q).add(pivot), direction, point.distanceTo(pivot) > DIPS)), 0);
      };
      let least = turns ? stuck(0) : 0;
      for (let angle = TURN; least > CLOSE && angle <= (contact ? TILT : TILT_DOWN); angle += TURN) {
        const now = stuck(angle);
        if (now <= CLOSE || now < least - (WORTH * (angle - turn)) / TURN) [least, turn] = [now, angle];
      }
      tilted[side] = damp(tilted[side], turn, contact ? REACH : placing ? GIVE : RETURN, dt);
      _q.setFromAxisAngle(axis, turns ? turn : tilted[side]);
      for (const point of points) point.sub(pivot).applyQuaternion(_q).add(pivot);
      if (tilted[side] > 1e-3) game.hands[side].tilt(pivot, _q.setFromAxisAngle(axis, tilted[side]));
    } else for (const side of sides) tilted[side] = 0;

    // The first place on the way back where every point is free. At work the contact comes first.
    const at = new THREE.Vector3();
    const most = placing ? LIFT_DOWN : plays ? LIFT_PART : Math.min(game.near?.on ? NEAR : FARTHEST, Math.max(0, distance - EYE));
    const search = (along, most) => {
      let way = 0;
      for (let again = true, k = 0; again && k < 4 && !contact; k++) {
        again = false;
        for (const point of points) {
          for (let more; way < most && (more = missing(at.copy(point).addScaledVector(along, way), along)) > CLOSE; again = true) way += Math.max(CLOSE, more * CAREFUL);
        }
      }
      return Math.min(way, most);
    };
    const way = search(direction, most);
    const to = direction.clone().multiplyScalar(way);
    if (way === most && !turns && !plays && sides.length === 1 && !game.near?.on) {
      for (const point of points) point.add(to);
      to.x += signOf(side) * search(_side.set(signOf(side), 0, 0), ASIDE);
    }
    return { way: to.length(), to, tight, contact };
  }

  return {
    /** After the hands followed their aims, before what they hold is put in them. */
    update(dt) {
      const active = (side) => !!grabs.intents?.[side].active;
      const turn = (side) => active(side) + !!grabs.intents?.[side].part;
      const units = holds.pair() ? [[...SIDES]] : SIDES.map((side) => [side]).sort(([a], [b]) => turn(a) - turn(b));
      const before = [];
      for (const sides of units) {
        const atRest = !active(sides[0]) && !holds.of(sides[0]) && !grabs.busy(sides[0]);
        const found = clear(sides, atRest ? [] : before, dt);
        const { tight, contact } = found;
        // Its fingers drift a little while it is still: that brings it no nearer.
        const last = sent[sides[0]];
        const it = holds.of(sides[0])?.it ?? null;
        const still = game.hands[sides[0]].velocity.length() < STILL && !tight && last.it === it;
        if (!still || found.way > last.to.length()) last.to.copy(found.to);
        last.it = it;
        const { to } = last;
        const way = to.length();
        const was = back[sides[0]];
        const rate = contact ? REACH : way > was.length() || tight ? GIVE : RETURN;
        const now = new THREE.Vector3(...['x', 'y', 'z'].map((axis) => damp(was[axis], to[axis], rate, dt)));
        for (const side of sides) {
          back[side].copy(now);
          if (now.lengthSq() > 1e-8) game.hands[side].nudge(now);
        }
        // A resting hand makes room by itself (GrabSystem.rest).
        if (!atRest) before.push(...sides);
      }
    },
    /** How far each hand is held away from its aim now, cm. */
    state: () => ({ left: back.left.length(), right: back.right.length() }),
    /** How much higher than aimed the hand `side` is, cm. */
    lift: (side) => back[side].y,
  };
}
