import { BARE } from '../../world/bare.js';
import { createPrint } from './print.js';
import { books, cactus, pencils, radio } from './props.js';
import { basin, bowl, brush, cook, jar, sponge, spoon, towel } from './things.js';
import { desktop } from './top.js';
import { bin, wall } from './wall.js';

const PARTS = { top: desktop, wall, bin, books, pencils, cactus, radio, basin, bowl, sponge, spoon, towel, brush, jar };

/** The hour of the desk last built, for `sunny`: the wall behind the table takes the low evening sun full in the face,
    the front of the table the morning's; at noon it only lies on the table's left end. */
let facts = null;
const low = (hour) => Math.max(0, 1 - Math.abs(hour - 18.2) / 2.6);

/** The realistic desk (docs/REALROOM.md part 8). `flags.desk.only`: for the bench, the names of what to build beside the table. */
export const place = {
  ...BARE.desk,
  get sunny() { return 0.03 + 0.10 * low(facts?.hour ?? 12) + 0.04 * Math.max(0, 1 - Math.abs((facts?.hour ?? 12) - 8) / 3); },
  without: ['desk', 'deskWall'],
  *build(kit, world) {
    facts = kit.state;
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
