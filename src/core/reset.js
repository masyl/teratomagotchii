/**
 * The two resets of the player (ARCHITECTURE §4). Each part knows its own start; this says which parts
 * go together. The player's preferences (language, skin, density, vision, hands, forearms) are in neither.
 */
export function createReset(game) {
  return {
    /** Fresh, right side out, at his place. */
    gotchii() {
      game.gotchii.reset();
      game.store.save();
    },
    /** The objects, the scene and everything that sounds, as at the start, and the device's time; the hands let the objects go. */
    scene() {
      game.objects.reset();
      game.scenes.reset();
      game.sound.reset();
      game.clock.reset();
      game.store.save();
    },
  };
}
