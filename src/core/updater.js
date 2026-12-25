/**
 * Auto-update (ARCHITECTURE §4): an open game asks the site which version is released, and when it is not
 * the one that runs, waits until the hand is at rest, says so, saves the game and reloads. Only a build does this, never the dev server.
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

/** Whether it was made before, or cannot be noted: then a reload could go on forever. */
function wasTried(version) {
  try {
    return sessionStorage.getItem(TRIED) === version;
  } catch {
    return true;
  }
}
/** Notes the try. → whether it could */
function noteTry(version) {
  try {
    sessionStorage.setItem(TRIED, version);
    return true;
  } catch {
    return false;
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** What is pressed, in every window that is watched: a stroke, a drag, a key that is held. Nothing is broken off by a reload. */
function createRest({ rest, midway }, isMidway) {
  /** 'pointer 1', 'key Space'. */
  const pressed = new Set();
  let last = -Infinity;
  const press = (what) => (pressed.add(what), (last = performance.now()));
  const lift = (what) => pressed.delete(what) && (last = performance.now());
  /** Keys whose release goes elsewhere. */
  const liftKeys = () => [...pressed].forEach((what) => what.startsWith('key') && lift(what));
  // Out of sight nobody plays.
  document.addEventListener('visibilitychange', () => document.hidden && (pressed.clear(), (last = -Infinity)));

  return {
    watch(window) {
      const listen = (type, fn) => window.addEventListener(type, fn, { capture: true, passive: true });
      listen('pointerdown', ({ pointerId }) => press(`pointer ${pointerId}`));
      for (const type of ['pointerup', 'pointercancel']) listen(type, ({ pointerId }) => lift(`pointer ${pointerId}`));
      // It was lifted where no window of ours saw it.
      listen('pointermove', ({ pointerId, buttons }) => buttons || lift(`pointer ${pointerId}`));
      // (Caps Lock goes up only when it is pressed again.)
      listen('keydown', ({ code }) => code !== 'CapsLock' && press(`key ${code}`));
      // On a Mac no other key is said to go up while Command is down.
      listen('keyup', ({ code = '' }) => (code.startsWith('Meta') ? liftKeys() : lift(`key ${code}`)));
      // (Not that of a button in it.)
      listen('blur', ({ target }) => target === window && liftKeys());
    },
    /** Resolves once nothing was pressed for a while: what a stroke began has come to its end by then, and is saved. */
    async reached() {
      while (pressed.size || performance.now() - last < (isMidway() ? midway : rest)) await sleep(100);
    },
  };
}

/** isMidway: whether something is half done that a reload would throw away. */
export function createUpdater({ config, settings, store, events, isMidway = () => false }) {
  const { every, notice } = config.update;
  const hands = createRest(config.update, isMidway);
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
    /** A window that is played in: the page, and each pane in it. */
    watch: hands.watch,
    /** Ask now; reloads the page when another version is released, as soon as the hand is at rest. */
    async check() {
      if (import.meta.env.DEV || busy || !updater.on) return;
      busy = true;
      const version = await released(every);
      const isNews = version && version !== updater.version && !wasTried(version);
      if (isNews) await hands.reached();
      if (!isNews || !updater.on || !noteTry(version)) {
        busy = false;
        return;
      }
      events.emit('update', { version });
      await sleep(notice);
      // A stroke that began under the notice comes to its end too.
      await hands.reached();
      try {
        await store.save();
      } catch (err) {
        console.warn('[ttg] not saved before the update:', err);
      }
      location.reload();
    },
  };

  updater.watch(window);
  // From the first moment, not from the first frame: a release that does not start is replaced by the next one.
  setInterval(updater.check, every);
  document.addEventListener('visibilitychange', () => document.hidden || updater.check());
  return updater;
}
