import * as THREE from 'three';
import { group, mesh } from './builders.js';
import { holdBy } from './defs.js';
import { ON_HAND, buildPuppet, createPuppet } from './puppet.js';
import { createWorn, wear } from './worn.js';
import { RADIUS, direction } from '../gotchii/shape.js';
import { damp } from '../util/math.js';
import { pixelTexture, worldMaterial } from '../util/pixelTexture.js';

/**
 * The sock (docs/SCENES.md part 4; ARCHITECTURE §9.11), a big one with a hole in its toe. Right side out he wears it as a costume, with his eyes
 * out of the hole; inside-out he rests in it as in a sleeping bag, and the hot-water bottle finds room beside him. What he makes of it is in
 * src/gotchii/dress.js. On a hand it is a puppet: puppet.js.
 */

const WOOL = '#d9d2bf';
const WOOL_DARK = '#b3aa94';
const STRIPE = '#3f6f78';
const STRIPE_DARK = '#2f555d';
const TOE = '#d09a3c';
const TOE_DARK = '#a87629';

const REST = 1;

/** Knitting along its length, v from 0 to 1: `bands` are [until, colour, darker one]. */
const knit = (bands, seed, length = 40) =>
  pixelTexture({
    size: [8, length],
    seed,
    draw(put, rng) {
      let from = 0;
      for (const [until, base, dark] of bands) {
        const to = Math.round(until * length);
        // v = 0 is the bottom row of the picture.
        put(0, length - to, base, 8, to - from);
        for (const x of [1, 5]) put(x, length - to, dark, 1, to - from);
        for (let i = 0; i < (to - from) * 0.8; i++) put(rng() * 8, length - to + rng() * (to - from), dark, 1, 1);
        from = to;
      }
    },
  });
const stripes = (from, to, count) => Array.from({ length: 2 * count }, (_, i) => [from + ((to - from) * (i + 1)) / (2 * count), ...(i % 2 ? [WOOL, WOOL_DARK] : [STRIPE, STRIPE_DARK])]);

/** A sock nobody wears, flat, its cuff at the back, its foot to the right. */
function empty(knitted, dark) {
  const path = new THREE.CatmullRomCurve3([[-1.9, 0, -3.5], [-1.95, 0, -1.4], [-1.8, 0, 0.7], [-0.7, 0, 2], [1.2, 0, 2.2], [3.3, 0, 2.1]].map((at) => new THREE.Vector3(...at)));
  const [ROWS, SIDES] = [14, 8];
  const position = [];
  const uv = [];
  const index = [];
  const at = new THREE.Vector3();
  const along = new THREE.Vector3();
  for (let r = 0; r <= ROWS; r++) {
    const t = r / ROWS;
    path.getPointAt(t, at);
    path.getTangentAt(t, along);
    // Wide at the heel, round at the toe.
    const wide = 1.55 + 0.35 * Math.exp(-(((t - 0.56) / 0.12) ** 2)) - (t > 0.86 ? 1.1 * ((t - 0.86) / 0.14) ** 2 : 0) + (t < 0.12 ? 0.12 : 0);
    const thick = t < 0.12 ? 0.85 : 0.7;
    for (let s = 0; s <= SIDES; s++) {
      const turn = (s / SIDES) * Math.PI * 2;
      position.push(at.x - along.z * wide * Math.cos(turn), at.y + thick * Math.sin(turn), at.z + along.x * wide * Math.cos(turn));
      uv.push((s / SIDES) * 3, t);
    }
  }
  const row = SIDES + 1;
  for (let r = 0; r < ROWS; r++) for (let s = 0; s < SIDES; s++) index.push(r * row + s, r * row + s + 1, (r + 1) * row + s, r * row + s + 1, (r + 1) * row + s + 1, (r + 1) * row + s);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  knitted.side = THREE.DoubleSide;
  // The hole in its toe, and the way in.
  const hole = mesh(new THREE.CircleGeometry(0.85, 8).rotateX(-Math.PI / 2).scale(1, 1, 0.85), dark, [2.5, 0.76, 2.1]);
  const mouth = mesh(new THREE.CircleGeometry(1, 8).scale(1.35, 0.5, 1).rotateY(Math.PI), dark, [-1.9, 0, -3.42]);
  return group(new THREE.Mesh(geometry, knitted), hole, mouth);
}

/** The hole in the toe, wide enough for two unequal eyes: degrees from its middle, by the turn around it. */
const HOLE = direction(1, 31);
const holeAt = (more) => (turn) => 1 / Math.sqrt((Math.cos(turn) / (39 + more)) ** 2 + (Math.sin(turn) / (23 + more)) ** 2);
/** Its cloth, from the hole to the other side of him: round there, whatever the hole. */
const between = (t) => (turn) => holeAt(5)(turn) * (1 - t) + 180 * t;

function costume() {
  const rim = worldMaterial({ map: knit([[1, TOE, TOE_DARK]], 191, 8) });
  const cloth = worldMaterial({ map: knit([[0.075, TOE, TOE_DARK], ...stripes(0.075, 0.8, 5), [1, WOOL, WOOL_DARK]], 192, 50) });
  const ribs = worldMaterial({ map: knit([[1, WOOL, WOOL_DARK]], 193, 8) });
  const hem = createWorn({ axis: HOLE, rings: [[-1, 0.1, 0], [-0.6, 0.75, 0.3], [2.5, 0.95, 0.6], [5.5, 0.55, 1]].map(([more, out, v]) => ({ at: holeAt(more), out, v })), material: rim, around: 9 });
  const bag = createWorn({ axis: HOLE, rings: Array.from({ length: 15 }, (_, i) => ({ at: between(i / 14), out: 0.65, v: i / 14 })), sides: 30, material: cloth, around: 10 });
  const cuff = createWorn({ axis: new THREE.Vector3(0, 1, 0), rings: [[117, 0.4, 0], [119, 1.05, 0.2], [128, 1.2, 0.6], [138, 1.1, 0.9], [142, 0.4, 1]].map(([at, out, v]) => ({ at, out, v })), material: ribs, around: 12 });
  const parts = [hem, bag, cuff];
  return { all: group(...parts.map((part) => part.mesh)), fit: (surface) => parts.forEach((part) => part.fit(surface)) };
}

/** The bottle that stands beside him in it: how far out the cloth goes around it, cm. */
const room = (dir) => (dir.x > 0 ? Math.max(0, ((dir.x / 10.6) ** 6 + (Math.abs(dir.y) / 7) ** 6 + (Math.abs(dir.z) / 5) ** 6) ** (-1 / 6) - RADIUS) : 0);

function sleepingBag() {
  const lining = worldMaterial({ map: knit([[0.1, WOOL, WOOL_DARK], ...stripes(0.1, 0.72, 4), [1, TOE, TOE_DARK]], 194, 50) });
  const ribs = worldMaterial({ map: knit([[1, WOOL, WOOL_DARK]], 195, 8) });
  const axis = new THREE.Vector3(0, 1, 0);
  const rim = createWorn({ axis, rings: [[47, 0.1, 0], [47.5, 1.1, 0.2], [53, 1.4, 0.55], [60, 1.2, 0.9], [62, 0.5, 1]].map(([at, out, v]) => ({ at, out, v })), material: ribs, around: 12, lump: room });
  const bag = createWorn({ axis, rings: Array.from({ length: 11 }, (_, i) => ({ at: 58 + 12.2 * i, out: 0.55, v: i / 10 })), material: lining, around: 10, lump: room });
  let full = 0;
  return {
    all: group(rim.mesh, bag.mesh),
    fit: (surface) => [rim, bag].forEach((part) => part.fit(surface, full)),
    set full(amount) {
      full = amount;
    },
  };
}

function buildSock() {
  const dark = worldMaterial({ color: '#2a2320' });
  const flat = empty(worldMaterial({ map: knit([[0.14, WOOL, WOOL_DARK], ...stripes(0.14, 0.46, 2), [0.64, TOE, TOE_DARK], [0.8, WOOL, WOOL_DARK], [1, TOE, TOE_DARK]], 196) }), dark);
  const worn = { 'gotchii.sock': costume(), 'gotchii.bag': sleepingBag() };
  const puppet = buildPuppet({
    head: worldMaterial({ map: knit([[0.72, WOOL, WOOL_DARK], [1, TOE, TOE_DARK]], 197) }),
    jaw: worldMaterial({ map: knit([[0.62, WOOL, WOOL_DARK], [1, TOE, TOE_DARK]], 198, 30) }),
    sleeve: worldMaterial({ map: knit([[0.2, WOOL, WOOL_DARK], ...stripes(0.2, 1, 3)], 199) }),
    heel: worldMaterial({ map: knit([[1, TOE, TOE_DARK]], 200, 16) }),
  });
  const body = group(flat, puppet.all, ...Object.values(worn).map(({ all }) => all));
  body.userData.show = ({ hold, lies, full = 0, puppet: plays = null }) => {
    puppet.all.visible = !!hold && !!plays;
    if (puppet.all.visible) puppet.show(plays);
    flat.visible = !puppet.all.visible && (!!hold || !(lies in worn));
    for (const [slot, { all }] of Object.entries(worn)) all.visible = !hold && lies === slot;
    worn['gotchii.bag'].full = full;
  };
  body.userData.worn = worn;
  return body;
}

export const SOCK = {
  id: 'sock',
  nameKey: 'object.sock',
  category: 'dress',
  home: 'mirror',
  desk: { x: 14, z: -2 },
  grab: {
    hands: 'one',
    pose: { one: 'grip' },
    hold: { one: holdBy({ point: [-1.9, 0, -3], at: [-2.8, 3.6, -3.2], x: [0.35, 0, -1], up: [1, 0, 0.35] }) },
    width: 7,
    depthBias: 0.6,
  },
  pickRadius: 3.8,
  rest: REST,
  footprint: { half: [3.8, 3.8] },
  level: true,
  build: buildSock,
  behave(game, it) {
    let full = 0;
    const say = (what) => game.events.emit('act', { id: it.id, what });
    const puppet = createPuppet(game, it, say);
    const { grab } = it;
    /** Onto the hand `side`, or off it (null) and held as before. */
    function wearOn(side) {
      if (side === puppet.side) return;
      if (side) puppet.on(side);
      else puppet.off();
      it.grab = side ? { ...grab, ...ON_HAND } : grab;
      it.actionKey = side ? 'action.unpuppet' : 'action.puppet';
      for (const hand of it.heldBy) game.hands[hand].material.uniforms.uDepthBias.value = it.grab.depthBias;
    }
    return {
      actionKey: 'action.puppet',
      /** On the hand that holds it, and off again. */
      action({ sides: [side] }) {
        wearOn(puppet.side ? null : side);
        say(puppet.side ? 'puppet' : 'bare');
      },
      held() {
        if (!puppet.side) return;
        it.body.quaternion.identity(); // it goes with the hand, however that turns
        puppet.update();
      },
      release: () => wearOn(null),
      lay: () => wearOn(null),
      gone: () => wearOn(null),
      idle(dt) {
        const bottle = game.slots.guest('gotchii.pocket');
        full = damp(full, bottle && !bottle.falling ? 1 : 0, 12, dt);
      },
      view: () => ({ full, puppet: puppet.side && puppet.view() }),
      thing: { puppet: () => (puppet.side ? { side: puppet.side, does: puppet.does } : null), fit: wear(game, it, () => it.body.userData.worn[it.slot]) },
    };
  },
  tip: null,
  tipRadius: 0,
  needs: null,
  takes: null,
  gives: null,
  use: null,
  worn: true,
  startles: true,
  fits: [
    { slot: 'gotchii.sock', where: ['side'], at: [0, 0, 0], pick: { at: [0, -11.4, 5.4], radius: 2.6 }, says: { in: 'on', out: 'off' } },
    { slot: 'gotchii.bag', where: ['side'], at: [0, 0, 0], pick: { at: [0, -3, 6.2], radius: 2.6 }, says: { in: 'tuck', out: 'off' } },
  ],
};
