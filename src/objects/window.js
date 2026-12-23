import { GLOBE } from './globe.js';
import { HANDFAN } from './handfan.js';
import { MAGNIFIER } from './magnifier.js';
import { MISTER } from './mister.js';

/**
 * The objects of the windowsill (docs/SCENES.md part 4), in the format of defs.js and floor.js, one file each. Until the room has the
 * place `window`, the player tries them on the desk (ARCHITECTURE §9.9).
 */
export const WINDOW_DEFS = [MISTER, HANDFAN, MAGNIFIER, GLOBE];
