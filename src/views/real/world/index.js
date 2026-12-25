import { BARE } from './bare.js';

/**
 * The way in for whoever shows a place (docs/REALROOM.md part 2). Nothing of a place is loaded before it is asked for.
 *
 *   const place = await placeOf('desk');
 *   const world = createWorld({ canvas, place, size: 'full', level: LEVELS.full, body, makers, look, state });
 *   await world.load(); world.size(w, h, devicePixelRatio); … world.frame(seconds)
 *
 * Several places that share what is dear: `openHouse({ canvas, level, size, makers, look })`, and `house` in createWorld (part 2.2).
 */
export { createWorld, openHouse, WORLD_LEVELS } from './stage.js';
export { BARE };

/** The scenes that are built, each in a chunk of its own. A place without one is the bare room there. */
const BUILT = import.meta.glob('../places/*/index.js');
export async function placeOf(id) {
  if (id === 'proof' || id === 'samples') return (await import('./proof.js'))[id];
  const load = BUILT[`../places/${id}/index.js`];
  return load ? (await load()).place : BARE[id];
}
