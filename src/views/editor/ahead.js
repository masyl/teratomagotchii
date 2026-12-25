/**
 * Whether what a drag asks for is worked out by the card while the page draws the picture before, and shown one picture later (docs/VIEWS.md part 16, the editor): only while he
 * changes in picture after picture and those come late. What is quick enough, the first change and the last one are in the next picture. Pure.
 */
const LATE = 25;

export function createAhead() {
  let [last, is] = [null, false];
  return {
    get is() { return is; },
    /** Once in each picture. time: ms; isDragged: he is another one in this picture too, and goes on changing; card: cardOf(): without one there is nothing to win. */
    step(time, isDragged, card) {
      is = Boolean(isDragged && card) && last !== null && (is || time - last > LATE);
      last = isDragged ? time : null;
      return is;
    },
  };
}
