/** The 24 water tattoos as pictures (docs/TATTOOS.md part 5). Which ones there are and which page they are on is the game's: src/game/tattoos.js. */
import { DESIGNS } from '../game/tattoos.js';
import { beasts } from './draw/beasts.js';
import { space } from './draw/space.js';
import { sweet } from './draw/sweet.js';
import { tough } from './draw/tough.js';
import { print } from './print.js';

const DRAWN = { ...beasts, ...space, ...tough, ...sweet };
/** What the paper says beside the name: what is special about its ink. */
export const SHINES = { beetle: 'foil', comet: 'glitter', moon: 'glow', ghost: 'glow' };

const made = new Map();
/** id: of the design; size: px of its square → { print, line, white } (print.js), made once for each size. */
export function tattoo(id, size) {
  const key = `${id} ${size}`;
  if (!made.has(key)) made.set(key, print(DRAWN[id], { size, seed: DESIGNS.indexOf(id) + 1 }));
  return made.get(key);
}
