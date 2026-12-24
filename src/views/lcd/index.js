/** View 4, the device. Not built yet (docs/VIEWS.md part 12, track `lcd`). */
import { mountStub } from '../shared/stub.js';

const STRINGS = {
  en: { title: 'The device', text: 'Coming here: a small cream device with a grey-green screen, Gotchii in dark dots on it, and buttons, a dial and a crank for everything Toma does.' },
  fr: { title: 'L’appareil', text: 'À venir ici : un petit appareil crème à l’écran gris-vert, Gotchii dessus en points foncés, et des boutons, une molette et une manivelle pour tout ce que Toma fait.' },
};

export const mount = (options) => mountStub(options, STRINGS);
