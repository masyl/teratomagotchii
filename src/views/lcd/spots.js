/** Where things are in the picture, by the mark they lie on: [the middle, the row of the foot]. The two lower corners are the hands'. */
import { is, markOf, thingsAt } from '../../game/read.js';

/** Where he sits. */
export const HIM = [48, 51];
/** On the pillow he sits higher. */
export const ON_PILLOW = 5;
export const hisSeat = (state) => [HIM[0], HIM[1] - (is(state, 'Gotchii is on the Pillow') ? ON_PILLOW : 0)];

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
  Window: {}, Mirror: { Right: [79, 36], 'Front Right': [77, 53] }, Floor: {},
};
/** What was carried there: on the back of the desk and of the bed, beside him elsewhere. */
const SPARE = { Desk: [[40, 16], [73, 16], [25, 16]], Bed: [[43, 14], [24, 14], [67, 14]] };
const BESIDE = [[19, 43], [77, 43], [77, 25]];
/** For what has no mark: nothing at a place goes unseen. */
const LEFT_OVER = [[20, 28], [10, 14], [86, 14], [66, 16], [30, 14], [12, 32]];
/** Laid against him at the bed: the bottle at his left, the rabbit at his right. */
const AGAINST = { Bottle: [28, 53], Rabbit: [67, 53] };

const spare = (here) => Object.fromEntries((SPARE[here] ?? BESIDE).map((spot, i) => [`Spare ${['One', 'Two', 'Three'][i]}`, spot]));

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
