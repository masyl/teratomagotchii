/**
 * The row of the museum: every exhibit on a table without an end (docs/VIEWS.md part 16, museum). The hands, the camera and the table stay where they are, and the row goes by under them; after the
 * last one comes the first again. Only what is near the middle is on the table, the rest is nowhere.
 */
import * as THREE from 'three';
import { clamp, damp } from '../../util/math.js';
import { sizeOf } from '../../core/squares.js';
import { measure } from './exhibits.js';
import { CELL, ROW_Z, sign, signWidth } from './stage.js';

/** Free squares between two things, or their cards, or the sign of a theme. */
const GAP = 1;
/** As far from the middle as something is brought, and from where it is gone again, cm. */
const NEAR = 58;
const GONE = 64;
/** How fast the row glides to where it stops, 1/s; nearer than this it is there, cm. */
const GLIDE = 7;
const THERE = 0.03;
/** Of a long way only so much is seen, cm. */
const LEAP = 90;
/** After this long without the wheel it stops at an object, s. */
const REST = 0.16;
/** A row that was pushed so far goes at least one on, however far away that is, cm. */
const PUSHED = 5;
/** What is turned is this much over the table, cm. */
const OVER = 0.6;
/** Lower than this part of its width it is flat. */
const FLAT = 0.4;
const ABOVE = new THREE.Vector3(0, 0.92, 0.39);
const UP = new THREE.Vector3(0, 1, 0);

/** exhibits: createExhibits(); table: createTable(); signOf(exhibit, isTheme, lang) → the words on its card, in the language of the page when none is said; free(): { top, bottom } px of the window that the panel covers; moved(): another one is in the middle */
export function createRow(game, { exhibits, table, signOf, free, moved }) {
  const { world, camera, pipeline, scenes, objects, controls } = game;

  // ─── Where each is on the endless table ───
  const squaresFor = (exhibit, isTheme) => Math.ceil(Math.max(...['en', 'fr'].map((lang) => signWidth(signOf(exhibit, isTheme, lang), isTheme))) / CELL);
  let cells = 0;
  let theme = null;
  const slots = exhibits.map((exhibit, index) => {
    const isFirst = exhibit.theme !== theme;
    const board = isFirst ? squaresFor(exhibit, true) : 0;
    const from = cells;
    if (isFirst) cells += board + GAP;
    theme = exhibit.theme;
    // The card may be the wider one: the thing stays on whole squares over the middle of it.
    const [own] = sizeOf({ half: exhibit.half }, CELL);
    const card = squaresFor(exhibit, false);
    const w = Math.max(own, card + ((card - own) % 2));
    const x = (cells + w / 2) * CELL;
    cells += w + GAP;
    return { exhibit, index, x, board: (from + board / 2) * CELL - x, isFirst, deep: exhibit.half[1], isNear: false, isLoose: false, state: exhibit.states[0] ?? null, card: null, theme: null };
  });
  const LENGTH = cells * CELL;
  const byId = new Map(slots.map((slot) => [slot.exhibit.id, slot]));

  let at = slots[0].x;
  let target = at;
  let rests = Infinity; // s since the wheel or a finger moved it
  let push = 0;
  let isHeld = false; // by a finger
  let slid = 0; // cm since it last stood
  let middle = slots[0];
  let far = 0; // of the last frame

  const wrap = (x) => x - LENGTH * Math.round(x / LENGTH);
  /** cm from the middle of the window. */
  const xOf = (slot) => wrap(slot.x - at);
  const spotOf = (slot) => ({ x: xOf(slot), z: ROW_Z });
  const nearest = (x, more = 0) => slots.reduce((best, slot) => (Math.abs(wrap(slot.x - x - more)) < Math.abs(wrap(best.x - x - more)) ? slot : best));

  // ─── The one in the middle ───
  const turned = new THREE.Quaternion();
  let isTurned = false;
  let rises = 0;
  let near = 0;
  let wanted = 0;
  const _q = new THREE.Quaternion();
  const _v = new THREE.Vector3();
  const _box = new THREE.Box3();

  function letGo() {
    turned.identity();
    isTurned = false;
  }

  const isIn = (slot) => slot.exhibit.isHere && !slot.isLoose && !slot.exhibit.it.heldBy.length;

  function bring(slot) {
    slot.isLoose = false;
    const { exhibit } = slot;
    exhibit.bring(spotOf(slot), slot.state);
    if (slot.state) exhibit.be(slot.state, spotOf(slot));
  }
  function cards(slot) {
    slot.card = sign(signOf(slot.exhibit, false));
    world.add(slot.card);
    if (!slot.isFirst) return;
    slot.theme = sign(signOf(slot.exhibit, true), { isTheme: true });
    world.add(slot.theme);
  }
  function clear(slot) {
    for (const key of ['card', 'theme']) {
      slot[key]?.removeFromParent();
      slot[key]?.userData.free();
      slot[key] = null;
    }
  }
  /** Those that come into sight, and those that go. */
  function look() {
    for (const slot of slots) {
      const away = Math.abs(xOf(slot));
      if (!slot.isNear && away < NEAR) {
        slot.isNear = true;
        cards(slot);
        // (What a hand has, or left on the table here, is not there twice.)
        if (!slot.exhibit.isHere && taken !== slot) bring(slot);
      } else if (slot.isNear && away > GONE) {
        slot.isNear = false;
        clear(slot);
        if (isIn(slot)) slot.exhibit.takeAway();
      }
    }
    // What a hand put down goes along with the table, and is back in its place once it is out of sight.
    for (const it of [...objects.list]) {
      const slot = byId.get(it.id);
      if (!slot?.isLoose || it.heldBy.length || it.slot || Math.abs(it.object3D.position.x) < GONE) continue;
      slot.isLoose = false;
      slot.exhibit.takeAway();
      if (slot.isNear) bring(slot);
    }
  }
  /** The table moves so far to the left. */
  function shift(by) {
    if (by) {
      for (const it of objects.list) {
        if (it.heldBy.length || it.slot) continue;
        it.object3D.position.x -= by;
        if (it.spot) it.spot = { ...it.spot, x: it.spot.x - by };
      }
    }
    table.shift(at);
    for (const slot of slots) {
      if (!slot.isNear) continue;
      const x = xOf(slot);
      const { exhibit } = slot;
      if (slot.card) slot.card.position.set(x, 0, ROW_Z + slot.deep + 5.4);
      if (slot.theme) slot.theme.position.set(x + slot.board, 0, ROW_Z - 4);
      if (!isIn(slot)) continue;
      // Exactly, not by sums.
      exhibit.object3D.position.x = x;
      if (exhibit.it.spot) exhibit.it.spot = { ...exhibit.it.spot, x };
    }
  }

  /** The tool of a stand that a hand has: its stand is empty meanwhile. */
  let taken = null;
  game.events.on('release', ({ id }) => {
    const slot = byId.get(id);
    if (slot) slot.isLoose = true;
  });

  const isHeldBy = (slot) => slot.exhibit.it.heldBy.length > 0 || taken === slot;

  /** The eye: on the row, or near the one in the middle, in the part of the window that is free. */
  const eye = new THREE.PerspectiveCamera();
  let radius = 6;
  let height = 4;
  let isFlat = false;
  function aim() {
    const { def } = scenes.current;
    const [w, h] = pipeline.sizes.css;
    const { top, bottom } = free();
    const open = Math.max(80, h - top - bottom);
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const e = near * near * (3 - 2 * near);
    _v.fromArray(def.camera.position).sub(eye.position.fromArray(def.camera.target));
    const wide = _v.length();
    _v.normalize();
    // What is flat is looked at from above.
    _v.lerp(isFlat ? ABOVE : _v, e).normalize();
    // So near that all of it is in the free part, however it is turned.
    const close = Math.max(9, (radius * 1.12) / half / Math.min(open / h, w / h));
    const away = THREE.MathUtils.lerp(wide, Math.min(wide, close), e);
    const y = THREE.MathUtils.lerp(def.camera.target[1], height, e);
    const z = THREE.MathUtils.lerp(def.camera.target[2], ROW_Z, e);
    camera.position.set(0, y, z).addScaledVector(_v, away);
    camera.up.copy(UP);
    camera.lookAt(0, y, z);
    camera.translateY(((top + open / 2 - h / 2) * 2 * away * half) / h);
    camera.updateMatrixWorld();
    return away;
  }

  const row = {
    slots,
    length: LENGTH,
    get middle() {
      return middle;
    },
    get at() {
      return at;
    },
    get isStill() {
      return Math.abs(target - at) < THERE && !isHeld && rests >= REST && near === wanted;
    },
    get isTurned() {
      return isTurned;
    },
    get near() {
      return wanted;
    },
    set near(to) {
      wanted = clamp(to);
    },
    /** cm of the table to a px of the window, where the row is. */
    get scale() {
      return (2 * camera.position.distanceTo(_v.set(0, 0, ROW_Z)) * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / pipeline.sizes.css[1];
    },
    xOf,
    go(id, { isAtOnce = game.page.fast } = {}) {
      const slot = byId.get(id);
      if (!slot) return false;
      row.stopAt(at + wrap(slot.x - at));
      if (isAtOnce) row.jump(target);
      else if (Math.abs(target - at) > LEAP) row.jump(target - Math.sign(target - at) * LEAP * 0.6);
      return true;
    },
    stopAt(x) {
      target = x;
      rests = Infinity;
    },
    /** So many on. */
    step(by) {
      const from = nearest(target);
      const to = slots[(((from.index + by) % slots.length) + slots.length) % slots.length];
      // On in that direction, past the end too.
      const way = wrap(to.x - target);
      row.stopAt(target + (Math.sign(way) === Math.sign(by) || !way ? way : way + Math.sign(by) * LENGTH));
      if (game.page.fast) row.jump(target);
    },
    /** To the first of the theme after, or before. */
    theme(by) {
      const firsts = slots.filter(({ isFirst }) => isFirst);
      const now = firsts.findLastIndex(({ index }) => index <= middle.index);
      row.go(firsts[(now + by + firsts.length) % firsts.length].exhibit.id);
    },
    /** By a finger or the wheel, cm. It stops by itself afterwards. */
    slide(by, { isFinger = false } = {}) {
      if (!isHeld && rests > REST) slid = 0;
      at += by;
      target = at;
      far += by;
      slid += by;
      push = by;
      rests = 0;
      isHeld = isFinger;
    },
    /** The finger is off it, with so many cm/s. */
    drop(speed = 0) {
      isHeld = false;
      push = speed * 0.18;
      rests = REST;
      let slot = nearest(at, clamp(push, -LENGTH / 4, LENGTH / 4));
      const from = nearest(at - slid);
      if (slot === from && Math.abs(slid) > PUSHED) slot = slots[(from.index + Math.sign(slid) + slots.length) % slots.length];
      slid = 0;
      row.stopAt(at + wrap(slot.x - at));
    },
    jump(x) {
      far += x - at;
      at = x;
    },
    /** Turns it: so many radians about the picture's upright and its level line. */
    turn(aside, over) {
      turned.premultiply(_q.setFromAxisAngle(_v.setFromMatrixColumn(camera.matrixWorld, 1), aside)).premultiply(_q.setFromAxisAngle(_v.setFromMatrixColumn(camera.matrixWorld, 0), over)).normalize();
      isTurned = true;
    },
    upright: letGo,
    be(slot, state) {
      slot.state = state;
      if (isIn(slot)) slot.exhibit.be(state, spotOf(slot));
    },
    /** What a ray meets of the row. */
    pick(ray) {
      let best = null;
      const ball = new THREE.Sphere();
      for (const slot of slots) {
        if (!slot.isNear || !isIn(slot)) continue;
        slot.exhibit.object3D.getWorldPosition(ball.center);
        ball.radius = slot === middle ? Math.max(slot.exhibit.it.pickRadius, radius) : slot.exhibit.it.pickRadius;
        const hit = ray.intersectSphere(ball, _v)?.distanceTo(ray.origin);
        if (hit !== undefined && !(best?.hit <= hit)) best = { slot, hit };
      }
      return best?.slot ?? null;
    },
    isHeld: isHeldBy,
    /** What is not in its place on the table: in a hand, or put down. */
    get isLoose() {
      return slots.some((slot) => isHeldBy(slot) || (slot.exhibit.isHere && slot.isLoose));
    },
    /** Into the hand → whether it is there. */
    take(slot = middle) {
      const { exhibit } = slot;
      letGo();
      const side = controls.effectiveMode;
      if (exhibit.take) {
        exhibit.takeAway();
        taken = slot;
        if (exhibit.take()) return true;
        taken = null;
        bring(slot);
        return false;
      }
      if (!exhibit.isHere) bring(slot);
      const hands = exhibit.it.grab.hands;
      return controls.give(exhibit.it, hands === 'two' || (hands === 'either' && side === 'both') ? 'both' : side === 'both' ? 'right' : side);
    },
    /** Everything in its place again. */
    tidy() {
      objects.hairTools.putAway();
      objects.tattooTools.putAway();
      taken = null;
      for (const it of [...objects.list]) {
        const slot = byId.get(it.id);
        if (!slot || (!slot.isLoose && !it.heldBy.length)) continue;
        // From the hand it goes there by itself, when that is in reach.
        if (it.heldBy.length && slot.isNear) controls.drop(it.heldBy[0], { force: true, spot: { ...spotOf(slot), yaw: 0 } });
        else slot.exhibit.takeAway();
        slot.isLoose = false;
      }
      objects.tufts.reset();
      for (const slot of slots) if (slot.isNear && !slot.exhibit.isHere) bring(slot);
    },
    /** What is in the middle, as it is now: its size (cm) and how many triangles. */
    measure() {
      const { exhibit } = middle;
      return measure(exhibit.object3D);
    },
    /** The words on the cards are others. */
    words() {
      for (const slot of slots) if (slot.isNear) (clear(slot), cards(slot));
      shift(0);
    },
    /** Last in the frame. */
    update(dt, { isHands }) {
      rests += dt;
      if (rests >= REST && rests - dt < REST && !isHeld) row.drop();
      const was = at;
      if (!isHeld && rests >= REST) {
        const next = Math.abs(target - at) < THERE ? target : damp(at, target, GLIDE, dt);
        at = next;
      }
      const by = far + at - was;
      far = 0;
      if (at < 0 || at >= LENGTH) {
        const round = Math.floor(at / LENGTH) * LENGTH;
        at -= round;
        target -= round;
      }
      // Put away by its own button: it is on its stand again.
      if (taken && !objects.hairTools.current && !objects.tattooTools.current) (([slot]) => ((taken = null), slot.isNear && bring(slot)))([taken]);
      look();
      shift(by);
      const now = nearest(at);
      if (now !== middle) {
        // As it was before it was turned.
        if (isIn(middle)) middle.exhibit.object3D.quaternion.identity();
        middle = now;
        letGo();
        wanted = 0;
        moved();
      }
      for (const slot of slots) if (slot.isNear && isIn(slot) && slot.state?.pose) slot.exhibit.show(slot.state.pose);

      const { exhibit } = middle;
      if (isIn(middle) && (exhibit.it.lying ?? true)) {
        const { object3D } = exhibit;
        const rest = exhibit.rest ?? exhibit.it.def.rest;
        object3D.quaternion.identity();
        const { box } = measure(object3D);
        _box.copy(box);
        radius = Math.max(box.min.length(), box.max.length()) * 0.92;
        rises = damp(rises, isTurned ? 1 : 0, 12, dt);
        if (!isTurned && rises < 0.01) rises = 0;
        // What reaches below the table as it is shown stands on it all the same.
        const low = Math.max(rest, -box.min.y);
        object3D.position.y = THREE.MathUtils.lerp(low, Math.max(low, radius + OVER), rises);
        object3D.quaternion.copy(turned);
        isFlat = !isTurned && box.max.y - box.min.y < FLAT * (box.max.x - box.min.x);
        height = object3D.position.y + (rises ? 0 : (box.min.y + box.max.y) / 2);
        object3D.updateMatrixWorld(true);
      }
      if (isHands) wanted = 0;
      near = Math.abs(near - wanted) < 0.004 || game.page.fast ? wanted : damp(near, wanted, 8, dt);
      // From near, the card would be before it.
      for (const slot of slots) if (slot.card) slot.card.visible = slot !== middle || (near < 0.02 && !rises);
      aim();
    },
  };
  return row;
}
