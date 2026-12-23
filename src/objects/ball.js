import * as THREE from 'three';
import { clamp, damp, lerp } from '../util/math.js';
import { pixelTexture, worldMaterial } from '../util/pixelTexture.js';
import { mulberry32 } from '../util/rng.js';

/**
 * The rubber ball (docs/SCENES.md, no. 23; ARCHITECTURE §9.6): it rolls and bounces by itself, for a few seconds at most, and
 * then always comes to rest on the grid. Rolled to Gotchii, he bumps it back or rolls after it; bounced on him, he squeaks.
 */

const R = 3;
/** Where it is while it is behind the bedroom door: a slot of the gap under it (room/doorstep.js). */
const GAP = 'gap.ball';

/** Every number of its motion; cm, seconds. */
const BALL_MOTION = {
  gravity: 400,
  /** Part of its speed it keeps when it bounces: on the table, off a thing, off him. */
  bounce: 0.62,
  off: 0.5,
  offHim: 0.35,
  /** Slower than this it does not leave the table again. */
  still: 26,
  /** How fast it loses speed as it rolls. */
  roll: 30,
  /** Let go with the hand moving faster than this, it is thrown; never faster than `fastest`. */
  throwFrom: 25,
  fastest: 150,
  /** The primary action rolls it to him this fast. */
  toHim: 78,
  /** Bounced on him from the hand, it goes up and toward the player this fast. */
  popUp: 135,
  popOut: 34,
  /** Slower than this it looks for its place, at `settle` 1/s. */
  slow: 12,
  settle: 5,
  /** It never goes on for longer than this. */
  longest: 4.5,
  /** Wedged between two things, it stays within `wedge` cm for `patience` s: then it looks for its place too. */
  wedge: 1.2,
  patience: 0.4,
  /** It hits him, rather than rolls against him, from this speed on. */
  hard: 105,
  /** From this far up on him (the height of its normal) it falls on him. */
  above: 0.5,
  /** How fast he sends it back, and how fast it gets past him when he will roll after it. */
  back: [62, 84],
  past: 44,
  /** Part of the times that he sends it back. */
  sendsBack: 0.55,
  /** He is too tired for it from here on (his fatigue). */
  tired: 0.85,
  /** What each costs him, in fatigue. */
  tires: { back: 0.012, chase: 0.03 },
  /** Under the bedroom door: out this fast, and back in; out there it does not get slower than `hall`; gone this far behind the door, cm. */
  under: 58,
  returns: 68,
  hall: 42,
  gone: 32,
  /** The gap lets it through when it is no higher over the floor than this, cm. */
  low: 1.2,
  /** This deep against him it is bounced on him, cm. */
  onHim: 0.3,
};

function buildBall() {
  const map = pixelTexture({
    size: [16, 10],
    seed: 81,
    draw(put, rng) {
      put(0, 0, '#c8473f', 16, 10);
      for (let i = 0; i < 9; i++) put(rng() * 16, rng() * 10, '#a9342f', 2, 1);
      for (let i = 0; i < 4; i++) put(rng() * 16, rng() * 10, '#dc6b5c', 1, 1);
      // A band around it, with a worn blue line: that is what shows it rolling.
      put(0, 4, '#ecdcb4', 16, 2);
      for (const x of [2, 9, 10]) put(x, 4 + (x % 2), '#c9b384');
    },
  });
  const skin = new THREE.Mesh(new THREE.SphereGeometry(R, 12, 8), worldMaterial({ map }));
  // Its band leans at the start.
  skin.rotation.set(0.5, 0.2, 0.6);
  const body = new THREE.Group().add(skin);
  body.userData.show = ({ turn }) => turn && skin.quaternion.copy(turn);
  return body;
}

function behave(game, it) {
  const M = BALL_MOTION;
  const rng = mulberry32(23);
  const position = it.object3D.position;
  const velocity = new THREE.Vector3();
  const spin = new THREE.Vector3(); // axis × rad/s
  const start = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, 0.2, 0.6));
  const turn = start.clone();
  const normal = new THREE.Vector3();
  const from = new THREE.Vector3();
  const centre = new THREE.Vector3();
  const _q = new THREE.Quaternion();

  let moving = false;
  let time = 0;
  /** Where it was when it last got anywhere, and how long ago. */
  const got = new THREE.Vector3();
  let since = 0;
  let settling = false;
  let landed = false;
  /** He was hit hard a moment ago: not again for each step that they touch. */
  let quiet = 0;
  /** He will roll after it when it has come to rest. */
  let wanted = false;
  /** From the hand, right on him: thrown up this way instead of let go. */
  let popped = null;
  /** On its way in from under the door, until it is at the place again. */
  let coming = false;

  const table = () => game.scenes.current.supportAt(position.x, position.z) ?? 0;
  const resting = () => position.y <= table() + R + 0.02;

  function begin() {
    moving = true;
    coming = false;
    settling = false;
    landed = false;
    time = since = 0;
    got.copy(position);
    wanted = false;
  }

  /** Let go: it falls where the hand is, with the hand's speed if it was moving. */
  function release({ velocity: hand, spot, thrown }) {
    if (spot?.slot && spot.slot !== GAP) return false;
    begin();
    if (spot?.slot) {
      // Let go before the door, and sent under it.
      it.slot = null;
      velocity.set(0, 0, -M.under);
      return true;
    }
    if (thrown) it.hops = false; // it bounces off what stands there
    if (popped) {
      velocity.copy(popped);
      popped = null;
      quiet = 0.15;
      return true;
    }
    velocity.copy(hand ?? normal.set(0, 0, 0));
    if (!thrown || Math.hypot(velocity.x, velocity.z) < M.throwFrom) velocity.set(0, 0, 0);
    else velocity.setY(clamp(velocity.y, -60, 60)).clampLength(0, M.fastest);
    // Put down with care: it goes to its place, and still bounces a little.
    if (!thrown && spot) settling = true;
    return true;
  }

  /** Out of the hand and to him, whichever way he is. */
  function rollToHim() {
    const [side] = it.heldBy;
    const him = game.interactables.get('gotchii');
    game.controls.drop(side, { force: true });
    if (!him || him.heldBy.length) return;
    him.pickCenter(centre);
    velocity.subVectors(centre, position).setY(0);
    if (velocity.lengthSq() < 1) return; // over him: it falls on him
    velocity.setLength(M.toHim);
  }

  /** Off a surface with this outward `normal`, which it is `depth` in. */
  function bounceOff(depth, keeps) {
    position.addScaledVector(normal, depth);
    const into = -velocity.dot(normal);
    if (into > 0) velocity.addScaledVector(normal, into * (1 + keeps));
    return Math.max(0, into);
  }
  const knock = (on, speed) => speed > 8 && game.events.emit('bounce', { id: it.id, on, speed });

  /** The nearest point of what a thing covers, from the table up to its top; → whether the ball is in it (normal, depth). */
  function against(other) {
    const spot = other.spot;
    if (!spot) return null;
    const { half: [hx, hz], round, middle = 0 } = other.footprint;
    const top = table() + middle * 2;
    const [dx, dz] = [position.x - spot.x, position.z - spot.z];
    const [c, s] = [Math.cos(spot.yaw ?? 0), Math.sin(spot.yaw ?? 0)];
    let [x, z] = [dx * c - dz * s, dx * s + dz * c];
    const inside = round ? Math.hypot(x, z) < hx : Math.abs(x) < hx && Math.abs(z) < hz;
    if (round) {
      const far = Math.max(1, Math.hypot(x, z) / hx);
      [x, z] = [x / far, z / far];
    } else [x, z] = [clamp(x, -hx, hx), clamp(z, -hz, hz)];
    from.set(spot.x + x * c + z * s, Math.min(position.y, top), spot.z - x * s + z * c);
    normal.subVectors(position, from);
    const away = normal.length();
    if (away >= R) return null;
    if (inside && position.y < top) {
      // It was already in there: out by the nearest side.
      normal.set(dx, 0, dz);
      if (normal.lengthSq() < 0.01) normal.set(0, 0, 1);
      normal.normalize();
      return Math.min(1, R);
    }
    normal.divideScalar(away || 1);
    return R - away;
  }

  /** Over the water, going down: it goes in, and floats there as if it had been put there. */
  function dropsIn(other) {
    const { opening } = other.def ?? {};
    if (!opening || velocity.y > 0) return false;
    const fit = it.fits?.find((fit) => fit.content && fit.slot.startsWith(`${other.id}.`));
    if (!fit || !game.slots.open(it, fit.slot)) return false;
    const { x, z } = other.object3D.position;
    const over = position.y - other.object3D.position.y;
    if (Math.hypot(position.x - x, position.z - z) > opening.radius - R * 0.5 || over < opening.y || over > opening.y + R + 1) return false;
    it.slot = fit.slot;
    it.spot = null;
    it.falling = true;
    it.fall = -velocity.y;
    moving = false;
    return true;
  }

  function meetHim(him) {
    him.pickCenter(centre);
    normal.subVectors(position, centre);
    const away = normal.length();
    const reach = him.pickRadius + R;
    if (away >= reach) return;
    normal.divideScalar(away || 1);
    /** Against his side, whether it still hops a little or not. */
    const rolls = normal.y < M.above;
    if (rolls && resting()) normal.setY(0).normalize();
    const speed = bounceOff(reach - away, M.offHim);
    if (speed < 8 || quiet > 0) return;
    quiet = 0.3;
    knock('gotchii', speed);
    const { gotchii } = game;
    from.copy(position).addScaledVector(normal, -R);
    if (!rolls || speed > M.hard) {
      gotchii.hit?.({ point: from, speed, hard: true });
      return;
    }
    const plays = gotchii.care.fatigue < M.tired && !gotchii.flipped && !settling;
    const back = plays && rng() < M.sendsBack;
    gotchii.hit?.({ point: from, speed, hard: false, answers: back });
    if (!plays) return;
    gotchii.applyCare({ kind: 'play', amount: M.tires[back ? 'back' : 'chase'], tool: it.id, speed });
    // Sent back about where it came from, or past him to one side.
    const angle = back ? lerp(-0.35, 0.35, rng()) : (rng() < 0.5 ? -1 : 1) * lerp(1.25, 1.75, rng());
    velocity.copy(normal).setY(0).applyAxisAngle(from.set(0, 1, 0), angle).setLength(back ? lerp(...M.back, rng()) : M.past);
    if (back) velocity.y = 45;
    wanted = !back;
    time = 0;
  }

  /** Behind the edge, on the boards before the door or already under it. → whether it is: then nothing else holds it. */
  function onTheWay() {
    const way = game.interactables.get('gap')?.way();
    const { bounds } = game.scenes.current;
    if (!way || position.z > bounds.minZ + R || (!coming && velocity.z >= 0 && position.z > way.z + R)) return false;
    const [from, to] = [Math.max(way.from, bounds.minX + R), way.to];
    const edge = position.z > way.z + R;
    if (edge && (position.x < from || position.x > to)) return false;
    // The leaf of the door, but for its gap.
    if (!coming && Math.abs(position.z - way.z) < R && velocity.z < 0 && position.y > table() + R + M.low) {
      position.z = way.z + R;
      velocity.z *= -M.off;
      knock('door', Math.abs(velocity.z));
      return true;
    }
    if (!edge) {
      position.x = clamp(position.x, from, to);
      velocity.x = 0;
      if (!coming) velocity.z = Math.min(velocity.z, -M.hall);
    }
    if (!coming && position.z < way.z - M.gone) leave();
    return true;
  }

  /** Out there, and out of sight: somebody has to roll it back. */
  function leave() {
    Object.assign(it, { slot: GAP, spot: null, lying: true, falling: false, moved: true });
    moving = false;
    game.events.emit('act', { id: it.id, what: 'gone' });
  }

  /** Rolled in from under the door, at `x`, from `z`. */
  function comeBack({ x, z }) {
    Object.assign(it, { slot: null, spot: null, lying: false, falling: false, hops: false });
    begin();
    coming = landed = true;
    position.set(x, table() + R, z);
    velocity.set(0, 0, M.returns);
    game.events.emit('act', { id: it.id, what: 'back' });
  }

  /** Inside the edge of the table and of the picture, as if there were a low rail; only the way to the gap under the door is open. */
  function stayIn() {
    if (onTheWay()) return;
    const { bounds } = game.scenes.current;
    if (coming && position.z < bounds.minZ + R) return;
    coming = false;
    for (const [axis, lo, hi] of [['x', bounds.minX, bounds.maxX], ['z', bounds.minZ, bounds.maxZ]]) {
      const at = clamp(position[axis], lo + R, hi - R);
      if (at === position[axis]) continue;
      velocity[axis] = Math.sign(at - position[axis]) * Math.abs(velocity[axis]) * M.off;
      position[axis] = at;
    }
    const side = Math.sign(position.x);
    for (let i = 0; i < 40 && !game.placement.open(position.x + side * R, clamp(position.z, bounds.minZ + 0.1, bounds.maxZ - 0.1)) && Math.abs(position.x) > R; i++) {
      position.x -= side * 0.5;
      velocity.x = -side * Math.abs(velocity.x) * M.off;
    }
  }

  /** The place where it will lie. */
  function choose() {
    settling = true;
    const place = game.placement.find(it, position);
    if (place) it.spot = place;
    // Something stands on the way to a place that is not next to it: over it, as any thing that is put down.
    if (!it.spot || Math.hypot(it.spot.x - position.x, it.spot.z - position.z) < 2 * R || !game.placement.crosses(it, position, it.spot)) return;
    Object.assign(it, { hops: true, fall: 0 });
    moving = wanted = false;
  }

  function step(dt) {
    velocity.y -= M.gravity * dt;
    if (settling && it.spot) {
      velocity.x = (it.spot.x - position.x) * M.settle;
      velocity.z = (it.spot.z - position.z) * M.settle;
    }
    position.addScaledVector(velocity, dt);
    quiet -= dt;
    if (!settling) {
      for (const other of game.interactables.list()) {
        if (other === it || other.kind === 'fixture' || other.heldBy.length || other.slot) continue;
        if (other.id === 'gotchii') meetHim(other);
        else if (dropsIn(other)) return;
        else {
          const depth = against(other);
          if (depth === null) continue;
          knock(other.id, bounceOff(depth, M.off));
          // Nothing carries it: from the top of a thing it runs off.
          if (normal.y > 0.8) velocity.addScaledVector(from.set(position.x - other.spot.x || 1, 0, position.z - other.spot.z).normalize(), 14);
        }
      }
      stayIn();
      if (!moving) return;
    }
    const floor = table() + R;
    if (position.y <= floor) {
      const speed = -velocity.y;
      position.y = floor;
      if (!landed) game.events.emit('land', { id: it.id, speed });
      else if (speed > M.still) game.events.emit('bounce', { id: it.id, on: 'table', speed });
      landed = true;
      it.falling = false;
      velocity.y = speed > M.still ? speed * M.bounce : 0;
      const flat = Math.hypot(velocity.x, velocity.z);
      if (!settling && flat > 0) {
        const left = coming ? 1 : Math.max(0, flat - M.roll * dt) / flat;
        velocity.x *= left;
        velocity.z *= left;
      }
      // On the table it turns as it goes; in the air it keeps the turn it had.
      spin.set(velocity.z / R, 0, -velocity.x / R);
    }
    const fast = spin.length();
    if (fast > 1e-4) turn.premultiply(_q.setFromAxisAngle(from.copy(spin).divideScalar(fast), fast * dt)).normalize();
  }

  function move(dt) {
    if (!moving) return false;
    // Laid down behind something: over it, as any thing.
    if (it.hops) moving = false;
    if (!moving) return false;
    time += dt;
    const steps = Math.max(1, Math.ceil(Math.max(velocity.length(), 60) * dt));
    for (let i = 0; i < steps && moving; i++) step(dt / steps);
    if (!moving) return !it.slot;
    since += dt;
    if (position.distanceTo(got) > M.wedge) {
      got.copy(position);
      since = 0;
    }
    const flat = Math.hypot(velocity.x, velocity.z);
    if (flat > 6 && resting()) game.events.emit('roll', { id: it.id, speed: flat });
    if (!settling && ((resting() && velocity.y === 0 && flat < M.slow) || since > M.patience || time > M.longest)) choose();
    if (!moving) return false;
    if (settling && it.spot && resting() && velocity.y === 0 && Math.hypot(it.spot.x - position.x, it.spot.z - position.z) < 0.03) {
      position.set(it.spot.x, table() + R, it.spot.z);
      moving = false;
      it.lying = true;
      if (wanted) game.gotchii.rollTo?.({ x: position.x, z: position.z });
      wanted = false;
    }
    return true;
  }

  /** Pressed on him, it leaves the hand: up, off him, toward the player. */
  function held() {
    moving = false;
    const him = game.interactables.get('gotchii');
    if (!him || him.heldBy.length || it.heldFor < 0.25 || game.controls.working?.(it.heldBy[0]) !== him) return;
    const { gotchii } = game;
    const touch = gotchii.contact(position, R);
    if (!touch || touch.depth < M.onHim) return;
    him.pickCenter(centre);
    normal.subVectors(position, centre).normalize();
    gotchii.hit?.({ point: touch.point, speed: 120, hard: true });
    popped = new THREE.Vector3(normal.x * M.popOut + lerp(-12, 12, rng()), M.popUp, Math.max(0.3, normal.z) * M.popOut);
    game.controls.drop(it.heldBy[0], { force: true });
  }

  return {
    thing: { casts: () => it.slot !== GAP },
    comeBack,
    actionKey: 'action.roll',
    action: rollToHim,
    release,
    move,
    held,
    lay(own) {
      moving = false;
      popped = null;
      if (own?.turn?.length === 4 && own.turn.every(Number.isFinite)) turn.fromArray(own.turn).normalize();
      else turn.copy(start);
    },
    save: () => ({ turn: turn.toArray().map((v) => +v.toFixed(3)) }),
    view: () => ({ turn }),
  };
}

export const BALL = {
  id: 'ball',
  nameKey: 'object.ball',
  category: 'play',
  home: 'floor',
  desk: { x: 7, z: 9 },
  grab: {
    hands: 'one',
    pose: { one: 'grip' },
    hold: { one: { offset: [-3.2, 4.2, -4], rotation: [0, 0, 0] } },
    depthBias: 0.6,
  },
  /** Let go at once, and thrown, when the hand moves faster than this at the press, cm/s (GrabSystem). */
  toss: 45,
  pickRadius: 4,
  rest: R,
  footprint: { half: [R, R], round: true },
  build: buildBall,
  tip: [0, 0, 0],
  tipRadius: 0,
  needs: null,
  takes: null,
  gives: null,
  /** A press on him brings it to him; what comes of it is in `behave`. */
  use: { kind: 'bounce', own: true },
  /** A wind rolls it away (§9.9). */
  light: 'rolls',
  /** It rolls under the bedroom door, and floats in the basin. */
  fits: [
    { slot: GAP, where: ['side'], at: [0, R - 0.6, 0], pick: { at: [0, 0, 0], radius: 0 } },
    { slot: 'basin.water', where: ['content'], content: true, at: [1.6, 2.6, 0.4], pick: { at: [0, 0, 0], radius: 3.4 } },
  ],
  behave,
};
