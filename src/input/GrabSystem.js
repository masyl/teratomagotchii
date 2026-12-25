import * as THREE from 'three';
import { clamp, lerp } from '../util/math.js';
import { GAME_POSES } from './gamePoses.js';
import { SIDES, grabReason } from './modes.js';

/**
 * From intents to hands (ARCHITECTURE §7.4): the verb table, the grab rules, and each hand's aim,
 * pose and facing. The hands of one driver (the same pointer) form a group and act together.
 *
 * Gotchii can be both touched and taken in two hands. One rule tells them apart: with one hand, a
 * press always touches; with both hands free and driven together, a tap lifts and a longer or moving
 * press touches with both.
 */

/** A thing in the hand is carried this far above the table, cm. */
const CARRY = 6;
/** The palm of a carrying hand stays this high, cm: its wrist hangs lower and would sink in the table. */
const PALM_ABOVE = 7;
/** Room around a thing between two open palms, cm. */
const CLEARANCE = 2.5;
/** A press that moved this far on the skin strokes, cm; one still for this long presses, s. */
const STROKE_AFTER = 1.5;
const PRESS_AFTER = 0.35;
/** A finger's tap that puts down: shorter than, moved less than. */
const TAP_TIME = 0.3;
const TAP_MOVE = 2;
/** A hand takes or puts down on arrival, or after this long, s. */
const ARRIVE_AFTER = 0.15;
const ARRIVED = 2;
/** Over a slot the hand lets go this far above where the thing will lie, cm. */
const ABOVE_SLOT = 2;
/** While it only points at one, it waits this far to the hand's own side, above and before it, so that neither the thing nor the arm covers the hint, cm. */
const BEFORE_SLOT = [7, 3, 9];
/** Longest way to a free place that is not under the pointer, s, and how near counts as over it, cm. */
const GUIDE_TIME = 0.45;
const GUIDED = 1;
/** A hand that refuses shakes: for this long, s, this far, cm, this fast, rad/s. */
const SHAKE = { time: 0.45, reach: 1.6, speed: 40 };
/** How near across the table the other hand is when a resting one makes room for it, from … to fully, and how far behind its fingers that is, cm. */
const ROOM = { far: 22, near: 13, behind: 28 };
/** A poking finger stays on the skin this long, s. */
const POKE_TIME = 0.14;
/** However short the click, a tool stays on what it works on until this long after it began, s. */
const USE_TIME = 0.12;
/** A dip from the other end of the table takes no longer, s. */
const DIP_TIME = 0.6;
/** How deep each contact goes, cm. */
const SINK = { poke: 0.8, stroke: 0.4, press: 1.6, tool: 0.6, near: 0.2 };
/** How fast the tip of a tool follows the pointer over him from near, 1/s: a hand follows at 16. */
const STEADY = 30;
const PALM_DOWN = GAME_POSES.flat.root[0];

/** Fingers level over the table, rising toward the wall: the wrist never sinks in the wood. Pitch at y = 0 and at HIGH. */
const PITCH = [-98, -60];
const HIGH = 15;

const signOf = (side) => (side === 'left' ? -1 : 1);
/** Whether the tool of `hold` takes something from `it` (ARCHITECTURE §9.2: the sponge from the basin). */
const dipsIn = (hold, it) => hold.it.def?.takes?.from === it.id;
/** Part of the scene, like the lamp: a free hand touches it, and no tool has a use there. */
const isFixture = (it) => it.kind === 'fixture';
/** A pen in the hand, on a thing that can be drawn on. */
const drawsOn = (hold, it) => !!(it.drawable && hold.it.def?.use?.draws);
/** Whether the thing of `hold` does something to `it` when it is brought into contact. */
/** The scissors, on what can be cut. */
const cutsUp = (hold, it) => !!(it.cuttable && hold.it.def?.use?.cuts);
const worksOn = (hold, it) => dipsIn(hold, it) || drawsOn(hold, it) || cutsUp(hold, it) || !!(it.touch && hold.it.def?.use);

export class GrabSystem {
  constructor(game, { modes, holds, aim }) {
    Object.assign(this, { game, modes, holds, aim });
    /** Pointers that were down last frame. */
    this.down = new Set();
    /** Presses in progress, by the driver's key. */
    this.presses = new Map();
    /** Hands busy with a short move of their own: take, place, poke, use. */
    this.tasks = [];
    this.hovered = { left: null, right: null };
    /** What each hand would act on if the button went down now, or is acting on (ARCHITECTURE §7.4). */
    this.targets = { left: null, right: null };
    /** Where what each hand holds would go if it were put down now: { it, x, z, yaw } or null. */
    this.landings = { left: null, right: null };
    /** What each driven hand points at. */
    this.spots = { left: null, right: null };
    /** Where a bare hand is pressed on the table in this frame, or null. */
    this.onTable = { left: null, right: null };
    this.shakes = { left: 0, right: 0 };
    /** A hand that plays a part (`play`): its joints are let go when it does something else. */
    this.signs = { left: false, right: false };
    this.wander = 0;
    /** How much higher than aimed a hand is kept, cm (separation.js, §7.5). */
    this.lift = () => 0;
    this.facings = { left: [0, 0, 0], right: [0, 0, 0] };
  }

  // ── The frame ──────────────────────────────────────────────────────────────────────────────

  update(dt, intents, kinds) {
    this.dt = dt;
    this.wander += dt;
    this.intents = intents;
    this.kinds = kinds;
    this.hovering = { left: null, right: null };
    /** The thing a new press would make each hand act on. */
    this.decided = { left: null, right: null };
    this.landings = { left: null, right: null };
    this.spots = { left: null, right: null };
    this.onTable = { left: null, right: null };
    // Near him the hand with the tool works alone, or one empty hand (ARCHITECTURE §10.7).
    const alone = this.holds.all().length ? null : intents.right.active ? 'right' : 'left';
    if (this.game.near?.on) for (const side of SIDES) if (!this.holds.of(side) && side !== alone && !intents[side].part) intents[side] = { ...intents[side], active: false };
    const groups = this.groups();
    this.handOver(groups);
    this.runTasks(dt);

    const down = new Set();
    this.driven = new Set();
    for (const group of groups) {
      if (group.intent.press) for (const id of group.keys) down.add(id);
      this.drive(group);
    }
    for (const [key, press] of this.presses) if (!press.seen) this.presses.delete(key);
    for (const press of this.presses.values()) press.seen = false;
    this.down = down;

    for (const side of SIDES) {
      if (intents[side].action) this.act(this.holds.of(side));
      if (!intents[side].active && !this.busy(side)) this.rest(side);
      this.hover(side, this.hovering[side]);
      this.targets[side] = this.targetOf(side);
      this.shake(side, dt);
    }
  }

  /** A close-up drives the hands: nothing goes on here, and a button that is down when it closes is no new press. */
  stand(intents, kinds) {
    Object.assign(this, { dt: 0, intents, kinds, tasks: [] });
    this.presses.clear();
    this.down = new Set(this.groups().filter(({ intent }) => intent.press).flatMap(({ keys }) => keys));
    for (const side of SIDES) {
      this.targets[side] = this.landings[side] = this.spots[side] = this.onTable[side] = null;
      this.shakes[side] = 0;
      this.shake(side, 0);
      this.hover(side, null);
    }
  }

  /** The hand that refuses says so. */
  shake(side, dt) {
    const left = (this.shakes[side] = Math.max(0, this.shakes[side] - dt));
    this.game.hands[side].offset.set(left && SHAKE.reach * (left / SHAKE.time) * Math.sin((SHAKE.time - left) * SHAKE.speed), 0, 0);
  }

  refuse(it, sides, why) {
    for (const side of sides) this.shakes[side] = SHAKE.time;
    this.game.events.emit('refuse', { id: it.id, side: sides[0], why });
  }

  /** What `side` is busy with, else what its press works on, else what a new press would. */
  targetOf(side) {
    const task = this.tasks.find(({ sides }) => sides.includes(side));
    if (task) return task.it ?? null;
    for (const { it, sides, hands } of this.presses.values()) if (hands?.includes(side) && sides.includes(side)) return it;
    return this.decided[side];
  }

  /** What the tool in `side` is pressed on now, a short click's last moment included, or null. */
  workOf(side) {
    for (const { kind, it, hands } of this.presses.values()) if (kind === 'tool' && hands.includes(side)) return it;
    return this.tasks.find((task) => task.kind === 'use' && task.sides.includes(side))?.it ?? null;
  }

  /** Where on it: what is under the pointer there, or null. */
  workAt(side) {
    const it = this.workOf(side);
    const spot = this.tasks.find((task) => task.kind === 'use' && task.sides.includes(side))?.spot ?? this.spots[side];
    return it && spot?.it === it ? spot.point : null;
  }

  /** Active hands, together when the same pointer drives them. */
  groups() {
    const groups = [];
    for (const side of SIDES) {
      const intent = this.intents[side];
      if (!intent.active) continue;
      const keys = intent.pointers ?? [`${this.kinds[side]}:${side}`];
      const same = groups.find((g) => g.key === keys[0]);
      if (same) same.sides.push(side);
      else groups.push({ key: keys[0], keys, sides: [side], intent });
    }
    return groups;
  }

  /** Something held in two hands that one could hold stays with the hand still driven. */
  handOver(groups) {
    const hold = this.holds.of('left');
    if (!this.holds.pair() || hold.it.grab.hands !== 'either' || this.busy('left')) return;
    const active = SIDES.filter((side) => this.intents[side].active);
    if (active.length === 1) this.narrow(hold, active[0]);
    else if (groups.length === 2 && this.kinds.left !== this.kinds.right) this.narrow(hold, active.find((side) => this.kinds[side] === 'player') ?? active[0]);
  }

  narrow(hold, side) {
    this.holds.narrow(hold, side);
    if (!hold.it.grab.forceMode) this.modes.force(null, grabReason(hold.it));
    this.game.events.emit('grab', { id: hold.it.id, sides: [side] });
  }

  drive(group) {
    const { intent, key, keys, sides } = group;
    if (intent.part) {
      // A script that plays a part with its hand, whatever it holds: where, and how it stands.
      const [side] = sides;
      const { pose, facing, joints } = intent.part;
      this.set(side, intent.point, pose, { facing });
      this.game.hands[side].setJoints(joints);
      this.signs[side] = true;
      return;
    }
    if (intent.on) {
      // A script that says what its hand works on: it goes there, and looks at nothing else.
      const [side] = sides;
      this.decided[side] = intent.on;
      this.set(side, intent.point, 'reach', { facing: this.level(side, 'reach', intent.point.y), grasp: 0.35 });
      return;
    }
    // A bowl in the other hand can still be dipped in.
    const spot = this.aim.resolve(intent, (it) => sides.some((side) => {
      const hold = this.holds.of(side);
      return hold && dipsIn(hold, it) && !it.heldBy.some((s) => sides.includes(s));
    }), sides);
    for (const side of sides) this.spots[side] = spot;
    const pressed = intent.press && !keys.some((id) => this.down.has(id));
    if (spot && this.play(group, spot, pressed)) return;
    const plan = this.decide(group, spot);
    for (const side of plan.hands) this.decided[side] = plan.it;
    for (const { hold, spot: place } of plan.places ?? []) if (place) for (const side of hold.sides) this.landings[side] = { it: hold.it, ...place };
    const finger = plan.kind === 'touch' && isFixture(plan.it) ? plan.hands[0] : null;
    if (finger) this.hovering[finger] = plan.it; // it keeps the turn while the pointer stays there

    if (pressed) this.press(group, spot, plan);
    const press = this.presses.get(key);
    if (press) {
      press.seen = intent.press;
      press.sides = press.sides.filter((side) => sides.includes(side));
      if (intent.press) this.continuePress(press, spot);
      else this.endPress(press, spot);
    }
    if (!spot) return; // nowhere to go: the hands keep their aim

    const held = this.holds.pair() ? this.holds.of('left') : null;
    if (held) {
      if (this.driven.has(held)) return;
      this.driven.add(held);
      held.goal = intent.spread;
      if (!this.busy('left')) this.carryPair(held, spot, intent.press ? this.presses.get(key) : null);
      return;
    }
    this.moveHands(group, spot, intent.press ? this.presses.get(key) : null, plan.takers, finger);
  }

  /** A thing may ask a free hand to play at this place (`plays`, ARCHITECTURE §8): then it does that and nothing else. */
  play({ key, sides, intent }, spot, pressed) {
    const [side] = sides;
    if (sides.length !== 1 || this.holds.of(side) || this.busy(side) || this.presses.has(key)) return false;
    for (const it of this.game.interactables.list()) {
      const part = it.plays?.({ side, spot, pressed, down: intent.press, dt: this.dt });
      if (!part) continue;
      this.set(side, part.point, part.pose);
      this.game.hands[side].setJoints(part.joints);
      this.signs[side] = true;
      return true;
    }
    return false;
  }

  // ── Presses ────────────────────────────────────────────────────────────────────────────────

  /**
   * What a press of `group` at `spot` does. The one place that says so: `press` carries it out, the
   * reaching hands and the outline show it.
   *   kind    'place' | 'full' (no room for what is held) | 'tool' | 'touch' | 'take' | 'refuse' | null (nothing)
   *   hands   the sides that would act on `it`; none when the press does nothing to it
   *   takers  the sides that would pick it up, or null
   *   places  for 'place' and 'full': where each held thing goes, [{ hold, point, spot }] (`spot` null: no room)
   */
  decide({ sides }, spot) {
    const it = spot?.it ?? null;
    const pair = this.holds.pair() ? this.holds.of('left') : null;
    const holding = pair ? [pair] : this.holds.all().filter((hold) => hold.sides.some((side) => sides.includes(side)));
    const free = sides.filter((side) => !this.holds.of(side));
    const plan = (kind, more) => ({ kind, it, holding, free, hands: [], takers: null, ...more });

    /** Put down everything held, near the pointer; what lies there already is in nobody's way. */
    const down = () => {
      const places = this.placesFor(holding, spot);
      return plan(places.every((place) => place.spot !== null) ? 'place' : 'full', { places });
    };

    if (this.game.near?.on && (!it || holding.some((hold) => !worksOn(hold, it)))) return plan(null); // beside him nothing is put down
    // A tool that is made for one job (`passing`, ARCHITECTURE §9.12) is laid down nowhere; the hand that takes another thing puts it away.
    const passes = holding.length === 1 && !!holding[0].it.passing;
    if (passes && !it) return plan(null);
    if (passes && !free.length && it.grab && !it.touch && !isFixture(it) && !worksOn(holding[0], it)) {
      const takers = this.takers(it, [...holding[0].sides], [...holding[0].sides], spot.point);
      return takers ? plan('take', { hands: takers, takers }) : plan('refuse', { free: sides });
    }

    // A slot of the thing it is on or near takes it, unless a press still does something there (ARCHITECTURE §8.2).
    if (this.seatFor(holding, spot)) return down();
    if (!it) return holding.length ? down() : plan(null);
    if (isFixture(it)) {
      if (!it.touch) return plan(null);
      // A tool that it takes (`touch.uses`), alone in the hand, works on it; where a finger does something, only with no hand free.
      if ((!free.length || !(it.touch.poke || it.touch.trace)) && holding.length === 1 && it.touch.uses?.includes(holding[0].it.def?.use?.kind)) return plan('tool', { hands: [...holding[0].sides] });
      // One finger does it: the nearer free hand's. With none free, nothing happens and nothing is dropped.
      return free.length ? plan('touch', { hands: [this.nearer(free, spot.point, it)] }) : plan(null);
    }
    if (pair) return pair.it.def?.use && it.touch ? plan('tool', { hands: [...SIDES] }) : down();
    // A tool in the hand works on Gotchii, or dips in the thing it takes from; it takes nothing then.
    const useful = holding.some((hold) => worksOn(hold, it));
    if (!free.length && !useful) return down();
    if (!free.length || (holding.length && (it.touch || useful))) {
      // With a thing in each hand, one stays on each side of the pointer: neither comes into contact.
      const [hold, other] = holding;
      return plan('tool', { hands: !other && worksOn(hold, it) ? [...hold.sides] : [] });
    }
    if (it.touch) {
      const lifts = free.length === 2 && !!it.grab;
      return plan('touch', { hands: free, lifts, takers: lifts ? this.takers(it, free, sides, spot.point) : null });
    }
    if (!it.grab) return plan(null);
    const takers = this.takers(it, free, sides, spot.point);
    return takers ? plan('take', { hands: takers, takers }) : plan('refuse');
  }

  /** What a press there would do with these hands, and nothing else: the plan of `decide`. */
  foresee(ray, sides) {
    const dips = (it) => sides.some((side) => this.holds.of(side) && dipsIn(this.holds.of(side), it) && !it.heldBy.some((s) => sides.includes(s)));
    return this.decide({ sides }, this.aim.resolve({ ray }, dips, sides));
  }

  /** Whether a hand is in the middle of something. */
  get isBusy() {
    return this.tasks.length > 0 || this.presses.size > 0;
  }

  /** A new press of `group` at `spot`: carry out the plan. */
  press({ key, sides, intent }, spot, { kind, it, holding, free, hands, takers, lifts, places }) {
    const start = (kind, more) => this.presses.set(key, { key, kind, t: 0, start: spot?.point.clone(), seen: true, sides, it, hands, ...more });
    if (sides.some((side) => this.busy(side))) return;
    if (kind === 'place') {
      if (this.toss(holding)) return;
      if (intent.coarse) start('tap', { it: null });
      else this.place(places, spot);
    } else if (kind === 'full') {
      for (const { hold } of places.filter((place) => !place.spot)) this.refuse(hold.it, hold.sides, 'full');
    } else if (kind === 'tool') start('tool', { holding });
    else if (kind === 'touch') start('touch', { sides: [...hands], lifts, verb: null, points: {} });
    else if (kind === 'take') {
      for (const hold of holding) if (hold.it.passing) this.release(hold, { force: true });
      this.take(it, takers);
    }
    else if (kind === 'refuse') this.refuse(it, free, 'busy');
  }

  continuePress(press, spot) {
    press.t += this.dt;
    if (press.start && spot) press.moved = Math.max(press.moved ?? 0, press.start.distanceTo(spot.point));
    if (press.kind !== 'touch' || !press.sides.length || !spot) return;
    this.touch(press, spot);
  }

  endPress(press, spot) {
    this.presses.delete(press.key);
    const { it, kind, sides } = press;
    if (kind === 'tap' && this.toss(this.holds.all().filter((hold) => hold.sides.some((side) => sides.includes(side))))) return;
    if (kind === 'tap' && press.t < TAP_TIME && (press.moved ?? 0) < TAP_MOVE) this.putDown(press.sides, spot);
    if (kind === 'tool' && spot && sides.length) {
      const [hold, other] = press.holding;
      const isShort = press.t < USE_TIME || (press.t < DIP_TIME && spot.it === it && !!hold && dipsIn(hold, it) && !hold.it.dipped);
      if (hold && !other && isShort) this.tasks.push({ kind: 'use', it, hold, sides: [...hold.sides], t: press.t, spot, press });
    }
    if (kind !== 'touch' || press.verb || !sides.length) return;
    if (press.lifts && sides.length === 2) this.take(it, this.takers(it, sides, sides, spot?.point ?? it.pickCenter(new THREE.Vector3())));
    else if (it.touch.poke) {
      const side = this.nearer(sides, spot?.point ?? press.start);
      const contact = press.points[side] ?? this.contact(it, spot?.ray ?? this.aim.rayTo(press.start));
      if (!contact) return;
      it.onPoke?.({ side, point: contact.point.clone() });
      this.emitTouch(it, 'poke', side);
      this.tasks.push({ kind: 'poke', it, sides: [side], t: 0, contact });
    }
  }

  /** One frame of a hand, or two, on the skin. */
  touch(press, spot) {
    const { it, sides, points } = press;
    const base = this.aim.surface(it, spot.ray);
    if (!base) return;
    for (const side of sides) {
      const shift = sides.length === 2 ? signOf(side) * it.pickRadius * 0.6 : 0;
      const goal = this.contact(it, shift ? this.aim.rayTo(base.clone().setX(base.x + shift)) : spot.ray);
      if (!goal) continue;
      const now = (points[side] ??= { point: goal.point.clone(), from: goal.point.clone(), delta: new THREE.Vector3(), normal: goal.normal });
      // The point trails the pointer exactly as the hand does.
      const before = now.point.clone();
      now.point.lerp(goal.point, 1 - Math.exp(-this.game.config.hand.follow * this.dt));
      now.delta.subVectors(now.point, before);
      now.normal = goal.normal;
      now.goal = goal.point;
    }
    const reached = sides.map((side) => points[side]).filter(Boolean);
    // Across the line of sight: a finger that is still goes on into soft skin, and that is no stroke.
    const moved = Math.max(0, ...reached.map((p) => new THREE.Vector3().subVectors(p.point, p.from).projectOnPlane(spot.ray.direction).length()));
    let verb = press.verb;
    if (it.touch.trace && reached.length) verb = 'trace';
    else if (moved > STROKE_AFTER && it.touch.stroke) verb = 'stroke';
    else if (!verb && press.t > PRESS_AFTER && it.touch.press) verb = 'press';
    if (verb !== press.verb) {
      press.verb = verb;
      for (const side of sides) this.emitTouch(it, verb, side);
    }
    if (!verb || this.dt === 0) return;
    for (const side of sides) {
      const p = points[side];
      if (!p) continue;
      if (verb === 'press') it.onPress?.({ side, point: p.point.clone(), dt: this.dt });
      else it.onStroke?.({ side, point: p.point.clone(), delta: p.delta.clone(), speed: p.delta.length() / this.dt, dt: this.dt });
    }
  }

  emitTouch(it, verb, side) {
    this.game.events.emit('touch', { id: it.id, verb, side });
  }

  /** Where `ray` lands on `it`: { point, normal } (normal: away from its middle). */
  contact(it, ray) {
    const point = this.aim.surface(it, ray);
    return point && { point, normal: point.clone().sub(it.pickCenter(new THREE.Vector3())).normalize() };
  }

  // ── Taking and putting down ────────────────────────────────────────────────────────────────

  busy(side) {
    return this.tasks.some((task) => task.sides.includes(side));
  }

  /** The hands that would take `it` for a group with these free hands, or null when one is not free. */
  takers(it, free, sides, point) {
    const { hands } = it.grab;
    if (hands === 'one' || (hands === 'either' && free.length < 2)) return [this.nearer(free, point, it)];
    const other = SIDES.find((side) => !free.includes(side));
    if (!other) return [...SIDES];
    // The hand that does not press must be free too, and not up to something of its own.
    const theirs = !sides.includes(other) && this.intents[other].active && this.kinds[other] !== this.kinds[free[0]];
    return this.holds.of(other) || this.busy(other) || theirs ? null : [...SIDES];
  }

  /** The closest of `sides` to `point`; a hand already over `it` keeps the turn. */
  nearer(sides, point, it = null) {
    const far = (side) => this.game.hands[side].wrist.distanceTo(point) - (it && this.hovered[side] === it ? 3 : 0);
    return [...sides].sort((a, b) => far(a) - far(b))[0];
  }

  take(it, sides) {
    this.tasks.push({ kind: 'take', it, sides, t: 0 });
  }

  /** The place of the one held thing in relation to what `spot` is on or near, or null. Two things at once go side by side. */
  seatFor(holding, spot, options) {
    return holding.length === 1 && spot ? this.game.slots.find(holding[0].it, spot, options) : null;
  }

  /** The slot it was taken out of, for when the table has no room left for it: it can always go back where it was. */
  wayBack({ it, from }) {
    const { slots } = this.game;
    if (!from || !slots.open(it, from)) return null;
    const { x, y, z } = new THREE.Vector3().setFromMatrixPosition(slots.matrix(it, from));
    return { slot: from, x, y, z, yaw: 0 };
  }

  /** Where each of `holding` goes when it is put down at `spot`: a slot, else the nearest free place, or null when there is no room. */
  placesFor(holding, spot) {
    const { placement } = this.game;
    const seat = this.seatFor(holding, spot);
    if (seat) return [{ hold: holding[0], point: spot.point.clone(), spot: seat }];
    const also = [];
    return holding.map((hold) => {
      const { it } = hold;
      const point = spot.point.clone();
      point.x += holding.length === 2 ? (signOf(hold.sides[0]) * this.game.config.hand.gap) / 2 : 0;
      if (!it.footprint) return { hold, point }; // not a thing of the grid
      const place = placement.find(it, { x: point.x, z: point.z, yaw: it.restYaw?.() ?? 0 }, { also, reach: true }) ?? this.wayBack(hold);
      if (place && !place.slot) also.push({ it, spot: place });
      return { hold, point, spot: place };
    });
  }

  /** One thing that can be thrown (`def.toss`), in a hand that moves that fast across the table, is let go where it is. → whether */
  toss([hold, other]) {
    const { velocity } = hold ? this.game.hands[hold.sides[0]] : {};
    if (!hold?.it.def?.toss || other || Math.hypot(velocity.x, velocity.z) < hold.it.def.toss) return false;
    return this.release(hold, { force: true, tossed: true });
  }

  /** Lower what is held over its place and let go there. */
  place(places, { ray }) {
    for (const { hold, point, spot } of places) {
      const height = spot?.slot ? spot.y + ABOVE_SLOT : hold.it.pickRadius * 0.5;
      const over = spot ? new THREE.Vector3(spot.x, height, spot.z) : this.aim.lifted(point, ray, height);
      this.tasks.push({ kind: 'place', hold, sides: [...hold.sides], t: 0, point: over, spot });
    }
  }

  /** A finger's tap ends: what these hands hold goes down where it was. */
  putDown(sides, spot) {
    const holding = this.holds.all().filter((hold) => hold.sides.some((side) => sides.includes(side)));
    if (!spot || !holding.length) return;
    const places = this.placesFor(holding, spot);
    const full = places.filter((place) => place.spot === null);
    if (full.length) for (const { hold } of full) this.refuse(hold.it, hold.sides, 'full');
    else this.place(places, spot);
  }

  runTasks(dt) {
    for (const task of [...this.tasks]) {
      task.t += dt;
      const done = this[`${task.kind}Task`](task);
      if (done) this.tasks.splice(this.tasks.indexOf(task), 1);
    }
  }

  takeTask({ it, sides, t }) {
    if (it.heldBy.length || sides.some((side) => this.holds.of(side))) return true;
    const center = it.pickCenter(new THREE.Vector3());
    let far = 0;
    for (const side of sides) {
      const goal = center.clone();
      if (sides.length === 2) goal.x += (signOf(side) * (it.grab.width ?? it.pickRadius * 2)) / 2;
      if (sides.length === 2) this.set(side, goal, 'cup');
      else this.set(side, goal, 'reach', { facing: this.level(side, 'reach', goal.y) });
      this.hovering[side] = it;
      far = Math.max(far, this.game.hands[side].markerWorld(sides.length === 2 ? 'palm_center' : 'pinch', new THREE.Vector3()).distanceTo(goal));
    }
    if (far > ARRIVED && t < ARRIVE_AFTER) return false;
    for (const side of sides) this.hover(side, null);
    // The game may not have it: then the hand does not close (src/views/three/props.js).
    if (this.game.props?.mayTake(it, sides) === false) this.refuse(it, sides, 'told');
    else this.grab(it, sides);
    return true;
  }

  placeTask({ hold, sides, t, point, spot }) {
    if (!this.holds.all().includes(hold)) return true;
    const { position } = hold.it.object3D;
    if (spot?.slot) {
      if (!this.game.slots.open(hold.it, spot.slot)) {
        this.release(hold); // taken or shut meanwhile
        return true;
      }
      point.setFromMatrixPosition(this.game.slots.matrix(hold.it, spot.slot)).y += ABOVE_SLOT; // it may move, in the other hand
    }
    const goal = point.clone();
    const beside = Math.hypot(position.x - point.x, position.z - point.z);
    if (spot && beside > GUIDED * 3) goal.y = Math.max(goal.y, position.y); // across first, then down
    if (sides.length === 2) this.aimPair(hold, goal);
    else this.aimHeld(hold, goal, false);
    const above = position.y - point.y - this.lift(sides[0]);
    if (spot ? (beside > GUIDED || above > ARRIVED) && t < GUIDE_TIME : Math.hypot(beside, above) > ARRIVED && t < ARRIVE_AFTER) return false;
    this.release(hold, { spot, force: true });
    return true;
  }

  /** The rest of a click that was too short for the tool to arrive. */
  useTask({ hold, t, spot, press }) {
    if (!this.holds.all().includes(hold)) return true;
    if (hold.sides.length === 2) this.carryPair(hold, spot, press);
    else this.moveTool(hold, spot, 0, press);
    // A dip from afar is one all the same: the hand goes all the way into the bowl.
    if (press.it && dipsIn(hold, press.it) && !hold.it.dipped) return t > DIP_TIME;
    return t > USE_TIME;
  }

  pokeTask({ sides: [side], t, contact }) {
    this.land(side, contact, 'poke');
    return t > POKE_TIME;
  }

  grab(it, sides) {
    const hold = this.holds.take(it, sides);
    hold.from = it.slot;
    const mode = it.grab.forceMode ?? (sides.length === 2 && it.grab.hands === 'two' ? 'both' : null);
    if (mode) this.modes.force(mode, grabReason(it));
    this.poseHeld(hold);
    it.onGrab?.({ sides: [...sides] });
    this.game.events.emit('grab', { id: it.id, sides: [...sides] });
  }

  /** The game has `it` in the hand `side`, whoever took it: what that hand held is let go (or stays in the other, when both held it), and what another one holds goes over. */
  entrust(it, side) {
    this.tasks = this.tasks.filter((task) => task.it !== it && !task.sides.includes(side));
    const other = this.holds.of(side);
    if (other && other.it !== it) {
      if (other.sides.length === 2) this.narrow(other, side === 'left' ? 'right' : 'left');
      else this.release(other, { force: true });
    }
    const hold = this.holds.all().find((each) => each.it === it);
    if (hold?.sides.length === 2) return this.narrow(hold, side);
    if (hold) this.holds.letGo(hold);
    // What takes two hands has the other one too, while that one is free.
    if (it.grab.hands === 'two' && !this.holds.of(side === 'left' ? 'right' : 'left')) return this.grab(it, ['left', 'right']);
    this.grab(it, [side]);
    // A hand that lies on the table comes up with it.
    if (!this.intents?.[side].active) {
      const [x, y, z] = this.game.scenes.current.rest ?? this.game.config.hand.rest;
      this.aimHeld(this.holds.of(side), new THREE.Vector3(x * signOf(side), y + CARRY, z), false, PALM_ABOVE);
    }
  }

  /**
   * Let go. Without a `spot` it goes to the slot it is over, else to the free place nearest to where it is; when there is none the hand keeps it and
   * says so, unless `force`: then whoever forces it lays it down. `tossed`: the player throws it. → whether it let go.
   */
  release(hold, { spot, force = false, tossed = false } = {}) {
    const { it, sides } = hold;
    const thrown = !spot; // no hand laid it down
    if (!spot && !force) spot = this.seatFor([hold], this.spots[sides[0]], { leave: true });
    if (!spot && it.footprint) {
      const { x, z } = it.object3D.position;
      spot = this.game.placement.find(it, { x, z, yaw: it.restYaw?.() ?? 0 }, { reach: !force }) ?? this.wayBack(hold);
      if (!spot && !force) {
        this.refuse(it, sides, 'full');
        return false;
      }
    }
    const velocity = new THREE.Vector3();
    for (const side of sides) velocity.addScaledVector(this.game.hands[side].velocity, 1 / sides.length);
    this.holds.letGo(hold);
    it.onRelease?.({ sides: [...sides], velocity, spot: spot ?? null, thrown, tossed });
    this.game.events.emit('release', { id: it.id, sides: [...sides] });
    this.modes.force(null, grabReason(it));
    return true;
  }

  act(hold) {
    hold?.it.onAction?.('primary', { sides: [...hold.sides] });
  }

  hover(side, it) {
    const before = this.hovered[side];
    if (before === it) return;
    this.hovered[side] = it;
    before?.onHover?.(side, false);
    it?.onHover?.(side, true);
  }

  // ── Where the hands go ─────────────────────────────────────────────────────────────────────

  /** Aim, pose (a GAME_POSES name, or a pose), facing override and grasp of one hand. */
  set(side, point, pose, { facing = null, grasp = null } = {}) {
    const hand = this.game.hands[side];
    this.still(side);
    hand.aim(point);
    hand.setPose(GAME_POSES[pose] ?? pose);
    hand.setFacing(facing);
    hand.setGrasp(grasp);
  }

  still(side) {
    if (this.signs[side]) this.game.hands[side].setJoints(null);
    this.signs[side] = false;
  }

  /** A hand nobody drives: on the table, its fingers drifting; or where it is, if it holds something. */
  rest(side) {
    if (this.holds.of(side)) return;
    if (this.game.near?.on) return void this.set(side, this.game.near.restOf(side), 'rest', { grasp: this.life(side) });
    const [x, y, z] = this.game.scenes.current.rest ?? this.game.config.hand.rest;
    const goal = new THREE.Vector3(x * signOf(side), y, z);
    // It draws back toward the player, off the table if need be, while the other hand works before it.
    const other = this.spots[side === 'left' ? 'right' : 'left']?.point;
    if (other) goal.z = lerp(goal.z, Math.max(goal.z, other.z + ROOM.behind), 1 - THREE.MathUtils.smoothstep(Math.abs(other.x - goal.x), ROOM.near, ROOM.far));
    this.set(side, goal, 'rest', { grasp: this.life(side) });
  }

  /** A slow drift of the fingers, 0 … about 0.1, different for each hand. */
  life(side) {
    const t = this.wander + (side === 'left' ? 11 : 0);
    return 0.05 + 0.03 * Math.sin(t * 1.1) + 0.02 * Math.sin(t * 2.7 + 1);
  }

  /** The hands of a group that hold nothing together; `takers` would pick up the thing under the pointer, `finger` would poke it. */
  moveHands({ sides, intent }, spot, press, takers, finger) {
    const { config } = this.game;
    const { it, ray, point, exact } = spot;
    const active = sides.filter((side) => !this.busy(side));
    const holding = sides.filter((side) => this.holds.of(side));
    const gap = config.hand.gap * intent.spread;

    if (intent.press) takers = null;
    // The hand right at the pointer.
    const lead = sides.length === 1 ? sides[0] : (finger ?? (takers?.length === 1 ? takers[0] : holding.length === 1 ? holding[0] : null));

    for (const side of active) {
      if (press?.kind === 'touch' && press.sides.includes(side) && press.points[side]) {
        // Past his edge the hand waits where it last was on him.
        const { goal, normal } = press.points[side];
        this.land(side, { point: goal, normal }, press.verb ?? (press.lifts ? 'stroke' : 'poke'));
        continue;
      }
      const offset = sides.length === 1 || side === lead ? 0 : signOf(side) * gap * (lead ? 1 : 0.5);
      const hold = this.holds.of(side);
      if (hold) {
        this.moveTool(hold, spot, offset, press);
        continue;
      }
      if (this.game.near?.on && ((!intent.press && this.game.near.isStill) || (intent.coarse && (!intent.press || this.game.near.isDragged)))) {
        this.rest(side); // the finger is off the glass: nothing is over him
        continue;
      }
      const takes = takers?.includes(side);
      if (takes) this.hovering[side] = it;
      if (takes && takers.length === 2 && sides.length === 2) {
        this.flank(side, it, point, intent.spread);
        continue;
      }
      const goal = point.clone();
      if (offset) {
        goal.x += offset;
        goal.copy(this.aim.unblocked(goal));
      }
      const touchesTable = intent.press && !it;
      if (touchesTable) this.onTable[side] = goal.clone();
      if (!exact) goal.addScaledVector(ray.direction, touchesTable ? -0.5 : -config.hand.hover);
      const pose = takes ? 'reach' : 'idle';
      this.set(side, goal, pose, { facing: this.level(side, pose, goal.y), grasp: this.life(side) });
    }
  }

  /** One open palm on each side of a thing two hands would take. */
  flank(side, it, point, spread) {
    const goal = it.pickCenter(new THREE.Vector3()).lerp(point, 0.35);
    const width = it.grab.width ?? it.pickRadius * 2;
    goal.x += signOf(side) * (width / 2 + CLEARANCE * Math.max(1, spread));
    this.set(side, goal, 'reach', { facing: GAME_POSES.cup.root });
  }

  /** The facing of `pose`, its pitch fitted to how high the fingers are. */
  level(side, pose, y) {
    const facing = this.facings[side];
    [, facing[1], facing[2]] = GAME_POSES[pose].root;
    facing[0] = lerp(...PITCH, clamp(y / HIGH));
    return facing;
  }

  /** A hand on the skin, turned to face it; `verb` sets the pose and how deep. */
  land(side, { point, normal }, verb) {
    if (verb === 'trace') verb = 'poke'; // a fingertip that stays on it
    const goal = point.clone().addScaledVector(normal, -SINK[verb]);
    if (verb === 'poke') {
      this.set(side, goal, 'poke', { facing: this.level(side, 'poke', goal.y) });
      return;
    }
    // Palm down on top of him, palm forward on his front, turned inward on his side.
    const facing = this.facings[side];
    const out = normal.x * signOf(side);
    facing[0] = -14 + (PALM_DOWN + 6) * clamp(normal.y);
    facing[1] = 6;
    facing[2] = -58 * clamp(out, -0.3, 1);
    this.set(side, goal, 'flat', { facing, grasp: verb === 'press' ? 0.12 : 0.04 });
  }

  /** What one hand holds follows the pointer; a press on something brings it into contact. */
  moveTool(hold, { it, ray, point, exact, beside }, offset, press) {
    const goal = point.clone();
    if (offset) {
      goal.x += offset;
      goal.copy(this.aim.unblocked(goal));
    }
    const on = press?.kind === 'tool' ? press.it : null;
    const contact = on && this.aim.surface(on, ray);
    if (on && !contact) return; // past its edge: the tool waits there
    if (contact && !offset) {
      goal.copy(contact);
      const middle = on.pickCenter(new THREE.Vector3());
      // A thing that says nothing of its surface is only a sphere around it: dip toward its middle.
      if (this.game.near?.on) goal.addScaledVector(ray.direction, SINK.near); // away from the eye: it stays right under the pointer
      else if (on.touch) goal.addScaledVector(middle.sub(contact).normalize(), SINK.tool);
      else if (!on.surfacePoint) goal.lerp(middle, 0.7);
    } else if (this.landings[hold.sides[0]]?.slot) {
      this.beforeSlot(goal, this.landings[hold.sides[0]], signOf(hold.sides[0]));
    } else if (!exact) {
      if (it || beside) goal.addScaledVector(ray.direction, -this.game.config.hand.hover);
      else this.aim.lifted(goal, ray, CARRY, goal);
    }
    this.aimHeld(hold, goal, true, it || exact || beside || (contact && on.pickReach) ? -Infinity : PALM_ABOVE);
    if (contact && this.game.near?.on) hold.tipTo = goal;
  }

  /**
   * From near a tool that is pressed on him has its tip exactly where it is aimed, however the hand turns with his skin: the hand is moved by what is
   * missing. After everything else that moves a hand, before what it holds is put in it.
   */
  steady(dt) {
    for (const hold of this.holds.all()) {
      const to = hold.tipTo;
      hold.tipTo = null;
      if (!to) {
        hold.tipAt = null;
        continue;
      }
      const { it, sides } = hold;
      const tip = it.object3D.worldToLocal(it.tipWorld(new THREE.Vector3())).applyMatrix4(this.holds.matrix(hold, new THREE.Matrix4()));
      hold.tipAt ??= tip.clone();
      hold.tipAt.lerp(to, 1 - Math.exp(-STEADY * dt));
      this.game.hands[sides[0]].nudge(tip.subVectors(hold.tipAt, tip));
    }
  }

  /** `goal`, moved to wait before the slot; it still follows the pointer a little. */
  beforeSlot(goal, { x, y, z }, side) {
    const [aside, above, before] = BEFORE_SLOT;
    goal.set(lerp(goal.x, x, 0.5) + side * aside, y + above, Math.max(goal.z, lerp(goal.z, z, 0.5) + before));
    return goal;
  }

  aimHeld(hold, point, useTip, lowest = -Infinity) {
    const goal = this.holds.reach(hold, useTip, new THREE.Vector3()).negate().add(point);
    goal.y = Math.max(goal.y, lowest);
    this.game.hands[hold.sides[0]].aim(goal);
    this.poseHeld(hold, point);
  }

  carryPair(hold, { it, ray, point, exact }, press) {
    const shown = press?.kind === 'tool' ? press.it : it;
    if (hold.it.def?.use?.frames && shown?.touch && !isFixture(shown)) {
      // Not on it: before it, where it says (the camera).
      this.aimPair(hold, hold.it.own.frame(shown, point));
      return;
    }
    if (press?.kind === 'tool' && hold.it.def.use?.above) {
      // Flat on top of it, as high as that is now.
      const { x, z } = press.it.object3D.position;
      this.aimPair(hold, new THREE.Vector3(x, press.it.crown() + hold.it.def.rest - SINK.tool, z));
      return;
    }
    if (press?.kind === 'tool') {
      // A cloth between the hands: its middle on the skin, one hand on each side.
      const contact = this.aim.surface(press.it, ray);
      if (!contact) return;
      const middle = press.it.pickCenter(new THREE.Vector3());
      this.aimPair(hold, contact.addScaledVector(middle.sub(contact).normalize(), SINK.tool));
      return;
    }
    const { bounds } = this.game.scenes.current;
    const lift = hold.it.pickRadius * 0.8 + 3;
    const seat = this.landings.left?.slot ? this.landings.left : null;
    const goal = exact || seat ? point.clone() : this.aim.lifted(point, ray, it ? hold.it.pickRadius : lift);
    if (seat) this.beforeSlot(goal, seat, 0);
    goal.z = Math.max(goal.z, bounds.minZ + hold.it.pickRadius);
    this.aimPair(hold, goal);
  }

  aimPair(hold, center) {
    const half = this.holds.width(hold) / 2;
    for (const side of SIDES) this.game.hands[side].aim(center.clone().setX(center.x + signOf(side) * half));
    this.poseHeld(hold);
  }

  /** `at`: what its tip goes to, for the near view. */
  poseHeld(hold, at = null) {
    const pair = hold.sides.length === 2;
    for (const side of hold.sides) {
      const hand = this.game.hands[side];
      this.still(side);
      const pose = GAME_POSES[pair ? (hold.it.grab.pose?.two ?? 'cup') : (hold.it.grab.pose?.one ?? 'grip')];
      hand.setPose(pose);
      hand.setFacing((pair ? null : this.game.near?.facing(hold, pose.root, at)) ?? null);
      hand.setGrasp(pair ? null : hold.grasp);
    }
  }
}
