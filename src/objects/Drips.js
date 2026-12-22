import * as THREE from 'three';
import { PALETTE } from '../palette.js';
import { worldMaterial } from '../util/pixelTexture.js';
import { mulberry32 } from '../util/rng.js';
import { MOTION } from './defs.js';

const COUNT = 10;
const SIZE = 0.9;

/** Falling water drops (cosmetic): a small pool of cubes that vanish on the table. */
export function createDrips(game) {
  const rng = mulberry32(5);
  const geometry = new THREE.BoxGeometry(SIZE, SIZE * 1.5, SIZE);
  const material = worldMaterial({ color: '#a5d9e2', emissive: PALETTE.water });
  const drops = Array.from({ length: COUNT }, () => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'drip';
    mesh.visible = false;
    game.world.add(mesh);
    return { mesh, velocity: new THREE.Vector3() };
  });
  let next = 0;

  return {
    /** Drops `count` drops around `point`; `burst` (cm/s) throws them up and outward. */
    emit(point, { count = 1, scatter = 3, burst = 0 } = {}) {
      for (let i = 0; i < count; i++) {
        const { mesh, velocity } = drops[next++ % COUNT];
        mesh.visible = true;
        mesh.position.set(point.x + (rng() - 0.5) * 2 * scatter, point.y, point.z + (rng() - 0.5) * scatter);
        velocity.set((rng() - 0.5) * burst, burst, (rng() - 0.5) * burst);
      }
    },
    update(dt) {
      for (const { mesh, velocity } of drops) {
        if (!mesh.visible) continue;
        velocity.y -= MOTION.gravity * dt;
        mesh.position.addScaledVector(velocity, dt);
        if (mesh.position.y < (game.scenes.current.supportAt(mesh.position.x, mesh.position.z) ?? 0)) mesh.visible = false;
      }
    },
  };
}
