import * as THREE from 'three';
import { PALETTE } from '../palette.js';
import { pixelTexture, worldMaterial } from '../util/pixelTexture.js';

/** Stub scene: a table top, a back wall, two lights. Looks and cuts resolve at once. */

const bounds = { minX: -42, maxX: 42, minZ: -30, maxZ: 18 };
const spawns = {
  gotchii: [0, 0, -2],
  sponge: [-28, 0, 6],
  basin: [-30, 0, -14],
  towel: [-13, 0, 13],
  brush: [13, 0, 13],
  spoon: [28, 0, 6],
  bowl: [30, 0, -14],
};
const inside = (x, z) => x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ;

const planks = () =>
  pixelTexture({
    size: [32, 32],
    seed: 7,
    draw(put, rng) {
      put(0, 0, PALETTE.wood, 32, 32);
      for (let i = 0; i < 60; i++) put(rng() * 32, rng() * 32, PALETTE.woodDark, 3 + rng() * 5, 1);
      for (let y = 0; y < 32; y += 8) put(0, y, PALETTE.woodDark, 32, 1);
    },
  });

const wallpaper = () =>
  pixelTexture({
    size: [16, 16],
    seed: 3,
    draw(put) {
      put(0, 0, PALETTE.wall, 16, 16);
      put(0, 0, PALETTE.wallDark, 4, 16);
    },
  });

export function createScenes(game) {
  const group = new THREE.Group();
  group.name = 'stub-desk';
  const width = bounds.maxX - bounds.minX;
  const depth = bounds.maxZ - bounds.minZ;
  const midZ = (bounds.minZ + bounds.maxZ) / 2;

  const wood = planks();
  wood.repeat.set(3, 2);
  const table = new THREE.Mesh(new THREE.BoxGeometry(width, 3, depth), worldMaterial({ map: wood }));
  table.position.set(0, -1.5, midZ);
  const paper = wallpaper();
  paper.repeat.set(15, 9);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(200, 120), worldMaterial({ map: paper }));
  wall.position.set(0, 20, bounds.minZ);
  const sun = new THREE.DirectionalLight('#ffe9d6', 2.4);
  sun.position.set(-20, 40, 24);
  group.add(table, wall, sun, new THREE.HemisphereLight('#cfd4ff', '#6a4b3c', 1.4));
  game.world.add(group);

  const wallPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -bounds.minZ);
  const tablePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();

  const current = {
    id: 'desk',
    def: { id: 'desk', bounds, spawns },
    group,
    bounds,
    spawns,
    supportAt: (x, z) => (inside(x, z) ? 0 : null),
    raycastSupport(ray, target = new THREE.Vector3()) {
      if (ray.intersectPlane(tablePlane, hit) && inside(hit.x, hit.z)) return target.copy(hit);
      if (ray.intersectPlane(wallPlane, hit) && hit.y >= 0) return target.copy(hit);
      return null;
    },
  };

  game.handLook.setLight({ direction: [-0.4, 0.8, 0.45], tint: '#ffe9d6', ambient: 0.55 });
  game.events.emit('scene', { id: 'desk' });
  let lampOn = game.settings.get('lamp') !== false;
  return {
    current,
    /** No lamp here: only its state. */
    get lampOn() {
      return lampOn;
    },
    setLamp(on) {
      if (!!on === lampOn) return;
      lampOn = !!on;
      game.settings.set('lamp', lampOn);
      game.events.emit('lamp', { on: lampOn });
    },
    reset() {
      this.setLamp(game.settings.defaultOf('lamp'));
    },
    list: () => ['desk'],
    goTo: () => Promise.resolve(),
    look: () => Promise.resolve(),
    chunk: { uniforms: {}, glsl: 'vec3 sceneLook(vec3 color, vec2 px, float depth) { return color; }' },
    params: {},
    update() {},
  };
}
