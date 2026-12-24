import { is } from '../game/read.js';
import { clamp } from '../util/math.js';

/** Stub sound: which ambiences are on, the radio, whether there are effects and footsteps, and how loud, kept, stored and announced; nothing is heard. */
const AMBIENCES = ['rain', 'storm', 'birds', 'tv', 'fan'];
const STATIONS = ['jazz', 'rock', 'bossa', 'funk', 'lofi'];

export function createSound({ settings, events, link }) {
  const stored = settings.get('sound');
  const volume = Number(settings.get('volume'));
  const announce = () => events.emit('sound', { active: [...sound.active], effects: sound.effects, footsteps: footsteps.on, volume: sound.volume });
  const tell = () => events.emit('radio', radio.state());
  const placeOf = (id) => (STATIONS.indexOf(id) + 0.5) / STATIONS.length;
  const radio = {
    stations: STATIONS,
    on: is(link.state, 'Radio is On'),
    dial: settings.get('dial') ?? placeOf(STATIONS.includes(settings.get('station')) ? settings.get('station') : STATIONS[0]),
    volume: settings.get('radiovolume') ?? 0.6,
    get station() {
      return STATIONS[Math.min(STATIONS.length - 1, Math.floor(radio.dial * STATIONS.length))];
    },
    get clear() {
      return Math.abs(radio.dial - placeOf(radio.station)) < 0.05 ? 1 : 0;
    },
    placeOf,
    setDial(at) {
      if (!Number.isFinite(at) || clamp(at) === radio.dial) return;
      radio.dial = clamp(at);
      tell();
    },
    setVolume(v) {
      if (!Number.isFinite(v) || clamp(v) === radio.volume) return;
      radio.volume = clamp(v);
      tell();
    },
    set(on) {
      if (radio.on === !!on) return;
      radio.on = !!on;
      tell();
    },
    toggle: () => radio.set(!radio.on),
    tune(id) {
      if (STATIONS.includes(id)) radio.setDial(placeOf(id));
    },
    next: () => radio.tune(STATIONS[(STATIONS.indexOf(radio.station) + 1) % STATIONS.length]),
    reset() {
      radio.set(false);
      radio.tune(STATIONS[0]);
      radio.setVolume(0.6);
    },
    state: () => ({ on: radio.on, station: radio.station, dial: radio.dial, volume: radio.volume }),
  };
  const footsteps = {
    on: !!settings.get('footsteps'),
    set(on) {
      if (footsteps.on === !!on) return;
      footsteps.on = !!on;
      settings.set('footsteps', footsteps.on);
      announce();
    },
    toggle: () => footsteps.set(!footsteps.on),
    walk: () => null,
  };
  const sound = {
    radio,
    footsteps,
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
      radio.reset();
      for (const id of [...sound.active]) sound.set(id, false);
      sound.setEffects(settings.defaultOf('effects'));
      footsteps.set(settings.defaultOf('footsteps'));
      sound.setVolume(settings.defaultOf('volume'));
    },
    setMuted() {},
    state: () => ({ context: 'none', active: [...sound.active], effects: sound.effects, footsteps: footsteps.on, volume: sound.volume, level: 0 }),
    update() {},
  };
  return sound;
}
