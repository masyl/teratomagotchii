import { clamp } from '../util/math.js';
import { AMBIENCES } from './ambiences.js';
import { createEngine } from './engine.js';

/**
 * The ambient sounds (ARCHITECTURE §11): which are on and how loud, kept, stored and announced. The
 * engine makes them heard; it is only started once the player has touched the page, because browsers
 * refuse sound before that.
 */
const IDS = AMBIENCES.map(({ id }) => id);

/** pointerup too: a finger's pointerdown does not count as a gesture for the browser, lifting it does. */
const GESTURES = ['pointerdown', 'pointerup', 'keydown'];

export function createSound({ settings, events }) {
  const stored = settings.get('sound');
  const volume = Number(settings.get('volume'));
  const engine = createEngine();

  /** Make what is heard follow what is on; before the first gesture, do nothing. */
  const apply = () => {
    if (engine.state !== 'none' || (sound.active.length && navigator.userActivation?.hasBeenActive !== false)) engine.play(sound.active);
  };
  const changed = (key, value) => {
    settings.set(key, value);
    apply();
    events.emit('sound', { active: [...sound.active], volume: sound.volume });
  };

  const sound = {
    ambiences: IDS,
    active: IDS.filter((id) => Array.isArray(stored) && stored.includes(id)),
    volume: Number.isFinite(volume) ? clamp(volume) : 0.6,
    isOn: (id) => sound.active.includes(id),
    set(id, on) {
      if (!IDS.includes(id) || sound.isOn(id) === !!on) return;
      sound.active = IDS.filter((other) => (other === id ? on : sound.isOn(other)));
      changed('sound', sound.active);
    },
    toggle: (id) => sound.set(id, !sound.isOn(id)),
    setVolume(v) {
      if (!Number.isFinite(v) || clamp(v) === sound.volume) return;
      sound.volume = clamp(v);
      engine.setVolume(sound.volume);
      changed('volume', sound.volume);
    },
    /** Everything that sounds as at the start: all off, the default volume. */
    reset() {
      for (const id of [...sound.active]) sound.set(id, false);
      sound.setVolume(settings.defaultOf('volume'));
    },
    state: () => ({ context: engine.state, active: [...sound.active], volume: sound.volume, level: engine.level() }),
    /** For the checks: the largest sample of the master output now. */
    peak: () => engine.peak(),
    /** Nothing to do per frame: the sound runs on the audio clock, also while the game is paused. */
    update() {},
  };

  engine.setVolume(sound.volume);
  // Capture: the HUD keeps some presses from going further. These stay for the whole session, since
  // a phone can suspend the context at any time (a call, the lock screen).
  for (const type of GESTURES) addEventListener(type, () => sound.active.length && apply(), { capture: true, passive: true });
  return sound;
}
