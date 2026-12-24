import { is } from '../../game/read.js';
import { clamp } from '../../util/math.js';
import { glide } from '../voice.js';
import { between, radio as setOf } from './set.js';
import { createStation } from './station.js';
import { STYLES } from './styles/index.js';

/**
 * The radio on the desk: whether it is on, which the game says, where its dial stands and how loud it is set, which is part of the 3D's saved
 * state (ARCHITECTURE §4, §11). The stations go on broadcasting while nobody listens. `apply()` makes what is heard follow.
 */
const IDS = STYLES.map(({ id }) => id);
/** A radio is there, or gone, at once, s. */
const FADE = 0.12;
/** How many notes `notes` keeps. */
const KEPT = 6000;

/** Along the dial, 0..1: a station is clear this near to its place, and gone this far from it; the next one is at 1 / 5. */
const [CLEAR, GONE] = [0.028, 0.075];
/** The volume knob at the start. There the radio is as loud as its styles say. */
const VOLUME = 0.6;
const loudness = (volume) => (volume / VOLUME) ** 1.2;
/** Static, and the whistle beside a station: their gains at most, and its pitch, Hz, at the edge of the clear part and where the station is gone. */
const NOISE = 0.75;
const WHISTLE = { loud: 0.035, from: 260, to: 2300 };
/** What the knobs move follows them within this, s. */
const KNOB = 0.06;

const clock = () => performance.now() / 1000;
const placeOf = (id) => (IDS.indexOf(id) + 0.5) / IDS.length;
const number = (value) => (Number.isFinite(value) ? clamp(value) : undefined);

export function createRadio({ settings, events, store, link }, apply) {
  /** By id; each is made when it is first heard, and is another one in every game. */
  const stations = new Map();
  /** What the page's address says, until the player changes it; it is not saved. `saved` is what it stands before. */
  const address = {
    dial: number(settings.get('dial')) ?? (IDS.includes(settings.get('station')) ? placeOf(settings.get('station')) : undefined),
    volume: number(settings.get('radiovolume')),
  };
  const saved = { dial: placeOf(IDS[0]), volume: VOLUME };
  let tuning = false;
  /** What the knobs move in each voice that plays: its id → (seconds) => void. */
  const wired = new Map();

  const put = (key, value) => {
    radio[key] = value;
    address[key] = undefined;
  };
  const changed = () => {
    apply();
    for (const follow of wired.values()) follow(KNOB);
    events.emit('radio', radio.state());
  };
  const station = (id) => {
    if (!stations.has(id)) stations.set(id, createStation(STYLES[IDS.indexOf(id)], Math.random() * 2 ** 32));
    return stations.get(id);
  };
  /** Lets `values()` move the audio parameters `params`, by name, from now on. */
  const wire = (v, id, params, values) => {
    const follow = (seconds) => {
      for (const [name, value] of Object.entries(values())) {
        if (seconds) glide(params[name], value, v.ctx.currentTime, seconds);
        else params[name].value = value;
      }
    };
    wired.set(id, follow);
    follow(0);
  };

  const radio = {
    /** The ids of the stations along the dial. */
    stations: IDS,
    /** The game's (docs/VIEWS.md part 6.1): it follows a change made here. */
    on: is(link.state, 'Radio is On'),
    /** Where the dial stands, 0..1, and the volume knob, 0..1. */
    dial: address.dial ?? saved.dial,
    volume: address.volume ?? saved.volume,
    /** The station the dial is at, or nearest to. */
    get station() {
      return IDS[Math.min(IDS.length - 1, Math.floor(radio.dial * IDS.length))];
    },
    /** How clear it comes in, 0 (only static) to 1. */
    get clear() {
      const off = clamp((Math.abs(radio.dial - placeOf(radio.station)) - CLEAR) / (GONE - CLEAR));
      return 1 - off * off * (3 - 2 * off);
    },
    /** The place of a station along the dial, 0..1. */
    placeOf,
    set(on) {
      if (radio.on === !!on) return;
      radio.on = !!on;
      tuning = false;
      changed();
    },
    toggle: () => radio.set(!radio.on),
    /** Turn the dial to a place, through whatever is there. */
    setDial(at) {
      if (!Number.isFinite(at) || clamp(at) === radio.dial) return;
      put('dial', clamp(at));
      tuning = false;
      changed();
    },
    setVolume(volume) {
      if (!Number.isFinite(volume) || clamp(volume) === radio.volume) return;
      put('volume', clamp(volume));
      changed();
    },
    /** Right on a station by its id; an unknown one is ignored. */
    tune(id) {
      if (!IDS.includes(id) || radio.dial === placeOf(id)) return;
      tuning = radio.station !== id;
      put('dial', placeOf(id));
      changed();
    },
    /** One further along the dial, and around. */
    next: () => radio.tune(IDS[(IDS.indexOf(radio.station) + 1) % IDS.length]),
    /** Off, at the first station, the volume in the middle. (A story that has it on puts it on again.) */
    reset() {
      radio.set(false);
      radio.tune(IDS[0]);
      radio.setVolume(VOLUME);
    },
    state: () => ({ on: radio.on, station: radio.station, dial: radio.dial, volume: radio.volume }),

    /** What the engine plays for it now (engine.js): nothing, or the one station, and the static when the dial is beside it. */
    playing() {
      if (!radio.on) return [];
      const { id, gain } = STYLES[IDS.indexOf(radio.station)];
      const heard = (note) => {
        radio.notes.push({ station: id, ...note });
        if (radio.notes.length > KEPT) radio.notes.splice(0, KEPT / 2);
      };
      const now = station(id);
      const list = [
        {
          id: `radio ${id}`, gain, fade: FADE,
          build: (v) => setOf(now, { clock, tuning, heard, wire: (params) => wire(v, id, params, () => ({ clear: id === radio.station ? radio.clear : 0, loud: loudness(radio.volume) })) })(v),
        },
      ];
      if (radio.clear < 0.999) {
        const values = () => {
          const away = 1 - radio.clear;
          return { noise: NOISE * away, loud: loudness(radio.volume), whistle: WHISTLE.loud * 4 * away * (1 - away), hertz: WHISTLE.from + (WHISTLE.to - WHISTLE.from) * away };
        };
        list.push({ id: 'radio static', gain: 1, fade: FADE, build: (v) => between((params) => wire(v, 'static', params, values))(v) });
      }
      return list;
    },
    /** For the checks, real package only: the latest notes put on the audio clock, the newest last. */
    notes: [],
    /** For the checks, real package only: what a station broadcasts now, { piece, bpm, section, bar }. */
    now: (id = radio.station) => station(id).now(clock()),
  };

  store.register('radio', {
    version: 2,
    save: () => Object.fromEntries(Object.keys(saved).map((key) => [key, address[key] === undefined ? radio[key] : saved[key]])),
    load({ dial, volume }) {
      if (![dial, volume].every((x) => Number.isFinite(x) && x === clamp(x))) throw new Error(`no such radio: ${dial}, ${volume}`);
      Object.assign(saved, { dial, volume });
      for (const key of Object.keys(saved)) radio[key] = address[key] ?? saved[key];
    },
  });
  return radio;
}
