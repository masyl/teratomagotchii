import { createGotchii } from '../../stubs/gotchii.js';

/** The place of Gotchii in the game, with nobody in it: the stand-in of the checks, out of the picture, out of reach and far from every tool. */
export function createNobody(game) {
  const nobody = createGotchii(game);
  game.world.getObjectByName('stub-gotchii').removeFromParent();
  game.interactables.remove('gotchii');
  return nobody;
}
