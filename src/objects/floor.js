import { BALL } from './ball.js';
import { CONTROLLERS } from './controller.js';
import { MARKERS } from './markers.js';
import { NOTE_DEFS } from './note.js';
import { PAPER } from './paper.js';

/**
 * The objects of the rug by the door (docs/SCENES.md part 4): their definitions, in the format of defs.js, one file per object
 * with its body and what it does by itself. Their home is the place `floor`; until the room has it, the player tries them on
 * the desk (ARCHITECTURE §9.6).
 *
 * On top of the format, `behave(game, it)` → what the thing does of its own, all optional:
 *   release({ velocity, spot, thrown, tossed }) → `thrown`: no hand laid it down; `tossed`: the player threw it (`toss`); true when it moves by itself from here on; move(dt) → true while it does
 *   held(dt)        each frame in a hand, before the tool rules
 *   idle(dt)        each frame while no hand has it
 *   cut()               it goes along to another place, in a hand or in what one holds: where it was before means nothing
 *   gone()              it was taken out of the scene: what it has outside its own body goes too
 *   action({ sides })   the primary action; actionKey: its name on the button
 *   lay(own)        it was laid down at rest (a reset, a load): what `save()` gave, or undefined for as at the start
 *   save()          plain data, kept with the thing
 *   view()          more for the body's `show`
 *   prepare(own)    before a place is looked for at a reset or a load: how much it covers may depend on what `save()` gave
 *   used()          he took it (`use` of kind `treat`)
 *   how()           more for `applyCare` while it is rubbed on him
 *   receive(guest)  a piece of it (`def.of`) is back in it
 *   thing           more fields of the interactable (§8)
 */
export const FLOOR_DEFS = [BALL, MARKERS, PAPER, ...CONTROLLERS, ...NOTE_DEFS];
