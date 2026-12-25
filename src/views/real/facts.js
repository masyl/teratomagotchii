/**
 * What the view `real` shows of the shared game in the room (docs/REALROOM.md part 2.1), as plain values: where he is, the hour, the lamps, and what is not on its
 * mark. No three.js and no page in here.
 */
import { can, is, value, where } from '../../game/read.js';

/** The realistic places that he is shown at, by the game's names of them. At any other he is alone on the simple desk. */
export const PLACES = { Desk: 'desk', Bed: 'bed', Window: 'window', Floor: 'floor', Mirror: 'mirror' };

export const placeOf = (state) => PLACES[state.here] ?? null;
/** The sentence that brings Toma, and with him Gotchii, to a place; null: not now. */
export const wayTo = (state, name) => (state.here === name ? null : can(state, `Toma goes to ${name}.`)?.sentence ?? null);

/** What the game carries from place to place; all other things are where the place has them. */
const CARRIED = ['Basin', 'Bowl', 'Jar', 'Pillow', 'Sponge', 'Towel', 'Brush', 'Spoon', 'Blanket', 'Bottle', 'Rabbit', 'Musicbox', 'Flashlight', 'Hat', 'Sock',
  'Mister', 'Handfan', 'Magnifier', 'Globe', 'Comb', 'Scissors', 'Camera', 'Ball', 'Markers', 'Paper', 'Controller', 'Controller Two'];

/** How much of the glass is fogged, 0..1, in tenths: one veil for all of it, without what is drawn in it. */
const fogOf = (marks) => (marks ? Math.round((10 * [...marks].reduce((sum, one) => sum + Number(one), 0)) / (4 * marks.length)) / 10 : 0);
/** → what `set` of placed.js takes */
export function roomOf(state) {
  const { date, hour, minute } = state.time;
  const isAway = (name) => {
    const at = where(state, name);
    return Boolean(at?.hand) || (at?.spot !== undefined && at.spot !== state.here);
  };
  return {
    hour: hour + minute / 60, weather: value(state, 'Window', 'Weather') ?? 'fair', date: `${date}T12:00:00`,
    lamp: is(state, 'Lamp is On'), bulb: is(state, 'Bulb is On'), nightstand: is(state, 'Nightstand Lamp is On'), radio: is(state, 'Radio is On'),
    away: [...new Set([...Object.values(state.hands).filter(Boolean), ...CARRIED.filter(isAway)])].sort(),
    flags: {
      pane: { fog: fogOf(state.pane?.marks) },
      plate: { temperature: value(state, 'Thermostat', 'Degrees') ?? 20 },
      telly: { on: is(state, 'Television is On') },
      ...(state.plant && { plant: state.plant }),
      sponge: { wet: is(state, 'Sponge is Wet') ? 1 : 0 }, pillow: { up: is(state, 'Pillow is Standing') }, towel: { wet: is(state, 'Towel is Wet') ? 1 : 0 }, spoon: { loaded: is(state, 'Spoon is Loaded') ? 1 : 0 },
      blanket: is(state, 'Blanket is on Gotchii') ? { slot: is(state, 'Gotchii is Inside Out') ? 'gotchii.cover' : 'gotchii.top', tucked: ['Left', 'Right'].map((side) => is(state, `${side} End is Tucked`)) } : {},
      hat: { on: !is(state, 'Hat is on Gotchii') ? '' : is(state, 'Hat is Pulled Down') ? 'gotchii.eyes' : 'gotchii.hat', holed: is(state, 'Hat is Cut') },
      sock: { on: !is(state, 'Sock is on Gotchii') ? '' : is(state, 'Gotchii is Inside Out') ? 'gotchii.bag' : 'gotchii.sock' },
    },
  };
}
/** What light he is in, for the words: 'day', 'lamp' or 'dark'. */
export function litBy({ hour, lamp, bulb, nightstand }) {
  if (hour >= 8 && hour < 16.5) return 'day';
  return lamp || bulb || nightstand ? 'lamp' : 'dark';
}
