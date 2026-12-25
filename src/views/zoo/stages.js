/**
 * The stages of the zoo (docs/VIEWS.md part 16, zoo). A STAGE IS DATA: one row here, and it is in the list, in the menus and in the check. No imports, so scripts read it too.
 *
 *   id       in the address: view=zoo&stage=<id>
 *   name     in both languages
 *   things   what stands there at the start, by the ids of `objects.all`: [x, z] cm on the table, he sits at [0, −2]; an upright window draws it together by itself
 *   tools    what comes out of the menu "Hair and tattoos" for it
 *   say      how he is, and what stands there, at the start, as the game is told it (`control('set', …)`)
 *   wet, inside   0..1, and whether he is inside out
 *   light    day, lamp or dark; hour: when the sun comes in low enough for the magnifying glass, [hours, minutes]; by day it is noon otherwise
 *   place    window, mirror or floor: it stands there and not on the table, for what needs that place (ground.js); upright: where things lie there in an upright window
 *   give     a package as a save has it: { plant: { … } }
 * What can be tried on it is worked out: every row of tries.js whose things are all there.
 */
export const STAGES = [
  {
    id: 'wash', name: { en: 'Washing', fr: 'Le bain' }, light: 'day', say: 'Gotchii has Dirt 1.',
    things: { basin: [-19, 0], sponge: [-13, 13], towel: [16, 11], ball: [20, -2] },
  },
  {
    id: 'feed', name: { en: 'Feeding', fr: 'Le repas' }, light: 'day', say: 'Gotchii has Hunger 1.',
    things: { bowl: [18, -3], spoon: [14, 12], jar: [-17, 2] },
  },
  {
    id: 'hair', name: { en: 'Hair', fr: 'La coiffure' }, light: 'day', say: 'Gotchii has Tangle 0.6.',
    things: { brush: [15, 13], comb: [-15, 13], scissors: [17, 5], mister: [-17, 0] }, tools: ['razor', 'cream', 'remover'],
  },
  {
    id: 'wind', name: { en: 'Wet and dry', fr: 'Mouillé et sec' }, light: 'day', wet: 1,
    things: { mister: [18, 1], towel: [15, 14], handfan: [-19, -2], globe: [-11, 13], paper: [4, 15], scissors: [18, -9] },
  },
  {
    id: 'clothes', name: { en: 'Clothes', fr: 'Les vêtements' }, light: 'day',
    things: { hat: [15, 9], sock: [-15, 9], scissors: [17, -3], camera: [-18, -3] },
  },
  {
    id: 'bed', name: { en: 'Blanket and pillow', fr: 'Doudou et oreiller' }, light: 'lamp', say: 'Gotchii has Fatigue 0.8.',
    things: { blanket: [15, 9], pillow: [-17, 7] },
  },
  {
    id: 'warm', name: { en: 'Keeping warm', fr: 'Au chaud' }, light: 'lamp',
    things: { bottle: [16, 9], blanket: [-15, 11], sock: [-17, -1] },
  },
  {
    id: 'lull', name: { en: 'Lulling', fr: 'Pour l’endormir' }, light: 'lamp', say: 'Gotchii has Fatigue 1.',
    things: { musicbox: [16, 9], pillow: [-17, 7], globe: [16, -5] },
  },
  {
    id: 'light', name: { en: 'Light and shadow', fr: 'Ombre et lumière' }, light: 'dark',
    things: { flashlight: [14, 11], blanket: [-14, 11] },
  },
  {
    id: 'toys', name: { en: 'Toys', fr: 'Les jouets' }, light: 'day',
    things: { rabbit: [-16, 7], ball: [15, 9], sock: [17, -4] },
  },
  {
    id: 'draw', name: { en: 'Drawing', fr: 'Le dessin' }, light: 'day',
    things: { markers: [14, 13], paper: [-13, 11], sponge: [16, 3], basin: [-20, -7] },
  },
  {
    id: 'tattoo', name: { en: 'Water tattoos', fr: 'Tatouages à l’eau' }, light: 'day',
    things: { sponge: [14, 11], basin: [-19, 0] }, tools: ['tattoo'],
  },
  {
    id: 'look', name: { en: 'Looking', fr: 'Regarder' }, light: 'day', hour: [15, 30], say: 'Gotchii has Dirt 0.6, has Tangle 0.6.',
    things: { magnifier: [15, 12], camera: [-17, -3], markers: [17, -3], paper: [0, 14] },
  },
  {
    id: 'window', name: { en: 'At the window', fr: 'À la fenêtre' }, light: 'day', place: 'window', give: { plant: { water: 0.1, grown: 0.4, at: null } },
    things: { mister: [15, 3] }, upright: { mister: [8, 6] },
  },
  {
    id: 'mirror', name: { en: 'At the mirror', fr: 'Au miroir' }, light: 'lamp', place: 'mirror',
    things: { camera: [-20.9, 1.8], hat: [16, 4], flashlight: [18, -10] }, upright: { camera: [-13.3, 5.6], hat: [11, 7], flashlight: [12, -8] },
  },
  {
    id: 'floor', name: { en: 'On the rug, at the door', fr: 'Sur le tapis, à la porte' }, light: 'lamp', place: 'floor',
    things: { ball: [15.2, 9.4], controller: [20.9, -5.8], 'controller-2': [-17.1, -13.4] }, upright: { ball: [7.6, 13.2], controller: [13.3, 1.8], 'controller-2': [13.3, -13.4] },
  },
];
