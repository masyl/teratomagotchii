/** What happens, in lines, the newest last: a log that a screen reader reads out as it grows (docs/VIEWS.md part 9). */
import { can } from '../../game/read.js';
import { changed } from '../../tattoos/told.js';
import { lines, placeLines, storyLines } from '../shared/told.js';
import { STRINGS, unbroken } from './strings.js';

/** So many turns stay in it. */
const KEPT = 200;
/** What puts another game, or another language, in the place of the one that was told. */
const ANEW = ['open', 'close', 'reset', 'back', 'lang'];

function paragraph(text, name) {
  const node = document.createElement('p');
  node.textContent = unbroken(text);
  if (name) node.className = name;
  return node;
}

/** What was asked for, after a mark that is not read out. */
function askedFor(text) {
  const node = paragraph(text, 'asked');
  const mark = document.createElement('span');
  mark.setAttribute('aria-hidden', 'true');
  mark.textContent = '> ';
  node.prepend(mark);
  return node;
}

/** → { element, begin(state), tell(turn, before) } */
export function createLog(page) {
  const say = page.t(STRINGS);
  const element = document.createElement('div');
  for (const [name, value] of Object.entries({ role: 'log', 'aria-live': 'polite', 'aria-labelledby': 'told-log', tabindex: '0' })) element.setAttribute(name, value);
  /** The lines on offer when they were last told. */
  let offered = '[]';

  /** What Toma can say, when it is not what it was. */
  function offers({ lines: all }) {
    const now = JSON.stringify(all);
    if (now === offered) return [];
    offered = now;
    return all.length ? [paragraph(say('offers', { lines: all.map(({ name, text }) => say('quoted', { text: text || name })).join(' ') }), 'offers')] : [];
  }
  function add(paragraphs) {
    if (!paragraphs.length) return;
    const turn = document.createElement('div');
    turn.className = 'turn';
    turn.append(...paragraphs);
    element.append(turn);
    while (element.childElementCount > KEPT) element.firstElementChild.remove();
    // A long one is read from its first line.
    element.scrollTop = Math.min(turn.offsetTop - element.offsetTop, element.scrollHeight);
  }
  /** What was asked for, by the name it had. A line has none here: what is told begins with it. Nor has what could not be done: the refusal says it. */
  const nameOfDeed = (before, { kind, sentence }) => (kind === 'do' ? can(before, sentence)?.text : null);

  function begin(state) {
    element.replaceChildren();
    offered = '[]';
    add([...placeLines(state), ...storyLines(state)].map((text) => paragraph(text)).concat(state.act.phase === 'epilogue' ? paragraph(say('canEnd')) : [], offers(state)));
  }
  return {
    element,
    begin,
    /** before: the state that the turn came to. */
    tell(turn, before) {
      if (turn.ok && turn.kind === 'control' && ANEW.includes(turn.sentence)) return begin(turn.state);
      const told = lines(turn, page).map((text) => paragraph(text));
      const asked = told.length ? nameOfDeed(before, turn) : null;
      const isOver = turn.state.act.phase === 'epilogue' && before.act.phase !== 'epilogue';
      return add([...(asked ? [askedFor(asked)] : []), ...told, ...changed(before.tattoos?.on, turn.state.tattoos?.on, turn.state.lang).map((text) => paragraph(text)), ...(isOver ? [paragraph(say('canEnd'))] : []), ...offers(turn.state)]);
    },
  };
}
