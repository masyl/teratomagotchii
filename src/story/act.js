import { el } from './window.js';

/**
 * The act on the screen (docs/STORY.md part 9.3): the title of the story on the stage and its beats, each with its box; once it is
 * resolved, its ending and the button that ends the act. In the upper left corner, first in #hud, so whatever else opens there is over it.
 */

/** endAct(), giveUp(): what the buttons ask of the story. */
export function createActView(game, access, { endAct, giveUp }) {
  const { i18n } = game;
  const root = el('div', 'story-act', 'story-act');
  root.hidden = true;
  root.setAttribute('role', 'region');
  access.join(root);
  document.querySelector('#hud').prepend(root);
  root.addEventListener('pointerdown', (e) => e.preventDefault());
  let shown = '';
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

  /** What is new, for who hears it: the story and its beats, a beat that is done, the ending. */
  function tell(act) {
    const { phase, story, text, ending, beats } = act;
    const done = ({ name, text: label }) => i18n.t('story.done', { name: label || name });
    const isNew = story !== before.story;
    if (isNew && story) access.speak([text || story, ...beats.map((one) => (one.done ? done(one) : one.text || one.name))].join('. '));
    if (!isNew) for (const one of beats) if (one.done && !before.beats.find(({ name }) => name === one.name)?.done) access.speak(done(one));
    if (phase === 'epilogue' && (isNew || before.phase !== phase) && ending) access.speak(ending);
    before = act;
  }

  return {
    /** act: what `game.story.act()` says now. */
    update(act) {
      const hidden = act.phase === 'open' || !!game.closeups?.current;
      const now = JSON.stringify([act, i18n.lang, hidden]);
      if (now === shown) return;
      shown = now;
      tell(act);
      access.redraw(root, () => {
        root.hidden = hidden;
        if (act.phase !== 'open') draw(act);
      });
    },
  };
}
