import * as THREE from 'three';
import { clamp } from '../util/math.js';

/**
 * Staged physics (docs/PLACEMENT.md part 7, ARCHITECTURE §8.3): small loose round pieces fly, roll and knock into each other
 * for a moment, because an object asked for it, and then each goes to a free place of the grid. It moves nothing but its
 * pieces, decides nothing of the play, and does nothing at all when it has none.
 */

/** Every number of it; cm, seconds. */
export const STAGED = {
  gravity: 400,
  /** One step of the simulation: always the same, so that the same spill runs the same way on any machine. */
  step: 1 / 240,
  /** Part of its speed a piece keeps when it bounces: on the table, off a thing, off another piece. */
  bounce: 0.42,
  off: 0.4,
  among: 0.6,
  /** Slower than this it does not leave the table again. */
  still: 24,
  /** How fast it loses speed as it rolls. */
  roll: 34,
  /** Slower than this, or after `longest`, it looks for its place and rolls there: at `settle` 1/s, no faster than `pace`. */
  slow: 9,
  longest: 2.4,
  settle: 7,
  pace: 34,
  /** When something keeps it from its place for this long, it goes over it, as any thing that is put down. */
  stuck: 1.2,
  /** Knocks slower than this are not told. */
  told: 14,
  /** Gotchii feels a knock from this speed on, once in so long. */
  felt: { speed: 22, every: 0.6 },
};

const UP = new THREE.Vector3(0, 1, 0);

/**
 * `radius` of the pieces; `back(it)` is called for one that finds no place of its own.
 * → { add(it, { velocity, turn }), delete(it), move(it, dt), size }. `turn` is a quaternion that turns as the piece rolls.
 */
export function createStage(game, { radius: R, back }) {
  const S = STAGED;
  const pieces = new Map();
  /** The rest of the last frame that made no whole step. */
  let rest = 0;
  let quiet = 0;
  let frame = -1;

  const normal = new THREE.Vector3();
  const from = new THREE.Vector3();
  const _q = new THREE.Quaternion();

  const tell = (name, it, speed, on) => speed > S.told && game.events.emit(name, { id: it.id, speed, ...(on && { on }) });

  /** Off a surface with this outward `normal`, which it is `depth` in. → the speed it hit it with */
  function bounceOff(it, piece, depth) {
    it.object3D.position.addScaledVector(normal, depth);
    const into = -piece.velocity.dot(normal);
    if (into > 0) piece.velocity.addScaledVector(normal, into * (1 + S.off));
    return Math.max(0, into);
  }

  /** What stands on the table now, as low prisms on what each covers; he is a ball. */
  function obstacles() {
    return game.interactables.list().flatMap((other) => {
      if (pieces.has(other) || other.kind === 'fixture' || other.heldBy.length || other.slot) return [];
      if (other.kind === 'gotchii') return [{ other, center: other.pickCenter(new THREE.Vector3()), radius: other.pickRadius }];
      if (!other.spot || !other.footprint) return [];
      const { half, round, middle = 0 } = other.footprint;
      const { x, z, yaw = 0 } = other.spot;
      return [{ other, x, z, half, round, top: middle * 2, c: Math.cos(yaw), s: Math.sin(yaw) }];
    });
  }

  /** → how deep the piece is in it, with `normal` pointing out of it, or 0. */
  function against({ x, y, z }, thing) {
    if (thing.center) {
      const reach = thing.radius + R;
      normal.set(x, y, z).sub(thing.center);
      const away = normal.length();
      if (away >= reach) return 0;
      // Along the table, not into it.
      normal.setY(Math.max(0, normal.y)).normalize();
      return reach - away;
    }
    const [dx, dz] = [x - thing.x, z - thing.z];
    const { half: [hx, hz], c, s, top } = thing;
    const [px, pz] = [dx * c - dz * s, dx * s + dz * c];
    let [nx, nz] = [clamp(px, -hx, hx), clamp(pz, -hz, hz)];
    if (thing.round) {
      const far = Math.max(1, Math.hypot(px, pz) / hx);
      [nx, nz] = [px / far, pz / far];
    }
    const inside = nx === px && nz === pz;
    if (inside && y < top) {
      // In its middle: out by the nearest side.
      const [ax, az] = [hx - Math.abs(px), hz - Math.abs(pz)];
      const [ox, oz] = thing.round ? [px || 1, pz] : ax < az ? [Math.sign(px) || 1, 0] : [0, Math.sign(pz) || 1];
      normal.set(ox * c + oz * s, 0, -ox * s + oz * c).normalize();
      return Math.min(0.3, thing.round ? hx - Math.hypot(px, pz) + R : Math.min(ax, az) + R);
    }
    normal.set(px - nx, Math.max(0, y - top), pz - nz);
    const away = normal.length();
    if (away >= R) return 0;
    if (away < 1e-4) normal.set(0, 1, 0);
    normal.set((normal.x * c + normal.z * s), normal.y, (-normal.x * s + normal.z * c)).normalize();
    return R - away;
  }

  /** Inside the edge of the table and of the picture, as if there were a low rail. */
  function stayIn(position, velocity) {
    const { bounds } = game.scenes.current;
    for (const [axis, lo, hi] of [['x', bounds.minX, bounds.maxX], ['z', bounds.minZ, bounds.maxZ]]) {
      const at = clamp(position[axis], lo + R, hi - R);
      if (at === position[axis]) continue;
      velocity[axis] = Math.sign(at - position[axis]) * Math.abs(velocity[axis]) * S.off;
      position[axis] = at;
    }
    const side = Math.sign(position.x);
    if (game.placement.open(position.x + side * R, position.z)) return;
    position.x -= side * 0.4;
    velocity.x = -side * Math.abs(velocity.x) * S.off;
  }

  /** Whether something in a hand would find no place any more with `it` at `spot`. */
  const crowds = (it, spot) => game.interactables.list().some((held) => {
    if (held === it || !held.heldBy.length || !held.footprint) return false;
    const { x, z } = held.object3D.position;
    return !game.placement.find(held, { x, z }, { also: [{ it, spot }] });
  });

  /** It is slow: from here on it has a place, which nobody else gets. */
  function choose(it, piece) {
    const { x, z } = it.object3D.position;
    const spot = game.placement.find(it, { x, z });
    if (!spot || crowds(it, spot)) {
      pieces.delete(it);
      back(it);
      return;
    }
    Object.assign(it, { spot, yaw: spot.yaw });
    Object.assign(piece, { settling: true, time: 0 });
  }

  function step(dt, things) {
    quiet -= dt;
    for (const [it, piece] of pieces) {
      const { position } = it.object3D;
      const { velocity } = piece;
      piece.time += dt;
      velocity.y -= S.gravity * dt;
      if (piece.settling) {
        const [dx, dz] = [it.spot.x - position.x, it.spot.z - position.z];
        const pace = Math.min(S.settle, S.pace / (Math.hypot(dx, dz) || 1));
        [velocity.x, velocity.z] = [dx * pace, dz * pace];
      }
      position.addScaledVector(velocity, dt);
      for (const thing of things) {
        const depth = against(position, thing);
        if (!depth) continue;
        const speed = bounceOff(it, piece, depth);
        tell('bounce', it, speed, thing.other.id);
        if (thing.center && speed > S.felt.speed && quiet <= 0) {
          quiet = S.felt.every;
          game.gotchii.hit?.({ point: position.clone().addScaledVector(normal, -R), speed, hard: false });
        }
        // From the top of a thing it runs off.
        if (normal.y > 0.8 && !thing.center) velocity.addScaledVector(from.set(position.x - thing.x || 1, 0, position.z - thing.z).normalize(), 3);
      }
    }
    // Among themselves.
    const all = [...pieces];
    all.forEach(([a, p], i) => {
      for (const [b, q] of all.slice(i + 1)) {
        normal.subVectors(a.object3D.position, b.object3D.position);
        const away = normal.length();
        if (away >= 2 * R) continue;
        if (away < 1e-3) normal.set(1, 0, 0);
        normal.normalize();
        a.object3D.position.addScaledVector(normal, (2 * R - away) / 2);
        b.object3D.position.addScaledVector(normal, (away - 2 * R) / 2);
        const into = q.velocity.dot(normal) - p.velocity.dot(normal);
        if (into <= 0) continue;
        p.velocity.addScaledVector(normal, (into * (1 + S.among)) / 2);
        q.velocity.addScaledVector(normal, (-into * (1 + S.among)) / 2);
        tell('bounce', a, into, b.id);
      }
    });
    for (const [it, piece] of pieces) {
      const { position } = it.object3D;
      const { velocity, spin, turn } = piece;
      stayIn(position, velocity);
      const floor = (game.scenes.current.supportAt(position.x, position.z) ?? 0) + R;
      if (position.y <= floor) {
        const speed = -velocity.y;
        position.y = floor;
        if (!piece.landed) game.events.emit('land', { id: it.id, speed });
        else if (speed > S.still) tell('bounce', it, speed, 'table');
        piece.landed = true;
        it.falling = false;
        velocity.y = speed > S.still ? speed * S.bounce : 0;
        const flat = Math.hypot(velocity.x, velocity.z);
        if (flat > 0 && !piece.settling) {
          const left = Math.max(0, flat - S.roll * dt) / flat;
          velocity.x *= left;
          velocity.z *= left;
        }
        // On the table it turns as it goes; in the air it keeps the turn it had.
        spin.set(velocity.z / R, 0, -velocity.x / R);
      }
      const fast = spin.length();
      if (fast > 1e-4) turn.premultiply(_q.setFromAxisAngle(from.copy(spin).divideScalar(fast), fast * dt)).normalize();
    }
  }

  function run(dt) {
    rest += dt;
    const things = obstacles();
    for (; rest >= S.step - 1e-9; rest -= S.step) step(S.step, things);
    for (const [it, piece] of [...pieces]) {
      const { position, quaternion } = it.object3D;
      const { velocity } = piece;
      const low = piece.landed && velocity.y === 0;
      const flat = Math.hypot(velocity.x, velocity.z);
      if (low && flat > S.slow) game.events.emit('roll', { id: it.id, speed: flat });
      if (!piece.settling) {
        if ((low && flat < S.slow) || piece.time > S.longest) choose(it, piece);
        continue;
      }
      const far = Math.hypot(it.spot.x - position.x, it.spot.z - position.z);
      if (low && far < 0.03) {
        position.x = it.spot.x;
        position.z = it.spot.z;
        quaternion.setFromAxisAngle(UP, it.yaw);
        it.lying = true;
        pieces.delete(it);
      } else if (piece.time > S.stuck) {
        Object.assign(it, { hops: far > 1, fall: 0 });
        pieces.delete(it);
      }
    }
  }

  return {
    get size() {
      return pieces.size;
    },
    add(it, { velocity, turn }) {
      pieces.set(it, { velocity: velocity.clone(), turn, spin: new THREE.Vector3(), time: 0, settling: false, landed: false });
      rest = 0;
    },
    delete: (it) => pieces.delete(it),
    /** Called for each piece in each frame: the first call of a frame moves them all. → whether it moves by itself */
    move(it, dt, now) {
      if (!pieces.has(it)) return false;
      if (now !== frame) {
        frame = now;
        run(dt);
      }
      return pieces.has(it) || it.lying;
    },
  };
}
