import { BARE } from '../../world/bare.js';
import { cushion, fluff, plate } from './corner.js';
import { door } from './door.js';
import { carpetBar, createHall, floorBoards, hallway } from './hall.js';
import { rug } from './rug.js';
import { factsOf } from './state.js';
import { telly } from './telly.js';
import { toys } from './toys.js';

/** The rug by the door (docs/REALROOM.md part 8, floor; the 3D's: src/scene/defs/floor.js). x runs along the wall with the door, which is at z = −47; the rug's top is y = 0. */
export const place = {
  ...BARE.floor,
  /** The eye rests between him and the door, not on the darkest spot of the rug; little of a sunny noon ever gets here. */
  meter: [-8, 0, -24], sunny: 0.012, exposure: 1.15,
  without: ['rug', 'telly', 'door'],
  *build(kit, world) {
    const hall = createHall(kit);
    yield* floorBoards(kit, hall);
    hallway(kit, hall);
    carpetBar(kit, hall);
    yield* door(kit);
    yield* rug(kit, hall);
    const tv = yield* telly(kit, world, hall);
    yield* cushion(kit);
    fluff(kit);
    const wall = yield* plate(kit);
    yield* toys(kit);
    const step = (seconds) => {
      const facts = factsOf(kit.state);
      hall.step(seconds, facts, world.root.position);
      tv(seconds, facts);
      wall(facts);
    };
    step(0);
    kit.every(step);
  },
};
