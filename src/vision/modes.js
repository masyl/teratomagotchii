/**
 * Toma's vision modes: how the finished picture (world and hands) is seen. Tune the looks here.
 *
 * Each mode is a 3×3 matrix (rows: what red, green and blue become) and a saturation (1: as it is,
 * 0: grey), both applied to display colour. Every row sums to 1, so greys and Toma's near-white
 * hands stay neutral in every mode.
 */

const IDENTITY = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

// The complete deficiencies, from Machado, Oliveira and Fernandes (2009).
const NO_RED = [
  [0.1523, 1.0526, -0.2049],
  [0.1145, 0.7863, 0.0992],
  [-0.0039, -0.0481, 1.052],
];
const NO_GREEN = [
  [0.3673, 0.8606, -0.2279],
  [0.2801, 0.6725, 0.0474],
  [-0.0118, 0.0429, 0.9689],
];
const NO_BLUE = [
  [1.2555, -0.0767, -0.1788],
  [-0.0784, 0.9308, 0.1476],
  [0.0047, 0.6914, 0.3039],
];

/** `severity` 0: normal colour … 1: the complete deficiency. */
const weak = (matrix, severity) => matrix.map((row, r) => row.map((v, c) => IDENTITY[r][c] + (v - IDENTITY[r][c]) * severity));

/** In the order the vision key cycles through them. */
export const VISION_MODES = {
  /** The default: red and green nearly the same, and everything toned down. */
  toma: { matrix: weak(NO_GREEN, 0.62), saturation: 0.6 },
  /** The world as it really is. */
  full: { matrix: IDENTITY, saturation: 1 },
  protan: { matrix: weak(NO_RED, 0.85), saturation: 1 },
  deutan: { matrix: weak(NO_GREEN, 0.85), saturation: 1 },
  tritan: { matrix: weak(NO_BLUE, 0.85), saturation: 1 },
  mono: { matrix: IDENTITY, saturation: 0 },
};

export const DEFAULT_MODE = 'toma';

/** Seconds a change takes. */
export const EASE_SECONDS = 0.4;
