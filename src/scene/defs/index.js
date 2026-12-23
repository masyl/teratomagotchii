import { bed } from './bed.js';
import { desk } from './desk.js';
import { floor } from './floor.js';
import { mirror } from './mirror.js';
import { windowsill } from './window.js';

/**
 * The places of the bedroom the player can go to, in the order the key goes through them. A new one is its definition here (ARCHITECTURE §10)
 * and its name, `scene.<id>`, in the strings. The first is where a new game starts.
 */
export const DEFS = [desk, bed, windowsill, mirror, floor];
