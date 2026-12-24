/**
 * Where Toma is, in the 3D (docs/VIEWS.md part 6): going to another place is a sentence, like in every view, and the cut comes of the fact, whoever asked:
 * the bar, the key, a story's button, or another view. `scenes.goTo` asks here; only `follow` has the picture cut to the place where the game has him.
 */
import { nameOf } from './names.js';

export function createPlaces(game) {
  const { link, scenes, events } = game;
  const idOf = (name) => scenes.list().find((id) => nameOf(id) === name) ?? null;
  const heading = () => scenes.heading ?? scenes.current.id;
  /** The way that was asked for here and has not come back: { id, options, cut }. */
  let wanted = null;
  /** The last cut, until it is over. */
  let cut = Promise.resolve();

  return {
    /** Shows the place where the game has him; a place that the picture does not have is left out. */
    follow({ here }) {
      const id = idOf(here);
      if (!id || id === heading()) return;
      const mine = wanted?.id === id ? wanted : null;
      cut = scenes.cutTo(id, mine?.options);
      if (mine) mine.cut = cut;
    },
    /** Has him go there, as the sentence for it; what is new here is said first. → when the picture is there, or at once when he may not go */
    async go(id, options) {
      if (idOf(link.state.here) === id) return scenes.cutTo(id, options);
      const mine = { id, options, cut: null };
      wanted = mine;
      game.say.flush();
      const { ok, refusal } = await link.do(`Toma goes to ${nameOf(id)}.`);
      if (wanted === mine) wanted = null;
      if (!ok && refusal) events.emit('story:say', { who: 'Toma', text: refusal });
      return mine.cut;
    },
    /** When nothing is on its way any more. */
    settled: () => cut,
  };
}
