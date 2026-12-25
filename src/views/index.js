import { beginModel } from '../gotchii/model.js';

/**
 * The views of the one game (docs/VIEWS.md part 7), by id. Each is loaded when it is shown.
 *
 * nameKey: its name in shared/strings.js. stub: it only says what it will be; the checks across views leave it out. owns: it has settings and records of
 * its own, so mount() gets { settings, store, updater, updates } too; there is one of it in a page. looks: it shows and does nothing in the game, so no story can be played in it.
 * draws: with an engine (render/engine.js), which the host begins to load beside it. 'asks': mount() gets engine(), and begins it when it knows that this machine can draw.
 * aside: it has a game of its own, which is gone with it: nothing of the saved game is asked for in its menu.
 * begin({ settings, link }): what else is loaded beside its code.
 */
export const VIEWS = {
  told: { load: () => import('./told/index.js'), nameKey: 'view.told' },
  '3d': { load: () => import('./three/index.js'), begin: ({ settings, link }) => beginModel(settings, link.state.body ?? {}), nameKey: 'view.3d', owns: true, draws: true },
  top: { load: () => import('./top/index.js'), nameKey: 'view.top' },
  lcd: { load: () => import('./lcd/index.js'), nameKey: 'view.lcd' },
  real: { load: () => import('./real/index.js'), nameKey: 'view.real', looks: true, draws: 'asks' },
  editor: { load: () => import('./editor/index.js'), nameKey: 'view.editor', looks: true, draws: 'asks' },
  museum: { load: () => import('./museum/index.js'), nameKey: 'view.museum', owns: true, looks: true, draws: true, aside: true },
  zoo: { load: () => import('./zoo/index.js'), nameKey: 'view.zoo', owns: true, looks: true, draws: true, aside: true },
};

export const DEFAULT_VIEWS = ['3d'];

/** The views that can be shown together of those that were asked for, at most so many; the default when none is known. */
export function viewsOf(asked, most = 4) {
  const known = (Array.isArray(asked) ? asked : []).filter((id, i, all) => Object.hasOwn(VIEWS, id) && !(VIEWS[id].owns && all.indexOf(id) < i)).slice(0, most);
  return known.length ? known : [...DEFAULT_VIEWS];
}
