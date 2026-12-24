import { BARE } from '../../world/bare.js';
import { createPrint } from './print.js';
import { books, cactus, pencils, radio } from './props.js';
import { basin, bowl, brush, cook, jar, sponge, spoon, towel } from './things.js';
import { desktop } from './top.js';
import { bin, wall } from './wall.js';

const PARTS = { top: desktop, wall, bin, books, pencils, cactus, radio, basin, bowl, sponge, spoon, towel, brush, jar };

/** The realistic desk (docs/REALROOM.md part 8). `flags.desk.only`: for the bench, the names of what to build beside the table. */
export const place = {
  ...BARE.desk,
  without: ['desk', 'deskWall'],
  tiles: ['soil', 'foam', 'terry'],
  *build(kit, world) {
    const { only } = kit.state.flags.desk ?? {};
    const day = kit.state.date ? new Date(kit.state.date) : new Date();
    const own = { print: yield* createPrint(kit, day), mush: cook(kit) };
    for (const [name, make] of Object.entries(PARTS)) {
      if (only && name !== 'top' && !only.includes(name)) continue;
      yield* make(kit, world, own);
      yield;
    }
  },
};
