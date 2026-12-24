/** The stories that come with the game, as the page menu lists them (docs/VIEWS.md part 7.3): their names from their own text, and the one that is loaded. */
import { is } from '../game/read.js';
import { parse, sentence, thingId } from '../story/lang.js';

/** Those that text cannot play to their end yet (docs/VIEWS.md part 14.3): listed, not to be begun. A release that makes one whole takes it out. */
const COMING = new Set(['bedtime']);

/**
 * What a story text calls itself → { key, titles }. key: the fact that is so while it is loaded (a State has it). titles, by language ('' for the layers that
 * name none): the `Text` of its Story. One without a Story goes by the first thing that Toma can say in it, and is known by the first thing it says.
 */
export function nameOfStory(text) {
  const { statements } = parse(text);
  const layers = statements.filter(({ kind }) => kind === 'layer');
  const facts = (list) => list.filter(({ kind, not }) => kind === 'fact' && !not);
  const speaks = new Map(facts(statements).filter(({ verb }) => verb === 'speaks').map(({ subject, value }) => [thingId(subject), value]));
  const own = facts(layers.flatMap((layer) => layer.statements));
  const first = (what) => own.find(({ verb, object }) => verb === 'is' && thingId(object ?? '') === what);
  const named = first('story') ?? first('line');
  if (!named) return null;
  const titles = {};
  for (const layer of layers) {
    const words = facts(layer.statements).find(({ subject, object }) => thingId(subject) === thingId(named.subject) && thingId(object ?? '') === 'text')?.value;
    if (words) titles[speaks.get(thingId(layer.name)) ?? ''] = words;
  }
  return { key: sentence(first('story') ?? own[0]), titles };
}

/** stories: { name: text }; link: the page's. → { list(lang), isUnderWay(), begin(name) } */
export function createStories({ stories, link }) {
  const all = Object.entries(stories).map(([name, text]) => ({ name, ...nameOfStory(text) }));
  const isLoaded = ({ key }) => Boolean(key && link.state && is(link.state, key));
  return {
    /** [{ name, title, isLoaded, isComing }] */
    list: (lang) => all.map((story) => ({ name: story.name, title: story.titles?.[lang] ?? story.titles?.[''] ?? story.name, isLoaded: isLoaded(story), isComing: COMING.has(story.name) })),
    /** Whether one is on the stage: another in its place loses what was done in it. */
    isUnderWay: () => link.state?.act.phase === 'stage',
    /** Lays it over the game as it is; the one that is loaded starts over, room and all, or what it left behind would be in its way. null takes it away. */
    begin(name) {
      if (name === null) return link.control('close');
      return isLoaded(all.find((story) => story.name === name)) ? link.control('reset', 'scene') : link.control('open', name);
    },
  };
}
