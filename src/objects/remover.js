import { tube } from './cream.js';

/**
 * The tube of hair removal cream (ARCHITECTURE §9.12): the same thing of a hand as the hair cream, blue where that is rose. From a dab of it the spot under it is bald
 * for good (`gotchii.groom.dabBare`).
 */

const BLUE = '#4a86d8';
const BLUE_DARK = '#2c5596';
const SHINE = '#9cc6f4';

export const REMOVER = tube({
  id: 'remover',
  look: {
    band: BLUE,
    dark: BLUE_DARK,
    drop: { color: '#a9d8f5', emissive: '#28414f' },
    // A round head, smooth, with a shine. (The same the other way up: so it is on the next side of the tube.)
    label(put) {
      put(16, 10, BLUE, 3, 1);
      put(15, 11, BLUE, 5, 1);
      put(15, 0, BLUE, 5, 1);
      put(16, 1, BLUE, 3, 1);
      put(16, 11, SHINE);
    },
  },
  dab: (groom, at) => groom.dabBare(at),
  works: ['bare'],
});
