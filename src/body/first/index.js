import rises from './rises.js';
import round from './round.js';
import slumps from './slumps.js';
import spreads from './spreads.js';

/** The three first days to choose from (docs/BODY.md part 2.5). Their names for the player: `real.first.<name>`, in the strings of the view. */
export const FIRST = { slumps, rises, spreads };
/** All that the view `real` can show: those three, and the one of the pixel 3D (part 2.6). */
export const SHAPES = { ...FIRST, round };
