/**
 * The views of the one game (docs/VIEWS.md part 7), by id. Each is loaded when it is shown.
 *
 * nameKey: its name in shared/strings.js. stub: it only says what it will be; the checks across views leave it out. owns: it has settings and records of
 * its own, so mount() gets { settings, store } too. apart: it still plays a game of its own, so it opens alone, never beside another.
 */
export const VIEWS = {
  told: { load: () => import('./told/index.js'), nameKey: 'view.told' },
  '3d': { load: () => import('./three/index.js'), nameKey: 'view.3d', owns: true, apart: true },
  top: { load: () => import('./top/index.js'), nameKey: 'view.top', stub: true },
  lcd: { load: () => import('./lcd/index.js'), nameKey: 'view.lcd', stub: true },
};

export const DEFAULT_VIEWS = ['3d'];

/** The views that can be shown together of those that were asked for, at most so many; the default when none is known. */
export function viewsOf(asked, most = 4) {
  const known = (Array.isArray(asked) ? asked : []).filter((id) => Object.hasOwn(VIEWS, id));
  // One that stands apart is alone when it is first, and is left out behind another.
  const together = VIEWS[known[0]]?.apart ? known.slice(0, 1) : known.filter((id) => !VIEWS[id].apart).slice(0, most);
  return together.length ? together : [...DEFAULT_VIEWS];
}
