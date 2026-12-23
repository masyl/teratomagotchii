import * as THREE from 'three';

/**
 * Places in relation to another thing (ARCHITECTURE §8.2): the spoon in the bowl, the towel over the basin's edge. The
 * host offers slots by name, the guest says which it accepts and how it lies there. Rules, no physics, and nothing is
 * booked: who sits where is read from the guests (`it.slot`).
 */

const D2R = Math.PI / 180;
const ONE = new THREE.Vector3(1, 1, 1);
/** A place beside a thing is this far from its footprint at most, cm. */
const BESIDE = 5;
/** A sponge with this much water needs no more. */
const FULL = 0.9;
/** Wet enough for a towel to have something to do. */
const WET = 0.02;

export function createSlots(game) {
  const { interactables, placement } = game;
  const local = new THREE.Matrix4();
  const euler = new THREE.Euler();
  const at = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const point = new THREE.Vector3();
  const middle = new THREE.Vector3();

  const parse = (id) => {
    const [host, name] = id.split('.');
    return { host: interactables.get(host), name };
  };
  const fitOf = (it, id) => it.fits?.find((fit) => fit.slot === id && !fit.beside);

  /** Where a spot of the pointer is to `host`: 'content', 'side' (on it), 'near' (on the table beside it) or null. */
  function zoneOf(host, spot, reach, through) {
    if (spot.it === host || (through && spot.it && slots.hosts(spot.it).includes(host))) {
      const { opening } = host.def ?? {};
      if (!opening) return 'side';
      host.object3D.updateMatrixWorld(true);
      host.body.worldToLocal(point.copy(spot.point));
      return Math.hypot(point.x, point.z) < opening.radius && Math.abs(point.y - opening.y) < 1.5 ? 'content' : 'side';
    }
    if (spot.it || !reach) return null;
    const there = placement.standing(host);
    if (!there) return null;
    // From the edge of what it covers.
    const [hx, hz] = host.footprint.half;
    const [dx, dz] = [spot.point.x - there.x, spot.point.z - there.z];
    const away = host.footprint.round ? Math.hypot(dx, dz) - hx : Math.hypot(Math.max(0, Math.abs(dx) - hx), Math.max(0, Math.abs(dz) - hz));
    return away < reach ? 'near' : null;
  }

  /** Whether a press with `it` still does something to `host`: then it is used, not left there. */
  function useful(it, host) {
    const { def } = it;
    if (def?.takes?.from === host.id) return !(it.flags[def.takes.flag] && it.charge > FULL);
    if (!host.touch || !def?.use || (host.kind === 'gotchii' && game.gotchii.wrapped)) return false;
    return def.use.kind !== 'dry' || game.gotchii.wet > WET;
  }

  /** On the table beside `host`, on the side the pointer is on; null when that is taken. */
  function beside(it, host, { yaw, front, aims, around }, spot) {
    const there = placement.standing(host);
    if (!there) return null;
    if (front) return before(it, host, spot, there);
    if (aims) return toward(it, host, spot, there);
    if (around) return along(it, host, spot, there);
    const half = Math.abs(Math.round(yaw / 90)) % 2 ? it.footprint.half[1] : it.footprint.half[0];
    const side = Math.sign(spot.point.x - there.x) || 1;
    const wanted = { x: there.x + side * (host.footprint.half[0] + half + 1), z: there.z, yaw: yaw * D2R };
    const place = placement.find(it, wanted);
    if (!place || Math.abs(place.yaw - wanted.yaw) > 0.4) return null;
    const near = Math.abs(place.x - there.x) - host.footprint.half[0] - half < BESIDE && Math.abs(place.z - there.z) < BESIDE + 1;
    return near && (place.x - there.x) * side > 0 ? { ...place, yaw: wanted.yaw, beside: host.id } : null;
  }

  /** On the table right before `host`, on the player's side; null when that is taken, or the pointer is on another side of it. */
  function before(it, host, spot, there) {
    const [dx, dz] = [spot.point.x - there.x, spot.point.z - there.z];
    if (spot.it !== host && dz < Math.abs(dx)) return null;
    const deep = host.footprint.half[1] + it.footprint.half[1];
    const place = placement.find(it, { x: there.x, z: there.z + deep, yaw: 0 });
    if (!place || Math.abs(place.yaw) > 0.4 || Math.abs(place.x - there.x) > BESIDE || place.z - there.z < deep - 1 || place.z - there.z > deep + BESIDE) return null;
    return { ...place, yaw: 0, beside: host.id };
  }

  /**
   * On the table right against `host`, its long side to it and its front turned to it: on its left, its right or behind it, whichever is nearest to the
   * pointer (behind too when that is on the upper part of it) and free; never before it, where it would hide it.
   */
  function along(it, host, spot, there) {
    const [dx, dz] = [spot.point.x - there.x, spot.point.z - there.z];
    const deep = placement.reach(host) + placement.reach(it, 1);
    const up = spot.it === host && spot.point.y > host.pickCenter(middle).y + host.pickRadius * 0.35;
    const sides = [
      { x: there.x - deep, z: there.z, yaw: 90 * D2R, far: dx },
      { x: there.x + deep, z: there.z, yaw: -90 * D2R, far: -dx },
      { x: there.x, z: there.z - deep, yaw: 0, far: up ? -Infinity : dz },
    ].sort((a, b) => a.far - b.far);
    for (const wanted of sides) {
      const place = placement.find(it, wanted);
      if (place && Math.hypot(place.x - wanted.x, place.z - wanted.z) < BESIDE && Math.abs(place.yaw - wanted.yaw) < 0.1) return { ...place, beside: host.id };
    }
    return null;
  }

  /** On the table near `host`, on any side, pointing at it. */
  function toward(it, host, spot, there) {
    const [dx, dz] = [spot.point.x - there.x, spot.point.z - there.z];
    const away = Math.max(1, Math.hypot(dx, dz));
    const out = Math.max(1, (host.footprint.half[0] + it.footprint.half[0]) / away);
    const place = placement.find(it, { x: there.x + dx * out, z: there.z + dz * out, yaw: 0 });
    if (!place || Math.hypot(place.x - there.x - dx * out, place.z - there.z - dz * out) > 2 * BESIDE) return null;
    return { ...place, yaw: Math.atan2(place.z - there.z, there.x - place.x), beside: host.id };
  }

  const slots = {
    /** The thing in the slot 'host.name', or null. */
    guest: (id) => interactables.list().find((it) => it.slot === id) ?? null,
    /** The things in the slots of `host`. */
    guests: (host) => interactables.list().filter((it) => it.slot?.startsWith(`${host.id}.`)),
    /** The thing `it` sits in, on or over, or null. */
    hostOf: (it) => (it.slot ? (parse(it.slot).host ?? null) : null),
    /** What `it` sits in, what that sits in, and so on. */
    hosts(it) {
      const up = [];
      for (let host = slots.hostOf(it); host && !up.includes(host); host = slots.hostOf(host)) up.push(host);
      return up;
    },
    /** Everything that goes along when the lowest of them moves: `it`, its hosts, and all that sits in any of these. */
    stack(it) {
      const all = [slots.hosts(it).pop() ?? it];
      for (const thing of all) all.push(...slots.guests(thing));
      return all;
    },
    fitOf,
    useful,
    /** Whether `it` may go there now. */
    open(it, id) {
      const { host, name } = parse(id);
      const offer = host?.slots?.[name];
      const guest = slots.guest(id);
      return !!(offer && fitOf(it, id) && (!guest || guest === it) && (offer.open?.() ?? true));
    },
    /** Where `it` lies in the slot, world. */
    matrix(it, id, target = new THREE.Matrix4()) {
      const { host, name } = parse(id);
      const { at: [x, y, z], turn: [a, b, c] = [0, 0, 0] } = fitOf(it, id);
      host.seat(name, target);
      local.compose(at.set(x, y, z), turn.setFromEuler(euler.set(a * D2R, b * D2R, c * D2R)), ONE);
      return target.multiply(local);
    },
    /**
     * The place for `it` in relation to what `spot` (of the pointer) is on or near → { slot, x, y, z, yaw } for a slot,
     * { beside, x, z, yaw } for a place of the grid beside its host, or null: then the grid decides. A thing that a press
     * would still use there is not left there, except with `leave` (the put-down key).
     */
    find(it, spot, { leave = false } = {}) {
      if (!spot || it.heldBy.some((side) => spot.it?.heldBy.includes(side))) return null;
      for (const fit of it.fits ?? []) {
        if (fit.hands && it.heldBy.length !== fit.hands) continue;
        const { host } = parse(fit.slot);
        const zone = host && zoneOf(host, spot, fit.reach ?? 0, fit.through);
        if (!zone || !fit.where.includes(zone)) continue;
        if (zone !== 'near' && !leave && !fit.first && useful(it, host)) continue;
        if (fit.beside) {
          const place = beside(it, host, fit, spot);
          if (place) return place;
        } else if (slots.open(it, fit.slot)) {
          const { x, y, z } = middle.setFromMatrixPosition(slots.matrix(it, fit.slot));
          return { slot: fit.slot, x, y, z, yaw: 0 };
        }
      }
      return null;
    },
  };
  return slots;
}
