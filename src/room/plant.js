import * as THREE from 'three';
import { bar, group, leaf, place, prism } from '../scene/parts.js';
import { clamp, damp, lerp } from '../util/math.js';
import { worldMaterial } from '../util/pixelTexture.js';

/**
 * The geranium on the windowsill (docs/SCENES.md 5.2, mister and plant; ARCHITECTURE §10.6): he has never been outside, but it has. The
 * spray of the plant mister waters it. With water it grows over the days of the game's clock; without, it hangs its leaves and waits.
 */

/** Days from full of water to dry, and days with water from the first state to full size; under how much water it hangs; what one whole puff gives; the first state. */
const LIFE = { lasts: 3, grows: 7, thirsty: 0.25, puff: 0.2, start: { water: 0.6, grown: 0 } };
const DAY = 24 * 3600 * 1000;
/** A change of the clock longer than this, days, is seen at once. */
const JUMP = 0.01;
/** How it answers: how fast it stands up, 1/s; how long a puff shakes it, s. */
const MOVES = { up: 1.6, nod: 0.7 };

const SOIL = 6.8;
/** Where each stem ends at first and how much higher when all has grown, cm; from when to when it comes, and its flower, as shares of the growth (none: always there). */
const STEMS = [
  { tip: [-1.4, 15, 0.6], more: 3.5, flower: [0.35, 0.55] },
  { tip: [1.8, 12.5, -0.6], more: 4, flower: [0.6, 0.8] },
  { tip: [0.4, 18, -1.2], more: 4.5 },
  { tip: [-2.3, 13.5, -1], more: 1, comes: [0.15, 0.5] },
  { tip: [2.3, 16, 1.4], more: 1.5, comes: [0.45, 0.8], flower: [0.82, 1] },
];
const GREENS = ['#4f9a4c', '#3f8344', '#6cae52'];
/** What the colours go to when it is dry. */
const PALE = { leaf: '#9c8d4e', stem: '#8d8449', flower: '#8e4a48' };
const EARTH = { dry: '#75594a', wet: '#2f2122' };
const FLOWER = [[0, 1.4, 0, 1.7], [1.3, 0.6, 0.4, 1.2], [-1.2, 0.5, 0.6, 1.2], [0.2, 0.4, 1.3, 1.1]];
/** Where the leaves are for the pointer and for the spray: a round, `y` its middle, half `wide` and half `high`; and the pot. */
const CROWN = { y: 14, wide: 5.6, high: 7.5 };
const POT = { y: 4, wide: 4.2, high: 4.2 };

const share = (value, range) => (range ? clamp((value - range[0]) / (range[1] - range[0])) : 1);

function build() {
  /** Colours that fade as it dries: [material, fresh, pale]. */
  const fades = [];
  const fading = (fresh, pale) => {
    const material = worldMaterial({ color: fresh });
    fades.push([material, new THREE.Color(fresh), new THREE.Color(pale)]);
    return material;
  };
  const stalk = fading('#5f8a45', PALE.stem);
  const greens = GREENS.map((green) => fading(green, PALE.leaf));
  const reds = ['#e2574f', '#c9404c'].map((red) => fading(red, PALE.flower));
  const earth = worldMaterial({ color: EARTH.wet });
  const [dry, wet] = [new THREE.Color(EARTH.dry), new THREE.Color(EARTH.wet)];

  const green = group('');
  const stems = STEMS.map(({ tip: [x, y, z], more, comes, flower }, s) => {
    const foot = new THREE.Vector3(x * 0.3, SOIL, z * 0.3);
    const rod = bar([0, 0, 0], [0, 1, 0], 0.6, stalk);
    rod.geometry.translate(0, 0.5, 0);
    const leaves = Array.from({ length: 8 }, (_, i) => {
      // The last two come with the growth, one low and one high on the stem.
      const [high, aside] = i < 6 ? [y - 5 + i * 0.95, 0.55 + i * 0.08] : [y - (i === 6 ? 6.2 : 0.2), 0.6];
      const at = (high - SOIL) / (y - SOIL);
      const out = aside - lerp(0.3, 1, at);
      const it = leaf(4.4 - (i % 3) * 0.5, 3.6, greens[(i + s) % 3], 0.9);
      return { it, at, out: [x * out, z * out], turn: THREE.MathUtils.degToRad(i * 137 + s * 40), comes: i < 6 ? null : [0.2 + 0.1 * s, 0.5 + 0.1 * s] };
    });
    const head = s === 3 ? null : group('', ...FLOWER.map(([dx, dy, dz, r]) => place(new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), reds[r > 1.5 ? 0 : 1]), [dx, dy, dz])));
    green.add(rod, ...leaves.map(({ it }) => it), ...(head ? [head] : []));
    return { foot, tip: [x, y, z], more, comes, flower, rod, leaves, head };
  });

  const up = new THREE.Vector3(0, 1, 0);
  const way = new THREE.Vector3();
  const size = (node, much) => {
    node.visible = much > 0.02;
    node.scale.setScalar(Math.max(much, 0.02));
  };
  /** grown: 0..1; hangs: 0..1; water: 0..1. */
  function show({ grown, hangs, water }) {
    for (const { foot, tip: [x, y, z], more, comes, flower, rod, leaves, head } of stems) {
      const here = share(grown, comes);
      const lean = 1 + 1.7 * hangs;
      way.set(x * lean - foot.x, (y + more * grown - SOIL) * (1 - 0.28 * hangs), z * lean - foot.z).multiplyScalar(here);
      const long = way.length();
      rod.visible = here > 0.02;
      rod.position.copy(foot);
      rod.scale.set(1, Math.max(long, 0.02), 1);
      if (rod.visible) rod.quaternion.setFromUnitVectors(up, way.clone().normalize());
      for (const { it, at, out, turn, comes: later } of leaves) {
        size(it, here * share(grown, later));
        it.position.copy(foot).addScaledVector(way, at);
        it.position.x += out[0] * here;
        it.position.z += out[1] * here;
        it.rotation.set(0, turn, -1.05 * hangs);
      }
      if (!head) continue;
      size(head, here * share(grown, flower));
      head.position.copy(foot).add(way);
      head.rotation.set(0, 0, (x < 0 ? 1.3 : -1.3) * hangs);
    }
    for (const [material, fresh, pale] of fades) material.color.lerpColors(fresh, pale, 0.75 * hangs);
    earth.color.lerpColors(dry, wet, clamp(water / 0.8));
  }

  const all = group(
    'plant',
    prism([4, 3.4, 0.9], '#a8583c'),
    prism([3.5, 2.6, 5.4], '#c4704a', { at: [0, 0.7, 0] }),
    prism([3.9, 3.9, 1.5], '#d07e55', { at: [0, 5.6, 0] }),
    prism([3.3, 3.3, 0.3], earth, { at: [0, 6.9, 0] }),
    green,
  );
  return { all, green, show };
}

/** → { group, plant }: the model, and the fixture of the place `window`. */
export function createPlant(game) {
  const { events, store, clock } = game;
  const { all, green, show } = build();
  let { water, grown } = LIFE.start;
  /** The clock's time up to which it has lived, ms; null: from the next time on. */
  let at = null;
  const thirst = () => 1 - clamp(water / LIFE.thirsty);
  /** What is seen of it, which goes after what is so. */
  let hangs = thirst();
  let nod = 0;
  let time = 0;
  /** It was hanging, and has not stood up since. */
  let low = false;

  const paint = () => show({ grown, hangs, water });
  paint();

  /** What the days since the last time did to it. A clock that was set back changes nothing. */
  function live() {
    const now = clock.now().getTime();
    const days = at === null ? 0 : Math.max(0, now - at) / DAY;
    at = now;
    if (!days) return;
    const good = Math.min(days, water * LIFE.lasts);
    grown = Math.min(1, grown + good / LIFE.grows);
    water = Math.max(0, water - days / LIFE.lasts);
    if (days > JUMP) hangs = thirst();
    paint();
  }
  // Each minute, whenever the clock is set, and once after a load: it can be seen from the desk too.
  events.on('daylight', live);

  const ray = new THREE.Ray();
  const back = new THREE.Matrix4();
  const round = new THREE.Sphere(new THREE.Vector3(), 1);
  /** Where a ray (world) meets one of its two rounds, or null. */
  function meet(from, target) {
    for (const { y, wide, high } of [CROWN, POT]) {
      back.makeScale(wide, high, wide).setPosition(0, y, 0).premultiply(all.matrixWorld);
      ray.copy(from).applyMatrix4(back.clone().invert());
      if (ray.intersectSphere(round, target)) return target.applyMatrix4(back);
    }
    return null;
  }
  const hit = new THREE.Vector3();

  const plant = {
    id: 'plant',
    kind: 'fixture',
    nameKey: 'object.plant',
    object3D: all,
    /** What drops lie on. */
    body: green,
    pickRadius: 13,
    pickCenter: (target) => all.localToWorld(target.set(0, 11, 0)),
    /** For the mister only: a free hand has nothing to do here, and what else is held is put down beside it. */
    meets: (from) => ['left', 'right'].some((side) => game.controls?.holding(side)?.def?.use?.kind === 'mist') && !!meet(from, hit),
    surfacePoint: (from, target) => meet(from, target),
    grab: null,
    touch: { poke: false, stroke: false, press: false, uses: ['mist'] },
    /** Its leaves: { center (world), radius }. */
    leaves: (target) => ({ center: all.localToWorld(target.set(0, CROWN.y, 0)), radius: CROWN.wide }),
    /** `amount` of one puff, 0..1. */
    mist(amount) {
      if (!(amount > 0)) return;
      live();
      if (thirst() > 0.3) low = true;
      water = Math.min(1, water + LIFE.puff * amount);
      nod = 1;
      events.emit('act', { id: 'plant', what: 'mist' });
      if (low && !thirst()) {
        low = false;
        events.emit('act', { id: 'plant', what: 'perk' });
      }
      paint();
    },
    update(dt) {
      if (!(dt > 0)) return;
      const to = thirst();
      if (hangs !== to) {
        hangs = Math.abs(hangs - to) < 0.004 ? to : damp(hangs, to, MOVES.up, dt);
        paint();
      }
      if (!nod) return;
      nod = Math.max(0, nod - dt / MOVES.nod);
      time = nod ? time + dt : 0;
      green.rotation.z = 0.05 * nod * Math.sin(time * 17);
    },
    reset() {
      ({ water, grown } = LIFE.start);
      at = clock.now().getTime(); // the clock was set back before this
      hangs = thirst();
      nod = time = 0;
      low = false;
      green.rotation.z = 0;
      paint();
    },
    /** For the checks. */
    state: () => ({ water, grown, hangs }),
  };

  store.register('plant', {
    version: 1,
    save: () => ({ water: +water.toFixed(4), grown: +grown.toFixed(5), at }),
    load(kept) {
      const known = (value) => Number.isFinite(value) && value >= 0 && value <= 1;
      if (!known(kept.water) || !known(kept.grown) || !(kept.at === null || Number.isFinite(kept.at))) throw new Error('that is no plant');
      ({ water, grown, at } = kept);
      hangs = thirst();
      paint();
    },
  });
  return { group: all, plant };
}
