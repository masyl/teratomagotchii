/**
 * The notes from under the door in the 3D (docs/VIEWS.md part 6; src/objects/note.js): which ones came, where they lie and which were read is the game's, `Message Three is Read`, after what they
 * say. The picture brings them, says where they are, and takes away what was thrown away elsewhere.
 */
import { is, value } from '../../game/read.js';
import { MESSAGES, PLACES } from '../../game/takeover.js';

export function createLetters(game) {
  const { link, objects, say } = game;
  let isReady = false;
  let waits = 0;

  /** What the game has to be told, and what is thrown away here because the game has it so. */
  function agree() {
    if (!isReady || waits || say.isQuiet) return;
    const { state } = link;
    const said = [];
    const here = new Map(objects.whereMade('note').map((one) => [MESSAGES[one.own.says - 1], one]));
    for (const name of MESSAGES) {
      const one = here.get(name);
      const place = value(state, name, 'Place');
      if (one && place === 'gone' && !fresh.has(one.id) && !left.has(name)) say.quietly(() => objects.discard(one.id));
      else if (one) {
        if (place !== PLACES[one.place]) said.push(`${name} is Delivered, has Place "${PLACES[one.place]}".`);
        else left.delete(name);
        // In a hand it is held to the eye, and what it says stands over the button.
        if (one.isHeld && !is(state, `${name} is Read`)) said.push(`${name} is Read.`);
        else if (!one.isHeld && fresh.has(one.id) && is(state, `${name} is Read`)) said.push(`${name} is not Read.`);
      } else if (place && place !== 'gone') {
        left.add(name);
        said.push(`${name} has Place "gone".`);
      }
    }
    fresh.clear();
    if (!said.length) return;
    waits += 1;
    link.control('set', said.join(' ')).then(() => (waits -= 1));
  }
  /** Those that came in just now, though one that says the same was thrown away before. */
  const fresh = new Set();
  /** Those that went away here: the game has it from the picture that they are gone. (In the museum one sheet says one thing after the other.) */
  const left = new Set();

  return {
    begin() {
      isReady = Boolean(objects.whereMade);
      game.events.on('made', ({ id }) => id.startsWith('note-') && fresh.add(id));
      agree();
    },
    /** Once a frame, and before anything else is asked. */
    tell: agree,
  };
}
