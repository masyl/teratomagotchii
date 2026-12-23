import { CAMERA, OUT } from './camera.js';
import { photos } from './photo.js';

/**
 * The objects of the wardrobe mirror (docs/SCENES.md part 4), in the format of defs.js and floor.js. Until the room has that place, the
 * player tries them on the desk (ARCHITECTURE §9.8).
 */
export const MIRROR_DEFS = [CAMERA, ...photos(OUT)];
