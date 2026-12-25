import * as THREE from 'three';
import { is } from '../game/read.js';
import { WORLD_LAYER } from '../render/layers.js';
import { group } from '../scene/parts.js';
import { buildBed } from './bed.js';
import { createBirdwatch } from './birdwatch.js';
import { createDaylight, daylightAt } from './daylight.js';
import { createDoorstep } from './doorstep.js';
import { buildDesk } from './desk.js';
import { buildFurniture, ceilingBulb } from './furniture.js';
import { buildNightstand } from './nightstand.js';
import { lightAt } from './lightAt.js';
import { createGlass } from './glass.js';
import { createPane } from './pane.js';
import { createPlant } from './plant.js';
import { BULB, FURNITURE, LAMP, MIRROR, NIGHT_LAMP, ROOM, SPOTS, WALLS, WINDOW } from './plan.js';
import { buildShell, inWall } from './shell.js';
import { shade, STOPPED } from './shade.js';
import { buildSill } from './sill.js';
import { buildMirrorDoor } from './wardrobe.js';
import { createTelly } from './telly.js';
import { createWeather, under, weatherOf } from './weather.js';
import { TEMPERATURE, createTemperature } from './temperature.js';

/**
 * The one bedroom (ARCHITECTURE §10.1): its model, its wall spots and its lights. Every scene is a place in it. The state
 * of the lights and the spots are there from the start; the model is built when the scene package asks for it, once.
 */

/** The faint light from everywhere: a cool sky over a dim floor. */
const AMBIENT_LIGHT = 0.4;
/** The bulb: 3000 K, 30 W, about 350 lumens. In three's units at 1 cm; it falls with the square of the distance. */
const BULB_COLOR = '#ffb16e';
const BULB_LIGHT = 13000;
/** The lamp's light, in three's units at 1 cm. */
const LAMP_LIGHT = 20;
/** Gone this far from the lamp, cm: nothing casts shadows, so its light would reach the floor through the table. */
const LAMP_REACH = 62;
/** The light of the lamp on the nightstand, in three's units at 1 cm, and how far it goes, cm. The furniture stops it (shade.js). */
const NIGHT_LIGHT = 13;
const NIGHT_REACH = 240;

/**
 * The lights that can be let in or kept out. The lamp, the bulb and the lamp on the nightstand are the game's (docs/VIEWS.md part 6.1), which follows a change made here; the state of
 * the daylight is the setting of the same name.
 */
const LIGHTS = ['bulb', 'lamp', 'daylight', 'nightstand'];
const OF_THE_GAME = { bulb: 'Bulb is On', lamp: 'Lamp is On', nightstand: 'Nightstand Lamp is On' };

export function createRoom(game) {
  const { settings, events, world, clock, link } = game;
  const root = group('room');
  const temperature = createTemperature(game);
  const telly = createTelly(game);
  const doorstep = createDoorstep(game);
  const spots = Object.fromEntries(
    Object.entries(SPOTS).map(([name, { wall, at, size }]) => {
      const mount = inWall(wall, group(`spot-${name}`), at);
      root.add(mount);
      return [name, { name, wall, size, group: mount }];
    }),
  );
  let parts = null; // name → what the model gives a scene
  let shine = null; // name → (on) => shows it
  let sources = []; // the lights that reach the hands from afar
  let daylight = null; // its lights and the view through the panes
  let outside = null; // the weather between the panes and the view
  let birdwatch = null; // Gotchii and the birds out there
  let sky = null; // the daylight of this minute (daylightAt), under the weather
  let weather = 'fair';
  let birds = false;

  function build() {
    const desk = buildDesk();
    const bed = buildBed();
    const bulb = ceilingBulb(BULB, ROOM.topY);
    const growing = createPlant(game);
    const nightstand = buildNightstand();
    const sill = buildSill(growing.group);
    const pane = createPane(game);
    daylight = createDaylight();
    outside = createWeather({ struck: (bolt) => events.emit('lightning', bolt) });
    birdwatch = createBirdwatch(game, outside);
    root.add(buildShell([daylight.view, outside.group, ...daylight.lights]), inWall('window', group('sill-wall', sill.group, pane.mesh)), buildFurniture(telly, nightstand), desk.group, bed.group, bulb.group);

    const ambient = new THREE.HemisphereLight('#aeb8ee', '#7d5c4c', AMBIENT_LIGHT);
    const over = new THREE.PointLight(BULB_COLOR, 0, 0, 2);
    over.name = 'bulb-light';
    over.position.fromArray(BULB);
    const pool = new THREE.SpotLight(LAMP.tint, 0, LAMP_REACH, THREE.MathUtils.degToRad(LAMP.angle), LAMP.penumbra, 0.5);
    pool.position.fromArray(LAMP.position);
    pool.target.position.fromArray(LAMP.target);
    const night = new THREE.PointLight(NIGHT_LAMP.tint, 0, NIGHT_REACH, STOPPED.nightstand);
    night.name = 'nightstand-light';
    night.position.fromArray(NIGHT_LAMP.position);
    root.add(ambient, over, pool, pool.target, night);
    sources = [ambient, over, night, ...daylight.lights.filter((light) => light.isPointLight || light.isHemisphereLight)];

    const glass = createGlass(game, [MIRROR.width, MIRROR.y[1] - MIRROR.y[0]]);
    root.add(buildMirrorDoor(glass.mesh));
    game.pipeline.mirrors.push(glass);

    parts = { desk, bed: { ...bed, nightlamp: nightstand.lamp }, window: { ...sill, pane: pane.pane, plant: growing.plant }, telly: { group: root.getObjectByName('small-tv') } };
    doorstep.attach({ group: root.getObjectByName('door'), leaf: root.getObjectByName('door-leaf'), feet: [0, 1].map((side) => root.getObjectByName(`door-foot-${side}`)) });
    shine = {
      bulb(on) {
        bulb.shine(on);
        over.intensity = on ? BULB_LIGHT : 0;
      },
      lamp(on) {
        desk.lamp.shine(on);
        pool.intensity = on ? LAMP_LIGHT : 0;
      },
      nightstand(on) {
        nightstand.lamp.shine(on);
        night.intensity = on ? NIGHT_LIGHT : 0;
      },
      daylight(on) {
        daylight.show(sky, on);
        outside.show(weather, birds, sky);
      },
    };
    world.add(root);
    for (const name of LIGHTS) shine[name](lights.get(name));
    root.traverse((node) => node.layers.set(WORLD_LAYER));
  }

  /** The daylight of the clock's time, under the weather that is heard. */
  function refresh() {
    const now = clock.now();
    const sounds = game.sound?.active ?? [];
    [weather, birds] = [weatherOf(sounds), sounds.includes('birds')];
    sky = under(daylightAt(now.getHours() + now.getMinutes() / 60), weather);
    shine?.daylight(lights.get('daylight'));
    events.emit('daylight', room.daylight);
  }

  const known = (name, of) => {
    if (!Object.hasOwn(of, name)) throw new Error(`room: no "${name}"`);
    return of[name];
  };

  /** How those of the game are here, from how it is found. */
  const lit = Object.fromEntries(Object.entries(OF_THE_GAME).map(([name, fact]) => [name, is(link.state, fact)]));
  const lights = {
    names: LIGHTS,
    get(name) {
      if (!LIGHTS.includes(name)) throw new Error(`room: no light "${name}"`);
      return lit[name] ?? settings.get(name) !== false;
    },
    /** Persists, by the game or by the settings; emits 'light', and 'lamp' too for the desk lamp. */
    set(name, on) {
      if (lights.get(name) === !!on) return;
      if (name in lit) lit[name] = !!on;
      else settings.set(name, !!on);
      shine?.[name](!!on);
      events.emit('light', { name, on: !!on });
      if (name === 'lamp') events.emit('lamp', { on: !!on });
    },
    state: () => Object.fromEntries(LIGHTS.map((name) => [name, lights.get(name)])),
  };

  const room = {
    plan: { ...ROOM, furniture: FURNITURE, walls: WALLS },
    group: root,
    lights,
    /** Whole °C, kept between `temperatureRange.min` and `.max`; the game's, which follows a change made here; emits 'temperature' when it changes. */
    get temperature() {
      return temperature.get();
    },
    set temperature(celsius) {
      temperature.set(celsius);
    },
    temperatureRange: TEMPERATURE,
    /** The small TV on the floor and the game in its console (telly.js). */
    telly,
    /** Whoever stops behind the door, and what comes in under it (doorstep.js). */
    doorstep,
    /**
     * What comes in at the window now: colour and strength (0 to 1, the sun a little over it) of the sky's light and of the sun's; `clear`: the sky's strength at this hour without clouds. `from`: the way to the
     * window from the middle of the scene (world, a little raised: the ceiling throws it back); `sun.direction`: to the sun, in the plan's frame.
     */
    get daylight() {
      const on = lights.get('daylight');
      const { day, sun, toSun, clear } = sky;
      const from = root.localToWorld(new THREE.Vector3(ROOM.minX, 90, -(WINDOW.x[0] + WINDOW.x[1]) / 2)).normalize().toArray();
      return { from, color: day.color, strength: on ? day.strength : 0, clear: on ? clear : 0, sun: { color: sun.color, strength: on ? sun.strength : 0, direction: [...toSun] } };
    },
    /**
     * The light of the room at a point of the world, on what looks up and on what looks to `eye` (a direction): { strength (linear, a white
     * surface), color, from }. Without the desk lamp, whose cone the hands have by themselves, and without the sun.
     */
    lightAt: (point, eye) => lightAt(sources, point, eye, (...way) => shade.past(...way)),
    /** What is outside: 'fair', 'rain' or 'storm', and whether the birds are there to be seen. It follows the ambient sounds. */
    get weather() {
      return { sky: weather, birds: !!outside?.birds };
    },
    /** For the checks: where the bird is that Gotchii looks at (world), or null. */
    get watched() {
      return birdwatch?.watched ?? null;
    },
    /** A lightning far away, now (a storm has them by itself); emits 'lightning', which the thunder follows. */
    strike: () => outside?.strike(),
    /** What goes on by itself, outside and in the room, on game time → whether its light on the hands changed. */
    update(dt) {
      if (outside) daylight.flash(outside.update(dt), lights.get('daylight'));
      doorstep.update(dt);
      birdwatch?.update(dt);
      return telly.update(dt);
    },
    /** For main: the daylight after a clock that was set without a word (a load). */
    refresh,
    /** → { name, wall, size: [w, h], group }: whatever is added to `group` hangs there. */
    spot: (name) => known(name, spots),
    /** What the model gives the scene at a place: { group, … }; without a name the whole room. Builds the room the first time. */
    part(name) {
      if (!parts) build();
      return name ? known(name, parts) : { group: root };
    },
    /** Moves the room so that this place of it (in the plan's frame) is the world's origin: a scene's surface is y = 0 there. */
    seat({ position = [0, 0, 0], yaw = 0 } = {}) {
      const place = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(yaw)).setPosition(...position);
      place.invert().decompose(root.position, root.quaternion, root.scale);
      root.updateMatrixWorld(true);
      shade.place(root);
      daylight?.place();
    },
    /** The furniture in the way of the daylight (shade.js). */
    shade,
    /** The daylight and the temperature as at the start; nobody is at the door. The lamps, the bulb and the small TV begin anew with the game. */
    reset() {
      for (const name of LIGHTS) if (!(name in lit)) lights.set(name, settings.defaultOf(name));
      temperature.reset();
      doorstep.reset();
    },
  };
  events.on('clock', refresh);
  events.on('sound', ({ active }) => {
    if (weatherOf(active) !== weather || active.includes('birds') !== birds) refresh();
  });
  refresh();
  return room;
}
