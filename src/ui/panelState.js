/**
 * The panel's own state as a viewer left it, in localStorage (a per-viewer convenience): which
 * sections are collapsed and the pose set tab shown. The Reset button forgets it (forgetPanel):
 * every section goes back to its default (open; Edit pose closed) and the first set's tab.
 */
export const PANEL_STORAGE_KEY = 'bb-hands:panel';

let state = read();
const resets = new Set();

function read() {
  try {
    const data = JSON.parse(window.localStorage.getItem(PANEL_STORAGE_KEY) ?? 'null');
    const open = data?.open && typeof data.open === 'object' ? data.open : {};
    return { open: Object.fromEntries(Object.entries(open).filter(([, v]) => typeof v === 'boolean')), set: typeof data?.set === 'string' ? data.set : null };
  } catch {
    return { open: {}, set: null };
  }
}

function write() {
  try {
    window.localStorage.setItem(PANEL_STORAGE_KEY, JSON.stringify({ version: 1, ...state }));
  } catch {
    // Not remembered: this visit keeps it.
  }
}

/** Whether section `key` was left open, or `fallback` when it was never toggled. */
export const sectionOpen = (key, fallback = true) => state.open[key] ?? fallback;

export function rememberSection(key, open) {
  if (state.open[key] === open) return;
  state.open[key] = open;
  write();
}

/** The pose set tab last shown (a set id), or null. */
export const rememberedSet = () => state.set;

export function rememberSet(id) {
  if (state.set === id) return;
  state.set = id;
  write();
}

/** Forget everything, then tell each section and the pose sets to show their defaults. */
export function forgetPanel() {
  state = { open: {}, set: null };
  try {
    window.localStorage.removeItem(PANEL_STORAGE_KEY);
  } catch {
    // Nothing to forget.
  }
  for (const fn of resets) fn();
}

/** fn() runs on forgetPanel(); returns off(). */
export function onPanelReset(fn) {
  resets.add(fn);
  return () => resets.delete(fn);
}

/** A title as a storage key: 'Helping hand' → 'helping-hand'. */
export const sectionKey = (title) =>
  String(title)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/**
 * Make `sectionEl` collapse from its `toggle` button (the heading): closed, everything but its head
 * (.bb-sec-head) is hidden (.bb-sec--closed). Its state is remembered under `key`.
 */
export function collapsible(sectionEl, toggle, key, { open = true } = {}) {
  const show = (on) => {
    sectionEl.classList.toggle('bb-sec--closed', !on);
    toggle.setAttribute('aria-expanded', String(on));
  };
  show(sectionOpen(key, open));
  toggle.addEventListener('click', () => {
    const on = toggle.getAttribute('aria-expanded') !== 'true';
    show(on);
    rememberSection(key, on);
  });
  onPanelReset(() => show(open));
}

/** The same for a <details> section (Edit pose): its open state remembered under `key`. */
export function rememberDetails(details, key, { open = false } = {}) {
  details.open = sectionOpen(key, open);
  details.addEventListener('toggle', () => rememberSection(key, details.open));
  onPanelReset(() => (details.open = open));
}
