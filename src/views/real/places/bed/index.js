import { BED_DEFS } from '../../../../objects/bed.js';
import { BARE } from '../../world/bare.js';
import { bedstead } from './bedstead.js';
import { bottle } from './bottle.js';
import { createDuvet } from './duvet.js';
import { comic, nightstand, sock } from './litter.js';
import { rabbit } from './rabbit.js';
import { blanket, pillow } from './soft-things.js';
import { createLying } from './lying.js';
import { flashlight, musicbox } from './works.js';

/** The realistic bed (docs/REALROOM.md part 8): the duvet he sits on, what lies there, and the bed and the nightstand round it. */
const definition = (id) => BED_DEFS.find((one) => one.id === id);

export const place = {
  ...BARE.bed,
  without: ['bed', 'nightstand'],
  tiles: ['terry'],
  *build(kit, world) {
    const duvet = createDuvet(kit); yield;
    yield* bedstead(kit);
    yield* nightstand(kit); yield;
    comic(kit, duvet.heightAt); yield;
    sock(kit, duvet.heightAt); yield;
    const made = {};
    for (const [id, make] of Object.entries({ blanket, pillow, bottle, rabbit, musicbox, flashlight })) {
      made[id] = make(kit);
      yield;
    }
    // The last one that is laid tells the duvet: by then every one is on its mark.
    const lying = createLying(kit, world, duvet, made);
    const ids = Object.keys(made);
    for (const id of ids) kit.thing(definition(id), { object: made[id].object, show: (own) => { lying.show(id, own); if (id === ids.at(-1)) lying.settle(); } });
  },
};
