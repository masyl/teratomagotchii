import * as THREE from 'three';
import { group, mesh, shape, speckled } from './builders.js';
import { holdBy } from './defs.js';
import { clamp, damp } from '../util/math.js';
import { worldMaterial } from '../util/pixelTexture.js';
import { mulberry32 } from '../util/rng.js';

/**
 * The snow globe (docs/SCENES.md part 4; ARCHITECTURE §9.9): shaken with one hand or two, it snows in it for a while, on a tiny house
 * like theirs. Gotchii watches the snow come down and calms down.
 */

/** Its middle is the middle of the glass, this far over the table, cm. */
const REST = 5.3;
/** The glass, and how high the snow lies in it. */
const R = 3.9;
const GROUND = -1.7;
/** Flakes stay within this of the middle. */
const INSIDE = R - 0.55;
const FLAKES = 30;
const FLAKE = 0.42;
/** Moved to and fro: the way it goes less the way it gets, cm/s, from … to a snowstorm; with two hands this many times that. */
const SHAKES = { from: 8, to: 38, both: 1.35 };
/** How fast the water in it comes to rest, 1/s; how fast the flakes sink in still water, cm/s, the slowest and the fastest. */
const WATER = { rests: 0.42, sinks: [0.4, 1.05], whirls: 9 };
/** The most that the wind of the fan stirs it. */
const TREMBLES = 0.4;
/** He sees it from this far, middle to middle, cm, and all the snow that he needs is this part of the flakes. */
const SEES = 30;
const ENOUGH = 0.4;
/** Two rattles are this far apart at least, s; two notes of the falling snow about this. */
const RATTLES = 0.22;
const NOTES = 1.1;

/** Where the flakes lie: always the same places, some of them on the roof. */
function layFlakes(flakes) {
  const rng = mulberry32(83);
  for (const flake of flakes) {
    const angle = rng() * Math.PI * 2;
    const far = 0.9 + 1.9 * Math.sqrt(rng());
    flake.at.set(Math.cos(angle) * far, 0, Math.sin(angle) * far);
    flake.at.y = floorAt(flake.at);
    flake.goes.set(0, 0, 0);
    flake.lies = true;
  }
}

/** The house: half its width and depth, its walls and its ridge over the snow. */
const HOUSE = { x: 1.25, z: 0.95, walls: 1.5, ridge: 2.7 };
/** What a flake comes to lie on under `p`. */
function floorAt({ x, z }) {
  const eaves = HOUSE.z + 0.35;
  if (Math.abs(x) > HOUSE.x + 0.2 || Math.abs(z) > eaves) return GROUND + FLAKE * 0.3;
  return GROUND + HOUSE.walls + (HOUSE.ridge - HOUSE.walls) * (1 - Math.abs(z) / eaves) + FLAKE * 0.45;
}

function buildGlobe() {
  const wood = worldMaterial({ map: speckled([14, 5], 171, '#6a3b2c', [['#8a5540', 9, 3], ['#4c281e', 9, 2]]) });
  const brass = worldMaterial({ color: '#d0a24e' });
  // The far side of the glass is an evening sky; of the near side only its shine is drawn.
  const sky = worldMaterial({ map: speckled([16, 12], 172, '#35507e', [['#446496', 16, 3], ['#2b416b', 14, 2]]), emissive: '#141d30' });
  sky.side = THREE.BackSide;
  const snow = worldMaterial({ map: speckled([8, 8], 173, '#e6edf0', [['#c3d2de', 12, 2]]), emissive: '#22262c' });
  const flake = worldMaterial({ color: '#fbfdfd', emissive: '#4c5058' });
  const wall = worldMaterial({ color: '#c98a64' });
  const roof = worldMaterial({ color: '#8e3f3c' });
  const light = worldMaterial({ color: '#ffd77c', emissive: '#c98a2c' });
  const door = worldMaterial({ color: '#3d5a4c' });
  const shine = worldMaterial({ color: '#eaf6f8', emissive: '#6a7a80' });

  const foot = mesh(new THREE.CylinderGeometry(3.35, 3.9, 2.1, 12), wood, [0, 1.05 - REST, 0]);
  const ring = mesh(new THREE.TorusGeometry(3.3, 0.4, 5, 14).rotateX(Math.PI / 2), brass, [0, 2.25 - REST, 0]);
  const plate = mesh(new THREE.BoxGeometry(1.9, 0.8, 0.4), brass, [0, 1.1 - REST, 3.6]);
  const dome = mesh(new THREE.IcosahedronGeometry(R, 2), sky);
  const drift = mesh(shape(new THREE.CylinderGeometry(Math.sqrt(R * R - GROUND * GROUND) - 0.05, 2.5, 1.2, 12, 1), (v, rng) => {
    if (v.y > 0) v.y += (rng() - 0.5) * 0.3;
  }, 7), snow, [0, GROUND - 0.6, 0]);

  const { x, z, walls, ridge } = HOUSE;
  const house = group(mesh(new THREE.BoxGeometry(x * 2, walls + 0.4, z * 2), wall, [0, walls / 2 - 0.2, 0]));
  const tilt = Math.atan2(ridge - walls, z + 0.35);
  for (const side of [-1, 1]) {
    const slope = mesh(new THREE.BoxGeometry(x * 2 + 0.6, 0.3, Math.hypot(ridge - walls, z + 0.35)), roof, [0, (walls + ridge) / 2, (side * (z + 0.35)) / 2]);
    slope.rotation.x = side * tilt;
    house.add(slope);
  }
  const gable = new THREE.CylinderGeometry(0.01, z, ridge - walls, 4, 1).rotateY(Math.PI / 4);
  gable.scale(x * 1.3, 1, 1.2);
  house.add(
    mesh(gable, wall, [0, (walls + ridge) / 2 - 0.1, 0]),
    mesh(new THREE.BoxGeometry(0.55, 1.1, 0.5), roof, [0.75, ridge - 0.1, -0.3]),
    mesh(new THREE.BoxGeometry(0.8, 0.7, 0.2), light, [-0.5, 0.85, z + 0.02]),
    mesh(new THREE.BoxGeometry(0.6, 1.1, 0.2), door, [0.6, 0.5, z + 0.02]),
  );
  house.position.y = GROUND;

  // All the flakes are one mesh; its corners are moved.
  const cube = new THREE.BoxGeometry(FLAKE, FLAKE, FLAKE).toNonIndexed().attributes.position.array;
  const corners = new Float32Array(cube.length * FLAKES);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(corners, 3));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), R);
  const flurry = mesh(geometry, flake);
  const place = (flakes) => {
    flakes.forEach(({ at }, i) => {
      const from = i * cube.length;
      for (let k = 0; k < cube.length; k += 3) {
        corners[from + k] = cube[k] + at.x;
        corners[from + k + 1] = cube[k + 1] + at.y;
        corners[from + k + 2] = cube[k + 2] + at.z;
      }
    });
    geometry.attributes.position.needsUpdate = true;
  };
  const lying = Array.from({ length: FLAKES }, () => ({ at: new THREE.Vector3(), goes: new THREE.Vector3() }));
  layFlakes(lying);
  place(lying);
  geometry.computeVertexNormals();

  const gleam = group(mesh(new THREE.BoxGeometry(0.45, 1.3, 0.2), shine, [0, 0, 0]), mesh(new THREE.BoxGeometry(0.9, 0.45, 0.2), shine, [0.5, 0.75, 0]));
  gleam.position.set(-2.1, 2.6, 1.9);
  gleam.rotation.set(-0.8, -0.5, 0);

  const doll = group(foot, ring, plate, dome, drift, house, flurry, gleam);
  const body = group(doll);
  body.userData.show = ({ flakes = null, sway = 0, nod = 0 }) => {
    if (flakes) place(flakes);
    doll.rotation.set(nod, 0, sway);
  };
  return body;
}

function behave(game, it) {
  const rng = mulberry32(84);
  const { position } = it.object3D;
  const flakes = Array.from({ length: FLAKES }, (_, i) => {
    const sinks = WATER.sinks[0] + ((WATER.sinks[1] - WATER.sinks[0]) * ((i * 7) % FLAKES)) / FLAKES;
    return { at: new THREE.Vector3(), goes: new THREE.Vector3(), lies: true, sinks, phase: i * 2.4 };
  });
  layFlakes(flakes);
  const last = new THREE.Vector3();
  const goes = new THREE.Vector3(); // smoothed velocity
  const step = new THREE.Vector3();
  const v = new THREE.Vector3();
  let pace = 0; // smoothed speed
  let fresh = true;
  let sway = 0;
  let nod = 0;
  /** How wild the water in it is, 0..1, and which way it turns. */
  let stir = 0;
  let spin = 1;
  let time = 0;
  let rattled = -1;
  let noteAt = 0;

  const falling = () => flakes.reduce((n, { lies }) => n + !lies, 0) / FLAKES;

  /** The water is moved with `strength` 0..1: what lies there goes up. */
  function shake(strength) {
    stir = Math.max(stir, strength);
    for (const flake of flakes) {
      if (!flake.lies || rng() > strength * 0.35) continue;
      flake.lies = false;
      flake.goes.set(rng() - 0.5, 0.5 + rng(), rng() - 0.5).multiplyScalar(4 + 10 * strength);
    }
  }

  function snow(dt) {
    time += dt;
    stir = damp(stir, 0, WATER.rests, dt);
    for (const flake of flakes) {
      if (flake.lies) continue;
      const { at, goes: way, phase } = flake;
      // Around with the water, up and down in it, and down.
      const wild = stir * stir * WATER.whirls;
      v.set(-at.z * spin, 0, at.x * spin).multiplyScalar(stir * 1.3);
      v.x += Math.sin(time * 1.7 + phase) * (0.35 + wild * 0.5);
      v.z += Math.cos(time * 1.3 + phase * 1.7) * (0.35 + wild * 0.5);
      v.y += Math.sin(time * 2.3 + phase * 0.6) * wild - flake.sinks;
      way.lerp(v, 1 - Math.exp(-4 * dt));
      at.addScaledVector(way, dt);
      const far = at.length();
      if (far > INSIDE) at.multiplyScalar(INSIDE / far);
      const floor = floorAt(at);
      if (at.y > floor) continue;
      at.y = floor;
      if (stir > 0.25) way.y = Math.abs(way.y) + 5 * stir;
      else flake.lies = true;
    }
  }

  /** Where he can see it snowing, he watches, and it calms him. */
  function watched(dt) {
    const { gotchii } = game;
    const much = clamp(falling() / ENOUGH);
    if (!(dt > 0) || !much || !gotchii || !game.interactables.get('gotchii') || gotchii.center(v).distanceTo(position) > SEES) return;
    gotchii.marvel({ point: position, amount: much, dt, by: it.id });
  }

  function run(dt) {
    snow(dt);
    watched(dt);
    if (stir > 0.3 || !falling()) return void (noteAt = Math.max(noteAt, time + 0.5));
    if (time < noteAt) return;
    noteAt = time + NOTES * (0.6 + 0.9 * rng());
    game.events.emit('act', { id: it.id, what: 'chime' });
  }

  const still = () => {
    fresh = true;
    goes.set(0, 0, 0);
    pace = sway = nod = 0;
  };

  return {
    held(dt) {
      if (!(dt > 0)) return;
      if (fresh) last.copy(position);
      fresh = false;
      step.subVectors(position, last).divideScalar(dt);
      last.copy(position);
      goes.lerp(step, 1 - Math.exp(-5 * dt));
      pace = damp(pace, step.length(), 5, dt);
      sway = damp(sway, clamp(-step.x / 110, -0.4, 0.4), 14, dt);
      nod = damp(nod, clamp(step.z / 110, -0.3, 0.3), 14, dt);
      const strength = clamp(((pace - goes.length() - SHAKES.from) / (SHAKES.to - SHAKES.from)) * (it.heldBy.length === 2 ? SHAKES.both : 1));
      if (strength > 0) {
        if (stir < 0.1) spin = step.x < 0 ? -1 : 1;
        shake(strength);
        if (strength > 0.15 && time - rattled > RATTLES) {
          rattled = time;
          game.events.emit('act', { id: it.id, what: 'shake', by: 'player' });
        }
      }
      run(dt);
    },
    idle(dt) {
      const wind = game.interactables.get('handfan')?.windAt;
      const blown = wind ? clamp(wind(position, v).length() / 150) : 0;
      if (dt > 0 && blown > 0.1) shake(TREMBLES * blown);
      run(dt);
    },
    release: still,
    lay() {
      still();
      stir = 0;
      layFlakes(flakes);
    },
    view: () => ({ flakes, sway: it.heldBy.length ? sway : 0, nod: it.heldBy.length ? nod : 0 }),
    thing: {
      /** As a shake of the hand does, `strength` 0..1. */
      shake,
      /** For the checks: how much of the snow is in the water, 0..1, how wild it is, and how far the flake that is farthest is from the middle. */
      snows: () => ({ falling: falling(), stir, far: Math.max(...flakes.map(({ at }) => at.length())), low: Math.min(...flakes.map(({ at }) => at.y)) }),
    },
  };
}

export const GLOBE = {
  id: 'globe',
  nameKey: 'object.globe',
  category: 'comfort',
  home: 'window',
  desk: { x: -9, z: 13 },
  grab: {
    hands: 'either',
    pose: { one: 'grip', two: 'cup' },
    // By its foot, the glass over the fingers.
    hold: { one: holdBy({ point: [0, -3.6, 0], at: [-5.4, 7.4, -3.6], x: [1, 0, 0], up: [0, 0, 1] }) },
    width: 12,
    depthBias: 0.6,
  },
  pickRadius: 4.8,
  rest: REST,
  footprint: { half: [3.8, 3.8], round: true },
  level: true,
  build: buildGlobe,
  behave,
  tip: null,
  tipRadius: 0,
  needs: null,
  takes: null,
  gives: null,
  use: null,
  /** Near him, where he sees it. */
  fits: [{ slot: 'gotchii.side', beside: true, where: ['near'], reach: 5, yaw: 0 }],
};
