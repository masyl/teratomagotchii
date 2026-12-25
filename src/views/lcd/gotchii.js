/**
 * Gotchii on the dots: a lump of skin with two eyes that are not the same size, a small mouth, one tooth, and three patches of hair. What the facts
 * say of him is drawn on him, a part for each of his four numbers in each of its three bands, so that a glance tells them (docs/VIEWS.md part 12).
 */

import { drawTattoos } from './tattoos.js';
import { drawInk, peep, wearHat, wearSock } from './clothes.js';
import { isStub } from '../shared/hair.js';

/** His outline as half widths, from the top row down to the one he sits on: narrower over the eyes, heavy below, a little fuller on his right. */
const PROFILE = [6, 9, 11, 13, 14, 15, 16, 16, 17, 17, 17, 18, 18, 18, 18, 19, 19, 19, 19, 20, 20, 20, 20, 20, 20, 20, 19, 19, 18, 16];
const TALL = PROFILE.length;
/** The ball he is inside out. */
const BALL = [6, 9, 11, 13, 14, 15, 16, 17, 17, 18, 18, 18, 18, 18, 18, 18, 18, 17, 17, 16, 15, 14, 13, 11, 9, 6];

const BIG = {
  open: ['...###...', '.#######.', '.##oo###.', '###oo####', '#########', '#######o#', '.######o.', '.#######.', '...###...'],
  wide: ['...###...', '.##ooo##.', '.#ooooo#.', '#ooo##oo#', '#ooo##oo#', '#ooooooo#', '.#ooooo#.', '.##ooo##.', '...###...'],
  half: ['.........', '.........', '.........', '#########', '###oo####', '#######o#', '.######o.', '.#######.', '...###...'],
  heavy: ['.........', '.........', '.........', '.........', '.........', '#########', '.##o####.', '..#####..', '.........', '.##...##.', '...###...'],
  shut: ['.........', '.........', '.........', '.........', '#.......#', '##.....##', '.#######.', '...###...', '.........'],
  happy: ['.........', '...###...', '.#######.', '##.....##', '#.......#', '.........', '.........', '.........', '.........'],
  strain: ['.........', '##.......', '.###.....', '...###...', '.....###.', '...###...', '.###.....', '##.......', '.........'],
};
const SMALL = {
  open: ['.####.', '##o###', '######', '######', '####o#', '.####.'],
  wide: ['.####.', '#oooo#', '#o##o#', '#o##o#', '#oooo#', '.####.'],
  half: ['......', '......', '######', '##o###', '####o#', '.####.'],
  heavy: ['......', '......', '......', '######', '.#o##.', '......', '......', '.####.'],
  shut: ['......', '......', '......', '#....#', '.####.', '......'],
  happy: ['......', '.####.', '#....#', '......', '......', '......'],
  strain: ['....##', '..##..', '##....', '##....', '..##..', '....##'],
};
/** The mouths, each with its one tooth. */
const MOUTH = {
  smile: ['#..........#', '##........##', '.##########.', '......#oo#..', '......#oo#..', '.......##...'],
  want: ['#..........#', '############', '.#####oo###.', '..####oo##..', '...######...'],
  gape: ['#............#', '##############', '.######ooo###.', '.######ooo###.', '.######oo####.', '.############.', '..##oooo####..', '...########...'],
  chew: ['............', '..########..', '.##o####o##.', '..########..', '............'],
  chewed: ['............', '............', '.##########.', '......#oo#..', '.......##...'],
  coo: ['....####....', '...######...', '...###oo#...', '....####....'],
  strain: ['.##..##..##.', '#..##..##..#', '............'],
};
/** The hair, by how tangled it is: three patches, each [rows, its middle from his, its foot from the top of his head]. */
const HAIR = {
  low: [
    [['.#.....#......', '.##....#....#.', '..##..##...##.', '#..##.##..##..', '##.####..##..#', '.##.###.##.##.', '..##########..', '...########...'], -6, 2],
    [['...#...', '#..#..#', '##.##.#', '.#.####', '.#####.', '..####.'], 9, 3],
    [['#...', '##.#', '.##.', '###.', '.###', '##..'], 18, 9],
  ],
  middle: [
    [['..............', '.###..........', '#..##....###..', '#...##..##..#.', '..#..####...#.', '.####.###.##..', '##..########.#', '#..########.##'], -6, 2],
    [['.......', '.###...', '#..##..', '...##.#', '.#####.', '#.####.'], 9, 3],
    [['.##.', '#..#', '.##.', '#.##', '.##.', '##..'], 18, 9],
  ],
  high: [
    [['..####...###..', '.#..##..#..##.', '#.##.####.#.#.', '#.#.##..##.##.', '.###.####.#..#', '##.###..###.##', '#.##.####.##.#', '.##.######.##.'], -6, 3],
    [['.####..', '#.##.#.', '#.#.##.', '.##.#.#', '##.####', '#.###.#'], 9, 4],
    [['.###.', '#.#.#', '##.##', '#.#.#', '.###.', '#.##.', '.#...'], 18, 10],
  ],
};
/** Which of the patches that he is born with each of those is; and as the comb made them: in spikes, to both sides, flat. */
const IS = [0, 2, 1];
const COMBED = {
  spike: [['.....#........', '.....#...#....', '.#...#...#....', '.#..###..##.#.', '.##.###.###.#.', '.##.###.######', '..##########..', '...########...'], ['...#...', '.#.#.#.', '.#.#.#.', '.#####.', '.#####.', '..####.'], ['.#..', '.#.#', '##.#', '####', '.###', '##..']],
  part: [['.####....####.', '######..######', '##..##..##..##', '#....#..#....#', '#............#'], ['.####..', '######.', '#...###', '......#'], ['##..', '.##.', '.###', '..##', '...#']],
  flat: [['..##########..', '.############.', '##.#.#.##.#.##'], ['..####.', '.######', '.#.#.##'], ['##..', '.##.', '.##.', '..#.']],
};
/** Shaved: lower than any hair, on his skin. */
const STUBBLE = ['#.#.#.#', '.#.#.#.'];
/** One tuft with what was done to it, its rows from the top; [] when none of it is left. */
function tuft(rows, { longs, style }, n) {
  const wide = rows[0].length;
  const cut = (row) => [...row].map((dot, i) => (longs[Math.min(longs.length - 1, Math.floor(((i + 0.5) / wide) * longs.length))] ? dot : '.')).join('');
  const standing = longs.filter((long) => long && !isStub(long));
  if (standing.length < longs.length * 0.2) return longs.some(Boolean) ? STUBBLE.map((row) => cut(row.repeat(2).slice(0, wide))) : [];
  const long = standing.reduce((sum, one) => sum + one, 0) / standing.length;
  let all = style ? COMBED[style][n] : rows;
  if (long < 0.7) all = all.slice(-Math.max(3, Math.round(all.length * 0.5)));
  // Long: every other row twice, and at the longest all but the last.
  else if (long >= 1.4) all = all.flatMap((row, i) => (i < all.length - 1 && (long >= 2.2 || i % 2 === 0) ? [row, row] : [row]));
  // Where it is shaved in between, only its lowest row stays.
  const shorn = (row, i) => [...row].map((dot, k) => (isStub(longs[Math.min(longs.length - 1, Math.floor(((k + 0.5) / wide) * longs.length))]) && (i < all.length - 1 || k % 2) ? '.' : dot)).join('');
  const left = all.map((row, i) => [...cut(shorn(row, i))]);
  // What hangs on nothing goes.
  if (longs.some((one) => one < 0.12)) for (let y = left.length - 2; y >= 0; y--) left[y] = left[y].map((dot, x) => (dot === '#' && [-1, 0, 1].some((d) => left[y + 1][x + d] === '#') ? '#' : '.'));
  return left.map((row) => row.join(''));
}
/** On a bare head. */
const SHINE = ['...####', '.##....', '#......'];
const PLACES = {
  /** Specks of dirt: from his middle, from the row he sits on. */
  middle: [[-14, 9], [12, 6], [2, 4], [-5, 25], [14, 16]],
  high: [[-14, 9], [12, 6], [2, 4], [-5, 25], [14, 16], [-15, 15], [-8, 5], [7, 10], [16, 11], [9, 24]],
};
const SPECK = ['##', '##'];
const SMUDGE = ['..###.', '######', '#.####', '.##.#.'];
const STINK = [['.##', '##.', '##.', '.##', '.##', '##.', '##.'], ['##.', '.##', '.##', '##.', '##.', '.##', '.##']];
const FLY = [['##.##', '.###.', '..#..'], ['.....', '#####', '.###.']];
const GLINT = ['..#..', '..#..', '##o##', '..#..', '..#..'];
const ZED = ['####', '..#.', '.#..', '####'];
const DROP = ['.#.', '.#.', '#o#', '###'];
const HEART = ['.#.#.', '#####', '#####', '.###.', '..#..'];
/** What a belly does that growls: beside him, and on the ball he is inside out. */
const RUMBLE = ['#..', '.#.', '..#', '..#', '.#.', '#..'];
const GROWL = [['#..#', '.##.'], ['.##.', '#..#']];

/**
 * p: the painter; x: his middle; y: the row he sits on. how: { hunger, dirt, tangle, fatigue: bands, isBall, isAsleep, isTucked, isBald, wet: 0..1,
 * hat: 'on', 'down' over his eyes, 'cut': down with its two holes, or null; isSocked: he is in the sock; hatIs, sockIs: the parts they are; ink: `state.ink`;
 * isCovered: the blanket is on him, left, right: that end of it is tucked in, blanket: the name of the part that it is, tattoos: `state.tattoos.on`, hair: what was done to it, flatHair() of shared/hair.js }.
 * pose: { eyes, mouth: one of the above, over what the facts give; squash: rows he is lower; stretch: rows he is taller; lean: dots to a side; heart: up to three }.
 */
export function drawGotchii(p, x, y, how, { eyes, mouth, squash = 0, stretch = 0, lean = 0, hearts = 0, beat = 0, still = false } = {}) {
  const say = (what, band, fn) => p.part(`Gotchii has ${what} "${band}".`, fn);
  if (how.isCovered) p.part(how.blanket, () => drawShawl(p, x, y, how.isBall ? BALL.length : TALL, squash));
  if (how.isBall) return drawBall(p, x, y, how, { squash, lean, beat, say });

  // He breathes: a row lower every second beat, and what he loses in height he gains in width.
  const low = squash - stretch + (beat && !still ? 1 : 0);
  const tall = TALL - low;
  const wider = Math.round(low * 0.45);
  const rowOf = (cy) => PROFILE[Math.min(TALL - 1, Math.round((cy * (TALL - 1)) / (tall - 1)))] + wider;
  const shift = (cy) => Math.round((lean * (tall - cy)) / tall);
  const top = y - tall + 1;
  const mid = (cy) => x + shift(cy);
  // Cleared with a rim around him, then his outline, thicker under him.
  for (let cy = -1; cy <= tall; cy++) {
    const half = rowOf(Math.max(0, Math.min(tall - 1, cy)));
    for (let cx = -half - 1; cx <= half + 1; cx++) p.set(mid(cy) + cx, top + cy, 0);
  }
  for (let cy = 0; cy < tall; cy++) {
    const half = rowOf(cy);
    const above = cy ? rowOf(cy - 1) : 0;
    const below = cy < tall - 1 ? rowOf(cy + 1) : 0;
    for (let cx = -half; cx <= half; cx++) {
      const far = Math.abs(cx);
      const isEdge = far >= half - 1 || far > above - 1 || far > below || cy >= tall - 2;
      // His shaded side: every other dot along his right and under him.
      const isShade = (cx > half - 6 || cy > tall - 6) && (cx + cy) % 2 === 0 && cy > 6;
      if (isEdge || isShade) p.set(mid(cy) + cx, top + cy);
    }
  }

  drawTattoos(p, how.tattoos, (u, v) => [mid(tall / 2) + u * 20, top + ((v + 1) / 2) * tall]);
  drawInk(p, how.ink, (u, v) => [mid(tall / 2) + u * 19, top + ((v + 1) / 2) * (tall - 1)]);

  const face = top + 7 - Math.round(low * 0.35);
  const chin = face + 10 - Math.round(low * 0.25);
  const fx = mid(9);
  // The hair; without any, how his head shines.
  const shine = () => p.rows(SHINE, mid(0) - 7, top + 2);
  if (how.isBald) say('Tangle', how.tangle, shine);
  else say('Tangle', how.tangle, () => {
    let isBare = true;
    HAIR[how.tangle].forEach(([usual, dx, dy], n) => {
      const rows = how.hair ? tuft(usual, how.hair.born[IS[n]], n) : usual;
      if (!rows.length) return;
      isBare = false;
      p.rows(rows, mid(0) + dx - Math.floor(rows[0].length / 2) + (dx > 15 ? wider : 0), top + dy - rows.length + (rows.length === STUBBLE.length ? 4 : 1), { halo: 0 });
    });
    // What the hair cream made, on his front.
    for (const { x: across, y: down, long } of how.hair?.more ?? []) p.rows(isStub(long) ? ['#.#'] : [...(long >= 1.4 ? ['#...#', '#.#.#'] : []), '#.#.#', '.###.'], Math.round(mid(tall / 2) + across * 16) - 2, Math.round(top + ((down * 0.85 + 1) / 2) * tall) - 2, { halo: 0 });
    if (isBare) shine();
  });
  if (how.tangle === 'high' && !how.isBald && !how.hair?.born[0].style && !(how.hair?.born[0].longs.every((long) => long < 0.12))) p.rows(beat ? ['.#', '#.', '.#'] : ['#.', '.#', '#.'], mid(0) - 15, top - 1);

  if (how.isSocked) p.part(how.sockIs, () => wearSock(p, mid(tall / 2), top, tall, rowOf));
  // The eyes: how tired he is.
  const look = eyes ?? { low: 'open', middle: 'half', high: 'heavy' }[how.fatigue];
  say('Fatigue', how.fatigue, () => {
    p.rows(BIG[look], fx - 13, face, { halo: 0 });
    p.rows(SMALL[look], fx + 5, face + 2, { halo: 0 });
  });

  // The mouth: how hungry.
  const lips = mouth ?? { low: 'smile', middle: 'want', high: 'gape' }[how.hunger];
  say('Hunger', how.hunger, () => {
    const rows = MOUTH[lips];
    p.rows(rows, fx - Math.floor(rows[0].length / 2) - 1, chin, { halo: 1 });
    if (mouth || how.hunger === 'low') return;
    const from = chin + rows.length;
    if (how.hunger === 'middle') p.rows(beat ? ['.#.', '###'] : ['.#.', '.#.', '###'], fx - 7, from - 2);
    else p.rows(beat ? ['.#.', '.#.', '#o#', '###'] : ['.#.', '.#.', '.#.', '#o#', '#o#', '###'], fx - 5, from - 1, { halo: 1 });
  });
  if (how.hunger === 'high' && !mouth) for (const side of [-1, 1]) p.rows(RUMBLE, x + side * (23 + beat) - 1, y - 9, { halo: 1, flip: side < 0 });

  // The dirt.
  say('Dirt', how.dirt, () => {
    if (how.dirt === 'low') return p.rows(GLINT, fx + 11, how.hat === 'down' || how.hat === 'cut' ? chin + 4 : face - 5);
    PLACES[how.dirt].forEach(([dx, up], i) => p.rows(how.dirt === 'high' && i % 3 === 0 ? SMUDGE : SPECK, mid(tall - up) + dx, y - up, {}));
    return undefined;
  });
  if (how.dirt === 'high') {
    p.rows(STINK[beat], x - 20, top - 5, { halo: 1 });
    p.rows(STINK[1 - beat], x + 21, top - 3, { halo: 1 });
    p.rows(FLY[beat], x + (beat ? 1 : 4), top - 8, { halo: 1 });
  }
  if (how.hat) p.part(how.hatIs, () => wearHat(p, mid(0), top, how.hat));
  // Over his eyes it leaves what they say to the two holes, or to how he sleeps under it.
  if (how.hat === 'cut') say('Fatigue', how.fatigue, () => peep(p, mid(0), top, how.fatigue));
  if (how.hat === 'down') say('Fatigue', how.fatigue, () => {
    for (let i = 0; i < { low: 1, middle: 2, high: 3 }[how.fatigue]; i++) p.rows(ZED, x + 18 + i * 3, top + 1 - i * 6 + beat, { halo: 1 });
  });
  if (how.wet > 0) [[-19, 20], [17, 21], [-22, 7], [21, 5]].slice(0, how.wet > 0.3 ? 4 : 2).forEach(([dx, up], i) => p.rows(DROP, x + dx, y - up + ((beat + i) % 2) * 2, { halo: 1 }));
  for (let i = 0; i < hearts; i++) p.rows(HEART, x - 22 + i * 19, top - 6 + ((beat + i) % 2) * 2, { halo: 1 });
  if (how.isAsleep) p.rows(ZED, x + 20, top + 2 - beat, { halo: 1 });
  if (how.isCovered) p.part(how.blanket, () => drawEnds(p, x, y, how));
  if (how.isTucked) p.part('Gotchii is Tucked In.', () => drawQuilt(p, x, y, -25, 25));
  return undefined;
}

/** Inside out: a smooth ball that sleeps. His numbers still show: on its skin, at its seam, and in how it breathes. */
function drawBall(p, x, y, how, { squash, lean, beat, say }) {
  const tall = BALL.length - squash - beat;
  const wider = squash > 0 ? 2 : beat;
  const top = y - tall + 1;
  const rowOf = (cy) => BALL[Math.min(BALL.length - 1, Math.round((cy * (BALL.length - 1)) / (tall - 1)))] + wider;
  for (let cy = 0; cy < tall; cy++) {
    const half = rowOf(cy);
    const inner = Math.min(cy ? rowOf(cy - 1) : 0, cy < tall - 1 ? rowOf(cy + 1) : 0);
    for (let cx = -half - 1; cx <= half + 1; cx++) {
      const far = Math.abs(cx);
      const isShade = (cx > half - 6 || cy > tall - 6) && (cx + cy) % 2 === 0;
      p.set(x + cx + Math.round((lean * (tall - cy)) / tall), top + cy, far <= half && (far >= half - (cx > 0 ? 1 : 0) || far > inner || cy > tall - 3 || isShade) ? 1 : 0);
    }
  }
  p.rows(['..###', '.#...', '#....', '#....'], x - 12, top + 5);
  // The seam he is closed with, and what still sticks out at the top: his hair.
  p.part('Gotchii is Inside Out.', () => {
    for (let i = 0; i < 14; i++) {
      const cx = x - 1 - Math.round((i - 6) ** 2 / 11);
      p.set(cx, top + 3 + i);
      if (i % 3 === 1) for (const dx of [-2, -1, 1, 2]) p.set(cx + dx, top + 3 + i + (Math.abs(dx) > 1 ? Math.sign(dx) * (i < 6 ? -1 : 1) : 0));
    }
  });
  if (how.isSocked) p.part(how.sockIs, () => wearSock(p, x, top, tall, rowOf, { isBag: true }));
  say('Tangle', how.tangle, () => {
    if (how.isBald) return p.rows(SHINE, x - 5, top + 1);
    const rows = { low: ['#..#..#', '.#.#.#.', '..###..'], middle: ['.##...##.', '#..#.#..#', '....#..#.', '...###...'], high: ['..###.###..', '.#.#.#..#.#', '#.##.##.##.', '.##.#.##.##', '..#####.#..'] }[how.tangle];
    return p.rows(rows, x - Math.floor(rows[0].length / 2), top - rows.length + 1);
  });
  say('Hunger', how.hunger, () => {
    const count = { low: 1, middle: 2, high: 3 }[how.hunger];
    for (let i = 0; i < count; i++) p.rows(GROWL[beat], x - 10 + i * 7, top + 18);
  });
  say('Dirt', how.dirt, () => (how.dirt === 'low' ? p.rows(GLINT, x + 8, top + 3) : PLACES[how.dirt].slice(0, how.dirt === 'high' ? 8 : 4).forEach(([dx, up], i) => p.rows(how.dirt === 'high' && i % 3 === 0 ? SMUDGE : SPECK, x + Math.round(dx * 0.8), y - up, {}))));
  say('Fatigue', how.fatigue, () => {
    const count = { low: 1, middle: 2, high: 3 }[how.fatigue];
    for (let i = 0; i < count; i++) p.rows(ZED, x + 17 + i * 3, top - 1 - i * 6 + beat, { halo: 1 });
  });
  // Spread over all of him, it shows him as far as he is round.
  if (how.isCovered) p.part(how.blanket, () => drawQuilt(p, x, y, -25, 25, 4));
}

/** A dot of the blanket: checks, two threads each way. */
const check = (cx, cy) => (((cx % 6) + 6) % 6 < 2) !== (((cy % 6) + 6) % 6 < 2);

/** The blanket behind him, up over his head and down his back: it stands out around him, a dark edge and its checks. */
function drawShawl(p, x, y, tall, squash) {
  const top = y - tall - 3 + squash;
  for (let cy = top; cy <= y + 1; cy++) {
    const half = Math.round(26 * Math.min(1, Math.sqrt(1 - Math.max(0, 1 - (cy - top) / 18) ** 2) + 0.12));
    const before = cy === top ? 0 : Math.round(26 * Math.min(1, Math.sqrt(1 - Math.max(0, 1 - (cy - 1 - top) / 18) ** 2) + 0.12));
    for (let cx = -half; cx <= half; cx++) p.set(x + cx, cy, Math.abs(cx) >= Math.min(half - 1, before) || cy > y || check(cx, cy) ? 1 : 0);
  }
}
/** Its two ends hang down beside him, or lie across him, tucked in under his chin. */
function drawEnds(p, x, y, { left, right }) {
  for (const [side, isTucked] of [[-1, left], [1, right]]) {
    if (isTucked) drawQuilt(p, x, y, side < 0 ? -25 : 0, side < 0 ? 0 : 25);
    else for (let cy = y - 16; cy <= y + 1; cy++) for (let far = 19; far <= 26; far++) p.set(x + side * far, cy, far === 19 || far >= 25 || cy > y || cy === y - 16 || check(far, cy) ? 1 : 0);
  }
}
/** A quilt before him from one side to the other: its edge folded over in waves, checks below. low: so many rows of it. */
function drawQuilt(p, x, y, from, to, low = 8) {
  for (let cx = from; cx <= to; cx++) {
    const top = y - low + (Math.floor((cx + 26) / 4) % 2);
    for (let cy = top - 1; cy <= y + 2; cy++) {
      const row = cy - top;
      p.set(x + cx, cy, row === 0 || row === 3 || cy >= y + 1 || (row > 0 && (Math.abs(cx) >= 24 || ((cx === from || cx === to) && Math.abs(cx) < 2))) || (row > 3 && check(cx, cy)) ? 1 : 0);
    }
  }
}
