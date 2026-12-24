/** View 3, the room from above. Not built yet (docs/VIEWS.md part 11, track `top`). */
import { mountStub } from '../shared/stub.js';

const STRINGS = {
  en: { title: 'From above', text: 'Coming here: the whole bedroom seen from above in small pixels. Toma walks from the desk to the bed, and what he does and says is told in a box.' },
  fr: { title: 'Vue de haut', text: 'À venir ici : toute la chambre vue de haut, en petits pixels. Toma marche du bureau au lit, et ce qu’il fait et dit est raconté dans une boîte.' },
};

export const mount = (options) => mountStub(options, STRINGS);
