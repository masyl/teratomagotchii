import * as THREE from 'three';
import { REST, poseNumbers } from '../../../body/index.js';
import { LIGHT_GLSL, createShared, setPose } from '../common.js';
import { createFinish } from './finish.js';
import { createGpu, makeRenderer, picture } from './gpu.js';
import { VERTEX_LIGHT } from '../hair/shaders.js';
import { HAIR_LIGHT_GLSL, HIS_LIGHT_GLSL } from './his.glsl.js';
import { createKit, clear } from './kit.js';
import { KEYS } from './light.glsl.js';
import { createMaterials } from './materials.js';
import { createProbe } from './probe.js';
import { SEEN, createShadows } from './shadows.js';
import { createRoom } from './room.js';
import { createSources } from './sources.js';
import { createTiles } from './tiles.js';
import { gather } from './trace.js';
import { createVolume } from './volume.js';
import { ROOM } from '../../../room/plan.js';

/**
 * The stage of the view `real` with a place round it (docs/REALROOM.md part 2): what ../stage.js is, and the room. World space is Gotchii's frame. The room and the place
 * stand round him: `root` is the place's own frame, that of its definition in src/scene/defs/, and is moved so that his spot is the origin.
 *
 * It knows no link and no game: `set(state)` gets plain values.
 */

/** What each level of ../common.js means for the room. ms: what the room may take of a frame, on the owner's Mac at 2560 × 1600, and on a phone. */
export const WORLD_LEVELS = {
  full: { still: 2048, his: 1024, hollows: 2, tiles: 1, sharp: 8, room: 14, near: 3, rays: 48, turns: 2, glare: true, blur: 1, dense: 1 },
  middle: { still: 1536, his: 1024, hollows: 2, tiles: 2, sharp: 4, room: 16, near: 3.8, rays: 40, turns: 2, glare: true, blur: 0, dense: 0.6 },
  light: { still: 1024, his: 512, hollows: 1, tiles: 4, sharp: 2, room: 20, near: 5, rays: 32, turns: 2, glare: true, blur: 0, dense: 0.3 },
};

/** The light for which a picture is exposed as it is: the desk under its lamp. */
const EASY = 1.2;
/** How far the eye follows the light: 1 would make midnight as bright as noon. */
const FOLLOWS = 0.84;
/** How far it gets used to the colour of a light: a lamp stays warm, and a grey morning blue. */
const WHITE = 0.5;

export function createWorld({ canvas = null, level, size = 'full', place, makers = [], body = null, mesh = null, look = {}, seeds = {}, state = {} }) {
  const own = WORLD_LEVELS[size];
  const renderer = makeRenderer(canvas);
  const gpu = createGpu(renderer);
  const shared = createShared();
  // His hair draws what throws its shadow only while there is no picture of the shadows: here that is while castHim() is at work.
  const isCast = new THREE.Texture();
  shared.uShade.value = isCast;
  const now = { ...look };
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
  const people = new THREE.Group(); // Gotchii
  scene.add(people);
  const roomRoot = new THREE.Group();
  toPlace.decompose(roomRoot.position, roomRoot.quaternion, roomRoot.scale);
  root.add(roomRoot);

  const box = new THREE.Box3(new THREE.Vector3(ROOM.minX, ROOM.floorY, ROOM.minZ), new THREE.Vector3(ROOM.maxX, ROOM.topY, ROOM.maxZ)).applyMatrix4(toPlace);
  const sources = createSources(toPlace);
  const keyed = ['sun', place.third ?? 'lamp', 'bulb'];

  // ─── Light ───
  const shadows = createShadows(gpu, own);
  const probe = createProbe(gpu);
  const grow = new THREE.Vector3(1, 1, 1);
  const wide = box.clone().expandByVector(grow);
  const volumes = {
    room: createVolume(gpu, { from: wide.min.toArray(), size: wide.getSize(new THREE.Vector3()).toArray(), cell: own.room, rays: own.rays, turns: own.turns }),
  };
  volumes.near = createVolume(gpu, { from: place.near.from, size: place.near.to.map((v, i) => v - place.near.from[i]), cell: own.near, rays: own.rays, turns: own.turns, coarse: volumes.room });
  const four = () => Array.from({ length: KEYS }, () => new THREE.Vector4());
  const light = {
    uKeyAt: { value: four() }, uKeyColour: { value: four() }, uKeyAxis: { value: four() },
    uRoomFrom: { value: new THREE.Vector3() }, uRoomSize: { value: volumes.room.size }, uNearFrom: { value: new THREE.Vector3() }, uNearSize: { value: volumes.near.size },
    uCell: { value: [own.room, own.near] }, uHasNear: { value: 0 },
    uProbe: { value: probe.texture }, uProbeAt: { value: new THREE.Vector3() }, uProbeFrom: { value: new THREE.Vector3() }, uProbeTo: { value: new THREE.Vector3() },
    uVeil: { value: null }, uVeilDepth: { value: null }, uVeilSize: { value: [1, 1, 1, 1] }, uClip: { value: [1, 700] }, uVeiled: { value: 0 }, uProbing: { value: 0 },
    uHimAt: { value: new THREE.Vector4() }, uHimTone: { value: new THREE.Vector3() },
  };
  for (const [which, a] of [['room', 'uRoom'], ['near', 'uNear']]) volumes[which].sum.textures.forEach((t, i) => (light[`${a}${'RGB'[i]}`] = { value: t }));
  const his = { ...light, uMain: { value: 0 }, ...Object.fromEntries(['uStill', 'uHis', 'uStillView', 'uHisView', 'uSpan', 'uSunFrom', 'uSunHis', 'uHim', 'uBack'].map((name) => [name, shadows.uniforms[name]])) };
  Object.assign(shadows.uniforms, { uKeyAt: light.uKeyAt, uKeyColour: light.uKeyColour });

  /** Everything that stands in the place's frame, as the world has it. */
  function seat() {
    root.position.copy(him).negate();
    scene.updateMatrixWorld(true);
    light.uRoomFrom.value.fromArray(volumes.room.from).sub(him);
    light.uNearFrom.value.fromArray(volumes.near.from).sub(him);
    light.uProbeAt.value.fromArray(place.probe).sub(him);
    light.uProbeFrom.value.copy(box.min).sub(him);
    light.uProbeTo.value.copy(box.max).sub(him);
  }
  seat();

  const tiles = createTiles(gpu, { shrink: own.tiles, sharp: own.sharp });
  const materials = createMaterials(gpu, tiles, light);
  const roomKit = createKit({ root: roomRoot, materials, tiles, level: own, state: facts });
  const kit = createKit({ root, materials, tiles, level: own, state: facts });
  let tree = null;

  // ─── Work that is done a little in every frame ───
  const work = [];
  const does = (name, steps, first = false) => {
    const old = work.findIndex((one) => one.name === name);
    if (old >= 0) work.splice(old, 1)[0].steps.return();
    work[first ? 'unshift' : 'push']({ name, steps });
  };
  function labour(most) {
    let n = 0;
    while (work.length && n < most) {
      if (work[0].steps.next().done) work.shift();
      n++;
    }
    return n;
  }

  // ─── What was changed since the last frame ───
  const stale = { sum: true, still: new Set(keyed), his: true, probe: true, meter: true };
  const cost = { bake: 0 };

  /** slices: how much of it is one step. */
  function* bake(ids, slices = 1) {
    for (const id of ids) {
      const source = sources.all[id];
      yield* volumes.room.bake(source, tree, { slices });
      if (!keyed.includes(id)) yield* volumes.room.bake(source, tree, { straight: true, slices });
      yield* volumes.near.bake(source, tree, { slices });
      if (!keyed.includes(id)) yield* volumes.near.bake(source, tree, { straight: true, slices });
      stale.sum = true;
      light.uHasNear.value = 1;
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
  const meter = {
    target: picture(2, 1, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }),
    pass: null, reads: null,
  };
  function measure() {
    meter.pass ??= materials.meter(Object.fromEntries(['uStill', 'uStillView', 'uSunFrom'].map((name) => [name, shadows.uniforms[name]])));
    const spot = new THREE.Vector3(...(place.meter ?? [him.x, him.y, him.z])).sub(him);
    meter.pass.uniforms.uSpot.value = [spot.x, spot.y + 1, spot.z];
    gpu.draw(meter.pass, meter.target);
  }
  async function readMeter(fast) {
    measure();
    const out = new Float32Array(8);
    if (fast) renderer.readRenderTargetPixels(meter.target, 0, 0, 2, 1, out);
    else await renderer.readRenderTargetPixelsAsync(meter.target, 0, 0, 2, 1, out).catch(() => {});
    if (gone) return;
    const much = Math.max(1e-4, 0.35 * out[0] + 0.55 * out[1] + 0.1 * out[2] + (place.sunny ?? 0.05) * light.uKeyColour.value[0].y);
    eye.from = [...out].slice(0, 4);
    const c = [4, 5, 6].map((i) => Math.max(out[i], 1e-5));
    const mean = 0.25 * c[0] + 0.6 * c[1] + 0.15 * c[2];
    eye.whiteGoal = c.map((v) => THREE.MathUtils.clamp((mean / v) ** WHITE, 0.6, 1.7));
    if (shadowed.sun !== out[3]) {
      shadowed.sun = out[3];
      aim();
    }
    eye.goal = Math.min(40, (EASY / much) ** FOLLOWS) * (place.exposure ?? 1);
    if (fast) Object.assign(eye, { exposure: eye.goal, white: eye.whiteGoal });
  }

  // ─── A picture of the scene, from anywhere ───
  /** view: of shadows.view(); target: two outputs. */
  function draw(camera, view, target, { probing = false } = {}) {
    camera.layers.set(SEEN);
    const back = scene.background;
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
    shadows.uniforms.uHim.value = !probing && himself.length ? 1 : 0;
    shadows.veil(camera, view);
    light.uVeil.value = view.veil.texture;
    light.uVeilDepth.value = view.looks.depthTexture;
    light.uVeilSize.value = [view.looks.width, view.looks.height, 1 / target.width, 1 / target.height];
    light.uClip.value = [camera.near, camera.far];
    light.uVeiled.value = 1;
    light.uProbing.value = probing ? 1 : 0;
    camera.layers.set(0);
    roomRoot.userData.seenBy?.(new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)));
    renderer.setRenderTarget(target);
    renderer.clear(true, true, false);
    renderer.render(scene, camera);
    light.uVeiled.value = 0;
    light.uProbing.value = 0;
    scene.background = back;
  }
  const small = shadows.view(128, 128);
  const probed = picture(128, 128, { count: 2, depthBuffer: true });
  const joined = materials.join();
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

  // ─── Gotchii ───
  let kinds = [];
  let web = mesh;
  let numbers = body && poseNumbers(REST, body.box.most[1]);
  /** His shapes with the material that throws a shadow, and with one that tells the veil where he is. */
  const [himself, shapes, shades] = [[], new THREE.Scene(), new THREE.Scene()];
  const LOOKS = shadows.looks.fragmentShader;
  function fill() {
    if (!body) return;
    web ??= body.mesh({ edge: level.edge });
    kinds = makers.map((make) => make({ body, mesh: web, shared, level, look: { ...now }, seeds }));
    for (const kind of kinds) {
      people.add(kind.object);
      kind.object.traverse((one) => {
        for (const material of [one.material].flat()) {
          const isLit = [material?.fragmentShader?.includes(LIGHT_GLSL), material?.vertexShader?.includes(VERTEX_LIGHT)];
          if (!isLit.some(Boolean)) continue;
          if (isLit[0]) material.fragmentShader = material.fragmentShader.replace(LIGHT_GLSL, HIS_LIGHT_GLSL);
          if (isLit[1]) material.vertexShader = material.vertexShader.replace(VERTEX_LIGHT, HAIR_LIGHT_GLSL);
          Object.assign(material.uniforms, his);
          material.needsUpdate = true;
        }
        const { shade } = one.userData;
        if (!shade || !one.isMesh) return;
        const like = (material) => {
          const copy = one.isInstancedMesh ? null : new THREE.Mesh(one.geometry, material);
          if (!copy) return;
          copy.frustumCulled = false;
          copy.onBeforeRender = one.onBeforeRender;
          copy.matrixAutoUpdate = false;
          himself.push(copy);
          return copy;
        };
        const cast = like(shade);
        if (cast) shades.add(cast);
        if (one.renderOrder > 1) return; // hair is too thin for a picture half the size
        const flat = shade.clone();
        flat.uniforms = shade.uniforms;
        flat.fragmentShader = LOOKS;
        const seen = like(flat);
        if (seen) {
          seen.userData.own = flat;
          shapes.add(seen);
        }
      });
    }
    shadows.uniforms.uHim.value = 1;
    const { least, most } = body.box;
    light.uHimAt.value.set(0, most[1] * 0.47, 0, 0.9 * (most[1] * 0.5 * (most[0] - least[0]) * 0.5 * (most[2] - least[2]) * 0.5) ** (1 / 3));
    light.uHimTone.value.setFromColor(new THREE.Color(now.tone ?? '#d8b89a'));
  }
  /** Takes him out → a function that gives back what he had on the card. */
  function empty() {
    const old = [kinds, [...himself]];
    for (const kind of kinds) people.remove(kind.object);
    for (const one of himself) one.removeFromParent();
    himself.length = 0;
    kinds = [];
    web = null;
    shadows.uniforms.uHim.value = light.uHimAt.value.w = 0;
    return () => {
      for (const kind of old[0]) kind.dispose();
      for (const one of old[1]) one.userData.own?.dispose();
    };
  }
  const reach = () => {
    const { least, most } = body.box;
    return [0, most[1] * 0.47, 0, Math.max(Math.hypot(most[0], most[2]), Math.hypot(least[0], least[2]), most[1] * 0.5) + 2];
  };

  // ─── The picture ───
  const camera = new THREE.PerspectiveCamera(52, 1, 3, 9000);
  const finish = createFinish(gpu);
  let [target, view] = [null, null];
  const view_ = { turn: 0, rise: 0, away: 1, spot: null, look: null, free: null };
  let narrow = false;
  let seconds_ = 0;
  let gone = false;
  let perCm = 1;
  let [sized, fine] = [null, 1];

  /** The camera of the place's definition; turned round him, and nearer. */
  function frameCamera() {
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
      const heart = body ? new THREE.Vector3(0, body.box.most[1] * 0.47, 0) : new THREE.Vector3(0, 4, 0);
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
      // Never through a wall: as far out on that way as the room goes.
      const inside = new THREE.Box3(box.min.clone().sub(him).addScalar(5), box.max.clone().sub(him).addScalar(-5));
      let far = 1;
      for (const a of ['x', 'y', 'z']) if (out[a]) far = Math.min(far, ((out[a] > 0 ? inside.max[a] : inside.min[a]) - aim_[a]) / out[a]);
      camera.position.copy(aim_).addScaledVector(out, Math.max(0.05, far));
      camera.position.y = Math.max(0.7, camera.position.y);
      camera.near = THREE.MathUtils.clamp(camera.position.distanceTo(aim_) * 0.25, 0.4, 3);
      camera.lookAt(aim_);
      if (view_.look) camera.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(view_.look[0])), camera.rotateX(THREE.MathUtils.degToRad(view_.look[1]));
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    perCm = target.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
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
      one.show(facts.flags[one.id] ?? {}, facts);
    }
    world.refresh();
  }

  const world = {
    renderer, shared, gpu, scene, root, roomRoot, box, sources, volumes, tiles, materials, kit, roomKit, shadows, probe, light, stale, eye, work,
    get kinds() { return kinds; },
    get mesh() { return web; },
    get things() { return kit.things; },
    get state() { return facts; },
    camera: view_,
    lens: camera,
    /** Builds the room and the place. A generator inside: `turn()` is waited for between two steps, so that a loader can draw. → how long each part took, ms */
    async load({ pause = () => new Promise((r) => setTimeout(r)), slice = 7 } = {}) {
      const told = {};
      let later = [];
      const run = async (name, steps) => {
        const start = performance.now();
        let [from, longest] = [start, 0];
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
        told[name] = [Math.round(performance.now() - start), Math.round(longest)];
      };
      await run('tiles', tiles.prepare([...new Set([...createRoom.tiles, ...(place.tiles ?? [])])]));
      await run('room', createRoom(roomKit, { sources, gpu, without: place.without ?? [], place }));
      await run('place', (function* () { yield* place.build?.(kit, world) ?? []; })());
      const start = performance.now();
      if (level) fill();
      seat();
      renderer.setRenderTarget(probed);
      await renderer.compileAsync(scene, camera);
      told.shaders = [Math.round(performance.now() - start)];
      if (gone) return told;
      await run('rays', (function* () {
        // In the place's own frame: he may be put elsewhere on it.
        root.position.set(0, 0, 0);
        root.updateMatrixWorld(true);
        tree = gather(root);
        seat();
        yield;
        sources.set(facts, { fast: true });
        // What shines now, before the curtain goes up; the rest while the place is looked at, a little in every frame.
        const lit = Object.entries(sources.level).filter(([, l]) => Math.max(...l) > 1e-3).map(([id]) => id);
        yield* bake(lit, 4);
        later = Object.keys(sources.all).filter((id) => !lit.includes(id) && id !== 'sun');
      })());
      told.triangles = tree?.count;
      told.heavy = tree?.heavy.slice(0, 8).map(([name, n]) => `${name}:${Math.round(n)}`).join(' ');
      told.traced = [await gpu.done()].map(Math.round);
      world.refresh();
      lay();
      await world.settle();
      if (later.length) does('lamps', bake(later));
      return told;
    },
    /** All that waits is done now: for a still, and before the curtain goes up. */
    async settle() {
      renew();
      while (work.length) {
        labour(24);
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
        does('sun', bake(['sun']));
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
      sized = [w, h, ratio];
      const k = Math.min(ratio, level?.scale ?? 2) * fine;
      const [x, y] = [w, h].map((v) => Math.max(1, Math.round(v * k)));
      renderer.setSize(x, y, false);
      Object.assign(renderer.domElement.style, { width: `${w}px`, height: `${h}px` });
      target?.dispose();
      view?.dispose();
      target = picture(x, y, { count: 2, samples: level?.samples ?? 4, depthBuffer: true });
      view = shadows.view(x, y);
      finish.size(x, y, Boolean(level?.spread && body));
      camera.aspect = x / y;
      const slim = camera.aspect < (def.narrow?.aspect ?? 0);
      if (slim !== narrow) {
        narrow = slim;
        if (tree) lay();
      }
    },
    /** With so much of its width drawn: the page makes it as large as it was. */
    fine(k) {
      if (k === fine) return;
      fine = k;
      if (sized) world.size(...sized);
    },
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
    pose(pose) {
      numbers = poseNumbers(pose, body.box.most[1]);
      setPose(shared, numbers);
      stale.his = true;
      return numbers;
    },
    look(change) {
      Object.assign(now, change);
      for (const kind of kinds) kind.update(0, { ...now });
    },
    swap(next, mesh_ = null, ready = {}) {
      const free = empty();
      body = next;
      web = mesh_;
      seeds = ready;
      // The new one is there before the old one is given back: they share their shaders, which are not made again then.
      fill();
      free();
      world.pose(REST);
      if (tree) lay(); // what lies under or on him goes by his shape
    },
    frame(seconds = 0, { labours = 1 } = {}) {
      seconds_ += seconds;
      shared.uSeconds.value += seconds;
      for (const kind of kinds) kind.update(seconds, now);
      roomKit.update(seconds, world);
      kit.update(seconds, world);
      if (sources.step(seconds)) stale.sum = true;
      renew();
      labour(labours);
      eye.exposure *= (eye.goal / eye.exposure) ** (1 - Math.exp(-seconds / (eye.goal < eye.exposure ? 0.25 : 0.7)));
      eye.white = eye.white.map((v, i) => v + (eye.whiteGoal[i] - v) * (1 - Math.exp(-seconds / 0.8)));

      if (stale.his && himself.length) {
        const ball = reach();
        keyed.forEach((id, k) => {
          const s = sources.all[id];
          if (!light.uKeyColour.value[k].w) return;
          const at = s.kind === 4 ? s.at : light.uKeyAt.value[k].toArray().slice(0, 3);
          shadows.castHim(k, { ...s, at }, ball, (from_, from) => {
            const kept = shared.uLampAt.value;
            shared.uLampAt.value = from.toArray();
            shared.uShade.value = null;
            renderer.render(shades, from_);
            shared.uShade.value = isCast;
            shared.uLampAt.value = kept;
          });
        });
        stale.his = false;
      }
      frameCamera();
      draw(camera, view, target);
      const spreads = level?.spread ? kinds.find((kind) => kind.spread)?.spread : null;
      finish.show({
        picture: target, depth: view.looks.depthTexture, clip: [camera.near, camera.far], exposure: eye.white.map((v) => v * eye.exposure), seed: Math.floor(seconds_ * 24) % 64,
        focus: [camera.position.distanceTo(new THREE.Vector3(0, 4, 0)) * 1.5, own.blur * perCm * 0.004],
        wide: spreads, perCm, box: spreads ? himBox() : null,
      });
    },
    /** How many triangles stand in the picture. */
    triangles() {
      let n = 0;
      root.traverse((one) => {
        if (one.isMesh && one.visible) n += ((one.geometry.index ?? one.geometry.attributes.position).count / 3) * (one.count ?? 1);
      });
      return Math.round(n);
    },
    /** What each part of a frame costs, for the bench. median(run): ms. */
    costs(median) {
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
    bytes: () => {
      const { width: w, height: h } = target ?? { width: 0, height: 0 };
      return {
        tiles: tiles.bytes, volumes: volumes.room.bytes() + volumes.near.bytes(), shadows: shadows.bytes, probe: probe.bytes,
        pictures: w * h * (16 + (level?.samples ?? 4) * 20) + (view?.bytes ?? 0) + finish.bytes,
      };
    },
    dispose() {
      gone = true;
      for (const { steps } of work.splice(0)) steps.return();
      empty()();
      roomRoot.userData.free?.();
      clear(root);
      tree?.dispose();
      for (const one of [target, view, small, probed, joined, meter.target, meter.pass, finish, probe, shadows, volumes.near, volumes.room, materials, tiles, gpu]) one?.dispose();
      renderer.dispose();
    },
  };
  /** The part of the picture he is in, for the passes that are his alone: [x, y, w, h], or null. */
  function himBox() {
    const [x, y, z, r] = reach();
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
      does('probe', reflect());
      stale.probe = false;
    }
    if (stale.meter && tree) {
      stale.meter = false;
      meter.reads = Promise.all([meter.reads, readMeter(false)]);
    }
  }
  if (body) world.pose(REST);
  return world;
}
