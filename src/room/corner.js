import { bar, box, glowing, group, panel, place, prism, speckle } from '../scene/parts.js';
import { pixelTexture } from '../util/pixelTexture.js';
import { worldMaterial } from '../util/pixelTexture.js';
import { FURNITURE, ROOM } from './plan.js';

/** Where Toma plays, on the floor by the door (ARCHITECTURE §10.5): the rug, a cushion, and the small old TV on a crate with the game console in it. */

const { floorY } = ROOM;

function rug() {
  const { x: [x0, x1], z: [z0, z1], top } = FURNITURE.rug;
  const [w, d] = [x1 - x0, z1 - z0];
  const size = [w, d].map((cm) => Math.round(cm / 2));
  const map = pixelTexture({
    size,
    seed: 14,
    draw(put, rng) {
      const [u, v] = size;
      put(0, 0, '#8c4650', u, v);
      put(1, 1, '#c08a3a', u - 2, v - 2);
      put(2, 2, '#7a3d4a', u - 4, v - 4);
      // Lozenges in rows, and what years of sitting on it did.
      for (let y = 6; y < v - 4; y += 7) for (let x = 5; x < u - 4; x += 7) {
        put(x, y, '#c08a3a', 1, 3);
        put(x - 1, y + 1, '#c08a3a', 3, 1);
        put(x, y + 1, '#c9b98f');
      }
      for (let i = 0; i < 34; i++) put(3 + rng() * (u - 7), 3 + rng() * (v - 6), rng() < 0.6 ? '#6b3542' : '#8c4650', 1 + rng() * 2, 1);
    },
  });
  const at = [(x0 + x1) / 2, 0, (z0 + z1) / 2];
  return group(
    'rug',
    box([w, top - floorY - 0.1, d], '#5f2f3b', { at: [at[0], (top + floorY) / 2, at[2]] }),
    panel([w, d], map, { at: [at[0], top, at[2]], turn: [-90, 0, 0], cm: 2 }),
    // The fringe at both ends.
    ...[z0 - 1.2, z1 + 1.2].map((z) => box([w - 1, 0.25, 2.4], '#c9b98f', { at: [at[0], floorY + 0.2, z] })),
  );
}

/** Flat, round, and sat on for years. */
function cushion() {
  const cloth = speckle('#4d7f83', [['#437277', 12, 3, 1], ['#5a8f91', 7, 2, 1]], { size: [14, 10], seed: 22 });
  return place(
    group('cushion', prism([12, 14, 3.4], cloth, { sides: 10 }), prism([9, 12, 1.4], '#5a8f91', { at: [0, 3.4, 0], sides: 10 }), prism([1, 1.3, 0.8], '#d3be7c', { at: [0, 4.5, 0], sides: 6 })),
    [60, floorY + 0.6, 112],
    [0, 20, 2],
  );
}

/** Where the TV's screen is, in the TV's own frame (its middle on the floor, its front to +Z), cm; and what it shows, in texels. */
export const DISPLAY = [20, 15];
const SCREEN = { size: [19, 14.25], at: [-3.4, 20.2, 8.75] };

/** An old small TV on a crate; the console stands in the crate. → what shines of it too. */
function smallTv() {
  const { x: [x0], z: [z0, z1] } = FURNITURE.smalltv;
  const plank = speckle('#9a7146', [['#835d38', 9, 7, 1], ['#a98055', 4, 5, 1]], { size: [24, 6], seed: 17 });
  const [sx, sy, sz] = SCREEN.at;
  const shell = '#6c6470';
  const screen = worldMaterial({ color: '#4a4d47', emissive: '#ffffff' });
  Object.assign(screen, { emissiveMap: pixelTexture({ size: DISPLAY, draw: (put) => put(0, 0, '#000000', ...DISPLAY) }), emissiveIntensity: 0 });
  const consoleLight = glowing('#3a1512');
  const set = place(
    group(
      'small-tv',
      // The crate, on its side.
      box([31, 1.3, 18], plank, { at: [0, 0.65, 0], cm: 1.5 }),
      box([31, 1.3, 18], plank, { at: [0, 9.4, 0], cm: 1.5 }),
      ...[-14.8, 14.8].map((x) => box([1.4, 7.6, 18], plank, { at: [x, 5, 0], cm: 1.5 })),
      box([28.4, 7.6, 1], '#4a3527', { at: [0, 5, -8.4] }),
      // The console, its two sockets and its light.
      box([17, 3.4, 11], '#b9b3a6', { at: [-2, 3, 1.5] }),
      box([15, 0.9, 10], '#8d877c', { at: [-2, 5, 1] }),
      ...[-7.5, -4.6].map((x) => box([2, 1, 0.3], '#35323b', { at: [x, 2.7, 7.1] })),
      place(group('console-light', box([1, 0.8, 0.3], consoleLight)), [4.4, 2.7, 7.1]),
      // The set: a front with its screen, a tail behind, two knobs, a coat hanger for an aerial.
      box([28, 19.5, 11], shell, { at: [0, 20, 3] }),
      box([19, 14, 8], '#4c4652', { at: [0, 19.5, -6] }),
      box([21.4, 16.6, 0.5], '#2b2731', { at: [sx, sy, sz - 0.35] }),
      place(group('tv-screen', panel(SCREEN.size, screen)), SCREEN.at),
      box([5, 16.6, 0.4], '#57505c', { at: [10.4, sy, 8.55] }),
      ...[25.4, 21].map((y) => prism([1.3, 1.5, 1.1], '#d2ccc0', { at: [10.4, y, 8.6], turn: [90, 0, 0], sides: 7 })),
      ...[17, 15.6, 14.2].map((y) => box([3.4, 0.6, 0.3], '#2b2731', { at: [10.4, y, 8.75] })),
      box([3, 3, 0.2], '#d3be7c', { at: [-12.2, 12.2, 8.6], turn: [0, 0, 14] }),
      bar([1, 29.5, 0], [-8, 41, -1], 0.6, '#a7a1ab'),
      bar([1, 29.5, 0], [10, 39, -1], 0.6, '#a7a1ab'),
    ),
    [x0 + 10.5, floorY, (z0 + z1) / 2],
    [0, -90 - 15, 0],
  );
  return { group: set, screen, consoleLight };
}

/** `telly`: what the small TV is, for room/telly.js; its light stands before the screen. */
export function buildCorner(telly) {
  const tv = smallTv();
  telly.light.position.set(SCREEN.at[0], SCREEN.at[1], 10);
  telly.light.target.position.set(SCREEN.at[0], 6, 50);
  tv.group.add(telly.light, telly.light.target);
  telly.attach(tv);
  return group('corner', rug(), cushion(), tv.group);
}
