/**
 * The two resets of the player (ARCHITECTURE §4). Each part knows its own start; this says which parts
 * go together. The player's preferences (language, skin, density, vision, hands, forearms) are in neither.
 */
export function createReset(game) {
  return {
    /** Fresh, right side out, at his place. */
    gotchii() {
      game.closeups.asRoom(() => game.gotchii.reset()); // what makes room for him has to be in the room's picture
      game.store.save();
    },
    /** The objects of this place, the scene and everything that sounds, as at the start, and the device's time; the hands let the objects go. */
    scene() {
      game.closeups.reset();
      game.objects.reset();
      game.scenes.reset();
      game.sound.reset();
      game.clock.reset();
      game.story.reset();
      game.store.save();
    },
  };
}
