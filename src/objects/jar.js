import * as THREE from 'three';
import { group, mesh, speckled } from './builders.js';
import { holdBy } from './defs.js';
import { damp, lerp } from '../util/math.js';
import { pixelTexture, worldMaterial } from '../util/pixelTexture.js';
import { mulberry32 } from '../util/rng.js';
import { createStage } from './staged.js';

/**
 * The jar of candies (ARCHITECTURE §9.10): an open glass jar on the desk, full of round boiled sweets. Put down it stands; let
 * fall it tips over, and some of them scatter and roll (staged.js) until each lies on a free place, to be picked up one by one.
 */

/** The jar: outside radius, half its height, where its shoulder starts; a candy's radius; cm. */
const [R, H, SHOULDER] = [3.7, 5.2, 2.6];
const CANDY_R = 1.25;
/** How many there are. */
const COUNT = 12;
const RIGHT = Math.PI / 2;

/** Every number of its fall; cm, seconds, radians. */
const FALL = {
  gravity: 400,
  /** Approach of its place on the way down, 1/s. */
  settle: 14,
  /** Part of its speed it jumps up with when it hits the table. */
  jump: 0.2,
  /** It starts to tip this fast, and goes over like this; it knocks on the table and lies still below `quiet`. */
  start: 2.2,
  topple: 60,
  knock: 0.3,
  quiet: 0.9,
  /** Set upright in the hand, 1/s. */
  right: 14,
  /** How many fall out: a part of what is left, so many at most; this often, from this far over. */
  part: 0.7,
  most: 8,
  every: 0.03,
  from: 1.15,
  /** How they come out: to both sides, along the mouth, up. */
  aside: 0.95,
  along: [26, 88],
  up: [10, 55],
};

const GLASS = '#7f9c9c';
const GLASS_DARK = '#5d7a80';
const GLASS_LIGHT = '#dcebe4';
/** Base, stripe: they differ in lightness too, for the colour-weak views. */
const FLAVOURS = [['#c8413c', '#f6e3cf'], ['#f0c445', '#fff3c4'], ['#3f7d58', '#cfe6b0'], ['#f0e2d4', '#cf5f77'], ['#5b4390', '#c9b2e6'], ['#e07f34', '#ffe0a8']];
const flavours = [];

function candyMaterial(i) {
  const kind = i % FLAVOURS.length;
  const [base, stripe] = FLAVOURS[kind];
  return (flavours[kind] ??= worldMaterial({
    map: pixelTexture({
      size: [8, 6],
      seed: 90 + kind,
      draw(put) {
        put(0, 0, base, 8, 6);
        // Stripes from pole to pole: they show it rolling.
        for (const x of [1, 5]) put(x, 0, stripe, 1, 6);
      },
    }),
  }));
}

/** Where the n-th lies when the jar is on its side: in its lower half, toward the bottom. */
function spill(n) {
  const row = Math.floor(n / 3);
  const k = n % 3;
  return new THREE.Vector3([1.9, 1.9, -0.1][k], 0.95 - H + CANDY_R + row * 2.4, [1.3, -1.3, 0][k]);
}

const candyGeometry = new THREE.SphereGeometry(CANDY_R, 8, 6);
/** A candy lies like this at the start, each another way. */
const candyTurn = (i, target = new THREE.Quaternion()) => target.setFromEuler(new THREE.Euler(0.6 + i * 1.7, i * 2.3, 0.4 + i * 0.9));

/** Where the n-th candy from the bottom lies in the jar: four to a layer, each layer turned against the one below. */
function heap(n) {
  const layer = Math.floor(n / 4);
  const angle = (n % 4) * (Math.PI / 2) + layer * (Math.PI / 4) + 0.3;
  const out = 1.8 + 0.08 * ((n * 7) % 3);
  return new THREE.Vector3(out * Math.cos(angle), 0.9 - H + CANDY_R + layer * 1.95, out * Math.sin(angle));
}

/**
 * The glass is not transparent (it would lose its own pixel grid, ARCHITECTURE §15): the side toward the player is left out, but for
 * its glints, and what one sees through it is the inside of the far side.
 */
function buildJar() {
  const far = worldMaterial({ map: speckled([12, 10], 91, GLASS, [[GLASS_DARK, 9, 2], ['#93b0ac', 9, 2]]) });
  far.side = THREE.BackSide;
  const solid = worldMaterial({ map: speckled([8, 4], 92, '#a9c4be', [[GLASS_LIGHT, 6, 2], [GLASS, 5, 2]]) });
  const glint = worldMaterial({ color: GLASS_LIGHT, emissive: '#2c3634' });
  const profile = [[3.3, -H], [R, -H + 0.7], [R, SHOULDER], [2.9, H - 1.2], [2.9, H - 0.4]];
  const wall = mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 12), far);
  const base = mesh(new THREE.CylinderGeometry(R - 0.05, 3.2, 0.9, 12), solid, [0, -H + 0.45, 0]);
  const lip = mesh(new THREE.TorusGeometry(2.85, 0.45, 4, 12), solid, [0, H - 0.45, 0]);
  lip.rotation.x = Math.PI / 2;
  const glints = [[0.5, 4.4], [2.6, 3], [4.7, 3.8]].map(([angle, height]) => {
    const strip = mesh(new THREE.BoxGeometry(0.55, height, 0.12), glint, [(R - 0.12) * Math.sin(angle), SHOULDER - 0.3 - height / 2, (R - 0.12) * Math.cos(angle)]);
    strip.rotation.y = angle;
    return strip;
  });
  const sweets = Array.from({ length: COUNT }, (_, i) => {
    const candy = mesh(candyGeometry, candyMaterial(i), heap(i).toArray());
    candyTurn(i, candy.quaternion);
    return candy;
  });
  const pot = group(wall, base, lip, ...glints, ...sweets);
  const body = group(pot);
  body.userData.show = ({ over = 0, lift = 0, inside }) => {
    // Over its edge toward +x, and back by as much, so that it ends in the middle of its place.
    const back = (R + H) * Math.sin(over) ** 2;
    const [c, s] = [Math.cos(over), Math.sin(over)];
    pot.rotation.z = -over;
    pot.position.set(R - back - (R * c - H * s), lift - H - (-R * s - H * c), 0);
    const lies = over / RIGHT;
    for (const [i, candy] of sweets.entries()) {
      const n = inside ? inside.indexOf(i) : i;
      candy.visible = n >= 0;
      if (n >= 0) candy.position.lerpVectors(heap(n), spill(n), lies * lies);
    }
  };
  return body;
}

function buildCandy(i) {
  const sweet = mesh(candyGeometry, candyMaterial(i));
  const body = group(sweet);
  // Not in rows: each lies a little off the middle of its square.
  const angle = i * 2.4;
  const aside = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(0.5);
  body.userData.show = ({ turn, rests = 0 }) => {
    if (turn) sweet.quaternion.copy(turn);
    else candyTurn(i, sweet.quaternion);
    sweet.position.copy(aside).multiplyScalar(rests);
  };
  return body;
}

/** What the jar and its candies share, one per game: { stage, eaten }. */
const shared = new WeakMap();
function sweetsOf(game) {
  if (!shared.has(game)) {
    shared.set(game, {
      stage: createStage(game, { radius: CANDY_R, back: (it) => game.objects.unspawn(it.id) }),
      /** The numbers of those that are gone for good. */
      eaten: new Set(),
    });
  }
  return shared.get(game);
}

function behaveJar(game, it) {
  const sweets = sweetsOf(game);
  const rng = mulberry32(12);
  const STANDS = it.footprint;
  const LIES = { half: [H + 0.3, R], middle: R };
  /** Lying on its side, or on the way there. */
  let over = false;
  let tilt = 0;
  let spin = 0;
  let lift = 0;
  let up = 0;
  /** null, or what it does by itself: 'fall', 'tip'. */
  let phase = null;
  /** Those that will fall out. */
  let leaving = 0;
  let clock = 0;
  /** The player lets it fall. */
  let letFall = false;
  const velocity = new THREE.Vector3();
  const _q = new THREE.Quaternion();

  const inside = () => Array.from({ length: COUNT }, (_, i) => i).filter((i) => !sweets.eaten.has(i) && !game.objects?.get(`candy-${i + 1}`));
  function setOver(on) {
    over = on;
    it.footprint = on ? LIES : STANDS;
  }

  /** Free squares that the player sees. */
  function room() {
    const { grid, taken } = game.placement.squares();
    return taken.filter((id, i) => !id && game.placement.open(grid.x + ((i % grid.cols) + 0.5) * grid.cell, grid.z + (Math.floor(i / grid.cols) + 0.5) * grid.cell)).length;
  }

  /** Where it will lie, its mouth the way the hand went, or else to where there is room for what falls out; null: nowhere. */
  function place({ x, z }, { x: vx, z: vz }) {
    const speed = Math.hypot(vx, vz);
    const { grid, taken } = game.placement.squares({ except: it });
    let best = null;
    for (let q = 0; q < 4; q++) {
      const yaw = q * RIGHT;
      const spot = game.placement.find(it, { x: x + vx * 0.06, z: z + vz * 0.06, yaw });
      if (!spot || Math.abs(Math.sin(spot.yaw - yaw)) > 0.5) continue; // turned the other way: another q finds it
      const [dx, dz] = [Math.cos(yaw), -Math.sin(yaw)];
      let free = 0;
      for (let a = 1; a < 5; a++) for (let b = -2; b < 3; b++) {
        const [px, pz] = [spot.x + dx * (H + a * grid.cell) + dz * b * grid.cell, spot.z + dz * (H + a * grid.cell) - dx * b * grid.cell];
        const [c, r] = [Math.floor((px - grid.x) / grid.cell), Math.floor((pz - grid.z) / grid.cell)];
        if (game.placement.open(px, pz) && !taken[r * grid.cols + c]) free++;
      }
      const score = free - Math.hypot(spot.x - x, spot.z - z) + (speed > 20 ? ((dx * vx + dz * vz) / speed) * 12 : 0);
      if (!best || score > best.score) best = { ...spot, yaw, score };
    }
    return best && { x: best.x, z: best.z, yaw: best.yaw };
  }

  function release({ velocity: hand, tossed }) {
    phase = null;
    leaving = 0;
    tilt = lift = 0;
    velocity.copy(hand ?? velocity.set(0, 0, 0));
    if (!letFall && !tossed) return;
    setOver(true);
    const spot = place(it.object3D.position, velocity);
    if (!spot) {
      setOver(false); // it lands on its foot
      return;
    }
    Object.assign(it, { spot, yaw: spot.yaw, hops: game.placement.crosses(it, it.object3D.position, spot) });
    leaving = Math.min(FALL.most, Math.ceil(inside().length * FALL.part), Math.max(0, room() - 4));
    phase = 'fall';
  }

  /** The last one in comes out first, at the mouth. */
  function pour() {
    const i = inside().at(-1);
    const { position } = it.object3D;
    const [c, s] = [Math.cos(it.yaw), Math.sin(it.yaw)];
    const side = lerp(-1, 1, rng());
    const at = new THREE.Vector3(H + 0.3 + CANDY_R, lift + lerp(1.4, 3.6, rng()) - H + CANDY_R * 0.4, side * 1.4);
    at.set(at.x * c + at.z * s, at.y, -at.x * s + at.z * c).add(position);
    const candy = game.objects.emerge(`candy-${i + 1}`, at);
    if (!candy) return;
    const along = lerp(...FALL.along, rng());
    const angle = it.yaw - side * FALL.aside * lerp(0.5, 1, rng());
    sweets.stage.add(candy, {
      velocity: at.set(Math.cos(angle) * along, lerp(...FALL.up, rng()), -Math.sin(angle) * along),
      turn: candy.own.turn,
    });
  }

  function tip(dt) {
    up -= FALL.gravity * dt;
    lift = Math.max(0, lift + up * dt);
    if (lift === 0) up = 0;
    if (tilt < RIGHT || spin < 0) {
      spin += FALL.topple * Math.sin(Math.min(tilt, 1.45) + 0.12) * dt;
      tilt += spin * dt;
      if (tilt >= RIGHT) {
        tilt = RIGHT;
        game.events.emit('bounce', { id: it.id, on: 'table', speed: spin * R * 2 });
        spin = spin * FALL.knock > FALL.quiet ? -spin * FALL.knock : 0;
      }
    }
    if (tilt < FALL.from || !leaving) return;
    clock += dt;
    while (leaving && clock >= FALL.every) {
      clock -= FALL.every;
      leaving--;
      pour();
    }
  }

  function move(dt) {
    if (!phase) return false;
    const { position, quaternion } = it.object3D;
    const { x, z } = it.spot;
    const floor = (game.scenes.current.supportAt(x, z) ?? 0) + H;
    // Something stands between: over it first, as any thing that is let go.
    if (phase === 'fall' && it.hops && Math.hypot(position.x - x, position.z - z) > 1) return false;
    position.x = damp(position.x, x, FALL.settle, dt);
    position.z = damp(position.z, z, FALL.settle, dt);
    quaternion.slerp(_q.setFromAxisAngle(it.object3D.up, it.yaw), 1 - Math.exp(-FALL.settle * dt));
    if (phase === 'fall') {
      it.fall += FALL.gravity * dt;
      position.y = Math.max(floor, position.y - it.fall * dt);
      if (position.y > floor) return true;
      game.events.emit('land', { id: it.id, speed: it.fall });
      game.events.emit('spill', { id: it.id, count: leaving });
      Object.assign(it, { falling: false, hops: false });
      up = it.fall * FALL.jump;
      it.fall = 0;
      lift = 0;
      [spin, clock, phase] = [FALL.start, FALL.every, 'tip'];
      return true;
    }
    tip(dt);
    if (leaving || tilt < RIGHT || spin || lift || Math.hypot(position.x - x, position.z - z) > 0.02) return true;
    position.set(x, floor, z);
    quaternion.copy(_q);
    phase = null;
    it.lying = true;
    return true;
  }

  // A candy falls in through the mouth, while it stands or is held.
  it.slots = { mouth: { open: () => !over && !phase } };

  return {
    actionKey: 'action.fall',
    action({ sides }) {
      letFall = true;
      game.controls.drop(sides[0]); // refused like any other when there is no room
      letFall = false;
    },
    release,
    move,
    held(dt) {
      phase = null;
      leaving = 0;
      lift = 0;
      setOver(false);
      tilt = damp(tilt, 0, FALL.right, dt);
    },
    /** What came to it through the mouth is in it. */
    receive: (guest) => game.objects.unspawn(guest.id),
    /** Before its place is looked for: how much it covers. */
    prepare: (own) => setOver(!!own?.over),
    lay(own) {
      phase = null;
      leaving = 0;
      lift = 0;
      setOver(!!own?.over);
      tilt = over ? RIGHT : 0;
      sweets.eaten.clear();
      for (const i of Array.isArray(own?.eaten) ? own.eaten : []) if (Number.isInteger(i)) sweets.eaten.add(i);
    },
    save: () => ({ over, eaten: [...sweets.eaten] }),
    /** The game has so many left (`Jar has Candies 11`): one was given in another view, or all are back. Those in the jar go first. */
    agree(left) {
      const gone = COUNT - left;
      while (sweets.eaten.size > Math.max(0, gone)) sweets.eaten.delete([...sweets.eaten].at(-1));
      while (sweets.eaten.size < gone) {
        const lies = CANDIES.findLastIndex(({ id }) => game.objects.get(id)?.heldBy.length === 0);
        const i = inside().at(-1) ?? lies;
        if (i < 0) return;
        sweets.eaten.add(i);
        game.objects.unspawn(CANDIES[i].id);
      }
    },
    view: () => ({ over: tilt, lift, inside: inside() }),
    gone() {
      phase = null;
      leaving = 0;
    },
    /** For the checks. */
    state: () => ({ over, phase, inside: inside().length, eaten: sweets.eaten.size, rolling: sweets.stage.size }),
  };
}

function behaveCandy(game, it, i) {
  const sweets = sweetsOf(game);
  const turn = candyTurn(i);
  let rests = 0;
  return {
    turn,
    release: () => sweets.stage.delete(it),
    move(dt) {
      rests = damp(rests, it.spot ? 1 : 0, 9, dt);
      return sweets.stage.move(it, dt, game.time.now);
    },
    held(dt) {
      sweets.stage.delete(it);
      rests = damp(rests, 0, 20, dt);
    },
    /** It is not here any more: back in the jar, eaten, or the player is at another place. */
    gone: () => sweets.stage.delete(it),
    /** He took it. */
    used() {
      sweets.eaten.add(i);
      game.objects.unspawn(it.id);
    },
    lay(own) {
      sweets.stage.delete(it);
      rests = 1;
      if (own?.turn?.length === 4 && own.turn.every(Number.isFinite)) turn.fromArray(own.turn).normalize();
      else candyTurn(i, turn);
    },
    save: () => ({ turn: turn.toArray().map((v) => +v.toFixed(3)) }),
    view: () => ({ turn, rests }),
  };
}

export const JAR = {
  id: 'jar',
  nameKey: 'object.jar',
  category: 'feeding',
  home: 'desk',
  grab: {
    hands: 'either',
    pose: { one: 'grip', two: 'cup' },
    // By its side, upright, the fingers around it.
    hold: { one: holdBy({ at: [-4.6, 3.6, -4.2], x: [1, 0, 0], up: [0, 0, 1] }) },
    width: 9,
    depthBias: 0.4,
  },
  pickRadius: 5.4,
  /** Let fall when the hand moves faster than this at the press, cm/s (GrabSystem). */
  toss: 60,
  rest: H,
  footprint: { half: [R, R], round: true },
  level: true,
  build: buildJar,
  tip: null,
  tipRadius: 0,
  needs: null,
  takes: null,
  gives: null,
  use: null,
  behave: behaveJar,
};

/** Its candies, each a thing of its own once it is out of the jar; `of`: it belongs in there (index.js). */
export const CANDIES = Array.from({ length: COUNT }, (_, i) => ({
  id: `candy-${i + 1}`,
  nameKey: 'object.candy',
  category: 'feeding',
  home: 'desk',
  of: 'jar',
  sounds: 'candy',
  grab: {
    hands: 'one',
    pose: { one: 'pinch' },
    // Between the pads of the thumb and the index.
    hold: { one: { offset: [-2.9, -0.2, -5.2], rotation: [0, 0, 0] } },
    depthBias: 0.6,
  },
  pickRadius: 2.1,
  rest: CANDY_R,
  footprint: { half: [CANDY_R + 0.5, CANDY_R + 0.5], round: true },
  build: () => buildCandy(i),
  tip: [0, 0, 0],
  tipRadius: CANDY_R,
  needs: null,
  takes: null,
  gives: null,
  // How much it takes of his hunger the text says (src/story/world/desk.story).
  use: { kind: 'treat', amount: 1, zone: 'mouth', rub: false, reach: 2 },
  fits: [{ slot: 'jar.mouth', where: ['side'], content: true, at: [0, H - 1.4, 0], pick: { at: [0, 0, 0], radius: 1.5 } }],
  behave: (game, it) => behaveCandy(game, it, i),
}));
