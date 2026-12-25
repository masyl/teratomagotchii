/**
 * What is said, outside the screen: bubbles of real text that come out of the grille and pile up beside the device, the lines that Toma can say as bubbles
 * to press, and the story as a note stuck beside it (docs/VIEWS.md part 12).
 */
import { nameOf } from '../../game/read.js';
import { lines, placeLines } from '../shared/told.js';
import { make } from './make.js';

/** So many bubbles stay; the last turn stays whole, however many it has. */
const KEPT = 4;

/** What a turn has to say, and `over` once its story is over → [{ kind, who, lines }], one for each bubble: what is told in a row is one. */
export function bubblesOf(turn, page, over) {
  if (!turn.ok) return lines(turn, page).map((text) => ({ kind: 'refused', lines: [text] }));
  const bubbles = [];
  for (const entry of turn.telling) {
    if (entry.kind === 'story') continue;
    // One that speaks is quoted by its bubble, not by its words.
    if (entry.kind === 'said') {
      bubbles.push({ kind: entry.who === 'Toma' ? 'toma' : 'other', who: entry.who === 'Toma' ? null : nameOf(turn.state, entry.who), lines: [entry.text] });
      continue;
    }
    const kind = ['beat', 'resolved', 'ended'].includes(entry.kind) ? entry.kind : 'told';
    // Of a place its description: what lies there, and what the hands hold, is on the dots.
    const text = entry.kind === 'place' ? [entry.text].filter(Boolean) : lines({ ...turn, telling: [entry] }, page);
    if (kind === 'told' && bubbles.at(-1)?.kind === 'told') bubbles.at(-1).lines.push(...text);
    else bubbles.push({ kind, lines: text });
  }
  if (turn.telling.some(({ kind }) => kind === 'resolved')) bubbles.push({ kind: 'told', lines: [over] });
  return bubbles.filter((bubble) => bubble.lines.length);
}
/** What is told when the view opens: the place. The story is on the note, the things are on the screen. */
export const opening = (state) => [{ kind: 'told', lines: placeLines(state).slice(0, 1) }, ...(state.act.phase === 'epilogue' && state.act.ending ? [{ kind: 'resolved', lines: [state.act.ending] }] : [])];

/** say: page.t(STRINGS); onLine(name): Toma says it. */
export function createBubbles({ say, onLine }) {
  const log = make('div', { class: 'log', role: 'log', 'aria-live': 'polite', 'data-ui': 'lcd-log' });
  const offers = make('div', { class: 'offers', role: 'group', 'data-ui': 'lcd-lines' });
  const choice = make('p', { class: 'choice', role: 'status', 'data-ui': 'lcd-choice' });
  const element = make('section', { class: 'said' }, [log, offers, choice]);
  const note = make('aside', { class: 'note', 'data-ui': 'lcd-note' });

  /** The title of the note; pressed, it opens the note or folds it, where it is folded (style.js). */
  function fold(text) {
    const button = make('button', { type: 'button', 'data-ui': 'lcd-note-fold', 'aria-expanded': note.hasAttribute('data-open'), text });
    button.addEventListener('click', () => button.setAttribute('aria-expanded', note.toggleAttribute('data-open')));
    return button;
  }

  let turnNumber = 0;
  let drawnLines = '';
  let drawnNote = '';
  let drawnChoice = '';
  const place = () => (element.scrollTop = element.scrollHeight);

  return {
    element,
    note,
    /** A new turn begins: what was said before may go. */
    begin: () => void (turnNumber += 1),
    add({ kind, who, lines: said }) {
      const node = make('div', { class: `bubble ${kind}`, 'data-kind': kind, 'data-turn': turnNumber }, [...(who ? [make('b', { text: who })] : []), ...said.map((text) => make('p', { text }))]);
      // The same refusal again is the same bubble, shaken again.
      const last = log.lastElementChild;
      if (kind === 'refused' && last?.dataset.kind === kind && last.textContent === node.textContent) last.remove();
      log.append(node);
      const old = [...log.children].slice(0, -KEPT).filter((each) => Number(each.dataset.turn) !== turnNumber);
      old.forEach((each) => each.remove());
      [...log.children].forEach((each) => each.classList.toggle('old', Number(each.dataset.turn) !== turnNumber));
      place();
    },
    clear: () => log.replaceChildren(),
    /** Draws the lines and the note of a state; the same ones stay the same nodes. line: the one that Talk has brought up, by name, or null. */
    draw(state, line = null) {
      log.setAttribute('aria-label', say('log'));
      offers.setAttribute('aria-label', say('lines'));
      note.setAttribute('aria-label', say('note'));
      const from = JSON.stringify(state.lines);
      if (from !== drawnLines) {
        drawnLines = from;
        const focused = offers.contains(document.activeElement);
        offers.replaceChildren(
          ...state.lines.map(({ name, text }) => {
            const button = make('button', { type: 'button', class: 'bubble offer', 'data-do': `Toma says ${name}.` }, [make('span', { text: text || name })]);
            button.addEventListener('click', () => onLine(name));
            return button;
          }),
        );
        if (focused) offers.querySelector('button')?.focus({ preventScroll: true });
        offers.scrollLeft = 0;
        place();
      }
      for (const button of offers.children) {
        const isUp = button.dataset.do === `Toma says ${line}.`;
        if (isUp === button.classList.contains('up')) continue;
        button.classList.toggle('up', isUp);
        // Where they stand in one row, it comes to its middle.
        if (isUp) offers.scrollLeft = button.offsetLeft - offers.offsetLeft - (offers.clientWidth - button.offsetWidth) / 2;
      }
      const { act } = state;
      const wrote = JSON.stringify([act, say('done')]);
      if (wrote === drawnNote) return;
      drawnNote = wrote;
      note.dataset.phase = act.phase;
      note.hidden = act.phase === 'open';
      note.replaceChildren(
        ...(act.phase === 'open' ? [] : [
          make('h2', {}, [fold(act.text || act.story)]),
          make('ul', {}, act.beats.map(({ name, text, done }) => make('li', {}, [make('span', { role: 'checkbox', 'aria-checked': done, 'aria-readonly': 'true', 'aria-label': text || name, 'data-beat': name, class: 'box' }), make('span', { 'aria-hidden': 'true', class: done ? 'done' : '', text: text || name })]))),
          ...(act.phase === 'epilogue' ? [make('p', { class: 'over', text: say('over') })] : []),
        ]),
      );
      place();
    },
    /** What Do does now: { text, at, of }, or null while there is nothing. */
    choose(deed) {
      const from = JSON.stringify([deed, say('do')]);
      if (from === drawnChoice) return;
      drawnChoice = from;
      choice.replaceChildren(make('span', { class: 'key', text: say('do') }), make('span', { class: 'what', text: deed?.text ?? say('nothing') }), ...(deed && deed.of > 1 ? [make('span', { class: 'count', text: `${deed.at}/${deed.of}` })] : []));
      place();
    },
    /** The beats that the note has ticked, read back from it. */
    beatsShown: () => [...note.querySelectorAll(`[data-beat][aria-checked="true"]`)].map((node) => `${node.dataset.beat} is Done.`),
  };
}
