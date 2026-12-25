import { clamp } from '../util/math.js';
import { AMBIENCES } from './ambiences.js';
import { EFFECTS } from './effects.js';
import { createEngine } from './engine.js';
import { createFoley } from './foley.js';
import { createFootsteps } from './footsteps.js';
import { createRadio } from './radio/index.js';

/**
 * The sound (ARCHITECTURE §11): which ambiences are on, the radio, whether what the hands do is heard, whether
 * somebody walks around the house, and how loud, kept, stored and announced. The engine makes it all heard; it is only started once the player
 * has touched the page, because browsers refuse sound before that.
 */
const IDS = AMBIENCES.map(({ id }) => id);

/** pointerup too: a finger's pointerdown does not count as a gesture for the browser, lifting it does. */
const GESTURES = ['pointerdown', 'pointerup', 'keydown'];

/** How many names `played` keeps. */
const KEPT = 64;

export function createSound(game) {
  const { settings, events } = game;
  const stored = settings.get('sound');
  const volume = Number(settings.get('volume'));
  const engine = createEngine();
  /** Whether the page is silent, or another pane of it is the one in use. */
  let isMuted = false;
  /** Whether the room is as it was saved. What is put back in a hand until then is not taken now, and not heard. */
  let isBegun = false;

  /** Make what is heard follow what is on; before the first gesture, do nothing. */
  const allowed = () => engine.state !== 'none' || navigator.userActivation?.hasBeenActive !== false;
  const apply = () => {
    const wanted = [...AMBIENCES.filter(({ id }) => sound.isOn(id)), ...sound.radio.playing(), ...sound.footsteps.playing()];
    if (allowed() && (wanted.length || engine.state !== 'none')) engine.play(wanted);
  };
  const changed = (key, value) => {
    settings.set(key, value);
    apply();
    events.emit('sound', { active: [...sound.active], effects: sound.effects, footsteps: sound.footsteps.on, volume: sound.volume });
  };

  const sound = {
    ambiences: IDS,
    active: IDS.filter((id) => Array.isArray(stored) && stored.includes(id)),
    effects: !!settings.get('effects'),
    volume: Number.isFinite(volume) ? clamp(volume) : 0.6,
    isOn: (id) => sound.active.includes(id),
    set(id, on) {
      if (!IDS.includes(id) || sound.isOn(id) === !!on) return;
      sound.active = IDS.filter((other) => (other === id ? on : sound.isOn(other)));
      changed('sound', sound.active);
    },
    toggle: (id) => sound.set(id, !sound.isOn(id)),
    setEffects(on) {
      if (sound.effects === !!on) return;
      sound.effects = !!on;
      engine.setEffects(sound.effects);
      changed('effects', sound.effects);
    },
    setVolume(v) {
      if (!Number.isFinite(v) || clamp(v) === sound.volume) return;
      sound.volume = clamp(v);
      if (!isMuted) engine.setVolume(sound.volume);
      changed('volume', sound.volume);
    },
    /** The saved game is shown: from now on what the hands do is heard. */
    begin: () => void (isBegun = true),
    /** Nothing is heard for a while; the volume stays what it is. */
    setMuted(on) {
      if (isMuted === !!on) return;
      isMuted = !!on;
      engine.setVolume(isMuted ? 0 : sound.volume);
    },
    /** The radio on the desk (radio/index.js). */
    radio: createRadio(game, () => apply()),
    /** Somebody who walks around the house every few minutes (footsteps.js). */
    footsteps: createFootsteps(settings, { allowed, apply: () => apply(), changed: () => changed('footsteps', sound.footsteps.on), atDoor: () => !!game.scenes?.current?.def.doorstep, begun: (walk) => events.emit('footsteps', { walk }) }),
    /** Everything that sounds as at the start: no ambience, the radio off, the effects and the footsteps on, the default volume. */
    reset() {
      sound.radio.reset();
      for (const id of [...sound.active]) sound.set(id, false);
      sound.setEffects(settings.defaultOf('effects'));
      sound.footsteps.set(settings.defaultOf('footsteps'));
      sound.setVolume(settings.defaultOf('volume'));
    },
    state: () => ({ context: engine.state, active: [...sound.active], effects: sound.effects, footsteps: sound.footsteps.on, volume: sound.volume, level: engine.level() }),
    /** For the checks: the largest sample of the master output now. */
    peak: () => engine.peak(),
    /** For the checks: the names of the latest effects that were heard, the newest last. */
    played: [],
    /** For the checks: the latest thunders, the newest last: when their lightning was, and when they come, on the audio clock. */
    thunders: [],
    /** Nothing to do per frame: the sound runs on the audio clock. */
    update() {},
  };

  /** An effect by its name; one that has none is silent. No two alike: pitch and level vary a little. */
  function play(name, params) {
    const recipe = EFFECTS[name];
    if (!recipe || !isBegun || !sound.effects || !allowed()) return;
    const vary = { build: recipe.build, gain: recipe.gain * (0.86 + 0.14 * Math.random()) };
    engine.effect(vary, { strength: 1, pitch: 0.94 + 0.13 * Math.random(), ...params }, () => {
      sound.played.push(name);
      if (sound.played.length > KEPT) sound.played.shift();
    });
  }

  // A lightning at the window: its thunder, while the storm is heard.
  events.on('lightning', ({ near, after }) => {
    const when = engine.cue('storm', 'thunder', after, { near });
    if (when && sound.thunders.push(when) > KEPT) sound.thunders.shift();
  });

  engine.setVolume(sound.volume);
  engine.setEffects(sound.effects);
  createFoley(game, play);
  const onGesture = () => {
    if (sound.active.length || sound.radio.on || sound.footsteps.walking) apply();
    // For the footsteps too, minutes ahead: some browsers let a context start only in a gesture.
    if ((sound.effects || (sound.footsteps.on && engine.state === 'none')) && allowed()) engine.wake();
    sound.footsteps.start();
  };
  // Capture: the HUD keeps some presses from going further. These stay for the whole session, since
  // a phone can suspend the context at any time (a call, the lock screen).
  for (const type of GESTURES) addEventListener(type, onGesture, { capture: true, passive: true });
  return sound;
}
