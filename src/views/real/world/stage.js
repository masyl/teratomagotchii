import * as THREE from 'three';
import { ROOM } from '../../../room/plan.js';
import { createFirst } from './first.js';
import { createHouse } from './house.js';
import { createKit, clear } from './kit.js';
import { once, within } from './loose.js';
import { trianglesOf } from './weight.js';
import { READ_METER, createMaterials } from './materials.js';
import { createProbe } from './probe.js';
import { createRoom } from './room.js';
import { SEEN } from './shadows.js';
import { createSources } from './sources.js';
import { gather } from './trace.js';
import { createVolume } from './volume.js';

/**
 * The stage of the view `real` with a place round it (docs/REALROOM.md part 2): what ../stage.js is, and the room. World space is Gotchii's frame. The room and the place
 * stand round him: `root` is the place's own frame, that of its definition in src/scene/defs/, and is moved so that his spot is the origin.
 *
 * It stands in a house (house.js), which has everything that the places share; without one it makes its own. Several can stand in one house: one is shown, `enter()`.
 *
 * It knows no link and no game: `set(state)` gets plain values.
 */

/** So much further than a thing of the place may a shape of the room be off its line: one looks at him, then at what lies before him, and at the room last. */
const ROOM_SHARE = 2;
/** What each level of ../common.js means for the room. loose: how far a shape may be off its true line, cm (loose.js). */
export const WORLD_LEVELS = {
  full: { still: 2048, his: 1024, hollows: 2, tiles: 1, sharp: 8, room: 14, near: 3, rays: 48, turns: 2, glare: true, blur: 1, dense: 1 },
  middle: { still: 1536, his: 1024, hollows: 2, tiles: 2, sharp: 4, room: 16, near: 3.8, rays: 40, turns: 2, glare: true, blur: 0, dense: 0.6, loose: 0.014 },
  light: { still: 1024, his: 512, hollows: 1, tiles: 4, sharp: 2, room: 20, near: 5, rays: 32, turns: 2, glare: true, blur: 0, dense: 0.3, loose: 0.07 },
};

/** The light for which a picture is exposed as it is: the desk under its lamp. */
const EASY = 1.2;
/** How far the eye follows the light: 1 would make midnight as bright as noon. */
const FOLLOWS = 0.84;
/** How far it gets used to the colour of a light: a lamp stays warm, and a grey morning blue. */
const WHITE = 0.5;

/** How strong a light may be that his shaders are given as it is (his.glsl.js: inHisUnit). */
const LAMP = 4;
/** How much the eye minds the sun on him, beside what the meter reads of the light at his spot: that is the mean of all round him, and he is looked at. */
export const ON_HIM = 0.3;
/** The camera goes round him as far out as this share of the way that the place gives it, even where a wall stands. */
const NEAREST = 0.8;

/** What the light is worked out with before the curtain goes up: a sixth of all rays. Then as fine as the level has it, while one looks. */
const QUICK = { rays: 10, turns: 1, patches: 20, shots: 6 };

/** A house for places of one level (house.js). own: what the room is made with; without it that of the level's name. */
export const openHouse = ({ canvas, level, size = 'full', own = WORLD_LEVELS[size], makers, look }) => createHouse({ canvas, level, size, own, makers, look, room: createRoom.tiles });

/** him: a promise of { body, mesh, seeds }: he is not there yet, and the place is built meanwhile. */
export function createWorld({ house: given = null, canvas = null, level, size = 'full', own: asked = null, place, makers = [], body = null, mesh = null, look = {}, seeds = {}, him: coming = null, state = {} }) {
  const house = given ?? openHouse({ canvas, level, size, ...(asked && { own: asked }), makers, look });
  const { own } = house;
  /** Light without rays: one volume, soon made (volume.js). */
  const isPlain = own.bounce === false;
  const { renderer, gpu, shared, light, his, shadows, finish, people, shapes, shades, himself } = house;
  const facts = { hour: 22.5, weather: 'fair', lamp: true, bulb: false, nightstand: false, radio: false, marks: {}, flags: {}, ...state };

  // ─── Where he is, and the room round him ───
  const { def } = place;
  const him = new THREE.Vector3(...(place.him ?? def.spawns.gotchii));
  const toRoom = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(def.at.yaw)).setPosition(...def.at.position);
  const toPlace = toRoom.clone().invert();
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  root.position.copy(him).negate();
  scene.add(root);
  const roomRoot = new THREE.Group();
  toPlace.decompose(roomRoot.position, roomRoot.quaternion, roomRoot.scale);
  root.add(roomRoot);

  const box = new THREE.Box3(new THREE.Vector3(ROOM.minX, ROOM.floorY, ROOM.minZ), new THREE.Vector3(ROOM.maxX, ROOM.topY, ROOM.maxZ)).applyMatrix4(toPlace);
  const sources = createSources(toPlace);
  const keyed = ['sun', place.third ?? 'lamp', 'bulb'];

  // ─── Light ───
  const probe = createProbe(gpu);
  const grow = new THREE.Vector3(1, 1, 1);
  const wide = box.clone().expandByVector(grow);
  const volumes = {
    room: createVolume(gpu, { from: wide.min.toArray(), size: wide.getSize(new THREE.Vector3()).toArray(), cell: own.room, rays: own.rays, turns: own.turns, isPlain }),
  };
  volumes.near = createVolume(gpu, { from: place.near.from, size: place.near.to.map((v, i) => v - place.near.from[i]), cell: isPlain ? 1e3 : own.near, rays: own.rays, turns: own.turns, coarse: volumes.room, isPlain });
  /** Everything that stands in the place's frame, as the world has it. */
  function seat() {
    root.position.copy(him).negate();
    scene.updateMatrixWorld(true);
    if (house.here === world) tell();
  }
  /** The materials of the whole house shine by the light of this place. */
  function tell() {
    light.uRoomFrom.value.fromArray(volumes.room.from).sub(him);
    light.uNearFrom.value.fromArray(volumes.near.from).sub(him);
    light.uRoomSize.value = volumes.room.size;
    light.uNearSize.value = volumes.near.size;
    light.uHasNear.value = hasNear;
    light.uProbe.value = probe.texture;
    light.uProbeAt.value.fromArray(place.probe).sub(him);
    light.uProbeFrom.value.copy(box.min).sub(him);
    light.uProbeTo.value.copy(box.max).sub(him);
    for (const [which, a] of [['room', 'uRoom'], ['near', 'uNear']]) volumes[which].sum.textures.forEach((t, i) => (light[`${a}${'RGB'[i]}`].value = t));
  }
  let hasNear = 0;
  let world = null;
  seat();

  const tiles = house.leaseFor(place.id);
  const materials = createMaterials(gpu, tiles, light, house.defines);
  const eyeAt = new THREE.Vector3(...(place.camera ?? def.camera).target);
  const roomKit = createKit({ root: roomRoot, materials, tiles, level: own, state: facts, eye: eyeAt.clone().applyMatrix4(toRoom), share: ROOM_SHARE });
  const kit = createKit({ root, materials, tiles, level: own, state: facts, eye: eyeAt });
  let tree = null;

  // ─── Work that is done a little in every frame ───
  const work = [];
  /**
   * rays: it works in the volumes of the light, one at a time; idle: only while there is time for it. All else goes before those.
   */
  const does = (name, steps, { rays = false, idle = false } = {}) => {
    const old = work.findIndex((one) => one.name === name);
    if (old >= 0) work.splice(old, 1)[0].steps.return();
    const after = rays && !idle ? work.findIndex((one) => one.idle && !one.begun) : -1;
    work.splice(after < 0 ? work.length : after, 0, { name, steps, rays, idle, begun: false });
  };
  function next(ahead) {
    const other = work.find(({ rays }) => !rays);
    if (other || ahead || work.some(({ idle }) => !idle)) return other ?? work[0];
    return null;
  }
  function labour(most, ahead = true) {
    let n = 0;
    for (let one = next(ahead); one && n < most; one = next(ahead), n++) {
      one.begun = true;
      if (one.steps.next().done) work.splice(work.indexOf(one), 1);
    }
    return n;
  }

  // ─── What was changed since the last frame ───
  const stale = { sum: true, still: new Set(keyed), his: true, probe: true, meter: true };

  /** slices: how much of it is one step. */
  function* bake(ids, { slices = 1, ...how } = {}) {
    for (const id of ids) {
      const source = sources.all[id];
      yield* volumes.room.bake(source, tree, { slices, ...how });
      if (!keyed.includes(id)) yield* volumes.room.bake(source, tree, { straight: true, slices, ...how });
      if (isPlain) { stale.sum = true; continue; }
      yield* volumes.near.bake(source, tree, { slices, ...how });
      if (!keyed.includes(id)) yield* volumes.near.bake(source, tree, { straight: true, slices, ...how });
      stale.sum = true;
      hasNear = 1;
      if (house.here === world) light.uHasNear.value = 1;
    }
  }
  const levels = () => {
    const { level: l } = sources;
    return Object.entries(l).flatMap(([id, k]) => [[id, k], [`${id}:straight`, k]]);
  };
  /** The keys, as the shaders have them. */
  function aim() {
    const { level: l, all } = sources;
    keyed.forEach((id, k) => {
      const s = all[id];
      const power = l[id].map((v, i) => v * s.strength[i]);
      const on = Math.max(...power) > 1e-3;
      const at = s.kind === 4 ? new THREE.Vector3(...s.at) : new THREE.Vector3(...s.at).sub(him);
      light.uKeyAt.value[k].set(at.x, at.y, at.z, s.wide);
      light.uKeyAxis.value[k].set(...s.axis, 0);
      light.uKeyColour.value[k].set(...power, on ? s.kind : 0);
    });
    // The strongest at his spot is what his shaders call the lamp.
    const at = (k) => {
      const [c, p] = [light.uKeyColour.value[k], light.uKeyAt.value[k]];
      return c.w === 0 ? 0 : c.w === 4 ? (c.y * shadowed.sun) : c.y / Math.max(p.x ** 2 + (p.y - 6) ** 2 + p.z ** 2, 1);
    };
    const main = keyed.map((_, k) => at(k)).reduce((best, v, k, all_) => (v > all_[best] ? k : best), 0);
    his.uMain.value = main;
    const { z = 0, half = 0, from = 0, to = 0 } = place.silver ?? {};
    his.uSilver.value.set(z - him.z, half, from - him.y, to - him.y);
    his.uSilverAt.value = -him.x;
    his.uHisUnit.value = Math.max(1, ...light.uKeyColour.value[keyed.indexOf('sun')].toArray().slice(0, 3).map((v) => v / LAMP));
    const [p, c] = [light.uKeyAt.value[main], light.uKeyColour.value[main]];
    // The sun has a way and no place: for who asks for one it is a lamp far out on that way.
    const far = c.w === 4 ? 600 : 1;
    shared.uLampAt.value = p.toArray().slice(0, 3).map((v) => v * far);
    shared.uLampColour.value = [c.x, c.y, c.z].map((v) => (v * far * far) / 900);
    shared.uLampWide.value = p.w * far;
  }
  /** How much of the sun comes to his spot, 0..1; asked of the rays when the sun moves. */
  const shadowed = { sun: 1 };

  // ─── The eye ───
  const eye = { exposure: 1, goal: 1, from: null, white: [1, 1, 1], whiteGoal: [1, 1, 1] };
  const meter = { ...house.meter, reads: null };
  function measure() {
    const spot = new THREE.Vector3(...(place.meter ?? [him.x, him.y, him.z])).sub(him);
    meter.pass.uniforms.uSpot.value = [spot.x, spot.y + 1, spot.z];
    gpu.draw(meter.pass, meter.target);
  }
  async function readMeter(fast) {
    measure();
    const bytes = new Uint8Array(32);
    if (fast) renderer.readRenderTargetPixels(meter.target, 0, 0, 8, 1, bytes);
    else await renderer.readRenderTargetPixelsAsync(meter.target, 0, 0, 8, 1, bytes).catch(() => {});
    if (gone) return;
    const out = READ_METER(bytes);
    // Nothing was told: the eye stays as it is.
    if (!bytes[3]) return;
    const much = Math.max(1e-4, 0.35 * out[0] + 0.55 * out[1] + 0.1 * out[2] + ((place.sunny ?? 0.05) + ON_HIM * out[3]) * light.uKeyColour.value[0].y);
    eye.from = [...out].slice(0, 4);
    const c = [4, 5, 6].map((i) => Math.max(out[i], 1e-5));
    const mean = 0.25 * c[0] + 0.6 * c[1] + 0.15 * c[2];
    eye.whiteGoal = c.map((v) => THREE.MathUtils.clamp((mean / v) ** WHITE, 0.6, 1.7));
    if (shadowed.sun !== out[3]) {
      shadowed.sun = out[3];
      if (house.here === world) aim();
    }
    eye.goal = Math.min(40, (EASY / much) ** FOLLOWS) * (place.exposure ?? 1);
    if (fast) Object.assign(eye, { exposure: eye.goal, white: eye.whiteGoal });
  }

  // ─── A picture of the scene, from anywhere ───
  /** Which way everything looks, and how far away it is: for the veil, and for what is out of focus. */
  function look_(camera, view, probing) {
    renderer.setRenderTarget(view.looks);
    renderer.setClearColor(0x000000, 0);
    renderer.clear(true, true, false);
    scene.overrideMaterial = shadows.looks;
    people.visible = false;
    renderer.render(scene, camera);
    scene.overrideMaterial = null;
    people.visible = !probing;
    if (!probing && shapes.children.length) {
      camera.layers.set(0);
      renderer.render(shapes, camera);
    }
  }
  /** view: of shadows.view(); target: two outputs. */
  function draw(camera, view, target, { probing = false } = {}) {
    camera.layers.set(SEEN);
    const back = scene.background;
    if (isLooked) look_(camera, view, probing);
    else if (!probing) for (const one of before) {
      // What makes a picture of its own does it before the stage begins with this one: when it draws which way everything looks (places/mirror/glass.js).
      [scene.overrideMaterial, people.visible] = [shadows.looks, false];
      one.onBeforeRender(renderer, scene, camera);
      [scene.overrideMaterial, people.visible] = [null, true];
    }
    shadows.uniforms.uHim.value = !probing && himself.length ? 1 : 0;
    if (own.soft !== false) {
      shadows.veil(camera, view);
      light.uVeil.value = view.veil.texture;
      light.uVeilDepth.value = view.looks.depthTexture;
      light.uVeiled.value = 1;
    } else shadows.from(camera);
    light.uVeilSize.value = [view.looks.width, view.looks.height, 1 / target.width, 1 / target.height];
    light.uClip.value = [camera.near, camera.far];
    people.visible = !probing;
    light.uProbing.value = probing ? 1 : 0;
    camera.layers.set(0);
    roomRoot.userData.seenBy?.(new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)));
    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear(true, true, false);
    renderer.render(scene, camera);
    light.uVeiled.value = 0;
    light.uProbing.value = 0;
    scene.background = back;
  }
  /** Without soft shadows, and with nothing out of focus, the first of the two drawings falls away. */
  const isLooked = own.soft !== false || own.blur > 0;
  /** What has a picture of its own to make before each of the stage's. */
  let before = [];
  const { small, probed, joined } = house;
  function* reflect() {
    yield* probe.shoot(place.probe.map((v, i) => v - him.getComponent(i)), (camera, face) => {
      Object.assign(camera, { near: 1, far: 9000 });
      camera.updateProjectionMatrix();
      draw(camera, small, probed, { probing: true });
      joined.uniforms.uA.value = probed.textures[0];
      joined.uniforms.uB.value = probed.textures[1];
      gpu.draw(joined, face);
    });
  }

  // ─── The picture ───
  const camera = new THREE.PerspectiveCamera(52, 1, 3, 9000);
  const first = createFirst({ house, scene, camera });
  const view_ = { turn: 0, rise: 0, away: 1, spot: null, look: null, free: null };
  let narrow = false;
  let seconds_ = 0;
  let gone = false;
  let perCm = 1;
  let sightHow = 0;

  /** The camera of the place's definition; turned round him, and nearer. */
  function frameCamera() {
    sightHow = 0;
    if (view_.free) {
      const { position, target: to, fov } = view_.free;
      camera.fov = fov ?? 40;
      camera.near = 3;
      camera.position.set(...position).sub(him);
      camera.lookAt(new THREE.Vector3(...to).sub(him));
    } else {
      const { position, target: to, fov, minHalfWidth } = place.camera ?? def.camera;
      const half = Math.max(Math.tan(THREE.MathUtils.degToRad(fov / 2)), minHalfWidth / camera.aspect);
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(half));
      const aim_ = new THREE.Vector3(...to).sub(him);
      const from = new THREE.Vector3(...position).sub(him).sub(aim_);
      const heart = house.body ? new THREE.Vector3(0, house.body.box.most[1] * 0.47, 0) : new THREE.Vector3(0, 4, 0);
      const k = THREE.MathUtils.clamp(1 - view_.away, 0, 1);
      // Turned to a side it goes round him and not round what the front view looks at; nearer, it is he who is looked at, and then the spot of him that was meant.
      const aside = Math.abs(Math.sin(THREE.MathUtils.degToRad(view_.turn) / 2));
      aim_.lerp(heart, Math.min(1, k * 1.6 + aside * 1.4));
      if (view_.spot) aim_.lerp(new THREE.Vector3(...view_.spot), THREE.MathUtils.smoothstep(k, 0, 0.55));
      const round = new THREE.Spherical().setFromVector3(from);
      round.theta += THREE.MathUtils.degToRad(view_.turn);
      round.phi = THREE.MathUtils.clamp(round.phi - THREE.MathUtils.degToRad(view_.rise), 0.08, 1.52);
      round.radius *= view_.away ** 1.3;
      const out = new THREE.Vector3().setFromSpherical(round);
      // As far out on that way as the room goes, but never so near that he could not be seen: then it is behind the wall, and the wall is gone (light.glsl.js, SIGHT_GLSL).
      const inside = new THREE.Box3(box.min.clone().sub(him).addScalar(5), box.max.clone().sub(him).addScalar(-5));
      let far = 1;
      for (const a of ['x', 'y', 'z']) if (out[a]) far = Math.min(far, ((out[a] > 0 ? inside.max[a] : inside.min[a]) - aim_[a]) / out[a]);
      camera.position.copy(aim_).addScaledVector(out, Math.max(NEAREST, far));
      camera.position.y = Math.max(0.7, camera.position.y);
      camera.near = THREE.MathUtils.clamp(camera.position.distanceTo(aim_) * 0.25, 0.4, 3);
      camera.lookAt(aim_);
      const { value: ball } = light.uSight, room = light.uSightRoom.value;
      ball.fromArray(house.body ? house.reach() : [0, 4, 0, 0]);
      room.set(box.min.x + 3 - him.x, (place.back ?? box.min.z + 3) - him.z, box.max.x - 3 - him.x, box.max.z - 3 - him.z);
      // As the place was built for everything is where it belongs; from another side, or near him, it is he who is to be seen.
      const turned = Math.abs(((view_.turn % 360) + 540) % 360 - 180);
      sightHow = house.body ? Math.max(THREE.MathUtils.smoothstep(turned, 9, 32), THREE.MathUtils.smoothstep(k, 0.05, 0.35)) : 0;
      if (view_.look) camera.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(view_.look[0])), camera.rotateX(THREE.MathUtils.degToRad(view_.look[1]));
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    perCm = house.target.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    materials.pixel.value = 1 / perCm;
  }

  /** Everything on its mark: where the game says it lies, else where the 3D's definition has it at the start. */
  function lay() {
    const { spawns } = narrow ? def.narrow : def;
    const at = facts.marks.gotchii?.at;
    him.set(...(at ? [at[0], at[2] ?? 0, at[1]] : spawns.gotchii));
    seat();
    for (const one of kit.things.values()) {
      const mark = facts.marks[one.id];
      const [x, y, z] = mark?.at ? [mark.at[0], mark.at[2] ?? 0, mark.at[1]] : spawns[one.id] ?? def.spawns[one.id] ?? [0, 0, 0];
      const yaw = mark?.yaw ?? one.definition.yaw ?? 0;
      one.object.position.set(x, y + one.rest, z);
      one.object.rotation.set(0, THREE.MathUtils.degToRad(yaw), 0);
      Object.assign(one, { at: [x, z, y], yaw });
      one.object.visible = !mark?.away;
      once(kit, () => one.show(facts.flags[one.id] ?? {}, facts));
    }
    laidFor = house.mesh;
    world.refresh();
  }
  /** For whose shape the things under and on him were laid. */
  let laidFor = null;

  world = {
    house, renderer, shared, gpu, scene, root, roomRoot, box, sources, volumes, tiles, materials, kit, roomKit, shadows, probe, light, stale, eye, work,
    get kinds() { return house.kinds; },
    get mesh() { return house.mesh; },
    get things() { return kit.things; },
    /** Whether the shadows of a light that shines are made anew with the next frame. */
    get isMoved() { return [...stale.still].some((id) => light.uKeyColour.value[keyed.indexOf(id)].w); },
    get state() { return facts; },
    camera: view_,
    lens: camera,
    /**
     * Builds the room and the place. A generator inside: `pause()` is waited for between two steps, so that a loader can draw. whole: all light as fine as it gets
     * before it is done, for a still; else a quick one, which gets finer while one looks. The shaders are compiled, and he is made, while the rays are at work; on a device
     * that does not know them those of single things come while one looks too (first.js). far(share): how far it is, 0..1.
     * → how long each part took, ms
     */
    async load({ pause = () => new Promise((r) => setTimeout(r)), slice = 7, whole = true, far = () => {} } = {}) {
      const told = {};
      const start = performance.now();
      const since = (from) => Math.round(performance.now() - from);
      const run = async (name, steps) => {
        const begun = performance.now();
        let [from, longest] = [begun, 0];
        for (;;) {
          const before = performance.now();
          if (steps.next().done) break;
          longest = Math.max(longest, performance.now() - before);
          if (performance.now() - from > slice) {
            await pause();
            if (gone) return;
            from = performance.now();
          }
        }
        told[name] = [since(begun), Math.round(longest)];
        far({ tiles: 0.2, room: 0.22, 'own tiles': 0.25, place: 0.35 }[name] ?? 0.4);
      };
      const passes = house.warm([...volumes.room.passes, ...volumes.near.passes, ...probe.passes]);
      // Those of the place are compiled while the room is built.
      const ownTiles = tiles.prepare((place.tiles ?? []).filter((name) => !createRoom.tiles.includes(name)));
      ownTiles.next();
      await run('tiles', tiles.prepare(createRoom.tiles));
      await run('room', within(roomKit, createRoom(roomKit, { sources, gpu, without: place.without ?? [], place })));
      await run('own tiles', ownTiles);
      await run('place', within(kit, (function* () { yield* place.build?.(kit, world) ?? []; })()));
      if (gone) return told;
      seat();
      first.strip(root, roomRoot);
      const from = performance.now();
      renderer.setRenderTarget(probed);
      const compiled = renderer.compileAsync(scene, camera).then(() => (told.shaders = [since(from)]));
      await passes;
      if (gone) return told;
      let later = [];
      let lit = [];
      await run('rays', (function* () {
        // In the place's own frame: he may be put elsewhere on it.
        root.position.set(0, 0, 0);
        root.updateMatrixWorld(true);
        tree = isPlain ? { count: 0, heavy: [], dispose() {} } : gather(root);
        root.traverse((one) => Object.hasOwn(one, 'onBeforeRender') && one.layers.isEnabled(SEEN) && before.push(one));
        seat();
        yield;
        sources.set(facts, { fast: true });
        // What shines now, before the curtain goes up; the rest while the place is looked at, a little in every frame.
        lit = Object.entries(sources.level).filter(([, l]) => Math.max(...l) > 1e-3).map(([id]) => id);
        yield* bake(lit, { slices: 4, ...(!whole && { quick: QUICK }) });
        later = Object.keys(sources.all).filter((id) => !lit.includes(id) && id !== 'sun');
        if (isPlain) yield* bake(later.splice(0));
      })());
      told.triangles = tree?.count;
      told.heavy = tree?.heavy.slice(0, 8).map(([name, n]) => `${name}:${Math.round(n)}`).join(' ');
      // He is awaited no earlier: the card has begun with the rays meanwhile.
      const waits = performance.now();
      if (coming) ({ body, mesh, seeds } = await coming);
      if (gone) return told;
      told.waits = [since(waits)];
      if (body && body !== house.body) {
        const dressed = performance.now();
        house.wear(body, mesh, seeds);
        first.strip(people);
        told.him = [since(dressed)];
        await house.dress(camera, scene);
        told.him.push(since(dressed));
      }
      await compiled;
      far(0.5);
      told.traced = [await gpu.done()].map(Math.round);
      if (gone) return told;
      world.enter();
      world.refresh();
      lay();
      // Before anything draws the whole of it, the mirrors too.
      const drawn = performance.now();
      renew();
      frameCamera();
      await first.ready({ pause, told: (share) => far(0.55 + 0.45 * share) });
      if (gone) return told;
      told.drawn = [since(drawn)];
      await world.settle({ whole });
      if (gone) return told;
      if (whole || !house.isNew) await first.all({ pause, whole });
      if (gone) return told;
      told.drawn.push(first.left);
      // What mirrors the room has seen it as it was before.
      if (first.left) does('shaders', (function* () { yield* first.rest(); world.refresh(); })());
      if (!whole && later.length) does('lamps', bake(later, { quick: QUICK }), { rays: true, idle: true });
      if (!whole && !isPlain) does('finer', bake(lit), { rays: true, idle: true });
      if (later.length) does('others', bake(later), { rays: true, idle: true });
      told.all = since(start);
      return told;
    },
    /** It is the one that is shown: the house shines by its light, and he is here. */
    enter() {
      if (house.here === world) return;
      house.here = world;
      scene.add(people);
      narrow_();
      tell();
      if (tree) {
        aim();
        // The maps of the shadows are those of the place before.
        keyed.forEach((id) => stale.still.add(id));
        stale.his = stale.meter = true;
        // He is another one, or lies there for the first time.
        if (laidFor !== house.mesh) lay();
      }
    },
    /** All that waits is done now: for a still, and before the curtain goes up. whole: with the light that gets finer while one looks. */
    async settle({ whole = true } = {}) {
      renew();
      while (whole ? work.length : work.some(({ idle }) => !idle)) {
        labour(24, whole);
        await new Promise((r) => setTimeout(r));
        if (gone) return;
        renew();
      }
      await meter.reads;
      await readMeter(true);
    },
    /** Something in the room was moved: its shadows and what shines are made anew. */
    refresh() {
      keyed.forEach((id) => stale.still.add(id));
      stale.probe = stale.sum = true;
    },
    /** state: { hour, weather, lamp, bulb, nightstand, radio, marks: { thing: { at: [x, z, y = 0], yaw, away } }, flags: { thing: { wet, full … } } }: only what changed. */
    set(change, { fast = false } = {}) {
      Object.assign(facts, change);
      if (sources.set(change, { fast }) && tree) {
        does('sun', bake(['sun']), { rays: true });
        stale.still.add('sun');
      }
      stale.sum = true;
      if (change.marks || change.flags) lay();
    },
    /** A thing in a hand: anywhere, in the place's frame. `null`: it lies on its mark again. */
    move(id, position, quaternion = null) {
      const { object } = kit.things.get(id);
      if (!position) return lay();
      object.position.fromArray(position);
      if (quaternion) object.quaternion.fromArray(quaternion);
      keyed.forEach((key) => stale.still.add(key)); // its shadow goes with it; what shines sees it when it lies
    },
    size(w, h, ratio = 1) {
      house.size(w, h, ratio);
      narrow_();
    },
    /** With so much of its width drawn: the page makes it as large as it was. */
    fine: house.fine,
    /** The colours as Toma sees them: { matrix, saturation } of src/vision/modes.js. */
    vision: (to) => finish.vision(to),
    /** Where the camera is and which way a spot of the picture lies, shares from its top left corner. */
    aim(x, y) {
      frameCamera();
      const way = new THREE.Vector3(x * 2 - 1, 1 - y * 2, 0.5).unproject(camera).sub(camera.position).normalize();
      return { from: camera.position.toArray(), way: way.toArray() };
    },
    /** The other way: where a point is in the picture. */
    see(point) {
      frameCamera();
      const at = new THREE.Vector3(...point).project(camera);
      return [at.x * 0.5 + 0.5, 0.5 - at.y * 0.5];
    },
    pose: house.pose,
    look: house.look,
    swap(next, mesh_ = null, ready = {}) {
      house.wear(next, mesh_, ready);
      if (tree) lay(); // what lies under or on him goes by his shape
    },
    /** As those of ../stage.js. */
    follow(next, ready, isStill) {
      if (!house.follow(next, ready, isStill)) return false;
      if (tree && !isStill) lay();
      return true;
    },
    rest: house.rest,
    /** labours: so many steps of the work that waits; ahead: also of that which can wait longer. */
    frame(seconds = 0, { labours = 1, ahead = true } = {}) {
      seconds_ += seconds;
      shared.uSeconds.value += seconds;
      const { target, view, kinds } = house;
      for (const kind of kinds) kind.update(seconds, house.now);
      roomKit.update(seconds, world);
      once(kit, () => kit.update(seconds, world));
      if (sources.step(seconds)) stale.sum = true;
      renew();
      labour(labours, ahead);
      eye.exposure *= (eye.goal / eye.exposure) ** (1 - Math.exp(-seconds / (eye.goal < eye.exposure ? 0.25 : 0.7)));
      eye.white = eye.white.map((v, i) => v + (eye.whiteGoal[i] - v) * (1 - Math.exp(-seconds / 0.8)));

      if (stale.his && himself.length) {
        const ball = house.reach();
        keyed.forEach((id, k) => {
          const s = sources.all[id];
          if (!light.uKeyColour.value[k].w) return;
          const at = s.kind === 4 ? s.at : light.uKeyAt.value[k].toArray().slice(0, 3);
          shadows.castHim(k, { ...s, at }, ball, (from_, from) => {
            const kept = shared.uLampAt.value;
            shared.uLampAt.value = from.toArray();
            shared.uShade.value = null;
            renderer.render(shades, from_);
            shared.uShade.value = house.isCast;
            shared.uLampAt.value = kept;
          });
        });
        stale.his = false;
      }
      frameCamera();
      light.uSightHow.value = sightHow;
      draw(camera, view, target);
      light.uSightHow.value = 0;
      const spreads = level?.spread ? kinds.find((kind) => kind.spread)?.spread : null;
      finish.show({
        picture: target, depth: view.looks.depthTexture, clip: [camera.near, camera.far], exposure: eye.white.map((v) => v * eye.exposure), seed: Math.floor(seconds_ * 24) % 64,
        focus: [camera.position.distanceTo(new THREE.Vector3(0, 4, 0)) * (own.focus ?? 1.5), own.blur * perCm * 0.004],
        wide: spreads, perCm, box: spreads ? himBox() : null,
      });
    },
    /** How many triangles stand there: → { room, place, him, all }. */
    triangles() {
      const [room, whole, him] = [roomRoot, root, people].map(trianglesOf);
      return { room, place: whole - room, him, all: whole + him };
    },
    /** What each part of a frame costs, for the bench. median(run): ms. */
    costs(median) {
      const { target, view } = house;
      frameCamera();
      const out = {
        veil: median(() => shadows.veil(camera, view), view.veil),
        'depth, veil and picture': median(() => draw(camera, view, target), target),
        'veil and picture, no him': (() => { people.visible = false; const t = median(() => draw(camera, view, target, { probing: true }), target); people.visible = true; return t; })(),
        'shadows of the room': median(() => { world.refresh(); stale.probe = stale.sum = false; renew(); }, shadows.room),
      };
      let steps = null; // given back after it was measured: the card skips what nobody can look at any more
      if (tree) out['a step of rays'] = median(() => {
        steps?.return();
        steps = volumes.near.bake(sources.all.lamp, tree, { slices: 1 });
        for (let i = 0; i < 4; i++) steps.next();
      }, volumes.near.sum) / 4;
      steps?.return();
      return out;
    },
    /** What is on the card now, bytes. */
    bytes: () => ({ tiles: tiles.bytes, volumes: volumes.room.bytes() + volumes.near.bytes(), shadows: shadows.bytes, probe: probe.bytes, pictures: house.pictureBytes }),
    dispose() {
      gone = true;
      for (const { steps } of work.splice(0)) steps.return();
      if (house.here === world) house.here = null;
      if (people.parent === scene) scene.remove(people);
      roomRoot.userData.free?.();
      clear(root, house.give);
      tree?.dispose();
      for (const one of [probe, volumes.near, volumes.room, materials]) one.dispose(house.give);
      tiles.dispose();
      if (!given) house.dispose();
    },
  };
  function narrow_() {
    const { target } = house;
    if (!target) return;
    camera.aspect = target.width / target.height;
    const slim = camera.aspect < (def.narrow?.aspect ?? 0);
    if (slim === narrow) return;
    narrow = slim;
    if (tree) lay();
  }
  /** The part of the picture he is in, for the passes that are his alone: [x, y, w, h], or null. */
  function himBox() {
    const [x, y, z, r] = house.reach();
    const { target } = house;
    const middle = new THREE.Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse);
    if (-middle.z < r * 1.2) return null;
    const px = (perCm * r * 1.15) / -middle.z;
    const c = new THREE.Vector3(x, y, z).project(camera);
    const [cx, cy] = [(c.x * 0.5 + 0.5) * target.width, (c.y * 0.5 + 0.5) * target.height];
    const [a, b] = [Math.max(0, Math.floor(cx - px)), Math.max(0, Math.floor(cy - px))];
    const [e, f] = [Math.min(target.width, Math.ceil(cx + px)), Math.min(target.height, Math.ceil(cy + px))];
    return e > a && f > b ? [a, b, e - a, f - b] : null;
  }
  function renew() {
    if (stale.sum) roomKit.update(0, world); // the sky, and what glows
    if (stale.sum && tree) {
      aim();
      const list = levels();
      volumes.room.add(list);
      volumes.near.add(list);
      stale.sum = false;
      stale.probe = true;
      stale.meter = true;
      stale.his = true;
    }
    for (const id of stale.still) {
      const k = keyed.indexOf(id);
      if (light.uKeyColour.value[k].w) {
        const s = sources.all[id];
        shadows.cast(k, { ...s, window: s.window?.map((v, i) => v - him.getComponent(i)), at: s.kind === 4 ? s.at : light.uKeyAt.value[k].toArray().slice(0, 3) }, scene, box.clone().translate(him.clone().negate()));
        stale.still.delete(id);
      }
    }
    if (stale.probe && tree && sources.settled) {
      if (own.mirror !== false) does('probe', reflect());
      stale.probe = false;
    }
    if (stale.meter && tree) {
      stale.meter = false;
      meter.reads = Promise.all([meter.reads, readMeter(false)]);
    }
  }
  if (!given) world.enter();
  return world;
}
