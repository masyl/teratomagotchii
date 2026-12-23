import { CAMERA, OUT } from './camera.js';
import { COMB } from './comb.js';
import { HAT } from './hat.js';
import { photos } from './photo.js';
import { SCISSORS } from './scissors.js';
import { SOCK } from './sock.js';

/**
 * The objects of the wardrobe mirror (docs/SCENES.md part 4), in the format of defs.js and floor.js (ARCHITECTURE §9.8).
 * They are at home before the mirror (§10.4).
 */
export const MIRROR_DEFS = [CAMERA, HAT, SOCK, COMB, SCISSORS, ...photos(OUT)];
