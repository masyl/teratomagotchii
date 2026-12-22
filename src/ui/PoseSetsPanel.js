import './poseSets.css';
import { h, nextId, section } from './dom.js';
import { onPanelReset, rememberSet, rememberedSet } from './panelState.js';
import { poseLabel } from './labels.js';
import { thumbImage } from './thumbs.js';
import { isTyping } from './EmotesPanel.js';
import { isRuntimePose } from '../poses/index.js';
import { packOf } from '../poses/sets.js';

/** Grid columns: as many cells of MIN_CELL px as the panel's width holds, within these. */
const MIN_COLS = 4;
const MAX_COLS = 8;
const MIN_CELL = 72;
/** Grid rows per page: as many as the panel's height holds, within these. */
const MIN_ROWS = 2;
const MAX_ROWS = 4;
/** Row height (a pose button with a two-line label) and the grid's gap, CSS px (poseSets.css). */
const ROW = 101;
const GAP = 8;
/** Room kept under the poses for the next section's heading, CSS px. */
const RESERVE = 112;
/** The pager's height and the gap above it, CSS px: counted while it is hidden. */
const PAGER = 44;
/** Page dots up to this many pages; beyond, the "2 / 12" count alone. */
const MAX_DOTS = 8;
/** A touch swipe across the grid: at least this far (px), mostly sideways, within SWIPE_TIME ms. */
const SWIPE_MIN = 40;
const SWIPE_TIME = 700;

const ARROW = (d) =>
  `<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/**
 * The "Poses" panel section: one tab per pose set (app.poseSets, with its count) and the active
 * set's poses a page at a time. The page holds as many rows of four (or more, on a wide panel) as
 * the panel's height allows (2–4); a pager (‹ ›, dots, "2 / 5", a swipe on touch) turns pages, and
 * each set remembers its page. A pose chosen anywhere else (keys, code, the editor) brings its set
 * and page into view. Keys: 1–9 pick on the visible page, ← → cycle through the active set across
 * its pages, [ ] turn pages (PageUp / PageDown too while the focus is in the section). A pose with
 * a `motion` (an emote id) chosen here plays that emote once it has settled; choosing it again
 * replays it.
 */
export function poseSetsSection(app) {
  const panelId = nextId('set-panel');
  const tablist = h('div', { class: 'bb-set-tabs', role: 'tablist', 'aria-label': 'Pose sets' });
  const grid = h('div', { class: 'bb-poses' });
  const tabpanel = h('div', { class: 'bb-set-panel', id: panelId, role: 'tabpanel' }, grid);
  const turnButton = (step, label, keys, d) =>
    h('button', {
      type: 'button',
      class: 'bb-page-btn',
      'aria-label': label,
      'aria-keyshortcuts': keys,
      title: `${label} (${keys.split(' ')[0]})`,
      html: ARROW(d),
      onclick: () => turn(step),
    });
  const prev = turnButton(-1, 'Previous page', '[ PageUp', 'M7.5 2.5 4 6l3.5 3.5');
  const next = turnButton(1, 'Next page', '] PageDown', 'M4.5 2.5 8 6 4.5 9.5');
  const dots = h('span', { class: 'bb-page-dots', 'aria-hidden': 'true' });
  const counter = h('span', { class: 'bb-page-count', 'aria-hidden': 'true' });
  const status = h('span', { class: 'bb-sr', 'aria-live': 'polite' });
  const pager = h('div', { class: 'bb-pager', role: 'group', 'aria-label': 'Pages' }, prev, h('span', { class: 'bb-page-info' }, dots, counter, status), next);
  const el = section('Poses', { hint: '1–9 · ← → · [ ]', className: 'bb-sets' }, tablist, tabpanel, pager);

  let sets = app.poseSets;
  /** The tab shown: the one this viewer left (panelState.js), else the first. */
  let activeId = sets.find((s) => s.id === rememberedSet())?.id ?? sets[0]?.id ?? null;
  /** Page shown per set id. */
  const pages = new Map();
  let cols = MIN_COLS;
  let rows = 3;
  /** Tab per set id; pose button per pose id ({ pose, el, key, k }), kept while their pose lives. */
  const tabs = new Map();
  const cells = new Map();
  /** The pose id the panel last followed: an editor edit of the same pose changes nothing. */
  let shownId = app.settings.pose;
  /** The pose id last brought into view (a set holds it); a shown pose added later is revealed then. */
  let revealedId = null;
  /** Bumped by every pose change: a motion waiting for its pose to settle checks it is still current. */
  let motionToken = 0;

  const active = () => sets.find((s) => s.id === activeId) ?? sets[0] ?? null;
  const pageSize = () => rows * cols;
  const pageCount = (set) => Math.max(1, Math.ceil(set.poses.length / pageSize()));
  const pageOf = (set) => clamp(pages.get(set.id) ?? 0, 0, pageCount(set) - 1);
  const visible = (set) => set.poses.slice(pageOf(set) * pageSize(), (pageOf(set) + 1) * pageSize());

  /** Show `pose`, then play its motion once it has settled, unless something else came first. */
  const choose = (pose) => {
    const settled = app.setPose(pose.id);
    const token = ++motionToken;
    if (!pose.motion) return;
    settled.then(() => {
      if (token !== motionToken || app.settings.pose !== pose.id || app.settings.ragdoll) return;
      if (app.emotes.some((e) => e.id === pose.motion)) app.playEmote(pose.motion);
    });
  };

  /** The button of `pose`, its number key set for slot `i` of the page (1–9, none beyond). */
  const cell = (pose, i) => {
    let c = cells.get(pose.id);
    if (!c || c.pose !== pose) {
      const key = h('span', { class: 'bb-key', 'aria-hidden': 'true' });
      const button = h(
        'button',
        { type: 'button', class: 'bb-pose', dataset: { pose: pose.id }, 'aria-pressed': 'false', onclick: () => choose(pose) },
        key,
        thumbImage('poses', pose, { file: !isRuntimePose(pose.id) }),
        h('span', { class: 'bb-pose-label' }, poseLabel(pose)),
      );
      c = { pose, el: button, key, k: null };
      cells.set(pose.id, c);
    }
    const k = i < 9 ? String(i + 1) : '';
    if (c.k !== k) {
      c.k = k;
      c.key.textContent = k;
      c.key.hidden = !k;
      if (k) c.el.setAttribute('aria-keyshortcuts', k);
      else c.el.removeAttribute('aria-keyshortcuts');
      c.el.title = k ? `${poseLabel(pose)} (${k})` : poseLabel(pose);
    }
    return c.el;
  };

  const syncPressed = () => {
    for (const button of grid.children) {
      const pressed = String(button.dataset.pose === app.settings.pose);
      if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed);
    }
  };

  const syncTabs = () => {
    const id = active()?.id;
    for (const [setId, tab] of tabs) {
      tab.setAttribute('aria-selected', String(setId === id));
      tab.tabIndex = setId === id ? 0 : -1;
    }
    if (tabs.has(id)) scrollTabIntoView(tabs.get(id));
    syncOverflow();
  };

  /** On a phone the tabs are one row that scrolls sideways: keep the active one in it (never the panel). */
  const scrollTabIntoView = (tab) => {
    if (tablist.scrollWidth <= tablist.clientWidth) return;
    const strip = tablist.getBoundingClientRect();
    const box = tab.getBoundingClientRect();
    const margin = 48; // clear of the edge's fade
    if (box.left < strip.left + margin) tablist.scrollLeft -= strip.left + margin - box.left;
    else if (box.right > strip.right - margin) tablist.scrollLeft += box.right - (strip.right - margin);
  };

  /**
   * Mark the side(s) the sideways row of tabs goes on past (data-overflow: start, end or both), so
   * that edge fades out (poseSets.css) and the row reads as one that scrolls, whatever the widths.
   */
  const syncOverflow = () => {
    const max = tablist.scrollWidth - tablist.clientWidth;
    const start = max > 1 && tablist.scrollLeft > 1;
    const end = max > 1 && tablist.scrollLeft < max - 1;
    const side = start && end ? 'both' : start ? 'start' : end ? 'end' : '';
    if ((tablist.dataset.overflow ?? '') === side) return;
    if (side) tablist.dataset.overflow = side;
    else delete tablist.dataset.overflow;
  };

  /** One tab per set, its count kept current; tabs of sets that are gone are dropped. */
  const renderTabs = () => {
    for (const id of tabs.keys()) if (!sets.some((s) => s.id === id)) tabs.delete(id);
    const list = sets.map((set) => {
      let tab = tabs.get(set.id);
      if (!tab) {
        tab = h(
          'button',
          { type: 'button', role: 'tab', id: nextId('set-tab'), class: 'bb-set-tab', 'aria-controls': panelId, dataset: { set: set.id }, onclick: () => show(set.id) },
          h('span', { class: 'bb-set-name' }, set.label),
          ' ',
          h('span', { class: 'bb-set-count' }),
          h('span', { class: 'bb-sr' }),
        );
        tabs.set(set.id, tab);
      }
      const n = set.poses.length;
      tab.querySelector('.bb-set-count').textContent = String(n);
      tab.querySelector('.bb-sr').textContent = n === 1 ? ' pose' : ' poses';
      tab.title = set.description ?? set.label;
      return tab;
    });
    if (list.length !== tablist.children.length || list.some((tab, i) => tablist.children[i] !== tab)) tablist.replaceChildren(...list);
    syncTabs();
  };

  /** Slide the new page in from the side it comes from (not with reduced motion). */
  const slide = (direction) => {
    if (!direction || app.settings.animate === false || reduceMotion.matches || !grid.animate) return;
    grid.animate([{ transform: `translateX(${direction * 14}px)`, opacity: 0.3 }, { transform: 'none', opacity: 1 }], {
      duration: 170,
      easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)',
    });
  };

  /** Draw the active set's page: its buttons, the pager, the pressed pose. Focus in the grid stays in it. */
  const render = ({ direction = 0 } = {}) => {
    const set = active();
    const focused = grid.contains(document.activeElement) ? document.activeElement : null;
    const shown = set ? visible(set).map(cell) : [];
    if (shown.length !== grid.children.length || shown.some((b, i) => grid.children[i] !== b)) grid.replaceChildren(...shown);
    if (!set) {
      pager.hidden = true;
      return;
    }
    const count = pageCount(set);
    const page = pageOf(set);
    pages.set(set.id, page);
    grid.style.setProperty('--bb-cols', String(cols));
    // A set over several pages keeps one height on all of them (its last page may be short).
    grid.style.minHeight = count > 1 ? `${rows * ROW + (rows - 1) * GAP}px` : '';
    tabpanel.setAttribute('aria-labelledby', tabs.get(set.id)?.id ?? '');
    pager.hidden = count < 2;
    prev.setAttribute('aria-disabled', String(page === 0));
    next.setAttribute('aria-disabled', String(page === count - 1));
    counter.textContent = `${page + 1} / ${count}`;
    const said = count > 1 ? `${set.label}, page ${page + 1} of ${count}` : '';
    if (status.textContent !== said) status.textContent = said;
    renderDots(count, page);
    syncPressed();
    if (focused && !grid.contains(focused)) (grid.querySelector('[aria-pressed="true"]') ?? grid.firstElementChild)?.focus();
    slide(direction);
  };

  const renderDots = (count, page) => {
    dots.hidden = count < 2 || count > MAX_DOTS;
    if (dots.hidden) return;
    if (dots.children.length !== count) {
      dots.replaceChildren(
        ...Array.from({ length: count }, (_, i) => h('button', { type: 'button', class: 'bb-page-dot', tabindex: '-1', dataset: { page: String(i) } })),
      );
    }
    [...dots.children].forEach((dot, i) => dot.classList.toggle('bb-page-dot--on', i === page));
  };

  /** Make set `id` the active tab and draw its remembered page. */
  const show = (id, options) => {
    activeId = id;
    rememberSet(id);
    syncTabs();
    render(options);
  };

  /** Turn the active set's page by `step` (no wrap). */
  const turn = (step) => {
    const set = active();
    if (!set) return;
    const page = pageOf(set) + step;
    if (page < 0 || page >= pageCount(set)) return;
    pages.set(set.id, page);
    render({ direction: Math.sign(step) });
  };

  /** Bring `pose` into view: in the active set if it is there, else its pack's set (or any). */
  const reveal = (pose) => {
    const has = (s) => s?.poses.some((p) => p.id === pose.id);
    const current = active();
    const set = [current, sets.find((s) => s.id === packOf(pose)), ...sets].find(has);
    if (!set) return;
    revealedId = pose.id;
    const page = Math.floor(set.poses.findIndex((p) => p.id === pose.id) / pageSize());
    const direction = set === current ? Math.sign(page - pageOf(set)) : 0;
    pages.set(set.id, page);
    show(set.id, { direction });
  };

  /**
   * Page size from the panel: columns from its width, rows from the height left once the header,
   * the tabs, the pager and RESERVE are counted. Pages are re-cut so each starts where it did (the
   * active set keeps the shown pose in view). True if the size changed.
   */
  const measure = () => {
    const panel = el.closest('#panel');
    const width = tabpanel.clientWidth;
    if (!panel || !width || !panel.clientHeight) return false; // hidden: keep the last size
    const nextCols = clamp(Math.floor((width + GAP) / (MIN_CELL + GAP)), MIN_COLS, MAX_COLS);
    const chrome = el.offsetHeight - tabpanel.offsetHeight + (pager.hidden ? PAGER : 0);
    const room = panel.clientHeight - el.offsetTop - chrome - RESERVE;
    const nextRows = clamp(Math.floor((room + GAP) / (ROW + GAP)), MIN_ROWS, MAX_ROWS);
    if (nextCols === cols && nextRows === rows) return false;
    const before = pageSize();
    const set = active();
    const at = set ? set.poses.findIndex((p) => p.id === app.settings.pose) : -1;
    const inView = at >= 0 && Math.floor(at / before) === pageOf(set);
    cols = nextCols;
    rows = nextRows;
    for (const [id, page] of pages) pages.set(id, Math.floor((page * before) / pageSize()));
    if (inView) pages.set(set.id, Math.floor(at / pageSize()));
    return true;
  };

  // ── input ──

  tablist.addEventListener('keydown', (event) => {
    const list = [...tablist.children];
    const at = list.indexOf(event.target.closest?.('[role="tab"]'));
    if (at < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: list.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault(); // also keeps the arrows from cycling poses
    const tab = list[(to + list.length) % list.length];
    tab.focus();
    show(tab.dataset.set);
  });
  tablist.addEventListener('scroll', syncOverflow, { passive: true });

  dots.addEventListener('click', (event) => {
    const dot = event.target.closest?.('[data-page]');
    const set = active();
    if (!dot || !set) return;
    const page = Number(dot.dataset.page);
    const direction = Math.sign(page - pageOf(set));
    pages.set(set.id, page);
    render({ direction });
  });

  // A sideways swipe on the grid turns the page; the click its release may make does not choose a
  // pose (the next press clears that).
  let swipe = null;
  let swipedAt = -Infinity;
  grid.addEventListener('pointerdown', (event) => {
    swipedAt = -Infinity;
    swipe = event.pointerType === 'touch' && event.isPrimary ? { id: event.pointerId, x: event.clientX, y: event.clientY, t: event.timeStamp } : null;
  });
  grid.addEventListener('pointerup', (event) => {
    if (!swipe || event.pointerId !== swipe.id) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    const quick = event.timeStamp - swipe.t < SWIPE_TIME;
    swipe = null;
    if (!quick || Math.abs(dx) < SWIPE_MIN || Math.abs(dx) < 1.5 * Math.abs(dy)) return;
    swipedAt = performance.now();
    turn(dx < 0 ? 1 : -1);
  });
  grid.addEventListener('pointercancel', () => (swipe = null));
  grid.addEventListener(
    'click',
    (event) => {
      if (performance.now() - swipedAt > 400) return;
      event.preventDefault();
      event.stopPropagation();
    },
    true,
  );

  // Keys, ignored while a control that takes typing has focus (EmotesPanel's isTyping); the arrows
  // stay with a focused slider, radio or tab, which they move. Held, a pick happens once and a page
  // key keeps turning (a held PageDown never scrolls the panel away from the poses).
  window.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target;
    if (isTyping(target)) return;
    const set = active();
    if (!set) return;
    const { key } = event;
    const follow = grid.contains(document.activeElement);
    let pose = null;
    if (/^[1-9]$/.test(key)) pose = visible(set)[Number(key) - 1];
    else if (key === 'ArrowRight' || key === 'ArrowLeft') {
      if (target instanceof Element && target.closest('input[type=range], input[type=radio], [role=tab]')) return;
      const n = set.poses.length;
      const i = set.poses.findIndex((p) => p.id === app.settings.pose);
      const step = key === 'ArrowRight' ? 1 : -1;
      pose = set.poses[i < 0 ? (step > 0 ? 0 : n - 1) : (i + step + n) % n];
    } else {
      const bracket = key === '[' || event.code === 'BracketLeft' ? -1 : key === ']' || event.code === 'BracketRight' ? 1 : 0;
      const pageKey = key === 'PageUp' ? -1 : key === 'PageDown' ? 1 : 0;
      const step = bracket || (pageKey && target instanceof Node && el.contains(target) ? pageKey : 0);
      if (!step) return;
      event.preventDefault();
      turn(step);
      return;
    }
    if (!pose || event.repeat) return;
    event.preventDefault();
    choose(pose);
    if (follow) cells.get(pose.id)?.el.focus();
  });

  // ── live state ──

  app.on('pose', (pose) => {
    if (pose.id !== shownId) {
      shownId = pose.id;
      motionToken++;
      reveal(pose);
    }
    syncPressed();
  });

  app.on('poses', ({ sets: next }) => {
    sets = next;
    const live = new Set(app.poses.map((p) => p.id));
    for (const id of cells.keys()) if (!live.has(id)) cells.delete(id);
    renderTabs();
    // getPose falls back to the pointer for an id it does not know (yet).
    const shown = app.getPose(app.settings.pose);
    if (!sets.some((s) => s.id === activeId)) {
      activeId = sets[0]?.id ?? null;
      reveal(shown);
    } else if (shown.id === app.settings.pose && shown.id !== revealedId) {
      // Shown before it was added (a Mine pose in the URL, added at startup): into view now.
      reveal(shown);
    }
    show(active()?.id ?? null);
  });

  // The page size follows the panel (window size, fonts, the panel shown again); drawn next frame,
  // outside the observer's callback.
  let pending = 0;
  const remeasure = () => {
    if (pending) return;
    pending = requestAnimationFrame(() => {
      pending = 0;
      syncOverflow();
      if (measure()) render();
    });
  };
  const observer = new ResizeObserver(remeasure);
  observer.observe(el);
  const panelEl = document.getElementById('panel');
  if (panelEl) observer.observe(panelEl);

  renderTabs();
  reveal(app.getPose(app.settings.pose));
  if (!grid.children.length) show(activeId);
  // Reset: the first set's tab, the pose shown brought into view there (or in its own set).
  onPanelReset(() => {
    activeId = sets[0]?.id ?? null;
    reveal(app.getPose(app.settings.pose));
  });

  return {
    el,
    /** The active set's id, its page (0-based) and the page size: for tests and other panels. */
    get state() {
      const set = active();
      return { set: set?.id ?? null, page: set ? pageOf(set) : 0, pages: set ? pageCount(set) : 0, rows, cols, size: pageSize() };
    },
    show,
    turn,
  };
}
