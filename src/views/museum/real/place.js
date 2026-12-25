/**
 * The table of the museum in 3D realism (docs/VIEWS.md part 16, museum): a place for the world of docs/REALROOM.md that has nothing but a table and what lies on it. The things are those of the
 * five places, made by the same functions; nothing is modelled here.
 */
import { BED_DEFS } from '../../../objects/bed.js';
import { bottle } from '../../real/places/bed/bottle.js';
import { rabbit } from '../../real/places/bed/rabbit.js';
import { blanket, pillow } from '../../real/places/bed/soft-things.js';
import { flashlight, musicbox } from '../../real/places/bed/works.js';
import { basin, bowl, brush, cook, jar, sponge, spoon, towel } from '../../real/places/desk/things.js';
import { toys } from '../../real/places/floor/toys.js';
import { things as dressing } from '../../real/places/mirror/things.js';
import { things as sill } from '../../real/places/window/things.js';
import { createTown } from '../../real/places/window/town.js';
import { BARE } from '../../real/world/bare.js';
import { block } from '../../real/world/shapes.js';
import { STANDS } from '../../real/world/stand.js';
import { TABLE } from '../stage.js';

/** What the bed's things are told of how they are; in their place `lying.js` does that, with the duvet and him. */
const ON_BED = {
  bottle, rabbit, blanket, flashlight, musicbox, pillow,
};

/**
 * All that 3D realism has, made by the places that have it: 'desk', 'bed', 'floor', 'mirror' and 'window'. without: one of them, whose things are there already (the zoo at a place of the
 * room); wrap(blanket, told): shows the blanket where he is.
 */
export function* things(kit, world, { without = null, wrap = (blanket) => blanket.show({}) } = {}) {
  const own = { mush: cook(kit) };
  for (const make of [basin, bowl, sponge, spoon, towel, brush, jar]) {
    yield* make(kit, world, own);
    yield;
  }
  for (const [id, make] of Object.entries(ON_BED)) {
    const made = make(kit);
    kit.thing(BED_DEFS.find((one) => one.id === id), {
      object: made.object,
      show(told) {
        made.set?.({ wet: told.wet ?? 0 });
        if (id === 'blanket') wrap(made, told);
        else made.show?.(id === 'pillow' ? { weight: told.weight ?? 0, up: told.up ? 1 : 0 } : told);
      },
    });
    yield;
  }
  if (without !== 'floor') yield* toys(kit);
  if (without !== 'mirror') yield* dressing(kit, world, kit.group());
  if (without !== 'window') yield* sill(kit, createTown(kit, world));
}

export const place = {
  ...BARE.desk,
  id: 'museum',
  him: [0, 0, 0],
  meter: [0, 1, 0],
  near: { from: [-48, -4, -24], to: [48, 34, 30] },
  probe: [0, 24, 14],
  tiles: ['terry', 'soil', 'plastic', 'steel', 'wood', 'paper'],
  without: STANDS,
  *build(kit, world, how) {
    const { back, front, half } = TABLE;
    const [w, d] = [2 * half, front - back];
    kit.put(block([w, 3, d], 0.4), kit.make('cotton', { colour: '#8d8273', age: [0, 0, 0, 0] }), { at: [0, -1.5, (front + back) / 2], still: true, name: 'table' });
    // Behind it one plain wall, so that nothing of the room is seen.
    kit.put(block([900, 500, 2], 0.2), kit.make('cotton', { colour: '#4b4652', age: [0, 0, 0, 0] }), { at: [0, 60, back - 34], still: true, casts: false, name: 'wall' });
    yield;
    yield* things(kit, world, how);
  },
};
