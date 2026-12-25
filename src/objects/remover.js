import { tube } from './cream.js';

/**
 * The tube of hair removal cream (ARCHITECTURE §9.12): the same thing of a hand as the hair cream, blue where that is rose. From a dab of it the spot under it is bald
 * for good (`gotchii.groom.dabBare`).
 */

const BLUE = '#4a86d8';
const BLUE_DARK = '#2c5596';
const SHINE = '#e9f5ff';

export const REMOVER = tube({
  id: 'remover',
  look: {
    band: BLUE,
    dark: BLUE_DARK,
    drop: { color: '#a9d8f5', emissive: '#28414f' },
    // A round head, smooth, and so clean that it shines.
    label(put) {
      put(11, 3, BLUE, 5, 7);
      put(10, 4, BLUE, 7, 5);
      put(11, 5, SHINE, 1, 2);
      put(12, 4, SHINE, 1, 1);
      put(18, 1, BLUE, 1, 3);
      put(17, 2, BLUE, 3, 1);
    },
  },
  dab: (groom, at) => groom.dabBare(at),
  works: ['bare'],
});
