import * as THREE from 'three';
import { pixelTexture } from '../util/pixelTexture.js';
import { mix } from './daylight.js';
import { WINDOW } from './plan.js';
import { wireAt } from './wire.js';

/**
 * The weather outside the window (ARCHITECTURE §10.1). It has no state of its own: it is what the ambient sounds say, rain, a storm,
 * birds, or else a fair day. It darkens the daylight, and moves in front of the picture behind the panes.
 */

/** What a sky takes from the daylight: the grey it goes to and by how much, what is left of the light, and how fast and how close the rain falls. */
const SKIES = {
  fair: null,
  rain: { grey: '#93a0ae', haze: 0.72, day: 0.6, fall: 150, second: false },
  storm: { grey: '#5f6b80', haze: 0.82, day: 0.25, fall: 230, second: true },
};
/** Lightning far away: seconds from the start of a storm to the first, and between two; its two pulses [from, to]; and how long after it the thunder comes, the nearest and the farthest. */
const LIGHTNING = { first: [2, 5], rest: [8, 22], pulses: [[0, 0.12], [0.22, 0.7]], thunder: [0.9, 2.8] };
/** Everything out there moves in steps, like the few pixels it is made of. */
const STEP = 1 / 15;

export const weatherOf = (sounds) => (sounds.includes('storm') ? 'storm' : sounds.includes('rain') ? 'rain' : 'fair');

/** The daylight of an hour (daylightAt) under that weather: no sun, no stars, a grey sky that is as dark as the hour. `clear`: the light of the sky without it. */
export function under(state, weather) {
  const sky = SKIES[weather];
  if (!sky) return { ...state, clear: state.day.strength };
  const light = Math.min(1, state.day.strength);
  const grey = mix('#141826', sky.grey, light);
  const to = (hex) => mix(hex, grey, sky.haze);
  return {
    ...state,
    clear: state.day.strength,
    sky: state.sky.map(to),
    house: state.house.map((hex, i) => mix(hex, grey, i ? 0.5 : 0.25)),
    lit: Math.max(state.lit, light > 0.05 ? 0.3 : 0), // a dark day: somebody has a lamp on
    stars: 0,
    sun: { ...state.sun, strength: 0 },
    day: { color: mix(state.day.color, '#b4c6dc', 0.7), strength: state.day.strength * sky.day },
  };
}

const width = WINDOW.x[1] - WINDOW.x[0];
const middle = [(WINDOW.x[0] + WINDOW.x[1]) / 2, (WINDOW.y[0] + WINDOW.y[1]) / 2];
/** A sheet of a texture that repeats, wider than the window for a look along the wall, one texel `cm` wide, behind the panes at `z`. Its bare texels are holes. */
function sheet(name, map, { cm, z, wide = width + 130, tall = 120 }) {
  const geometry = new THREE.PlaneGeometry(wide, tall);
  const { uv, position } = geometry.attributes;
  const { width: w, height: h } = map.image;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / (w * cm), position.getY(i) / (h * cm));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map, alphaTest: 0.5 }));
  mesh.name = name;
  mesh.position.set(middle[0], middle[1] - 6, z);
  mesh.visible = false;
  return mesh;
}
const drawn = (size, seed, draw) => pixelTexture({ size, seed, draw });

/** Streaks, all of a slant; `long` in texels. */
const streaks = (count, long, seed) =>
  drawn([64, 64], seed, (put, rng) => {
    for (let i = 0; i < count; i++) {
      const [x, y, n] = [rng() * 64, rng() * 64, long[0] + Math.floor(rng() * long[1])];
      for (let k = 0; k < n; k++) put((x - Math.floor(k / 5) + 64) % 64, (y + k) % 64, '#ffffff');
    }
  });

/** What a bird looks like: x, y, colour, width. It looks to the right. */
const BIRD = {
  sit: [[3, 0, 'b', 2], [2, 1, 'b', 3], [5, 1, 'k', 1], [1, 2, 'b', 3], [4, 2, 'c', 1], [0, 3, 'b', 4], [3, 3, 'c', 1], [-1, 4, 'b', 3], [1, 5, 'k', 1], [2, 5, 'k', 1]],
  up: [[1, 0, 'b', 2], [2, 1, 'b', 2], [2, 2, 'b', 3], [0, 3, 'b', 6], [6, 3, 'k', 1], [1, 4, 'c', 4]],
  down: [[0, 2, 'b', 6], [6, 2, 'k', 1], [1, 3, 'c', 4], [2, 4, 'b', 3], [2, 5, 'b', 2], [1, 6, 'b', 2]],
};
const FRAMES = Object.keys(BIRD);
/** Three of them, each where it sits on the wire (cm along the wall), and its colours. */
const FLOCK = [
  { at: -14, b: '#51435a', c: '#c98a6a' },
  { at: 8, b: '#5b5648', c: '#c9b98a' },
  { at: -58, b: '#51435a', c: '#c98a6a' },
];

/** One bird: it sits, turns about, flies off for a while and comes back. */
function bird({ at, b, c }, random) {
  const tones = { b, c, k: '#241d2c' };
  const map = drawn([10, 8 * FRAMES.length], 1, (put) => FRAMES.forEach((frame, i) => BIRD[frame].forEach(([x, y, tone, n]) => put(x + 2, y + i * 8, tones[tone], n))));
  map.repeat.set(1, 1 / FRAMES.length);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(10, 8), new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide }));
  mesh.name = 'bird';
  const show = (frame) => (map.offset.y = 1 - (FRAMES.indexOf(frame) + 1) / FRAMES.length);
  const perch = [at, wireAt(at) + 3.4];
  let [state, time, long, side, turnAt] = ['sits', 0, random(3, 12), 1, 1];
  let scared = false;
  mesh.visible = false;
  return {
    mesh,
    /** 'sits', 'goes', 'away' or 'comes'. */
    get state() {
      return state;
    },
    /** Off within `late` seconds, and for longer than of its own accord. */
    scare(late) {
      if (state !== 'sits' || scared) return;
      scared = true;
      long = Math.min(long, time + late);
    },
    sit() {
      scared = false;
      [state, time, long] = ['sits', 0, random(3, 12)];
    },
    step(dt) {
      time += dt;
      if (state === 'sits') {
        if (time > turnAt) [side, turnAt] = [-side, time + random(0.8, 3.5)];
        mesh.position.set(perch[0], perch[1], 0);
        show('sit');
      } else {
        // Off in a low arc to the side it looks at, and in again from the other one.
        const u = Math.min(1, time / long);
        const k = state === 'goes' ? u : 1 - u;
        const way = state === 'goes' ? side : -side;
        mesh.position.set(perch[0] + way * 130 * k, perch[1] - 9 * Math.sin(Math.min(1, k * 4) * Math.PI) + 46 * k * k, 0);
        show(Math.floor(time * 7) % 2 ? 'up' : 'down');
      }
      mesh.scale.x = side;
      if (time < long) return;
      time = 0;
      if (state === 'sits') [state, long] = ['goes', 2.2];
      else if (state === 'goes') [state, long, scared] = ['away', scared ? random(10, 20) : random(2, 9), false];
      else if (state === 'away') [state, long] = ['comes', 2.2];
      else [state, long, turnAt] = ['sits', random(5, 16), 1];
      mesh.visible = state !== 'away';
    },
  };
}

/**
 * → { group, flock, weather, birds, show(weather, birds, state), update(dt) → the light of a flash (0..1), strike() }. `group` is in the frame of the
 * window's wall, between the panes and the picture. `struck({ near, after })` is told of each lightning as it comes: how near, 0..1, and in how
 * many seconds its thunder is due. Every lightning and every thunder comes from `strike`.
 */
export function createWeather({ struck: tell = () => {} } = {}) {
  const random = (a, b) => a + (b - a) * Math.random();
  const far = sheet('rain', streaks(70, [4, 4], 3), { cm: 1, z: -WINDOW.deep - 12 });
  const near = sheet('rain', streaks(34, [8, 6], 4), { cm: 1.4, z: -WINDOW.deep - 5 });
  const drops = sheet('drops', drawn([64, 64], 5, (put, rng) => {
    for (let i = 0; i < 90; i++) put(rng() * 64, rng() * 64, rng() < 0.5 ? '#ffffff' : '#c4c4c4', 1, rng() < 0.3 ? 2 : 1);
  }), { cm: 0.8, z: -WINDOW.deep + 2.6 });
  const runs = sheet('drops', drawn([64, 96], 6, (put, rng) => {
    for (let i = 0; i < 11; i++) {
      const [x, y, n] = [rng() * 64, rng() * 96, 3 + rng() * 9];
      for (let k = 0; k < n; k++) put(x, (y + k) % 96, k > n - 2 ? '#ffffff' : '#b0b0b0');
    }
  }), { cm: 0.8, z: -WINDOW.deep + 2.7 });
  const flock = FLOCK.map((one) => bird(one, random));
  const air = new THREE.Group();
  air.position.z = -WINDOW.deep - 10;
  air.add(...flock.map(({ mesh }) => mesh));
  const group = new THREE.Group();
  group.name = 'weather';
  group.add(far, near, drops, runs, air);

  let clock = 0;
  let next = 0;
  let struck = Infinity; // seconds since the last lightning
  let sky = null;
  const slide = (mesh, cm, by) => {
    const { map } = mesh.material;
    map.offset.y = (map.offset.y + by / (map.image.height * cm)) % 1;
  };

  const out = {
    group,
    /** The birds: { mesh, state, scare(late) }. */
    flock,
    weather: 'fair',
    birds: false,
    show(weather, birds, state) {
      // The first one comes early, so that the storm is one at once.
      if (weather === 'storm' && out.weather !== 'storm') next = random(...LIGHTNING.first);
      out.weather = weather;
      sky = SKIES[weather];
      far.visible = drops.visible = runs.visible = !!sky;
      near.visible = !!sky?.second;
      // Lit by the sky, and at night by the windows across the street.
      const light = Math.min(1, state.day.strength);
      far.material.color.set(mix('#2c3452', '#c2cedc', light));
      near.material.color.set(mix('#39425f', '#dbe4ee', light));
      for (const mesh of [drops, runs]) mesh.material.color.set(mix('#4c567a', '#eef4fb', light));
      // They are seen by day, and not in a storm.
      const seen = birds && state.day.strength > 0.15 && weather !== 'storm';
      if (seen !== out.birds) for (const one of flock) (one.sit(), (one.mesh.visible = seen));
      out.birds = seen;
      for (const { mesh } of flock) mesh.material.color.setScalar(0.35 + 0.65 * light);
    },
    /** Lightning now, and its thunder a moment after. */
    strike() {
      struck = 0;
      const near = Math.random();
      const [soonest, latest] = LIGHTNING.thunder;
      tell({ near, after: latest - (latest - soonest) * near });
    },
    update(dt) {
      struck += dt;
      if (out.weather === 'storm' && (next -= dt) < 0) {
        next = random(...LIGHTNING.rest);
        out.strike();
      }
      let flash = 0;
      for (const [from, to] of LIGHTNING.pulses) if (struck >= from && struck < to) flash = Math.max(flash, 1 - (struck - from) / (to - from));
      clock += dt;
      if (clock < STEP) return flash;
      const by = clock;
      clock = 0;
      if (sky) {
        slide(far, 1, sky.fall * by);
        slide(near, 1.4, sky.fall * 1.6 * by);
        slide(runs, 0.8, 5 * by);
      }
      if (out.birds) for (const one of flock) one.step(by);
      return flash;
    },
  };
  return out;
}
