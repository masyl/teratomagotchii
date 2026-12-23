/** Which hand the player drives (ARCHITECTURE §7.2): his choice, and what overrides it. */

export const SIDES = ['left', 'right'];
export const MODES = ['left', 'right', 'both'];
const GRAB = 'grab:';

export function createModes({ settings, events }) {
  const stored = settings.get('mode');
  let mode = MODES.includes(stored) ? stored : 'right';
  /** The game's override, and the held thing's, which goes first: { mode, reason } or null. */
  let byGame = null;
  let byGrab = null;

  const modes = {
    get mode() {
      return mode;
    },
    get forced() {
      return byGrab ?? byGame;
    },
    get effective() {
      return modes.forced?.mode ?? mode;
    },
    set(next) {
      if (modes.forced || !MODES.includes(next) || next === mode) return;
      mode = next;
      settings.set('mode', next);
      emit();
    },
    cycle: () => modes.set(MODES[(MODES.indexOf(mode) + 1) % MODES.length]),
    /** null with a 'grab:…' reason releases the held thing's override, null alone the game's. */
    force(next, reason = null) {
      if (next && !MODES.includes(next)) throw new Error(`Unknown mode "${next}"`);
      const value = next ? { mode: next, reason } : null;
      // A thing lets go of its own override only: the other hand may hold one that has its own.
      if (!value && reason?.startsWith(GRAB) && byGrab?.reason !== reason) return;
      const before = modes.forced;
      if (reason?.startsWith(GRAB)) byGrab = value;
      else byGame = value;
      if (modes.forced !== before) emit();
    },
  };
  const emit = () => events.emit('mode', { mode: modes.effective, forced: !!modes.forced, reason: modes.forced?.reason ?? null });
  return modes;
}

export const grabReason = (it) => GRAB + it.id;
