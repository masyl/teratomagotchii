import { clamp } from '../util/math.js';

/** Stub sound: which ambiences are on, whether there are effects and how loud, kept, stored and announced; nothing is heard. */
const AMBIENCES = ['rain', 'storm', 'birds', 'tv', 'fan'];

export function createSound({ settings, events }) {
  const stored = settings.get('sound');
  const volume = Number(settings.get('volume'));
  const announce = () => events.emit('sound', { active: [...sound.active], effects: sound.effects, volume: sound.volume });
  const sound = {
    ambiences: AMBIENCES,
    active: AMBIENCES.filter((id) => Array.isArray(stored) && stored.includes(id)),
    effects: !!settings.get('effects'),
    volume: Number.isFinite(volume) ? clamp(volume) : 0.6,
    isOn: (id) => sound.active.includes(id),
    set(id, on) {
      if (!AMBIENCES.includes(id) || sound.isOn(id) === !!on) return;
      sound.active = AMBIENCES.filter((other) => (other === id ? on : sound.isOn(other)));
      settings.set('sound', sound.active);
      announce();
    },
    toggle: (id) => sound.set(id, !sound.isOn(id)),
    setEffects(on) {
      if (sound.effects === !!on) return;
      sound.effects = !!on;
      settings.set('effects', sound.effects);
      announce();
    },
    setVolume(v) {
      if (!Number.isFinite(v) || clamp(v) === sound.volume) return;
      sound.volume = clamp(v);
      settings.set('volume', sound.volume);
      announce();
    },
    reset() {
      for (const id of [...sound.active]) sound.set(id, false);
      sound.setEffects(settings.defaultOf('effects'));
      sound.setVolume(settings.defaultOf('volume'));
    },
    state: () => ({ context: 'none', active: [...sound.active], effects: sound.effects, volume: sound.volume, level: 0 }),
    update() {},
  };
  return sound;
}
