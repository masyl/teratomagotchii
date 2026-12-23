import { WINDOW } from './plan.js';

const MIDDLE = (WINDOW.x[0] + WINDOW.x[1]) / 2;
/** The wire over the roofs across the street, where the birds sit: its height at `x`, in the frame of the window's wall, cm. */
export const wireAt = (x) => 31 - 3 * (1 - ((x - MIDDLE) / 110) ** 2);
