import * as THREE from 'three';
import { daylightAt } from '../../../room/daylight.js';
import { BULB, DOOR, LAMP, NIGHT_LAMP, ROOM, WALLS, WINDOW } from '../../../room/plan.js';

/**
 * Where light comes from in the bedroom (docs/REALROOM.md part 4.1), from the plan of the room and the daylight of the 3D. A strength of 1 is what makes a white
 * surface show 1; it is about 400 lux. Of a lamp: at 1 cm, and it falls with the square of the distance.
 */

const middle = (a, b) => (a + b) / 2;
const [wx, wy] = [WINDOW.x, WINDOW.y].map(([a, b]) => [middle(a, b), (b - a) / 2]);
const down = new THREE.Vector3(...LAMP.target).sub(new THREE.Vector3(...LAMP.position)).normalize().toArray();

/** In the room's plan. kind: SHAPE_GLSL; wide: half its width, cm; view: how much its shadow map sees, degrees; warm: s until it is at its full light. */
const SOURCES = {
  lamp: { kind: 2, at: LAMP.position, axis: down, wide: 2.6, strength: [1420, 1150, 830], view: 126, warm: 0.12 },
  bulb: { kind: 1, at: BULB, axis: [0, -1, 0], wide: 2.8, strength: [2600, 2020, 1380], view: 150, warm: 0.16 },
  nightstand: { kind: 3, at: NIGHT_LAMP.position, axis: [0, -1, 0], wide: 3.4, strength: [740, 560, 370], view: 128, warm: 0.14 },
  /** The hallway's light in the gap under the door: always on. */
  door: { kind: 5, at: [ROOM.maxX - 0.4, ROOM.floorY + DOOR.gap / 2, DOOR.x], axis: [-1, 0, 0], across: [0, 0, DOOR.width / 2], up: [0, DOOR.gap / 2, 0], strength: [2.2, 1.35, 0.62] },
  /** The opening of the window: what it lets in depends on what is seen through it. */
  sky: { kind: 5, sky: true, at: [ROOM.minX - 4, wy[0], -wx[0]], axis: [1, 0, 0], across: [0, 0, wx[1] - 5], up: [0, wy[1] - 5, 0], strength: [1, 1, 1] },
  /** `across`, `up`: the opening it comes in by. */
  sun: { kind: 4, at: [0, 1, 0], axis: [0, 1, 0], across: [0, 0, wx[1]], up: [0, wy[1], 0], wide: 0.0085, strength: [1, 1, 1] },
};
/** The brightest of a clear sky at noon, and the sun on what faces it, behind old glass. */
const SKY = 13;
const SUN = 46;
/** What a street gives at night: a lamp far down it, and the clouds over the town. */
const NIGHT = [0.012, 0.014, 0.022];
const WEATHER = { fair: { sky: 1, sun: 1 }, rain: { sky: 0.42, sun: 0 }, storm: { sky: 0.22, sun: 0 } };

const linear = (hex) => new THREE.Color(hex).toArray();
const times = (v, k) => v.map((x) => x * k);

/** The daylight at an hour, physical: { sky: [r, g, b] of its brightest, bands: three colours from the top to the roofs, sun, toSun, dark, lit, stars }. */
export function skyAt(hour, weather = 'fair') {
  const d = daylightAt(((hour % 24) + 24) % 24);
  const { sky, sun } = WEATHER[weather] ?? WEATHER.fair;
  const day = Math.max(0, d.day.strength) ** 1.7;
  const tint = linear(d.day.color);
  const grey = sky < 1 ? 0.75 : 0;
  const bands = d.sky.map((hex) => linear(hex).map((v, i, all) => (v * (1 - grey) + grey * 0.8 * Math.max(...all)) * SKY * day * sky + NIGHT[i] * (d.stars > 0.5 ? 1 : 0.4)));
  const most = bands.reduce((sum, b) => sum.map((v, i) => v + b[i] / 3), [0, 0, 0]).map((v, i) => 0.55 * v + 0.45 * tint[i] * SKY * 0.6 * day * sky);
  return { bands, sky: most, sun: times(linear(d.sun.color).map((v) => v ** 0.7), SUN * d.sun.strength ** 1.4 * sun), toSun: d.toSun, lit: d.lit, stars: d.stars * (sky < 1 ? 0 : 1), house: d.house.map(linear), day };
}

/**
 * The sources as a place has them. seat: the way from the room's plan to the world (THREE.Matrix4).
 * → { all: { id: source in the world }, set(state), step(seconds), level: { id: [r, g, b] now }, sky }
 * state: { hour, weather, lamp, bulb, nightstand, daylight }. set → whether the sun stands elsewhere, so that its bounce must be traced anew.
 */
export function createSources(seat) {
  const turn = new THREE.Matrix3().setFromMatrix4(seat);
  const [at, way] = [(v) => new THREE.Vector3(...v).applyMatrix4(seat).toArray(), (v) => new THREE.Vector3(...v).applyMatrix3(turn).toArray()];
  const all = Object.fromEntries(Object.entries(SOURCES).map(([id, s]) => [id, { ...s, id, at: s.kind === 4 ? way(s.at) : at(s.at), axis: way(s.axis), across: s.across && way(s.across), up: s.up && way(s.up) }]));
  const goal = { lamp: 0, bulb: 0, nightstand: 0 };
  const now = { ...goal };
  let sky = skyAt(12);
  let traced = null;
  const sources = {
    all,
    get sky() { return sky; },
    /** How strong each layer of the volumes is now. */
    get level() {
      return { lamp: Array(3).fill(now.lamp), bulb: Array(3).fill(now.bulb), nightstand: Array(3).fill(now.nightstand), door: [1, 1, 1], sky: sky.sky, sun: sky.sun };
    },
    now,
    /** No lamp is warming or cooling. */
    get settled() { return Object.keys(goal).every((id) => goal[id] === now[id]); },
    set({ hour, weather = 'fair', daylight = true, ...lamps }, { fast = false } = {}) {
      if (hour !== undefined) {
        sky = skyAt(hour, weather);
        if (!daylight) sky = { ...sky, sky: [0, 0, 0], sun: [0, 0, 0] };
        all.sun.at = all.sun.axis = way(sky.toSun);
        all.sun.window = at([ROOM.minX - 1, wy[0], -wx[0]]);
      }
      for (const id of Object.keys(goal)) if (lamps[id] !== undefined) goal[id] = lamps[id] ? 1 : 0;
      if (fast) Object.assign(now, goal);
      const [a, b] = [sky.toSun, traced];
      const isLit = Math.max(...sky.sun) > 0.01;
      const moved = isLit && (!b || a[0] * b[0] + a[1] * b[1] + a[2] * b[2] < Math.cos((2.5 * Math.PI) / 180));
      if (moved) traced = a;
      return moved;
    },
    /** A filament warms and cools. → whether anything changed */
    step(seconds) {
      let changed = false;
      for (const id of Object.keys(goal)) {
        if (now[id] === goal[id]) continue;
        const next = goal[id] + (now[id] - goal[id]) * Math.exp(-seconds / (SOURCES[id].warm / 2.2));
        now[id] = Math.abs(next - goal[id]) < 0.004 ? goal[id] : next;
        changed = true;
      }
      return changed;
    },
  };
  return sources;
}
export { SOURCES, WALLS };
