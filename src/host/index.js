/**
 * The entry of the page (docs/VIEWS.md part 8): makes the settings, the store, the game and its link, then shows the views that were asked for. One view is
 * mounted in the page itself; several are panes, which come here too, find their page above them and make no game of their own.
 */
import { CONFIG } from '../config.js';
import { createEvents } from '../core/events.js';
import { createSettings } from '../core/settings.js';
import { createStore } from '../core/store.js';
import { createUpdater, VERSION } from '../core/updater.js';
import { createCore } from '../game/core.js';
import { stories, world } from '../game/texts.js';
import { VIEWS, viewsOf } from '../views/index.js';
import { paper } from '../views/shared/paper.js';
import { SHARED } from '../views/shared/strings.js';
import { createLocalLink } from './links/local.js';
import { createParentLink } from './links/parent.js';
import { createRemoteLink } from './links/remote.js';
import { mostPanes } from './menu.js';
import { createPage, createShared, viewName } from './page.js';
import { createPanes } from './panes.js';
import { createStories } from './stories.js';

/** The record of the game in the database. */
const RECORD = { key: 'game', version: 1 };
/** Every so many seconds time goes on by itself, while no story is loaded (docs/VIEWS.md part 5.1). */
const PULSE = 15;

const root = document.querySelector('#root');
const settings = createSettings();
const isPane = settings.get('pane') !== undefined && window.parent !== window && Boolean(window.parent.__ttg);

if (isPane) openPane();
else openPage();

/** Mounts one view; says so when it cannot be loaded. → the view, or null */
async function mount(id, { link, page, ...own }) {
  try {
    const { mount: open } = await VIEWS[id].load();
    return await open({ root, link, page, ...(VIEWS[id].owns && own) });
  } catch (err) {
    console.error(`[ttg] view ${id} failed`, err);
    tell(page, 'host.noView');
    return null;
  }
}

/** A sentence in the place of a view, with the menu to get away from it. */
function tell(page, key) {
  const box = document.createElement('main');
  box.style.cssText = 'position: absolute; inset: 0; box-sizing: border-box; padding: 20px 16px; background: var(--ground); color: var(--ink);';
  const words = document.createElement('p');
  words.textContent = page.t(SHARED)(key);
  box.append(page.menu(), words);
  paper(box, page);
  root.replaceChildren(box);
}

// ─── The page that holds the game ───

async function openPage() {
  const asked = settings.get('view');
  const ids = viewsOf(asked?.length ? asked : settings.get('views'), mostPanes(innerWidth));
  const isAlone = ids.length === 1;
  /** The 3D plays a game of its own for now: the one behind it neither runs nor is saved. */
  const isApart = Boolean(VIEWS[ids[0]].apart);
  const store = createStore({ settings });
  let panes = null;

  let core = null;
  let link;
  if (settings.get('link') && !isApart) link = createRemoteLink(`ws://${location.host}/link`, { by: isAlone ? ids[0] : null });
  else {
    core = createGame(isApart ? null : await store.peek(RECORD.key, RECORD.version));
    link = createLocalLink(core, { by: isAlone ? ids[0] : null });
  }

  const shared = createShared({
    settings,
    views: ids,
    version: VERSION,
    /** Other views: the page is loaded anew with them. */
    async show(views) {
      settings.set('views', views);
      await store.save();
      const url = new URL(location.href);
      url.searchParams.delete('view');
      // The same address again is not loaded by itself.
      history.replaceState(history.state, '', url);
      location.reload();
    },
    restart: () => link.control('reset', 'scene'),
    stories: createStories({ stories, link }),
    isActive: (pane) => pane === null || panes?.active === pane,
    next: () => panes?.select((panes.active + 1) % ids.length),
    width: () => innerWidth,
  });
  const page = createPage({ shared, view: ids[0] });
  const ttg = { link, page, ids, views: [], panes: [], select: (n) => panes?.mark(n) };
  window.__ttg = ttg;
  followLang(link, page);

  if (core && !isApart) keep(core, store);
  if (!isApart) createUpdater({ config: CONFIG, settings, store, events: createEventsFor(page) });

  ttg.ready = (async () => {
    try {
      await link.ready;
    } catch (err) {
      console.warn(`[ttg] ${err.message}`);
      return tell(page, 'host.noLink');
    }
    // A game that was there before the page has its own language.
    page.set('lang', link.state.lang);
    if (isAlone) {
      const view = await mount(ids[0], { link, page, settings, store });
      if (view) ttg.views = [view];
      // The 3D asks for new releases itself; when it could not even be loaded, somebody else has to.
      else if (isApart) createUpdater({ config: CONFIG, settings, store, events: createEventsFor(page) });
      return;
    }
    paper(root, page);
    panes = createPanes({ root, views: ids, name: (id) => viewName(page.t(SHARED), id) });
    ttg.panes = panes.windows;
    addEventListener('keydown', nextPane(page));
    await panes.ready;
    ttg.views = panes.windows.map((window) => window.__ttg?.views[0] ?? null);
    if (document.hasFocus()) panes.select(0);
  })();
}

/** The game as it was saved; a new one when there is none, or none that can be read. */
function createGame(saved) {
  const options = { world, stories, lang: settings.get('lang'), today: new Date() };
  let core;
  try {
    core = createCore({ ...options, saved });
  } catch (err) {
    console.warn('[ttg] the saved game is ignored:', err);
    core = createCore(options);
  }
  return core;
}

/** Saves the game after every turn that changed something, opens the story of the address, and lets time go on. */
function keep(core, store) {
  let data = core.save();
  let isOld = false;
  store.register(RECORD.key, {
    version: RECORD.version,
    save() {
      if (isOld) data = core.save();
      isOld = false;
      return data;
    },
    // It was read before the game was made (`store.peek`).
    load() {},
  });
  store.restore().then(() => store.save());
  core.on(({ ok }) => {
    if (!ok) return;
    isOld = true;
    store.save();
  });
  const story = settings.get('story');
  if (story && !core.play.hasStory()) core.control('open', story);

  if (settings.get('paused')) return;
  let last = performance.now();
  setInterval(() => {
    const now = performance.now();
    const seconds = Math.min((now - last) / 1000, 2 * PULSE);
    last = now;
    if (!document.hidden && !core.play.hasStory()) core.control('pulse', seconds);
  }, PULSE * 1000);
}

/** One language for the page and the game, whichever of them changes it. */
function followLang(link, page) {
  const show = () => (document.documentElement.lang = page.get('lang'));
  show();
  page.on(({ key, value }) => {
    if (key !== 'lang') return;
    show();
    if (link.state && link.state.lang !== value) link.control('lang', value);
  });
  link.on(({ state }) => page.set('lang', state.lang));
}

function createEventsFor(page) {
  const events = createEvents();
  events.on('update', () => {
    const notice = document.createElement('div');
    notice.setAttribute('role', 'status');
    notice.dataset.ui = 'update';
    notice.style.cssText = 'position: fixed; z-index: 10; left: 50%; top: 12px; translate: -50% 0; padding: 8px 14px; color: #120f16; background: #f3ece6;';
    notice.textContent = page.t(SHARED)('update.notice');
    document.body.append(notice);
  });
  return events;
}

// ─── A pane ───

async function openPane() {
  const above = window.parent.__ttg;
  const pane = settings.get('pane');
  const id = above.ids[pane];
  const link = createParentLink(window.parent, { by: id });
  const page = createPage({ shared: above.page.shared, view: id, pane });
  const ttg = { link, page, views: [], panes: [] };
  window.__ttg = ttg;
  const showLang = () => (document.documentElement.lang = page.get('lang'));
  showLang();
  page.on(({ key }) => key === 'lang' && showLang());
  // It has the keys from the first press in it.
  addEventListener('pointerdown', () => above.select(pane), true);
  addEventListener('focus', () => above.select(pane));
  addEventListener('keydown', nextPane(page), true);
  ttg.ready = mount(id, { link, page }).then((view) => void (view && (ttg.views = [view])));
}

/** Shift+O: the keys go to the next pane. */
function nextPane(page) {
  return (event) => {
    if (event.code !== 'KeyO' || !event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    event.stopPropagation();
    page.shared.next();
  };
}

addEventListener('pointerdown', ({ pointerType }) => window.__ttg?.page.shared.pointer(pointerType), true);
