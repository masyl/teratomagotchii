/** Where everything is on the device, and how large it is in a page or a pane. Pure. */

/** For each layout: how large the body is, how far things stand out of it (left, top, right, bottom), and where each part is: [x, y, width, height]. */
export const LAYOUTS = {
  wide: {
    size: [172, 126],
    out: [3, 9, 5, 4],
    parts: {
      loop: [4, -10, 22, 18], lamp: [34, -4.5, 22, 7], latch: [116, -3.5, 16, 6],
      glass: [23, 8, 108, 88],
      'pad-left': [-2.5, 18, 9, 34], 'pad-right': [165.5, 14, 9, 34], place: [8, 58, 11, 42],
      grille: [136, 12, 24, 24], tape: [133, 42, 31, 10.5], talk: [138, 57, 17, 10], radio: [138, 71, 17, 9],
      dial: [160, 57, 15, 42],
      select: [42, 100, 17, 17], do: [66, 98, 22, 21], back: [95, 100, 17, 17], bars: [24, 103, 12, 11], crank: [137, 85, 20, 31],
      pinhole: [120, 103, 11, 11],
      'screw-a': [8, 11, 7, 7], 'screw-b': [159, 111, 7, 7],
    },
  },
  tall: {
    size: [122, 166],
    out: [1.5, 8, 3, 4],
    parts: {
      loop: [3, -9, 20, 16], lamp: [30, -4.5, 20, 7], latch: [84, -3.5, 16, 6],
      grille: [66, 4.5, 27, 12], tape: [22, 4.5, 33, 11], talk: [97, 5.5, 14, 11],
      glass: [8.5, 19.5, 105, 87.5],
      'pad-left': [-1, 36, 7, 40], 'pad-right': [116, 36, 7, 40],
      place: [6, 110, 11, 41], dial: [106, 111, 18, 41],
      select: [21, 113, 19, 19], do: [46, 110, 26, 25], back: [78, 113, 19, 19],
      bars: [23, 142.5, 14, 13], radio: [42, 142.5, 19, 13], crank: [66, 140, 24, 18], pinhole: [92, 141.5, 13, 13],
      'screw-a': [7, 7, 7, 7], 'screw-b': [106, 156.5, 7, 7],
    },
  },
};

/** Room beside the device for what is said and for the note, px; over it, when it stands under them. */
const [TALK, NOTE, ABOVE] = [270, 200, 230];

/** The largest device that goes into an area: → { layout, unit, columns }. dense: the px of the screen for one of the page, so that a dot is a whole number of them. */
export function fit(width, height, dense = 1) {
  const whole = (px) => Math.max(1, Math.floor(px * dense) / dense);
  const span = ({ size, out }) => [size[0] + out[0] + out[2], size[1] + out[1] + out[3]];
  const [w, wh] = span(LAYOUTS.wide);
  const [t, th] = span(LAYOUTS.tall);
  const columns = width >= 1100 ? 3 : 2;
  /** Beside it, what is said gets less where the area is low: a pane over another one on a phone. */
  const beside = height < 500 ? 124 : TALK;
  const ways = [
    { layout: 'wide', columns, unit: whole(Math.min((width - TALK - (columns === 3 ? NOTE : 0) - 64) / w, (height - 24) / wh)) },
    { layout: 'tall', columns: 1, unit: whole(Math.min((width - 8) / t, (height - ABOVE - 12) / th)) },
    { layout: 'tall', columns: 2, unit: whole(Math.min((width - beside - 8) / t, (height - 12) / th)) },
  ];
  // Held upright, the way of a phone comes first among equals.
  if (height > width) ways.unshift(ways.splice(1, 1)[0]);
  return ways.reduce((best, one) => (one.unit > best.unit ? one : best));
}
