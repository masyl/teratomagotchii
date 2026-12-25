/**
 * Cut hair on the table of the 3D (docs/VIEWS.md part 6; src/objects/tufts.js): how much lies at which place is the game's, `Desk has Tufts 3`, whoever cut it or swept it away; where each tuft
 * lies, and how it falls and blows about, is the picture's.
 */
import { value } from '../../game/read.js';
import { PLACES } from '../../game/takeover.js';

export function createLitter(game) {
  const { link, objects, scenes, say, events } = game;
  let isReady = false;
  let waits = 0;
  /** What lay at each place in the picture when it last was as in the game. */
  let known = {};
  const inPicture = (id) => objects.tufts.counts()[id] ?? 0;
  const inGame = (id) => value(link.state, PLACES[id], 'Tufts') ?? 0;

  /** Every turn: the place we are at, and what is gone at the others. */
  function hear() {
    if (!isReady || waits) return;
    for (const id of Object.keys(PLACES)) {
      if (inPicture(id) !== known[id] || inGame(id) === known[id]) continue;
      say.quietly(() => objects.tufts.make(id, inGame(id)));
      known[id] = inPicture(id);
    }
  }
  /** We are there now: what was cut there in another view lies there. */
  function come() {
    if (!isReady) return;
    known[scenes.current.id] = inPicture(scenes.current.id);
    hear();
  }

  return {
    hear,
    begin() {
      isReady = Boolean(objects.tufts?.counts);
      if (isReady) known = Object.fromEntries(Object.keys(PLACES).map((id) => [id, inPicture(id)]));
      hear();
      events.on('scene', come);
    },
    /** What fell or was swept away in the picture: once a frame, and before anything else is asked. */
    tell() {
      if (!isReady) return;
      const news = Object.keys(PLACES).filter((id) => inPicture(id) !== known[id]);
      if (!news.length) return;
      const said = news.filter((id) => inPicture(id) !== inGame(id));
      for (const id of news) known[id] = inPicture(id);
      if (!said.length) return;
      waits += 1;
      link.control('set', said.map((id) => `${PLACES[id]} has Tufts ${known[id]}.`).join(' ')).then(() => (waits -= 1));
    },
  };
}
