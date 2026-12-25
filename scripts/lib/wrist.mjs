/** How a hand ends, in the picture as the player sees it: for `h.game(wristEnds, side)`, and `endsWell` on what it returns. */

/** → for each cm down from 3 cm before the wrist, how much of the hand's middle, 4 cm wide, is covered: 0..1, null out of the picture. */
export const wristEnds = (game, side) => {
  const hand = game.hands[side];
  const on = game.debug.pixels();
  hand.mirror.visible = false;
  const off = game.debug.pixels();
  hand.mirror.visible = true;
  const { x, y } = game.debug.screenOf(hand.wrist);
  const next = game.debug.screenOf(hand.wrist.clone().add(hand.material.uniforms.uWristDown.value));
  const [dx, dy] = [next.x - x, next.y - y];
  const step = game.pipeline.pixel.size / 2 / Math.hypot(dx, dy); // cm
  const bands = [];
  for (let from = -3; from < 7; from++) {
    let [seen, all] = [0, 0];
    for (let down = from; down < from + 1; down += step) for (let across = -2; across <= 2; across += step) {
      const [px, py] = [Math.floor(((x + dx * down - dy * across) / innerWidth) * on.w), Math.floor((1 - (y + dy * down + dx * across) / innerHeight) * on.h)];
      if (px < 0 || py < 0 || px >= on.w || py >= on.h) continue;
      const at = (py * on.w + px) * 4;
      all++;
      seen += [0, 1, 2].some((c) => on.data[at + c] !== off.data[at + c]);
    }
    bands.push(all ? Math.round((seen / all) * 100) / 100 : null);
  }
  return bands;
};

/** Whole at its start, nothing at its end, less from cm to cm between: no cut, no hole, no line across it. */
export function endsWell(bands) {
  if (bands.includes(null)) return false;
  const steps = bands.slice(1).map((share, i) => share - bands[i]);
  return bands[0] > 0.6 && bands.at(-1) === 0 && bands.at(-2) === 0 && Math.max(...steps) < 0.15 && Math.min(...steps) > -0.6;
}
