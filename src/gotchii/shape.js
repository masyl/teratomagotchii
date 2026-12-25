import * as THREE from 'three';
import { clamp, damp, springStep } from '../util/math.js';

/**
 * Gotchii's soft shape: one function, `surface(anchor)`, says where a spot of his skin (or of his
 * lining) is now. Every vertex, hair, eye and drop asks it, so everything follows the same squash,
 * dents, wobble and turn. All positions are in the frame of his object3D (its origin: his centre).
 */

export const RADIUS = 7;
/** Height of his centre at rest: a little under the radius, so he sags onto a flat base. */
export const REST_HEIGHT = 6;
/** The spot where his skin is drawn in when he turns: the crown, a little toward the player. */
export const PUCKER = direction(0, 68);
const PLEATS = 9;
const MAX_DENTS = 4;
const UP = new THREE.Vector3(0, 1, 0);

/** Azimuth (0 = the player's side, + = right) and elevation in degrees → a unit vector. */
export function direction(azimuth, elevation, target = new THREE.Vector3()) {
  const a = azimuth * THREE.MathUtils.DEG2RAD;
  const e = elevation * THREE.MathUtils.DEG2RAD;
  return target.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
}

/** Smooth bell on the sphere: 1 at `centre`, falling over `width` (1 − cos of the angle). */
export const bell = (dir, centre, width) => Math.exp(-(1 - dir.dot(centre)) / width);

const smooth = (t) => t * t * (3 - 2 * t);

const LUMPS = [
  [direction(-75, 28), 0.075, 0.2],
  [direction(70, -8), 0.09, 0.16],
  [direction(28, 72), 0.06, 0.12],
  [direction(-20, -22), 0.05, 0.14],
  [direction(170, 20), 0.08, 0.3],
  [direction(8, 48), -0.035, 0.1],
  [direction(-125, 50), -0.05, 0.15],
];

/** Bumps that swell with grossness: [direction, height cm, width]. None on an eye or the mouth. */
export const BUMPS = [
  [direction(2, 38), 0.75, 0.012],
  [direction(42, 12), 1.15, 0.02],
  [direction(-34, 4), 0.95, 0.014],
  [direction(-12, 60), 1.0, 0.018],
  [direction(28, 62), 0.8, 0.012],
  [direction(25, -14), 0.9, 0.018],
  [direction(-85, 30), 1.2, 0.025],
  [direction(84, 14), 1.2, 0.022],
  [direction(100, 55), 1.0, 0.02],
  [direction(-150, 35), 1.2, 0.03],
  [direction(150, 10), 1.2, 0.03],
];

/** A spot of the skin (`lining` false) or of the smooth lining. */
export function makeAnchor(dir, lining = false) {
  const anchor = { dir: dir.clone(), lining, radius: RADIUS, bump: 0, position: new THREE.Vector3(), normal: new THREE.Vector3(), size: 1, shade: 1 };
  return updateAnchor(anchor);
}

/** How far his skin is from his middle that way, at rest, cm. */
export function naturalRadius(dir) {
  let k = 1 - 0.05 * dir.y;
  for (const [centre, height, width] of LUMPS) k += height * bell(dir, centre, width);
  return RADIUS * k;
}

/** To call after a change of `anchor.dir`. */
export function updateAnchor(anchor) {
  const { dir } = anchor;
  if (anchor.lining) {
    anchor.radius = RADIUS - 1.1 * bell(dir, PUCKER, 0.02);
    return anchor;
  }
  anchor.radius = naturalRadius(dir);
  anchor.bump = 0;
  for (const [centre, height, width] of BUMPS) anchor.bump = Math.max(anchor.bump, height * bell(dir, centre, width));
  return anchor;
}

export function createShape() {
  // Springs. `tall` and `wide` are 1 at rest; depth follows so that the volume stays the same.
  const tall = { x: 1, v: 0 };
  const wide = { x: 1, v: 0 };
  const leanX = { x: 0, v: 0 };
  const leanZ = { x: 0, v: 0 };
  const dents = Array.from({ length: MAX_DENTS }, () => ({ dir: new THREE.Vector3(0, 1, 0), x: 0, v: 0, target: 0, width: 0.1, hold: 0 }));

  const scale = new THREE.Vector3(1, 1, 1);
  const outer = { centre: new THREE.Vector3(), neck: new THREE.Vector3(), size: 1, cut: 0 };
  const inner = { centre: new THREE.Vector3(), neck: new THREE.Vector3(), size: 0, cut: 0 };
  const axis = new THREE.Vector3();
  const sideA = new THREE.Vector3();
  const sideB = new THREE.Vector3(1, 0, 0);
  const d = new THREE.Vector3();
  const u = new THREE.Vector3();
  let ground = 1;
  let baseShift = 0;
  let pleat = 0;

  const shape = {
    tall, wide, leanX, leanZ, dents, scale,
    /** Targets of the springs, set by the owner every frame. */
    goal: { tall: 1, wide: 1, leanX: 0, leanZ: 0 },
    grossness: 0,
    inflate: 1,
    /** Local height of the support under him; −Infinity: none. */
    floor: -RADIUS,
    /** 0 or 1 at rest; in between while he turns. `toLining` says which way. */
    turn: 0,
    toLining: true,
    get turning() {
      return shape.turn > 0 && shape.turn < 1;
    },
    get offsetY() {
      return baseShift;
    },

    update(dt, resting) {
      const { goal } = shape;
      springStep(tall, goal.tall, { frequency: 3.1, damping: 0.2 }, dt);
      springStep(wide, goal.wide, { frequency: 4.2, damping: 0.34 }, dt);
      springStep(leanX, goal.leanX, { frequency: 2.4, damping: 0.17 }, dt);
      springStep(leanZ, goal.leanZ, { frequency: 2.7, damping: 0.19 }, dt);
      for (const dent of dents) {
        dent.hold -= dt;
        if (dent.hold <= 0) dent.target = 0;
        const pressed = dent.target > dent.x;
        springStep(dent, dent.target, pressed ? { frequency: 7, damping: 0.9 } : { frequency: 3.6, damping: 0.27 }, dt);
      }
      const y = clamp(tall.x, 0.55, 1.6);
      const x = clamp(wide.x, 0.45, 1.5);
      scale.set(x / Math.sqrt(y), y / Math.sqrt(x), 1 / Math.sqrt(x * y)).multiplyScalar(shape.inflate);
      // On the table he squashes onto his base, in the air around his centre.
      ground = damp(ground, resting ? 1 : 0, 14, dt);
      baseShift = -RADIUS * (1 - scale.y) * ground;

      if (!shape.turning) return;
      // Two balls that share his volume, one above the other, joined at the pucker.
      const s = smooth(shape.turn);
      const shrinking = shape.toLining ? outer : inner;
      const growing = shape.toLining ? inner : outer;
      axis.copy(PUCKER).lerp(UP, s).normalize();
      sideA.crossVectors(axis, sideB).normalize();
      shrinking.size = Math.cbrt(1 - s);
      shrinking.cut = s * Math.PI;
      shrinking.neck.copy(axis);
      shrinking.centre.set(0, (shrinking.size - 1) * RADIUS, 0);
      growing.size = Math.cbrt(s);
      growing.cut = (1 - s) * Math.PI;
      growing.neck.copy(axis).negate();
      growing.centre.copy(shrinking.centre).addScaledVector(axis, (shrinking.size + growing.size) * RADIUS * (1 - 0.16 * Math.sin(Math.PI * s)));
      // The overlap above must end at nothing, so that he ends centred.
      pleat = Math.sin(Math.PI * s);
    },

    /** Fills anchor.position, .normal, .size (0 while drawn in) and .shade (dark in dents and folds) and returns the anchor. */
    surface(anchor) {
      const p = anchor.position;
      const n = anchor.normal;
      let r = anchor.radius + anchor.bump * shape.grossness;
      d.copy(anchor.dir);
      anchor.size = 1;
      anchor.shade = 1;
      if (shape.turning) {
        const ball = anchor.lining ? inner : outer;
        const cos = clamp(d.dot(ball.neck), -1, 1);
        const angle = Math.acos(cos);
        const slid = angle <= ball.cut ? 0 : ((angle - ball.cut) / (Math.PI - ball.cut)) * Math.PI;
        u.copy(d).addScaledVector(ball.neck, -cos);
        if (u.lengthSq() > 1e-8) u.normalize();
        else u.copy(sideB);
        d.copy(ball.neck).multiplyScalar(Math.cos(slid)).addScaledVector(u, Math.sin(slid));
        const around = Math.atan2(u.dot(sideA), u.dot(sideB));
        const folds = pleat * Math.exp(-slid / 0.5);
        r *= ball.size * (1 + 0.2 * folds * Math.cos(around * PLEATS));
        // Dark in the folds, where one bag goes into the other.
        anchor.shade = 1 - folds * (0.55 + 0.25 * Math.cos(around * PLEATS + Math.PI));
        anchor.size = ball.size * smooth(clamp(slid / 0.8));
        p.copy(d).multiplyScalar(r).add(ball.centre);
      } else {
        p.copy(d).multiplyScalar(r);
        for (const dent of dents) {
          if (Math.abs(dent.x) < 0.02) continue;
          const away = (1 - d.dot(dent.dir)) / dent.width;
          if (away > 6) continue;
          // Pushed in at the middle, bulging in a ring around it.
          p.addScaledVector(dent.dir, -dent.x * Math.exp(-away));
          p.addScaledVector(d, dent.x * 0.3 * Math.exp(-((away - 2.4) ** 2)));
          anchor.shade *= clamp(1 - 0.24 * dent.x * Math.exp(-away * 1.4), 0.45, 1.15);
        }
      }
      const height = p.y / RADIUS;
      p.multiply(scale);
      p.x += leanX.x * height * RADIUS;
      p.z += leanZ.x * height * RADIUS;
      p.y += baseShift;
      n.copy(d).divide(scale).normalize();
      const under = shape.floor - p.y;
      if (under > 0) {
        const spread = 1 + 0.35 * Math.min(under / RADIUS, 1);
        p.x *= spread;
        p.z *= spread;
        p.y = shape.floor + 0.02;
      }
      return anchor;
    },

    /** Undoes the squash, lean and shift (not dents): local point → where it is on the unsquashed body. */
    relax(point) {
      point.y -= baseShift;
      const height = point.y / scale.y / RADIUS;
      point.x -= leanX.x * height * RADIUS;
      point.z -= leanZ.x * height * RADIUS;
      return point.divide(scale);
    },
    /** The reverse of relax. */
    deform(point) {
      const height = point.y / RADIUS;
      point.multiply(scale);
      point.x += leanX.x * height * RADIUS;
      point.z += leanZ.x * height * RADIUS;
      point.y += baseShift;
      return point;
    },

    /** Presses a dent in at `dir` for `hold` seconds. A dent close by moves there instead of a new one. */
    dent(dir, { dent: depth, width, hold }) {
      let slot = dents.find((s) => s.target > 0 && s.dir.dot(dir) > 0.8);
      if (slot) slot.dir.copy(dir);
      else {
        slot = dents.reduce((a, b) => (Math.abs(b.x) + b.target < Math.abs(a.x) + a.target ? b : a));
        slot.dir.copy(dir);
        slot.x = 0;
        slot.v = 0;
        slot.width = width;
      }
      slot.target = depth;
      slot.width = width;
      slot.hold = hold;
    },
  };
  return shape;
}
