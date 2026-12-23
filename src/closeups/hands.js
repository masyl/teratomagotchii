import * as THREE from 'three';
import { CLOSEUP_LAYER } from '../render/layers.js';
import { CLOSEUP_POSES } from './poses.js';

/**
 * The hands in a close-up (ARCHITECTURE §10.2). They follow the pointer over the object; a press presses the part under it,
 * or takes hold of it and turns it. The modes, the two fingers and scripted hands work as in the room: the controls hand
 * over the same groups of hands.
 */

/** A finger waits this far from the part it points at, and a free hand from anything else, cm. */
const NEAR = 1.6;
const HOVER = 3;
/** How deep a pressing finger goes, cm, and how long it stays, s. */
const SINK = 0.4;
const STAY = 0.14;
/** A press counts when the finger is this near, cm, or after this long, s. */
const ARRIVED = 1.2;
const ARRIVE_AFTER = 0.14;
/** A pointer this near to a part means that part, cm: small things under a thick finger. */
const SLACK = { mouse: 0.4, touch: 1.8 };
/** Turning: the way of the first so many cm says whether the pointer goes around the knob or straight along. */
const DECIDE = 0.6;
/** The hand goes to and fro with what it turns, rad: as fingers that take hold again and again. */
const TWIST = 0.55;
/** A knob turned by the wheel or a key keeps the hand this long, s. */
const LINGER = 0.35;
/** Radians per px of the wheel. */
const WHEEL = 0.0035;
/** In 'both' mode the hand that does nothing waits this far aside and below, cm. */
const ASIDE = [9, 5];

const signOf = (side) => (side === 'left' ? -1 : 1);
const SIDES = ['left', 'right'];

/** `use(part, how, what)` tells the game that a part was pressed (`what`: what `press` returned) or has clicked; `close()` leaves. */
export function createCloseupHands(game, { stage, object, use, close }) {
  const { parts } = object;
  const { camera, hands } = game;
  const caster = new THREE.Raycaster();
  caster.layers.set(CLOSEUP_LAYER);
  const front = new THREE.Plane();
  const _p = new THREE.Vector3();
  const FORWARD = new THREE.Vector3(0, 0, 1);

  /** By the driver's key: { kind: 'press' | 'turn' | 'outside', part, side, … }. */
  const presses = new Map();
  /** Fingers on their way to press, or leaving: { part, side, point, t, done }. */
  const pokes = [];
  /** The keys and buttons that are down and have been answered: what is down when it opens is the touch that opened it. */
  let down = null;
  let targets = { left: null, right: null };
  /** The part the keys went to, until the pointer moves again. */
  let focus = null;
  /** The part that was turned without a press, and for how long the hand stays on it. */
  let lingering = null;
  const totals = new Map();

  /** The middle of the front of a part, world. */
  const centerOf = (part, target = new THREE.Vector3()) => {
    part.object3D.updateWorldMatrix(true, false);
    return target.setFromMatrixPosition(part.object3D.matrixWorld).setZ(target.z + (part.front ?? 0));
  };
  const onPlane = (ray, z, target = new THREE.Vector3()) => ray.intersectPlane(front.setComponents(0, 0, 1, -z), target);
  const partOf = (node) => {
    for (; node && node !== stage.root; node = node.parent) for (const part of parts) if (part.object3D === node) return part;
    return null;
  };

  /** What a ray points at: { part, point, inside }. */
  function look(ray, coarse) {
    const flat = onPlane(ray, stage.root.position.z) ?? _p.copy(stage.root.position).clone();
    const inside = Math.abs(flat.x) <= stage.half[0] + 1 && Math.abs(flat.y) <= stage.half[1] + 1;
    caster.ray.copy(ray);
    const hit = caster.intersectObject(stage.root, true)[0];
    let part = hit ? partOf(hit.object) : null;
    if (!part && inside) {
      let least = coarse ? SLACK.touch : SLACK.mouse;
      for (const one of parts) {
        const center = centerOf(one);
        const at = onPlane(ray, center.z);
        const off = at ? at.distanceTo(center) - one.radius : Infinity;
        if (off < least) [part, least] = [one, off];
      }
    }
    return { part, point: hit?.point.clone() ?? flat.clone(), inside };
  }

  function turn(part, angle) {
    const moved = part.turn(angle) || 0;
    if (!moved) return;
    const before = totals.get(part) ?? 0;
    totals.set(part, before + moved);
    if (Math.floor(before / part.detent) !== Math.floor((before + moved) / part.detent)) use(part, 'tick');
  }

  const nearer = (sides, point) => {
    const far = (side) => hands[side].wrist.distanceTo(point) - (targets[side] ? 3 : 0);
    return [...sides].sort((a, b) => far(a) - far(b))[0];
  };

  // ── Presses ────────────────────────────────────────────────────────────────────────────────

  function begin({ key, sides, intent }, { part, point, inside }, ray) {
    if (!part) return void presses.set(key, { kind: inside ? 'nothing' : 'outside' });
    const side = nearer(sides, point);
    if (part.turn) presses.set(key, { kind: 'turn', part, side, from: null, way: 0, around: 0, mode: null, ray: ray.clone(), coarse: intent.coarse });
    else {
      presses.set(key, { kind: 'press', part, side });
      pokes.push({ part, side, point: point.clone(), t: 0, done: false });
    }
  }

  /** The knob follows the pointer: around its middle, or as if it was rolled by a straight move to the right or up. */
  function follow(press, ray) {
    const center = centerOf(press.part);
    const at = onPlane(ray, center.z);
    if (!at) return;
    at.sub(center).setZ(0);
    const { from } = press;
    press.from = at;
    if (!from || from.equals(at)) return;
    const [dx, dy] = [at.x - from.x, at.y - from.y];
    const { radius } = press.part;
    const r = Math.max(at.length(), radius * 0.4);
    const angular = (from.y * at.x - from.x * at.y) / (r * r); // + clockwise
    const straight = (dx + dy) / radius;
    if (!press.mode) {
      press.way += Math.hypot(dx, dy);
      press.around += Math.abs(from.y * at.x - from.x * at.y) / Math.max(from.length(), 0.1);
      press.owed = [(press.owed?.[0] ?? 0) + angular, (press.owed?.[1] ?? 0) + straight];
      if (press.way < DECIDE) return;
      press.mode = press.around > press.way * 0.7 && at.length() > radius * 0.45 ? 'around' : 'straight';
      return turn(press.part, press.owed[press.mode === 'around' ? 0 : 1]);
    }
    turn(press.part, press.mode === 'around' ? angular : straight);
  }

  function end(key, press, spot) {
    presses.delete(key);
    if (press.kind === 'outside' && spot && !spot.inside && !spot.part) close();
    if (press.kind === 'turn') press.part.release?.();
  }

  // ── Where the hands go ─────────────────────────────────────────────────────────────────────

  const facings = { left: [0, 0, 0], right: [0, 0, 0] };
  function set(side, point, pose, { roll = 0, grasp = 0.06 } = {}) {
    const [pitch, yaw, z] = CLOSEUP_POSES[pose].root;
    const facing = facings[side];
    facing[0] = pitch;
    facing[1] = yaw;
    facing[2] = z + THREE.MathUtils.radToDeg(roll) * signOf(side);
    hands[side].aim(point);
    hands[side].setPose(CLOSEUP_POSES[pose]);
    hands[side].setFacing(facing);
    hands[side].setGrasp(grasp);
  }

  function hold(side, part) {
    const angle = totals.get(part) ?? 0;
    // Back again, the fingers are a little open: they slip around for the next bit.
    set(side, centerOf(part), 'turn', { roll: -TWIST * Math.sin(angle), grasp: Math.cos(angle) > 0 ? (part.grasp ?? 0.3) : (part.grasp ?? 0.3) * 0.6 });
  }

  function hover(side, { part, point }, ray) {
    if (part?.turn) return set(side, centerOf(part).addScaledVector(FORWARD, NEAR), 'turn', { grasp: (part.grasp ?? 0.3) * 0.4 });
    set(side, point.clone().addScaledVector(ray.direction, part ? -NEAR : -HOVER), part ? 'press' : 'idle');
  }

  function rest(side) {
    const [w, h] = stage.half;
    set(side, new THREE.Vector3(signOf(side) * w * 0.72, -h + 1.5, 4).add(stage.root.position), 'rest', { grasp: 0.25 });
  }

  return {
    centerOf,
    /** What each hand would act on, or acts on. */
    get targets() {
      return targets;
    },
    get focus() {
      return focus;
    },
    /** Whatever holds a part lets go of it. */
    leave() {
      for (const press of presses.values()) if (press.kind === 'turn') press.part.release?.();
      presses.clear();
    },

    /** Go so many parts on in the order they are listed in, by the keys; at first to where the object says to start. */
    step(way) {
      const now = focus ?? targets.right ?? targets.left;
      const i = parts.indexOf(now);
      focus = parts[i < 0 ? (object.start?.() ?? (way > 0 ? 0 : parts.length - 1)) : (i + way + parts.length) % parts.length];
    },
    /** The pointer takes over again. */
    unfocus: () => void (focus = null),
    /** Turn the part that a hand is on, rad, + clockwise; without a press. → whether there is one */
    nudge(angle) {
      const part = [focus, targets.right, targets.left].find((one) => one?.turn);
      if (!part) return false;
      turn(part, angle); // (without its `release`: a small step has to be able to leave a place)
      lingering = { part, t: LINGER };
      return true;
    },
    wheel: (deltaY) => WHEEL * -deltaY,
    /** The action key: press the part a hand is on, or do what a press means for one that turns. */
    act() {
      const part = focus ?? targets.right ?? targets.left;
      if (!part) return;
      if (part.turn) return void part.act?.();
      const side = SIDES.find((one) => targets[one] === part) ?? 'right';
      if (!pokes.some((poke) => poke.part === part && !poke.done)) pokes.push({ part, side, point: centerOf(part), t: 0, done: false });
    },

    /**
     * One frame. `groups`: the driven hands, together when the same pointer drives them, { key, keys, sides, intent }.
     * `ready`: false while the panel still moves; then nothing can be pressed. → { left, right }: what each acts on
     */
    drive(dt, groups, ready) {
      const now = { left: null, right: null };
      const pressed = new Set();
      down ??= new Set(groups.flatMap(({ intent, keys }) => (intent.press ? keys : [])));
      const driven = new Set();
      if (lingering && (lingering.t -= dt) <= 0) lingering = null;
      groups.forEach((group, i) => {
        const { intent, key, keys, sides } = group;
        const ray = intent.ray ?? game.pointer.ray(0, 0);
        if (intent.point) ray.direction.subVectors(Array.isArray(intent.point) ? _p.fromArray(intent.point) : intent.point, ray.origin).normalize();
        let spot = look(ray, intent.coarse);
        const press = presses.get(key);
        // A press while the panel still comes up waits until it is there.
        if (intent.press) for (const id of keys) if (ready || down.has(id)) pressed.add(id);
        if (press && !intent.press) end(key, press, spot);
        else if (press?.kind === 'turn') follow(press, ray);
        else if (intent.press && ready && !press && !keys.some((id) => down.has(id))) {
          focus = null;
          begin(group, spot, ray);
        }
        const going = presses.get(key);
        const kept = going?.part ?? (i === 0 && focus) ?? null;
        if (kept) spot = { part: kept, point: kept.turn ? centerOf(kept) : focus === kept ? centerOf(kept) : spot.point, inside: true };

        const lead = going?.side && sides.includes(going.side) ? going.side : sides.length > 1 ? nearer(sides, spot.point) : sides[0];
        for (const side of sides) {
          driven.add(side);
          if (side !== lead) {
            const [aside, below] = ASIDE;
            const point = spot.point.clone().setZ(stage.root.position.z + HOVER);
            point.x += signOf(side) * aside * intent.spread;
            point.y = Math.max(point.y - below, stage.root.position.y - stage.half[1] - 2);
            set(side, point, 'idle');
            continue;
          }
          now[side] = spot.part;
          if ((going?.kind === 'turn' && going.part === spot.part) || (lingering && lingering.part === spot.part)) hold(side, spot.part);
          else hover(side, spot, ray);
        }
      });
      for (const [key, press] of [...presses]) if (!groups.some((group) => group.key === key)) end(key, press, null);
      for (const side of SIDES) if (!driven.has(side)) rest(side);

      for (const poke of [...pokes]) {
        poke.t += dt;
        const goal = poke.point.clone().setZ(poke.point.z - SINK);
        set(poke.side, goal, 'press', { grasp: 0 });
        now[poke.side] = poke.part;
        const there = hands[poke.side].markerWorld('index_tip', _p).distanceTo(goal) < ARRIVED;
        if (!poke.done && (there || poke.t > ARRIVE_AFTER)) {
          poke.done = true;
          poke.t = 0;
          use(poke.part, 'press', poke.part.press(poke.side));
        }
        if (poke.done && poke.t > STAY && ![...presses.values()].some((press) => press.part === poke.part)) pokes.splice(pokes.indexOf(poke), 1);
      }
      down = pressed;
      targets = now;
      return targets;
    },
  };
}
