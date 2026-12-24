/** The one control that every view has (docs/VIEWS.md part 7.3): a button and its list. Every entry is a real button; the browser keeps it on top of everything. */
import { VIEWS } from '../views/index.js';
import { VISION_MODES } from '../vision/modes.js';
import { paper } from '../views/shared/paper.js';
import { SHARED } from '../views/shared/strings.js';
import { LANGS, viewName } from './page.js';

/** How much a press changes the volume. */
const LOUDER = 0.1;
/** The fewest px of width for more than two panes. */
export const WIDE = 700;
export const mostPanes = (width) => (width < WIDE ? 2 : 4);

const STYLE = `
  [data-ui='page-menu'] { display: inline-block; font: 13px/1.4 ui-monospace, 'SF Mono', Menlo, Consolas, monospace; }
  [data-ui='page-menu'] button { font: inherit; color: var(--ink); background: var(--panel); border: 1px solid var(--line); padding: 6px 10px; min-height: 36px; cursor: pointer; text-align: left; }
  [data-ui='page-menu'] button:hover { border-color: var(--accent); }
  [data-ui='page-menu'] button:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
  [data-ui='page-menu'] button[aria-pressed='true'] { background: var(--pressed); border-color: var(--accent); }
  [data-ui='page-menu'] button:disabled { opacity: 0.5; cursor: default; }
  [data-ui='page-menu'] [popover] { margin: auto; box-sizing: border-box; width: min(400px, calc(100vw - 16px)); max-height: calc(100vh - 16px); max-height: calc(100dvh - 16px); overflow: auto; padding: 14px; color: var(--ink); background: var(--ground); border: 2px solid var(--line); }
  [data-ui='page-menu'] [popover]::backdrop { background: rgb(0 0 0 / 0.5); }
  [data-ui='page-menu'] h3 { font: inherit; color: var(--soft); margin: 12px 0 4px; }
  [data-ui='page-menu'] h3:first-child { margin-top: 0; }
  [data-ui='page-menu'] p { color: var(--soft); margin: 6px 0 0; }
  [data-ui='page-menu'] .row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }`;

/** page, and which view of it asks → { element, toggle() } */
export function createMenu(page, { view, pane }) {
  const { shared } = page;
  const say = page.t(SHARED);
  const element = document.createElement('div');
  element.dataset.ui = 'page-menu';
  const style = document.createElement('style');
  style.textContent = STYLE;
  const opener = document.createElement('button');
  opener.type = 'button';
  opener.dataset.ui = 'page-menu-open';
  const list = document.createElement('div');
  list.popover = 'auto';
  list.dataset.ui = 'page-menu-list';
  opener.popoverTargetElement = list;
  element.append(style, opener, list);
  /** Whether "Start over" was pressed once. */
  let isSure = false;
  /** The story that was pressed once and has to be pressed again: its name, null for none; undefined when none was pressed. */
  let sureStory;

  const button = (id, text, press, { pressed, disabled = false } = {}) => {
    const node = document.createElement('button');
    node.type = 'button';
    node.dataset.menu = id;
    node.textContent = text;
    node.disabled = disabled;
    if (pressed !== undefined) node.setAttribute('aria-pressed', pressed);
    node.addEventListener('click', press);
    return node;
  };
  const section = (title, nodes, note) => {
    const heading = document.createElement('h3');
    heading.textContent = title;
    const row = document.createElement('div');
    row.className = 'row';
    row.append(...nodes);
    list.append(heading, row);
    if (note) {
      const words = document.createElement('p');
      words.textContent = note;
      list.append(words);
    }
  };

  /** The views with this pane's exchanged for another: one that stands apart is shown alone. */
  const inPlace = (id) => (VIEWS[id].apart || pane === null ? [id] : shared.views.map((each, i) => (i === pane ? id : each)));

  /** The stories to begin. The 3D plays none of them here while it stands apart. */
  function drawStories() {
    const { stories } = shared;
    if (VIEWS[view].apart) return;
    const all = stories.list(page.get('lang'));
    // What was done is lost: in the story under way, or in the room when the one that is loaded starts over.
    const press = (name, isLoaded = false) => () => {
      if ((isLoaded || stories.isUnderWay()) && sureStory !== name) {
        sureStory = name;
        return draw();
      }
      list.hidePopover();
      return stories.begin(name);
    };
    const words = (name, title, isLoaded = false) => (sureStory !== name ? title : isLoaded ? say('menu.reset.sure') : say('menu.story.sure', { name: title }));
    section(say('menu.story'), [
      ...all.map(({ name, title, isLoaded, isComing }) => button(`story-${name}`, isComing ? say('view.coming', { name: title }) : words(name, title, isLoaded), press(name, isLoaded), { pressed: isLoaded, disabled: isComing })),
      button('story-none', words(null, say('menu.story.none')), press(null), { pressed: !all.some(({ isLoaded }) => isLoaded) }),
    ]);
  }

  function draw() {
    const focused = document.activeElement?.dataset?.menu;
    opener.textContent = `☰ ${say('menu.open')}`;
    list.setAttribute('aria-label', say('menu.title'));
    list.replaceChildren();
    const ids = Object.keys(VIEWS);
    const isOpen = (id) => shared.views.includes(id);
    const note = ids.some((id) => VIEWS[id].apart) ? say('menu.apart') : null;
    section(say('menu.show'), ids.map((id) => button(`show-${id}`, viewName(say, id), () => shared.show(inPlace(id)), { pressed: id === view, disabled: isOpen(id) })), note);
    const others = VIEWS[view].apart || shared.views.length >= mostPanes(shared.width()) ? [] : ids.filter((id) => !isOpen(id) && !VIEWS[id].apart);
    const beside = others.map((id) => button(`beside-${id}`, viewName(say, id), () => shared.show([...shared.views, id])));
    if (beside.length) section(say('menu.beside'), beside);
    if (pane !== null) section('', [button('close-pane', say('menu.close'), () => shared.show(shared.views.filter((_, i) => i !== pane)))]);
    drawStories();
    section(say('lang.label'), LANGS.map((lang) => button(`lang-${lang}`, say(`lang.${lang}`), () => page.set('lang', lang), { pressed: page.get('lang') === lang })));
    section(say('vision.label'), Object.keys(VISION_MODES).map((mode) => button(`vision-${mode}`, say(`vision.${mode}`), () => page.set('vision', mode), { pressed: page.get('vision') === mode })));
    const volume = page.get('volume');
    const level = document.createElement('span');
    level.textContent = `${Math.round(volume * 100)} %`;
    const isOn = !page.get('mute');
    section(say('menu.sound'), [
      button('mute', say(isOn ? 'menu.on' : 'menu.off'), () => page.set('mute', isOn), { pressed: isOn }),
      button('quieter', say('menu.quieter'), () => page.set('volume', Math.round((volume - LOUDER) * 10) / 10), { disabled: volume <= 0 }),
      level,
      button('louder', say('menu.louder'), () => page.set('volume', Math.round((volume + LOUDER) * 10) / 10), { disabled: volume >= 1 }),
    ]);
    section('', [
      button('reset', say(isSure ? 'menu.reset.sure' : 'menu.reset'), () => {
        if (isSure) {
          list.hidePopover();
          shared.restart();
          return;
        }
        isSure = true;
        draw();
      }),
      button('done', say('menu.done'), () => list.hidePopover()),
    ], `${say('update.version')} ${shared.version}`);
    if (focused) list.querySelector(`[data-menu="${focused}"]:not(:disabled)`)?.focus();
  }

  const isShown = () => list.matches(':popover-open');
  list.addEventListener('beforetoggle', ({ newState }) => {
    isSure = false;
    sureStory = undefined;
    if (newState === 'open') draw();
  });
  // The browser gives the keys back to whatever had them; when that was nothing, they stay on no button that is gone.
  list.addEventListener('toggle', ({ newState }) => newState === 'closed' && list.contains(document.activeElement) && document.activeElement.blur());
  // While it is open its keys are its own; O closes it as it opened it.
  list.addEventListener('keydown', (event) => {
    if (!isShown()) return;
    if (event.code === 'KeyO' && !event.shiftKey) list.hidePopover();
    if (event.code !== 'Escape' && !event.shiftKey) event.stopPropagation();
  });
  paper(element, page);
  page.on(() => draw());
  draw();
  return {
    element,
    toggle() {
      if (isShown()) return list.hidePopover();
      list.showPopover();
      list.querySelector('button:not(:disabled)').focus();
    },
  };
}
