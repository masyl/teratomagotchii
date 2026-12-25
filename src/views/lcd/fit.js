/** Where everything is on the device, and how large it is in a page or a pane. Pure. */

/** For each layout: how large the body is, how far things stand out of it (left, top, right, bottom), and where each part is: [x, y, width, height]. */
export const LAYOUTS = {
  wide: {
    size: [172, 134],
    out: [3, 9, 5, 4],
    parts: {
      loop: [4, -10, 22, 18], lamp: [38, -7, 32, 17], latch: [83, -9, 34, 19],
      glass: [23, 12.5, 108, 88],
      'pad-left': [-2.5, 17, 9.5, 38], 'pad-right': [165, 14, 9.5, 38], place: [7.5, 60, 12.5, 44],
      grille: [137, 12, 24, 24], tape: [133, 43, 31, 10.5], talk: [137.5, 56.5, 17, 11], radio: [136.5, 74.5, 20, 11],
      dial: [160, 61, 15, 42],
      select: [42, 104.5, 17, 17], do: [66, 102.5, 22, 21], back: [95, 104.5, 17, 17], bars: [22.5, 106.5, 13, 12.5], crank: [134.5, 92, 24, 24],
      pinhole: [118, 106.5, 11, 11],
      'screw-a': [8, 11, 7, 7], 'screw-b': [159, 118, 7, 7],
    },
  },
  tall: {
    size: [122, 176],
    out: [1.5, 8, 3, 4],
    parts: {
      loop: [3, -9, 20, 16], lamp: [25, -6.5, 32, 15], latch: [68, -8, 34, 16.5],
      tape: [17, 10.5, 32, 11], grille: [56, 10, 24, 11], talk: [90, 10, 17, 11],
      glass: [8.5, 26.5, 105, 87.5],
      'pad-left': [-1, 43, 7.5, 42], 'pad-right': [115.5, 43, 7.5, 42],
      place: [5, 115.5, 13, 48], dial: [106, 118, 18, 41],
      select: [21, 120, 19, 19], do: [46, 117, 26, 25], back: [78, 120, 19, 19],
      bars: [21, 150, 14, 13], radio: [38, 150, 19, 13], crank: [60, 148, 21, 21], pinhole: [86, 150, 13, 13],
      'screw-a': [6, 12, 7, 7], 'screw-b': [106, 165, 7, 7],
    },
  },
};

/** A phone held sideways: the glass in the middle, what is used most under the two thumbs. */
LAYOUTS.low = {
  size: [186, 113],
  out: [1.5, 8, 5, 2],
  parts: {
    loop: [3, -9, 20, 16], lamp: [48, -6.5, 32, 15], latch: [98, -8, 34, 16.5],
    glass: [40, 10, 105, 87.5],
    'pad-left': [-1, 11, 7.5, 44], 'pad-right': [179.5, 11, 7.5, 44],
    talk: [22.5, 11, 15, 13], bars: [22.5, 32.5, 15, 13], place: [6, 56.5, 13, 50], radio: [20, 54.5, 19, 13], grille: [22.5, 76.5, 15, 12],
    select: [152, 9, 17.5, 17.5], do: [148.5, 33, 25, 24], back: [152, 63.5, 17.5, 17.5], crank: [150, 88, 20, 20], dial: [174, 63, 17, 42],
    tape: [50, 99.5, 32, 11], pinhole: [112, 98, 13, 13],
    'screw-a': [41, 102, 7, 7], 'screw-b': [136, 102, 7, 7],
  },
};

/** How high the device is with what stands out of it, in dots. */
export const heightOf = (layout) => LAYOUTS[layout].size[1] + LAYOUTS[layout].out[1] + LAYOUTS[layout].out[3];

/** Room beside the device for what is said and for the note, px. */
const [TALK, NOTE] = [270, 200];
/** Room over it, when it stands under them: less where the bars of a browser leave little height. */
export const roomAbove = (height) => Math.min(220, Math.max(150, height / 2 - 202));

/** The largest device that goes into an area: → { layout, unit, columns }. dense: the px of the screen for one of the page, so that a dot is a whole number of them. */
export function fit(width, height, dense = 1) {
  const whole = (px) => Math.max(1, Math.floor(px * dense) / dense);
  const span = ({ size, out }) => [size[0] + out[0] + out[2], size[1] + out[1] + out[3]];
  const [w, wh] = span(LAYOUTS.wide);
  const [t, th] = span(LAYOUTS.tall);
  const [l, lh] = span(LAYOUTS.low);
  const columns = width >= 1100 ? 3 : 2;
  /** Beside it, what is said gets less where the area is low: a pane over another one on a phone. */
  const beside = height < 500 ? 124 : TALK;
  const ways = [
    { layout: 'wide', columns, unit: whole(Math.min((width - TALK - (columns === 3 ? NOTE : 0) - 64) / w, (height - 24) / wh)) },
    { layout: 'tall', columns: 1, unit: whole(Math.min((width - 8) / t, (height - roomAbove(height) - 12) / th)) },
    { layout: 'tall', columns: 2, unit: whole(Math.min((width - beside - 8) / t, (height - 12) / th)) },
  ];
  // Too low for what stands over or under the glass: the controls at both sides of it. Among equals the others stay.
  if (height < 500) ways.push({ layout: 'low', columns: 2, unit: whole(Math.min((width - 180) / l, (height - 8) / lh)) });
  // Held upright, the way of a phone comes first among equals.
  if (height > width) ways.unshift(ways.splice(1, 1)[0]);
  return ways.reduce((best, one) => (one.unit > best.unit ? one : best));
}
