/** Where things are in the picture, by the mark they lie on: [the middle, the row of the foot]. The two lower corners are the hands'. */
import { is, markOf, thingsAt } from '../../game/read.js';

/** Where he sits. */
export const HIM = [48, 51];
/** On the pillow he sits higher. */
export const ON_PILLOW = 5;
/** And in a hand he is held up over his place. */
const LIFTED = 5;
/** While the pillow is in a hand he is not on it, here. */
export const isSeated = (state) => is(state, 'Gotchii is on the Pillow') && is(state, `Pillow is on ${state.here}`);
export const hisSeat = (state) => [HIM[0], HIM[1] - (isSeated(state) ? ON_PILLOW : 0) - (is(state, 'Gotchii is Held') ? LIFTED : 0)];

const MARKS = {
  Desk: {
    'Far Left': [8, 26], 'Back Left': [20, 35], Left: [20, 44], 'Front Left': [21, 53],
    'Far Right': [88, 26], 'Back Right': [77, 35], Right: [75, 45], 'Front Right': [77, 53],
    'Back Middle': [28, 25],
    // On the wall behind him.
    Wall: [58, 12],
  },
  Bed: {
    'Back Left': [9, 25], Left: [22, 38], 'Front Left': [21, 53],
    'Far Right': [88, 26], 'Back Right': [76, 36], Right: [71, 24], 'Front Right': [78, 53],
  },
  Window: { 'Far Right': [89, 43], 'Back Middle': [64, 19], 'Back Left': [27, 26], Left: [20, 42], Right: [77, 41], 'Front Right': [76, 54] },
  Mirror: { Right: [79, 36], 'Front Right': [77, 53], 'Back Left': [20, 26], Left: [19, 38], 'Front Left': [20, 52] },
  Floor: { 'Back Left': [20, 33], Left: [19, 44], 'Front Left': [21, 54], 'Far Right': [88, 25], Right: [76, 35], 'Front Right': [75, 51] },
};
/** What was carried there: on the back of the place. */
const SPARE = { Desk: [[40, 16], [73, 16], [25, 16]], Bed: [[43, 14], [24, 14], [67, 14]], Window: [[64, 16], [36, 16], [86, 16]], Mirror: [[37, 16], [60, 16], [86, 16]], Floor: [[14, 18], [70, 16], [38, 16]] };
/** For what has no mark: nothing at a place goes unseen. */
const LEFT_OVER = [[20, 28], [10, 14], [86, 14], [66, 16], [30, 14], [12, 32]];
/** Laid against him at the bed: the bottle at his left, the rabbit at his right. */
const AGAINST = { Bottle: [28, 53], Rabbit: [67, 53] };

const spare = (here) => Object.fromEntries((SPARE[here] ?? []).map((spot, i) => [`Spare ${['One', 'Two', 'Three'][i]}`, spot]));

/** What can lie on him, and is drawn with him then. */
const ON_HIM = ['Blanket', 'Hat', 'Sock'];
/** { thing: [x, foot] } for everything at the place but Gotchii and what lies on him. */
export function layOut(state) {
  const spots = { ...MARKS[state.here], ...spare(state.here) };
  const free = [...LEFT_OVER];
  const things = thingsAt(state, state.here).filter((name) => name !== 'Gotchii' && !(ON_HIM.includes(name) && is(state, `${name} is on Gotchii`)));
  return Object.fromEntries(things.map((name) => {
    if (AGAINST[name] && is(state, `${name} is at Gotchii`)) return [name, AGAINST[name]];
    return [name, spots[markOf(state, name)?.slice(state.here.length + 1)] ?? free.shift() ?? LEFT_OVER[0]];
  }));
}
/** Whether something stands on the wall and needs a ledge under it. */
export const isOnLedge = (state, name, [, foot]) => foot < 27 && /Spare/.test(markOf(state, name) ?? 'Spare') ;
