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
  sunny: 0.03,
  without: ['desk', 'deskWall'],
  *build(kit, world) {
    const { only } = kit.state.flags.desk ?? {};
    // The day on the calendar: `date` of the state; without it, this device's. The page turns by itself.
    const today = () => (kit.state.date ? new Date(kit.state.date) : new Date());
    let day = today().toDateString();
    const own = { print: yield* createPrint(kit, today()), mush: cook(kit) };
    for (const [name, make] of Object.entries(PARTS)) {
      if (only && name !== 'top' && !only.includes(name)) continue;
      yield* make(kit, world, own);
      yield;
    }
    kit.every(() => {
      const now = today();
      if (now.toDateString() === day) return;
      day = now.toDateString();
      own.print.page(now);
    });
  },
};
