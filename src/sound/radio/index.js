import { radio as setOf } from './set.js';
import { createStation } from './station.js';
import { STYLES } from './styles/index.js';

/**
 * The radio on the desk: whether it is on and which station it is tuned to, which is part of the game's saved state
 * (ARCHITECTURE §4, §11). The stations go on broadcasting while nobody listens. `apply()` makes what is heard follow.
 */
const IDS = STYLES.map(({ id }) => id);
/** A radio is there, or gone, at once, s. */
const FADE = 0.12;
/** How many notes `notes` keeps. */
const KEPT = 6000;

const clock = () => performance.now() / 1000;

export function createRadio({ settings, events, store }, apply) {
  /** By id; each is made when it is first heard, and is another one in every game. */
  const stations = new Map();
  /** What the page's address says, until the player changes it; it is not saved. `saved` is what it stands before. */
  const address = { on: settings.get('radio'), station: IDS.includes(settings.get('station')) ? settings.get('station') : undefined };
  const saved = { on: false, station: IDS[0] };
  let tuning = false;

  const changed = () => {
    apply();
    events.emit('radio', radio.state());
  };
  const station = (id) => {
    if (!stations.has(id)) stations.set(id, createStation(STYLES[IDS.indexOf(id)], Math.random() * 2 ** 32));
    return stations.get(id);
  };

  const radio = {
    /** The ids of the stations along the dial. */
    stations: IDS,
    on: address.on ?? saved.on,
    station: address.station ?? saved.station,
    set(on) {
      if (radio.on === !!on) return;
      radio.on = !!on;
      address.on = undefined;
      tuning = false;
      changed();
    },
    toggle: () => radio.set(!radio.on),
    /** To a station by its id; an unknown one is ignored. */
    tune(id) {
      if (!IDS.includes(id) || radio.station === id) return;
      radio.station = id;
      address.station = undefined;
      tuning = true;
      changed();
    },
    /** One further along the dial, and around. */
    next: () => radio.tune(IDS[(IDS.indexOf(radio.station) + 1) % IDS.length]),
    /** Off, at the first station. */
    reset() {
      radio.set(false);
      radio.tune(IDS[0]);
    },
    state: () => ({ on: radio.on, station: radio.station }),

    /** What the engine plays for it now (engine.js): nothing, or the one station. */
    playing() {
      if (!radio.on) return [];
      const { id, gain } = STYLES[IDS.indexOf(radio.station)];
      const heard = (note) => {
        radio.notes.push({ station: id, ...note });
        if (radio.notes.length > KEPT) radio.notes.splice(0, KEPT / 2);
      };
      return [{ id: `radio ${id}`, gain, fade: FADE, build: setOf(station(id), { clock, tuning, heard }) }];
    },
    /** For the checks, real package only: the latest notes put on the audio clock, the newest last. */
    notes: [],
    /** For the checks, real package only: what a station broadcasts now, { piece, bpm, section, bar }. */
    now: (id = radio.station) => station(id).now(clock()),
  };

  store.register('radio', {
    version: 1,
    save: () => ({ on: address.on === undefined ? radio.on : saved.on, station: address.station === undefined ? radio.station : saved.station }),
    load({ on, station: id }) {
      if (typeof on !== 'boolean' || !IDS.includes(id)) throw new Error(`no such radio: ${on}, ${id}`);
      Object.assign(saved, { on, station: id });
      radio.on = address.on ?? on;
      radio.station = address.station ?? id;
    },
  });
  return radio;
}
