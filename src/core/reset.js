/**
 * The two resets of the player (ARCHITECTURE §4). Each part knows its own start; this says which parts
 * go together. The player's preferences (language, skin, density, vision, hands, forearms) are in neither.
 */
export function createReset(game) {
  const ask = (what) => {
    game.say.flush();
    game.link.control('reset', what);
  };
  return {
    /** Fresh, right side out, at his place. */
    gotchii: () => ask('gotchii'),
    /** The objects of this place, the scene and everything that sounds, as at the start, and the device's time; the hands let the objects go. */
    scene: () => ask('scene'),
    /** What the 3D itself does when the game was reset, whoever asked for it (src/views/three/follow.js). */
    show: {
      gotchii() {
        game.closeups.asRoom(() => game.gotchii.reset()); // what makes room for him has to be in the room's picture
        game.store.save();
      },
      scene() {
        game.closeups.reset();
        game.objects.reset();
        game.scenes.reset();
        game.sound.reset();
        game.clock.reset();
        game.story.clear();
        game.store.save();
      },
    },
  };
}
