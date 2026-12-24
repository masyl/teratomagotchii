/**
 * Auto-update (ARCHITECTURE §4): an open game asks the site which version is released, and when it is not
 * the one that runs, saves the game, says so and reloads. Only a build does this, never the dev server.
 */

/** The version this tab last reloaded for: never twice for the same one, whatever the server sends. */
const TRIED = 'ttg:update';

/** Put there by the build (vite.config.js). */
export const VERSION = typeof __VERSION__ === 'string' ? __VERSION__ : 'dev';

/** The released version, or null when nobody can say (no network, no file, a page in its place). */
async function released(patience) {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}version.json`, { cache: 'no-store', signal: AbortSignal.timeout(patience) });
    const { version } = response.ok ? await response.json() : {};
    return typeof version === 'string' && version ? version : null;
  } catch {
    return null;
  }
}

/** Notes the try. False when it was made before, or cannot be noted: then a reload could go on forever. */
function firstTry(version) {
  try {
    if (sessionStorage.getItem(TRIED) === version) return false;
    sessionStorage.setItem(TRIED, version);
    return true;
  } catch {
    return false;
  }
}

export function createUpdater({ config, settings, store, events }) {
  const { every, notice } = config.update;
  let busy = false;

  const updater = {
    version: VERSION,
    get on() {
      return !!settings.get('autoUpdate');
    },
    set(on) {
      settings.set('autoUpdate', !!on);
      updater.check();
    },
    /** Ask now; reloads the page when another version is released. */
    async check() {
      if (import.meta.env.DEV || busy || !updater.on) return;
      busy = true;
      const version = await released(every);
      if (!version || version === updater.version || !updater.on || !firstTry(version)) {
        busy = false;
        return;
      }
      events.emit('update', { version });
      await new Promise((resolve) => setTimeout(resolve, notice));
      try {
        await store.save();
      } catch (err) {
        console.warn('[ttg] not saved before the update:', err);
      }
      location.reload();
    },
  };

  // From the first moment, not from the first frame: a release that does not start is replaced by the next one.
  setInterval(updater.check, every);
  document.addEventListener('visibilitychange', () => document.hidden || updater.check());
  return updater;
}
