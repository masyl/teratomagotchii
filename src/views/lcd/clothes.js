/** What he wears, and what is drawn on him with a marker, in dots (docs/VIEWS.md part 12): the wool hat and the big sock, as they lie there and on him. */
import { is } from '../../game/read.js';
import { flatInk } from '../shared/ink.js';

const HAT = ['......###......', '.....#ooo#.....', '......###......', '....##o#o##....', '...#o#o#o#o#...', '..#o#o#o#o#o#..', '..#o#o#o#o#o#..', '###############', '#ooooooooooooo#', '###############'];
const HAT_CUT = HAT.map((row, y) => (y === 5 || y === 6 ? '..#oooo#oooo#..' : row));
const SOCK = ['........#########', '.......#oo##oo##o#', '......#ooo##oo##o#', '.....#oooo##oo##o#', '...##oooo########.', '.##ooooo#.........', '####ooo#..........', '#o#####...........', '.####.............'];
export const CLOTHES = { Hat: (state) => (is(state, 'Hat is Cut') ? HAT_CUT : HAT), Sock: () => SOCK };

/** x: the middle of his head, top: its row; how: 'on', 'down' or 'cut'. */
export function wearHat(p, x, top, how) {
  const isDown = how !== 'on';
  const [half, from, foot] = isDown ? [19, top - 7, top + 16] : [12, top - 9, top + 2];
  const brim = foot - 3;
  for (let y = from; y <= foot; y++) {
    const wide = y > brim ? half + 1 : Math.round(half * Math.sqrt(1 - Math.max(0, 1 - (y - from) / (brim - from)) ** 2));
    for (let i = -wide; i <= wide; i++) {
      const isEdge = Math.abs(i) >= wide - (y - from < 3 ? 4 : 0) || y === brim || y === foot;
      p.set(x + i, y, isEdge || (y < brim && (i + 60) % 3 === 0) ? 1 : 0);
    }
  }
  p.rows(['.###.', '#ooo#', '#ooo#', '.###.'], x - 2, from - 3, { halo: 1 });
}
/** His eyes in the two holes of it, the lids as low as he is tired. */
export function peep(p, x, top, fatigue) {
  const lid = { low: 0, middle: 2, high: 3 }[fatigue];
  for (const [dx, wide] of [[-11, 8], [4, 7]]) {
    p.rows(Array.from({ length: 7 }, (_, j) => {
      if (j === 0 || j === 6) return `.${'#'.repeat(wide - 2)}.`;
      const inside = j <= lid ? (j === lid ? '#' : 'o').repeat(wide - 2) : j === 3 || j === 4 ? `${'o'.repeat(Math.floor((wide - 4) / 2))}##${'o'.repeat(Math.ceil((wide - 4) / 2))}` : 'o'.repeat(wide - 2);
      return `#${inside}#`;
    }), x + dx, top + 3, { halo: 0 });
  }
}
/** All of him in stripes, but for the hole that he looks out of; isBag: from his chest down. rowOf(row): half of him there. */
export function wearSock(p, x, top, tall, rowOf, { isBag = false } = {}) {
  for (let y = isBag ? Math.round(tall * 0.42) : 0; y < tall; y++) {
    const half = rowOf(y) + 1;
    const isHole = (i) => !isBag && Math.hypot(i / 16, (y - 14) / 9.5) < 1;
    for (let i = -half; i <= half; i++) {
      if (isHole(i)) continue;
      const isRim = Math.abs(i) >= half - 1 || y === tall - 1 || (isBag && y === Math.round(tall * 0.42)) || isHole(i - 1) || isHole(i + 1);
      p.set(x + i, top + y, isRim || (y + 40) % 6 < 2 ? 1 : 0);
    }
  }
}
/** What a marker drew on his front. at(x, y): a place of his picture, each -1 to 1 → its dot. */
export function drawInk(p, marks, at) {
  for (const { x, y, left } of flatInk(marks).front) {
    const [px, py] = at(x, y).map(Math.round);
    if (left > 0.5 || (px + py) % 2 === 0) p.set(px, py);
  }
}
