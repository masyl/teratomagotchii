/**
 * The entry of the page (docs/VIEWS.md part 8): makes the settings, the store, the game and its link, then shows the views that were asked for. One view is
 * mounted in the page itself; several are panes, which come here too, find their page above them and make no game of their own.
 */
import { CONFIG } from '../config.js';
import { createEvents } from '../core/events.js';
import { createSettings } from '../core/settings.js';
import { createStore } from '../core/store.js';
import { createUpdater, VERSION } from '../core/updater.js';
import { conditionAsked, conditionSaid, createCondition } from '../game/condition.js';
import { createCore } from '../game/core.js';
import { is, timeSaid } from '../game/read.js';
import { stories, world } from '../game/texts.js';
import { DEFAULT_ENGINE, engineFor, engineTrouble, forgetTrouble, isTroubleKept, onEngineTrouble, useEngine } from '../render/engine.js';
import { stationAt, STATIONS } from '../sound/radio/stations.js';
import { VIEWS, viewsOf } from '../views/index.js';
import { paper } from '../views/shared/paper.js';
import { liesBefore, RECORD as TOP } from '../views/top/grid.js';
import { SHARED } from '../views/shared/strings.js';
import { createLocalLink } from './links/local.js';
import { createParentLink } from './links/parent.js';
import { createRemoteLink } from './links/remote.js';
import { mostPanes } from './menu.js';
import { createPage, createShared, viewName } from './page.js';
import { createPanes } from './panes.js';
import { createHouseRadio } from './radio.js';
import { createStories } from './stories.js';

/** The record of the game in the database. */
const RECORD = { key: 'game', version: 1 };
/** Every so many seconds time goes on by itself, while no story is loaded (docs/VIEWS.md part 5.1). */
const PULSE = 15;
/** ms for which it is said that another engine draws than the one that was chosen. */
const FELL = 10000;

const root = document.querySelector('#root');
const settings = createSettings();
const isPane = settings.get('pane') !== undefined && window.parent !== window && Boolean(window.parent.__ttg);

if (isPane) openPane();
else openPage();

/** Mounts one view; says so when it cannot be loaded. → the view, or null */
async function mount(id, { link, page, ...own }) {
  try {
    const { draws } = VIEWS[id];
    const engine = () => useEngine(own.settings.get('engine')).catch(() => {}); // whoever waits for it says so
    if (draws) {
      if (draws !== 'asks') engine();
      const fell = () => page.get('engine') !== DEFAULT_ENGINE && showNotice(page, 'engine.fell', FELL);
      onEngineTrouble(fell);
      if (engineTrouble()) fell();
    }
    VIEWS[id].begin?.({ ...own, link });
    const { mount: open } = await VIEWS[id].load();
    return await open({ root, link, page, ...(VIEWS[id].owns && own), ...(draws === 'asks' && { engine }) });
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
  /** Whether one of them has records of its own: the store gives them back once it has built what they are for. */
  const isOwning = ids.some((id) => VIEWS[id].owns);
  const store = createStore({ settings });
  /** From here on what changes is written. */
  const restored = () => store.restore().then(() => store.save());
  let panes = null;

  let core = null;
  let isNew = false;
  let link;
  if (settings.get('link')) link = createRemoteLink(`ws://${location.host}/link`, { by: isAlone ? ids[0] : null });
  else {
    const made = await createGame(store, ids);
    ({ core, isNew } = made);
    link = createLocalLink(core, { by: isAlone ? ids[0] : null });
  }

  /** The page is loaded anew, without that word in its address, or with another one after it. */
  async function renew(word, to = null) {
    await store.save();
    const url = new URL(location.href);
    if (to) url.searchParams.set(word, to);
    else url.searchParams.delete(word);
    // The same address again is not loaded by itself.
    history.replaceState(history.state, '', url);
    location.reload();
  }

  const shared = createShared({
    settings,
    views: ids,
    version: VERSION,
    /** Other views: the page is loaded anew with them. */
    show(views) {
      settings.set('views', views);
      return renew('view');
    },
    /** Another engine for the 3D views: only a page that begins with it has nothing of the other one. */
    async draw(engine) {
      const before = engineFor(page.get('engine'));
      settings.set('engine', engine);
      forgetTrouble();
      if (engine !== before) await renew('engine');
    },
    /** Another body of Gotchii in the pixel 3D, `body`, or how fine it is, `detail` (gotchii/model.js): he is made anew. */
    model(key, value) {
      settings.set(key, value);
      return renew(key);
    },
    /** By its address where the tab keeps nothing: else it would fail for ever. */
    again: () => renew('engine', isTroubleKept() ? settings.asked('engine') : DEFAULT_ENGINE),
    restart: () => link.control('reset', 'scene'),
    stories: createStories({ stories, link }),
    condition: createCondition(link),
    isActive: (pane) => pane === null || panes?.active === pane,
    next: () => panes?.select((panes.active + 1) % ids.length),
    width: () => innerWidth,
  });
  const page = createPage({ shared, view: ids[0] });
  const updates = createEvents();
  /** For the view that has settings and records of its own, here or in a pane. */
  const own = { settings, store, isNew, updates, updater: createUpdater({ config: CONFIG, settings, store, events: updates, isMidway: () => ttg.views.some((view) => view?.midway) }) };
  const ttg = { link, page, ids, own, views: [], panes: [], select: (n) => panes?.mark(n) };
  window.__ttg = ttg;
  followLang(link, page);
  ttg.radio = createHouseRadio({ link, page, settings, isElsewhere: () => Boolean(VIEWS[ids[panes?.active ?? 0]].owns) });

  if (core) keep(core, store);
  // A view that has a notice of its own shows it.
  updates.on('update', () => ttg.views.some((view) => view?.notices) || showNotice(page));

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
      if (!isOwning) restored();
      const view = await mount(ids[0], { link, page, ...own });
      if (view) ttg.views = [view];
      return void restored();
    }
    if (!isOwning) restored();
    paper(root, page);
    panes = createPanes({ root, views: ids, name: (id) => viewName(page.t(SHARED), id), marked: () => ttg.radio.follow() });
    ttg.panes = panes.windows;
    addEventListener('keydown', nextPane(page));
    await panes.ready;
    ttg.views = panes.windows.map((window) => window.__ttg?.views[0] ?? null);
    restored();
    if (document.hasFocus()) panes.select(0);
  })();
}

/** Where the view from above had things, from when it had a list of its own (src/views/top/grid.js). */
function liesInTop() {
  if (settings.get('fresh')) return {};
  try {
    return liesBefore(JSON.parse(localStorage.getItem(TOP) ?? 'null'), innerWidth >= 768 && innerWidth >= 0.9 * innerHeight ? 'wide' : 'upright');
  } catch {
    return {};
  }
}

/**
 * The game as it was saved; a new one when there is none, or none that can be read. What the
 * address says of it is told to it: the lamp, the bulb, the lamp on the nightstand, the small TV, the radio and its station, the time, the place, and the story when there is none.
 */
async function createGame(store, ids) {
  const options = { world, stories, lang: settings.get('lang'), today: new Date(), before: { gotchii: await store.peek('gotchii', 1), objects: await store.peek('objects', 1), plant: await store.peek('plant', 1), pane: await store.peek('pane', 1), tufts: await store.peek('tufts', 1), lies: liesInTop() } };
  const make = (saved) => {
    try {
      return saved && createCore({ ...options, saved });
    } catch (err) {
      console.warn('[ttg] the saved game is ignored:', err);
      return null;
    }
  };
  const found = make(await store.peek(RECORD.key, RECORD.version));
  // Where the knobs of the radio stood before the volume was a setting and the station the game's: once.
  const knobs = settings.get('radiovolume') === undefined && !settings.get('fresh') ? await store.peek('radio', 2) : null;
  if (Number.isFinite(knobs?.volume)) settings.set('radiovolume', Math.min(1, Math.max(0, knobs.volume)));
  // Of a game from before this record: its story and what was played.
  const core = found ?? make(await store.peek('story', 1)) ?? createCore(options);
  const left = found ? {} : await leftByRoom(store);
  // The lamp on the nightstand, the small TV and the daylight were settings for longer than the others.
  if (!settings.get('fresh')) for (const name of ['nightstand', 'telly', 'daylight']) left[name] = settings.get(name);
  const said = [...(left.said ?? [])];
  for (const [name, thing] of [['lamp', 'Lamp'], ['bulb', 'Bulb'], ['nightstand', 'Nightstand Lamp'], ['daylight', 'Daylight'], ['telly', 'Television'], ['radio', 'Radio']]) {
    const isOn = settings.asked(name) ?? left[name];
    if (isOn !== undefined) said.push(`${thing} is ${isOn ? 'On' : 'Off'}.`);
  }
  const celsius = Number(settings.asked('temperature') ?? (settings.get('fresh') ? NaN : settings.get('temperature')) ?? NaN);
  if (Number.isFinite(celsius)) said.push(`Thermostat has Degrees ${Math.round(Math.min(30, Math.max(10, celsius)))}.`);
  const dial = settings.get('dial');
  const station = (Number.isFinite(dial) ? stationAt(dial) : settings.get('station')) ?? left.station ?? (Number.isFinite(knobs?.dial) ? stationAt(knobs.dial) : undefined);
  if (STATIONS.includes(station)) said.push(`Radio has Station "${station}".`);
  const time = settings.get('clock') ?? left.time;
  if (time && !Number.isNaN(time.getTime())) said.push(timeSaid(time));
  const { numbers, unknown } = conditionAsked(settings.get('condition') ?? []);
  if (unknown.length) console.warn(`[ttg] condition: no "${unknown.join(', ')}"`);
  if (Object.keys(numbers).length) said.push(conditionSaid(numbers));
  // Only the 3D has the music box run by the second.
  if (!ids.includes('3d') && is(core.state(), 'Musicbox is Running')) said.push('Musicbox is not Running.');
  if (said.length) core.control('set', said.join(' '));
  goTo(core, settings.get('scene') ?? left.place);
  // They are the game's now, not settings.
  for (const name of ['lamp', 'bulb', 'nightstand', 'daylight', 'telly', 'temperature']) if (settings.asked(name) === undefined && settings.get(name) !== undefined) settings.set(name, undefined);
  const story = settings.get('story');
  if (story && !core.play.hasStory() && !core.control('open', story).ok) console.warn(`[ttg] story: no story "${story}"`);
  return { core, isNew: !found };
}

/** Toma goes to the place that is called so in the address (`bed`), as he always does: by the sentence. */
function goTo(core, id) {
  if (!id) return;
  const place = core.state().facts.flatMap((fact) => /^(.+) is Place\.$/.exec(fact)?.[1] ?? []).find((name) => name.toLowerCase() === id);
  if (!place) console.warn(`[ttg] scene: no place "${id}"`);
  else if (core.state().here !== place) core.do(`Toma goes to ${place}.`);
}

/** What the room in 3D has of a game that is not saved as one yet: how he is, where, the time, the lights and the radio, by its own records (docs/VIEWS.md part 6.1). */
async function leftByRoom(store) {
  if (settings.get('fresh')) return {};
  const [him, clock, radio, scene] = [await store.peek('gotchii', 1), await store.peek('clock', 1), await store.peek('radio', 2), await store.peek('scene', 1)];
  return {
    said: him?.care ? [howHeIs(him)] : [],
    lamp: settings.get('lamp'),
    bulb: settings.get('bulb'),
    place: scene?.id,
    radio: typeof radio?.on === 'boolean' ? radio.on : undefined,
    station: Number.isFinite(radio?.dial) ? stationAt(radio.dial) : undefined,
    time: clock && Number.isFinite(clock.held ?? clock.ahead) ? new Date(clock.held ?? Date.now() + clock.ahead) : undefined,
  };
}
/** What cannot be read of it is left out: that stays as the text begins. */
function howHeIs({ care = {}, wet, flipped }) {
  const numbers = Object.entries({ Hunger: care.hunger, Dirt: care.dirt, Tangle: care.tangle, Fatigue: care.fatigue, Wetness: wet }).filter(([, value]) => value >= 0 && value <= 1);
  return [...numbers.map(([what, value]) => `Gotchii has ${what} ${Math.round(value * 100) / 100}.`), `Gotchii is ${flipped === true ? '' : 'not '}Inside Out.`].join(' ');
}

/** Saves the game after every turn that changed something, and lets time go on. */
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
  core.on(({ ok }) => {
    if (!ok) return;
    isOld = true;
    store.save();
  });

  if (settings.get('paused')) return;
  let last = performance.now();
  /** The seconds that the page was in sight since the last pulse. */
  let seen = 0;
  let wasHidden = document.hidden;
  function count() {
    const now = performance.now();
    if (!wasHidden) seen += (now - last) / 1000;
    last = now;
    wasHidden = document.hidden;
  }
  function pulse() {
    count();
    if (document.hidden) return;
    const seconds = Math.min(seen, 2 * PULSE);
    seen = 0;
    if (!core.play.hasStory()) core.control('pulse', seconds);
  }
  setInterval(pulse, PULSE * 1000);
  // In sight again: the clock is right at once.
  document.addEventListener('visibilitychange', pulse);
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

/** ms: it goes away after so long. */
function showNotice(page, key = 'update.notice', ms = 0) {
  document.querySelector(`[data-key="${key}"]`)?.remove();
  const notice = document.createElement('div');
  notice.dataset.key = key;
  notice.setAttribute('role', 'status');
  notice.dataset.ui = key === 'update.notice' ? 'update' : 'notice';
  notice.style.cssText = `position: fixed; z-index: 10; left: 50%; top: ${ms ? 72 : 12}px; translate: -50% 0; box-sizing: border-box; width: max-content; max-width: calc(100vw - 24px); pointer-events: none; font: 13px/1.4 ui-monospace, 'SF Mono', Menlo, Consolas, monospace; padding: 8px 14px; color: #120f16; background: #f3ece6;`;
  notice.textContent = page.t(SHARED)(key);
  document.body.append(notice);
  if (ms) setTimeout(() => notice.remove(), ms);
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
  above.own.updater.watch(window);
  addEventListener('keydown', nextPane(page), true);
  ttg.ready = mount(id, { link, page, ...above.own }).then((view) => void (view && (ttg.views = [view])));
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

// A browser plays nothing before a gesture, in whatever pane; a phone may stop it at any time. (Lifting a finger is one, putting it down is not.)
for (const type of ['pointerdown', 'pointerup', 'keydown']) addEventListener(type, () => (isPane ? window.parent : window).__ttg?.radio.follow(), { capture: true, passive: true });
addEventListener('pointerdown', ({ pointerType }) => window.__ttg?.page.shared.pointer(pointerType), true);
