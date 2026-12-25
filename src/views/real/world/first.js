import * as THREE from 'three';

/**
 * The first picture of a place on a device that never saw its shaders (docs/REALROOM.md part 2.4). There a shader takes a tenth of a second and more to get ready, most of it when
 * something is drawn with it for the first time; three quarters of them are what a single thing has of its own. So everything of the room stands there in the shader that things
 * share, and gets its own, one after the other, while one looks. Where the shaders are known all of it is there from the first picture on.
 */

/** What is drawn alone. */
const ALONE = 30;
/** A draw that takes longer, ms, and so many times as long as the same one again, was the first of its shader on this device. */
const NEW = [25, 4];
/** So many are made ready beside each other. */
const MANY = 6;

export function createFirst({ house, scene, camera }) {
  const { renderer, gpu } = house; // house.isNew: this device had to make shaders
  /** What waits for its own shader: { material, meshes, of: the promise, isReady }. */
  const waiting = [];
  const seen = new Set();

  function isThere(one) {
    while (one.parent) one = one.parent;
    return one === scene;
  }
  /** Everything under `root` in the shader that things share; what has none of those is not seen yet. */
  function strip(root, last = null) {
    const all = new Map();
    root.traverse((mesh) => {
      const { material } = mesh;
      if (material?.userData?.first === undefined) return;
      if (!all.has(material)) all.set(material, { material, meshes: [], isReady: false, of: null, isLast: false });
      const one = all.get(material);
      one.meshes.push(mesh);
      for (let at = mesh; at && !one.isLast; at = at.parent) one.isLast = at === last;
      if (material.userData.first) mesh.material = material.userData.first;
      else mesh.userData.isUnseen = mesh.layers.isEnabled(0), mesh.layers.disable(0);
    });
    // What is not there at all comes first, and the things before the walls.
    const rank = ({ material, isLast }) => (material.userData.first ? 1 : 0) + (isLast ? 2 : 0);
    waiting.push(...[...all.values()]);
    waiting.sort((a, b) => rank(a) - rank(b));
  }
  /** Draws that mesh alone, as in the picture, and waits for it. → ms */
  async function warm(mesh, material = mesh.material) {
    const [own, isCulled, mask, clears] = [mesh.material, mesh.frustumCulled, mesh.layers.mask, scene.background];
    const from = performance.now();
    Object.assign(mesh, { material, frustumCulled: false });
    mesh.layers.enable(ALONE);
    camera.layers.set(ALONE);
    scene.background = null;
    renderer.setRenderTarget(house.target);
    renderer.clear(); // PlayCanvas throws depth and samples away after each picture
    renderer.render(scene, camera);
    camera.layers.set(0);
    Object.assign(mesh, { material: own, frustumCulled: isCulled });
    mesh.layers.mask = mask;
    scene.background = clears;
    await gpu.done();
    return performance.now() - from;
  }
  function begin(one) {
    const [mesh] = one.meshes;
    const own = mesh.material;
    mesh.material = one.material;
    renderer.setRenderTarget(house.target);
    one.of = renderer.compileAsync(mesh, camera, scene).then(() => (one.isReady = true));
    one.of.catch(() => (one.isReady = true)); // it is told where shaders are watched (gpu.js)
    mesh.material = own;
  }
  /** One of them gets on. → whether something was done, or a promise of it */
  function step() {
    const next = waiting.find(({ of }) => !of);
    if (next && waiting.filter(({ of, isReady }) => of && !isReady).length < MANY) return begin(next), true;
    const at = waiting.findIndex(({ isReady }) => isReady);
    if (at < 0) return false;
    const [{ material, meshes: given }] = waiting.splice(at, 1);
    // He is another one now, or a thing was taken away for good.
    const meshes = given.filter(isThere);
    if (!meshes.length) return true;
    const dress = () => {
      for (const mesh of meshes) {
        mesh.material = material;
        if (mesh.userData.isUnseen) mesh.layers.enable(0);
        delete mesh.userData.isUnseen;
      }
      return true;
    };
    return house.isNew ? warm(meshes[0], material).then(dress) : dress();
  }
  return {
    strip,
    get left() { return waiting.length; },
    /** Every shader of what is seen now, drawn once, one after the other, the longest first; where those are known the others are too. pause(): a frame may come between. */
    async ready({ pause, told = () => {} }) {
      const list = [];
      scene.traverseVisible((mesh) => {
        if (!mesh.isMesh || !mesh.layers.isEnabled(0) || Array.isArray(mesh.material)) return;
        const { vertexShader = '', fragmentShader = '', defines, blending } = mesh.material;
        const key = [mesh.isInstancedMesh, blending, JSON.stringify(defines), vertexShader, fragmentShader].join();
        if (seen.has(key)) return;
        seen.add(key);
        list.push(mesh);
      });
      list.sort((a, b) => b.material.fragmentShader?.length - a.material.fragmentShader?.length);
      let late = 0;
      for (const [i, mesh] of list.entries()) {
        const ms = await warm(mesh);
        // The first of them also brings its shapes and pictures to the card: the next three tell. A single late one is a busy machine.
        if (i && i < 4 && ms > NEW[0] && ms > NEW[1] * (await warm(mesh))) late++;
        house.isNew ||= late > 1;
        if (i === 3 && !house.isNew) return;
        told((i + 1) / list.length);
        await pause();
      }
    },
    /** All that is left, before anything is shown. whole: also when this device has yet to make them. */
    async all({ pause, whole }) {
      if (!house.isNew) {
        // The room is known, and this place may not be.
        const [one] = waiting.filter(({ meshes }) => meshes.some(isThere));
        if (one) {
          begin(one);
          await one.of.catch(() => {});
          const mesh = one.meshes.find(isThere);
          const ms = await warm(mesh, one.material);
          house.isNew = ms > NEW[0] && ms > NEW[1] * (await warm(mesh, one.material));
        }
        if (house.isNew && !whole) return;
        for (const one of waiting) if (!one.of) begin(one);
        await Promise.allSettled(waiting.map(({ of }) => of));
      }
      while (waiting.length) if (!(await step()) || house.isNew) await pause();
    },
    /** The rest while one looks: a step in every frame (stage.js `does`). */
    *rest() {
      while (waiting.length) {
        let isBusy = false;
        const did = step();
        if (did?.then) {
          isBusy = true;
          did.catch(() => {}).then(() => (isBusy = false));
        }
        do yield; while (isBusy);
      }
    },
  };
}
