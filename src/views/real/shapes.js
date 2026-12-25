/** The menu "Other shapes" of the view `real` (docs/BODY.md part 7.2): one button, and behind it which body he has. It is made like the page's own (src/host/menu.js). */
import { SHARED } from '../shared/strings.js';
import { STRINGS } from './strings.js';

/** px between the menu and its button, and the edge of the window. */
const APART = 8;

export const SHAPES_STYLE = `
.real [data-ui='real-shapes'] { position: fixed; inset: auto 0 var(--under, 60px); margin: 0 auto; box-sizing: border-box; width: min(330px, calc(100vw - 16px)); max-height: calc(100vh - var(--under, 60px) - 8px); max-height: calc(100dvh - var(--under, 60px) - 8px); overflow: auto; padding: 0 12px 12px; pointer-events: auto; color: var(--ink); background: var(--ground); border: 2px solid var(--line); font: 13px/1.4 ui-monospace, 'SF Mono', Menlo, Consolas, monospace; }
.real [data-ui='real-shapes'] header { position: sticky; top: 0; z-index: 1; display: flex; align-items: center; justify-content: space-between; margin: 0 -12px 12px; padding: 6px 6px 6px 12px; background: var(--ground); border-bottom: 2px solid var(--line); }
.real [data-ui='real-shapes'] h2 { font: inherit; margin: 0; }
.real [data-ui='real-shapes'] .row { display: flex; flex-wrap: wrap; gap: 8px; }
.real [data-ui='real-shapes'] button { font: inherit; color: var(--ink); background: var(--panel); border: 1px solid var(--line); min-height: 44px; padding: 6px 10px; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.real [data-ui='real-shapes'] .row button { flex: 1 1 40%; }
.real [data-ui='real-shapes'] header button { min-width: 44px; padding: 0; font-size: 16px; line-height: 1; }
.real [data-ui='real-shapes'] button:hover { border-color: var(--accent); }
.real [data-ui='real-shapes'] button[aria-pressed='true'] { background: var(--pressed); border-color: var(--accent); }
`;

/** names: of the bodies, in their order; choose(name): one was pressed → { opener, list, draw(chosen, mine: the name of the one of the game, or null), close() } */
export function createShapes({ page, names, choose }) {
  const [say, shared] = [page.t(STRINGS), page.t(SHARED)];
  const button = (ui, press) => {
    const node = document.createElement('button');
    node.type = 'button';
    node.dataset.ui = ui;
    if (press) node.addEventListener('click', press);
    return node;
  };
  const list = document.createElement('div');
  list.popover = 'auto';
  list.dataset.ui = 'real-shapes';
  list.setAttribute('role', 'group');
  const close = () => list.matches(':popover-open') && list.hidePopover();
  const opener = button('real-shapes-open');
  opener.popoverTargetElement = list;

  const heading = document.createElement('header');
  const title = document.createElement('h2');
  const done = button('real-shapes-close', close);
  done.textContent = '✕';
  heading.append(title, done);
  const row = document.createElement('div');
  row.className = 'row';
  const each = names.map((name) => button(`real-${name}`, () => choose(name)));
  const his = button('real-mine', () => choose('mine'));
  row.append(...each);
  list.append(heading, row);

  // Over its button, however many rows there are under the picture.
  list.addEventListener('beforetoggle', ({ newState }) => newState === 'open' && list.style.setProperty('--under', `${Math.round(innerHeight - opener.getBoundingClientRect().top + APART)}px`));
  list.addEventListener('toggle', ({ newState }) => {
    // Opened with the keys, they go on in it; closed, they stay on no button that is gone.
    if (newState === 'open' && document.activeElement === opener) row.querySelector('[aria-pressed="true"]')?.focus();
    if (newState === 'closed' && list.contains(document.activeElement)) document.activeElement.blur();
  });

  return {
    opener,
    list,
    close,
    draw(chosen, mine = null) {
      const nameOf = (name) => (name === 'mine' ? mine : say(`real.first.${name}`));
      if (!mine) his.remove();
      else if (!his.isConnected) row.prepend(his);
      his.textContent = mine ?? '';
      his.setAttribute('aria-pressed', chosen === 'mine');
      opener.textContent = say('real.shapes');
      opener.setAttribute('aria-label', say('real.shapes.now', { name: nameOf(chosen) }));
      title.textContent = say('real.first');
      list.setAttribute('aria-label', say('real.first'));
      done.title = shared('menu.done');
      done.setAttribute('aria-label', shared('menu.done'));
      names.forEach((name, i) => {
        each[i].textContent = say(`real.first.${name}`);
        each[i].setAttribute('aria-pressed', name === chosen);
      });
    },
  };
}
