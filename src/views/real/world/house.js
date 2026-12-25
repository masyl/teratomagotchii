import * as THREE from 'three';
import { REST, poseNumbers } from '../../../body/index.js';
import { LIGHT_GLSL, createShared, setPose, webOf } from '../common.js';
import { followKinds } from '../follow.js';
import { VERTEX_LIGHT } from '../hair/shaders.js';
import { createFinish } from './finish.js';
import { createGpu, makeRenderer, picture } from './gpu.js';
import { HAIR_LIGHT_GLSL, HIS_LIGHT_GLSL, inHisUnit } from './his.glsl.js';
import { KEYS } from './light.glsl.js';
import { createMaterials } from './materials.js';
import { createShadows } from './shadows.js';
import { createTiles, leaseTiles } from './tiles.js';

/**
 * What all places of the realistic room have in common, made once (docs/REALROOM.md part 2.2): the canvas and its renderer, the tiles, the pictures that a frame goes
 * through, the maps of the shadows, Gotchii himself, and every shader that was ever compiled. A place (stage.js) stands in it; one of them is `here`, and what it shines
 * with is in the uniforms of `light`, which the materials of all places share.
 */
export function createHouse({ canvas = null, level, size = 'full', own, makers = [], look = {}, room = [] }) {
  const renderer = makeRenderer(canvas);
  const gpu = createGpu(renderer);
  const shared = createShared();
  // His hair draws what throws its shadow only while there is no picture of the shadows: here that is while castHim() is at work.
  const isCast = new THREE.Texture();
  shared.uShade.value = isCast;
  const now = { ...look };

  const shadows = createShadows(gpu, own);
  const sight = { uSight: { value: new THREE.Vector4() }, uSightRoom: { value: new THREE.Vector4() }, uSightHow: { value: 0 } };
  Object.assign(shadows.looks.uniforms, sight);
  const four = () => Array.from({ length: KEYS }, () => new THREE.Vector4());
  /** How the shaders are made where something is left out (graphics/settings.js). */
  const defines = { ...(own.soft === false && { STRAIGHT: 1 }), ...(own.shadows === false && { OPEN: 1 }), ...(own.mirror === false && { DULL: 1 }) };
  const light = {
    uKeyAt: { value: four() }, uKeyColour: { value: four() }, uKeyAxis: { value: four() },
    uRoomFrom: { value: new THREE.Vector3() }, uRoomSize: { value: [1, 1, 1] }, uNearFrom: { value: new THREE.Vector3() }, uNearSize: { value: [1, 1, 1] },
    uCell: { value: [own.room, own.near] }, uHasNear: { value: 0 },
    uProbe: { value: null }, uProbeAt: { value: new THREE.Vector3() }, uProbeFrom: { value: new THREE.Vector3() }, uProbeTo: { value: new THREE.Vector3() },
    uVeil: { value: null }, uVeilDepth: { value: null }, uVeilSize: { value: [1, 1, 1, 1] }, uClip: { value: [1, 700] }, uVeiled: { value: 0 }, uProbing: { value: 0 },
    ...sight,
    uHimAt: { value: new THREE.Vector4() }, uHimTone: { value: new THREE.Vector3() },
    ...Object.fromEntries(['uRoom', 'uNear'].flatMap((a) => ['R', 'G', 'B'].map((c) => [a + c, { value: null }]))),
  };
  const his = { ...light, uMain: { value: 0 }, uHisUnit: { value: 1 }, uSilver: { value: new THREE.Vector4() }, uSilverAt: { value: 0 }, ...Object.fromEntries(['uStill', 'uHis', 'uStillView', 'uHisView', 'uSpan', 'uSunFrom', 'uSunHis', 'uHim', 'uBack', 'uCoarse'].map((name) => [name, shadows.uniforms[name]])) };
  // Without a veil the things of the room ask the maps themselves.
  if (defines.STRAIGHT) for (const name of ['uStill', 'uHis', 'uStillView', 'uHisView', 'uSpan', 'uSunFrom', 'uSunHis', 'uHim', 'uCoarse']) light[name] = shadows.uniforms[name];
  Object.assign(shadows.uniforms, { uKeyAt: light.uKeyAt, uKeyColour: light.uKeyColour });

  const tiles = createTiles(gpu, { shrink: own.tiles, sharp: own.sharp, stay: [...room, 'clouds'] });
  const materials = createMaterials(gpu, tiles, light, defines);
  const small = shadows.view(128, 128);
  const probed = picture(128, 128, { count: 2, depthBuffer: true });
  const joined = materials.join();
  const finish = createFinish(gpu);
  const meter = {
    target: picture(8, 1, { type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }),
    pass: materials.meter(Object.fromEntries(['uStill', 'uStillView', 'uSunFrom'].map((name) => [name, shadows.uniforms[name]]))),
  };

  // ─── Shaders stay ───
  const held = new Set();
  const keepers = new Set();
  /** In the place of `dispose`: the first material of every shader stays, so that nobody has to wait for that shader again. */
  function give(material) {
    if (keepers.has(material)) return;
    const programs = [...(renderer.properties.get(material).programs?.values() ?? [])];
    if (gone || !programs.some((program) => !held.has(program))) return void material.dispose();
    programs.forEach((program) => held.add(program));
    keepers.add(material);
  }
  let gone = false;

  // ─── Gotchii ───
  const people = new THREE.Group();
  let [kinds, web, body, seeds, numbers] = [[], null, null, {}, null];
  /** His shapes with the material that throws a shadow, and with one that tells the veil where he is. */
  const [himself, shapes, shades] = [[], new THREE.Scene(), new THREE.Scene()];
  const LOOKS = shadows.looks.fragmentShader;
  /** One of his kinds into the picture, lit as the house is. */
  function dress(kind) {
    people.add(kind.object);
    kind.object.traverse((one) => {
      for (const material of [one.material].flat()) {
        const isLit = [material?.fragmentShader?.includes(LIGHT_GLSL), material?.vertexShader?.includes(VERTEX_LIGHT)];
        if (!isLit.some(Boolean)) continue;
        if (isLit[0]) {
          const lit = material.fragmentShader.replace(LIGHT_GLSL, HIS_LIGHT_GLSL);
          // What only multiplies the light that is there has none of its own.
          material.fragmentShader = inHisUnit(lit, material.blendDst !== THREE.SrcColorFactor);
        }
        if (isLit[1]) material.vertexShader = material.vertexShader.replace(VERTEX_LIGHT, HAIR_LIGHT_GLSL);
        Object.assign(material.uniforms, his);
        material.defines = { ...material.defines, ...defines };
        material.needsUpdate = true;
      }
      const { shade } = one.userData;
      if (!shade || !one.isMesh) return;
      const like = (material) => {
        const copy = one.isInstancedMesh ? null : new THREE.Mesh(one.geometry, material);
        if (!copy) return;
        copy.frustumCulled = false;
        copy.userData.of = one;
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
  /** How large he lies there, for the light. */
  function lie() {
    shadows.uniforms.uHim.value = 1;
    const { least, most } = body.box;
    light.uHimAt.value.set(0, most[1] * 0.47, 0, 0.9 * (most[1] * 0.5 * (most[0] - least[0]) * 0.5 * (most[2] - least[2]) * 0.5) ** (1 / 3));
    light.uHimTone.value.setFromColor(new THREE.Color(now.tone ?? '#d8b89a'));
  }
  function fill() {
    web ??= body.mesh(webOf(level));
    kinds = makers.map((make) => make({ body, mesh: web, shared, level, look: { ...now }, seeds }));
    kinds.forEach(dress);
    lie();
  }
  /** What gives back what is not drawn any more, a picture later. */
  const free = [];
  /** One of them out of it → what gives back what he had on the card. */
  function undress(kind) {
    people.remove(kind.object);
    const its = new Set();
    kind.object.traverse((one) => its.add(one));
    const mine = himself.filter(({ userData }) => its.has(userData.of));
    for (const one of mine) {
      one.removeFromParent();
      himself.splice(himself.indexOf(one), 1);
    }
    return () => {
      kind.dispose();
      for (const one of mine) one.userData.own?.dispose();
    };
  }
  /** Takes him out → a function that gives back what he had on the card. */
  function empty() {
    for (const one of free.splice(0)) one();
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

  // ─── The pictures of a frame ───
  let [target, view] = [null, null];
  let [sized, fine] = [null, 1];
  function resize() {
    const [w, h, ratio] = sized;
    const k = Math.min(ratio, level?.scale ?? 2) * fine;
    const [x, y] = [w, h].map((v) => Math.max(1, Math.round(v * k)));
    Object.assign(renderer.domElement.style, { width: `${w}px`, height: `${h}px` });
    if (target?.width === x && target.height === y) return;
    renderer.setSize(x, y, false);
    target?.dispose();
    view?.dispose();
    target = picture(x, y, { count: 2, samples: level?.samples ?? 4, depthBuffer: true });
    // Without a veil, and with nothing out of focus, nobody looks at it.
    view = own.soft === false && !own.blur ? shadows.view(8, 8) : shadows.view(x, y);
    finish.size(x, y, Boolean(level?.spread && makers.length), { glare: own.glare !== false, blur: Boolean(own.blur) });
  }

  let warmed = null;
  const house = {
    renderer, gpu, shared, now, light, his, own, defines, shadows, tiles, small, probed, joined, finish, meter, people, shapes, shades, himself, isCast, give,
    /** The place that is shown, or that is at work with the light. */
    here: null,
    /** This device did not know the shaders (first.js). */
    isNew: false,
    get kinds() { return kinds; },
    get mesh() { return web; },
    get body() { return body; },
    get numbers() { return numbers; },
    get target() { return target; },
    get view() { return view; },
    leaseFor: (id) => leaseTiles(tiles, id),
    /** The shaders of all that is drawn over a whole picture, compiled beside each other; `more`: those of a place. */
    warm(more = []) {
      const mine = gpu.compile([...more, ...(warmed ? [] : [joined, meter.pass, ...finish.passes, ...shadows.passes])]);
      const many = warmed ? null : gpu.compile([shadows.looks, shadows.distance], true);
      warmed = Promise.all([warmed, mine, many]);
      return warmed;
    },
    /** He is this one from now on, whoever he was. */
    wear(next, mesh = null, ready = {}) {
      const free = empty();
      [body, web, seeds] = [next, mesh, ready];
      // The new one is there before the old one is given back: they share their shaders, which are not made again then.
      if (level) fill();
      free();
      house.pose(REST);
      if (house.here) house.here.stale.his = true;
    },
    /** As `follow` and `rest` of ../stage.js. */
    follow(next, ready = {}, isStill = false) {
      // Those before were drawn once more since then: the new ones have their shaders from them.
      for (const one of free.splice(0)) one();
      const swap = (old, made) => {
        free.push(undress(old));
        dress(made);
      };
      const all = followKinds({ kinds, makers, from: body, isStill, at: { body: next, mesh: web, shared, level, look: { ...now }, seeds: ready }, swap });
      if (!all) return false;
      [kinds, body, seeds] = [all, next, ready];
      lie();
      if (house.here) house.here.stale.his = true;
      return true;
    },
    rest(found) {
      for (const kind of kinds) kind.rest?.(found);
    },
    /** His shaders, ahead of the first picture. */
    async dress(camera, scene) {
      renderer.setRenderTarget(probed);
      await Promise.all([[people, scene], [shades, shades], [shapes, shapes]].map(([what, where]) => renderer.compileAsync(what, camera, where)));
    },
    pose(pose) {
      numbers = poseNumbers(pose, body.box.most[1]);
      setPose(shared, numbers);
      if (house.here) house.here.stale.his = true;
      return numbers;
    },
    look(change) {
      Object.assign(now, change);
      for (const kind of kinds) kind.update(0, { ...now });
    },
    size(...to) {
      sized = to;
      resize();
    },
    fine(k) {
      if (k === fine) return;
      fine = k;
      if (sized) resize();
    },
    reach() {
      const { least, most } = body.box;
      return [0, most[1] * 0.47, 0, Math.max(Math.hypot(most[0], most[2]), Math.hypot(least[0], least[2]), most[1] * 0.5) + 2];
    },
    get pictureBytes() {
      const { width: w, height: h } = target ?? { width: 0, height: 0 };
      return w * h * (16 + (level?.samples ?? 4) * 20) + (view?.bytes ?? 0) + finish.bytes;
    },
    dispose() {
      gone = true;
      empty()();
      for (const one of [target, view, small, probed, joined, meter.target, meter.pass, finish, shadows, materials, tiles, gpu, ...keepers]) one?.dispose();
      renderer.dispose();
    },
  };
  return house;
}
