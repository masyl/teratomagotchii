import * as THREE from 'three';
import { along, cross, dot, unit } from '../../body/globe.js';
import { MATERIAL, RADIUS, createMotion, poseAll, poseFrame, poseNumbers } from '../../body/index.js';
import { clamp, damp, lerp } from '../../util/math.js';
import { REST_HEIGHT, createShape, naturalRadius } from '../shape.js';

/**
 * The shared body as Gotchii's soft shape: the interface of shape.js over body.at(), its pose and createMotion() (docs/BODY.md parts 3.4, 3.6). Everything that sticks to
 * him asks `surface(anchor)`, for the skin as if every hole were sealed.
 * What is given and asked as a direction is a place of the globe; a distance from his middle is counted from the skin there, which is as far out as that of the ball he
 * was (`naturalRadius`): so hair, cloth and hands need not know what shape he has.
 * Inside out it is the same with `shape.inner`, his body inside out. While he turns the old two balls lead (shape.js): the skin and the lining go into them, and come out of them, from where they are at rest.
 */

/** The springs of shape.js, Hz: a jerk that was meant for them goes as far here, only slower. */
const WAS = { tall: 3.1, wide: 4.2, leanX: 2.4, leanZ: 2.7 };
/** Deep enough that the flesh answers in the place of the skin with its holes, % of the way in. */
const SEALED = 1e-6;
/** As far as the flesh itself is asked, of how far he reaches from his middle: farther out it goes on straight away from him. */
const NEAR = 1.35;
/** A ray looks for him in so many steps, and then halves the last so often. */
const LOOKS = 26;
const HALVES = 11;
/** A dent of the game is `1 − cos` wide: in cm, on this ball. */
const wideOf = (width) => clamp(RADIUS * Math.sqrt(2 * width) * 1.1, 1.6, MATERIAL.palm.wide);
const SHADE = 0.17;

const mix = (a, b, t) => [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t);

export function createSharedShape(body) {
  const ball = createShape();
  const motion = createMotion(body.recipe.feel);
  /** A side of him: { of: its body, high, near: as far as its flesh is asked, natural(dir): how far out the game takes it to be there }. */
  const sideOf = (of, natural) => {
    const { least, most } = of.box;
    return { of, natural, high: most[1], near: NEAR * Math.max(RADIUS, most[1] - REST_HEIGHT, ...[0, 2].flatMap((k) => [most[k], -least[k]])) };
  };
  let outer = sideOf(body, naturalRadius);
  let inner = null;
  /** The side of him that is out. */
  const now = () => (inner && shape.toLining ? inner : outer);
  const scale = new THREE.Vector3(1, 1, 1);
  let ground = 1;
  let numbers = poseNumbers(undefined, outer.high);
  /** How much the middle of him stays where it is when nothing is under him, cm. */
  let raise = 0;
  /** The dents that the game holds: { id, dir, hold }. */
  let holds = [];

  /** A spring as the game knows it. */
  const spring = (name) => {
    const own = motion.springs[name];
    const k = MATERIAL[name.startsWith('lean') ? 'lean' : name].hz / WAS[name];
    return { get x() { return own.x; }, set x(x) { own.x = x; }, get v() { return own.v / k; }, set v(v) { own.v = v * k; } };
  };

  /** The skin at a direction with its holes sealed, lying and held: { dir, lying, held, normal, heldNormal }, in the body's frame. */
  function restAt(dir, of) {
    const { position, normal, east, north } = of.at(dir, SEALED);
    const held = of.lifted(position);
    let heldNormal = normal;
    if (position[1] < 2.5) {
      // Under him it is another one: he lies there.
      const [e, n] = [east, north].map((side) => {
        const [a, b] = [of.lifted(up(along(position, side, 0.05))), of.lifted(up(along(position, side, -0.05)))];
        return along(a, b, -1);
      });
      heldNormal = unit(cross(e, n));
      if (dot(heldNormal, along(held, [0, REST_HEIGHT, 0], -1)) < 0 || !Number.isFinite(heldNormal[0])) heldNormal = unit(along(held, [0, REST_HEIGHT, 0], -1));
    }
    return { dir, lying: position, held, normal, heldNormal };
  }
  const up = (p) => [p[0], Math.max(p[1], 0), p[2]];

  /** One spot, posed: { from, normals } of three numbers each, filled by whoever asks. */
  const one = { from: new Float32Array(3), normals: new Float32Array(3), to: new Float32Array(3), toNormals: new Float32Array(3), into: new Float32Array(1), count: 1 };
  /** From the body's frame, posed, to that of his object; on the table, never under it. */
  function toHim(target, x, y, z) {
    target.set(x, y - REST_HEIGHT + raise, z);
    if (target.y < shape.floor) target.y = shape.floor + 0.02;
    return target;
  }

  const turnedAnchor = { dir: new THREE.Vector3(), lining: false, radius: 1, bump: 0, position: new THREE.Vector3(), normal: new THREE.Vector3(), size: 1, shade: 1 };
  const v = new THREE.Vector3();
  const w = new THREE.Vector3();

  const sizeOf = ({ box: { least, most } }) => ({
    /** The farthest of him from his middle, cm: a hand may point at him there. */
    reach: Math.max(RADIUS, most[1] - REST_HEIGHT, Math.hypot(Math.max(...[0, 2].flatMap((k) => [most[k], -least[k]])), REST_HEIGHT * 0.6)),
    top: most[1] - REST_HEIGHT,
    more: new THREE.Vector3(...[0, 1, 2].map((k) => Math.max(1, (k === 1 ? most[1] : Math.max(most[k], -least[k])) / (k === 1 ? RADIUS + REST_HEIGHT : 1.04 * RADIUS)))),
  });
  const eyesOf = ({ parts }) => parts.filter(({ kind, open }) => kind === 'eye' && open > 0).map(({ dir, size }) => ({ dir: new THREE.Vector3(...dir), radius: size }));

  const shape = {
    tall: spring('tall'), wide: spring('wide'), leanX: spring('leanX'), leanZ: spring('leanZ'),
    scale,
    goal: { tall: 1, wide: 1, leanX: 0, leanZ: 0 },
    grossness: 0,
    /** Where he is in his breath, −1 … 1, and whether he sleeps: how deep it goes the material says. */
    wave: 0,
    sleeps: false,
    inflate: 1,
    /** He breathes slower than the ball did: so many times. */
    pace: 2.95 / MATERIAL.breath.awake,
    floor: -RADIUS,
    turn: 0,
    toLining: false,
    /** His body inside out, once it is made (index.js); until then his lining is the plain ball. */
    set inner(of) {
      inner = sideOf(of, () => RADIUS);
    },
    /** How far his mouth is open, 0 … 1: face.js says it, the skin shows it. */
    mouth: 0,
    /** How high his top is over his middle, cm, and by how much he is larger than the ball he was, never smaller: for what is laid over him. */
    size: sizeOf(body),
    /** Where they are on the globe: [{ dir, radius }]. Always the same list: it changes when he does. */
    eyes: eyesOf(body),
    /** He is that one from now on. */
    become(next) {
      body = next;
      outer = sideOf(body, naturalRadius);
      shape.size = sizeOf(body);
      shape.eyes.splice(0, Infinity, ...eyesOf(body));
      motion.feel = body.recipe.feel;
    },
    get turning() {
      return shape.turn > 0 && shape.turn < 1;
    },
    get offsetY() {
      return -REST_HEIGHT * (1 - scale.y) * ground;
    },
    /** The pose he is in, for poseAll(); how much of him lies, 0 … 1. */
    get numbers() {
      return numbers;
    },
    get ground() {
      return ground;
    },
    get raise() {
      return raise;
    },

    update(dt, resting) {
      const { goal } = shape;
      ground = damp(ground, resting ? 1 : 0, 14, dt);
      if (Math.abs(ground - Math.round(ground)) < 0.002) ground = Math.round(ground);
      motion.squeeze({ tall: goal.tall, wide: goal.wide });
      Object.assign(motion.leans, { x: goal.leanX, z: goal.leanZ });
      holds = holds.filter((hold) => {
        hold.hold -= dt;
        if (hold.hold <= 0) motion.release(hold.id);
        return hold.hold > 0;
      });
      const pose = motion.step(dt);
      const { asleep, awake } = MATERIAL.breath.depth;
      numbers = poseNumbers({ ...pose, breath: (shape.sleeps ? asleep : awake) * (0.5 + 0.5 * shape.wave) }, now().high);
      numbers.scale[3] = numbers.scale[1];
      scale.set(numbers.scale[0], numbers.scale[1], numbers.scale[2]);
      raise = REST_HEIGHT * (1 - scale.y) * (1 - ground);
      // The two balls as he is now.
      for (const name of ['tall', 'wide', 'leanX', 'leanZ']) {
        Object.assign(ball[name], { x: motion.springs[name].x, v: 0 });
        ball.goal[name] = ball[name].x;
      }
      Object.assign(ball, { inflate: shape.inflate, floor: shape.floor, turn: shape.turn, toLining: shape.toLining, grossness: 0 });
      ball.update(dt, resting);
    },

    surface(anchor) {
      if (anchor.lining && !inner) return ball.surface(anchor);
      // What lies on him, as cloth does, is on the side that is out.
      const side = anchor.lining ? inner : shape.turning ? outer : now();
      const { x, y, z } = anchor.dir;
      const known = anchor.rest;
      if (!known || known.side !== side || known.dir[0] !== x || known.dir[1] !== y || known.dir[2] !== z) {
        anchor.rest = restAt([x, y, z], side.of);
        anchor.rest.natural = side.natural(anchor.dir);
        anchor.rest.side = side;
      }
      const { lying, held, normal, heldNormal, natural } = anchor.rest;
      const out = anchor.radius - natural + anchor.bump * shape.grossness;
      const long = one.normals;
      for (let k = 0; k < 3; k++) long[k] = lerp(heldNormal[k], normal[k], ground);
      const by = 1 / (Math.hypot(long[0], long[1], long[2]) || 1);
      for (let k = 0; k < 3; k++) {
        long[k] *= by;
        one.from[k] = lerp(held[k], lying[k], ground) + long[k] * out;
      }
      if (shape.turning) return shape.turned(one.from, anchor, anchor.lining);
      poseAll(one, numbers);
      anchor.normal.set(...one.toNormals);
      anchor.size = 1;
      anchor.shade = shadeOf(one.into[0]);
      toHim(anchor.position, ...one.to);
      return anchor;
    },
    /** Into the balls: a spot of him at rest, in the body's frame → anchor. */
    turned([x, y, z], anchor, lining = false) {
      turnedAnchor.lining = lining;
      turnedAnchor.dir.set(x, y - REST_HEIGHT, z);
      turnedAnchor.radius = turnedAnchor.dir.length();
      turnedAnchor.dir.normalize();
      ball.surface(turnedAnchor);
      anchor.position.copy(turnedAnchor.position);
      anchor.normal.copy(turnedAnchor.normal);
      anchor.size = turnedAnchor.size;
      anchor.shade = turnedAnchor.shade;
      return anchor;
    },

    /** A thing that sits in him, { position, out, up } in the body's frame at rest → where it is now, into an object; `out` more cm out of him. */
    seat(part, object, out = 0) {
      const { position, up: north, out: away } = part;
      part.held ??= { position: body.lifted(position), out: away, up: north };
      const at = mix(part.held.position, position, ground);
      if (shape.turning) {
        shape.turned(along(at, away, out), turnedAnchor);
        v.copy(turnedAnchor.normal);
        w.set(0, 1, 0).addScaledVector(v, -v.y);
        object.position.copy(turnedAnchor.position);
        object.scale.setScalar(Math.max(turnedAnchor.size, 1e-3));
      } else {
        const now = poseFrame({ position: along(at, away, out), out: away, up: north }, numbers);
        toHim(object.position, ...now.position);
        v.set(...now.out);
        w.set(...now.up);
        object.scale.setScalar(1);
      }
      if (w.lengthSq() < 1e-6) w.set(0, 0, 1);
      w.normalize();
      object.quaternion.setFromRotationMatrix(basis.makeBasis(across.crossVectors(w, v), w, v));
      object.visible = object.scale.x > 0.04;
      return object;
    },

    relax(point) {
      if (shape.turning) return ball.relax(point);
      const { of, near, natural } = now();
      let [x, y, z] = [point.x, point.y - raise, point.z];
      const far = Math.hypot(x, y, z);
      const more = Math.max(0, far - near);
      if (more) [x, y, z] = [x, y, z].map((k) => (k * near) / far);
      const { dir, depth } = of.where([x, Math.max(y + REST_HEIGHT, ground > 0.5 ? 0.01 : -3), z], numbers, ground <= 0.5);
      return point.set(...dir).multiplyScalar(Math.max(0.01, natural(v.set(...dir)) - (depth / 100) * RADIUS + more));
    },
    deform(point) {
      if (shape.turning) return ball.deform(point);
      const far = point.length();
      if (far < 1e-6) return point.set(0, shape.offsetY, 0);
      v.copy(point).divideScalar(far);
      const { of, natural } = now();
      const out = far - natural(v);
      const [close, more] = [Math.min(out, 3), Math.max(0, out - 3)];
      const lying = of.many([v.x, v.y, v.z], (-close / RADIUS) * 100 || SEALED, [0, 0, 0]);
      const p = ground > 0.999 ? lying : mix(of.lifted(up(lying)), lying, ground);
      one.from.set(p);
      one.normals.set([v.x, v.y, v.z]);
      poseAll(one, numbers);
      return toHim(point, one.to[0] + v.x * more, one.to[1] + v.y * more, one.to[2] + v.z * more);
    },

    /** Where a ray (in his frame) meets him, or the spot of him that it passes the nearest by; `met`: whether it met him. */
    met: false,
    meet({ origin, direction }, target) {
      shape.met = false;
      if (shape.turning) return null;
      const { of, near, natural } = now();
      const at = (t) => [origin.x + direction.x * t, origin.y + direction.y * t + REST_HEIGHT - raise, origin.z + direction.z * t];
      /** Where the ray came the nearest to his skin, for one that goes by. */
      let closest = -Infinity;
      let beside = 0;
      const inAt = (p) => of.where(p, numbers, ground <= 0.5).depth;
      const isIn = (t) => {
        const p = at(t);
        if (ground > 0.5 && p[1] < 0.01) return false;
        const depth = inAt(p);
        if (depth > closest) [closest, beside] = [depth, t];
        return depth > 0;
      };
      const middle = -direction.dot(v.copy(origin).setY(origin.y - shape.offsetY));
      const reach = near * 1.3;
      const away = v.addScaledVector(direction, middle).length();
      if (away < reach) {
        const half = Math.sqrt(reach * reach - away * away);
        let before = middle - half;
        for (let i = 1; i <= LOOKS; i++) {
          let here = middle - half + (2 * half * i) / LOOKS;
          if (!isIn(here)) {
            before = here;
            continue;
          }
          for (let k = 0; k < HALVES; k++) {
            const mid = (before + here) / 2;
            if (isIn(mid)) here = mid;
            else before = mid;
          }
          const [x, y, z] = at(here);
          shape.met = true;
          return target.set(x, y - REST_HEIGHT + raise, z);
        }
      }
      if (closest > -Infinity) {
        // From there toward his middle until his skin.
        const out = at(beside);
        const core = [0, outer.high * 0.4, 0];
        let [far, close] = [0, 1];
        for (let k = 0; k < HALVES + 3; k++) {
          const mid = (far + close) / 2;
          if (inAt(mix(out, core, mid)) > 0) close = mid;
          else far = mid;
        }
        const [x, y, z] = mix(out, core, close);
        return target.set(x, y - REST_HEIGHT + raise, z);
      }
      target.copy(origin).addScaledVector(direction, middle);
      shape.relax(target).normalize();
      return shape.deform(target.multiplyScalar(natural(target)));
    },
    /** The radius for an anchor that lies `out` cm over the skin at `dir`. */
    over: (dir, out) => now().natural(dir) + out,

    dent(dir, { dent: depth, width, hold }) {
      if (shape.turning) return;
      const { lying, held, normal, heldNormal } = restAt([dir.x, dir.y, dir.z], now().of);
      const how = { at: mix(held, lying, ground), normal: unit(mix(heldNormal, normal, ground)), deep: depth, wide: wideOf(width) };
      const own = holds.find((it) => it.deep > 0 === depth > 0 && it.dir.dot(dir) > 0.8);
      if (own) {
        own.dir.copy(dir);
        own.hold = hold;
        motion.move(own.id, how);
        return;
      }
      const id = motion.press(how);
      if (id !== null) holds.push({ id, dir: dir.clone(), hold, deep: depth });
    },
  };
  const basis = new THREE.Matrix4();
  const across = new THREE.Vector3();
  return shape;
}

/** Dark in a dent, a little lighter where he swells; `into`: how far the skin is pressed in, cm. */
export const shadeOf = (into) => clamp(1 - SHADE * into, 0.5, 1.1);
