import { MIRROR } from '../../../../room/plan.js';
import { BARE } from '../../world/bare.js';
import * as THREE from 'three';
import { bed } from './bed.js';
import { door } from './door.js';
import { mirror } from './glass.js';
import { things } from './things.js';
import { trunk } from './trunk.js';
import { wardrobe } from './wardrobe.js';

/**
 * Before the wardrobe mirror (docs/REALROOM.md part 8): the trunk whose lid is the table, the leaf with the glass, the wardrobe open beside it, and what lies there. Beside it the
 * head of the bed and the nightstand.
 */
const { def } = BARE.mirror;
const [X, Y, Z] = def.at.position;

export const place = {
  ...BARE.mirror,
  // Where things lie when the shared game does not say: the 3D finds these spots by itself (ARCHITECTURE 9.4), its definition has the camera's alone.
  def: {
    ...def,
    spawns: { hat: [11.4, 0, 5.6], sock: [15.2, 0, -5.8], comb: [-13.3, 0, -7.7], scissors: [13.3, 0, -15.3], ...def.spawns },
    narrow: { ...def.narrow, spawns: { hat: [11.4, 0, 5.6], sock: [15.2, 0, -5.8], comb: [-13.3, 0, -11.5], scissors: [13.3, 0, -15.3], ...def.narrow.spawns } },
  },
  /** What throws the light back on him from behind (part 4.6 of REALROOM.md): the glass, in the frame of the place, its middle at x = 0. */
  silver: { z: Z - MIRROR.at[2], half: MIRROR.width / 2, from: MIRROR.y[0], to: MIRROR.y[1] },
  /** z: from behind it the leaf with the glass, and all that stands beside it, is gone (part 4.7). */
  back: Z - MIRROR.at[2] + 1.5,
  without: ['mirror', 'trunk', 'wardrobe', 'bed', 'nightstand'],
  *build(kit, world) {
    yield* trunk(kit, [-7, 0, -3.9]);
    yield* wardrobe(kit, { at: new THREE.Vector3(X, -Y, Z), turn: Math.PI });
    yield* bed(kit, { at: new THREE.Vector3(X, -Y, Z), turn: Math.PI });
    const leaf = kit.group(kit.root, [0, 0, Z - MIRROR.at[2]]);
    leaf.name = 'mirror';
    const wood = yield* door(kit, leaf);
    leaf.userData.glass = mirror(kit, world, leaf, wood, [def.camera.position[1], def.camera.position[2] - leaf.position.z]); // its `bytes` are not in the world's own
    yield;
    yield* things(kit, world, leaf);
  },
};
