import { createHair } from './hair/index.js';
import { createParts, withLiving } from './parts/index.js';
import { createSkin } from './skin/index.js';
import { createSheet } from './tattoos/sheet.js';

/** All that he is made of (docs/BODY.md part 8), joined: the lids move with the eyes on skin, hair and parts alike, and the down is the skin's own. In the order in which it is made. At the end the paper and the sponge with which a tattoo is put on him. */
export const MAKERS = [withLiving(createSkin), createParts, withLiving((at) => createHair({ ...at, down: false })), createSheet];
