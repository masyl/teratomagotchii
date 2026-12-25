/**
 * What is so now, in a few words: where, the time, the hands, Gotchii, the story. For the told view and for the views that are not built yet.
 * Each fact is a node of its own that carries it, so what is shown can be read back from the page (docs/VIEWS.md part 13.3).
 */
import { is, nameOf, surfaceOf, visible } from '../../game/read.js';
import { SHARED } from './strings.js';

/** What is plain to see of his hair (docs/VIEWS.md part 6.4), beside how tangled it is. */
const HAIR = [
  ['Gotchii is Long Haired.', 'status.long'], ['Gotchii is Cropped.', 'status.cropped'], ['Gotchii is Shaved In Places.', 'status.shaved.here'], ['Gotchii is Bald In Places.', 'status.bald.here'],
  ...['part', 'spike', 'flat'].map((style) => [`Gotchii has Hairstyle "${style}".`, `status.style.${style}`]),
];
const two = (number) => String(number).padStart(2, '0');

/** page → { element, draw(state), shown() } */
export function createStatus(page) {
  const element = document.createElement('dl');
  element.dataset.ui = 'status';
  element.className = 'status';
  const say = page.t(SHARED);

  /** One row: its name, and what there is, each [fact or null, text]. */
  function row(name, entries) {
    const title = document.createElement('dt');
    title.textContent = name;
    const list = document.createElement('dd');
    (entries.length ? entries : [[null, say('status.empty')]]).forEach(([fact, text], i) => {
      const node = document.createElement('span');
      if (fact) node.dataset.fact = fact;
      node.textContent = text;
      list.append(...(i ? [', ', node] : [node]));
    });
    element.append(title, list);
  }

  return {
    element,
    draw(state) {
      const facts = visible(state);
      const rest = new Set(facts);
      const take = (pattern, text) =>
        facts.flatMap((fact) => {
          const match = pattern.exec(fact);
          if (!match || !rest.delete(fact)) return [];
          return [[fact, text(match)]];
        });
      const word = (key) => () => say(key);
      element.replaceChildren();
      row(say('status.here'), take(/^Toma is at /, () => nameOf(state, state.here)));
      row(say('status.time'), [[null, `${say(`time.${state.time.period}`)}, ${state.time.hour}:${two(state.time.minute)}`]]);
      for (const hand of ['right', 'left']) row(say(`hand.${hand}`), take(new RegExp(`^${hand === 'left' ? 'Left' : 'Right'} Hand holds (.+)\\.$`), ([, thing]) => nameOf(state, thing)));
      row(say('status.gotchii'), [
        ...take(/^Gotchii has (\w+) "(\w+)"\.$/, ([, what, band]) => say(what === 'Tangle' && is(state, 'Gotchii is Bald') ? 'status.bald' : what === 'Tangle' && is(state, 'Gotchii is Shaved') ? 'status.shaved' : `status.${what.toLowerCase()}.${band}`)),
        ...HAIR.filter(([fact]) => state.facts.includes(fact)).map(([, key]) => [null, say(key)]),
        ...take(/^Gotchii is Inside Out\.$/, word('status.inside')),
        ...take(/^Gotchii is Tucked In\.$/, word('status.tucked')),
      ]);
      row(say('status.at', { place: surfaceOf(state, state.here) }), take(/^(.+) is (?:on|in|at) /, ([, thing]) => nameOf(state, thing)));
      row(say('status.room'), [...take(/^Lamp is On\.$/, word('status.lamp')), ...take(/^Radio is On\.$/, word('status.radio'))]);
      row(say('status.story'), [
        ...take(/^Act has Phase /, () => `${state.act.phase === 'open' ? '' : `${state.act.text || state.act.story}, `}${say(`act.${state.act.phase}`)}`),
        ...take(/^(.+) is Done\.$/, ([, beat]) => `${state.act.beats.find(({ name }) => name === beat)?.text || beat} (${say('beat.done')})`),
      ]);
    },
    shown: () => [...element.querySelectorAll('[data-fact]')].map((node) => node.dataset.fact).sort(),
  };
}
