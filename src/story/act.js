import { compact, twoHomes } from '../ui/compact.js';
import { icon } from '../ui/icons.js';
import { el } from './window.js';

/**
 * The act on the screen (docs/STORY.md part 9.3): the title of the story on the stage and its beats, each with its box; once it is
 * resolved, its ending and the button that ends the act. In the upper left corner, first in #hud, so whatever else opens there is over it.
 *
 * It is out of the way while somebody plays: a press on the scene folds it into its button, a box and how many are done. That button is where the
 * head of the list is, in a compact window in the bar's row. When the story is resolved it unfolds once by itself.
 */

/** How long the button is lit when a beat gets done while the list is folded, s of game time. */
const LIT = 1.5;

/** endAct(), giveUp(): what the buttons ask of the story. */
export function createActView(game, access, { endAct, giveUp }) {
  const { i18n } = game;
  const root = el('div', 'story-act', 'story-act');
  root.hidden = true;
  root.setAttribute('role', 'region');
  const toggle = el('button', 'story-act-toggle', 'story-act-toggle');
  const [name, count] = [el('span', 'label'), el('span', 'count')];
  toggle.append(icon('tasks'), name, count);
  toggle.hidden = true;
  access.join(toggle);
  access.join(root);
  document.querySelector('#hud').prepend(root, toggle);
  twoHomes(toggle, game.hud.far);
  root.addEventListener('pointerdown', (e) => e.preventDefault());
  let shown = '';
  let folded = false;
  let litUntil = 0;
  let before = { phase: 'open', story: null, beats: [] };

  function button(ui, key, onClick) {
    const node = el('button', '', ui);
    node.textContent = i18n.t(key);
    node.addEventListener('click', onClick);
    return node;
  }

  function beat({ name, text, done }) {
    const item = el('li', 'story-beat');
    item.dataset.beat = name;
    item.setAttribute('role', 'checkbox');
    item.setAttribute('aria-checked', String(done));
    item.setAttribute('aria-readonly', 'true');
    item.append(el('span', 'story-box'), text || name);
    return item;
  }

  function draw({ phase, story, text, ending, beats }) {
    const over = phase === 'epilogue';
    const head = el('header', '');
    const title = el('h2', '', 'story-act-title');
    title.textContent = text || story;
    root.setAttribute('aria-label', title.textContent);
    head.append(title);
    if (!over) head.append(button('story-give-up', 'story.giveUp', giveUp));
    const list = el('ul', '', 'story-beats');
    list.setAttribute('role', 'group');
    list.setAttribute('aria-label', title.textContent);
    list.append(...beats.map(beat));
    const parts = [head];
    if (over && ending) {
      const said = el('p', 'story-ending', 'story-ending');
      said.setAttribute('role', 'status');
      said.textContent = ending;
      parts.push(said);
    }
    if (beats.length) parts.push(list);
    if (over) parts.push(button('story-end-act', 'story.endAct', endAct));
    root.classList.toggle('over', over);
    root.replaceChildren(...parts);
  }

  /** What the button says. */
  function dress({ phase, story, text, beats }) {
    const all = { name: text || story, n: beats.filter(({ done }) => done).length, total: beats.length };
    name.textContent = all.name;
    count.textContent = all.total ? `${all.n}/${all.total}` : '';
    for (const attribute of ['title', 'aria-label']) toggle.setAttribute(attribute, all.total ? i18n.t('story.tasks', all) : all.name);
    toggle.setAttribute('aria-expanded', String(!folded));
    toggle.classList.toggle('over', phase === 'epilogue');
    toggle.classList.toggle('lit', phase === 'epilogue' || (folded && game.time.now < litUntil));
  }

  function fold(to) {
    folded = to;
    // The drawer lies where the list does.
    if (!folded && compact.on && (game.hud.menu || game.hud.shelf)) game.hud.close();
  }
  function press(to) {
    fold(to);
    view.update(game.story.act());
  }
  toggle.addEventListener('click', () => press(!folded));
  document.querySelector('#view').addEventListener('pointerdown', () => !root.hidden && press(true));
  game.events.on('bar', () => compact.on && !root.hidden && press(true));

  /** What is new, for who hears it: the story and its beats, a beat that is done, the ending. A new story and an ending unfold the list. */
  function tell(act) {
    const { phase, story, text, ending, beats } = act;
    const done = ({ name, text: label }) => i18n.t('story.done', { name: label || name });
    const isNew = story !== before.story;
    const isOver = phase === 'epilogue' && (isNew || before.phase !== phase);
    const fresh = isNew ? [] : beats.filter((one) => one.done && !before.beats.find(({ name: old }) => old === one.name)?.done);
    if (isOver || (isNew && story)) fold(false);
    else if (fresh.length) litUntil = game.time.now + LIT;
    if (isNew && story) access.speak([text || story, ...beats.map((one) => (one.done ? done(one) : one.text || one.name))].join('. '));
    for (const one of fresh) access.speak(done(one));
    if (isOver && ending) access.speak(ending);
    before = act;
  }

  const view = {
    /** act: what `game.story.act()` says now. */
    update(act) {
      const away = act.phase === 'open' || !!game.closeups?.current;
      const isLit = act.phase === 'epilogue' || (folded && game.time.now < litUntil);
      const now = JSON.stringify([act, i18n.lang, away, folded, isLit]);
      if (now === shown) return;
      shown = now;
      tell(act);
      access.redraw(root, () => {
        toggle.hidden = away;
        root.hidden = away || folded;
        if (act.phase === 'open') return;
        draw(act);
        dress(act);
      });
    },
  };
  return view;
}
