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
    /** The objects of this place, the scene and everything that sounds, as at the start; the hands let the objects go. The game goes back to the device's time. Gotchii stays as he is. */
    scene: () => ask('room'),
    /** What the 3D itself does when the game was reset, whoever asked for it (src/views/three/follow.js). */
    show: {
      gotchii() {
        game.near.reset();
        game.closeups.asRoom(() => game.gotchii.reset()); // what makes room for him has to be in the room's picture
        game.store.save();
      },
      scene() {
        game.closeups.reset();
        game.near.reset();
        game.objects.reset();
        game.scenes.reset();
        game.sound.reset();
        game.story.clear();
        game.store.save();
      },
    },
  };
}
