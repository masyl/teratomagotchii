import { WINDOW, WALLS } from '../../room/plan.js';
import { SILL, SILL_PROPS } from '../../room/sillPlan.js';

/** The place on the sill of the window, seen from the room: the panes with the world behind them are its wall (ARCHITECTURE §10, §10.4). */
export const windowsill = {
  id: 'window',
  part: 'window',
  /** Before the pane on the side of the desk; its −Z goes out of the window. */
  at: { position: [WALLS.window.at[0] + SILL.at[1], WINDOW.y[0], -SILL.at[0]], yaw: WALLS.window.turn },
  /** Lower than at the desk: the sky shows over the roofs. */
  camera: { position: [0, 31, 46], target: [0, 8.5, -5], fov: 52, minHalfWidth: 0.42 },
  background: '#17131f',
  /** The bulb is far, and the light of the window comes from behind him. */
  eyes: { night: 1.9, day: 0.92 },
  /** Seven rows, between the panes and the front edge of the board; to the right they end at the side of the opening. */
  bounds: { minX: -34.2, maxX: 22.8, minZ: -15.2, maxZ: 11.4 },
  surface: { cell: 3.8, x: -34.2, z: -15.2, cols: 15, rows: 7, props: SILL_PROPS },
  spawns: { gotchii: [0, 0, 0], mister: [19, 0, 0], handfan: [-30.4, 0, -3.8], magnifier: [-19, 0, 0], globe: [11.4, 0, 7.6] },
  /** The glass, to fog and to draw on, and the geranium, to water. */
  fixtures: ({ part }) => [part.pane, part.plant],
  rest: [20, 3, 14],
  /** On an upright screen the left is free. The mister is not at the right edge: taken there, it would be out of the picture at the next place. */
  narrow: { aspect: 0.9, spawns: { gotchii: [0, 0, -7.6], mister: [-3.8, 0, 7.6], handfan: [-11.4, 0, -11.4], magnifier: [11.4, 0, 7.6], globe: [11.4, 0, 0] }, rest: [10, 3, 20] },
  /** To the left the bed, to the right the desk with its lamp. */
  looks: { front: { yaw: 0, pitch: 0 }, left: { yaw: 104, pitch: 4 }, right: { yaw: -112, pitch: 6 } },
};
