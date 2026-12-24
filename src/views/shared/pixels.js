/** The pixels of a flat view: pictures from rows of characters, and one whole size of pixel for all of them. */

/** rows: ['.##.', …], palette: { '#': '#rrggbb' } → a canvas of one pixel for each character. A character without a colour stays clear. */
export function sprite(rows, palette) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(...rows.map((row) => row.length));
  canvas.height = rows.length;
  const context = canvas.getContext('2d');
  rows.forEach((row, y) =>
    [...row].forEach((character, x) => {
      if (!palette[character]) return;
      context.fillStyle = palette[character];
      context.fillRect(x, y, 1, 1);
    }),
  );
  return canvas;
}

/** The largest whole number of screen px for one pixel at which a picture of `fit` goes into this area, and never under `least`. */
export const scaleFor = (width, height, { fit = [320, 240], least = 2 } = {}) => Math.max(least, Math.floor(Math.min(width / fit[0], height / fit[1])));
