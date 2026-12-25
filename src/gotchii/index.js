import * as THREE from 'three';
import { clamp, damp, lerp } from '../util/math.js';
import { mulberry32 } from '../util/rng.js';
import { createBody } from './body.js';
import { CARE } from './careConfig.js';
import { createComfort } from './comfort.js';
import { createDress } from './dress.js';
import { createKept } from './kept.js';
import { createHair } from './hair.js';
import { createGroom } from './groom.js';
import { HAIR } from './hairConfig.js';
import { EYES, createFace } from './face.js';
import { WIDTH } from './ink.js';
import { createLedger } from './ledger.js';
import { RADIUS, REST_HEIGHT, createShape, direction, makeAnchor } from './shape.js';
import { dirOf, placeOf } from '../body/globe.js';
import { skinTones } from './skinTones.js';

/**
 * Gotchii, Toma's pet teratoma (ARCHITECTURE §9.1): care states, reactions, the turn inside-out and
 * his fall. Whether he feels anything stays open: each reaction is a damped, late, slightly wrong
 * answer of a body, and is never drawn as an emotion.
 */

const GRAVITY = 400; // cm/s²
/** How fast he goes to his place when he is let go beside it, 1/s, and how high over what stands between, cm. */
const SLIDE = 14;
const HOP = 12;
/** How far a tool's tip reaches into the hair before it meets the skin, cm. */
const HAIR_DEPTH = 0.9;
/** What lies over him sits this far behind the middle of his head, cm, and leaves his face free. */
const TOP_BACK = 1.5;
/** Radius of the mouth zone, cm. */
const MOUTH_SIZE = 2.1;
/** The slots of what he wears: their frame is his own, at the crown of him at rest. */
const WORN = { hat: true, eyes: true, sock: true, bag: true };
const STATES = Object.keys(CARE.grossness.weights);

export function createGotchii(game) {
  const { scenes, interactables, events, world, placement } = game;
  const rng = mulberry32(1974);
  const between = (lo, hi) => lerp(lo, hi, rng());

  const object = new THREE.Group();
  object.name = 'gotchii';
  /** The shared body of src/body/, where it was loaded (model.js); else he is drawn by shape.js, body.js and face.js alone. */
  const model = game.model ?? null;
  const shape = model?.shape ?? createShape();
  const tones = skinTones(game.skin.shades);
  const hair = createHair(shape, tones, model?.createHair);
  const body = createBody(shape, { hair, eyes: model?.eyes ?? EYES, tones, own: model?.createSkin, inside: model?.createLining });
  const face = model?.createFace(tones) ?? createFace(shape, tones);
  events.on('skin', ({ shades }) => {
    Object.assign(tones, skinTones(shades));
    body.repaint();
  });
  hair.mesh.name = 'hair';
  object.add(body.group, hair.mesh, face.group);
  world.add(object);

  /** His five numbers. The part of his dirt that is ink stays as long as the ink does. */
  const ledger = createLedger({ isFast: () => game.page?.fast, least: () => inkDirt() });
  const { now } = ledger;
  let grossness = 0;
  let flipped = false;
  let turnTime = -1; // seconds into the turn, −1: not turning
  let settled = 0;

  let time = 0;
  let breath = 0;
  let speed = 0;
  let resting = true;
  let turnedNow = false; // from near, in this frame
  let shuffles = 1;
  let hush = 0; // worked on from near: he keeps calmer
  let falling = false; // let go and not down yet
  let moved = false; // has left the place he had at the start
  let hops = false; // something stands between him and his place
  let roll = null; // on his way over the table, head over heels: { from, to, t, seconds, axis, around }
  const lastPosition = new THREE.Vector3();
  const velocity = new THREE.Vector3();
  const sway = new THREE.Vector3();
  const swayGoal = new THREE.Vector3();
  const lean = new THREE.Vector3();
  const wind = new THREE.Vector3(); // 0..1 long, in his frame
  const windGoal = new THREE.Vector3();
  const penAt = new THREE.Vector3();
  const penFrom = new THREE.Vector3();

  // Slow or passing things, 0..1, each let go by itself.
  let calm = 0; // stroked for a while
  let pressing = 0;
  let squeeze = 0;
  let gasp = 0;
  /** When the comb may catch in his hair again. */
  let snagAt = 0;
  let dazzled = 0; // by a flash
  let chewing = 0; // seconds left
  let spread = 1;
  let flat = 0; // pressed down from above
  let pressedNow = false; // in this frame
  let seated = false; // at rest in the slot he is in
  const comfort = createComfort(game);
  const dress = createDress(game);
  const blink = [{ at: 2.4, t: -1 }, { at: 2.5, t: -1 }];
  let twitchAt = 9;
  let shrugAt = 0;
  let rocks = 0;
  let answerAt = Infinity;
  let burning = 0; // seconds of a burning spot on him; below 0 after he jerked away
  let bobAt = 0;
  const against = new THREE.Vector3(); // leaning on what sits beside him
  let gazeAt = 0.5;
  const goals = EYES.map(() => direction(0, 30));

  const p = new THREE.Vector3();
  const q = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const upright = new THREE.Quaternion();
  const turnBack = new THREE.Quaternion();
  const about = new THREE.Vector3(0, 1, 0);
  const toLocal = new THREE.Matrix4();
  const toFloor = new THREE.Matrix4();
  const leaning = new THREE.Quaternion();
  const tilt = new THREE.Euler();
  const swell = new THREE.Vector3();
  const seatMatrix = new THREE.Matrix4();
  const seat = new THREE.Vector3();
  const seatTurn = new THREE.Quaternion();
  const localRay = new THREE.Ray();
  const topRay = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
  const ball = new THREE.Sphere(new THREE.Vector3(), RADIUS);

  const held = () => it.heldBy.length > 0;
  const turning = () => turnTime >= 0;
  /** He sees nothing: inside-out, under a cover, or with a hat over his eyes. */
  const blind = () => comfort.hidden || flipped || turning() || dress.blind;

  /** A direction in the room → in his own frame, however he is turned. */
  const toHim = (v) => v.applyQuaternion(turnBack.copy(object.quaternion).invert());

  /** A world point → the direction of his skin it is over (object frame, squash undone). */
  function dirAt(point, target = dir) {
    object.updateMatrixWorld();
    shape.relax(object.worldToLocal(target.copy(point)));
    return target.lengthSq() > 1e-6 ? target.normalize() : target.set(0, 1, 0);
  }

  /** The part of his dirt that is ink. */
  const inkDirt = () => Math.min(CARE.ink.most, body.ink.total * CARE.ink.each);

  const weigh = () => STATES.reduce((sum, name) => sum + now[name] * CARE.grossness.weights[name], 0);

  /** Whether his hair is matted; null until it was looked at once. */
  let isMatted = null;
  /** What undoes a style beside the brush and a hat: water, as long as he drips, and knots, all at once when they come. Time does not. */
  function undo(dt) {
    if (now.wet > CARE.wet.eases.to) hair.hairdo.loosen(dt / CARE.hair.soaked);
    const was = isMatted;
    isMatted = now.tangle > CARE.hair.snags;
    if (isMatted && was === false) hair.hairdo.clear();
  }
  /** What does him good beside the rest that the game gives him inside out: under a blanket he has more of it; and what lulls him, awake too. */
  function rest(dt) {
    const more = flipped ? CARE.insideOut.recovery * (comfort.rest - 1) : 0;
    ledger.owe('fatigue', -(more + comfort.lulls) * dt);
  }

  function startBlink(i, delay = 0) {
    blink[i].at = time + delay;
  }

  const reachOf = () => (shape.size.reach > RADIUS ? shape.size.reach : undefined);
  const it = interactables.add({
    id: 'gotchii',
    kind: 'gotchii',
    nameKey: 'object.gotchii',
    object3D: object,
    pickRadius: RADIUS,
    pickCenter: (target) => gotchii.center(target),
    // Wider or higher than the ball: to be picked there too, where the ray meets him.
    ...(shape.size && {
      pickReach: reachOf(),
      meets: (ray) => ray.distanceSqToPoint(gotchii.center(p)) < RADIUS * RADIUS || (it.surfacePoint(ray, q), shape.met),
    }),
    /** Where the ray meets his squashed body. */
    surfacePoint(ray, target = new THREE.Vector3()) {
      object.updateMatrixWorld();
      localRay.copy(ray).applyMatrix4(toLocal.copy(object.matrixWorld).invert());
      if (shape.meet?.(localRay, target)) return object.localToWorld(target);
      // Undoing the squash is linear up to a shift, so a line stays a line.
      q.copy(localRay.origin).add(localRay.direction);
      shape.relax(localRay.origin);
      shape.relax(q);
      localRay.direction.subVectors(q, localRay.origin).normalize();
      if (!localRay.intersectSphere(ball, target)) localRay.closestPointToPoint(ball.center, target).setLength(RADIUS);
      return object.localToWorld(shape.deform(target));
    },
    footprint: { half: [7.6, 7.6], round: true, middle: REST_HEIGHT },
    /** Where he sits, or is on his way to (ARCHITECTURE §8.1). */
    spot: null,
    /** The slot of another thing he sits in, instead of a spot (§8.2). */
    slot: null,
    fits: [{ slot: 'pillow.seat', where: ['side'], at: [0, REST_HEIGHT + 0.3, 0] }],
    /** What may lie over him, while he is right side out: on the top of his head, as he is squashed now (§8.2). */
    slots: {
      top: { open: () => !flipped && !turning() && !dress.any && !game.slots.guest('gotchii.cover') },
      cover: { open: () => !turning() && !dress.any && !game.slots.guest('gotchii.top') },
      under: { open: () => comfort.hidden && !turning() },
      tent: { open: () => comfort.hidden && !turning() },
      // What he wears (§9.11): a hat, on right or over his eyes.
      hat: { open: () => headBare('eyes') },
      eyes: { open: () => headBare('hat') },
      // The sock: a costume, or, inside-out, a sleeping bag, with room for the bottle beside him.
      sock: { open: () => !flipped && bare() },
      bag: { open: () => flipped && bare() },
      pocket: { open: () => !!game.slots.guest('gotchii.bag') && !turning() },
    },
    seat(name, target) {
      object.updateMatrixWorld();
      if (['cover', 'under', 'tent', 'pocket'].includes(name)) {
        // From the floor under him, leaning as he leans.
        leaning.setFromEuler(tilt.set(Math.atan(shape.leanZ.x), 0, -Math.atan(shape.leanX.x)));
        return target.copy(object.matrixWorld).multiply(toFloor.makeRotationFromQuaternion(leaning)).multiply(toLocal.makeTranslation(0, -REST_HEIGHT, 0));
      }
      if (name in WORN) return target.copy(object.matrixWorld).multiply(toFloor.makeTranslation(0, RADIUS, 0));
      gotchii.center(p);
      topRay.origin.set(0, 30, -TOP_BACK).applyQuaternion(object.quaternion).add(p);
      it.surfacePoint(topRay, q);
      return target.copy(object.matrixWorld).setPosition(q);
    },
    /** Height of the top of him now, with what lies there, world. */
    crown: () => object.position.y + shape.offsetY + shape.scale.y * (shape.size?.top ?? RADIUS) + (dress.hat > 0.5 ? 2.5 : comfort.hidden || game.slots.guest('gotchii.top') ? 0.7 : 0),
    /** His bare shape at rest, to draw the outline of the place where he would sit. */
    ghost: () => new THREE.Mesh(new THREE.IcosahedronGeometry(RADIUS, 2).scale(1, 0.95, 1)),
    /** On it now, at rest. */
    sitOn(slot) {
      Object.assign(it, { slot, spot: null });
      seated = true;
      speed = 0;
      falling = false;
      gotchii.ride();
      lastPosition.copy(object.position);
      velocity.set(0, 0, 0);
    },
    /** What he sat on is gone: onto the table beside it. */
    stepOff: () => leave(),
    /** How he is stretched now, 1 at rest: what covers him follows. */
    swell: () => swell.set(shape.scale.x, (shape.scale.y * RADIUS + shape.offsetY + REST_HEIGHT) / (RADIUS + REST_HEIGHT), shape.scale.z),
    /** By how much his shape is larger than the round one, each way, never less than 1: what covers him is cut for that one. */
    larger: () => shape.size?.more ?? null,
    /** What covered him was whisked off. */
    startle() {
      const { startle } = CARE.reactions;
      comfort.wake();
      dress.wake();
      calm = 0;
      shape.tall.v += startle.kick;
      swayGoal.x += startle.sway;
      gasp = 1;
      startBlink(0, 0.25);
      startBlink(1, 0.4);
      events.emit('felt', { how: 'startle' });
    },
    grab: { hands: 'two', pose: { two: 'cup' }, width: 13, forceMode: 'both', depthBias: 0.8 },
    touch: { poke: true, stroke: true, press: true },

    onGrab() {
      it.slot = null;
      seated = false;
      roll = null;
      shape.tall.v += CARE.reactions.grab.kick;
      gasp = Math.max(gasp, 0.4);
      startBlink(0, 0.12);
      startBlink(1, 0.2);
    },
    onRelease({ spot } = {}) {
      spread = 1;
      falling = true;
      moved = true;
      // No room on the table: on what he can sit on.
      const place = spot ?? placement.find(it, object.position);
      const slot = place ? place.slot : it.fits.find((fit) => game.slots.open(it, fit.slot))?.slot;
      if (slot) {
        Object.assign(it, { slot, spot: null });
        return;
      }
      it.spot = place ?? { x: 0, z: 0, yaw: 0, ...it.spot };
      hops = placement.crosses(it, object.position, it.spot);
    },
    onHeld(hold) {
      spread = hold.spread;
      squeeze = hold.squeeze;
      if (squeeze > 0 && hold.dt > 0) events.emit('felt', { how: 'squeeze', strength: squeeze });
    },
    onAction(name) {
      if (name === 'primary' && it.heldBy.length === 2 && !turning()) events.emit('flip:ask', {});
    },
    onPoke({ point }) {
      const { poke } = CARE.reactions;
      game.slots.guest('gotchii.top')?.patted?.(point);
      dress.wake();
      dirAt(point);
      shape.dent(dir, poke);
      shape.leanX.v -= dir.x * poke.kick;
      shape.leanZ.v -= dir.z * poke.kick;
      shape.tall.v -= poke.recoil;
      gasp = Math.max(gasp, 0.55);
      // The nearer eye flinches, the other follows late: a reflex, or not.
      const first = dir.x < 0 ? 0 : 1;
      startBlink(first, 0.05);
      startBlink(1 - first, between(0.2, 0.5));
      events.emit('felt', { how: 'poke' });
    },
    onStroke({ point, delta, speed, dt }) {
      const { stroke } = CARE.reactions;
      game.slots.guest('gotchii.top')?.patted?.(point);
      dirAt(point);
      shape.dent(dir, stroke);
      lean.set(dir.x, 0, dir.z).multiplyScalar(stroke.lean);
      if (delta) swayGoal.addScaledVector(toHim(q.copy(delta).setY(0)), 0.6);
      calm = clamp(calm + dt * 0.45);
      groom.rub(point, speed * dt);
      events.emit('felt', { how: 'stroke', speed });
    },
    onPress({ point, dt }) {
      const { press } = CARE.reactions;
      game.slots.guest('gotchii.top')?.patted?.(point);
      groom.rub(point, HAIR.cream.pressed * dt);
      dirAt(point);
      shape.dent(dir, press);
      pressing = 1;
      events.emit('felt', { how: 'press' });
    },
  });

  const groom = createGroom(game, hair, {
    object, shape, comfort,
    dirAt: (point) => dirAt(point),
    why: () => (flipped || turning() ? 'inside' : gotchii.wrapped ? 'covered' : null),
    blink: startBlink,
    gasp: (amount) => void (gasp = Math.max(gasp, amount)),
    owe: ledger.owe,
    cut: (what) => gotchii.applyCare({ kind: 'cut', ...what }),
  });
  const kept = createKept({ ink: body.ink, comfort });
  const gotchii = {
    radius: RADIUS,
    /** The ink on him and his warmth, which the game keeps (kept.js). */
    kept,
    /** Whether he is drawn from the shared body; and how many triangles he is drawn with now. */
    isShared: !!model,
    get triangles() {
      let count = 0;
      object.traverseVisible(({ isMesh, geometry }) => {
        if (isMesh) count += Math.min((geometry.index ?? geometry.attributes.position).count, geometry.drawRange.count) / 3;
      });
      return Math.round(count);
    },
    /** His four states as they show now. */
    get care() {
      const { wet, ...states } = now;
      return states;
    },
    get wet() {
      return now.wet;
    },
    /** What the game says of him, and what a hand is in the middle of (ledger.js; src/views/three/desk.js). */
    show: ledger.show,
    /** The water tattoos on him, `state.tattoos.on` (tattoos.js). */
    tattoo: (on) => body.tattoos.set(on),
    /** The paper of one that is being put on him, or null (tattoos.js). */
    paper: (paper) => body.tattoos.lay(paper),
    /** A point of the room → the place of the globe that it is over, [azimuth, elevation], degrees; and where his skin is there now. */
    placeAt(point) {
      const { x, y, z } = dirAt(point);
      return placeOf([x, y, z]);
    },
    skinAt(place, target = new THREE.Vector3()) {
      const { position } = shape.surface(makeAnchor(new THREE.Vector3(...dirOf(place))));
      object.updateMatrixWorld();
      return object.localToWorld(target.copy(position));
    },
    ahead: ledger.ahead,
    /** So many seconds went by in the game, and he is so after them: it shows over as many here. */
    live: ledger.live,
    /** What was done to him here that the game is to hear of: { dirt: 0.03 }. */
    owes: ledger.owes,
    /** Adds to that: { dirt: −0.1, … }. */
    owe(changes) {
      for (const [name, by] of Object.entries(changes)) ledger.owe(name, by);
    },
    get grossness() {
      return grossness;
    },
    get flipped() {
      return flipped;
    },
    get asleep() {
      return flipped && !turning() && settled >= CARE.insideOut.settle;
    },
    /** All of him is under something: a blanket. */
    get hidden() {
      return comfort.hidden;
    },
    /** Hidden on the pillow: the blanket makes a nest there. */
    get nested() {
      return comfort.nested;
    },
    /** Under the blanket with the pillow that stands against him: where that is from him, { x, z, lies: its length along x }, or null. */
    get fort() {
      return comfort.fort;
    },
    /** The same, whether he is covered or not. */
    get walled() {
      return comfort.wall?.at ?? null;
    },
    get seated() {
      return comfort.seated;
    },
    /** Where the thing he sits on is now. */
    ride() {
      if (!it.slot || !seated || held() || !game.slots.hostOf(it)) return;
      game.slots.matrix(it, it.slot, seatMatrix).decompose(object.position, object.quaternion, p);
      object.quaternion.multiply(upright);
      object.updateMatrixWorld(true);
    },
    /** Nothing reaches his skin: he is under the blanket, or in the sock. */
    get wrapped() {
      return comfort.hidden || dress.wrapped;
    },
    /** Fills an anchor (shape.js) with where that spot of him is now, in his frame: for what is fitted to him. */
    surface: (anchor) => shape.surface(anchor),
    /** The scissors close in his hair at `point`. → how much came off, 1: a whole patch of it */
    trim({ point, by, fine }) {
      if (gotchii.wrapped || flipped || turning()) return 0;
      const cut = hair.trim(dirAt(point), fine ? CARE.scissors.fine : undefined);
      if (!cut) return 0;
      ledger.owe('tangle', -CARE.scissors.tangle * cut);
      startBlink(0);
      startBlink(1, 0.05);
      gotchii.applyCare({ kind: 'cut', amount: CARE.scissors.dirt * cut, point, tool: by });
      return cut;
    },
    /** What the menu "Hair" does to him (groom.js). */
    groom,
    /** How long his hair is, 0..1 of all of it; its colour. */
    get hairLong() {
      return hair.long;
    },
    /** How many of its locks came up beside their patch. */
    get hairStrays() {
      return hair.strays;
    },
    get hairColour() {
      return tones.hair;
    },
    /** The style of each blotch of his hair: [{ style: 'part' | 'spike' | 'flat' | null, set: 0..1 }]. */
    get hair() {
      return hair.hairdo.state.map((it) => ({ ...it }));
    },
    /** He sees nothing, with a hat over his eyes; and after a while of that he sleeps, right side out. */
    get blind() {
      return dress.blind;
    },
    get dozing() {
      return dress.dozing;
    },
    /** How warm his skin is, 0..1, and how much he sweats: they pass by themselves. */
    get heat() {
      return comfort.heat;
    },
    get sweat() {
      return comfort.sweat;
    },
    /** Something warm lies against him at `point`, with `amount` 0..1 of its weight: he leans into it. Too long, and he sweats, which is dirt. */
    warm({ amount, point, dt }) {
      const { warmth } = CARE.comfort;
      comfort.held = amount;
      dirAt(point);
      shape.dent(dir, { dent: 0.6 * amount, width: 0.2, hold: 0.15 });
      lean.set(dir.x, 0, dir.z).multiplyScalar(comfort.sweat > 0.3 ? -warmth.lean : warmth.lean * amount);
      calm = clamp(calm + dt * 0.6 * amount);
      events.emit('felt', { how: 'warm' });
      if (comfort.hot > warmth.bearable) ledger.owe('dirt', warmth.sweat * dt);
    },
    /** Tucked in: he wriggles down into it, once, and is. */
    snuggle() {
      shape.tall.v -= 1.4;
      shape.leanX.v += (rng() < 0.5 ? -1 : 1) * 0.9;
      startBlink(0, 0.35);
      startBlink(1, 0.5);
      events.emit('felt', { how: 'tucked' });
    },
    /** Both ends of the blanket are tucked in around him. */
    get tucked() {
      return comfort.tucked;
    },
    /** The side the pillow stands on right against him, 'left', 'right', 'behind' or 'before', or null. */
    get wall() {
      return comfort.wall?.side ?? null;
    },
    /** The rabbit sits beside him. */
    get company() {
      return !!comfort.company;
    },
    /** How much he minds the rabbit on his head, 0..1. */
    get sulk() {
      return comfort.sulk;
    },
    /** The music box: how far he is in it, and how low his lids hang from it, 0..1. */
    get lull() {
      return comfort.lull;
    },
    get drowsy() {
      return comfort.drowsy;
    },
    /** His eyes go to `point`, late and not exactly, for as long as this is called. */
    watch(point) {
      dirAt(point);
      goals.forEach((goal, i) => goal.copy(dir).add(q.set(i ? 0.07 : -0.05, i ? -0.04 : 0.05, 0)).normalize());
      gazeAt = Math.max(gazeAt, time + 0.4);
    },
    /** How bright a light in his face is to him, and how much of one goes through him, 0..1. */
    get glare() {
      return comfort.glare;
    },
    get glow() {
      return body.glow.amount;
    },
    /**
     * A light falls on him in this frame, from `from` (world), `amount` 0..1 of it; `dark`: how dark the room is, 0..1. In his face
     * he looks at it and squints; from behind it goes through him, and from close by, `close` 0..1.
     */
    shine({ from, amount, dark, close = 0, dt, by }) {
      if (comfort.hidden || comfort.shields(from)) return;
      const { through, soothes, least } = CARE.comfort.light;
      dirAt(from);
      const behind = clamp((through[0] - dir.z) / (through[0] - through[1]));
      if (behind > 0 || close > 0) body.glow.shine(dir, amount * Math.max(behind, close), dark);
      for (const [state, rate] of Object.entries(soothes)) gotchii.soothe({ state, amount: rate * amount * dt, by });
      if (behind > 0.9 || blind()) return;
      comfort.dazzle = amount * (1 - behind) * lerp(least, 1, dark);
      if (comfort.glare < 0.1 && comfort.dazzle > 0.3) {
        startBlink(0, 0.04);
        startBlink(1, 0.12);
      }
      gotchii.watch(from);
    },
    /** Something is wiggled at him, `strength` 0..1: he bobs after it. `tires`: fatigue per second. Not inside-out, nor under something. */
    play({ point, strength, tires, dt, by }) {
      if (blind()) return;
      dirAt(point);
      if (dir.z < 0) game.near?.face?.(); // it is his face that it is played to
      lean.set(dir.x, 0, dir.z).multiplyScalar(0.2 * strength);
      if (time > bobAt) {
        bobAt = time + between(0.3, 0.5);
        shape.tall.v += 1.5 + 1.5 * strength;
      }
      gotchii.applyCare({ kind: 'play', amount: tires * strength * dt, tool: by });
      for (const [state, rate] of Object.entries(CARE.comfort.rabbit.played)) gotchii.soothe({ state, amount: rate * strength * dt, by });
      events.emit('felt', { how: 'play', strength });
    },
    /** A puff of spray from `from` (world), `amount` 0..1 of it: he is damp and cooler. In his face he blinks and draws back. */
    mist({ from, amount, by }) {
      if (gotchii.wrapped || comfort.shields(from)) return;
      const { mist } = CARE;
      gotchii.applyCare({ kind: 'mist', amount: mist.wet * amount, point: gotchii.contact(from, 60)?.point, tool: by });
      comfort.cool(mist.cools * amount);
      for (const [state, change] of Object.entries(mist.soothes)) gotchii.soothe({ state, amount: change * amount, by });
      dirAt(from);
      shape.leanX.v -= dir.x * mist.kick * amount;
      shape.leanZ.v -= dir.z * mist.kick * amount;
      if (!blind() && dir.z > 0.2) {
        startBlink(0, 0.03);
        startBlink(1, 0.09);
        gasp = Math.max(gasp, 0.35);
      }
      events.emit('felt', { how: 'mist', strength: amount });
    },
    /** Wind from the fan along `way` (world), `amount` 0..1, for `dt`: dry, cool, his hair streams. */
    blow({ way, amount, dt, by }) {
      if (gotchii.wrapped || !(dt > 0) || comfort.shields(q.copy(way).multiplyScalar(-20).add(object.position))) return;
      const { blow } = CARE;
      const cools = blow.cools * (now.wet > CARE.wet.eases.from ? blow.damp : 1);
      gotchii.applyCare({ kind: 'air', amount: blow.dries * amount * dt, tool: by });
      comfort.cool(cools * amount * dt);
      for (const [state, change] of Object.entries(blow.soothes)) gotchii.soothe({ state, amount: change * amount * dt, by });
      windGoal.copy(way).applyQuaternion(turnBack.copy(object.quaternion).invert()).multiplyScalar(amount);
      events.emit('felt', { how: 'blow', strength: amount });
    },
    /** A burning spot at `point`, `amount` 0..1, for `dt`: too hot, he flinches. */
    burn({ point, amount, dt, by }) {
      if (gotchii.wrapped || !(dt > 0)) return;
      const { burn } = CARE;
      comfort.toast(burn.heats * amount * dt);
      for (const [state, change] of Object.entries(burn.soothes)) gotchii.soothe({ state, amount: change * amount * dt, by });
      burning += amount * dt;
      if (burning < burn.after) return;
      burning = burn.after - burn.again;
      dirAt(point);
      shape.dent(dir, { dent: 0.9, width: 0.09, hold: 0.25 });
      shape.leanX.v -= dir.x * burn.kick;
      shape.leanZ.v -= dir.z * burn.kick;
      shape.tall.v += burn.kick * 0.5;
      gasp = 1;
      calm = 0;
      startBlink(0, 0.02);
      startBlink(1, 0.06);
      events.emit('felt', { how: 'burn' });
    },
    /** Something quiet to look at, at `point`, `amount` 0..1 of it: he follows it and settles. Not inside-out, nor under something. */
    marvel({ point, amount, dt, by }) {
      if (blind()) return;
      gotchii.watch(point);
      if (dir.z < 0) game.near?.face?.();
      comfort.snowing = Math.max(comfort.snowing, amount);
      for (const [state, rate] of Object.entries(CARE.comfort.snow.soothes)) gotchii.soothe({ state, amount: rate * amount * dt, by });
    },
    /** How much the snow in the globe is on his mind, 0..1. */
    get snow() {
      return comfort.snow;
    },
    /** How he streams in the wind now, 0..1. */
    get blown() {
      return wind.length();
    },
    /** He was spoken to: after a moment something in there answers. */
    answer() {
      if (!comfort.hidden && !flipped && !turning()) answerAt = time + 0.75;
    },
    /** Pressed down from above in this frame, `strength` 0..1; he springs back when it stops. `hard`: too long, too hard. */
    squash({ strength, hard = false, by, dt }) {
      if (!pressedNow && flat < 0.05) events.emit('felt', { how: 'squash' });
      pressedNow = true;
      flat = (strength * CARE.reactions.squash[hard ? 'hard' : 'gentle']) / CARE.reactions.squash.gentle;
      if (hard) for (const [state, rate] of Object.entries(CARE.comfort.tooHard)) gotchii.soothe({ state, amount: rate * dt, by });
    },
    center(target = new THREE.Vector3()) {
      return target.set(0, shape.offsetY, 0).applyQuaternion(object.quaternion).add(object.position);
    },
    mouthWorld(target = new THREE.Vector3()) {
      object.updateMatrixWorld();
      return object.localToWorld(target.copy(face.mouthAnchor.position));
    },

    contact(point, radius = 0) {
      dirAt(point);
      const anchors = (flipped ? body.anchors.lining : body.anchors.skin) ?? [shape.surface(makeAnchor(dir, flipped))];
      let nearest = anchors[0];
      let best = -1;
      for (const anchor of anchors) {
        const near = anchor.dir.dot(dir);
        if (near > best) [best, nearest] = [near, anchor];
      }
      const surface = object.localToWorld(nearest.position.clone());
      const normal = nearest.normal.clone().applyQuaternion(object.quaternion);
      const centre = gotchii.center(p);
      const inHair = !flipped && !turning() && hair.patches.at(dir) >= 0;
      const depth = surface.distanceTo(centre) + radius + (inHair ? HAIR_DEPTH : 0) - centre.distanceTo(point);
      if (depth < 0) return null;
      let zone = inHair ? 'hair' : 'skin';
      if (!flipped && !turning() && (model ? nearest.position.distanceTo(face.mouthAnchor.position) : dir.angleTo(face.mouthAnchor.dir) * RADIUS) < MOUTH_SIZE) zone = 'mouth';
      return { point: surface, normal, zone, depth };
    },

    applyCare({ kind, amount, point, tool, speed, colour, from, style, fine }) {
      const rule = CARE.kinds[kind];
      if (!rule) throw new Error(`applyCare: unknown kind "${kind}"`);
      // Nothing reaches him through what covers him.
      if (gotchii.wrapped) return 0;
      // Mid-turn his face and hair are partly inside, so it counts as inside-out.
      if (!rule.insideOut && (flipped || turning())) {
        if (!turning()) events.emit('vain', { kind, tool });
        return 0;
      }
      if (kind === 'feed' || kind === 'treat') {
        events.emit('offer', { kind, tool });
        return kind === 'feed' ? 0 : amount;
      }
      if (kind === 'draw') amount = body.ink.draw(from ? dirAt(from, penFrom) : null, dirAt(point, penAt), colour, WIDTH[fine ? 'fine' : 'wide']) * CARE.ink.each;
      if (kind === 'wash' && point && !flipped && !turning()) {
        // Where he is rubbed the ink goes first, and its dirt with it.
        const inked = inkDirt();
        body.ink.wash(dirAt(point), amount);
        kept.washed();
        ledger.owe('dirt', inkDirt() - inked);
        // His tattoos too: the game has them, by the places of the globe (src/game/tattoos.js).
        const { x, y, z } = dirAt(point);
        events.emit('washed', { at: [Math.round(Math.atan2(x, z) * 57.3), Math.round(Math.asin(Math.max(-1, Math.min(1, y))) * 57.3)] });
      }
      if (kind === 'comb') amount = combed(point, style, amount);
      if (kind === 'brush' && point) groom.brush(amount / 0.25, dirAt(point));
      // What the text has too (`said`) is a deed once there is enough of it: src/views/three/desk.js counts, from the event.
      let applied = amount;
      if (rule.raises) applied = ledger.owe(rule.raises, clamp((rule.most ?? 1) - now[rule.raises], 0, amount));
      else if (!rule.said) applied = -ledger.owe(rule.lowers, -amount);
      reel(rule, point);
      events.emit('care', { kind, amount: applied, tool, speed });
      return applied;
    },
    /** He was fed, whoever did it: he chews. */
    eat({ tool, amount = 0 } = {}) {
      reel(CARE.kinds.feed, gotchii.mouthWorld(penAt));
      events.emit('care', { kind: 'feed', amount, tool });
    },

    /**
     * The place for what does him good to act on states he does not have yet: 'warmth', 'mood', 'health' (docs/SCENES.md §5,
     * questions in its part 7). It is called with what each object would change, and changes nothing. → what was applied: 0
     */
    soothe({ state, amount, by }) {
      return 0;
    },

    flip(to = !flipped) {
      if (to === flipped || turning() || roll) return false;
      flipped = to;
      turnTime = 0;
      settled = 0;
      shape.toLining = to;
      // He draws himself in first.
      shape.tall.v -= 2.4;
      events.emit('flip', { flipped });
      return true;
    },

    /** So he is, at once; the game hears of it (`care:set`). For the debug panel, a reset and the checks. */
    setCare(numbers) {
      const set = ledger.set(numbers);
      grossness = weigh();
      events.emit('care:set', set);
    },
    /** Inside out or not, without the turn, as the game is found. */
    lie(to) {
      flipped = shape.toLining = to;
      turnTime = -1;
      shape.turn = 0;
      settled = to ? CARE.insideOut.settle : 0;
      grossness = weigh();
    },
    /** Right side out, clean and back at his place (the hands let go first). */
    reset() {
      if (held()) game.controls?.drop('all', { force: true });
      gotchii.setCare({ ...Object.fromEntries(STATES.map((name) => [name, 0])), wet: 0 });
      body.ink.clear();
      groom.own();
      comfort.setHeat(0);
      comfort.forget();
      // In the middle of turning inside-out he cannot turn back: he is right side out at once.
      if (!gotchii.flip(false) && flipped) {
        flipped = shape.toLining = false;
        turnTime = -1;
        shape.turn = 0;
        events.emit('flip', { flipped });
      }
      spawn();
    },
    /**
     * Something hits him at `point`, at `speed` cm/s. `hard`: from above, or fast; `answers`: he jerks back at it. A blow to a
     * body, or an opinion.
     */
    hit({ point, speed, hard = false, answers = false }) {
      const { hit } = CARE.reactions;
      dress.wake();
      const kick = Math.min(speed * hit.perSpeed, hit.max);
      dirAt(point);
      shape.dent(dir, { ...hit, dent: hit.dent * clamp(speed / 100, 0.35, 1) });
      shape.leanX.v += dir.x * (answers ? hit.answer : -kick);
      shape.leanZ.v += dir.z * (answers ? hit.answer : -kick);
      shape.tall.v += answers ? 1.4 : -kick;
      gasp = Math.max(gasp, hard ? 0.8 : 0.3);
      startBlink(0, hard ? 0.03 : 0.1);
      startBlink(1, hard ? 0.09 : between(0.15, 0.4));
      events.emit('felt', { how: hard ? 'bounce' : 'bump', strength: clamp(speed / 120) });
    },
    /** He rolls toward (x, z), to the nearest free place that he has a clear way to, once around → whether he does. Not in a hand, inside-out, under something, or over things. */
    rollTo({ x, z }) {
      if (held() || falling || it.slot || roll || flipped || turning() || game.slots.guest('gotchii.top') || comfort.hidden || dress.blind) return false;
      const from = object.position;
      const { speed: pace, least, around } = CARE.reactions.roll;
      // As near as the way is free: no place, or something on the way, and he stops before it.
      let to = null;
      let far = 0;
      for (const part of [1, 0.8, 0.6, 0.4]) {
        to = placement.find(it, { x: lerp(from.x, x, part), z: lerp(from.z, z, part) });
        far = to ? Math.hypot(to.x - from.x, to.z - from.z) : 0;
        if (far > 3 && !placement.crosses(it, from, to)) break;
        to = null;
      }
      if (!to) {
        // He strains toward it, and stays.
        toHim(q.set(x - from.x, 0, z - from.z)).divideScalar(Math.max(1, q.length()));
        shape.leanX.v += 3 * q.x;
        shape.leanZ.v += 3 * q.z;
        return false;
      }
      // A short way is only a lurch.
      roll = { around: far > around, from: { x: from.x, z: from.z }, to, t: 0, seconds: Math.max(least, far / pace), axis: new THREE.Vector3(to.z - from.z, 0, from.x - to.x).divideScalar(far) };
      it.spot = { x: to.x, z: to.z, yaw: 0 };
      moved = true;
      hops = false;
      return true;
    },
    /** How much marker is on him, in triangles of his skin. */
    get ink() {
      return body.ink.total;
    },
    /** He hits what lies before him, to his left (−1) or right (1) as the player sees it → whether he could. */
    mash(side) {
      if (held() || falling || roll || blind()) return false;
      const { mash } = CARE.reactions;
      shape.dent(toHim(direction(side * mash.aside, mash.down, dir)), mash);
      toHim(q.set(side * mash.lean * 0.6, 0, mash.lean));
      shape.leanX.v += q.x;
      shape.leanZ.v += q.z;
      shape.tall.v -= mash.bob;
      // He looks at it, more or less.
      for (const goal of goals) direction(side * 8 + between(-9, 9), -24, goal);
      gazeAt = Math.max(gazeAt, time + 0.5);
      return true;
    },
    /** A game is over: he bobs up, or sags → whether anybody saw it. */
    cheer(won) {
      if (held() || falling || roll || flipped || turning() || comfort.hidden) return false;
      const { cheer } = CARE.reactions;
      shape.tall.v += won ? cheer.up : -cheer.down;
      if (won) {
        gasp = Math.max(gasp, 0.7);
        events.emit('felt', { how: 'cheer', strength: 1 });
      } else startBlink(0, 0.2);
      return true;
    },
    /** A flash in his eyes: he blinks, twice, and squints for a while. Inside-out or under a blanket he sees none of it → whether he did. */
    dazzle() {
      if (blind()) return false;
      const { dazzle } = CARE.reactions;
      dazzled = 1;
      startBlink(0, 0.05);
      startBlink(1, 0.1);
      shape.leanZ.v -= dazzle.kick;
      shape.tall.v -= dazzle.kick;
      gasp = Math.max(gasp, 0.3);
      events.emit('felt', { how: 'dazzle' });
      gotchii.soothe({ state: 'mood', amount: dazzle.mood, by: 'camera' });
      return true;
    },
    /** He is worked on from near (src/near): turned round on his mat by `yaw`, rad, 0: his face to the player. */
    turnTo(yaw) {
      const now = 2 * Math.atan2(upright.y, upright.w);
      if (Math.abs(now - yaw) < 1e-6) return;
      upright.setFromAxisAngle(about, yaw);
      turnedNow = true;
    },
    /** By himself, back to the player (src/near/turn.js): he shifts his weight from one side to the other. */
    shuffle() {
      shuffles = -shuffles;
      shape.leanX.v += shuffles * 1.5;
      shape.tall.v -= 1.1;
      events.emit('felt', { how: 'shuffle' });
    },
    /** Somebody is behind him, who sees him turned by so many degrees: his eyes come round as far as they go, and he makes a small sound. */
    wonder(degrees) {
      if (blind()) return;
      const side = -Math.sign(degrees) || 1;
      goals.forEach((goal, i) => direction(side * (75 + 8 * i), 24, goal));
      gazeAt = time + 1.6;
      shape.leanX.v += side * 1.1;
      shape.tall.v += 1.2;
      events.emit('felt', { how: 'wonder' });
    },
    /** … and calmer, 0..1: he breathes slower, twitches less and gives less way to the tool. */
    hush: (amount) => void (hush = amount),
    /** Back at his place, as he is; what lies there makes room. */
    goHome: () => spawn(),
    /** So many seconds go by for him at once (debug): he dries, rests inside out, his hair grows back. */
    pass(seconds) {
      if (flipped) ledger.owe('fatigue', -CARE.insideOut.recovery * seconds);
      ledger.owe('wet', -CARE.wet.drying * seconds);
      rest(seconds);
      hair.grow(seconds);
      grossness = weigh();
    },
    state: () => ({
      care: gotchii.care, wet: now.wet, grossness, flipped,
      asleep: gotchii.asleep,
      heldBy: [...it.heldBy],
      position: object.position.toArray(),
      tattoos: body.tattoos.count,
    }),

    update(dt) {
      time += dt;
      become();
      ledger.update(dt);
      undo(dt);
      groom.update(dt);
      rest(dt);
      grossness = damp(grossness, weigh(), 1 / CARE.grossness.smoothing, dt);
      move(dt);
      turnOver(dt);
      feel(dt);
      draw(dt);
      if (model?.isOther) {
        model.isOther = false;
        object.userData.isOther = true; // for src/stable
      }
      // What he wears goes where he is now.
      for (const slot in WORN) game.slots.guest(`gotchii.${slot}`)?.fit?.();
    },
  };

  /** Whom the game has him be, when that is another one than he is drawn as. */
  let shown = game.link?.state.body?.recipe;
  function become() {
    const next = game.link?.state.body?.recipe;
    if (next === shown) return;
    shown = next;
    if (!model || model.isFixed) return;
    model.become(next);
    body.become();
    it.pickReach = reachOf();
  }

  /** His body under a tool: the skin gives, the hair shivers, he chews. */
  function reel(rule, point) {
    if (point) {
      dirAt(point);
      shape.dent(dir, { dent: rule.dent, width: 0.12, hold: 0.12 });
      swayGoal.x += Math.sin(time * 23) * rule.sway * 0.12;
      swayGoal.z += Math.cos(time * 19) * rule.sway * 0.08;
    }
    if (rule.chew) chewing = rule.chew;
  }

  /** Room for what goes around him. */
  function bare() {
    return !turning() && !['top', 'cover'].some((slot) => game.slots.guest(`gotchii.${slot}`));
  }

  /** Room for a hat: nothing else there, right side out. `other`: the other way to wear one. */
  function headBare(other) {
    return !flipped && !turning() && !['top', 'cover', other].some((slot) => game.slots.guest(`gotchii.${slot}`));
  }

  /** Onto the table, over what he sat on. */
  function leave() {
    Object.assign(it, { slot: null, spot: placement.find(it, object.position) ?? { x: 0, z: 0, yaw: 0 } });
    seated = false;
    falling = hops = moved = true;
  }

  /** Into the slot he is in: over it first, then down; from then on he goes where it goes. */
  function sitDown(dt) {
    const at = object.position;
    game.slots.matrix(it, it.slot, seatMatrix).decompose(seat, seatTurn, p);
    seatTurn.multiply(upright);
    if (seated) at.copy(seat);
    else {
      at.x = damp(at.x, seat.x, SLIDE, dt);
      at.z = damp(at.z, seat.z, SLIDE, dt);
      if (Math.hypot(at.x - seat.x, at.z - seat.z) > 1.5) {
        speed = 0;
        at.y = Math.max(at.y, damp(at.y, seat.y + HOP / 2, 2 * SLIDE, dt));
      } else {
        speed += GRAVITY * dt;
        at.y = Math.max(seat.y, at.y - speed * dt);
        if (at.y === seat.y) {
          if (falling) land();
          speed = 0;
          seated = Math.hypot(at.x - seat.x, at.z - seat.z) < 0.05;
        }
      }
    }
    object.quaternion.slerp(seatTurn, seated ? 1 : 1 - Math.exp(-7 * dt));
    resting = at.y <= seat.y + 1e-3;
    shape.floor = resting ? -REST_HEIGHT : -Infinity;
    if (dt > 0) velocity.lerp(p.subVectors(at, lastPosition).divideScalar(dt), 1 - Math.exp(-20 * dt));
    lastPosition.copy(at);
  }

  /** Held by two hands, falling, or sitting. */
  function move(dt) {
    if (it.slot && !held()) {
      if (game.slots.hostOf(it)) return sitDown(dt);
      leave();
    }
    const at = object.position;
    if (roll) return rollOver(dt);
    let far = 0;
    if (!held()) {
      at.x = damp(at.x, it.spot.x, SLIDE, dt);
      at.z = damp(at.z, it.spot.z, SLIDE, dt);
      far = Math.hypot(at.x - it.spot.x, at.z - it.spot.z);
      if (far < 0.01) at.set(it.spot.x, at.y, it.spot.z);
      object.quaternion.slerp(upright, turnedNow ? 1 : 1 - Math.exp(-7 * dt));
      turnedNow = false;
    }
    const support = scenes.current.supportAt(at.x, at.z);
    const rest = (support ?? 0) + REST_HEIGHT;
    if (held()) speed = 0;
    else if (hops && far > 1) at.y = Math.max(at.y, damp(at.y, rest + HOP, 2 * SLIDE, dt)); // over it, not through it
    else if (at.y > rest + 1e-3) {
      speed += GRAVITY * dt;
      at.y -= speed * dt;
      if (at.y <= rest) {
        at.y = rest;
        land();
      }
    } else {
      at.y = Math.min(rest, damp(at.y, rest, 14, dt));
      if (falling) touchDown(); // let go right on the table
    }
    resting = !held() && at.y <= rest + 1e-3;
    shape.floor = support === null ? -Infinity : support - at.y;
    if (dt > 0) velocity.lerp(p.subVectors(at, lastPosition).divideScalar(dt), 1 - Math.exp(-20 * dt));
    lastPosition.copy(at);
  }

  /** Head over heels to his next place, slow to start and slow to stop. */
  function rollOver(dt) {
    const { from, to, seconds, axis, around } = roll;
    roll.t = Math.min(1, roll.t + dt / seconds);
    const s = roll.t * roll.t * (3 - 2 * roll.t);
    const x = lerp(from.x, to.x, s);
    const z = lerp(from.z, to.z, s);
    const up = Math.sin(Math.PI * roll.t);
    object.position.set(x, (scenes.current.supportAt(x, z) ?? 0) + REST_HEIGHT + (RADIUS + 0.6 - REST_HEIGHT) * Math.min(1, up * 4), z);
    object.quaternion.setFromAxisAngle(axis, around ? s * Math.PI * 2 : 0.7 * up).multiply(upright);
    resting = false;
    shape.floor = -Infinity;
    lastPosition.copy(object.position);
    velocity.set(0, 0, 0);
    if (dt > 0) events.emit('felt', { how: 'roll', speed: (Math.hypot(to.x - from.x, to.z - from.z) / seconds) * 1.5 * up });
    if (roll.t < 1) return;
    object.quaternion.copy(upright);
    roll = null;
    // It goes on turning in there for a moment.
    const { dizzy } = CARE.reactions.roll;
    shape.tall.v -= dizzy;
    toHim(q.copy(axis));
    shape.leanX.v -= q.z * dizzy;
    shape.leanZ.v += q.x * dizzy;
    startBlink(0, 0.1);
    startBlink(1, 0.3);
  }

  function touchDown() {
    falling = false;
    events.emit('land', { id: it.id, speed });
  }

  function land() {
    touchDown();
    const { perSpeed, max } = CARE.reactions.landing;
    shape.tall.v -= Math.min(speed * perSpeed, max);
    shape.leanX.v += between(-0.6, 0.6);
    gasp = Math.max(gasp, clamp(speed / 120));
    startBlink(0);
    startBlink(1, 0.06);
    speed = 0;
  }

  function turnOver(dt) {
    if (!turning()) {
      settled += dt;
      return;
    }
    turnTime += dt;
    const t = turnTime / CARE.insideOut.turn;
    shape.turn = clamp(t, 1e-4, 1);
    if (dt > 0) events.emit('turn', { flipped, at: Math.min(t, 1) });
    if (t < 1) return;
    turnTime = -1;
    shape.turn = 0;
    // The last of it goes in with a pop.
    shape.tall.v += 4;
    gazeAt = time + 0.6;
  }

  /** Breath, twitches, lids, gaze and the springs' targets. */
  function feel(dt) {
    const { squeeze: grip, press, grab } = CARE.reactions;
    if (!held()) squeeze = damp(squeeze, 0, 8, dt);
    calm = damp(calm, 0, 0.35, dt);
    pressing = damp(pressing, 0, 9, dt);
    gasp = damp(gasp, 0, 4, dt);
    dazzled = damp(dazzled, 0, CARE.reactions.dazzle.squint, dt);
    chewing = Math.max(0, chewing - dt);
    lean.multiplyScalar(Math.exp(-3 * dt));
    burning = damp(burning, 0, 0.5, dt);
    if (pressedNow) pressing = Math.max(pressing, 0.6);
    else if (flat > 0) {
      // Let go: up again, and past it.
      if (flat > 0.3) {
        shape.tall.v += CARE.reactions.squash.spring * flat;
        gasp = 1;
        events.emit('felt', { how: 'spring', strength: clamp(flat) });
      }
      flat = 0;
    }
    pressedNow = false;

    comfort.update(dt, gotchii.soothe);
    if (dress.hat > 0.5 || dress.sock > 0.5) hair.hairdo.press(dt);
    kept.update(dt);
    dress.update(dt, { soothe: gotchii.soothe, say: dressed });
    body.glow.update(dt);
    const { lean: onIt, shrugs } = CARE.comfort.rabbit;
    const leans = comfort.fort ? null : comfort.wall ?? comfort.company; // in a fort he would lift the blanket
    against.lerp(leans ? q.set(leans.x, 0, leans.z).applyQuaternion(turnBack.copy(upright).invert()).multiplyScalar(comfort.wall ? CARE.comfort.wall.lean : onIt) : q.set(0, 0, 0), 1 - Math.exp(-1.8 * dt));
    if (comfort.sulk < 0.5) shrugAt = time + 1.5;
    else if (time > shrugAt) {
      // He would have it off.
      shrugAt = time + between(...shrugs);
      shape.leanX.v += (rng() < 0.5 ? -1 : 1) * 1.3;
      shape.tall.v -= 1.2;
      events.emit('felt', { how: 'sulk' });
    }
    if (time > answerAt) {
      answerAt = Infinity;
      shape.tall.v += 1.8;
      gasp = Math.max(gasp, 0.7);
      events.emit('felt', { how: 'play', strength: 0.5 });
    }
    const settles = Math.max(comfort.settled, dress.settles);
    const ease = Math.max(calm, settles, 0.8 * hush);
    const still = gotchii.asleep || dress.dozing ? 1 : 0;
    // Asleep and settled he breathes slower and deeper still.
    const rate = (still ? lerp(0.14, 0.1, settles) : lerp(0.34, 0.22, ease)) * (1 - 0.92 * Math.max(dress.frozen, groom.still)) * (shape.pace ?? 1);
    breath += dt * rate * Math.PI * 2;
    // In quick, out slowly.
    const wave = Math.sin(breath + 0.45 * Math.sin(breath));
    Object.assign(shape, { wave, sleeps: !!still });
    shape.inflate = 1 + wave * (still ? 0.032 : lerp(0.011, 0.02, settles));

    if (time > twitchAt && !still && !turning() && settles < 0.4 && hush < 0.5 && !dress.blind && groom.still < 0.2) {
      shape.dent(direction(between(-90, 90), between(-10, 60)), { dent: -0.7, width: 0.06, hold: 0.1 });
      shape.leanX.v += between(-1, 1) * 0.7;
      twitchAt = time + between(7, 21);
    }

    // With the lullaby from side to side, once each way in two bars, wherever it has got to.
    if (comfort.music) rocks = Math.sin((comfort.music.bar % 2 + comfort.music.at) * Math.PI);
    const { goal } = shape;
    goal.tall = 1 + CARE.dress.hat.taller * dress.proud - CARE.dress.crouch * Math.max(dress.frozen, groom.still) - 0.07 * comfort.sulk + (held() ? grab.droop : 0) - (flat ? CARE.reactions.squash.gentle * flat : press.flatten * pressing) + wave * (still ? 0.03 : 0.008);
    goal.wide = held() ? clamp((spread * it.grab.width) / (2 * RADIUS), grip.min, grip.max) : 1;
    wind.lerp(windGoal, 1 - Math.exp(-6 * dt));
    windGoal.multiplyScalar(Math.exp(-9 * dt));
    const { x: goesX, z: goesZ } = toHim(q.copy(velocity));
    goal.leanX = clamp(-goesX * 0.006, -0.3, 0.3) + lean.x + wind.x * CARE.blow.lean + against.x + CARE.comfort.music.sway * comfort.lull * rocks;
    goal.leanZ = clamp(-goesZ * 0.006, -0.3, 0.3) + lean.z + wind.z * CARE.blow.lean + against.z;
    swayGoal.multiplyScalar(Math.exp(-7 * dt)).clampLength(0, 1.6 * (1 - 0.65 * hush));
    p.set(shape.leanX.v * -0.35 + swayGoal.x, clamp(-velocity.y * 0.02, -1, 1.4), shape.leanZ.v * -0.35 + swayGoal.z);
    sway.lerp(p, 1 - Math.exp(-14 * dt));
    shape.grossness = grossness;
    shape.update(dt, resting);

    if (time > gazeAt) lookSomewhere();
  }

  /** The comb in his hair at `point` for as long as `amount` seconds: it snags, or it sets the style. → how much tangle comes out */
  function combed(point, style, amount) {
    const { snags, every, tug, kick, snagged, lowers, soothes, sets } = CARE.hair;
    if (now.tangle <= snags) {
      const { from, to, times } = CARE.wet.eases;
      const damp = now.wet > from && now.wet < to;
      hair.hairdo.comb(dirAt(point), style, amount * sets * (damp ? times : 1));
      for (const [state, rate] of Object.entries(soothes)) gotchii.soothe({ state, amount: rate * amount, by: 'comb' });
      return amount * lowers;
    }
    if (time < snagAt) return 0;
    snagAt = time + every;
    dirAt(point);
    shape.tall.v += kick;
    swayGoal.x += dir.x * kick;
    swayGoal.z += dir.z * kick;
    startBlink(0);
    startBlink(1, 0.06);
    for (const [state, by] of Object.entries(snagged)) gotchii.soothe({ state, amount: by, by: 'comb' });
    events.emit('felt', { how: 'snag' });
    return tug;
  }

  /** The moments of a hat over his eyes: he freezes, falls asleep; and it is light again. */
  function dressed(how) {
    if (how === 'freeze') {
      gasp = Math.max(gasp, 0.7);
      shape.tall.v -= 1.4;
      calm = 0;
    } else if (how === 'peek') {
      startBlink(0, 0.05);
      startBlink(1, 0.2);
      gazeAt = time + 0.7;
    }
    if (how !== 'peek') events.emit('felt', { how });
  }

  /** Now and then, late and not very exactly, the eyes get another place to drift to. */
  function lookSomewhere() {
    gazeAt = time + between(0.8, 3.4);
    if (comfort.sulk > 0.4) {
      // Anywhere but at you.
      const side = rng() < 0.5 ? -1 : 1;
      for (const goal of goals) direction(side * between(38, 60), between(-24, -8), goal);
      return;
    }
    const mood = rng();
    if (mood < 0.72) {
      const centre = gotchii.center(p);
      let nearest = Infinity;
      for (const hand of [game.hands.left, game.hands.right]) {
        hand.markerWorld('palm_center', q);
        const distance = q.distanceTo(centre);
        if (distance >= nearest) continue;
        nearest = distance;
        dir.subVectors(q, centre);
      }
      toHim(dir).normalize();
      // Behind him: he looks round for it, to the side it is on.
      if (dir.z < 0) direction(Math.sign(dir.x || 1) * 75, 25, dir);
    } else if (mood < 0.88) direction(0, 32, dir);
    else direction(between(-60, 60), between(-5, 60), dir);
    for (const goal of goals) goal.copy(dir).add(q.set(between(-0.22, 0.22), between(-0.18, 0.18), 0)).normalize();
  }

  /** 0..1: how shut the blink of eye `i` holds it now. */
  function blinkOf(i, dt) {
    const b = blink[i];
    if (b.t < 0 && time >= b.at) b.t = 0;
    if (b.t < 0) return 0;
    b.t += dt;
    const length = lerp(0.24, 0.6, now.fatigue);
    if (b.t < length) return Math.sin((b.t / length) * Math.PI) ** 0.6;
    b.t = -1;
    // The two eyes do not quite agree on when.
    if (i === 0) {
      b.at = time + between(2.5, 6.5);
      blink[1].at = b.at + between(0, 0.22);
    } else b.at = Math.max(b.at, time + 8);
    return 0;
  }

  function draw(dt) {
    const showSkin = !flipped || turning();
    const showLining = flipped || turning();
    body.update({ care: now, wet: now.wet, grossness, heat: comfort.heat, sweat: comfort.sweat, time, showSkin, showLining, object, camera: game.camera });
    hair.update({ tangle: now.tangle, wet: now.wet, sway, wind, time, covered: Math.max(comfort.top, dress.hat), draped: game.slots.guest('gotchii.top')?.tucks ? comfort.top : 0, veil: Math.max(comfort.veil, dress.sock), visible: showSkin });
    groom.draw(dt, showSkin && comfort.veil < 0.6 && dress.sock < 0.5);
    const chew = chewing > 0 ? 0.32 + 0.32 * Math.sin(time * 13) : 0;
    const slack = now.hunger ** 1.4 * (0.72 + 0.06 * Math.sin(breath));
    face.update(dt, {
      fatigue: now.fatigue, hunger: now.hunger,
      lids: [0, 1].map((i) => Math.max(blinkOf(i, dt), Math.max(calm, comfort.settled, dress.settles) * (i ? 0.36 : 0.3), comfort.sulk * (i ? 0.42 : 0.5), comfort.drowsy * (i ? 1 : 0.88), comfort.glare * (i ? 0.3 : 0.4), dazzled * (i ? 0.75 : 0.5), clamp(-wind.z * 2) * CARE.blow.squint * (i ? 0.8 : 1))),
      wide: clamp(squeeze * 1.1 + pressing * 0.35),
      open: clamp(Math.max(slack, chew, gasp * 0.5, squeeze * 0.7, pressing * 0.4)),
      hooded: dress.blind, masked: dress.sock > 0.5, goals, skinTint: body.skinTint, time, visible: showSkin && comfort.veil < 0.6,
    });
    object.updateMatrixWorld(true);
  }

  /** At rest at a place of the grid, now. Things that lie there make room. */
  function sit(spot) {
    roll = null;
    it.spot = { x: spot.x, z: spot.z, yaw: 0 };
    it.slot = null;
    seated = false;
    object.position.set(spot.x, (scenes.current.supportAt(spot.x, spot.z) ?? 0) + REST_HEIGHT, spot.z);
    object.quaternion.copy(upright);
    lastPosition.copy(object.position);
    velocity.set(0, 0, 0);
    speed = 0;
    falling = false;
    game.objects?.makeRoom?.();
  }
  function spawn() {
    const [x, , z] = scenes.current.spawns.gotchii;
    moved = false;
    sit(alone({ x, z }));
  }
  /** The place nearest to `at` that no fixed prop has. */
  const alone = (at) => placement.find(it, at, { only: () => false }) ?? at;
  events.on('scene', () => {
    if (!held()) spawn();
  });
  spawn();
  game.store.register('gotchii', {
    version: 1,
    save() {
      // Never moved: his place may be another one on another screen.
      const { x, z } = held() || it.slot ? object.position : it.spot;
      const spot = held() || it.slot || moved ? [x, z] : null;
      return { at: scenes.current.id, spot, ...(it.slot && { slot: it.slot }) };
    },
    load(data) {
      // (One of before has his numbers, his hair, the ink on him and his warmth too: they are the game's now, src/game/core.js.)
      if (!(data.spot ?? [0, 0]).every(Number.isFinite)) throw new Error('not numbers');
      // Another view took him to another place meanwhile.
      if (!data.spot || (data.at ?? scenes.current.id) !== scenes.current.id) return spawn();
      sit(alone({ x: data.spot[0], z: data.spot[1] }));
      moved = true;
      // What he sits on is loaded after him; when it is not there, he steps off it in the next frame.
      if (it.fits.some((fit) => fit.slot === data.slot)) {
        Object.assign(it, { slot: data.slot, spot: null });
        seated = true;
      }
    },
  });
  gotchii.update(0);
  return gotchii;
}
