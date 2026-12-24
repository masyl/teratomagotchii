/** A turn as the terminal tells it, for a page: in the game's language, whatever asked for it. */
import { is, nameOf, surfaceOf, thingsAt } from '../../game/read.js';
import { TOLD, tellLines } from '../../story/teller.js';

const speaking = (state) => ({ lang: state.lang, nameOf: (name) => nameOf(state, name) });

/** What is told of a turn, in lines. Nothing for what goes by itself, or when there is nothing to say. page: as every shared part gets it. */
export function lines({ ok, kind, refusal, telling, state }, _page) {
  if (!ok) return kind === 'do' ? [refusal || TOLD[state.lang].cannot] : [];
  return tellLines(telling, speaking(state));
}

/** The place as it is found: what a view says when it opens. What hangs over it (`is at`) does not lie on it. */
export function placeLines(state) {
  const { here, texts, hands } = state;
  const holds = [hands.right, hands.left].filter(Boolean).map((thing) => nameOf(state, thing));
  return tellLines([{ kind: 'place', name: surfaceOf(state, here), text: texts[here]?.description ?? '', things: thingsAt(state, here).filter((thing) => is(state, `${thing} is on ${here}`)).map((thing) => nameOf(state, thing)), holds, hands: 2 }], speaking(state)).filter(Boolean);
}

/** The story that is under way as it is found, in lines. */
export function storyLines(state) {
  const { phase, text, story, ending, beats } = state.act;
  if (phase === 'open') return [];
  return [...tellLines([{ kind: 'story', text: text || story, beats: beats.map((beat) => ({ ...beat, text: beat.text || beat.name })) }], speaking(state)), ...(phase === 'epilogue' && ending ? [ending] : [])];
}
