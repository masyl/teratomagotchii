/**
 * How an object of the museum can be (docs/VIEWS.md part 16, museum), by its id, or by its id without the number at its end. The first of a list is how it comes. Each: { id, and any of
 *   own    what its behaviour is laid down with, as a saved game has it (`it.own.lay`); or (game) → that
 *   says   what the game in memory is told of it
 *   pose   what its body is shown with while no hand has it (`body.userData.show`)
 *   set    how it is set, as the game has it (`it.set`: src/views/three/tools.js); or (game) → that
 *   does   once, with the thing }
 * What is not here has no other way to be. The word of a state is `state.<id>` (strings.js), or `label`, a string of the game.
 */
import { CARD } from '../../game/photos.js';
import { BLANK, SHEET } from '../../game/sheet.js';
import * as THREE from 'three';
import { PICTURE } from '../../objects/photo.js';
import { takePicture } from '../../render/snapshot.js';
import { INKS } from '../../util/inks.js';

const hand = (width) => [{ id: 'one', pose: { hold: 'one' } }, { id: 'two', pose: { hold: 'two', width } }];
/** A drawing on paper or a photo of so many texels: a round face in the marker's colours. */
function drawing([w, h]) {
  const [x0, y0, r] = [(w - 1) / 2, (h - 1) / 2, Math.min(w, h) * 0.36];
  return Array.from({ length: w * h }, (_, i) => {
    const [x, y] = [(i % w) - x0, Math.floor(i / w) - y0];
    if (Math.abs(Math.hypot(x, y) - r) < 0.7) return '0';
    if (Math.abs(Math.abs(x) - r * 0.4) < 0.8 && Math.abs(y + r * 0.25) < 0.8) return '3';
    return Math.abs(Math.hypot(x, y) - r * 0.6) < 0.7 && y > r * 0.15 ? '1' : '.';
  }).join('');
}
/** What is on the photos: this table, a little to the left, as it was when the first of them came; one picture for a game. */
const pictures = new WeakMap();
function pictureOf(game) {
  if (!pictures.has(game)) {
    const lens = new THREE.PerspectiveCamera();
    lens.position.set(-30, 26, 30);
    lens.lookAt(-24, 3, -4);
    lens.updateMatrixWorld();
    pictures.set(game, takePicture(game, { matrix: lens.matrixWorld, fov: 48, size: PICTURE }));
  }
  return pictures.get(game);
}
const candies = (from) => Array.from({ length: 12 - from }, (_, i) => i + from);
const NOTES = 8;

export const STATES = {
  sponge: [{ id: 'dry', says: 'Sponge is not Wet, has Water 0.' }, { id: 'halfwet', says: 'Sponge is Wet, has Water 2.' }, { id: 'wet', says: 'Sponge is Wet, has Water 4.' }],
  spoon: [{ id: 'empty', says: 'Spoon is not Loaded.' }, { id: 'full', says: 'Spoon is Loaded.' }],
  towel: [{ id: 'folded' }, ...hand(20), { id: 'edge', pose: { lies: 'basin.edge' } }, { id: 'cape', pose: { lies: 'gotchii.top' } }],
  blanket: [{ id: 'folded' }, ...hand(24), { id: 'cape', pose: { lies: 'gotchii.top', tucked: { left: 0, right: 0 } } }, { id: 'cover', pose: { lies: 'gotchii.cover' } }],
  jar: [{ id: 'full', own: { over: false, eaten: [] }, says: 'Jar has Candies 12.' }, { id: 'half', own: { over: false, eaten: candies(6) }, says: 'Jar has Candies 6.' }, { id: 'empty', own: { over: false, eaten: candies(0) }, says: 'Jar has Candies 0.' }, { id: 'over', own: { over: true, eaten: [] }, says: 'Jar has Candies 12.' }],
  pillow: [{ id: 'flat' }, { id: 'stands', own: { up: true } }, { id: 'sat', pose: { weight: 1 } }, { id: 'pressed', own: { up: true }, pose: { pressed: 1 } }],
  rabbit: [{ id: 'sits' }, { id: 'one', pose: { hold: 'one' } }, { id: 'talks', pose: { hold: 'one', talk: 1 } }],
  musicbox: [{ id: 'still', does: (it) => it.run({ wound: 0, stopped: false }) }, { id: 'wound', does: (it) => it.run({ wound: 1, stopped: false }) }],
  flashlight: [{ id: 'off', does: (it) => it.light(false) }, { id: 'on', does: (it) => it.light(true) }],
  handfan: [{ id: 'off', set: false }, { id: 'on', set: true }],
  controller: [{ id: 'still' }, { id: 'held', pose: { down: Array(12).fill(1) } }],
  mister: [{ id: 'still' }, { id: 'pulled', pose: { pull: 1 } }],
  globe: [{ id: 'still' }, { id: 'snow', does: (it) => it.shake(1) }],
  scissors: [{ id: 'open', pose: { open: 1 } }, { id: 'closed', pose: { open: 0 } }],
  markers: INKS.map((_, colour) => ({ id: ['blue', 'red', 'green', 'black'][colour] ?? String(colour + 1), set: colour })),
  paper: [{ id: 'blank', set: BLANK }, { id: 'drawn', set: drawing(SHEET) }],
  photo: [{ id: 'picture', own: (game) => ({ picture: pictureOf(game), seen: 1 }) }, { id: 'fresh', own: (game) => ({ picture: pictureOf(game), seen: 0 }) }, { id: 'coming', own: (game) => ({ picture: pictureOf(game), seen: 0.4 }) }, { id: 'drawn', own: (game) => ({ picture: pictureOf(game), seen: 1 }), set: (game) => ({ picture: pictureOf(game), marks: drawing(CARD), isDeveloped: true }) }],
  note: Array.from({ length: NOTES }, (_, i) => ({ id: String(i + 1), label: `note.${i + 1}`, own: { says: i + 1 } })),
  hat: [{ id: 'lies', does: (it) => it.beCut(false) }, ...hand(12), { id: 'worn', pose: { lies: 'gotchii.hat' } }, { id: 'eyes', pose: { lies: 'gotchii.eyes' } }, { id: 'holes', does: (it) => it.beCut(true), pose: { lies: 'gotchii.eyes' } }],
  sock: [{ id: 'lies' }, { id: 'worn', pose: { lies: 'gotchii.sock' } }, { id: 'bag', pose: { lies: 'gotchii.bag', full: 1 } }],
  razor: [{ id: 'off', pose: { time: 0, loud: 0 } }, { id: 'on', pose: { time: 'runs', loud: 1 } }],
  cream: [{ id: 'still', pose: { squeeze: 0 } }, { id: 'squeezed', pose: { squeeze: 1 } }],
  remover: [{ id: 'still', pose: { squeeze: 0 } }, { id: 'squeezed', pose: { squeeze: 1 } }],
};

export const statesOf = (id) => STATES[id] ?? STATES[id.replace(/-\d+$/, '')] ?? [];
