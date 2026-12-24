/**
 * View 1 in a page: the game told (docs/VIEWS.md parts 7 and 9, docs/TOLD.md). What happens is a log that a screen reader reads out (log.js); everything
 * Toma can do or say now is a real button (list.js). No picture, nothing to type, nothing that waits for a pointer.
 */
import { can, plain } from '../../game/read.js';
import { paper } from '../shared/paper.js';
import { createList } from './list.js';
import { createLog } from './log.js';
import { STRINGS } from './strings.js';
import { STYLE } from './style.js';

export async function mount({ root, link, page }) {
  const say = page.t(STRINGS);
  const make = (tag, attributes = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    node.append(...children);
    return node;
  };
  /** Turns that were asked for here and have not come back. */
  const sent = new Set();
  const title = make('h1');
  const heading = make('h2', { id: 'told-log', class: 'heard' });
  const menu = page.menu();
  const log = createLog(page);
  const list = createList(page, {
    ask(sentence) {
      const asking = link.do(sentence).finally(() => sent.delete(asking));
      sent.add(asking);
    },
  });
  // What is read in this order: the page and its menu, what happened, what can be done about it, what is so.
  const box = make('main', { class: 'told' }, make('header', {}, title, menu), heading, log.element, list.element);
  root.append(make('style', {}, STYLE), box);

  await link.ready;
  let last = link.state;
  function draw() {
    title.textContent = say('title');
    heading.textContent = say('log');
    list.draw(last);
  }
  log.begin(last);
  draw();

  function onKey(event) {
    // A key that is held down does a thing once.
    if (event.repeat && ['Enter', ' '].includes(event.key) && list.element.contains(event.target)) return event.preventDefault();
    return (list.key(event) || page.key(event)) && event.preventDefault();
  }
  addEventListener('keydown', onKey);
  const offs = [
    paper(box, page),
    link.on((turn) => {
      const before = last;
      last = turn.state;
      log.tell(turn, before);
      draw();
    }),
    // A pane hears of the language before the game's turn says it.
    page.on(({ key }) => key === 'lang' && draw()),
    () => removeEventListener('keydown', onKey),
    () => menu.remove(),
  ];

  return {
    unmount() {
      offs.forEach((off) => off());
      root.replaceChildren();
    },
    plan: (sentence) => list.plan(can(link.state, sentence)?.sentence ?? plain(sentence)),
    async settled() {
      while (sent.size) await Promise.all(sent);
    },
    shown: list.shown,
  };
}
