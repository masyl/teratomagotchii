/**
 * The dial of the radio (docs/VIEWS.md part 6.1): which station it is at, the game says; the needle and what is heard are src/sound/radio/. The knob in the
 * close-up is the hand's: `Toma tunes the Radio "funk".`, said once it is let go or rests, with nothing for the stations it went by. A choice in the menu is no deed.
 */
import { value } from '../../game/read.js';

/** So long the knob rests before it is said where it stands, s. */
const REST = 0.25;

export function createDial(game, say) {
  const { link, events, sound, closeups } = game;
  /** Since when the hand has not turned it, s; null when there is nothing to say. */
  let still = null;
  let isQueued = false;
  /** How many of its own turns are on their way: until they are back the picture is ahead. */
  let asked = 0;
  let isReady = false;

  const theirs = () => value(link.state, 'Radio', 'Station');
  function tell(isByHand) {
    still = null;
    const { station } = sound.radio;
    if (station === theirs()) return;
    asked += 1;
    const set = () => link.control('set', `Radio has Station "${station}".`);
    // What the text would not let him do is done already here: then it is so without the deed.
    (isByHand ? link.do(`Toma tunes the Radio "${station}".`).then(({ ok }) => ok || set()) : set()).then(() => {
      asked -= 1;
      dial.follow();
    });
  }
  events.on('radio', () => {
    if (!isReady || say.isQuiet) return;
    if (closeups.current?.id === 'radio') return void (still = 0);
    if (isQueued) return;
    isQueued = true;
    // Not later than the press itself is over: a page can be saved between two frames.
    queueMicrotask(() => {
      isQueued = false;
      tell(false);
    });
  });
  events.on('closeup:close', () => still !== null && tell(true));

  const dial = {
    /** As the game is found. */
    begin() {
      isReady = true;
    },
    update(dt) {
      if (still === null) return;
      still += dt;
      if (still >= REST) tell(true);
    },
    /** The needle goes where the game has it, unless a hand is on the knob. anew: the game has begun anew, or went back: then it goes there in any case. */
    follow(anew = false) {
      if (anew) still = null;
      if (still !== null || asked || isQueued) return;
      const station = theirs();
      if (station && station !== sound.radio.station) say.quietly(() => sound.radio.tune(station));
    },
  };
  return dial;
}
