/**
 * What a stage of the zoo stands on in 3D realism (docs/VIEWS.md part 16, zoo): the table of the museum with him on it, or the realistic place of the room for a stage that is at one, with
 * all other things beside those it has. Nothing is modelled here.
 */
import { place as table, things } from '../../museum/real/place.js';
import { placeOf } from '../../real/world/index.js';

/** The blanket on him: worked out again only when he, or how it lies, is another. */
function wrapped(world) {
  let [last, mesh] = [null, null];
  return (blanket, { slot = '', tucked = [0, 0] }) => {
    const on = /^gotchii\.(top|cover)$/.exec(slot)?.[1] ?? null;
    const key = `${on} ${tucked}`;
    if (key === last && mesh === world.mesh) return;
    [last, mesh] = [key, world.mesh];
    blanket.show({ on: mesh ? on : null, body: mesh, tucked });
  };
}

/** id: `place` of a row of stages.js, or null for the table → a place for createWorld */
export async function placeFor(id) {
  if (!id) return { ...table, id: 'zoo', him: [0, 0, -2], build: (kit, world) => table.build(kit, world, { wrap: wrapped(world) }) };
  const real = await placeOf(id);
  // What it works out by itself while it is looked at (its getters) goes on.
  return Object.create(real, {
    tiles: { value: table.tiles },
    build: {
      *value(kit, world) {
        yield* real.build(kit, world);
        yield* things(kit, world, { without: id, wrap: wrapped(world) });
      },
    },
  });
}
