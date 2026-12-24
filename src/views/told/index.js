/**
 * View 1 in a page: the game told (docs/VIEWS.md parts 7 and 9, docs/TOLD.md). What happens is a log that a screen reader reads out; everything Toma can
 * do or say now is a real button. No picture, nothing to type, nothing that waits for a pointer.
 */
import { can, nameOf, plain } from '../../game/read.js';
import { parse } from '../../story/lang.js';
import { paper } from '../shared/paper.js';
import { createStatus } from '../shared/status.js';
import { lines, placeLines, storyLines } from '../shared/told.js';
import { STRINGS } from './strings.js';
import { STYLE } from './style.js';

/** So many turns stay in the log. */
const KEPT = 200;

function make(tag, { text, ...rest } = {}, children = []) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(rest)) node.setAttribute(name, value);
  if (text !== undefined) node.textContent = text;
  node.append(...children);
  return node;
}

export async function mount({ root, link, page }) {
  const say = page.t(STRINGS);
  const title = make('h1');
  const menu = page.menu();
  const log = make('div', { role: 'log', 'aria-live': 'polite', tabindex: '0' });
  const side = make('div', { class: 'side' });
  const status = createStatus(page);
  const box = make('main', { class: 'told' }, [make('header', {}, [title, menu]), log, side]);
  root.append(make('style', { text: STYLE }), box);

  await link.ready;
  /** Turns that were asked for here and have not come back. */
  const sent = new Set();

  function tell(told, asked) {
    if (!told.length) return;
    log.append(make('div', { class: 'turn' }, [...(asked ? [make('p', { class: 'asked', text: `> ${asked}` })] : []), ...told.map((text) => make('p', { text }))]));
    while (log.childElementCount > KEPT) log.firstElementChild.remove();
    log.scrollTop = log.scrollHeight;
  }

  /** A button that has Toma do this. */
  function button(sentence, text) {
    const node = make('button', { type: 'button', 'data-do': sentence, text });
    node.addEventListener('click', () => {
      const asking = link.do(sentence).finally(() => sent.delete(asking));
      sent.add(asking);
    });
    return node;
  }
  const quoted = (text) => (page.get('lang') === 'fr' ? `« ${text} »` : `“${text}”`);

  /** What the buttons and the beats were drawn from. */
  let drawn = '';
  /**
   * Every line and every Action, by the thing it is done to; what only looks comes last, all together. When none of it is new, the buttons stay the same
   * nodes: time goes by, and neither a finger on its way down nor a screen reader loses its place.
   */
  function draw(state) {
    status.draw(state);
    const from = JSON.stringify([page.get('lang'), state.lang, state.lines, state.actions, state.act]);
    if (from === drawn) return;
    drawn = from;
    const focused = side.contains(document.activeElement) ? document.activeElement : null;
    const place = focused ? [...side.querySelectorAll('button')].indexOf(focused) : -1;
    title.textContent = say('title');
    log.setAttribute('aria-label', say('log'));
    const parts = [];
    if (state.lines.length) parts.push(make('h2', { text: say('lines') }), make('div', { class: 'row lines' }, state.lines.map(({ name, text }) => button(`Toma says ${name}.`, quoted(text || name)))));
    if (state.act.phase !== 'open') {
      parts.push(make('h2', { text: `${say('story')}: ${state.act.text || state.act.story}` }), make('ul', {}, state.act.beats.map(({ name, text, done }) => make('li', { text: `${text || name} (${say(done ? 'done' : 'toDo')})` }))));
    }
    const groups = new Map();
    const looks = [];
    for (const action of state.actions) {
      const { verb, object } = parse(action.sentence).statements[0];
      if (/^looks\b/.test(verb)) {
        looks.push(action);
        continue;
      }
      const thing = action.object ?? (object && state.texts[object] ? object : null);
      const name = thing ? nameOf(state, thing) : say('toma');
      groups.set(name, [...(groups.get(name) ?? []), action]);
    }
    parts.push(make('h2', { text: say('do') }));
    for (const [name, actions] of [...groups, [say('look'), looks]]) {
      parts.push(make('section', { 'aria-label': name }, [make('h3', { text: name }), make('div', { class: 'row' }, actions.map(({ sentence, text }) => button(sentence, text)))]));
    }
    parts.push(make('h2', { text: say('now') }), status.element);
    const { scrollTop } = side;
    side.replaceChildren(...parts);
    side.scrollTop = scrollTop;
    // The keys stay where they were: on the same deed, or on what took its place.
    if (focused) (side.querySelector(`[data-do="${focused.dataset.do}"]`) ?? side.querySelectorAll('button')[Math.max(0, Math.min(place, side.querySelectorAll('button').length - 1))])?.focus({ preventScroll: true });
  }

  /** What was asked, in the player's words: the name of the button of before. */
  function nameOfDeed(before, turn) {
    if (turn.kind !== 'do') return null;
    const line = before.lines.find(({ name }) => plain(`Toma says ${name}.`) === turn.sentence);
    return line ? quoted(line.text || line.name) : (can(before, turn.sentence)?.text ?? turn.sentence);
  }
  let last = link.state;
  function begin() {
    log.replaceChildren();
    tell([...placeLines(last), ...storyLines(last)]);
    draw(last);
  }
  begin();

  const onKey = (event) => page.key(event) && event.preventDefault();
  addEventListener('keydown', onKey);
  const offs = [
    paper(box, page),
    link.on((turn) => {
      const before = last;
      last = turn.state;
      // Another game, or another language: told from where it stands.
      if (turn.ok && turn.kind === 'control' && ['open', 'close', 'reset', 'back', 'lang'].includes(turn.sentence)) return begin();
      tell(lines(turn, page), nameOfDeed(before, turn));
      draw(last);
    }),
    // A pane hears of the language before the game's turn says it.
    page.on(({ key }) => key === 'lang' && draw(last)),
    () => removeEventListener('keydown', onKey),
    () => menu.remove(),
  ];

  return {
    unmount() {
      offs.forEach((off) => off());
      root.replaceChildren();
    },
    /** The button that says this sentence. */
    plan(sentence) {
      const wanted = can(link.state, sentence)?.sentence ?? plain(sentence);
      const node = [...side.querySelectorAll('[data-do]')].find((each) => each.dataset.do === wanted);
      return node ? [{ click: `[data-do="${wanted}"]` }, { wait: 'settled' }] : null;
    },
    async settled() {
      while (sent.size) await Promise.all(sent);
    },
    shown: status.shown,
  };
}
