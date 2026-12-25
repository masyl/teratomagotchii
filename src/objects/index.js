import * as THREE from 'three';
import { damp } from '../util/math.js';
import { BED_DEFS } from './bed.js';
import { MOTION, OBJECT_DEFS, holdBy } from './defs.js';
import { createTufts } from './tufts.js';
import { createHairTools } from './hairTools.js';
import { TATTOO_TOOLS } from './tattooTools.js';
import { createDrips } from './Drips.js';
import { FLOOR_DEFS } from './floor.js';
import { CANDIES, JAR } from './jar.js';
import { MIRROR_DEFS } from './mirror.js';
import { createTravel } from './travel.js';
import { WINDOW_DEFS } from './window.js';

/**
 * The care objects (ARCHITECTURE §9.2 to §9.4). The grab system owns a held object's transform; here
 * is everything else: falling and settling, dipping, and using a tool on Gotchii, which only ever
 * happens through gotchii.applyCare.
 */

const UP = new THREE.Vector3(0, 1, 0);
/** The place where objects of places not built yet are tried (ARCHITECTURE §9.5). */
const TRIED_AT = 'desk';

/** What takes two hands, while the other one has something too: upright, by its side. half: half as wide as it is, cm. */
const BY_ITS_SIDE = (half) => holdBy({ at: [3.4, 1.5, -half - 0.2], x: [0, 1, 0], up: [-1, 0, 0] });

export function createObjects(game) {
  const { scenes, interactables, world, events, placement, slots } = game;
  const drips = createDrips(game);
  const tufts = createTufts(game);
  const hairTools = createHairTools(game);
  const tattooTools = createHairTools(game, TATTOO_TOOLS);
  let time = 0;

  const _v = new THREE.Vector3();
  const _surface = new THREE.Vector3();
  const _mouth = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _m = new THREE.Matrix4();
  const _seat = new THREE.Vector3();
  const _one = new THREE.Vector3();
  const _sphere = new THREE.Sphere();
  const _plane = new THREE.Plane();

  /** Every object there is, and those that are here: each place has its own. One whose place is not built yet is here only when it is tried on the desk (§9.5). */
  const catalog = [...OBJECT_DEFS, JAR, ...BED_DEFS, ...FLOOR_DEFS, ...MIRROR_DEFS, ...WINDOW_DEFS, ...CANDIES].map(createObject);
  const list = [];
  /** Things that another one made (`def.made`: photos) and that found no room: thing → its saved entry. Tried again at the next load or reset. */
  const away = new Map();
  const get = (id) => list.find((it) => it.id === id);
  /** What is saved of the things of the other places, by place: they are nowhere until the player is back there. */
  let kept = {};
  /** The scene says where it goes. */
  const isListed = (it) => it.id in scenes.current.spawns;
  /** On a bare stage (`game.stage`, ARCHITECTURE §10.8) no thing is at home that is not listed, and every one can come. */
  const isBare = !!game.stage;
  /** What another thing makes (`def.made`) belongs nowhere: it is where it was left. */
  const isHome = (it) => !it.def.made && !it.def.of && (isListed(it) || (!isBare && it.def.home === scenes.current.id));
  /** Its own place is not built yet: then it can be tried on the desk. */
  const isHomeless = (it) => !it.def.made && !it.def.of && (isBare || !scenes.list().includes(it.def.home));
  const isTried = (it) => scenes.current.id === TRIED_AT && isHomeless(it) && !isHome(it);
  /** A piece of another thing (a candy of the jar): in that thing, or out on its own at the same place. */
  const isPiece = (it) => !!it.def.of;
  const travel = createTravel({ scenes, slots, list, kept: () => kept, isHome, triedAt: TRIED_AT });
  for (const it of catalog) if (isHome(it)) appear(it);

  function createObject(def) {
    const object3D = new THREE.Group();
    object3D.name = def.id;
    const body = def.build();
    object3D.add(body);
    const it = {
      id: def.id,
      kind: 'object',
      nameKey: def.nameKey,
      object3D,
      /** In a slot it is found by the part that sticks out, so its host can still be pointed at. */
      get pickRadius() {
        return slots.fitOf(it, it.slot)?.pick.radius ?? def.pickRadius;
      },
      pickCenter(target) {
        const pick = slots.fitOf(it, it.slot)?.pick;
        if (!pick) return object3D.getWorldPosition(target);
        object3D.updateMatrixWorld(true);
        return object3D.localToWorld(target.fromArray(pick.at));
      },
      grab: { forceMode: null, depthBias: 0, ...def.grab, ...(def.grab.hands === 'two' && { pose: { one: 'grip', ...def.grab.pose }, hold: { one: BY_ITS_SIDE(def.footprint.half[0]), ...def.grab.hold } }) },
      /** The hands that hold it: none, also before it is in the room for the first time. */
      heldBy: [],
      /** In a hand it goes along to another place (§10); a piece of another thing does not. */
      travels: !def.of,
      touch: null,
      footprint: { middle: def.rest, ...def.footprint },
      /** Where it lies, or is on its way to: { x, z, yaw }; null when it is nowhere on the grid. */
      spot: null,
      /** The slot of another thing it sits in, or is on its way to ('bowl.mush'), instead of a spot (§8.2). */
      slot: null,
      slots: def.slots,
      /** Where its slots are: its body, which stays upright in a hand. */
      seat: (name, target) => (object3D.updateMatrixWorld(true), target.copy(body.matrixWorld)),
      fits: def.fits,
      /** The turn it would lie down with. */
      restYaw: () => pointing(it),
      def,
      /** Wet, or full, and how much of it there is, 0..1: as the game has it (`fill`). */
      flags: def.takes ? { [def.takes.flag]: false } : {},
      charge: 0,
      body,
      /** World position of the working point: what a hand should bring to the target. */
      tipWorld: (target = new THREE.Vector3()) => {
        object3D.updateMatrixWorld(true);
        return body.localToWorld(target.fromArray((game.near?.on && def.closeWork?.tip) || (def.tip ?? [0, 0, 0])));
      },
      onGrab: () => {
        it.lastTip = null;
        it.pulledFrom = def.startles ? slots.hostOf(it) : null;
        const { says } = slots.fitOf(it, it.slot) ?? {};
        if (says) events.emit('act', { id: it.id, what: says.out });
        // Taken out of the water or the mush, it comes out as it does after a dip.
        it.dipped = !!it.slot && inContent(it);
        it.slot = null;
        it.spread = 1;
        it.speed = 0;
        it.heldFor = 0;
      },
      onHeld: ({ spread }) => {
        it.spread = spread;
      },
      onRelease: (how = {}) => release(it, how.spot, how),
      // Own state.
      spread: 1,
      fall: 0,
      yaw: 0,
      lying: true,
      /** Whether it has left the place it had at the start. */
      moved: false,
      /** Something stands between it and its place. */
      hops: false,
      /** Let go and not down yet. */
      falling: false,
      lastTip: null,
      speed: 0,
      heldFor: 0,
      offered: false,
      /** The thing it was just taken off, while that may still startle it. */
      pulledFrom: null,
      dipped: false,
      nextDrip: 0,
    };
    // What it does by itself (floor.js, §9.6).
    it.own = def.behave?.(game, it) ?? {};
    if (it.own.action) Object.assign(it, { onAction: (name, how) => name === 'primary' && it.own.action(how), actionKey: it.own.actionKey });
    Object.assign(it, it.own.thing);
    if (def.opening) it.surfacePoint = (ray, target) => openingPoint(it, ray, target);
    return it;
  }

  function appear(it) {
    list.push(it);
    list.sort((a, b) => catalog.indexOf(a) - catalog.indexOf(b));
    world.add(it.object3D);
    interactables.add(it);
  }

  function remove(it) {
    it.spot = it.slot = null;
    list.splice(list.indexOf(it), 1);
    interactables.remove(it.id);
    it.object3D.removeFromParent();
    it.own.gone?.();
  }

  /** The hands let it go, what sits in it steps out, and it is gone. */
  function vanish(it) {
    for (const side of [...it.heldBy]) game.controls?.drop(side, { force: true });
    remove(it);
    for (const guest of slots.guests(it)) if (guest.kind === 'object') slipOff(guest);
    else guest.stepOff();
  }

  /** Back to where it belongs, as at the start: it finds no room here. One that is only tried here is gone. */
  function sendHome(it) {
    tellHome(it);
    vanish(it);
    waitOnDesk(it);
  }

  /** It was carried here, and goes back by itself: the player is told where to. */
  function tellHome(it) {
    if (travel.isCarried(it)) events.emit('home', { id: it.id, nameKey: it.nameKey, to: travel.placeOf(it) });
  }

  /** One whose own place is not built yet waits on the desk, when that is not here. */
  function waitOnDesk(it) {
    if (isHomeless(it) && scenes.current.id !== TRIED_AT) (kept[TRIED_AT] ??= {})[it.id] ??= { spot: null };
  }

  /** Whether one that can be tried is on the desk, or was carried from there, seen from anywhere. */
  const isOut = (it) => list.includes(it) || travel.elsewhere(it) || !!kept[TRIED_AT]?.[it.id];

  /** Put an object whose own place is not built yet on the desk → whether there was room for it. From elsewhere: it is there when the player is back. */
  function spawn(id) {
    const it = catalog.find((it) => it.id === id);
    if (it && isHomeless(it) && isOut(it)) return true;
    if (it && scenes.current.id !== TRIED_AT && isHomeless(it)) {
      waitOnDesk(it);
      return true;
    }
    if (!it || !isTried(it)) return false;
    appear(it);
    arrange(new Map([[it, home(it)]]));
    return list.includes(it);
  }

  /** A piece comes out of its thing at `at`, world, and moves by itself from there → it, or null. */
  function emerge(id, at) {
    const it = catalog.find((it) => it.id === id);
    if (!it || !isPiece(it) || list.includes(it)) return null;
    appear(it);
    it.object3D.position.copy(at);
    it.object3D.quaternion.identity();
    it.body.quaternion.identity();
    Object.assign(it, { spot: null, slot: null, moved: true, lying: false, falling: true, hops: false, fall: 0, yaw: 0 });
    return it;
  }

  function unspawn(id) {
    if (catalog.find((it) => it.id === id)?.def.made) return;
    for (const [place, things] of Object.entries(kept)) if (place === TRIED_AT || things[id]?.carried) delete things[id];
    const it = get(id);
    if (it && !isHome(it)) vanish(it);
  }

  // Things that another one makes (§9.8). There is a fixed number of each kind; each is, once it was made, where it was left.

  /** Those of the kind `made` that are still to be made. */
  const stock = (made) => catalog.filter((it) => it.def.made === made && !list.includes(it) && !away.has(it) && !Object.values(kept).some((things) => things[it.id]));

  /** The next one of a kind, in a slot of the thing that makes it → it. */
  function produce(made, { slot, own }) {
    const [it] = stock(made);
    appear(it);
    lay(it, { spot: { slot }, moved: true, own });
    events.emit('made', { id: it.id });
    return it;
  }

  /** The top of a pile of its kind that lies on the table → that slot, or null. */
  function pileFor(it) {
    const under = it.def.made && list.find((other) => other !== it && other.def.made === it.def.made && (other.spot || other.slot) && slots.open(it, `${other.id}.over`));
    return under ? `${under.id}.over` : null;
  }

  /** Out of its slot, onto the others of its kind, or else to the free place nearest to `at` → false: there is none, and it stays. */
  function setAside(it, at) {
    const pile = pileFor(it);
    const spot = pile ? { slot: pile } : placement.find(it, { ...at, yaw: 0 });
    if (!spot) return false;
    it.slot = null;
    release(it, spot);
    it.hops = true;
    return true;
  }

  /** Not here, but kept. */
  function putAway(it, { x, z, yaw = 0, own }) {
    vanish(it);
    away.set(it, { spot: [x, z, yaw], own });
  }

  /** Gone for good: only what was made. */
  function discard(id) {
    const it = catalog.find((it) => it.id === id && it.def.made);
    if (!it) return;
    away.delete(it);
    for (const things of Object.values(kept)) delete things[id];
    if (list.includes(it)) vanish(it);
    events.emit('unmade', { id });
  }

  /** A container is pointed at on the surface of its content, else on its pick sphere. */
  function openingPoint(it, ray, target) {
    const { y, radius } = it.def.opening;
    it.object3D.updateMatrixWorld(true);
    it.body.localToWorld(_surface.set(0, y, 0));
    _plane.setFromNormalAndCoplanarPoint(UP, _surface);
    if (ray.intersectPlane(_plane, _v) && _v.distanceTo(_surface) < radius) return target.copy(_v);
    it.pickCenter(_sphere.center);
    _sphere.radius = it.pickRadius;
    return ray.intersectSphere(_sphere, target) ?? target.copy(_sphere.center);
  }

  /** The turn a held thing lies down with: the direction it points in (or none, when it stands on its end). */
  function pointing(it) {
    _v.set(1, 0, 0).applyQuaternion(it.body.quaternion).applyQuaternion(it.object3D.quaternion);
    return Math.hypot(_v.x, _v.z) > 0.3 ? Math.atan2(-_v.z, _v.x) : 0;
  }

  /** Let go: it goes to `spot`, or to the nearest free place. */
  function release(it, spot, how = {}) {
    const { position } = it.object3D;
    it.yaw = pointing(it);
    it.object3D.quaternion.multiply(it.body.quaternion);
    it.body.quaternion.identity();
    it.falling = true;
    it.lying = false;
    it.fall = 0;
    it.moved = true;
    if (spot?.slot) {
      Object.assign(it, { slot: spot.slot, spot: null });
      it.own.release?.({ ...how, spot });
      return;
    }
    if (spot) spot = { x: spot.x, z: spot.z, yaw: spot.yaw };
    it.spot = spot ?? placement.find(it, { x: position.x, z: position.z, yaw: it.yaw });
    if (it.spot) it.yaw = it.spot.yaw;
    it.hops = !!it.spot && placement.crosses(it, position, it.spot);
    it.own.release?.({ ...how, spot: it.spot });
  }

  /** Whether the slot it is in is the content of the container that it takes from. */
  const inContent = (it) => !!slots.fitOf(it, it.slot)?.content;

  /** Into its slot: over it first, then down. From then on it goes where its host goes. */
  function sit(it, dt) {
    const { position, quaternion } = it.object3D;
    slots.matrix(it, it.slot, _m).decompose(_seat, _q, _one);
    if (!it.lying) {
      const ease = 1 - Math.exp(-MOTION.settle * dt);
      position.x += (_seat.x - position.x) * ease;
      position.z += (_seat.z - position.z) * ease;
      quaternion.slerp(_q, ease);
      if (Math.hypot(position.x - _seat.x, position.z - _seat.z) > 1) {
        position.y = Math.max(position.y, damp(position.y, _seat.y + MOTION.over, MOTION.settle * 2, dt));
        return;
      }
      it.fall += MOTION.gravity * dt;
      position.y = Math.max(_seat.y, position.y - it.fall * dt);
      if (position.y > _seat.y) return;
      if (it.falling) arrive(it);
      if (quaternion.angleTo(_q) > 0.02 || Math.hypot(position.x - _seat.x, position.z - _seat.z) > 0.05) return;
      it.lying = true;
    }
    position.copy(_seat);
    quaternion.copy(_q);
    it.object3D.updateMatrixWorld(true);
  }

  /** It is in its slot: in the water, or in the mush, it goes in like a dip. (That it is wet of it the game says.) */
  function arrive(it) {
    const { id, fall: speed } = it;
    it.falling = false;
    it.fall = 0;
    if (!inContent(it)) {
      const { says } = slots.fitOf(it, it.slot) ?? {};
      if (says) events.emit('act', { id, what: says.in });
      else events.emit('land', { id, speed });
      return;
    }
    const host = slots.hostOf(it);
    if (!it.dipped) events.emit('dip', { id, into: host.id, dipped: true, speed });
    it.dipped = true;
    if (it.def.of === host.id) host.own.receive(it);
  }

  /** share: 0 is empty, or dry. Only the game says so (src/views/three/props.js). */
  function fill(it, share) {
    it.flags[it.def.takes.flag] = share > 0;
    it.charge = share;
  }

  /** Out of its slot, onto the table: over the thing it sat on. */
  function slipOff(it) {
    it.slot = null;
    release(it, null);
    it.hops = true;
    if (it.spot || it.slot) return;
    const pile = pileFor(it);
    if (pile) it.slot = pile;
    else if (it.def.made) putAway(it, { x: it.object3D.position.x, z: it.object3D.position.z, own: it.own.save?.() });
    else if (isListed(it)) reset({ keep: true }); // no room at all
    else sendHome(it);
  }

  /** Down onto its place, turning upright on the way; over what stands between, not through it. */
  function drop(it, dt) {
    if (!it.spot) return; // no room for it: only a reset lets go then, and lays it down itself
    const { position, quaternion } = it.object3D;
    const { x, z } = it.spot;
    const floor = (scenes.current.supportAt(x, z) ?? 0) + it.def.rest;
    position.x = damp(position.x, x, MOTION.settle, dt);
    position.z = damp(position.z, z, MOTION.settle, dt);
    _q.setFromAxisAngle(UP, it.yaw);
    quaternion.slerp(_q, 1 - Math.exp(-MOTION.settle * dt));

    if (it.hops && Math.hypot(position.x - x, position.z - z) > 1) {
      position.y = Math.max(position.y, damp(position.y, floor + MOTION.hop, MOTION.settle * 2, dt));
      return;
    }
    it.fall += MOTION.gravity * dt;
    position.y = Math.max(floor, position.y - it.fall * dt);
    if (position.y > floor) return;
    if (it.falling) events.emit('land', { id: it.id, speed: it.fall });
    it.falling = false;
    it.fall = 0;
    if (quaternion.angleTo(_q) > 0.01 || Math.hypot(position.x - x, position.z - z) > 0.02) return;
    quaternion.copy(_q);
    position.set(x, floor, z);
    it.lying = true;
  }

  /** Is the tip in the content of the container (or just over it)? */
  function isDipped(tip, container) {
    const { y, radius, slack } = container.def.opening;
    container.object3D.updateMatrixWorld(true);
    const p = container.body.worldToLocal(_v.copy(tip));
    return Math.hypot(p.x, p.z) < radius && p.y < y + slack && p.y > -container.def.rest;
  }

  function dip(it, tip) {
    const { takes } = it.def;
    const container = get(takes.from);
    if (!container) return; // it is at another place
    const dipped = isDipped(tip, container);
    if (dipped && !it.dipped && container.def.gives === 'wet') drips.emit(tip, { count: 5, burst: 45 });
    if (dipped !== it.dipped) events.emit('dip', { id: it.id, into: container.id, dipped, speed: it.speed });
    it.dipped = dipped;
  }

  /** A held tool against Gotchii; `tip` moved since the last frame. */
  function use(it, tip, dt) {
    const { def, flags } = it;
    const { gotchii } = game;
    const has = !def.needs || flags[def.needs];
    /** Without what it needs it does nothing; what it is about is told all the same. */
    const care = (what) => (has ? gotchii.applyCare({ kind: def.use.kind, tool: it.id, speed: it.speed, ...what }) : events.emit('vain', { kind: def.use.kind, tool: it.id }));
    if (!def.use.rub) {
      const near = tip.distanceTo(gotchii.mouthWorld(_mouth)) < def.use.reach;
      // One offer each time it comes near. Both are deeds: the game says that the spoon is empty once he has had it, the candy is gone at once.
      if (near && !it.offered && care({ amount: def.use.amount, point: _mouth.clone() }) > 0) it.own.used?.();
      it.offered = near;
      return;
    }
    if (it.speed < MOTION.rubSpeed * (game.near?.on ? 0.55 : 1)) return; // the same move of the mouse is a smaller one there
    const contact = gotchii.contact(tip, def.tipRadius);
    if (!contact) return;
    // Inside out he has no hair. Without one left the brush goes over his bare head, and that is a deed too: no story waits for it in vain.
    const isBare = def.use.kind === 'brush' && !gotchii.flipped && gotchii.groom?.isBald;
    if (def.use.zone && contact.zone !== def.use.zone && !isBare) return void (gotchii.flipped && events.emit('vain', { kind: def.use.kind, tool: it.id }));
    care({ amount: def.use.rate * dt, point: contact.point, ...it.own.how?.() });
  }

  /** Far away from him within a moment: pulled off suddenly. */
  function whisk(it) {
    const from = it.pulledFrom;
    const { position } = it.object3D;
    from.pickCenter(_v);
    if (it.heldFor > MOTION.whisk.time) it.pulledFrom = null;
    else if (Math.hypot(position.x - _v.x, position.z - _v.z) > MOTION.whisk.reach) {
      it.pulledFrom = null;
      from.startle?.();
    }
  }

  function handle(it, dt) {
    const { def, body } = it;
    // Bowl and towel stay upright in one hand, whatever the hand's turn.
    if (def.level && it.heldBy.length === 1) body.quaternion.copy(it.object3D.quaternion).invert();
    else body.quaternion.identity();
    it.heldFor += dt;
    if (it.pulledFrom) whisk(it);
    it.own.held?.(dt);
    if (!def.use || def.use.own || it.heldFor < MOTION.pickUp) return;

    const tip = it.tipWorld();
    const speed = it.lastTip ? tip.distanceTo(it.lastTip) / dt : 0;
    it.lastTip = tip;
    it.speed = damp(it.speed, speed, MOTION.rubSmoothing, dt);
    if (def.takes) dip(it, tip);
    use(it, tip, dt);

    if (!it.flags.wet) return;
    it.nextDrip -= dt;
    if (it.nextDrip > 0) return;
    it.nextDrip = MOTION.dripEvery * (2 - it.charge);
    drips.emit(tip);
  }

  function show(it) {
    it.body.userData.show?.({
      flags: it.flags,
      charge: it.charge,
      hold: [null, 'one', 'two'][it.heldBy.length],
      lies: it.slot,
      width: (it.def.grab.width ?? 0) * it.spread,
      time,
      swell: slots.hostOf(it)?.swell?.(),
      larger: slots.hostOf(it)?.larger?.(),
      ...it.own.view?.(),
    });
  }

  /**
   * Everything of this place back where it was at the start, from wherever it was carried to, and what was carried here back to its own
   * place; Gotchii goes back to his too when he sits on one of them. `keep`, when things find no room: what the hands hold stays there, and what is elsewhere too.
   */
  function reset({ keep = false } = {}) {
    if (!keep) for (const it of list) for (const side of [...it.heldBy]) game.controls?.drop(side, { force: true });
    const along = travel.along({ worn: keep });
    for (const it of [...list]) {
      if (!travel.isCarried(it) || along.has(it)) continue;
      for (const guest of slots.guests(it)) if (guest.kind === 'object') guest.slot = null; // each gets its place below
      if (keep) tellHome(it);
      remove(it);
      waitOnDesk(it);
    }
    // What does not outlast a reset (`def.swept`).
    if (!keep) for (const { id, def } of [...list]) if (def.swept) discard(id);
    // The pieces are back in their things.
    for (const it of [...list]) if (isPiece(it) && !along.has(it)) vanish(it);
    for (const it of list) if (!along.has(it)) it.own.prepare?.();
    const back = keep ? [] : travel.recall(catalog);
    for (const things of Object.values(kept)) for (const it of catalog) if (back.includes(it.def.of)) delete things[it.id];
    // Those too that found no room before.
    for (const it of catalog) if (((isHome(it) && !travel.elsewhere(it)) || back.includes(it.id)) && !list.includes(it)) appear(it);
    const free = list.filter((it) => !it.heldBy.length && !along.has(it)); // else the grab system still has it
    const homes = new Map(free.map((it) => [it, home(it)]));
    for (const [it, { spot: [x, z, yaw], own }] of away) {
      appear(it);
      homes.set(it, { x, z, yaw, own, moved: true, late: true });
    }
    away.clear();
    const him = interactables.get('gotchii');
    if (him?.slot || (him && free.some((it) => !homes.get(it).late && !homes.get(it).slot && placement.clash(it, homes.get(it), him)))) game.gotchii?.goHome?.();
    arrange(homes);
  }

  /** What was made has no place of its own: a reset leaves it where it is, as it is, or near there when the others need the room. */
  function stays(it) {
    const { x, z } = it.spot ?? it.object3D.position;
    return { x, z, yaw: it.spot?.yaw ?? 0, slot: it.slot, moved: true, late: true, own: it.own.save?.() };
  }

  /** Its place at the start, on this screen. One that the scene gives none (it is tried here, or just belongs here) goes where there is room, after the others. */
  function home(it) {
    if (it.def.made) return stays(it);
    if (!isListed(it)) return { x: 0, z: 10, ...it.def.desk, yaw: 0, moved: false, late: true };
    const [x, , z] = scenes.current.spawns[it.id];
    return { x, z, yaw: THREE.MathUtils.degToRad(it.def.yaw ?? 0), slot: scenes.current.seats?.[it.id], moved: false };
  }

  const area = (it) => it.footprint.half[0] * it.footprint.half[1];
  /** The basin, the bowl, the pillow: on a small screen there may be no other place for one, so what is put there by the list goes next to it. */
  const isLarge = (it) => area(it) > 36;

  /**
   * Lay things down at rest, each at the place it asks for (`places`: thing → { x, z, yaw, slot, moved, own }), or
   * the nearest free one: first those that get what they ask for, of these the ones that were put there and the large ones, by size, and then the small ones that nobody moved, last what sits in another thing, and what
   * is `late`. → false when one found no room; one that the scene gives no place is not there then instead.
   */
  function arrange(places) {
    for (const [it, { own }] of places) {
      it.spot = it.slot = null;
      try {
        it.own.prepare?.(own);
      } catch (err) {
        if (!own) throw err;
        console.warn(`[ttg] what was saved of "${it.id}" is ignored, it goes to its own place:`, err);
        it.own.prepare();
        places.set(it, home(it));
      }
    }
    const waiting = [];
    const seated = [];
    const put = (it, place, spot, moved) => lay(it, { ...place, spot, moved });
    const goesAside = ([it, { moved }]) => !moved && !isLarge(it);
    for (const [it, place] of [...places].sort((one, other) => goesAside(one) - goesAside(other) || area(other[0]) - area(one[0]))) {
      if (place.slot) {
        seated.push([it, place]);
        continue;
      }
      const spot = place.late ? null : placement.find(it, place);
      if (spot && Math.hypot(spot.x - place.x, spot.z - place.z) < 0.01) put(it, place, spot, place.moved);
      else waiting.push([it, place]);
    }
    let fits = true;
    while (seated.length) {
      // A host before what sits in it, and what has room now before what finds it only then: the sock before the bottle in it.
      const ready = seated.map(([, { slot }]) => !seated.some(([host]) => slot.startsWith(`${host.id}.`)));
      const open = seated.findIndex(([it, { slot }], i) => ready[i] && slots.open(it, slot));
      const first = open < 0 ? ready.indexOf(true) : open;
      const [[it, place]] = seated.splice(Math.max(0, first), 1);
      if (it.def.of && place.slot.startsWith(`${it.def.of}.`)) vanish(it); // on its way back in
      else if (slots.open(it, place.slot)) put(it, place, { slot: place.slot }, place.moved);
      else waiting.push([it, place]);
    }
    for (const [it, place] of waiting.sort(([, a], [, b]) => !!a.late - !!b.late)) {
      const spot = placement.find(it, place);
      const pile = !spot && pileFor(it);
      if (spot || pile) put(it, place, spot ?? { slot: pile }, !place.late);
      else if (it.def.made) putAway(it, place);
      else if (under(it, place)) continue;
      else if (isListed(it)) fits = false;
      else sendHome(it);
    }
    return fits;
  }

  /** No squares are left for it, but Gotchii can sit on it: then it takes his, and he sits on top. → whether it did */
  function under(it, place) {
    const him = interactables.get('gotchii');
    if (!it.slots?.seat || !him?.spot || him.heldBy.length) return false;
    lay(it, { ...place, spot: { ...him.spot, yaw: 0 }, moved: !place.late });
    him.sitOn(`${it.id}.seat`);
    return true;
  }

  /** Put it there now, at rest. */
  function lay(it, { spot, moved, own }) {
    const { slot = null, x, z, yaw = 0 } = spot;
    if (slot) slots.matrix(it, slot, _m).decompose(it.object3D.position, it.object3D.quaternion, _one);
    else {
      it.object3D.position.set(x, (scenes.current.supportAt(x, z) ?? 0) + it.def.rest, z);
      it.object3D.quaternion.setFromAxisAngle(UP, yaw);
    }
    it.body.quaternion.identity();
    Object.assign(it, { spot: slot ? null : spot, slot, moved, fall: 0, yaw, lying: true, falling: false, lastTip: null, dipped: false, offered: false });
    it.own.lay?.(own);
    show(it);
  }

  /** The place of this room where it is: here, where it was left, or its own. */
  const placeOf = (it) => (isBare || list.includes(it) || away.has(it) ? scenes.current.id : (Object.keys(kept).find((place) => kept[place][it.id]?.carried || (it.def.made && kept[place][it.id])) ?? travel.placeOf(it)));
  /** Whether there is such a thing: one that another makes is nowhere before. */
  const isThere = (it) => !it.def.made || list.includes(it) || away.has(it) || Object.values(kept).some((things) => things[it.id]);

  /** The game has it lie at that place, whoever put it there: here at its own place or, brought along, at the nearest free one. A hand that holds it lets it go there. slot: the one it lies in there; null: in none. near: { x, z, yaw }, as near to that as there is room. */
  function lieAt(it, place, { slot: into, near } = {}) {
    const isHeld = it.heldBy.length > 0;
    if (place === scenes.current.id && isHeld) {
      const { x, z, yaw, slot: own } = home(it);
      const slot = into !== undefined ? into : near ? null : own;
      const spot = slot && slots.open(it, slot) ? { slot } : placement.find(it, near ?? { x, z, yaw });
      game.controls?.drop(it.heldBy[0], { force: true, spot });
      if (!it.spot && !it.slot) reset({ keep: true }); // no room at all
      return;
    }
    if (place === scenes.current.id && list.includes(it)) return void ((into !== undefined || near) && move(it, into, near));
    if (list.includes(it)) vanish(it);
    away.delete(it);
    for (const things of Object.values(kept)) delete things[it.id];
    if (place !== scenes.current.id) {
      if (place !== travel.placeOf(it)) (kept[place] ??= {})[it.id] = { spot: null, carried: true };
      else if (it.def.made) (kept[place] ??= {})[it.id] = { spot: null };
      return;
    }
    appear(it);
    if (!arrange(new Map([[it, { ...home(it), ...(near && { ...near, slot: null, moved: true }), ...(into !== undefined && { slot: into }) }]]))) reset({ keep: true });
  }

  /** Out of the slot it is in, and into another one, when that takes it, or near a place on the table; null: onto the table. */
  function move(it, slot, near) {
    const was = it.slot;
    const spot = near && placement.find(it, near);
    if (spot) {
      it.slot = null;
      return void release(it, spot);
    }
    if (slot === null) return void (was && slipOff(it));
    it.slot = null;
    if (slots.open(it, slot)) release(it, { slot });
    else it.slot = was;
  }

  /** Gotchii sits down where some of them lie: they go to the nearest free places. */
  function makeRoom() {
    const him = interactables.get('gotchii');
    const places = new Map();
    for (const it of list) if (placement.clash(it, placement.standing(it), him)) places.set(it, { ...it.spot, moved: true, own: it.own.save?.() });
    if (places.size && !arrange(places)) reset({ keep: true });
  }

  /** What is kept of it: a thing in the hand is kept as lying near where it is, one in the air where it goes. Where a thing of the game lies the game keeps (src/views/three/lies.js). */
  function saved(it) {
    const { x, z } = it.object3D.position;
    const held = it.heldBy.length > 0;
    // The list of the game has it.
    const isKnown = !held && !!game.lies?.of(it.id);
    const spot = held || !it.spot ? [x, z, pointing(it)] : [it.spot.x, it.spot.z, it.spot.yaw];
    // Never moved: its place may be another one on another screen. In a slot: that, and where it is, should the slot be gone.
    return { spot: !isKnown && (held || it.moved || !isListed(it)) ? spot : null, ...(it.slot && !isKnown && { slot: it.slot }), ...(it.own.save && { own: it.own.save() }), ...(travel.isCarried(it) && { carried: true }) };
  }

  const savedList = () => Object.fromEntries([...list.map((it) => [it.id, saved(it)]), ...[...away].map(([it, entry]) => [it.id, entry])]);

  /** The things of this place as `data` says (thing id → what `saved` gave), those it does not know as at the start. What the hands brought stays in them. */
  function settle(data) {
    away.clear();
    const along = travel.along();
    for (const it of [...list]) if (!along.has(it) && travel.elsewhere(it)) remove(it);
    for (const it of catalog) if (((isHome(it) && !travel.elsewhere(it)) || (data[it.id] && (isTried(it) || it.def.made || isPiece(it) || data[it.id].carried))) && !list.includes(it)) appear(it);
    const places = new Map(list.filter((it) => !along.has(it)).map((it) => {
      const { spot, slot, own } = data[it.id] ?? {};
      // Of a thing of the game its list says where it lies (src/views/three/lies.js), and what is kept here only of the others.
      const lies = game.lies?.of(it.id);
      // (In which way it is on him is the picture's.)
      const isUnmoved = !it.def.made && isListed(it) && !slot?.startsWith('gotchii.') && game.lies?.isHome(it.id);
      const place = lies ? { ...lies, moved: true } : spot && !isUnmoved ? { x: spot[0], z: spot[1], yaw: spot[2], slot, moved: true } : home(it);
      return [it, { ...place, own }];
    }));
    if (!arrange(places)) reset({ keep: true });
  }

  /** What was kept of the place we are at. */
  function takeKept() {
    const data = kept[scenes.current.id] ?? {};
    delete kept[scenes.current.id];
    return data;
  }

  // Gotchii goes with the player, and so does what the hands hold, with what sits in it. The rest stays: what is on him or under his blanket is left where he sat.
  // But for what he wears: it stays on him.
  let left = false;
  events.on('scene:leave', ({ id }) => {
    const him = interactables.get('gotchii');
    const along = travel.along();
    const data = savedList();
    for (const it of list) if (him && slots.hosts(it).includes(him)) delete data[it.id].slot;
    // Its pieces that lie about are in it again.
    for (const it of list) if (along.has(it) || [...along].some((host) => host.id === it.def.of)) delete data[it.id];
    kept[id] = data;
    away.clear();
    for (const it of [...list]) if (!along.has(it)) remove(it);
    for (const it of along) {
      Object.assign(it, { lastTip: null, speed: 0, pulledFrom: null });
      it.own.cut?.();
    }
    left = true;
  });
  // He sits there already. (After a cut to the same place nothing was put away.)
  events.on('scene', () => {
    if (!left) return;
    left = false;
    settle(takeKept());
  });

  reset();
  /** What the address wants to try. */
  const asked = game.settings.get('spawn') ?? [];
  for (const id of asked) if (!spawn(id)) console.warn(`[ttg] spawn: "${id}" is not an object to try here, or there is no room for it`);
  game.store.register('objects', {
    version: 1,
    // The things of this place, `at`, and those of the others. A save without `at` is from when there was only the desk.
    save: () => ({ ...savedList(), at: scenes.current.id, ...(Object.keys(kept).length && { elsewhere: { ...kept } }) }),
    load({ at = 'desk', elsewhere = {}, ...here }) {
      const all = { ...elsewhere, [at]: here };
      for (const things of Object.values(all)) {
        for (const { id } of catalog) {
          if (!things[id]) continue;
          const { spot, slot = '' } = things[id];
          if (typeof slot !== 'string' || !(spot ?? [0, 0, 0]).every(Number.isFinite)) throw new Error(`"${id}" makes no sense`);
        }
      }
      kept = all;
      settle(takeKept());
      if (scenes.current.id !== TRIED_AT) asked.forEach(spawn);
    },
  });
  return {
    list,
    get,
    reset() {
      hairTools.putAway();
      tattooTools.putAway();
      reset();
      tufts.reset();
      events.emit('objects:reset');
    },
    /** Cut hair on the table (tufts.js). */
    tufts,
    /** The razor and the hair cream, in a hand or nowhere (hairTools.js). */
    hairTools,
    /** What puts a water tattoo on him, the same way (tattooTools.js; src/views/three/tattoos/). */
    tattooTools,
    /** How full a thing that is dipped is, 0..1, as the game has it: the sponge, the spoon. */
    fill: (id, share) => void (get(id)?.def.takes && fill(get(id), share)),
    /** The place where a thing is, and the game's word for where it lies (src/views/three/props.js). */
    placeOf: (id) => placeOf(catalog.find((it) => it.id === id)),
    isThere: (id) => catalog.some((it) => it.id === id && isThere(it)),
    /** The place it goes back to. */
    homeOf: (id) => travel.placeOf(catalog.find((it) => it.id === id)),
    lieAt: (id, place, how) => lieAt(catalog.find((it) => it.id === id), place, how),
    makeRoom,
    isLarge,
    spawn,
    unspawn,
    emerge,
    stock,
    /** Where each of the kind `made` is that was made, and its own record: [{ id, place, isHeld, own }]. */
    whereMade: (made) => catalog.filter((it) => it.def.made === made).flatMap((it) => {
      const own = () => it.own.save?.() ?? {};
      if (list.includes(it)) return [{ id: it.id, place: scenes.current.id, isHeld: it.heldBy.length > 0, own: own() }];
      if (away.has(it)) return [{ id: it.id, place: scenes.current.id, isHeld: false, own: away.get(it).own ?? {} }];
      return Object.entries(kept).flatMap(([place, things]) => (things[it.id] ? [{ id: it.id, place, isHeld: false, own: things[it.id].own ?? {} }] : []));
    }),
    produce,
    setAside,
    discard,
    /** The objects whose own place is not built yet, and whether each is on the desk to be tried: [{ id, nameKey, here }]. */
    get toTry() {
      return catalog.filter(isHomeless).map((it) => ({ id: it.id, nameKey: it.nameKey, here: isOut(it) }));
    },
    /** For a bare stage (`game.stage`): every thing there is, here or not; one of them comes at once to `spot` ({ x, z, yaw }), as it is at the start or as `own` says; and it is gone. */
    all: catalog,
    put(it, spot, own) {
      if (!list.includes(it)) appear(it);
      it.own.prepare?.(own);
      lay(it, { spot, moved: true, own });
    },
    takeAway: (it) => list.includes(it) && vanish(it),
    /** What lies at a place that is not its own, wherever that is, but for what the hands hold: [{ id, nameKey, at }]. */
    away: () => travel.away(catalog),
    state: () =>
      list.map((it) => ({ id: it.id, position: it.object3D.position.toArray(), heldBy: [...it.heldBy], slot: it.slot, flags: { ...it.flags } })),
    update(dt) {
      if (dt <= 0) return;
      time += dt;
      for (const it of [...list]) {
        if (it.heldBy.length) handle(it, dt);
        else if (!it.lying && !it.slot && !it.own.move?.(dt)) drop(it, dt);
        if (!it.heldBy.length) it.own.idle?.(dt);
      }
      game.gotchii?.ride?.(); // before what lies over him
      // A slot that is shut lets its guest go: while Gotchii turns, he gives no hold to what lies over him.
      for (const it of [...list]) if (it.slot && !slots.open(it, it.slot)) slipOff(it);
      // After their hosts, which may be on their way too.
      for (const it of [...list]) {
        if (it.slot) sit(it, dt);
        show(it);
      }
      drips.update(dt);
      tufts.update(dt);
    },
  };
}
